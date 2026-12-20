// How the addresses of the record pages reach the page that answers them. A page the search engines may index is prepared
// at build, once for each value of the day's indexes, and reads no query: a visitor or a robot never makes a function run
// for it. That holds for each company, région and département (their routes answer « not found » to any other value),
// and for the Radiographie of the domains that end in « .gouv.fr », which are almost all of the « État » perimeter that
// is not an academy or a service under another name. A Radiographie of any other domain stays computed at its first
// visit and kept by the CDN: its route is not a prepared one, because a route that prepares part of its values and
// computes the others would write each of them to the durable cache of the incremental regeneration, which is metered
// (docs/quotas.md).
// Two things are routed here, by rewrites that read the address and never the page, so that the public address stays
// the same:
//  1. The views of a prepared page whose address carries a key of the query (the Expert view of a Radiographie,
//     « ?mode=expert »; the views and pages of a company's list, « ?perimetre=… », « ?page=… »): each is the page of an
//     address of its own, under « /vues », computed at its first visit after a publication, then kept by the CDN until
//     the next one (lib/cache.ts). The Radiographie of any other domain answers its own Expert view itself, as it
//     always did: the router keeps the scroll of a page that goes to the view of the same route, not of another one.
//  2. The Radiographie of a domain ending in « .gouv.fr »: the page prepared at build, under « /preparees ».
// Neither internal address (« /vues », « /preparees ») is a second public address: a request that names one is sent to the
// public address by a permanent redirect (redirectionsInternes), which the rewrites never run again, so the public address
// keeps leading to its page. Behind a closed door, no rewrite and no redirect: the door's own rewrite answers every address
// (lib/porte.ts). next.config.ts imports this module: no "@/" alias here.
import { chemin, LANGUES, type Langue } from "./i18n/langue";
import { sitePublic } from "./site";

type Env = Readonly<Record<string, string | undefined>>;
type Condition = { type: "query"; key: string };
export type Reecriture = { source: string; destination: string; has: Condition[] };

/** The end of the domains whose Radiographie is prepared at build; the same end decides the routing and the preparation. */
export const SUFFIXE_PREPARE = ".gouv.fr";

/** The part of the address that the routing reads to tell the domains prepared at build (a regular expression). */
const MOTIF_PREPARE = ".+\\.gouv\\.fr";

/** An address of the site with the value of its first parameter held to a regular expression (null: any value). */
function adresseDuMotif(langue: Langue, publique: string, motif: string | null): string {
  const adresse = chemin(langue, publique);
  return motif === null ? adresse : adresse.replace(/:(\w+)/, `:$1(${motif})`);
}

/**
 * The prepared pages whose address may carry a key that changes them: their French address, the address of the page
 * that shows that view, the keys (components/pages/RadiographieVue.tsx, SocieteVue.tsx), and the values of the address
 * they hold for (null: all of them, as every company is prepared).
 */
export const VUES: readonly {
  publique: string;
  vue: string;
  cles: readonly string[];
  motif: string | null;
}[] = [
  { publique: "/radiographie/:domaine", vue: "/vues/radiographie/:domaine", cles: ["mode"], motif: MOTIF_PREPARE },
  { publique: "/societes/:cle", vue: "/vues/societes/:cle", cles: ["perimetre", "page"], motif: null },
];

/** The rewrites of next.config.ts (`beforeFiles`) to the views: one for each key of each view, in both languages; none behind a closed door. */
export function reecrituresDeVues(env: Env = process.env): Reecriture[] {
  if (!sitePublic(env)) return [];
  return LANGUES.flatMap((langue) =>
    VUES.flatMap((v) =>
      v.cles.map((key) => ({
        source: adresseDuMotif(langue, v.publique, v.motif),
        destination: chemin(langue, v.vue),
        has: [{ type: "query" as const, key }],
      })),
    ),
  );
}

/**
 * The pages prepared at build for part of their values only: their French public address, the address of the page
 * prepared at build, and the part of the value that the routing reads (a regular expression of the rewrite).
 */
export const PREPAREES_EN_PARTIE = [
  { publique: "/radiographie/:domaine", preparee: "/preparees/radiographie/:domaine", motif: MOTIF_PREPARE },
] as const;

/**
 * The rewrites of next.config.ts (`beforeFiles`) to the pages prepared at build for part of their values: the address
 * of a value they prepared, in both languages; none behind a closed door. After the views: an address that carries a
 * key of a view goes to the view first.
 */
export function reecrituresPreparees(env: Env = process.env): { source: string; destination: string }[] {
  if (!sitePublic(env)) return [];
  return LANGUES.flatMap((langue) =>
    PREPAREES_EN_PARTIE.map((p) => ({
      source: adresseDuMotif(langue, p.publique, p.motif),
      destination: chemin(langue, p.preparee),
    })),
  );
}

export type RedirectionInterne = { source: string; destination: string; statusCode: 308 };

/**
 * The redirects of next.config.ts's redirects() from the internal addresses to the public ones, in both languages, behind
 * an open door only (a closed door answers the same 404 at every address, as everywhere: lib/porte.ts). The rewrites above
 * lead a public address to an internal one; Next.js and Vercel run the redirects before the rewrites and never run them
 * again on a rewrite's destination, so the public address is not sent back. The query of the request goes along to the
 * public address (the key of a view).
 */
export function redirectionsInternes(env: Env = process.env): RedirectionInterne[] {
  if (!sitePublic(env)) return [];
  const paires = [
    ...VUES.map((v) => ({ interne: v.vue, publique: v.publique })),
    ...PREPAREES_EN_PARTIE.map((p) => ({ interne: p.preparee, publique: p.publique })),
  ];
  return LANGUES.flatMap((langue) =>
    paires.map((p) => ({
      source: chemin(langue, p.interne),
      destination: chemin(langue, p.publique),
      statusCode: 308 as const,
    })),
  );
}
