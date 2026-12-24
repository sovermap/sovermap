// The shared cache of the pages computed on demand (D.4; plan § 11). Almost every page is prepared at build from the
// day's publication and needs no rule: the pages of the lists and the texts, « Comparer deux ministères » (one page for
// each pair), and the record pages the search engines may index: each company, région and département, and the
// Radiographie of the domains that end in « .gouv.fr » (lib/vues.ts), in both languages (lib/donnees/pre-rendu.ts). A
// visit to one is served by the CDN from the files of the build and runs no function.
// The others are computed on demand: the Radiographie of the other domains, the communes and the groups of communes
// (every one of them but a few carries a « noindex »: tens of thousands of pages that preparing would make a deployment
// weigh beyond what the free plan keeps: docs/quotas.md), the views of a prepared page whose address carries a key of its
// query (the Expert view of a Radiographie, the views and pages of a company's list: lib/vues.ts), and the route that
// sends a choice of two ministries to their comparison. Those are rendered at their first visit, then kept by Vercel's
// CDN until the next publication: the deployment's workflow makes a new deployment after each one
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

/**
 * The record pages prepared at build for every value of the day's indexes, by their French address (their English one
 * comes after /en: plan K): any other value answers « not found ». Their views that read the query are in lib/vues.ts.
 */
export const FICHES_PREPAREES = ["/societes/:cle", "/regions/:cle", "/departements/:cle"];

/**
 * The record pages computed at their first visit, by their French address: the Radiographie of a domain (the domains
 * that end in « .gouv.fr » are prepared at build, under an address of their own that the routing sends theirs to:
 * lib/vues.ts), the communes and the groups of communes.
 */
export const FICHES_A_LA_DEMANDE = ["/radiographie/:domaine", "/communes/:cle", "/groupements/:cle"];

/** Every record page of the site, whichever way it is made. */
export const TOUTES_LES_FICHES = [...FICHES_PREPAREES, ...FICHES_A_LA_DEMANDE];

/**
 * The pages rendered on demand that read their query, by their French address: the record pages computed at their first
 * visit, and the views of the prepared pages (lib/vues.ts).
 */
export const A_LA_DEMANDE: string[] = [...FICHES_A_LA_DEMANDE, ...VUES.map((v) => v.vue)];

/**
 * The route handlers computed when asked, by their French address: they read the query, and no data, and answer the CDN's
 * cache header themselves. Every other route of the site is prepared at build (tests/pages-preparees.test.ts).
 */
export const ROUTES_A_LA_DEMANDE = ["/ministeres/comparer/aller"];

/**
 * The few files of public/ that a browser asks for over and over, and how long it keeps each without asking again: the
 * icons a week; the globe's map and the share images a day, then shown at once while they are read again. Without a rule
 * of ours, a browser asks for each at every visit (Next.js: « max-age=0 »).
 */
export const FICHIERS_GARDES: Readonly<Record<string, string>> = {
  "/icon.svg": "public, max-age=604800",
  "/icon-96.png": "public, max-age=604800",
  "/apple-touch-icon.png": "public, max-age=604800",
  "/globe/carte.json": "public, max-age=86400, stale-while-revalidate=604800",
  "/partage/:image*": "public, max-age=86400, stale-while-revalidate=604800",
};

/**
 * The cache rules of next.config.ts's headers(): none behind a closed door, whose answers no browser may keep. A page computed at its first visit is kept at
 * its address (the Radiographie of the domains prepared at build too: the CDN keeps the files of the build until the
 * next deployment anyway). A view of a prepared page is kept at the address it is asked at (the key of its query decides)
 * and at its own address.
 */
export function enTetesDeCache(env: Env = process.env): RegleEnTetes[] {
  if (!sitePublic(env)) return [];
  const headers = [{ key: "Vercel-CDN-Cache-Control", value: CACHE_A_LA_DEMANDE }];
  const fichiers = Object.entries(FICHIERS_GARDES).map(([source, value]) => ({
    source,
    headers: [{ key: "Cache-Control", value }],
  }));
  const pages = LANGUES.flatMap((langue) => [
    ...A_LA_DEMANDE.map((source) => ({ source: chemin(langue, source), headers })),
    ...VUES.filter((v) => !FICHES_A_LA_DEMANDE.includes(v.publique)).flatMap((v) =>
      v.cles.map((key) => ({
        source: chemin(langue, v.publique),
        has: [{ type: "query" as const, key }],
        headers,
      })),
    ),
  ]);
  return [...fichiers, ...pages];
}
