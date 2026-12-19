// The views of a record page that depend on the query. Every record page (a domain, a company, a région, a département,
// a commune, a group of communes) is prepared at build, once for each value of the day's indexes, and reads no query:
// a visitor or a robot never makes a function run for it. Two of them have an address whose query changes what they
// show: the Expert view of a Radiographie (« ?mode=expert ») and the views and pages of a company's list
// (« ?perimetre=… », « ?page=… »). Each is the page of an address of its own, under « /vues », that the routing
// sends the request to when the query carries one of its keys: a rewrite that reads the key, never the page, so the
// public address stays the same and the page prepared at build never sees a query. These pages are computed at their
// first visit after a publication, then kept by the CDN until the next one (lib/cache.ts). Behind a closed door, no
// rewrite: the door's own rewrite answers every address (lib/porte.ts). next.config.ts imports this module: no "@/"
// alias here.
import { chemin, LANGUES } from "./i18n/langue";
import { sitePublic } from "./site";

type Env = Readonly<Record<string, string | undefined>>;
type Condition = { type: "query"; key: string };
export type Reecriture = { source: string; destination: string; has: Condition[] };

/**
 * The pages prepared at build whose address may carry a key that changes them: their French address, the address of
 * the page that shows that view, and the keys (components/pages/RadiographieVue.tsx, SocieteVue.tsx).
 */
export const VUES = [
  { publique: "/radiographie/:domaine", vue: "/vues/radiographie/:domaine", cles: ["mode"] },
  { publique: "/societes/:cle", vue: "/vues/societes/:cle", cles: ["perimetre", "page"] },
] as const;

/** The rewrites of next.config.ts (`beforeFiles`): one for each key of each view, in both languages; none behind a closed door. */
export function reecrituresDeVues(env: Env = process.env): Reecriture[] {
  if (!sitePublic(env)) return [];
  return LANGUES.flatMap((langue) =>
    VUES.flatMap((v) =>
      v.cles.map((key) => ({
        source: chemin(langue, v.publique),
        destination: chemin(langue, v.vue),
        has: [{ type: "query" as const, key }],
      })),
    ),
  );
}
