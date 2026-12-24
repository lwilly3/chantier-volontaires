import { court, ENTETES_SEMAINE, intervalle, jourSemaine, long, numeroJour, semaines, titreMarge, versDate } from "./dates";
import { niveau } from "./couverture";
import type { JourCouverture } from "./types";

// Couleurs fixes (thème clair) : l'image doit rester lisible une fois partagée, quel que soit le thème de l'écran
const FOND = "#ffffff";
const TEXTE = "#1d2a27";
const TEXTE_2 = "#5f6b67";
const PRIMAIRE = [0x1f, 0x4e, 0x46];
const DANGER = [0xb4, 0x38, 0x2e];
/** Pixels de l'image par unité de dessin : netteté sur les écrans de téléphone et à l'impression. */
export const ECH = 2;
const POLICE = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Rectangle à coins arrondis ; coins droits sur les navigateurs d'avant 2022, qui n'ont pas roundRect. */
function arrondi(ctx: CanvasRenderingContext2D, x: number, y: number, l: number, h: number, r: number) {
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, l, h, r);
  else ctx.rect(x, y, l, h);
}

/** Répartit des mentions (« 92 volontaires inscrits », « Assemblée A : 46 »…) sur autant de lignes qu'il faut. */
function enLignes(ctx: CanvasRenderingContext2D, mentions: string[], largeurMax: number): string[] {
  ctx.font = `600 13px ${POLICE}`;
  const lignes: string[] = [];
  for (const m of mentions) {
    const essai = lignes.length ? `${lignes[lignes.length - 1]} · ${m}` : m;
    if (lignes.length && ctx.measureText(essai).width <= largeurMax) lignes[lignes.length - 1] = essai;
    else lignes.push(m);
  }
  return lignes;
}

/** État des inscriptions, sous le titre : situe l'image pour celui qui la reçoit. */
function dessinerInscrits(ctx: CanvasRenderingContext2D, lignes: string[], x: number, y: number) {
  ctx.textAlign = "left";
  ctx.fillStyle = TEXTE;
  ctx.font = `600 13px ${POLICE}`;
  lignes.forEach((l, i) => ctx.fillText(l, x, y + i * 19));
}

const melange = (c: number[], part: number) =>
  `rgb(${c.map((v) => Math.round(v * part + 255 * (1 - part))).join(",")})`;

