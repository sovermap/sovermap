import { expect, test } from "@playwright/test";
import { en } from "../lib/i18n/en";
import { fr } from "../lib/i18n/fr";

// The pages of a commune and of a country say more than a list, on the made-up published state of
// scripts/donnees-essai.ts: a commune says how many sites it has and how their retained seats divide, and leads up to its
// département, its région and every territory; a country lists apart the companies tied to it whose retained seat is
// elsewhere (here, the American subsidiary of a French group), each with both seats and its domains.

for (const [prefixe] of [[""], ["/en"]] as const) {
  test(`pages riches : la commune de Rennes (${prefixe || "fr"}) dit ses sites et mène à son département et à sa région`, async ({
    page,
  }) => {
    await page.goto(`${prefixe}/communes/35238-rennes`);
    const faits = page.locator(".cartouche");
    await expect(faits.locator("b").first()).toHaveText("mairie.example");
    expect((await faits.innerText()).toLowerCase()).toContain(
      prefixe === "" ? "siège retenu" : "reference headquarters",
    );
    const liens = page.locator("nav[aria-labelledby='commune-liens'] a");
    await expect(liens).toHaveCount(3);
    await expect(liens.nth(0)).toHaveAttribute("href", new RegExp(`^${prefixe}/departements/35-`));
    await expect(liens.nth(1)).toHaveAttribute("href", new RegExp(`^${prefixe}/regions/53-`));
    await expect(liens.nth(2)).toHaveAttribute("href", `${prefixe}/territoires`);
  });

  test(`pages riches : la page de la France (${prefixe || "fr"}) range à part les exploitants liés dont le siège retenu est ailleurs`, async ({
    page,
  }) => {
    await page.goto(`${prefixe}/pays/france`);
    const section = page.locator("section[aria-labelledby='titre-liees']");
    await expect(section).toBeVisible();
    await expect(section.getByRole("link", { name: "Relais Exemple, Inc." })).toHaveAttribute(
      "href",
      `${prefixe}/societes/relais-us`,
    );
    // Both seats are said, and the domains it serves.
    const { siegePropre, siegeMere } = prefixe === "" ? fr.fiche : en.fiche;
    await expect(
      section.getByRole("cell", { name: new RegExp(`${siegePropre}.+${siegeMere}`) }),
      "les deux sièges, chacun après son mot",
    ).toHaveCount(1);
    await expect(
      page.locator("nav[aria-label='" + (prefixe === "" ? fr.pays.voirAussi : en.pays.voirAussi) + "'] a"),
    ).toHaveCount(3);
  });
}
