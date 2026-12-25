// /llms-full.txt (the llms.txt convention, https://llmstxt.org): the main pages of the site in ONE text,
// French first, then English, for an assistant that reads a single file rather than the pages one by one. Pure and
// static: it is built once at build time from the same words as the pages (lib/i18n/*-textes.ts, *-donnees.ts), never
// written twice, and it holds no figure of the day (a figure of the day is a sentence's piece read from the data when
// a page is rendered: here it is marked, and the day's figure is at the head of /llms.txt). Only with indexing open;
// before, the same sentence as /llms.txt.
import { FICHIERS_OUVERTS, nomDuFichier } from "@/lib/donnees/ouvertes";
import { llms as llmsEn, donneesOuvertes as donneesEn } from "@/lib/i18n/en-donnees";
import { llms, donneesOuvertes as donneesFr } from "@/lib/i18n/fr-donnees";
import type { Langue } from "@/lib/i18n/langue";
import { pagesDeTexte } from "@/lib/i18n/pages-de-texte";
import { DEPOT, llmsTxt } from "@/lib/llms";
import { CHEMINS_SANS_IA } from "@/lib/robots-ia";
import { type Bloc, PHRASES_DU_JOUR, type Segment } from "@/lib/textes";

/** The text pages of the file, in its order (the French address of each; the English page has the same). */
const PAGES = ["/a-propos", "/methode", "/pourquoi-ca-compte", "/questions-frequentes", "/citer"] as const;

const mots = (langue: Langue) => (langue === "en" ? llmsEn : llms);
const donnees = (langue: Langue) => (langue === "en" ? donneesEn : donneesFr);

/** Spaces that keep a value whole on a page mean nothing in a text file: plain spaces. */
const espaces = (texte: string) => texte.replace(/[  ]/g, " ");

/**
 * A link to a page that is closed to the AI robots (the legal notices, which name the publisher: lib/robots-ia.ts) is
 * never named in this file, which is for them. It stands as a mark inside its sentence and the parenthesis that holds
 * it goes (« (voir aussi les mentions légales) »); a mark left outside a parenthesis stops the build, so that a new
 * sentence is written on purpose.
 */
const MARQUE_FERMEE = "\u0000";
const fermeeAuxRobots = (vers: string): boolean => CHEMINS_SANS_IA.includes(vers.replace(/[#?].*$/, ""));

function segment(s: Segment, origine: string, langue: Langue): string {
  if (typeof s === "string") return s;
  if ("valeur" in s) return s.valeur;
  if ("lien" in s) return fermeeAuxRobots(s.vers) ? MARQUE_FERMEE : `[${s.lien}](${new URL(s.vers, origine).href})`;
  if ("citation" in s) return langue === "en" ? `“${s.citation}”` : `« ${s.citation} »`;
  const complet = mots(langue).complet;
  return s.donnee === "jour"
    ? complet.marqueJour
    : s.donnee === "reference"
      ? complet.marqueReference
      : PHRASES_DU_JOUR.has(s.donnee)
        ? complet.marquePhrase
        : complet.marqueNombre;
}

function phrase(segments: readonly Segment[], origine: string, langue: Langue): string {
  const texte = segments
    .map((s) => segment(s, origine, langue))
    .join("")
    .replace(/ ?\([^()]*\u0000[^()]*\)/g, "");
  if (texte.includes(MARQUE_FERMEE)) {
    throw new Error("Sovermap : llms-full.txt nomme une page fermée aux robots d'IA hors d'une parenthèse");
  }
  return texte;
}

function bloc(b: Bloc, origine: string, langue: Langue): string {
  return "paragraphe" in b
    ? phrase(b.paragraphe, origine, langue)
    : b.liste.map((l) => `- ${phrase(l, origine, langue)}`).join("\n");
}

/** One text page: its title, its lead, its sections and the sources it gives. */
function page(chemin: string, origine: string, langue: Langue): string[] {
  const p = pagesDeTexte(langue).find((x) => x.chemin.replace(/^\/en(?=\/)/, "") === chemin);
  if (p === undefined) throw new Error(`Sovermap : la page ${chemin} manque à llms-full.txt`);
  return [
    `### ${p.titre}`,
    "",
    `${origine}${p.chemin}`,
    "",
    ...(p.avis === undefined ? [] : [phrase(p.avis, origine, langue), ""]),
    p.chapo,
    "",
    ...p.sections.flatMap((s) => [
      ...(s.titre === undefined ? [] : [`#### ${s.titre}`, ""]),
      ...s.blocs.flatMap((b) => [bloc(b, origine, langue), ""]),
    ]),
    ...(p.sources.length === 0
      ? []
      : [`#### ${mots(langue).complet.sources}`, "", ...p.sources.map((s) => `- ${phrase(s, origine, langue)}`), ""]),
  ];
}

/** The open data's page, with what holds for every day: the files, the licences, how to check a file. */
function pageDonnees(origine: string, langue: Langue): string[] {
  const d = donnees(langue);
  const chemin = langue === "en" ? "/en/donnees" : "/donnees";
  // French sets a space before a colon, English none.
  const deuxPoints = langue === "en" ? ":" : " :";
  return [
    `### ${d.titre}`,
    "",
    `${origine}${chemin}`,
    "",
    d.chapo,
    "",
    `#### ${d.fichiers}`,
    "",
    ...FICHIERS_OUVERTS.map(
      (f) => `- [${f}](${DEPOT}/releases/download/donnees-courant/${f})${deuxPoints} ${nomDuFichier(f, d.noms)}`,
    ),
    "",
    `#### ${d.licences}`,
    "",
    ...d.licencesTexte.map((t) => `- ${t}`),
    "",
    `#### ${d.verifier}`,
    "",
    d.verifierTexte,
    "",
    `- ${d.commandeWindows}${deuxPoints} \`${d.commandes.windows}\``,
    `- ${d.commandeUnix}${deuxPoints} \`${d.commandes.unix}\``,
    "",
  ];
}

/** The content of /llms-full.txt for a site at `origine`, indexing open or not. */
export function llmsFullTxt(origine: string, indexationOuverte: boolean): string {
  if (!indexationOuverte) return llmsTxt(origine, false);
  const langues: readonly Langue[] = ["fr", "en"];
  return espaces(
    [
      `# ${llms.titre}`,
      "",
      `> ${llms.resume}`,
      "",
      llms.complet.invitation,
      "",
      ...langues.flatMap((langue) => [
        `## ${mots(langue).complet.langue}`,
        "",
        ...(langue === "en" ? [`> ${llmsEn.resume}`, "", llmsEn.complet.invitation, ""] : []),
        ...PAGES.flatMap((chemin) => page(chemin, origine, langue)),
        ...pageDonnees(origine, langue),
      ]),
    ].join("\n"),
  );
}
