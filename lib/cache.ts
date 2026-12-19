// The shared cache of the pages computed on demand (D.4; plan § 11). Almost every page is prepared at build from the
// day's publication and needs no rule: the pages of the lists and the texts, and every record page, one for each value
// of the day's indexes (a domain, a company, a région, a département, a commune, a group of communes; « Comparer deux
// ministères » too, one page for each pair). A visit to one is served by the CDN from the files of the build and runs no
// function (lib/donnees/pre-rendu.ts).
// What stays computed on demand is little: the views of a record page whose address carries a key of its query (the
// Expert view of a Radiographie, the views and pages of a company's list: lib/vues.ts), and the route that sends a
// choice of two ministries to their comparison. Those are rendered at their first visit, then kept by Vercel's CDN until
// the next publication: the deployment's workflow makes a new deployment after each one
// (.github/workflows/deploiement.yml), and a new deployment starts with an empty CDN cache (checked on 14/12/2026). So a
// visit to one costs no function invocation and no CPU past the first. Vercel-CDN-Cache-Control is read by Vercel's CDN
// only, takes priority over the page's own Cache-Control, and never reaches the browser
// (vercel.com/docs/caching/cache-control-headers).
// Behind a closed door, nothing: every data address answers the door's 404. next.config.ts imports this module: no
// "@/" alias here.
import { chemin, LANGUES } from "./i18n/langue";
import { sitePublic } from "./site";
import { VUES } from "./vues";

type Env = Readonly<Record<string, string | undefined>>;
export type RegleEnTetes = {
  source: string;
  /** Only the requests whose query carries this key: the address of a view, which the routing sends elsewhere. */
  has?: { type: "query"; key: string }[];
  headers: { key: string; value: string }[];
};

/**
 * A day at most, then served stale an hour while read again: should a deployment after a publication fail, a page rendered
 * on demand keeps the day before no longer than the prepared pages do, which the next scheduled run renews.
 */
export const CACHE_A_LA_DEMANDE = "max-age=86400, stale-while-revalidate=3600";

/** The record pages prepared at build, by their French address (their English one comes after /en: plan K). */
export const FICHES_PREPAREES = [
  "/radiographie/:domaine",
  "/communes/:cle",
  "/groupements/:cle",
  "/societes/:cle",
  "/regions/:cle",
  "/departements/:cle",
];

/** The pages rendered on demand, by their French address: the views of the record pages that read their query (lib/vues.ts). */
export const A_LA_DEMANDE: string[] = VUES.map((v) => v.vue);

/**
 * The route handlers computed when asked, by their French address: they read the query, and no data, and answer the CDN's
 * cache header themselves. Every other route of the site is prepared at build (tests/pages-preparees.test.ts).
 */
export const ROUTES_A_LA_DEMANDE = ["/ministeres/comparer/aller"];

/**
 * The cache rules of next.config.ts's headers(): none behind a closed door. A view is kept at the address it is asked at
 * (the key of its query decides) and at its own address.
 */
export function enTetesDeCache(env: Env = process.env): RegleEnTetes[] {
  if (!sitePublic(env)) return [];
  const headers = [{ key: "Vercel-CDN-Cache-Control", value: CACHE_A_LA_DEMANDE }];
  return LANGUES.flatMap((langue) =>
    VUES.flatMap((v) => [
      { source: chemin(langue, v.vue), headers },
      ...v.cles.map((key) => ({
        source: chemin(langue, v.publique),
        has: [{ type: "query" as const, key }],
        headers,
      })),
    ]),
  );
}
