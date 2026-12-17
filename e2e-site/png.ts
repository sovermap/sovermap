// A small reader of the PNG images that Chromium's screencast sends (8 bits, RGB or RGBA, not interlaced): a test that
// compares hundreds of frames decodes them here, in Node, and not in the page (which would be swamped by them).
import { inflateSync } from "node:zlib";

export type Image = { largeur: number; hauteur: number; pixels: Uint8Array };

/** The pixels of a PNG, four bytes each (red, green, blue, alpha). */
export function lirePng(tampon: Buffer): Image {
  let p = 8;
  let largeur = 0;
  let hauteur = 0;
  let canaux = 4;
  const morceaux: Buffer[] = [];
  while (p < tampon.length) {
    const longueur = tampon.readUInt32BE(p);
    const type = tampon.toString("latin1", p + 4, p + 8);
    if (type === "IHDR") {
      largeur = tampon.readUInt32BE(p + 8);
      hauteur = tampon.readUInt32BE(p + 12);
      if (tampon[p + 16] !== 8 || tampon[p + 20] !== 0 || ![2, 6].includes(tampon[p + 17] ?? 0))
        throw new Error("PNG : seulement 8 bits, rouge-vert-bleu avec ou sans alpha, sans entrelacement");
      canaux = tampon[p + 17] === 2 ? 3 : 4;
    }
    if (type === "IDAT") morceaux.push(tampon.subarray(p + 8, p + 8 + longueur));
    p += 12 + longueur;
  }
  const brut = inflateSync(Buffer.concat(morceaux));
  const ligne = largeur * canaux;
  const pixels = new Uint8Array(largeur * hauteur * 4);
  let precedente = new Uint8Array(ligne);
  let q = 0;
  for (let y = 0; y < hauteur; y += 1) {
    const filtre = brut[q]!;
    q += 1;
    const courante = new Uint8Array(ligne);
    for (let i = 0; i < ligne; i += 1) {
      const x = brut[q + i]!;
      const a = i >= canaux ? courante[i - canaux]! : 0;
      const b = precedente[i]!;
      const c = i >= canaux ? precedente[i - canaux]! : 0;
      let v: number;
      if (filtre === 0) v = x;
      else if (filtre === 1) v = x + a;
      else if (filtre === 2) v = x + b;
      else if (filtre === 3) v = x + ((a + b) >> 1);
      else {
        const pp = a + b - c;
        const pa = Math.abs(pp - a);
        const pb = Math.abs(pp - b);
        const pc = Math.abs(pp - c);
        v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      courante[i] = v & 255;
    }
    q += ligne;
    for (let i = 0; i < largeur; i += 1) {
      const o = (y * largeur + i) * 4;
      pixels[o] = courante[i * canaux]!;
      pixels[o + 1] = courante[i * canaux + 1]!;
      pixels[o + 2] = courante[i * canaux + 2]!;
      pixels[o + 3] = 255;
    }
    precedente = courante;
  }
  return { largeur, hauteur, pixels };
}

/** How many pixels differ by more than `seuil` levels (of 255) on any of the three colours; the sizes must be the same. */
export function pixelsDifferents(a: Image, b: Image, seuil: number): number {
  if (a.largeur !== b.largeur || a.hauteur !== b.hauteur) return a.largeur * a.hauteur;
  let n = 0;
  for (let i = 0; i < a.pixels.length; i += 4)
    if (
      Math.abs(a.pixels[i]! - b.pixels[i]!) > seuil ||
      Math.abs(a.pixels[i + 1]! - b.pixels[i + 1]!) > seuil ||
      Math.abs(a.pixels[i + 2]! - b.pixels[i + 2]!) > seuil
    )
      n += 1;
  return n;
}
