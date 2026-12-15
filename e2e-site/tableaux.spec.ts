import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { en } from "../lib/i18n/en";
import { fr } from "../lib/i18n/fr";
import type { Langue } from "../lib/i18n/langue";
import { saisir } from "./appareil";

// The tools of the long tables (chantier 6, F.1, F.5 and F.6), door and indexing open, on the made-up published state of
// scripts/donnees-essai.ts, in both languages, on a computer and a Pixel 7: the base of each number said above the table,
// the search of the rows, the sort, the marks of the seat, and a page that is whole at once (nothing « loading », no row
// drawn after the others).
const MOTS = { fr, en } as const;
const enAnglais = (langue: Langue, chemin: string) => (langue === "en" ? `/en${chemin === "/" ? "" : chemin}` : chemin);

/** The values of an attribute `data-…` on each row of a table's body, in the order the page shows them. */
const valeurs = (page: Page, corps: string, cle: string) =>
  page
    .locator(`#${corps} > tr`)
    .evaluateAll((lignes, k) => lignes.map((l) => (l as HTMLElement).dataset[k] ?? ""), cle);

for (const langue of ["fr", "en"] as const) {
  test.describe(`the tools of the tables, ${langue}`, () => {
    test("the companies' list says what its numbers count, and marks each seat with the state of its proof", async ({
      page,
    }) => {
      const t = MOTS[langue].societes;
      await page.goto(enAnglais(langue, "/societes"));
      await expect(page.getByText(t.baseListe)).toBeVisible();
      const legende = page.getByRole("list", { name: t.legendePreuve });
      await expect(legende.locator("li")).toHaveCount(3);
      for (const mot of Object.values(t.preuve)) await expect(legende).toContainText(mot);
      // Each line carries a mark, hidden from the readers of the screen, and under its seat the words that say it.
      const lignes = page.locator("#societes-lignes > tr");
      const n = await lignes.count();
      expect(n).toBeGreaterThan(1);
      await expect(page.locator("#societes-lignes .preuve")).toHaveCount(n);
      await expect(page.locator("#societes-lignes td .liste-controle")).toHaveCount(n);
      // The old wording that repeated the state on every line is gone.
      await expect(page.locator("#societes-lignes")).not.toContainText(
        /\((maison mère non trouvée|parent company not found)\)/,
      );
    });

    test("the search narrows the companies and says how many, and clearing it shows them all again", async ({
      page,
    }) => {
      const t = MOTS[langue];
      await page.goto(enAnglais(langue, "/societes"));
      const lignes = page.locator("#societes-lignes > tr");
      const total = await lignes.count();
      const champ = page.getByLabel(t.outilsTableau.libelle);
      await expect(champ).toBeEnabled();
      // What is read can be searched: the words of an established seat keep its rows, and only them.
      const etablis = await page.locator("#societes-lignes .preuve-trouvee").count();
      await saisir(champ, MOTS[langue].societes.preuveLigne.trouvee);
      await expect(page.locator("#societes-lignes > tr:not([hidden])")).toHaveCount(etablis);
      await saisir(champ, "Hébergeur");
      await expect(page.locator("#societes-lignes > tr:not([hidden])")).toHaveCount(1);
      // A filtered row is really out of sight, not only marked.
      await expect(page.locator("#societes-lignes > tr[hidden]").first()).toBeHidden();
      await expect(page.getByRole("status")).toContainText(t.outilsTableau.affiches(1, total).replace(/ /g, " "));
      await saisir(champ, "zzzz-introuvable");
      await expect(page.locator("#societes-lignes > tr:not([hidden])")).toHaveCount(0);
      await expect(page.getByRole("status")).toContainText("zzzz-introuvable");
      await saisir(champ, "");
      await expect(page.locator("#societes-lignes > tr:not([hidden])")).toHaveCount(total);
    });

    test("the sort moves the rows themselves: by name, then by number of domains, the largest first", async ({
      page,
    }) => {
      const t = MOTS[langue];
      await page.goto(enAnglais(langue, "/societes"));
      const parNom = page.getByRole("button", { name: t.societes.tris.nom });
      const parDomaines = page.getByRole("button", { name: t.societes.tris.domaines });
      await expect(parNom).toBeEnabled();
      await expect(parNom).toHaveAttribute("aria-pressed", "true");
      await parDomaines.click();
      await expect(parDomaines).toHaveAttribute("aria-pressed", "true");
      await expect(parNom).toHaveAttribute("aria-pressed", "false");
      const nombres = (await valeurs(page, "societes-lignes", "domaines")).map(Number);
      expect([...nombres].sort((a, b) => b - a)).toEqual(nombres);
      await parNom.click();
      const noms = await valeurs(page, "societes-lignes", "nom");
      expect([...noms].sort((a, b) => a.localeCompare(b, langue, { sensitivity: "base", numeric: true }))).toEqual(
        noms,
      );
      // A row that was hidden by the search stays hidden after a sort.
      await saisir(page.getByLabel(t.outilsTableau.libelle), "Hébergeur");
      await parDomaines.click();
      await expect(page.locator("#societes-lignes > tr:not([hidden])")).toHaveCount(1);
    });

    test("the procedures' table can be sorted and searched too", async ({ page }) => {
      const t = MOTS[langue];
      await page.goto(enAnglais(langue, "/demarches"));
      const parVolume = page.getByRole("button", { name: t.demarches.tris.volume });
      const parNom = page.getByRole("button", { name: t.demarches.tris.nom });
      await expect(parVolume).toHaveAttribute("aria-pressed", "true");
      const volumes = (await valeurs(page, "demarches-lignes", "volume")).map(Number);
      expect([...volumes].sort((a, b) => b - a)).toEqual(volumes);
      await parNom.click();
      const noms = await valeurs(page, "demarches-lignes", "nom");
      expect([...noms].sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base", numeric: true }))).toEqual(noms);
      await saisir(page.getByLabel(t.outilsTableau.libelle), "document");
      await expect(page.locator("#demarches-lignes > tr:not([hidden])")).toHaveCount(1);
    });

    test("the home table says what its numbers count, above it", async ({ page }) => {
      const t = MOTS[langue];
      await page.goto(enAnglais(langue, "/"));
      await expect(page.getByText(t.atlas.tableauBase)).toBeVisible();
    });

    test("no page of the tables shows « loading », and none has an accessibility violation", async ({ page }) => {
      for (const chemin of ["/", "/societes", "/demarches"]) {
        await page.goto(enAnglais(langue, chemin));
        await expect(page.getByText(/chargement|loading/i)).toHaveCount(0);
        const axe = await new AxeBuilder({ page }).analyze();
        const graves = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(graves.map((v) => `${chemin} ${v.id}`)).toEqual([]);
        const defilement = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(defilement, `${chemin}: horizontal scroll`).toBeLessThanOrEqual(0);
      }
    });
  });
}
