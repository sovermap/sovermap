// The shared cache of the pages rendered on demand (D.4; plan § 11; chantier 7, B.1). Most pages are prepared at build
// from the day's publication and need no rule (« Comparer deux ministères » too, one page for each pair: chantier 8, D.2).
// The others — the many domains, communes, groups of communes, companies and territories — are rendered at their first visit, then kept by Vercel's CDN until the next
// publication: the deployment's workflow makes a new deployment after each one (.github/workflows/deploiement.yml), and
// a new deployment starts with an empty CDN cache (checked on 14/12/2026). So a visit costs no function invocation and
// no CPU past the first, whatever the traffic. Vercel-CDN-Cache-Control is read by Vercel's CDN only, takes priority
// over the page's own Cache-Control, and never reaches the browser (vercel.com/docs/caching/cache-control-headers).
// Behind a closed door, nothing: every data address answers the door's 404. next.config.ts imports this module: no
// "@/" alias here.
import { chemin, LANGUES } from "./i18n/langue";
import { sitePublic } from "./site";

type Env = Readonly<Record<string, string | undefined>>;
export type RegleEnTetes = { source: string; headers: { key: string; value: string }[] };

/**
 * A day at most, then served stale an hour while read again: should a deployment after a publication fail, a page rendered
 * on demand keeps the day before no longer than the prepared pages do, which the next scheduled run renews.
 */
export const CACHE_A_LA_DEMANDE = "max-age=86400, stale-while-revalidate=3600";

/** The pages rendered on demand, by their French address (their English one comes after /en: plan K). */
export const A_LA_DEMANDE = [
  "/radiographie/:domaine",
  "/communes/:cle",
  "/groupements/:cle",
  "/societes/:cle",
  "/regions/:cle",
  "/departements/:cle",
];

/**
 * The route handlers computed when asked, by their French address: they read the query, and no data, and answer the CDN's
 * cache header themselves. Every other route of the site is prepared at build (tests/pages-preparees.test.ts).
 */
export const ROUTES_A_LA_DEMANDE = ["/ministeres/comparer/aller"];

/** The cache rules of next.config.ts's headers(): none behind a closed door. */
export function enTetesDeCache(env: Env = process.env): RegleEnTetes[] {
  if (!sitePublic(env)) return [];
  return LANGUES.flatMap((langue) =>
    A_LA_DEMANDE.map((s) => ({
      source: chemin(langue, s),
      headers: [{ key: "Vercel-CDN-Cache-Control", value: CACHE_A_LA_DEMANDE }],
    })),
  );
}
