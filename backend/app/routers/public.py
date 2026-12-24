"""Routes publiques : utilisées par les volontaires, sans compte."""
import hmac

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..models import Utilisateur, Volontaire
from ..ratelimit import limit
from ..schemas import AccesIn, InscriptionIn, VolontaireIn, VolontairePublicOut
from ..security import utilisateur_optionnel
from ..services import (
    charger_volontaire,
    couverture,
    get_parametres,
    journaliser,
    jours_figes_avant,
    fin_prevue,
    jours_ouvres,
    normaliser_telephone,
    nouveau_token,
    synchroniser_disponibilites,
    valider_profil,
)

router = APIRouter(prefix="/api/public", tags=["public"])
_limite = Depends(limit("public", settings.rate_limit_public))


def _normaliser_code(code: str | None) -> str:
    return "".join((code or "").split()).upper()


def code_valide(p, code: str | None) -> bool:
    attendu = _normaliser_code(p.code_acces)
    return bool(attendu) and hmac.compare_digest(_normaliser_code(code).encode(), attendu.encode())


def acces_autorise(db: Session, p, code=None, jeton=None, membre=None) -> bool:
    """Le formulaire est accessible si le code n'est pas exigé, ou avec : le bon code, le lien
    personnel d'un volontaire déjà inscrit, ou une session de l'équipe. Un lien de recrutement
    ne dispense pas du code : il sert uniquement à rattacher l'inscription à son recruteur."""
    if not p.code_acces_actif or membre is not None:
        return True
    if code_valide(p, code):
        return True
    if jeton:
        v = db.scalar(select(Volontaire.id).where(Volontaire.token == jeton, Volontaire.actif.is_(True)))
        return v is not None
    return False


@router.post("/acces", status_code=204, dependencies=[Depends(limit("acces", 10))])
def verifier_code(data: AccesIn, db: Session = Depends(get_db)):
    """Vérifie le code d'accès (10 essais par minute et par adresse IP)."""
    p = get_parametres(db)
    if p.code_acces_actif and not code_valide(p, data.code):
        raise HTTPException(403, "Code incorrect. Vérifie-le auprès du service volontaires.")


@router.get("/mentions")
def mentions(db: Session = Depends(get_db)):
    """Informations des mentions légales : lisibles sans code d'accès."""
    p = get_parametres(db)
    return {
        "nom_chantier": p.nom_chantier,
        "assemblees": p.assemblees,
        "date_fin": p.date_fin,
        "responsable_donnees": p.responsable_donnees,
    }


@router.get("/config")
def config(
    code: str | None = None,
    jeton: str | None = None,
    db: Session = Depends(get_db),
    membre: Utilisateur | None = Depends(utilisateur_optionnel),
):
    """Tout ce qu'il faut au formulaire : jours, compétences, et remplissage de chaque jour
    (sans aucun nom) pour orienter les volontaires vers les jours où on manque de monde.
    Si un code d'accès est exigé et absent, seul le nom du chantier est renvoyé."""
    p = get_parametres(db)
    if not acces_autorise(db, p, code=code, jeton=jeton, membre=membre):
        return {"nom_chantier": p.nom_chantier, "code_requis": True, "acces": False}
    return {
        "code_requis": p.code_acces_actif,
        "acces": True,
        "nom_chantier": p.nom_chantier,
        "date_debut": p.date_debut,
        "date_fin": p.date_fin,
        # Fin prévue quand une marge la suit (null sinon) : les jours suivants sont des jours de marge
        "date_fin_prevue": fin_prevue(p),
        "plafond_jour": p.plafond_jour,
        "seuil_alerte": p.seuil_alerte,
        "inscriptions_ouvertes": p.inscriptions_ouvertes,
        "message_accueil": p.message_accueil,
        "lien_communaute": p.lien_communaute,
        "competences": p.competences,
        "assemblees": p.assemblees,
        "jours": [d.isoformat() for d in jours_ouvres(p)],
        # Jours antérieurs non modifiables par les volontaires (null : tout est modifiable)
        "jours_figes_avant": (lambda d: d.isoformat() if d else None)(jours_figes_avant(p)),
        "remplissage": {
            c["jour"]: {"total": c["total"], "statut": c["statut"]}
            for c in couverture(db, p, detail=False)
        },
    }


