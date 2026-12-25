import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, ApiError } from "../../lib/api";
import { court, long } from "../../lib/dates";
import { copier, lienPersonnel, lienWhatsApp } from "../../lib/liens";
import { DEMO } from "../../lib/demo";
import { useSession } from "../../lib/session";
import type { ConfigPublique, Creneau, Sexe } from "../../lib/types";

type Cible = "tous" | "jour" | "assemblee" | "recrues" | "hors_dates";
type Reserve = "attendus" | "reserve" | "tous";

interface Destinataire {
  id: number;
  nom: string;
  telephone: string;
  token: string;
  assemblee: string;
  jour: string | null;
  creneau: Creneau | null;
  en_reserve: boolean;
  sexe: Sexe | null;
  nb_mineurs: number;
}

type Ton = "neutre" | "fraternel";
type Moment = "Bonjour" | "Bonsoir";

const CLE_TON = "volontaires.messages.ton";
const CIVILITE: Record<Sexe, string> = { H: "frère", F: "sœur" };

function lireTon(): Ton {
  try {
    return localStorage.getItem(CLE_TON) === "fraternel" ? "fraternel" : "neutre";
  } catch {
    return "neutre";
  }
}

/** « Bonsoir » à partir de 18 h et jusqu'au petit matin. */
function momentActuel(): Moment {
  const h = new Date().getHours();
  return h >= 18 || h < 5 ? "Bonsoir" : "Bonjour";
}

const CRENEAU_TEXTE: Record<Creneau, string> = {
  journee: "toute la journée",
  matin: "le matin",
  apres_midi: "l'après-midi",
};

const MODELES: { id: string; titre: string; texte: string }[] = [
  {
    id: "rappel",
    titre: "Rappel de la veille",
    texte:
      "{salutation}, petit rappel : tu es attendu(e) au chantier de la Salle du Royaume {jour} ({créneau}). " +
      "Merci de prévenir au plus tôt si tu as un empêchement. Tes jours : {lien}",
  },
  {
    id: "horaire",
    titre: "Changement d'horaire",
    texte:
      "{salutation}, changement pour {jour} : l'arrivée sur le chantier est fixée à [HEURE]. Merci de ta compréhension !",
  },
  {
    id: "annulation",
    titre: "Annulation",
    texte:
      "{salutation}, le chantier de {jour} est annulé. Nous te tiendrons informé(e) de la suite. Merci pour ta disponibilité !",
  },
  {
    id: "reserve",
    titre: "Tu es en réserve",
    texte:
      "{salutation}, {jour} est complet : tu es inscrit(e) en réserve et nous te contacterons si une place se libère. " +
      "Tu peux aussi choisir un autre jour ici : {lien}",
  },
  {
    id: "merci",
    titre: "Remerciement",
    texte: "{salutation}, merci pour ta participation au chantier de la Salle du Royaume ! Ton aide est précieuse.",
  },
  {
    id: "dates",
    titre: "Dates changées",
    texte:
      "{salutation}, les dates du chantier de la Salle du Royaume ont changé : il aura lieu {dates}. " +
      "Certains de tes jours ne font plus partie du chantier. Vérifie et complète tes jours ici : {lien}",
  },
  {
    id: "mineurs",
    titre: "Mineurs : rappel de sécurité",
    texte:
      "{salutation}, ceci est un petit rappel de sécurité du service volontaires. Tu le reçois parce que tu as indiqué, " +
      "à ton inscription, que tu pourrais venir au chantier avec un ou plusieurs mineurs dont tu as la charge.\n\n" +
      "Merci de tout cœur pour les efforts que tu fais pour être présent(e) au chantier, et pour ta disposition à y " +
      "accompagner ces jeunes : c'est un bel exemple pour eux.\n\n" +
      "Pour leur protection, nous te serions reconnaissants de bien vouloir t'assurer que ceux qui t'accompagneront ont " +
      "au moins 17 ans, l'âge autorisé pour participer aux travaux, sous encadrement et hors travaux à risques " +
      "particuliers. Les plus jeunes ne peuvent malheureusement pas être admis sur le chantier.\n\n" +
      "Pour en savoir plus, nous t'encourageons à lire la DC-82, « Travaillons ensemble en toute sécurité ». " +
      "Merci encore pour ton aide précieuse !",
  },
  {
    id: "communaute",
    titre: "Rejoindre la communauté",
    texte:
      "{salutation}, rejoins la communauté WhatsApp du chantier pour recevoir les annonces et les rappels : {communauté}",
  },
];

