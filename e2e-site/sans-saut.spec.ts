import { expect, type Locator, type Page, test } from "@playwright/test";

// A filter or a mode does not reload the page and does not move it: the document stays the same
// one (a mark set on its window is still there), the page's scroll is where it was, and the address changes, to be shared.
// « Simple / Expert » of a fiche, and the views of a company's list (« Tous », « Sites de l'État », « Autres sites »).

/** `marque`: what carries « aria-current » once the choice is made (the link itself, or the span that takes its place). */
async function sansSaut(page: Page, lien: Locator, adresse: RegExp, marque: Locator = lien) {
  await lien.scrollIntoViewIfNeeded();
  const avant = await page.evaluate(() => {
    (window as unknown as { __marque: number }).__marque = 42;
    return window.scrollY;
  });
  await lien.click();
  await expect(page).toHaveURL(adresse);
  await expect(marque).toHaveAttribute("aria-current", "page");
  const apres = await page.evaluate(() => ({
    marque: (window as unknown as { __marque?: number }).__marque,
    defilement: window.scrollY,
  }));
  expect(apres.marque, "le document n'a pas été rechargé").toBe(42);
  expect(Math.abs(apres.defilement - avant), "la page n'a pas bougé").toBeLessThanOrEqual(1);
}

// A domain computed at its first visit answers its two views itself; one prepared at build (« .gouv.fr ») has a page of its
// own for each view: the page does not move for either.
for (const [prefixe, domaine] of [
  ["", "service.example"],
  ["/en", "service.example"],
  ["", "relais.gouv.fr"],
  ["/en", "relais.gouv.fr"],
] as const) {
  test(`sans saut : « simple » et « expert » d'une fiche (${prefixe || "fr"}, ${domaine}) ne rechargent ni ne déplacent la page`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 600 });
    await page.goto(`${prefixe}/radiographie/${domaine}`);
    // A page lower down: the choice is made with the page scrolled.
    await page.evaluate(() => window.scrollTo(0, 120));
    const modes = page.locator(".radiographie-modes a");
    await expect(modes).toHaveCount(2);
    await sansSaut(page, modes.nth(1), /mode=expert/);
    await expect(modes.nth(0)).not.toHaveAttribute("aria-current", "page");
    await sansSaut(page, modes.nth(0), new RegExp(`${domaine.replaceAll(".", "\\.")}$`));
  });
}

// The views of a company's list: a company that serves both kinds of sites. The made-up state has none: the test goes
// where there is one, and says so when there is none.
test("sans saut : les vues d'une liste de sites (« tous », « sites de l'État », « autres ») ne rechargent ni ne déplacent la page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 600 });
  await page.goto("/societes");
  const cles = await page
    .locator("#societes-lignes th a[href^='/societes/']")
    .evaluateAll((liens) => liens.map((l) => (l as HTMLAnchorElement).getAttribute("href") ?? ""));
  test.setTimeout(30_000 + cles.length * 2_000);
  let essayee = 0;
  for (const cle of cles) {
    await page.goto(cle);
    const autres = page.locator(".filtres-perimetre a");
    if ((await autres.count()) === 0) continue;
    essayee += 1;
    // The current view is a span, not a link: the first link is a view that is not the current one, and after the click it
    // is the span that carries the mark. The address is the link's own.
    const lien = autres.first();
    const href = (await lien.getAttribute("href")) ?? "";
    const libelle = ((await lien.textContent()) ?? "").trim();
    await sansSaut(
      page,
      lien,
      new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, (c) => `\\${c}`)),
      page.locator(".filtres-perimetre [aria-current='page']").filter({ hasText: libelle }),
    );
  }
  test.skip(essayee === 0, "aucune société de l'état d'essai ne sert à la fois des sites de l'État et d'autres");
});
