// The search of a commune (the territories' map, chantier 4): an index of the day's communes, sent whole at the
// first use or a moment after the map is shown (never piecemeal, which would tell what is typed: lib/recherche.ts) and searched in the browser. Pure: the
// server writes it (`communesEnJson`), the browser reads it (`lireIndexCommunes`) and searches it (`chercherCommunes`).
// In the file, a commune is [its code without its département's, its name, its domains, its domains outside the EU],
// under its département's [code, name, list], so that no code is written twice.
import {
  adresseCommune,
  adresseDepartement,
  type FichierDepartement,
  type IndexTerritoires,
} from "./donnees/territoires";
import { comparable } from "./recherche";

export type CommuneRecherche = {
  /** The official code, five characters (« 35238 », « 2A004 », « 97411 »). */
  code: string;
  nom: string;
  /** Its département's code, and its name. */
  dep: string;
  depNom: string;
  /** Domains attached to the commune, and those among them whose retained seat is outside the EU. */
  n: number;
  h: number;
  /** The name as the search compares it (no accents, no case). */
  cle: string;
};

export type IndexCommunes = { communes: CommuneRecherche[] };

/** The file the browser loads: [version, [département's code, name, [[suffix, name, n, h], …]], …]. */
export type CommunesJson = { v: 1; d: [string, string, [string, string, number, number][]][] };

/**
 * The index as the server writes it, from the day's département files (their communes) and the index (their names and
 * their order, the codes'). A commune's figures: its domains, each once, and those whose retained seat is outside the EU.
 */
export function communesEnJson(
  index: IndexTerritoires,
  fichiers: ReadonlyMap<string, FichierDepartement>,
): CommunesJson {
  const d: CommunesJson["d"] = [];
  for (const [dep, departement] of index.departements) {
    const f = fichiers.get(dep);
    if (f === undefined) continue;
    d.push([
      dep,
      departement.nom,
      f.communes.map((c): [string, string, number, number] => [
        c.code.slice(dep.length),
        c.nom,
        c.domaines.length,
        // As the collection counts it (`repartitionDe`): a domain that does not answer is never « outside the EU ».
        c.domaines.filter((x) => x.repond && x.horsUE === true).length,
      ]),
    ]);
  }
  return { v: 1, d };
}

/**
 * The cache of the index's answer: shared 6 hours by the CDN when every département was read, 5 minutes when some were left
 * out (a short while: the next try reads them again).
 */
export const cacheCommunes = (manquants: number): string =>
  manquants === 0
    ? "public, max-age=0, s-maxage=21600, stale-while-revalidate=86400"
    : "public, max-age=0, s-maxage=300, stale-while-revalidate=300";

const CODE_DEP = /^(?:[0-9]{2}|2[AB]|9[78][0-9])$/;
const SUFFIXE = /^[0-9A-B]{2,3}$/;
const entier = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;

/** The index read from its file, checked at the border: null when the file is not what the server writes. */
export function lireIndexCommunes(valeur: unknown): IndexCommunes | null {
  if (typeof valeur !== "object" || valeur === null || (valeur as { v?: unknown }).v !== 1) return null;
  const liste = (valeur as { d?: unknown }).d;
  if (!Array.isArray(liste) || liste.length > 200) return null;
  const communes: CommuneRecherche[] = [];
  for (const brut of liste) {
    if (!Array.isArray(brut) || brut.length !== 3) return null;
    const [dep, depNom, suivantes] = brut as unknown[];
    if (typeof dep !== "string" || !CODE_DEP.test(dep) || typeof depNom !== "string" || !Array.isArray(suivantes))
      return null;
    for (const c of suivantes) {
      if (!Array.isArray(c) || c.length !== 4) return null;
      const [suffixe, nom, n, h] = c as unknown[];
      if (typeof suffixe !== "string" || !SUFFIXE.test(suffixe) || typeof nom !== "string" || nom.length > 120)
        return null;
      if (!entier(n) || !entier(h) || h > n) return null;
      communes.push({ code: `${dep}${suffixe}`, nom, dep, depNom, n, h, cle: comparable(nom) });
    }
    if (communes.length > 40000) return null;
  }
  return { communes };
}

/**
 * The communes that match what is typed, at most `max`, in the order of the names within each rank: those whose name
 * begins with it, then those with a word that begins with it, then (from three characters) those that contain it. Never
 * ranked by what they hold.
 */
export function chercherCommunes(index: IndexCommunes, saisie: string, max = 8): CommuneRecherche[] {
  const q = comparable(saisie).trim().replace(/\s+/g, " ");
  if (q.length < 2) return [];
  const rangs: CommuneRecherche[][] = [[], [], []];
  for (const c of index.communes) {
    // Every place where the text occurs is looked at, not the first one only: « en » opens the word « en » of
    // « Saint-Genest-en-Bresse », after having been found inside « Genest » (the fresh review of PR 55).
    let rang = -1;
    for (let pos = c.cle.indexOf(q); pos >= 0 && rang !== 0; pos = c.cle.indexOf(q, pos + 1)) {
      if (pos === 0) rang = 0;
      else if (/[^a-z0-9]/.test(c.cle.charAt(pos - 1))) rang = 1;
      else if (q.length >= 3 && rang < 0) rang = 2;
      if (rang === 1) break;
    }
    if (rang >= 0) rangs[rang]?.push(c);
  }
  const parNom = (a: CommuneRecherche, b: CommuneRecherche) =>
    a.nom.localeCompare(b.nom, "fr") || a.code.localeCompare(b.code);
  return rangs.flatMap((r) => r.sort(parNom)).slice(0, max);
}

/** The addresses of the commune's page and of its département's, in French (`chemin(langue, …)` makes the English one). */
export const adresseDeCommune = (c: CommuneRecherche) => adresseCommune(c.code, c.nom);
export const adresseDuDepartement = (c: CommuneRecherche) => adresseDepartement(c.dep, c.depNom);
