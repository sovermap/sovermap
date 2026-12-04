// The shared cache of the data pages (D.4; plan § 11). Rendered on demand with the day's data (never at build time),
// they are kept by Vercel's CDN, so that a visit served from its cache costs no function invocation, no CPU and no ISR
// write. Vercel-CDN-Cache-Control is read by Vercel's CDN only, takes priority over the page's own Cache-Control, and
// never reaches the browser (vercel.com/docs/caching/cache-control-headers, read on 22/11/2026); whether the CDN really
// keeps these pages is checked in the preview (x-vercel-cache: MISS, then HIT). Behind a closed door, nothing: every
// data address answers the door's 404. next.config.ts imports this module: no "@/" alias here.
import { chemin, LANGUES } from "./i18n/langue";
import { sitePublic } from "./site";

type Env = Readonly<Record<string, string | undefined>>;
export type RegleEnTetes = { source: string; headers: { key: string; value: string }[] };

/**
 * A record (a domain's Radiographie, a day of the journal): ten minutes, then served stale ten minutes while read
 * again. Every page shows the date of the last collection (Coque), so no page may keep an old day for long: a day, and a
 * week stale, kept the day before on the page for up to eight days (the owner's report of 04/12/2026).
 */
export const CACHE_FICHE = "max-age=600, stale-while-revalidate=600";
/**
 * An aggregated page (the Atlas, a list, a ministry, a company, a country, Quality) and a text page: five minutes, then
 * stale five minutes. With the state read at most every five minutes (lib/donnees/lecture.ts) and GitHub's own five, a
 * new day is on every such page about twenty minutes after its publication at the latest (about thirty for a record),
 * with no deployment.
 */
export const CACHE_AGREGAT = "max-age=300, stale-while-revalidate=300";

// A day of the journal by its date only: « /journal/flux.xml » is not a day, and keeps its own Cache-Control (an hour
// when it answers, never stored when it fails), which a rule here would override (the review of PR 22). The routes of
// app/ set their own Cache-Control the same way: no rule here may cover one (tests/cache.test.ts).
const FICHES = [
  "/radiographie/:domaine",
  "/journal/:date(\\d{4}-\\d{2}-\\d{2})",
  "/communes/:cle",
  "/groupements/:cle",
];
const AGREGATS = [
  "/",
  "/societes",
  "/societes/:cle",
  "/ministeres",
  "/ministeres/:slug",
  // « Comparer deux ministères » (E.3): kept like a ministry, one entry of the CDN for each pair of its query.
  "/ministeres/comparer",
  "/demarches",
  "/pays/:slug",
  "/journal",
  "/qualite",
  "/donnees",
  "/sources",
  "/territoires",
  "/regions/:cle",
  "/departements/:cle",
];

/**
 * The text pages (part E): they carry the date of the last collection (Fraicheur), so they are rendered on demand too,
 * and kept like an aggregated page (the review of PR 22). /sources is among the aggregated pages. A test checks this
 * list against the pages' own (lib/i18n/fr-textes.ts).
 */
export const TEXTES = [
  "/a-propos",
  "/corrections",
  "/accessibilite",
  "/glossaire",
  "/pourquoi-ca-compte",
  "/credits",
  "/radiographie-de-sovermap",
  "/methode",
  "/confidentialite",
  "/mentions-legales",
  "/plan-du-site",
  // The pages of answers: they read the day's figures (chantier 4, G.2).
  "/questions-frequentes",
  "/citer",
];

/**
 * The cache rules of next.config.ts's headers(): none behind a closed door. Each page has them in both languages, its
 * English address the French one after /en (plan K).
 */
export function enTetesDeCache(env: Env = process.env): RegleEnTetes[] {
  if (!sitePublic(env)) return [];
  const regle = (source: string, valeur: string): RegleEnTetes => ({
    source,
    headers: [{ key: "Vercel-CDN-Cache-Control", value: valeur }],
  });
  return LANGUES.flatMap((langue) => [
    ...FICHES.map((s) => regle(chemin(langue, s), CACHE_FICHE)),
    ...[...AGREGATS, ...TEXTES].map((s) => regle(chemin(langue, s), CACHE_AGREGAT)),
  ]);
}
