// The text pages of the site (part E): their structure, shared by the dictionaries that hold their words
// (lib/i18n/fr-textes.ts, lib/i18n/en-textes.ts), the component that shows them (components/texte/PageTexte.tsx) and the
// tests. A text is never HTML: plain sentences, raw values and links of the site, nothing else.
import type { Langue } from "@/lib/i18n/langue";

/**
 * A piece of a sentence: plain text, a raw value (never broken in the middle), a link to a page of the site (with the
 * language of the page it leads to when that is not the page's own: hreflang), or a short quotation of
 * someone's words (RGAA 4.1.2, criterion 9.4: shown in « » by a <q>, never typed with its marks).
 */
export type Segment =
  string | { valeur: string } | { lien: string; vers: string; langue?: Langue } | { citation: string };

export type Bloc = { paragraphe: readonly Segment[] } | { liste: readonly (readonly Segment[])[] };

export type Section = { titre?: string; ancre?: string; blocs: readonly Bloc[] };

export type PageDeTexte = {
  /** The address of the page (spec.md, EX-26). */
  chemin: string;
  titre: string;
  /** Its name in the site's footer. */
  court: string;
  /** The page's description for the engines, about 155 characters. */
  description: string;
  /**
   * A notice at the head of the page, before its lead and its sections: a translated legal page's, that the French
   * version is authoritative, with the link to it (plan K).
   */
  avis?: readonly Segment[];
  chapo: string;
  sections: readonly Section[];
  /** Where each fact comes from: at least one source a page. */
  sources: readonly (readonly Segment[])[];
  /** The day of its last revision (YYYY-MM-DD). */
  revision: string;
  /**
   * The AI's line under the title (AI Act, article 50, § 4, second subparagraph; the owner's point 05, which replaces
   * F.4): only on a page whose main text an AI wrote to inform the public on a matter of public interest. The list, page
   * by page, and the reason of each choice: docs/juridique.md, § 2.6.
   */
  ia: boolean;
  /**
   * Kept out of the engines' indexes (« noindex, follow ») and out of the sitemaps; still linked from the footer. Only
   * the legal notices, which name the publisher (the owner's point 05, (2)(c)).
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
