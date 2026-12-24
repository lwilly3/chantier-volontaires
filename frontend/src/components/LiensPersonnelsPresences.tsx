import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "../lib/api";
import { court } from "../lib/dates";
import { copier, lienWhatsApp } from "../lib/liens";

export interface AccesPresences {
  id: number;
  nom: string;
  token: string;
  valable_du: string;
  valable_au: string;
  etat: "actif" | "a_venir" | "expire";
  cree_par: string;
}

const ETAT: Record<AccesPresences["etat"], [string, string]> = {
  actif: ["ok", "Actif"],
  a_venir: ["presque", "Pas encore commencé"],
  expire: ["vide", "Expiré"],
};

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dansJours = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return iso(d);
};

/** Liens personnels et temporaires : un par personne désignée pour compter les présents, sans mot de passe. */
export default function LiensPersonnelsPresences({ onNombre }: { onNombre?: (actifs: number) => void }) {
  const [liens, setLiens] = useState<AccesPresences[] | null>(null);
  const [nom, setNom] = useState("");
  const [du, setDu] = useState(() => dansJours(0));
  const [au, setAu] = useState(() => dansJours(6));
  const [erreur, setErreur] = useState("");
  const [copie, setCopie] = useState(0);
  const [envoi, setEnvoi] = useState(false);

  const poser = (l: AccesPresences[]) => {
    setLiens(l);
    onNombre?.(l.filter((a) => a.etat !== "expire").length);
  };
  const charger = () =>
    api<AccesPresences[]>("/api/admin/presences-liens").then(poser).catch((e: ApiError) => setErreur(e.message));

  useEffect(() => {
    charger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const url = (a: AccesPresences) => `${window.location.origin}/presences/${a.token}`;
  const message = (a: AccesPresences) =>
    `Bonjour ${a.nom.split(" ")[0]} ! Merci de t'occuper de compter les présents sur le chantier. ` +
    `Voici ton lien personnel, valable du ${court(a.valable_du)} au ${court(a.valable_au)} : chaque jour, ` +
    `indique à peu près combien de personnes étaient là. Ne le transmets pas : il est à ton nom.\n${url(a)}`;

  const creer = async (e: FormEvent) => {
    e.preventDefault();
    setErreur("");
    if (au < du) return setErreur("La fin de l'accès ne peut pas précéder son début.");
    setEnvoi(true);
    try {
      await api("/api/admin/presences-liens", { method: "POST", json: { nom, valable_du: du, valable_au: au } });
      setNom("");
      await charger();
    } catch (err) {
      setErreur((err as ApiError).message);
    } finally {
      setEnvoi(false);
    }
  };

  const changer = async (a: AccesPresences, champs: Partial<Pick<AccesPresences, "valable_du" | "valable_au">>) => {
    setErreur("");
    try {
      await api(`/api/admin/presences-liens/${a.id}`, {
        method: "PUT",
        json: { nom: a.nom, valable_du: a.valable_du, valable_au: a.valable_au, ...champs },
      });
      await charger();
    } catch (err) {
      setErreur((err as ApiError).message);
    }
  };

  const supprimer = async (a: AccesPresences) => {
    setErreur("");
    try {
      await api(`/api/admin/presences-liens/${a.id}`, { method: "DELETE" });
      await charger();
    } catch (err) {
      setErreur((err as ApiError).message);
    }
  };

  return (
    <div className="liens-personnels">
      <h3>Liens personnels temporaires</h3>
      <p className="aide">
        Un lien par personne désignée, sans mot de passe. Il ne fonctionne que pendant la période choisie et ne
        permet d'indiquer les présents que pour les jours de cette période. La personne ne voit rien d'autre de
        l'application, et son nom est noté à chaque saisie.
      </p>
      <form className="formulaire" onSubmit={creer}>
        <label className="champ">
          <span>Personne désignée</span>
          <input required minLength={2} maxLength={60} value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. Paul Ngono" />
        </label>
        <div className="champs deux">
          <label className="champ">
            <span>Accès du</span>
            <input type="date" required value={du} onChange={(e) => setDu(e.target.value)} />
          </label>
          <label className="champ">
            <span>au (inclus)</span>
            <input type="date" required min={du} value={au} onChange={(e) => setAu(e.target.value)} />
          </label>
        </div>
        {erreur && <p className="alerte">{erreur}</p>}
        <button className="bouton principal" disabled={envoi || nom.trim().length < 2}>
          {envoi ? "Création…" : "Créer le lien"}
        </button>
      </form>

      {liens && liens.length > 0 && (
        <ul className="liste-liens">
          {liens.map((a) => (
            <li key={a.id} className={a.etat === "expire" ? "expire" : ""}>
              <div className="titre-section">
                <b>{a.nom}</b>
                <span className={`badge ${ETAT[a.etat][0]}`}>{ETAT[a.etat][1]}</span>
              </div>
              <div className="champs deux">
                <label className="champ">
                  <span>Du</span>
                  <input type="date" value={a.valable_du} max={a.valable_au} onChange={(e) => e.target.value && changer(a, { valable_du: e.target.value })} />
                </label>
                <label className="champ">
                  <span>Au (inclus)</span>
                  <input type="date" value={a.valable_au} min={a.valable_du} onChange={(e) => e.target.value && changer(a, { valable_au: e.target.value })} />
                </label>
              </div>
              <code className="lien">{url(a)}</code>
              <div className="actions">
                <a className="bouton petit whatsapp" href={lienWhatsApp(message(a))} target="_blank" rel="noreferrer">
                  Envoyer sur WhatsApp
                </a>
                <button
                  type="button"
                  className="bouton petit"
                  onClick={async () => {
                    setCopie((await copier(url(a))) ? a.id : 0);
                    setTimeout(() => setCopie(0), 2000);
                  }}
                >
                  {copie === a.id ? "Copié ✓" : "Copier le lien"}
                </button>
                <button type="button" className="bouton petit danger" onClick={() => supprimer(a)}>
                  Supprimer
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {liens && liens.length === 0 && <p className="aide">Aucun lien personnel pour le moment.</p>}
    </div>
  );
}
