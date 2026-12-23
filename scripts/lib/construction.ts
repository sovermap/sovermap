// The site as « next build » wrote it, read from its folder (.next) and from the day's data it was built on: every page
// prepared, what answers beside them, the sitemaps and robots.txt. For the checks that need all the pages together
// (scripts/audit-pages.ts, e2e-site/construction.spec.ts).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PREPAREES_EN_PARTIE } from "../../lib/vues";
import { chemin, LANGUES } from "../../lib/i18n/langue";
import { adresseCommune, adresseGroupement, lireFichierDepartement } from "../../lib/donnees/territoires";
import { PLANS } from "../../lib/referencement";
import { lirePage, type PageLue, type SiteConstruit } from "./audit-pages";

const lire = (...chemin: string[]): string => readFileSync(join(...chemin), "utf8");
const lireJson = (...chemin: string[]): unknown => JSON.parse(lire(...chemin));

type Manifeste = { routes: Record<string, { routeType?: string }> };
type Routes = { redirects: { regex: string; internal?: boolean; has?: unknown[] }[] };

/** The public address of a prepared page: a page prepared for part of its values has an internal one (lib/vues.ts). */
function publique(route: string): string {
  for (const langue of LANGUES)
    for (const p of PREPAREES_EN_PARTIE) {
      const interne = chemin(langue, p.preparee.replace(/:\w+$/, ""));
      if (route.startsWith(interne))
        return chemin(langue, p.publique.replace(/:\w+$/, "")) + route.slice(interne.length);
    }
  return route;
}

/** The pages computed at their first visit: they answer for the values of the day's indexes, and for no other. */
function aLaDemande(donnees: string): ReadonlySet<string> {
  const { domaines } = lireJson(donnees, "index", "domaines.json") as { domaines: [string][] };
  const territoires = join(donnees, "index", "territoires");
  const locaux = (existsSync(territoires) ? readdirSync(territoires) : []).flatMap((nom) => {
    const lu = lireFichierDepartement(lireJson(territoires, nom), nom.replace(/\.json$/, "").toUpperCase());
    if (lu === null) throw new Error(`${nom} : fichier de département illisible`);
    return [
      ...lu.communes.map((c) => adresseCommune(c.code, c.nom)),
      ...lu.groupements.flatMap((g) => (g.siren === null ? [] : [adresseGroupement(g.siren, g.nom)])),
    ];
  });
  const adresses = [...domaines.map(([domaine]) => `/radiographie/${domaine}`), ...locaux];
  return new Set(LANGUES.flatMap((langue) => adresses.map((a) => chemin(langue, a))));
}

/** `dossier`: the build (.next), beside public/; `donnees`: the published state it was built on. */
export function lireConstruction(dossier: string, donnees: string): SiteConstruit {
  const app = join(dossier, "server", "app");
  const { routes } = lireJson(dossier, "prerender-manifest.json") as Manifeste;
  const { redirects } = lireJson(dossier, "routes-manifest.json") as Routes;
  const pages = new Map<string, PageLue>();
  const autres = new Set<string>();
  const parties = new Set<string>();
  for (const [route, { routeType }] of Object.entries(routes)) {
    if (route.startsWith("/_")) continue;
    if (routeType === "route") {
      autres.add(route);
      continue;
    }
    const fichier = route === "/" ? "/index" : route;
    const { status = 200 } = lireJson(app, `${fichier}.meta`) as { status?: number };
    // The old address of a company that the tables name differently since: prepared to lead to the new one.
    if (status >= 300 && status < 400) parties.add(publique(route));
    else pages.set(publique(route), lirePage(publique(route), lire(app, `${fichier}.html`)));
  }
  const origine = pages.get("/")?.canoniques[0]?.replace(/\/$/, "") ?? "";
  if (origine === "") throw new Error("la page d’accueil préparée manque, ou n’a pas d’adresse");
  const demandees = aLaDemande(donnees);
  const detours = redirects.filter((r) => r.internal !== true && r.has === undefined).map((r) => new RegExp(r.regex));
  return {
    origine,
    pages,
    repond: (adresse) => autres.has(adresse) || demandees.has(adresse),
    redirige: (adresse) => parties.has(adresse) || detours.some((d) => d.test(adresse)),
    fichier: (adresse) =>
      adresse !== "/" &&
      (adresse.startsWith("/_next/static/")
        ? existsSync(join(dossier, adresse.slice("/_next/".length)))
        : existsSync(join(dossier, "..", "public", adresse))),
    plans: PLANS.map((p) => lire(app, `${p}.body`)),
    robots: lire(app, "robots.txt.body"),
  };
}
