// The clean address of a page (G.9, the fresh audit of the whole site, MEGA C3). Vercel's CDN keeps one entry per whole
// address, its query included: a key that a page does not read, or a value it does not use, would make a new entry at
// each new value, and the page rendered again each time (a made-up key on the search's index: about 750 KB a request,
// the team's whole Fast Origin Transfer in a few hours). So each page names the keys it reads and the one way it writes
// each value, in the order of its rules; any other address answers at once with a 308 to its clean address, before any
// read, and a link that carries a tracking key (utm_…, fbclid) still lands on its page, kept by the CDN.
// What this cannot see (the review of PR 9, Next.js 16.4.6; specs/001-sovermap/pieges-connus.md, 92): Next.js cleans the
// query before any page or route reads it. An empty pair (« ?& »), a « __proto__ » key, its own keys (« _rsc »,
// « nxtP… », « nxtI… », « nextInternalLocale ») never reach this code, and each key and value arrives decoded (« %65 »
// is « e »): such an address is taken for clean and rendered, each its own entry at the CDN. Their parade sits where the
// raw address is seen, and is due before the opening (specs/001-sovermap/tasks.md, C3, I.0 bis).
import "server-only";
import { permanentRedirect } from "next/navigation";

/** The query of an address, as Next.js gives it to a page. */
export type Requete = Record<string, string | string[] | undefined>;

/** The `searchParams` of a page's props. */
export type RequetePage = Promise<Requete>;

/** How a page keeps a key of its query: the value it keeps, written its one way, or null to drop it. */
export type Regles = Readonly<Record<string, (valeur: string) => string | null>>;

/**
 * The clean address of a page: its path, then only the keys its rules keep, in the order of its rules; `propre` when
 * the address asked already is. A repeated key is dropped (a page reads one value), and so is a key without a rule.
 */
export function adressePropre(
  chemin: string,
  requete: Requete,
  regles: Regles = {},
): { adresse: string; propre: boolean; valeurs: Record<string, string> } {
  const valeurs: Record<string, string> = {};
  const gardees = new URLSearchParams();
  for (const [cle, regle] of Object.entries(regles)) {
    const valeur = requete[cle];
    if (typeof valeur !== "string") continue;
    const gardee = regle(valeur);
    if (gardee === null) continue;
    valeurs[cle] = gardee;
    gardees.append(cle, gardee);
  }
  // The keys as asked, in the address's order (Next.js builds the query in that order): clean only when they are the
  // kept keys, in the order of the rules, each with its value written its one way.
  const cles = Object.keys(requete);
  const ordre = [...gardees.keys()];
  const propre =
    cles.length === ordre.length && cles.every((cle, i) => cle === ordre[i] && requete[cle] === valeurs[cle]);
  return { adresse: gardees.size === 0 ? chemin : `${chemin}?${gardees.toString()}`, propre, valeurs };
}

/**
 * At the top of a page, before any read: a 308 to its clean address when the address asked is not; otherwise the
 * values its rules keep.
 */
export async function exigerAdressePropre(
  chemin: string,
  requete: RequetePage,
  regles: Regles = {},
): Promise<Record<string, string>> {
  const { adresse, propre, valeurs } = adressePropre(chemin, await requete, regles);
  if (!propre) permanentRedirect(adresse);
  return valeurs;
}

/**
 * The same for a route of its own (an index, a feed, a sitemap): none reads a query, so a query that reaches the route
 * answers a 308 to the route's own path, with nothing read. The route sees the address that Next.js has rebuilt
 * (normalizeCdnUrl): an empty pair or one of Next.js's own keys is already gone (see the head of this file).
 */
export function requetePropre(requete: Request): Response | null {
  const url = new URL(requete.url);
  if (url.search === "") return null;
  return new Response(null, { status: 308, headers: { Location: url.pathname, "Cache-Control": "no-store" } });
}
