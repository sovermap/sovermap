// The reading of what « next build » wrote (scripts/lib/construction.ts), on a small made-up build in a temporary folder:
// which addresses are pages, which only send elsewhere, which answer beside them.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PLANS } from "@/lib/referencement";
import { lireConstruction } from "../scripts/lib/construction";

const ORIGINE = "https://sovermap.example";
let racine = "";
const ecrire = (chemin: string, contenu: unknown) => {
  const fichier = join(racine, chemin);
  mkdirSync(dirname(fichier), { recursive: true });
  writeFileSync(fichier, typeof contenu === "string" ? contenu : JSON.stringify(contenu));
};
/** A page prepared by the build: its file, and the status it is served with when it is not 200. */
const preparer = (route: string, status?: number) => {
  const fichier = route === "/" ? "/index" : route;
  ecrire(`.next/server/app${fichier}.meta`, status === undefined ? {} : { status, headers: {} });
  ecrire(
    `.next/server/app${fichier}.html`,
    `<html lang="fr"><head><link rel="canonical" href="${ORIGINE}${route}"/></head></html>`,
  );
};
const PAGES = ["/", "/en/societes/imperva-inc", "/preparees/radiographie/relais.gouv.fr"];
const ANCIENNE = "/en/societes/incapsula-inc";

beforeAll(() => {
  racine = mkdtempSync(join(tmpdir(), "construction-"));
  const page = (route: string) => [route, { routeType: "page" }];
  ecrire(".next/prerender-manifest.json", {
    routes: Object.fromEntries([
      ...[...PAGES, ANCIENNE, "/_not-found"].map(page),
      ["/journal.xml", { routeType: "route" }],
    ]),
  });
  ecrire(".next/routes-manifest.json", {
    redirects: [
      { regex: "^/glossaire$" },
      { regex: "^/barre/$", internal: true },
      { regex: "^/comparer$", has: [{ type: "query", key: "a" }] },
    ],
  });
  for (const route of PAGES) preparer(route);
  preparer(ANCIENNE, 308);
  for (const plan of PLANS) ecrire(`.next/server/app${plan}.body`, `<urlset>${plan}</urlset>`);
  ecrire(".next/server/app/robots.txt.body", "User-agent: *");
  ecrire(".next/static/a.js", "");
  ecrire("public/icon.svg", "<svg/>");
  ecrire("donnees/index/domaines.json", { domaines: [["mairie.example", 0, "2026-12-05"]] });
});
afterAll(() => rmSync(racine, { recursive: true, force: true }));

describe("the site read from its build", () => {
  const lu = () => lireConstruction(join(racine, ".next"), join(racine, "donnees"));

  it("gives each prepared page under its public address, never one that only sends elsewhere", () => {
    const site = lu();
    expect(site.origine).toBe(ORIGINE);
    expect([...site.pages.keys()]).toEqual(["/", "/en/societes/imperva-inc", "/radiographie/relais.gouv.fr"]);
    expect(site.redirige(ANCIENNE)).toBe(true);
    expect(site.repond(ANCIENNE)).toBe(false);
  });

  it("knows the old addresses of its settings, not those that Next.js adds or that hold for one query only", () => {
    const { redirige } = lu();
    expect(["/glossaire", "/barre/", "/comparer", "/"].map(redirige)).toEqual([true, false, false, false]);
  });

  it("knows what answers beside the pages: the feeds, the pages of a first visit, the files, the sitemaps", () => {
    const site = lu();
    const demandees = ["/journal.xml", "/radiographie/mairie.example", "/en/radiographie/mairie.example"];
    expect(demandees.map(site.repond)).toEqual([true, true, true]);
    expect(site.repond("/radiographie/inconnue.example")).toBe(false);
    expect(["/_next/static/a.js", "/_next/static/b.js", "/icon.svg", "/"].map(site.fichier)).toEqual([
      true,
      false,
      true,
      false,
    ]);
    expect(site.plans).toEqual(PLANS.map((plan) => `<urlset>${plan}</urlset>`));
    expect(site.robots).toBe("User-agent: *");
  });
});
