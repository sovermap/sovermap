// The name of an operator inside a sentence. The referential writes the nature of a few public bodies after their name
// (« RENATER (groupement d'intérêt public) »): a sentence leaves it to the tables of the page. A name that begins with a
// common noun takes its article, as anyone would say it: « la Direction interministérielle du numérique », « le Sénat ».
// tests/noms.test.ts holds these rules to every name of the referential.
import { nomUsuel } from "@/lib/donnees/ministeres";
import { typographie } from "@/lib/typographie";
import type { Langue } from "./langue";
import { traductionMinistere } from "./ministeres-en";

/** The nature written after a name, in the referential's words. */
const NATURE =
  / \((?:association|école|établissement|fondation|groupement|institution|organisation)[^)]*\)$|, (?:entité|entreprise|institut) .*$/u;

/** The article of a name, by the common noun it begins with. */
const ARTICLES: ReadonlyMap<string, string> = new Map([
  ["Caisse", "la "],
  ["Collectivité", "la "],
  ["Commission", "la "],
  ["Commune", "la "],
  ["Communauté", "la "],
  ["Direction", "la "],
  ["Fédération", "la "],
  ["Régie", "la "],
  ["Société", "la "],
  ["Ville", "la "],
  ["Centre", "le "],
  ["Conseil", "le "],
  ["Council", "the "],
  ["European", "the "],
  ["Institute", "the "],
  ["Consortium", "le "],
  ["Département", "le "],
  ["Ministère", "le "],
  ["Sénat", "le "],
  ["Syndicat", "le "],
  ["Hospices", "les "],
  ["Assemblée", "l’"],
  ["Assistance", "l’"],
  ["Association", "l’"],
  ["Institut", "l’"],
  ["Office", "l’"],
  ["Urssaf", "l’"],
]);

/** The acronyms that French says with an article, and English without: « l’Afnic », « l’INRS ». */
const SIGLES: ReadonlyMap<string, string> = new Map([
  ["ADSN", "l’"],
  ["Afnic", "l’"],
  ["CERN", "le "],
  ["CRIANN", "le "],
  ["GCS", "le "],
  ["INRS", "l’"],
  ["MIPIH", "le "],
  ["SITPI", "le "],
]);

/**
 * What the referential writes in French in a name, and its English: the bodies that have an English name of their own,
 * and the natures written after a name. A French body keeps its French name.
 */
const EN_ANGLAIS: readonly (readonly [string, string])[] = [
  ["Commission européenne", "European Commission"],
  ["Conseil de l’Europe", "Council of Europe"],
  [
    "Institut de mathématiques et d’informatique de l’Université de Lettonie",
    "Institute of Mathematics and Computer Science of the University of Latvia",
  ],
  ["(groupement d’intérêt public)", "(public consortium, GIP)"],
  ["(organisation internationale)", "(international organisation)"],
  ["(institution de l’Union européenne)", "(institution of the European Union)"],
  ["(fondation)", "(foundation)"],
  [
    "(école de l’Institut Mines-Télécom, établissement public)",
    "(school of the Institut Mines-Télécom, a public body)",
  ],
  [", entité publique d’entreprise (", ", public business entity ("],
  [", entreprise d’État", ", state-owned company"],
  [", institut scientifique de l’Université", ", scientific institute of the University"],
];

/** An operator's name as a page shows it, with its nature: in English for the few that have an English name. */
export const nomAffiche = (nom: string, langue: Langue): string =>
  langue === "fr"
    ? typographie(nom)
    : EN_ANGLAIS.reduce((dit, [francais, anglais]) => dit.replace(francais, anglais), typographie(nom));

/** The same without its nature, for a line that says it in its own words. */
export const nomSansNature = (nom: string, langue: Langue): string => nomAffiche(nom.replace(NATURE, ""), langue);

/** Its acronym, when the name ends with it in brackets: « DINUM ». */
const sigleDe = (nom: string): string | undefined => / \(([A-Z]{3,})\)$/.exec(nom.replace(NATURE, ""))?.[1];

/** The name in the title of a tab: without its nature, and by its acronym alone when it is longer than `place`. */
export function nomDOnglet(nom: string, langue: Langue, place: number): string {
  const court = nomSansNature(nom, langue);
  return court.length <= place ? court : (sigleDe(nom) ?? court);
}

/** « la Direction interministérielle du numérique (DINUM) », « RENATER », « OVH SAS »; `debut`: at the start of a sentence. */
export function nomDansLaPhrase(nom: string, langue: Langue, debut = false): string {
  const court = nomSansNature(nom, langue);
  const premier = court.split(" ")[0] ?? "";
  const article = ARTICLES.get(premier) ?? (langue === "fr" ? SIGLES.get(premier) : undefined);
  // A plural name stays without its article as a subject: it is one public body, and its verb is singular.
  if (article === undefined || (debut && article === "les ")) return court;
  const avant = langue === "fr" ? article : "the ";
  const suite = langue === "fr" ? court.replace(/^Ministère/, "ministère") : court;
  return `${debut ? avant.charAt(0).toUpperCase() + avant.slice(1) : avant}${suite}`;
}

/** The nouns that begin the names of the ministries and services of the State, and « of » before each. */
const DU_MINISTERE: ReadonlyMap<string, string> = new Map([
  ["Ministère", "du "],
  ["Premier", "du "],
  ["Secrétariat", "du "],
  ["Centre", "du "],
  ["Médiation", "de la "],
]);

/**
 * « du ministère de la Justice », « du Premier ministre », by its name in use; in English by its descriptive translation
 * when it has one. Null for a French name that begins with a noun this table does not know: no article is guessed.
 */
export function duMinistere(nom: string, langue: Langue): string | null {
  const usuel = nomUsuel(nom);
  if (langue === "en") return `of the ${traductionMinistere(nom) ?? usuel}`;
  const avant = DU_MINISTERE.get(usuel.split(" ")[0] ?? "");
  return avant === undefined ? null : `${avant}${usuel.replace(/^Ministère/, "ministère")}`;
}

/**
 * The same in a list where a number follows each name in brackets: a name that ends with its own acronym is said by it,
 * « SFR (775) », « la DINUM (71) », « l’INA (3) », « le LUMII (1) », rather than with two brackets side by side. The
 * company keeps no article.
 */
export function nomDansUneListe(nom: string, langue: Langue): string {
  const sigle = sigleDe(nom);
  if (sigle === undefined) return nomDansLaPhrase(nom, langue);
  const premier = nom.split(" ")[0] ?? "";
  if (langue === "en" || premier === "Société") return sigle;
  const article = ARTICLES.get(premier) ?? "";
  return `${article === "l’" && !/^[AEIOUH]/.test(sigle) ? "le " : article}${sigle}`;
}