@router.post("/inscription", response_model=VolontairePublicOut, status_code=201, dependencies=[_limite])
def inscription(data: InscriptionIn, db: Session = Depends(get_db)):
    p = get_parametres(db)
    if not p.inscriptions_ouvertes:
        raise HTTPException(403, "Les inscriptions sont fermées pour le moment")
    if not acces_autorise(db, p, code=data.code_acces):
        raise HTTPException(403, "Code d'accès manquant ou incorrect")
    if not data.majeur_confirme:
        raise HTTPException(
            422,
            "L'inscription est réservée aux personnes majeures. Un mineur peut venir accompagné de son "
            "parent ou tuteur : c'est l'adulte qui s'inscrit et l'indique dans son inscription.",
        )
    if not data.consentement:
        raise HTTPException(
            422,
            "Pour t'inscrire, accepte que tes informations soient utilisées par le service volontaires "
            "pour l'organisation du chantier (voir les mentions légales).",
        )
    tel = normaliser_telephone(data.telephone)
    if db.scalar(select(Volontaire.id).where(Volontaire.telephone == tel)):
        raise HTTPException(
            409,
            "Ce numéro est déjà inscrit. Utilise ton lien personnel pour modifier tes "
            "disponibilités, ou demande-le à un adjoint du service volontaires.",
        )
    v = Volontaire(
        nom=data.nom,
        telephone=tel,
        assemblee=data.assemblee,
        competences=valider_profil(p, data.assemblee, data.competences),
        est_mineur=False,
        nb_mineurs=data.nb_mineurs,
        sexe=data.sexe,
        remarques=data.remarques.strip(),
        token=nouveau_token(),
        source="public",
        recrute_par_id=getattr(_recruteur(db, data.recrutement), "id", None),
        disponibilites=[],
    )
    db.add(v)
    synchroniser_disponibilites(db, p, v, [d.model_dump() for d in data.disponibilites], jours_figes_avant(p))
    db.flush()
    journaliser(db, "volontaire", "inscription", v.id, f"{len(v.disponibilites)} jour(s)")
    db.commit()
    return v


def _recruteur(db: Session, code: str | None) -> Utilisateur | None:
    if not code:
        return None
    u = db.scalar(select(Utilisateur).where(Utilisateur.code_recrutement == code.strip()))
    return u if u is not None and u.actif and u.password_hash else None


def _par_token(db: Session, token: str) -> Volontaire:
    v = charger_volontaire(db, token=token)
    if v is None or not v.actif:
        raise HTTPException(404, "Lien invalide ou expiré. Contacte le service volontaires.")
    return v


@router.get("/moi/{token}", response_model=VolontairePublicOut, dependencies=[_limite])
def mon_profil(token: str, db: Session = Depends(get_db)):
    return _par_token(db, token)


@router.put("/moi/{token}", response_model=VolontairePublicOut, dependencies=[_limite])
def modifier_profil(token: str, data: VolontaireIn, db: Session = Depends(get_db)):
    p = get_parametres(db)
    v = _par_token(db, token)
    tel = normaliser_telephone(data.telephone)
    if tel != v.telephone and db.scalar(select(Volontaire.id).where(Volontaire.telephone == tel)):
        raise HTTPException(409, "Ce numéro est déjà utilisé par un autre volontaire")
    v.competences = valider_profil(p, data.assemblee, data.competences, actuelle=v.assemblee)
    v.nom, v.telephone, v.assemblee = data.nom, tel, data.assemblee
    v.nb_mineurs, v.remarques = data.nb_mineurs, data.remarques.strip()
    if "sexe" in data.model_fields_set:  # un ancien client qui n'envoie pas le champ ne l'efface pas
        v.sexe = data.sexe
    resume = synchroniser_disponibilites(
        db, p, v, [d.model_dump() for d in data.disponibilites], jours_figes_avant(p)
    )
    journaliser(db, "volontaire", "modification", v.id, _resume_txt(resume))
    db.commit()
    return v


def _resume_txt(r: dict) -> str:
    return f"+{r['ajoutes']} / -{r['retires']} / ~{r['modifies']} jour(s)"
