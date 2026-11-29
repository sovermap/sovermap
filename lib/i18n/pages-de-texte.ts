// The text pages of each language (part E; plan K): lib/i18n/fr-textes.ts and lib/i18n/en-textes.ts, page for page. Only
// the server reads them (the footer's links, the sitemaps, the pages themselves).
import * as anglais from "./en-textes";
import * as francais from "./fr-textes";
import type { Langue } from "./langue";
import type { PageDeTexte } from "@/lib/textes";

/** The text pages of a language, in the footer's order. */
export const pagesDeTexte = (langue: Langue): readonly PageDeTexte[] =>
  langue === "en" ? anglais.PAGES_DE_TEXTE : francais.PAGES_DE_TEXTE;
