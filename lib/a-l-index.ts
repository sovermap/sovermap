// Which record pages the search engines are offered (docs/referencement.md, § 3): few pages, each one that answers a
// question people ask. The others stay there for the reader, their links followed, « noindex ». Pure: the pages, the
// sitemaps and the tests share it, so that a page out of the index is never announced, and the other way round.
import { SITES_CHERCHES } from "./donnees/sites-cherches";
import type { Langue } from "./i18n/langue";

const CHERCHES: ReadonlySet<string> = new Set(SITES_CHERCHES);

/**
 * A domain's Radiographie: a site of the State, among those that people look for, in French. The question is asked in
 * French, of French sites: their English pages made up most of those an index held, and answered almost no search.
 */
export const radiographieALIndex = (langue: Langue, domaine: string, estDeLEtat: boolean): boolean =>
  langue === "fr" && estDeLEtat && CHERCHES.has(domaine);

/** From this number of domains served, a company counts, even without a site of the State. */
export const SEUIL_SOCIETE = 15;

/**
 * A company's page, in both languages: the company serves a site of the State, or enough public sites. `etat` is null
 * when the day's perimeter could not be read: the page then keeps its place, as nothing says that it should leave.
 */
export const societeALIndex = (s: { domaines: number; etat: number | null }): boolean =>
  s.etat === null || s.etat > 0 || s.domaines >= SEUIL_SOCIETE;

/** A région or a département: in French, the language in which their sites are looked for. */
export const territoireALIndex = (langue: Langue): boolean => langue === "fr";
