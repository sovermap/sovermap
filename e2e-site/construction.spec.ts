import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { ecartsDeLaPage, PAGES_CLES, PLANS } from "../scripts/controle/pages-cles";
import { ecartsDuSite } from "../scripts/lib/audit-pages";
import { lireConstruction } from "../scripts/lib/construction";
import { CODE, peser } from "../scripts/poids-deploiement";
import { DONNEES_ESSAI } from "./donnees";

// The pages that the build prepared, all together, on the made-up data. One reading is enough: they are files.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "desktop", "une seule lecture de la construction suffit");
});

// The titles, the addresses, the versions, the structured data, the links, the sitemaps and robots.txt
// (scripts/lib/audit-pages.ts). « npx tsx scripts/audit-pages.ts » says the same of a build made on the real data.
test("les pages préparées : aucun lien mort, une adresse et un titre par page, les plans du site justes", () => {
  expect(ecartsDuSite(lireConstruction(".next", DONNEES_ESSAI))).toEqual([]);
});

// The pages that the daily check reads in production (scripts/controle/pages-cles.ts), as this very version prepares them.
test("les pages clés : ouvertes aux moteurs, telles que cette version les prépare", () => {
  const app = ".next/server/app";
  const lire = (chemin: string) => readFileSync(`${app}${chemin}`, "utf8");
  const texteDe = (adresse: string): string | null => {
    const fichier =
      adresse === "/" ? "/index.html" : `${adresse.replace("/radiographie/", "/preparees/radiographie/")}.html`;
    return existsSync(`${app}${fichier}`) ? lire(fichier) : null;
  };
  const origine = /<link rel="canonical" href="([^"]+?)\/?"/.exec(texteDe("/") ?? "")?.[1] ?? "";
  const annonces = { origine, plans: PLANS.map((p) => lire(`${p}.body`)), robots: lire("/robots.txt.body") };
  const absentes: string[] = [];
  for (const adresse of PAGES_CLES) {
    const texte = texteDe(adresse);
    if (texte === null) absentes.push(adresse);
    else
      expect(
        ecartsDeLaPage(adresse, { statut: 200, mitigee: null, erreur: null, robots: null, texte }, annonces),
        adresse,
      ).toEqual([]);
  }
  // The made-up data name no real company.
  expect(absentes).toEqual(["/societes/ovh-sas"]);
});

/**
 * What one page of each prepared family may weigh on the made-up data, its three copies together, in KB: what it weighed on
 * 23/12/2026, and a tenth more. A family that is not here is not prepared: preparing one more is a choice, weighed first
 * (docs/quotas.md). The whole weight, on the real data, is read after each production (scripts/deploiement/poids.mjs).
 */
const POIDS_D_UNE_PAGE: Readonly<Record<string, number>> = {
  departements: 114,
  journal: 39,
  ministeres: 47,
  "pages seules": 88,
  pays: 42,
  radiographie: 60,
  regions: 134,
  societes: 45,
};
/** The scripts of the site, its styles, its fonts and the code of its routes, all together, in KB. */
const POIDS_DU_CODE = 4200;

test("les pages préparées : leurs familles, et le poids d'une page de chacune", () => {
  const { familles } = peser(".next");
  const pesees = Object.entries(familles).filter(([, f]) => f.pages > 0);
  expect(pesees.map(([famille]) => famille).sort()).toEqual(Object.keys(POIDS_D_UNE_PAGE).sort());
  for (const [famille, { octets, pages }] of pesees)
    expect.soft(octets / pages / 1000, `Ko par page : ${famille}`).toBeLessThanOrEqual(POIDS_D_UNE_PAGE[famille] ?? 0);
  expect.soft((familles[CODE]?.octets ?? 0) / 1000, "Ko de code").toBeLessThanOrEqual(POIDS_DU_CODE);
});
