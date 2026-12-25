// The text pages of the site: their structure, shared by the dictionaries that hold their words
// (lib/i18n/fr-textes.ts, lib/i18n/en-textes.ts), the component that shows them (components/texte/PageTexte.tsx) and the
// tests. A text is never HTML: plain sentences, raw values and links of the site, nothing else.
import type { Langue } from "@/lib/i18n/langue";

/**
 * What a text says from the day's data (a « donnee » segment): a figure inside a sentence, or whole sentences. Never
 * written by hand, read when the page is rendered (lib/donnees/reponses.ts, components/pages/Reponses.tsx), in the
 * page's language.
 */
export const CLES_DONNEES = [
  "jour",
  "domaines",
  "auMoins",
  "probable",
  "nonDetermine",
  "mereNonTrouvee",
  "dansLUnion",
  "ministeres",
  "reference",
  "impots",
  "sitesDesMinisteres",
  "paysEtatsUnis",
  "paysFrance",
  "collectivites",
] as const;
export type CleDonnee = (typeof CLES_DONNEES)[number];

/** The keys that stand for whole sentences: the first words of the other pages (lib/donnees/phrases.ts). */
export const PHRASES_DU_JOUR: ReadonlySet<CleDonnee> = new Set<CleDonnee>([
  "impots",
  "sitesDesMinisteres",
  "paysEtatsUnis",
  "paysFrance",
  "collectivites",
]);

/**
 * A piece of a sentence: plain text, a raw value (never broken in the middle), a link to a page of the site (with the
 * language of the page it leads to when that is not the page's own: hreflang), a short quotation of
 * someone's words (RGAA 4.1.2, criterion 9.4: shown in « » by a <q>, never typed with its marks), or a figure of the
 * day (CleDonnee), read from the data and written into the sentence when the page is rendered.
 */
export type Segment =
  | string
  | { valeur: string }
  | { lien: string; vers: string; langue?: Langue }
  | { citation: string }
  | { donnee: CleDonnee };

/**
 * A paragraph, or a list. `termes`: each line of the list begins with what it explains and a colon (« Domaine : un nom… »):
 * the page shows it as a list of definitions, the text files keep its sentence.
 */
export type Bloc = { paragraphe: readonly Segment[] } | { liste: readonly (readonly Segment[])[]; termes?: true };

/** A line of such a list: its term, then its explanation, which begins like a sentence unless a site's name opens it. */
export function terme([debut, ...suite]: readonly Segment[]): { mot: string; sens: readonly Segment[] } {
  const [entier, mot] = (typeof debut === "string" ? /^(.+?)\u00a0?: /.exec(debut) : null) ?? [];
  if (typeof debut !== "string" || entier === undefined || mot === undefined)
    throw new Error("Sovermap : une ligne de définitions commence par son terme et deux-points");
  const reste = debut.slice(entier.length);
  const majuscule = /^\S+\.\S/.test(reste) ? reste : `${reste.charAt(0).toUpperCase()}${reste.slice(1)}`;
  return { mot, sens: [majuscule, ...suite] };
}

export type Section = { titre?: string; ancre?: string; blocs: readonly Bloc[] };

export type PageDeTexte = {
  /** The address of the page. */
  chemin: string;
  /** Its name: its heading, and the word for it in the menu, the footer, the breadcrumb and the site map. */
  titre: string;
  /** The page's description for the engines, about 155 characters. */
  description: string;
  /**
   * A notice at the head of the page, before its lead and its sections: a translated legal page's, that the French
   * version is authoritative, with the link to it.
   */
  avis?: readonly Segment[];
  chapo: string;
  sections: readonly Section[];
  /** Where each fact comes from: at least one source a page. */
  sources: readonly (readonly Segment[])[];
  /** The day of its last revision (YYYY-MM-DD): the site maps give it. */
  revision: string;
  /** The day is shown on the page too: the privacy page and the legal notices only. */
  datee?: true;
  /**
   * Kept out of the engines' indexes (« noindex, follow ») and out of the sitemaps; still linked from the footer. Only
   * the legal notices, which name the publisher.
   */
  horsIndex?: true;
};

/** Every link of a text, for the tests: each must lead to a page of the site. */
export function liensDe(page: PageDeTexte): string[] {
  const segments = [
    ...(page.avis ?? []),
    ...page.sections.flatMap((s) => s.blocs.flatMap((b) => ("paragraphe" in b ? b.paragraphe : b.liste.flat()))),
    ...page.sources.flat(),
  ];
  return segments.flatMap((s) => (typeof s === "object" && "vers" in s ? [s.vers] : []));
}

/** Every figure of the day a text names, in order: the page that reads them and the tests share it. */
export function donneesDe(page: PageDeTexte): CleDonnee[] {
  const segments = [
    ...(page.avis ?? []),
    ...page.sections.flatMap((s) => s.blocs.flatMap((b) => ("paragraphe" in b ? b.paragraphe : b.liste.flat()))),
    ...page.sources.flat(),
  ];
  return segments.flatMap((s) => (typeof s === "object" && "donnee" in s ? [s.donnee] : []));
}

/**
 * A sentence as plain text, for the structured data of a page: its figures written in, its links as their
 * words, its quotations between the quotation marks of the page's language. `chiffre` gives the figure of a key.
 */
export function segmentsEnTexte(
  segments: readonly Segment[],
  chiffre: (cle: CleDonnee) => string,
  guillemets: readonly [string, string],
): string {
  return segments
    .map((s) =>
      typeof s === "string"
        ? s
        : "valeur" in s
          ? s.valeur
          : "citation" in s
            ? `${guillemets[0]}${s.citation}${guillemets[1]}`
            : "donnee" in s
              ? chiffre(s.donnee)
              : s.lien,
    )
    .join("");
}

/** The questions of the page of answers, each with its answer as plain text: every titled section but the glossary. */
export function questionsEnTexte(
  page: PageDeTexte,
  chiffre: (cle: CleDonnee) => string,
  guillemets: readonly [string, string],
): { question: string; reponse: string }[] {
  return page.sections.flatMap((s) =>
    s.titre === undefined || s.ancre === "glossaire"
      ? []
      : [
          {
            question: s.titre,
            reponse: s.blocs
              .flatMap((b) => ("paragraphe" in b ? [b.paragraphe] : b.liste))
              .map((segments) => segmentsEnTexte(segments, chiffre, guillemets))
              .join(" "),
          },
        ],
  );
}

/** The map of the site with the Radiographies that no other page names (lib/donnees/sans-lien.ts), at the end of its first section. */
export const planAvec = (plan: PageDeTexte, autres: readonly string[], intro: string): PageDeTexte =>
  autres.length === 0
    ? plan
    : {
        ...plan,
        sections: plan.sections.map((s, i) =>
          i > 0
            ? s
            : {
                ...s,
                blocs: [
                  ...s.blocs,
                  { paragraphe: [intro] },
                  { liste: autres.map((domaine) => [{ lien: domaine, vers: `/radiographie/${domaine}` }]) },
                ],
              },
        ),
      };
