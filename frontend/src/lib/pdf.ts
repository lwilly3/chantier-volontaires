import { ECH } from "./imageGrille";

// Page A4, en points (1/72 de pouce)
const A4_PETIT = 595.28, A4_GRAND = 841.89, MARGE = 24;

/** Pixels du dessin, sans perte (compression Flate) ; en JPEG sur les navigateurs sans CompressionStream. */
async function pixels(canvas: HTMLCanvasElement): Promise<{ filtre: string; donnees: Uint8Array }> {
  if (typeof CompressionStream === "function") {
    const rgba = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
    const rgb = new Uint8Array((rgba.length / 4) * 3); // le fond est opaque : la transparence ne sert pas
    for (let i = 0, j = 0; i < rgba.length; i += 4) {
      rgb[j++] = rgba[i];
      rgb[j++] = rgba[i + 1];
      rgb[j++] = rgba[i + 2];
    }
    const flux = new Blob([rgb]).stream().pipeThrough(new CompressionStream("deflate"));
    return { filtre: "FlateDecode", donnees: new Uint8Array(await new Response(flux).arrayBuffer()) };
  }
  const jpeg = await new Promise<Blob>((ok, ko) =>
    canvas.toBlob((b) => (b ? ok(b) : ko(new Error("Image impossible à créer"))), "image/jpeg", 0.95));
  return { filtre: "DCTDecode", donnees: new Uint8Array(await jpeg.arrayBuffer()) };
}

/** Texte d'un champ du PDF, en UTF-16 (accents compris). */
function texte(t: string): string {
  let hex = "FEFF";
  for (let i = 0; i < t.length; i++) hex += t.charCodeAt(i).toString(16).padStart(4, "0").toUpperCase();
  return `<${hex}>`;
}

/** Le dessin sur une page A4 (en paysage s'il est plus large que haut), prête à imprimer. */
export async function enPdf(canvas: HTMLCanvasElement, titre: string): Promise<Blob> {
  const paysage = canvas.width > canvas.height;
  const pageL = paysage ? A4_GRAND : A4_PETIT, pageH = paysage ? A4_PETIT : A4_GRAND;
  // Tient dans la page ; un petit dessin (période courte) n'est pas agrandi au-delà de sa taille d'écran
  const ech = Math.min((pageL - 2 * MARGE) / canvas.width, (pageH - 2 * MARGE) / canvas.height, 1 / ECH);
  const l = canvas.width * ech, h = canvas.height * ech;
  const x = (pageL - l) / 2, y = pageH - MARGE - h; // centré, en haut de page
  const n = (v: number) => v.toFixed(2);

  const { filtre, donnees } = await pixels(canvas);
  const contenu = `q ${n(l)} 0 0 ${n(h)} ${n(x)} ${n(y)} cm /Im0 Do Q`;
  const encodeur = new TextEncoder();
  const morceaux: Uint8Array[] = [];
  const debuts: number[] = [];
  let taille = 0;
  const ecrire = (m: string | Uint8Array) => {
    const o = typeof m === "string" ? encodeur.encode(m) : m;
    morceaux.push(o);
    taille += o.length;
  };
  const objet = (corps: string, flux?: Uint8Array) => {
    debuts.push(taille);
    ecrire(`${debuts.length} 0 obj\n${corps}\n`);
    if (flux) {
      ecrire("stream\n");
      ecrire(flux);
      ecrire("\nendstream\n");
    }
    ecrire("endobj\n");
  };

  ecrire("%PDF-1.4\n%éééé\n");
  objet("<< /Type /Catalog /Pages 2 0 R >>");
  objet("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  objet(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(pageL)} ${n(pageH)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  objet(
    `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /${filtre} /Length ${donnees.length} >>`,
    donnees,
  );
  objet(`<< /Length ${contenu.length} >>`, encodeur.encode(contenu));
  objet(`<< /Title ${texte(titre)} /Producer ${texte("Chantier volontaires")} >>`);
  const xref = taille;
  ecrire(`xref\n0 ${debuts.length + 1}\n0000000000 65535 f \n`);
  for (const d of debuts) ecrire(`${String(d).padStart(10, "0")} 00000 n \n`);
  ecrire(`trailer\n<< /Size ${debuts.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(morceaux as BlobPart[], { type: "application/pdf" });
}
