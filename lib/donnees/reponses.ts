// What the pages of answers say from the day (the frequently asked questions, « Citer Sovermap »): figures, and the first
// sentences of other pages. Never written by hand in a text, always read from the day's published files by the functions
// that the other pages use, and written in the page's language. Pure: the page reads the files, this module assembles.
import type { Chiffres } from "@/lib/donnees/atlas";
import { type DomaineServi, groupesDe, type Ministere } from "@/lib/donnees/ministeres";
import type { DonneesOuvertes } from "@/lib/donnees/ouvertes";
import {
  phrasesDesSites,
  phrasesDesSitesDeLEtat,
  phrasesDuSite,
  phrasesDuTerritoire,
  type Site,
} from "@/lib/donnees/phrases";
import type { IndexSocietes } from "@/lib/donnees/radiographie";
import type { Repartition } from "@/lib/donnees/territoires";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { donneesOuvertes as donneesOuvertesEn } from "@/lib/i18n/en-donnees";
import { formats } from "@/lib/i18n/format";
import { donneesOuvertes as donneesOuvertesFr } from "@/lib/i18n/fr-donnees";
import type { Langue } from "@/lib/i18n/langue";
import type { CleDonnee } from "@/lib/textes";

/** What a page named, by its keys. */
export type Reponses = Readonly<Partial<Record<CleDonnee, string>>>;

/** The site whose host is asked for by its name. */
export const SITE_DES_IMPOTS = "impots.gouv.fr";

const CHIFFRES = "agregats/chiffres.json";
const MINISTERES = "index/ministeres.json";
const EXPLOITANTS = "index/exploitants.json";

/**
 * The published files each key is read from (none: the day's state, etat.json, which every page has read). The records
 * of the sites it names are read besides (components/pages/Reponses.tsx).
 */
export const FICHIERS_DE: Readonly<Record<CleDonnee, readonly string[]>> = {
  jour: [],
  reference: [],
  domaines: [CHIFFRES],
  auMoins: [CHIFFRES],
  probable: [CHIFFRES],
  nonDetermine: [CHIFFRES],
  mereNonTrouvee: [CHIFFRES],
  dansLUnion: [CHIFFRES],
  ministeres: [MINISTERES],
  impots: [EXPLOITANTS],
  sitesDesMinisteres: [MINISTERES, EXPLOITANTS],
  paysEtatsUnis: [EXPLOITANTS],
  paysFrance: [EXPLOITANTS],
  collectivites: ["index/territoires.json"],
};

/** The files a page needs to say what it names, each once. */
export function fichiersDe(cles: readonly CleDonnee[]): string[] {
  return [...new Set(cles.flatMap((c) => FICHIERS_DE[c]))];
}

/** What was read of the day: the state's day and reference, and the files of `fichiersDe`, checked. */
export type LuDuJour = {
  date: string;
  ouvertes: DonneesOuvertes;
  chiffres?: Chiffres | null;
  ministeres?: readonly Ministere[] | null;
  exploitants?: IndexSocietes | null;
  /** Every site of the ministries, with the company that serves it. */
  sites?: readonly DomaineServi[] | null;
  /** Every site of the State, as the headline figure counts them, with the company that serves it. */
  sitesDeLEtat?: readonly DomaineServi[] | null;
  /** The site of the taxes; « non publié » when the day has no record of it. */
  impots?: Site | "non publié" | null;
  /** The local authorities' domains of the whole country; « aucune » when the day counts none. */
  collectivites?: Repartition | "aucune" | null;
};

/**
 * What a page names, as text in a language: the day of the state, the headline figure's parts and its domains, the number
 * of ministries, the reference to cite the day's files (etat.json's own, word for word, or a sentence that says there is
 * none yet), and the first sentences of the pages that hold the whole answer: a site's, the ministries', a country's, the
 * territories'. Null when a file it needs is missing or does not read: the page is then an error, never a page cached
 * without its answers.
 */
export function reponsesDe(langue: Langue, jour: LuDuJour, cles: readonly CleDonnee[]): Reponses | null {
  const f = formats(langue);
  const d = dictionnaire(langue);
  const { exploitants, impots, sites, sitesDeLEtat, collectivites } = jour;
  const titre = jour.chiffres?.chiffreTitre;
  // No sentence when no site of the State answers: null, never an answer left empty on the page.
  const pays = (code: string): string | null =>
    sitesDeLEtat == null || exploitants == null
      ? null
      : phrasesDesSitesDeLEtat(code, sitesDeLEtat, exploitants, langue).join(" ") || null;
  const valeurs: Readonly<Record<CleDonnee, () => string | null>> = {
    jour: () => f.dateDite(jour.date),
    // A state not published (a trial, a day « en préparation ») gives none: the page says so, in its language.
    reference: () => jour.ouvertes.citer ?? (langue === "en" ? donneesOuvertesEn : donneesOuvertesFr).sansReference,
    domaines: () => (titre === undefined ? null : f.nombre(titre.domaines)),
    auMoins: () => (titre === undefined ? null : f.pourcent(titre.auMoinsPourcent, 1)),
    probable: () => (titre === undefined ? null : f.pourcent(titre.probablePourcent, 1)),
    // The same two parts as on the home page: the parent not found is counted apart from « non déterminé ».
    nonDetermine: () => (titre === undefined ? null : f.pourcent(titre.nonDeterminePourcent, 1)),
    mereNonTrouvee: () => (titre === undefined ? null : f.pourcent(titre.mereNonTrouveePourcent, 1)),
    // All the others, France included: what the four parts leave of a hundred, so that the page's shares add up.
    dansLUnion: () =>
      titre === undefined
        ? null
        : f.pourcent(
            100 -
              titre.auMoinsPourcent -
              titre.probablePourcent -
              titre.mereNonTrouveePourcent -
              titre.nonDeterminePourcent,
            1,
          ),
    ministeres: () => (jour.ministeres == null ? null : f.nombre(jour.ministeres.length)),
    impots: () =>
      impots == null
        ? null
        : impots === "non publié"
          ? d.reponses.site.sansMesure(SITE_DES_IMPOTS)
          : phrasesDuSite(impots, langue).join(" "),
    sitesDesMinisteres: () =>
      sites == null || exploitants == null
        ? null
        : phrasesDesSites(sites, groupesDe(sites, exploitants), langue, "ministeres").join(" "),
    paysEtatsUnis: () => pays("US"),
    paysFrance: () => pays("FR"),
    collectivites: () =>
      collectivites == null
        ? null
        : collectivites === "aucune"
          ? d.territoires.attenteAnnuaire
          : phrasesDuTerritoire(null, collectivites, langue).join(" "),
  };
  const reponses: Partial<Record<CleDonnee, string>> = {};
  for (const cle of cles) {
    const v = valeurs[cle]();
    if (v === null) return null;
    reponses[cle] = v;
  }
  return reponses;
}
