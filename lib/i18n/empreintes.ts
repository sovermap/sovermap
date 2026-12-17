// The fingerprint of every French text, kept beside its translation (chantier 8, H.5). tests/i18n-empreintes.test.ts
// compares the fingerprints of today's French texts with `empreintes-fr.json`, written the last time the English was
// read against the French: a French text that changed since then makes the test fail until the English is read again
// and `npm run i18n:empreintes` is run. Pure: no server module, so that the test and the script share it.
import { createHash } from "node:crypto";

/** Every text of a value, by its path: a string as it is, a function by its code (its words are in it), in order. */
export function feuilles(valeur: unknown, chemin: string, sortie = new Map<string, string>()): Map<string, string> {
  if (typeof valeur === "string") sortie.set(chemin, valeur);
  else if (typeof valeur === "function") sortie.set(chemin, valeur.toString().replace(/\s+/g, " ").trim());
  else if (Array.isArray(valeur)) valeur.forEach((v, i) => feuilles(v, `${chemin}[${i}]`, sortie));
  else if (typeof valeur === "object" && valeur !== null)
    for (const [cle, v] of Object.entries(valeur)) feuilles(v, `${chemin}.${cle}`, sortie);
  return sortie;
}

/** Twelve hexadecimal digits of the text's SHA-256: enough to see a change, short enough to read in a diff. */
export const empreinte = (texte: string): string =>
  createHash("sha256").update(texte, "utf8").digest("hex").slice(0, 12);

/** The fingerprints of the French words of the site, by path, in a fixed order. */
export function empreintesFrancaises(groupes: Readonly<Record<string, unknown>>): Record<string, string> {
  const sortie: Record<string, string> = {};
  for (const [nom, valeur] of Object.entries(groupes))
    for (const [chemin, texte] of feuilles(valeur, nom)) sortie[chemin] = empreinte(texte);
  return sortie;
}
