// The figures of the day that the pages of answers name (the frequently asked questions, « Citer Sovermap »; brief of
// chantier 4, G.2): never written by hand in a text, always read from the day's published files by the functions that
// the other pages use, and written in the page's language. Pure: the page reads the files, this module assembles.
import type { Chiffres } from "@/lib/donnees/atlas";
import type { Ministere } from "@/lib/donnees/ministeres";
import type { DonneesOuvertes } from "@/lib/donnees/ouvertes";
import type { IndexSocietes } from "@/lib/donnees/radiographie";
import { donneesOuvertes as donneesOuvertesEn } from "@/lib/i18n/en-donnees";
import { formats } from "@/lib/i18n/format";
import { donneesOuvertes as donneesOuvertesFr } from "@/lib/i18n/fr-donnees";
import type { Langue } from "@/lib/i18n/langue";
import type { CleDonnee } from "@/lib/textes";

/** The countries' index of the day (index/pays.json, read by lireIndexPays). */
type IndexPays = ReadonlyMap<string, { domaines: number; domainesEtat: number }>;

/** The figures a page named, by their keys. */
export type Reponses = Readonly<Partial<Record<CleDonnee, string>>>;

/** The published file each figure is read from (null: the day's state, etat.json, which every page has read). */
export const FICHIER_DE: Readonly<Record<CleDonnee, string | null>> = {
  jour: null,
  reference: null,
  domaines: "agregats/chiffres.json",
  auMoins: "agregats/chiffres.json",
  probable: "agregats/chiffres.json",
  nonDetermine: "agregats/chiffres.json",
  mereNonTrouvee: "agregats/chiffres.json",
  ministeres: "index/ministeres.json",
  exploitants: "index/exploitants.json",
  etatsUnis: "index/pays.json",
  france: "index/pays.json",
};

/** The files a page needs to say the figures it names, each once. */
export function fichiersDe(cles: readonly CleDonnee[]): string[] {
  return [...new Set(cles.flatMap((c) => FICHIER_DE[c] ?? []))];
}

/** What was read of the day: the state's day and reference, and the files of `fichiersDe`, checked. */
export type LuDuJour = {
  date: string;
  ouvertes: DonneesOuvertes;
  chiffres?: Chiffres | null;
  ministeres?: readonly Ministere[] | null;
  exploitants?: IndexSocietes | null;
  pays?: IndexPays | null;
};

/**
 * The figures a page names, as text in a language: the day of the state, the headline figure's three parts and its
 * domains, the number of ministries and of operators, the domains of the « État » perimeter whose seat is in the United
 * States or in France (the same count as the country's page), and the reference to cite the day's files (etat.json's own, word for
 * word, or a sentence that says there is none yet). Null when a file a figure needs is missing or does not read: the
 * page is then an error, never a page cached without its figures.
 */
export function reponsesDe(langue: Langue, jour: LuDuJour, cles: readonly CleDonnee[]): Reponses | null {
  const f = formats(langue);
  const titre = jour.chiffres?.chiffreTitre;
  const valeurs: Readonly<Record<CleDonnee, string | null>> = {
    jour: f.date(jour.date),
    // A state not published (a trial, a day « en préparation ») gives none: the page says so, in its language.
    reference: jour.ouvertes.citer ?? (langue === "en" ? donneesOuvertesEn : donneesOuvertesFr).sansReference,
    domaines: titre === undefined ? null : f.nombre(titre.domaines),
    auMoins: titre === undefined ? null : f.pourcent(titre.auMoinsPourcent, 1),
    probable: titre === undefined ? null : f.pourcent(titre.probablePourcent, 1),
    // The same two parts as on the home page: the parent not found is counted apart from « non déterminé » (method 0.4).
    nonDetermine: titre === undefined ? null : f.pourcent(titre.nonDeterminePourcent, 1),
    mereNonTrouvee: titre === undefined ? null : f.pourcent(titre.mereNonTrouveePourcent, 1),
    ministeres: jour.ministeres == null ? null : f.nombre(jour.ministeres.length),
    exploitants: jour.exploitants == null ? null : f.nombre(jour.exploitants.size),
    etatsUnis: jour.pays == null ? null : f.nombre(jour.pays.get("US")?.domainesEtat ?? 0),
    france: jour.pays == null ? null : f.nombre(jour.pays.get("FR")?.domainesEtat ?? 0),
  };
  const reponses: Partial<Record<CleDonnee, string>> = {};
  for (const cle of cles) {
    const v = valeurs[cle];
    if (v === null) return null;
    reponses[cle] = v;
  }
  return reponses;
}