/** Dessine la grille compétences × jours. */
export function imageGrille(
  jours: JourCouverture[], lignes: string[], max: number, exporteLe: Date,
  /** Compétences mises en évidence à l'écran : elles ressortent de la même façon dans l'image. */
  actives: ReadonlySet<string> = new Set(),
  /** État des inscriptions à rappeler sous le titre (total, puis une mention par assemblée). */
  inscrits: string[] = [],
): HTMLCanvasElement {
  const CASE = 30, PAS = 32, MARGE = 20;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;

  ctx.font = `600 13px ${POLICE}`;
  const colNoms = Math.ceil(Math.max(...lignes.map((l) => ctx.measureText(l).width))) + 26;
  const largeur = Math.max(MARGE * 2 + colNoms + jours.length * PAS, 560);
  const lignesInscrits = enLignes(ctx, inscrits, largeur - MARGE * 2);
  const hautTitre = 54 + lignesInscrits.length * 19 + (lignesInscrits.length ? 6 : 0), hautEntete = 50;
  const marge = jours.filter((j) => j.marge);
  const hautPied = 62 + (marge.length ? 18 : 0);
  const hauteur = MARGE + hautTitre + hautEntete + lignes.length * PAS + hautPied + MARGE - 8;
  canvas.width = largeur * ECH;
  canvas.height = hauteur * ECH;
  ctx.scale(ECH, ECH);
  ctx.fillStyle = FOND;
  ctx.fillRect(0, 0, largeur, hauteur);
  ctx.textBaseline = "middle";

  // Titre
  ctx.fillStyle = TEXTE;
  ctx.font = `800 18px ${POLICE}`;
  ctx.fillText("Compétences par jour", MARGE, MARGE + 10);
  ctx.fillStyle = TEXTE_2;
  ctx.font = `13px ${POLICE}`;
  // Date et heure de l'export : permet de distinguer une image récente d'une plus ancienne
  const quand = exporteLe.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const heure = exporteLe.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  ctx.fillText(`Volontaires attendus · exporté le ${quand} à ${heure}`, MARGE, MARGE + 34);
  dessinerInscrits(ctx, lignesInscrits, MARGE, MARGE + 58);

  // En-têtes : mois, puis jour de la semaine et numéro
  const x0 = MARGE + colNoms;
  const yEntete = MARGE + hautTitre;
  let moisPrecedent = "";
  jours.forEach((j, i) => {
    const x = x0 + i * PAS;
    const mois = j.jour.slice(0, 7);
    if (mois !== moisPrecedent) {
      moisPrecedent = mois;
      ctx.textAlign = "left";
      ctx.fillStyle = TEXTE_2;
      ctx.font = `700 11px ${POLICE}`;
      ctx.fillText(versDate(j.jour).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }).toUpperCase(), x, yEntete + 6);
    }
    ctx.textAlign = "center";
    ctx.fillStyle = TEXTE_2;
    ctx.font = `600 10px ${POLICE}`;
    ctx.fillText(ENTETES_SEMAINE[jourSemaine(j.jour) - 1]?.[0] ?? "", x + CASE / 2, yEntete + 24);
    ctx.fillStyle = TEXTE;
    ctx.font = `700 13px ${POLICE}`;
    ctx.fillText(numeroJour(j.jour), x + CASE / 2, yEntete + 38);
  });

  // Lignes
  const y0 = yEntete + hautEntete;
  lignes.forEach((nom, li) => {
    const y = y0 + li * PAS;
    const active = actives.has(nom);
    // Comme à l'écran : la ligne choisie porte un nom sur fond foncé, les autres sont atténuées
    ctx.globalAlpha = actives.size > 0 && !active ? 0.3 : 1;
    if (active) {
      ctx.fillStyle = melange(PRIMAIRE, 1);
      ctx.beginPath();
      arrondi(ctx, MARGE, y + 2, colNoms - 8, CASE - 4, 6);
      ctx.fill();
    }
    ctx.textAlign = "left";
    ctx.fillStyle = active ? "#ffffff" : TEXTE;
    ctx.font = `600 13px ${POLICE}`;
    ctx.fillText(nom, MARGE + 8, y + CASE / 2);
    jours.forEach((j, i) => {
      const n = j.par_competence[nom] ?? 0;
      const part = n / max;
      const x = x0 + i * PAS;
      ctx.fillStyle = n ? melange(PRIMAIRE, 0.14 + part * 0.76) : melange(DANGER, 0.13);
      ctx.beginPath();
      arrondi(ctx, x, y, CASE, CASE, 6);
      ctx.fill();
      ctx.textAlign = "center";
      ctx.fillStyle = n === 0 ? melange(DANGER, 1) : part > 0.55 ? "#ffffff" : TEXTE;
      ctx.font = `700 13px ${POLICE}`;
      ctx.fillText(String(n), x + CASE / 2, y + CASE / 2 + 1);
    });
    ctx.globalAlpha = 1;
  });

  // Trait pointillé devant le premier jour de marge
  const iMarge = jours.findIndex((j) => j.marge);
  if (iMarge >= 0) {
    const x = x0 + iMarge * PAS - 1;
    ctx.strokeStyle = TEXTE_2;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(x, yEntete + 16);
    ctx.lineTo(x, y0 + lignes.length * PAS - 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Pied : comment lire les chiffres
  const yPied = y0 + lignes.length * PAS + 16;
  ctx.textAlign = "left";
  ctx.fillStyle = TEXTE_2;
  ctx.font = `12px ${POLICE}`;
  ctx.fillText("En rouge : personne ce jour-là. Hors réserve.", MARGE, yPied);
  ctx.fillText("Une personne qui a plusieurs compétences compte dans chacune.", MARGE, yPied + 18);
  ctx.fillText("Une demi-journée compte comme une journée.", MARGE, yPied + 36);
  if (marge.length) {
    ctx.fillText(
      `Après le trait pointillé : marge en cas de retard (${intervalle(marge[0].jour, marge[marge.length - 1].jour)}).`,
      MARGE, yPied + 54,
    );
  }

  return canvas;
}

const NIVEAUX: Record<ReturnType<typeof niveau>, { fond: string; texte: string }> = {
  vide: { fond: "#e7e2d7", texte: TEXTE },
  faible: { fond: melange([0xf2, 0xc4, 0x6b], 0.7), texte: TEXTE },
  ok: { fond: melange([0x8c, 0xc4, 0x9a], 0.65), texte: TEXTE },
  presque: { fond: melange([0xe8, 0x8b, 0x3e], 0.7), texte: TEXTE },
  complet: { fond: melange([0xc7, 0x4b, 0x3f], 0.75), texte: "#ffffff" },
};

/** Dessine le calendrier « Couverture par jour » (semaines lun → sam). */
export function imageCalendrier(
  jours: JourCouverture[], plafond: number, seuil: number, exporteLe: Date, inscrits: string[] = [],
  /** Comme à l'écran : le grand chiffre additionne les mineurs accompagnés aux inscrits. */
  avecMineurs = false,
): HTMLCanvasElement {
  const MARGE = 20, LARG = 118, HAUT = 62, ESP = 6;
  // Les semaines de la période prévue, puis celles de la marge sous un séparateur
  const joursMarge = jours.filter((j) => j.marge).map((j) => j.jour);
  const prevues = semaines(jours.filter((j) => !j.marge).map((j) => j.jour));
  const grille = [...prevues, ...semaines(joursMarge)];
  const SEPARATEUR = joursMarge.length ? 34 : 0;
  const parJour = new Map(jours.map((j) => [j.jour, j]));
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const largeur = MARGE * 2 + 6 * LARG + 5 * ESP;
  const lignesInscrits = enLignes(ctx, inscrits, largeur - MARGE * 2);
  const hautTitre = 54 + lignesInscrits.length * 19 + (lignesInscrits.length ? 6 : 0);
  const hautLegende = 34, hautEntete = 22, hautPied = 44 + (joursMarge.length ? 18 : 0);
  const y0 = MARGE + hautTitre + hautLegende + hautEntete;
  const hauteur = y0 + grille.length * (HAUT + ESP) + SEPARATEUR + hautPied + MARGE - 8;
  canvas.width = largeur * ECH;
  canvas.height = hauteur * ECH;
  ctx.scale(ECH, ECH);
  ctx.fillStyle = FOND;
  ctx.fillRect(0, 0, largeur, hauteur);
  ctx.textBaseline = "middle";

  // Titre et date d'export
  ctx.fillStyle = TEXTE;
  ctx.font = `800 18px ${POLICE}`;
  ctx.fillText("Couverture par jour", MARGE, MARGE + 10);
  ctx.fillStyle = TEXTE_2;
  ctx.font = `13px ${POLICE}`;
  const quand = exporteLe.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const heure = exporteLe.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  ctx.fillText(`${avecMineurs ? "Inscrits et mineurs" : "Inscrits"} par jour · exporté le ${quand} à ${heure}`, MARGE, MARGE + 34);
  // Mention bien visible, en haut à droite : les chiffres comptent-ils les mineurs accompagnés ?
  const mention = avecMineurs ? "MINEURS INCLUS" : "MINEURS NON INCLUS";
  ctx.font = `800 12px ${POLICE}`;
  const lMention = ctx.measureText(mention).width + 24;
  ctx.fillStyle = avecMineurs ? melange(PRIMAIRE, 1) : FOND;
  ctx.beginPath();
  arrondi(ctx, largeur - MARGE - lMention, MARGE - 2, lMention, 26, 13);
  ctx.fill();
  if (!avecMineurs) {
    ctx.strokeStyle = TEXTE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    arrondi(ctx, largeur - MARGE - lMention + 1, MARGE - 1, lMention - 2, 24, 12);
    ctx.stroke();
  }
  ctx.fillStyle = avecMineurs ? "#ffffff" : TEXTE;
  ctx.textAlign = "center";
  ctx.fillText(mention, largeur - MARGE - lMention / 2, MARGE + 12);
  ctx.textAlign = "left";
  dessinerInscrits(ctx, lignesInscrits, MARGE, MARGE + 58);

  // Légende des couleurs
  let xl = MARGE;
  const yl = MARGE + hautTitre;
  ctx.font = `700 11px ${POLICE}`;
  for (const [n, libelle] of [["vide", "0"], ["faible", "faible"], ["ok", "bon"], ["presque", `≥ ${seuil}`], ["complet", "plein"]] as const) {
    const l = ctx.measureText(libelle).width + 16;
    ctx.fillStyle = NIVEAUX[n].fond;
    ctx.beginPath();
    arrondi(ctx, xl, yl, l, 20, 6);
    ctx.fill();
    ctx.fillStyle = NIVEAUX[n].texte;
    ctx.textAlign = "center";
    ctx.fillText(libelle, xl + l / 2, yl + 11);
    xl += l + 5;
  }
  if (joursMarge.length) {
    const l = ctx.measureText("marge").width + 16;
    ctx.strokeStyle = TEXTE_2;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    arrondi(ctx, xl + 1, yl + 1, l, 18, 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = TEXTE_2;
    ctx.textAlign = "center";
    ctx.fillText("marge", xl + 1 + l / 2, yl + 11);
  }
  ctx.textAlign = "left";

  // Jours de la semaine
  ctx.fillStyle = TEXTE_2;
  ctx.font = `700 11px ${POLICE}`;
  ctx.textAlign = "center";
  ENTETES_SEMAINE.forEach((n, i) => ctx.fillText(n.toUpperCase(), MARGE + i * (LARG + ESP) + LARG / 2, y0 - 12));

  // Séparateur avant les jours de marge
  if (joursMarge.length) {
    const ys = y0 + prevues.length * (HAUT + ESP);
    ctx.strokeStyle = TEXTE_2;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(MARGE, ys + 6);
    ctx.lineTo(largeur - MARGE, ys + 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = "left";
    ctx.fillStyle = TEXTE;
    ctx.font = `700 13px ${POLICE}`;
    ctx.fillText(titreMarge(joursMarge), MARGE, ys + 21);
  }

  // Cases
  let premiere = true;
  grille.forEach((s, li) => {
    s.cases.forEach((iso, i) => {
      if (!iso) return;
      const j = parJour.get(iso)!;
      const x = MARGE + i * (LARG + ESP);
      const y = y0 + li * (HAUT + ESP) + (j.marge ? SEPARATEUR : 0);
      const { fond, texte } = NIVEAUX[niveau(j, plafond)];
      // Jour de marge : contour pointillé, et pas de fond tant que personne n'y est inscrit
      if (!(j.marge && j.total === 0)) {
        ctx.fillStyle = fond;
        ctx.beginPath();
        arrondi(ctx, x, y, LARG, HAUT, 10);
        ctx.fill();
      }
      if (j.marge) {
        ctx.strokeStyle = TEXTE_2;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        arrondi(ctx, x + 1, y + 1, LARG - 2, HAUT - 2, 9);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = texte;
      ctx.textAlign = "left";
      // Le mois est rappelé sur la première case et à chaque 1er du mois
      const avecMois = premiere || versDate(iso).getDate() === 1 || iso === joursMarge[0];
      premiere = false;
      ctx.globalAlpha = 0.8;
      ctx.font = `600 11px ${POLICE}`;
      ctx.fillText(avecMois ? court(iso).split(" ").slice(1).join(" ") : numeroJour(iso), x + 8, y + 13);
      ctx.globalAlpha = 1;
      const affiche = j.total + (avecMineurs ? j.mineurs : 0);
      ctx.font = `800 20px ${POLICE}`;
      ctx.fillText(String(affiche), x + 8, y + 35);
      if (j.constate) {
        const decalage = ctx.measureText(String(affiche)).width + 7;
        ctx.globalAlpha = 0.75;
        ctx.font = `700 11px ${POLICE}`;
        ctx.fillText(`✓${j.constate.adultes}`, x + 8 + decalage, y + 37);
        ctx.globalAlpha = 1;
      }
      // Jauge de remplissage
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.beginPath();
      arrondi(ctx, x + 8, y + HAUT - 11, LARG - 16, 4, 2);
      ctx.fill();
      const part = Math.min(1, affiche / plafond);
      if (part > 0) {
        ctx.fillStyle = texte;
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        arrondi(ctx, x + 8, y + HAUT - 11, (LARG - 16) * part, 4, 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    });
  });

  // Pied : comment lire les chiffres
  let yPied = y0 + grille.length * (HAUT + ESP) + SEPARATEUR + 12;
  ctx.textAlign = "left";
  ctx.fillStyle = TEXTE_2;
  ctx.font = `12px ${POLICE}`;
  ctx.fillText(
    avecMineurs
      ? `Grand chiffre : volontaires inscrits (réserve comprise) et mineurs accompagnés (plafond : ${plafond} par jour).`
      : `Grand chiffre : volontaires inscrits ce jour-là, réserve comprise, sans les mineurs (plafond : ${plafond} par jour).`,
    MARGE, yPied,
  );
  if (joursMarge.length) {
    yPied += 18;
    ctx.fillText("Marge : jours qui n'ont lieu que si le chantier se prolonge au-delà de la fin prévue.", MARGE, yPied);
  }
  if (jours.some((j) => j.constate)) ctx.fillText("✓ : présents constatés sur place.", MARGE, yPied + 18);

  return canvas;
}

/** Coupe un libellé en lignes qui tiennent dans la largeur donnée (la police doit déjà être réglée). */
function couper(ctx: CanvasRenderingContext2D, texte: string, largeurMax: number): string[] {
  const lignes: string[] = [];
  for (const mot of texte.split(" ")) {
    const essai = lignes.length ? `${lignes[lignes.length - 1]} ${mot}` : mot;
    if (lignes.length && ctx.measureText(essai).width <= largeurMax) lignes[lignes.length - 1] = essai;
    else lignes.push(mot);
  }
  return lignes;
}

/** Dessine la fiche d'un jour : prévisions (attendus, repas, mineurs, créneaux), assemblées et compétences.
 *  Aucun nom : l'image peut être transmise à la cuisine ou aux responsables de travaux. */
export function imageJour(jour: JourCouverture, plafond: number, exporteLe: Date, titreChantier = ""): HTMLCanvasElement {
  const MARGE = 20, LARGEUR = 460, ESP = 8, H_TUILE = 76, H_PUCE = 28;
  const utile = LARGEUR - MARGE * 2;
  const lTuile = (utile - ESP) / 2;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const s = (n: number) => (n > 1 ? "s" : "");

  const tuiles: { valeur: string; libelle: string; fond: string }[] = [
    { valeur: String(jour.presents), libelle: `volontaire${s(jour.presents)} attendu${s(jour.presents)}`, fond: "#efeae0" },
    { valeur: String(jour.presents + jour.mineurs), libelle: `repas à prévoir${jour.mineurs > 0 ? " (mineurs inclus)" : ""}`, fond: "#efeae0" },
  ];
  if (jour.probables != null)
    tuiles.push({
      valeur: `≈ ${jour.probables}`,
      libelle: `présents probables${jour.repas_probables != null ? ` · ≈ ${jour.repas_probables} repas` : ""}`,
      fond: melange([0xe0, 0xa4, 0x3a], 0.2),
    });
  if (jour.mineurs > 0)
    tuiles.push({ valeur: `+${jour.mineurs}`, libelle: `mineur${s(jour.mineurs)} accompagné${s(jour.mineurs)}`, fond: "#efeae0" });
  tuiles.push({ valeur: String(jour.matin), libelle: "le matin", fond: "#efeae0" });
  tuiles.push({ valeur: String(jour.apres_midi), libelle: "l'après-midi", fond: "#efeae0" });
  if (jour.reserve > 0) tuiles.push({ valeur: String(jour.reserve), libelle: "en réserve", fond: melange(DANGER, 0.14) });

  // Pastilles « libellé : nombre », réparties sur autant de lignes qu'il faut
  type Puce = { libelle: string; nombre: string; x: number; ligne: number; l: number };
  const placer = (entrees: [string, number][]): { puces: Puce[]; lignes: number } => {
    const puces: Puce[] = [];
    let x = 0, ligne = 0;
    for (const [nom, n] of entrees) {
      ctx.font = `13px ${POLICE}`;
      const lLibelle = ctx.measureText(`${nom} : `).width;
      ctx.font = `700 13px ${POLICE}`;
      const l = Math.min(utile, lLibelle + ctx.measureText(String(n)).width + 22);
      if (x > 0 && x + l > utile) {
        x = 0;
        ligne++;
      }
      puces.push({ libelle: `${nom} : `, nombre: String(n), x, ligne, l });
      x += l + 6;
    }
    return { puces, lignes: puces.length ? ligne + 1 : 0 };
  };
  const groupes = [
    { titre: "PAR ASSEMBLÉE", ...placer(Object.entries(jour.par_assemblee)) },
    { titre: "COMPÉTENCES ANNONCÉES", ...placer(Object.entries(jour.par_competence)) },
  ].filter((g) => g.puces.length > 0);

  // Avis à la cuisine, sous les chiffres : ce sont des prévisions, pas un nombre ferme
  const AVIS_TITRE = "Pour l'équipe cuisine";
  const AVIS =
    "Ces chiffres sont une indication : le nombre réel de présents peut être plus élevé ou plus bas. " +
    "Merci d'en tenir compte dans les quantités.";
  ctx.font = `13px ${POLICE}`;
  const lignesAvis = couper(ctx, AVIS, utile - 28);
  const hautAvis = 36 + lignesAvis.length * 17 + 10;

  const hautTitre = 70 + (titreChantier ? 20 : 0);
  const hautTuiles = Math.ceil(tuiles.length / 2) * (H_TUILE + ESP) + hautAvis + ESP;
  const hautGroupes = groupes.reduce((h, g) => h + 26 + g.lignes * (H_PUCE + 6) + 6, 0);
  const aCompetences = Object.keys(jour.par_competence).length > 0;
  const hautPied = 18 + (aCompetences ? 18 : 0) + (jour.marge ? 18 : 0);
  const hauteur = MARGE + hautTitre + hautTuiles + 8 + hautGroupes + hautPied + MARGE;
  canvas.width = LARGEUR * ECH;
  canvas.height = hauteur * ECH;
  ctx.scale(ECH, ECH);
  ctx.fillStyle = FOND;
  ctx.fillRect(0, 0, LARGEUR, hauteur);
  ctx.textBaseline = "middle";

  // Titre : chantier, jour, puis total / plafond à droite
  let y = MARGE;
  if (titreChantier) {
    ctx.fillStyle = TEXTE_2;
    ctx.font = `700 11px ${POLICE}`;
    ctx.fillText(titreChantier.toUpperCase(), MARGE, y + 6);
    y += 20;
  }
  const badge = `${jour.total} / ${plafond}`;
  ctx.font = `700 13px ${POLICE}`;
  const lBadge = ctx.measureText(badge).width + 20;
  const { fond, texte } = NIVEAUX[niveau(jour, plafond)];
  ctx.fillStyle = fond;
  ctx.beginPath();
  arrondi(ctx, LARGEUR - MARGE - lBadge, y, lBadge, 24, 12);
  ctx.fill();
  ctx.fillStyle = texte;
  ctx.textAlign = "center";
  ctx.fillText(badge, LARGEUR - MARGE - lBadge / 2, y + 13);
  ctx.textAlign = "left";
  ctx.fillStyle = TEXTE;
  ctx.font = `800 20px ${POLICE}`;
  ctx.fillText(long(jour.jour), MARGE, y + 12);
  ctx.fillStyle = TEXTE_2;
  ctx.font = `12px ${POLICE}`;
  const quand = exporteLe.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const heure = exporteLe.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  ctx.fillText(`Prévisions${jour.marge ? " (jour de marge)" : ""} · exporté le ${quand} à ${heure}`, MARGE, y + 40);
  y = MARGE + hautTitre;

  // Tuiles de chiffres, sur deux colonnes
  tuiles.forEach((t, i) => {
    const x = MARGE + (i % 2) * (lTuile + ESP);
    const yt = y + Math.floor(i / 2) * (H_TUILE + ESP);
    ctx.fillStyle = t.fond;
    ctx.beginPath();
    arrondi(ctx, x, yt, lTuile, H_TUILE, 10);
    ctx.fill();
    ctx.fillStyle = TEXTE;
    ctx.font = `800 22px ${POLICE}`;
    ctx.fillText(t.valeur, x + 12, yt + 22);
    ctx.fillStyle = TEXTE_2;
    ctx.font = `13px ${POLICE}`;
    couper(ctx, t.libelle, lTuile - 24).slice(0, 2).forEach((l, n) => ctx.fillText(l, x + 12, yt + 45 + n * 16));
  });
  // Avis à la cuisine : encadré teinté, trait d'accent à gauche
  const ya = y + Math.ceil(tuiles.length / 2) * (H_TUILE + ESP);
  ctx.fillStyle = melange([0xe0, 0xa4, 0x3a], 0.2);
  ctx.beginPath();
  arrondi(ctx, MARGE, ya, utile, hautAvis, 10);
  ctx.fill();
  ctx.fillStyle = melange([0xe0, 0xa4, 0x3a], 1);
  ctx.beginPath();
  arrondi(ctx, MARGE, ya, 5, hautAvis, 2);
  ctx.fill();
  ctx.fillStyle = TEXTE;
  ctx.font = `700 13px ${POLICE}`;
  ctx.fillText(AVIS_TITRE, MARGE + 16, ya + 18);
  ctx.font = `13px ${POLICE}`;
  lignesAvis.forEach((l, n) => ctx.fillText(l, MARGE + 16, ya + 40 + n * 17));
  y += hautTuiles + 8;

  // Assemblées puis compétences
  for (const g of groupes) {
    ctx.fillStyle = TEXTE_2;
    ctx.font = `700 11px ${POLICE}`;
    ctx.fillText(g.titre, MARGE, y + 10);
    y += 26;
    for (const p of g.puces) {
      const yp = y + p.ligne * (H_PUCE + 6);
      ctx.fillStyle = "#efeae0";
      ctx.beginPath();
      arrondi(ctx, MARGE + p.x, yp, p.l, H_PUCE, H_PUCE / 2);
      ctx.fill();
      ctx.fillStyle = TEXTE;
      ctx.font = `13px ${POLICE}`;
      ctx.fillText(p.libelle, MARGE + p.x + 11, yp + H_PUCE / 2 + 1);
      const decalage = ctx.measureText(p.libelle).width;
      ctx.font = `700 13px ${POLICE}`;
      ctx.fillText(p.nombre, MARGE + p.x + 11 + decalage, yp + H_PUCE / 2 + 1);
    }
    y += g.lignes * (H_PUCE + 6) + 6;
  }

  // Pied : comment lire les chiffres
  ctx.fillStyle = TEXTE_2;
  ctx.font = `12px ${POLICE}`;
  y += 8;
  ctx.fillText(`${badge} : inscrits ce jour-là, réserve comprise, sur le plafond du jour.`, MARGE, y);
  if (aCompetences) ctx.fillText("Une personne qui a plusieurs compétences compte dans chacune.", MARGE, (y += 18));
  if (jour.marge) ctx.fillText("Jour de marge : n'a lieu que si le chantier se prolonge.", MARGE, (y += 18));

  return canvas;
}

/** Le dessin en fichier PNG. */
export function enPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((ok, ko) => canvas.toBlob((b) => (b ? ok(b) : ko(new Error("Image impossible à créer"))), "image/png"));
}

/** Sur téléphone : feuille de partage (WhatsApp…). Sinon, ou si le partage de fichiers n'existe pas : téléchargement. */
export async function partagerFichier(blob: Blob, nom: string, titre: string): Promise<void> {
  const fichier = new File([blob], nom, { type: blob.type });
  const tactile = window.matchMedia("(pointer: coarse)").matches;
  if (tactile && navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier], title: titre });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // partage annulé par la personne
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
