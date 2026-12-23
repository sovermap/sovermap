import { expect, test } from "@playwright/test";
import { ecartsDuSite } from "../scripts/lib/audit-pages";
import { lireConstruction } from "../scripts/lib/construction";
import { DONNEES_ESSAI } from "./donnees";

// Every page that the build prepared, all together (scripts/lib/audit-pages.ts): the titles, the addresses, the versions, the
// structured data, the links, the sitemaps and robots.txt. On the made-up data here; « npx tsx scripts/audit-pages.ts »
// says the same of a build made on the real ones.
test("les pages préparées : aucun lien mort, une adresse et un titre par page, les plans du site justes", ({}, info) => {
  test.skip(info.project.name !== "desktop", "une seule lecture de la construction suffit");
  expect(ecartsDuSite(lireConstruction(".next", DONNEES_ESSAI))).toEqual([]);
});
