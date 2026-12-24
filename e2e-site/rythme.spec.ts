import { expect, test } from "@playwright/test";
import { classeDuNom, morceauxDuNom } from "../lib/titre";
import { ecartsDuRythme, releverLeRythme } from "../scripts/lib/rythme";
import { adressesDuSite, enAnglais } from "./adresses-du-site";
import { telephone } from "./appareil";

// One rhythm for the whole site (DESIGN.md §3): on every page, in both languages, on a computer and on a phone, the space
// between two blocks is the one of their kind, the rows of a list are evenly spaced, a name and its value stand on one line,
// each size of text has its one line-height, and nothing goes past the edge of the column. The list of the pages is read
// from the site itself (e2e-site/adresses-du-site.ts): a page added tomorrow is measured without asking.

for (const [code, versLaPage] of [
  ["fr", (a: string) => a],
  ["en", enAnglais],
] as const) {
  test(`rythme (${code}) : le même sur toutes les pages`, async ({ page }, info) => {
    const adresses = await adressesDuSite(page.request);
    test.setTimeout(30_000 + adresses.length * 3_000);
    for (const adresse of adresses) {
      await page.goto(versLaPage(adresse));
      const ecarts = ecartsDuRythme(await page.evaluate(releverLeRythme), telephone(info));
      expect
        .soft(
          ecarts.map(({ quoi, ou }) => `${quoi} (${ou})`),
          versLaPage(adresse),
        )
        .toEqual([]);
    }
  });
}

test("rythme : le nom d'un site tient dans sa colonne, ses mots entiers", async ({ page }) => {
  await page.goto("/radiographie/service.example");
  const colonne = await page.evaluate(() => document.querySelector("main h1")!.getBoundingClientRect().right);
  // Short words, a long one, one longer still: the three sizes of the title on a phone.
  for (const site of [
    "consultation-publique-sur-la-qualite-de-l-air.gouv.example",
    "encadrementdesloyers.gouv.example",
    "academiedessciencesmorales.example",
  ]) {
    const lignes = await page.evaluate(
      ([classe, ...morceaux]) => {
        const titre = document.querySelector("main h1")!;
        titre.className = `titre-page titre-marque${classe}`;
        const texte = titre.querySelector(":scope > span")!;
        texte.replaceChildren(
          ...morceaux.flatMap((m) => {
            const entier = document.createElement("span");
            entier.className = "nb";
            entier.textContent = m;
            return [document.createElement("wbr"), entier];
          }),
        );
        return [...texte.querySelectorAll(".nb")].map((m) => ({
          mot: m.textContent,
          lignes: m.getClientRects().length,
          droite: m.getBoundingClientRect().right,
        }));
      },
      [classeDuNom(site), ...morceauxDuNom(site)],
    );
    for (const { mot, lignes: n, droite } of lignes) {
      expect(droite, `${site} : « ${mot} » sort de la colonne`).toBeLessThanOrEqual(colonne + 0.5);
      expect(n, `${site} : « ${mot} » est coupé`).toBe(1);
    }
  }
});
