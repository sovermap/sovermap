import { readdirSync } from "node:fs";
import path from "node:path";
import type { APIRequestContext } from "@playwright/test";
import { PAGES } from "./pages";

// Every page of the site, on the made-up published state of scripts/donnees-essai.ts, found from what the site itself
// says (its sitemaps) and from what the code says (its routes), never from a list of families written by hand: a family
// of pages added tomorrow is in the list as soon as it has a route, and the test that reads the list turns red while
// no address of that family is in it (`routesNonCouvertes`).

/** The public addresses that no sitemap lists: the pages of a form, a page that answers « not found » (the global one, and a family's own). */
const ADRESSES_A_LA_MAIN = [
  "/ministeres/comparer",
  "/ministeres/comparer/ministere-de-l-exemple",
  "/page-qui-n-existe-pas",
  "/ministeres/inconnu",
] as const;

/** The routes that are no public address: the internal targets of the routing (lib/vues.ts), reached by the public ones. */
const ROUTES_INTERNES = ["/vues/", "/preparees/"] as const;

/** Every French public address of the made-up state: the families in e2e-site/pages.ts, the sitemaps' and the hand-listed. */
export async function adressesDuSite(request: APIRequestContext): Promise<string[]> {
  const duPlan: string[] = [];
  for (const plan of ["/plans/pages.xml", "/plans/radiographies.xml"]) {
    const reponse = await request.get(plan);
    if (!reponse.ok()) throw new Error(`${plan} : ${reponse.status()}`);
    for (const m of (await reponse.text()).matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const { pathname } = new URL(m[1] ?? "");
      if (pathname !== "/en" && !pathname.startsWith("/en/")) duPlan.push(pathname);
    }
  }
  const dePages = PAGES.map(([adresse]) => adresse);
  return [...new Set([...dePages, ...ADRESSES_A_LA_MAIN, ...duPlan])];
}

/** The address of a French page in English. */
export const enAnglais = (adresse: string): string => (adresse === "/" ? "/en" : `/en${adresse}`);

/** The routes of the pages of a language, as the files under app/ say them: « /ministeres/[slug] ». */
function routesDe(dossier: string): string[] {
  const racine = path.join(process.cwd(), dossier);
  const routes: string[] = [];
  const parcourir = (relatif: string) => {
    for (const e of readdirSync(path.join(racine, relatif), { withFileTypes: true })) {
      const ici = relatif === "" ? e.name : `${relatif}/${e.name}`;
      if (e.isDirectory()) parcourir(ici);
      else if (e.name === "page.tsx") routes.push(relatif === "" ? "/" : `/${relatif}`);
    }
  };
  parcourir("");
  return routes.filter((r) => !ROUTES_INTERNES.some((i) => r.startsWith(i)));
}

/** The routes of the French pages, and those of the English ones (their French route): the two must be the same. */
export function routesDesPages(): { fr: string[]; en: string[] } {
  return {
    fr: routesDe("app/(fr)").sort(),
    en: routesDe("app/(en)/en").sort(),
  };
}

const motif = (route: string) => new RegExp(`^${route.replace(/\[[^\]]+\]/g, "[^/]+")}$`);
const statiques = (route: string) => route.split("/").filter((s) => s !== "" && !s.startsWith("[")).length;

/** The route that serves an address: among those that match it, the one with the most fixed segments (« comparer » before « [slug] »). */
export function routeDe(adresse: string, routes: readonly string[]): string | undefined {
  const chemin = adresse.split("?")[0] ?? adresse;
  return routes.filter((r) => motif(r).test(chemin)).sort((a, b) => statiques(b) - statiques(a))[0];
}

/** The routes of pages that no address of the list reaches (the list holds the addresses that answered a page, not a 404). */
export function routesNonCouvertes(adresses: readonly string[], routes: readonly string[]): string[] {
  const servies = new Set(adresses.map((a) => routeDe(a, routes)));
  return routes.filter((r) => !servies.has(r));
}