const CHAMPS = ["{salutation}", "{prénom}", "{jour}", "{créneau}", "{lien}", "{dates}", "{communauté}"];

function hacher(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

function lireEnvoyes(cle: string): Set<number> {
  try {
    return new Set(JSON.parse(localStorage.getItem(cle) ?? "[]") as number[]);
  } catch {
    return new Set();
  }
}

function ecrireEnvoyes(cle: string, ids: Set<number>) {
  try {
    localStorage.setItem(cle, JSON.stringify([...ids]));
  } catch {
    /* ignoré */
  }
}

export default function Messages() {
  const { peut } = useSession();
  const equipe = peut("responsable", "adjoint");
  const [params] = useSearchParams();

  const [config, setConfig] = useState<ConfigPublique | null>(null);
  const [cible, setCible] = useState<Cible>(
    equipe ? ((params.get("cible") as Cible) || (params.get("jour") ? "jour" : "tous")) : "recrues"
  );
  const [jour, setJour] = useState(params.get("jour") ?? "");
  const [reserve, setReserve] = useState<Reserve>((params.get("reserve") as Reserve) ?? "attendus");
  const [assemblee, setAssemblee] = useState("");
  const [avecMineurs, setAvecMineurs] = useState(params.get("mineurs") === "1");
  const [ton, setTon] = useState<Ton>(lireTon);
  const [moment, setMoment] = useState<Moment>(momentActuel);
  const [dest, setDest] = useState<Destinataire[] | null>(null);
  const [texte, setTexte] = useState(
    (params.get("cible") === "hors_dates" ? MODELES.find((m) => m.id === "dates") : MODELES[0])!.texte
  );
  const [erreur, setErreur] = useState("");
  const [copie, setCopie] = useState("");
  const [envoyes, setEnvoyes] = useState<Set<number>>(new Set());
  const [traces, setTraces] = useState<Set<string>>(new Set());

  useEffect(() => {
    api<ConfigPublique>("/api/public/config")
      .then((c) => {
        setConfig(c);
        if (!assemblee && c.assemblees?.length) setAssemblee(c.assemblees[0]);
        if (!jour && c.jours?.length) {
          const auj = new Date().toISOString().slice(0, 10);
          setJour(c.jours.find((j) => j > auj) ?? c.jours[c.jours.length - 1]);
        }
      })
      .catch((e: ApiError) => setErreur(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const requete = useMemo(() => {
    const q = new URLSearchParams({ cible });
    if (cible === "jour") {
      if (!jour) return null;
      q.set("jour", jour);
      q.set("reserve", reserve);
    }
    if (cible === "assemblee") {
      if (!assemblee) return null;
      q.set("assemblee", assemblee);
    }
    if (avecMineurs) q.set("avec_mineurs", "true");
    return q.toString();
  }, [cible, jour, reserve, assemblee, avecMineurs]);

  useEffect(() => {
    if (!requete) return;
    setDest(null);
    setErreur("");
    api<Destinataire[]>(`/api/admin/messages/destinataires?${requete}`)
      .then(setDest)
      .catch((e: ApiError) => setErreur(e.message));
  }, [requete]);

  const libelleCible = useMemo(() => {
    const base = () => {
      if (cible === "tous") return "Tous les volontaires actifs";
      if (cible === "recrues") return "Mes recrues";
      if (cible === "hors_dates") return "Jours à revoir (dates changées)";
      if (cible === "assemblee") return `Assemblée ${assemblee}`;
      const r = reserve === "attendus" ? "attendus" : reserve === "reserve" ? "en réserve" : "attendus + réserve";
      return `${jour ? court(jour) : "?"} (${r})`;
    };
    return base() + (avecMineurs ? " · avec mineurs à charge" : "");
  }, [cible, assemblee, jour, reserve, avecMineurs]);

  const cleCampagne = `volontaires.envois.${hacher(`${requete}|${texte}`)}`;
  useEffect(() => {
    setEnvoyes(lireEnvoyes(cleCampagne));
  }, [cleCampagne]);

  const communaute = config?.lien_communaute ?? "";

  const choisirTon = (t: Ton) => {
    setTon(t);
    try {
      localStorage.setItem(CLE_TON, t);
    } catch {
      /* ignoré */
    }
  };

  /** Frère ou sœur, choisi au moment de l'envoi : enregistré sur la fiche, donc repris aux prochains messages. */
  const noterSexe = (d: Destinataire, sexe: Sexe | null) => {
    const avant = d.sexe;
    const poser = (s: Sexe | null) => setDest((l) => l && l.map((x) => (x.id === d.id ? { ...x, sexe: s } : x)));
    poser(sexe);
    api(`/api/admin/messages/destinataires/${d.id}/sexe`, { method: "PUT", json: { sexe } }).catch((e: ApiError) => {
      poser(avant);
      setErreur(e.message);
    });
  };

  const salutation = (d: Destinataire | null) => {
    if (!d) return `${moment} à tous`;
    const prenom = d.nom.split(" ")[0];
    return ton === "fraternel" && d.sexe ? `${moment} ${CIVILITE[d.sexe]} ${prenom}` : `${moment} ${prenom}`;
  };

  const rendre = (d: Destinataire | null) => {
    const j = d?.jour ?? (cible === "jour" ? jour : null);
    // « attendu(e) » s'accorde quand on sait si c'est un frère ou une sœur
    const accorde = d?.sexe ? texte.replaceAll("(e)", d.sexe === "F" ? "e" : "") : texte;
    return accorde
      .replaceAll("{salutation}", salutation(d))
      .replaceAll("{prénom}", d ? d.nom.split(" ")[0] : "à tous")
      .replaceAll("{jour}", j ? long(j) : "")
      .replaceAll("{créneau}", d?.creneau ? CRENEAU_TEXTE[d.creneau] : "")
      .replaceAll("{lien}", d ? lienPersonnel(d.token) : "ton lien personnel reçu à l'inscription")
      .replaceAll("{communauté}", communaute)
      .replaceAll(
        "{dates}",
        config?.date_debut && config?.date_fin
          ? config.date_fin_prevue
            ? `du ${long(config.date_debut)} au ${long(config.date_fin_prevue)} (prolongation possible jusqu'au ${long(config.date_fin)})`
            : `du ${long(config.date_debut)} au ${long(config.date_fin)}`
          : ""
      )
      .replace(/\(\s*\)/g, "")
      .replace(/ {2,}/g, " ")
      .replace(/ +([.,])/g, "$1")
      .trim();
  };

  const avertissements: string[] = [];
  if (texte.includes("{jour}") && cible !== "jour") avertissements.push("{jour} n'est rempli que pour un message aux volontaires d'un jour.");
  if (texte.includes("{créneau}") && cible !== "jour") avertissements.push("{créneau} n'est rempli que pour un message aux volontaires d'un jour.");
  if (texte.includes("{communauté}") && !communaute) avertissements.push("Aucun lien de communauté n'est enregistré dans Réglages : {communauté} restera vide.");
  const sansSexe = dest ? dest.filter((d) => !d.sexe).length : 0;
  if (ton === "fraternel" && texte.includes("{salutation}") && sansSexe > 0)
    avertissements.push(
      `Frère ou sœur non précisé pour ${sansSexe} personne${sansSexe > 1 ? "s" : ""} : indique-le dans la liste d'envoi (ce sera retenu pour les prochains messages), sinon leur message garde la formule neutre.`
    );
  if (/\[[A-ZÉ ]+\]/.test(texte)) avertissements.push("Remplace le texte entre crochets, par exemple [HEURE], avant d'envoyer.");

  const tracer = (mode: "individuel" | "groupe") => {
    const cle = `${mode}|${cleCampagne}`;
    if (traces.has(cle)) return;
    setTraces(new Set(traces).add(cle));
    api("/api/admin/messages/journal", {
      method: "POST",
      json: { cible: libelleCible, mode, nombre: dest?.length ?? 0, apercu: texte.slice(0, 120) },
    }).catch(() => {});
  };

  const marquer = (id: number, ok = true) => {
    const s = new Set(envoyes);
    if (ok) s.add(id);
    else s.delete(id);
    setEnvoyes(s);
    ecrireEnvoyes(cleCampagne, s);
  };

  const copierTexte = async (cle: string, valeur: string) => {
    setCopie((await copier(valeur)) ? cle : "");
    setTimeout(() => setCopie(""), 2000);
  };

  const telechargerContacts = () => {
    if (!dest?.length) return;
    const vcf = dest
      .map((d) => ["BEGIN:VCARD", "VERSION:3.0", `FN:${d.nom} (chantier)`, `TEL;TYPE=CELL:${d.telephone}`, "END:VCARD"].join("\r\n"))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([vcf], { type: "text/vcard" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `volontaires-${libelleCible.replace(/[^\w]+/g, "-")}.vcf` });
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const nbEnvoyes = dest ? dest.filter((d) => envoyes.has(d.id)).length : 0;
  const prochain = dest?.find((d) => !envoyes.has(d.id));

  return (
    <div className="messages">
      {DEMO && (
        <p className="astuce-demo">
          Démo : tous les numéros sont fictifs (+999…). WhatsApp s'ouvrira mais signalera un numéro invalide : aucun
          message ne peut partir vers une vraie personne. La publication dans un groupe fonctionne normalement.
        </p>
      )}
      <section className="carte">
        <h2>1. À qui ?</h2>
        {equipe ? (
          <div className="choix-cible" role="radiogroup">
            {(
              [
                ["tous", "Tous les volontaires"],
                ["jour", "Les volontaires d'un jour"],
                ["assemblee", "Une assemblée"],
                ["recrues", "Mes recrues"],
                ["hors_dates", "Jours à revoir (dates changées)"],
              ] as [Cible, string][]
            ).map(([v, l]) => (
              <button key={v} type="button" className={`puce ${cible === v ? "on" : ""}`} onClick={() => setCible(v)}>
                {l}
              </button>
            ))}
          </div>
        ) : (
          <p className="aide">En tant qu'homme clé, tu écris à tes recrues.</p>
        )}

        {cible === "jour" && config && (
          <div className="champs deux">
            <label className="champ">
              <span>Jour</span>
              <select value={jour} onChange={(e) => setJour(e.target.value)}>
                {config.jours.map((j) => (
                  <option key={j} value={j}>{long(j)}</option>
                ))}
              </select>
            </label>
            <label className="champ">
              <span>Qui ce jour-là ?</span>
              <select value={reserve} onChange={(e) => setReserve(e.target.value as Reserve)}>
                <option value="attendus">Les attendus (hors réserve)</option>
                <option value="reserve">Seulement la réserve</option>
                <option value="tous">Attendus et réserve</option>
              </select>
            </label>
          </div>
        )}
        {cible === "assemblee" && config && (
          <label className="champ">
            <span>Assemblée</span>
            <select value={assemblee} onChange={(e) => setAssemblee(e.target.value)}>
              {config.assemblees.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
        )}
        <label className="case-a-cocher filtre-mineurs">
          <input type="checkbox" checked={avecMineurs} onChange={(e) => setAvecMineurs(e.target.checked)} />
          <span>Seulement ceux qui ont des mineurs à leur charge</span>
        </label>
        <p className="compte-dest">
          {dest === null ? "Chargement…" : <><b>{dest.length}</b> destinataire{dest.length > 1 ? "s" : ""} · {libelleCible}</>}
        </p>
        {erreur && <p className="alerte">{erreur}</p>}
      </section>

      <section className="carte">
        <h2>2. Le message</h2>
        <div className="modeles">
          {MODELES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`puce ${texte === m.texte ? "on" : ""}`}
              onClick={() => {
                setTexte(m.texte);
                if (m.id === "mineurs") setAvecMineurs(true); // ce rappel ne concerne que ces volontaires
              }}
            >
              {m.titre}
            </button>
          ))}
        </div>
        <fieldset className="champ formule-appel">
          <legend>
            Formule d'appel <small>(remplace {"{salutation}"})</small>
          </legend>
          <div className="segment">
            <button type="button" className={ton === "neutre" ? "on" : ""} aria-pressed={ton === "neutre"} onClick={() => choisirTon("neutre")}>
              Neutre : « {moment} Jean »
            </button>
            <button type="button" className={ton === "fraternel" ? "on" : ""} aria-pressed={ton === "fraternel"} onClick={() => choisirTon("fraternel")}>
              Frère / sœur : « {moment} frère Jean »
            </button>
          </div>
          <div className="segment">
            {(["Bonjour", "Bonsoir"] as Moment[]).map((x) => (
              <button key={x} type="button" className={moment === x ? "on" : ""} aria-pressed={moment === x} onClick={() => setMoment(x)}>
                {x}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="champ">
          <span>Texte <small>(modifiable)</small></span>
          <textarea rows={5} value={texte} onChange={(e) => setTexte(e.target.value)} />
        </label>
        <p className="aide">
          Champs remplis automatiquement pour chaque personne :{" "}
          {CHAMPS.map((c) => (
            <button key={c} type="button" className="puce statique champ-auto" onClick={() => setTexte(`${texte} ${c}`)}>
              {c}
            </button>
          ))}
        </p>
        {avertissements.map((a) => (
          <p key={a} className="avertissement">{a}</p>
        ))}
        {dest && dest.length > 0 && (
          <div className="apercu-message">
            <small>Aperçu pour {dest[0].nom}</small>
            <p>{rendre(dest[0])}</p>
          </div>
        )}
      </section>

      <section className="carte">
        <h2>3. Envoyer</h2>

        <div className="sous-bloc">
          <h3>Dans la communauté ou un groupe</h3>
          <p className="aide">
            Un seul message pour tout le monde : WhatsApp s'ouvre avec le texte, choisis la discussion « Annonces » de la
            communauté (ou un groupe) puis envoie. {"{salutation}"} devient « {moment} à tous », {"{prénom}"} « à tous » et {"{lien}"} renvoie au lien
            personnel de chacun.
          </p>
          <div className="apercu-message"><p>{rendre(null)}</p></div>
          <div className="actions">
            <a className="bouton whatsapp" href={lienWhatsApp(rendre(null))} target="_blank" rel="noreferrer" onClick={() => tracer("groupe")}>
              Publier dans WhatsApp
            </a>
            <button type="button" className="bouton" onClick={() => { copierTexte("groupe", rendre(null)); tracer("groupe"); }}>
              {copie === "groupe" ? "Copié ✓" : "Copier le message"}
            </button>
            {communaute && (
              <a className="bouton discret" href={communaute} target="_blank" rel="noreferrer">
                Ouvrir la communauté
              </a>
            )}
          </div>
        </div>

        <div className="sous-bloc">
          <div className="titre-section">
            <h3>Un par un, message personnalisé</h3>
            {dest && dest.length > 0 && (
              <span className={`badge ${nbEnvoyes === dest.length ? "ok" : "presque"}`}>
                {nbEnvoyes} / {dest.length} envoyé{nbEnvoyes > 1 ? "s" : ""}
              </span>
            )}
          </div>
          <p className="aide">
            Touche « Envoyer » : WhatsApp s'ouvre sur la discussion de la personne avec son message. Envoie-le, reviens
            ici, puis passe au suivant. La liste retient qui a déjà reçu ce message sur cet appareil.
          </p>
          {dest && dest.length > 0 && (
            <div className="actions">
              {prochain && (
                <a
                  className="bouton whatsapp"
                  href={lienWhatsApp(rendre(prochain), prochain.telephone)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => { tracer("individuel"); marquer(prochain.id); }}
                >
                  Envoyer au suivant : {ton === "fraternel" && prochain.sexe ? `${CIVILITE[prochain.sexe]} ` : ""}
                  {prochain.nom.split(" ")[0]}
                </a>
              )}
              <button type="button" className="bouton" onClick={() => copierTexte("numeros", dest.map((d) => d.telephone).join("\n"))}>
                {copie === "numeros" ? "Copié ✓" : "Copier les numéros"}
              </button>
              <button type="button" className="bouton" onClick={telechargerContacts}>
                Contacts (.vcf)
              </button>
              {nbEnvoyes > 0 && (
                <button type="button" className="bouton discret" onClick={() => { setEnvoyes(new Set()); ecrireEnvoyes(cleCampagne, new Set()); }}>
                  Tout remettre à « à envoyer »
                </button>
              )}
            </div>
          )}
          {dest && dest.length === 0 && <p className="vide-msg">Aucun destinataire pour ce choix.</p>}
          {dest && dest.length > 0 && (
            <ul className="liste-envoi">
              {dest.map((d) => {
                const fait = envoyes.has(d.id);
                return (
                  <li key={d.id} className={fait ? "fait" : ""}>
                    <div>
                      <b>{d.nom}</b>
                      <small>
                        {d.telephone}
                        {d.creneau ? ` · ${CRENEAU_TEXTE[d.creneau]}` : ""}
                        {d.en_reserve ? " · réserve" : ""}
                        {d.nb_mineurs > 0 ? ` · +${d.nb_mineurs} mineur${d.nb_mineurs > 1 ? "s" : ""}` : ""}
                      </small>
                    </div>
                    {ton === "fraternel" && !fait && (
                      <span className="choix-sexe" role="group" aria-label={`Frère ou sœur : ${d.nom}`}>
                        {(["H", "F"] as Sexe[]).map((s) => (
                          <button
                            key={s}
                            type="button"
                            className={d.sexe === s ? "on" : ""}
                            aria-pressed={d.sexe === s}
                            onClick={() => noterSexe(d, d.sexe === s ? null : s)}
                          >
                            {s === "H" ? "Frère" : "Sœur"}
                          </button>
                        ))}
                      </span>
                    )}
                    {fait ? (
                      <button type="button" className="bouton petit discret" onClick={() => marquer(d.id, false)} title="Marquer à envoyer">
                        ✓ Envoyé
                      </button>
                    ) : (
                      <a
                        className="bouton petit whatsapp"
                        href={lienWhatsApp(rendre(d), d.telephone)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => { tracer("individuel"); marquer(d.id); }}
                      >
                        Envoyer
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="aide">
            Astuce : avec « Contacts (.vcf) » tu importes ces numéros dans ton téléphone, puis tu les ajoutes d'un coup à un
            groupe ou une liste de diffusion WhatsApp.
          </p>
        </div>
      </section>
    </div>
  );
}
