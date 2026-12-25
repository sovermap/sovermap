// The phone's menu: over the whole screen, the page locked under it, the focus kept inside, closed by
// its button, Escape or « back », the current page marked; a page chosen there replaces the menu in the history.
import { expect, type Page, test } from "@playwright/test";
import { fr } from "../lib/i18n/fr";
import { telephone } from "./appareil";

const sommaire = (page: Page) => page.locator(".navigation-compacte > summary");
const panneau = (page: Page) => page.locator(".navigation-compacte > .navigation");
const ouvert = (page: Page) => page.locator(".navigation-compacte").getAttribute("open");

/** The page, its menu's script at work: without it, « back » leaves the page instead of closing the menu. */
const aller = async (page: Page, adresse: string) => {
  await page.goto(adresse);
  await expect(page.locator(".navigation-compacte")).toHaveAttribute("data-pret", "oui");
};

/** Closing asks the browser for « back », which arrives a moment later, long on a busy runner: no one acts before it. */
const revenu = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => (history.state as { sovermapMenu?: boolean } | null)?.sovermapMenu === true))
    .toBe(false);

/** Opening marks the history a moment after the click (the disclosure's « toggle » comes later): « back » waits for it. */
const ouvrir = async (page: Page) => {
  await sommaire(page).click();
  await expect(panneau(page)).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => (history.state as { sovermapMenu?: boolean } | null)?.sovermapMenu === true))
    .toBe(true);
};

test.beforeEach(({}, info) => {
  test.skip(!telephone(info), "le menu compact n'existe qu'au téléphone");
});

test("menu : tout l'écran sous l'en-tête, opaque, la page bloquée, la page courante marquée, le focus dedans", async ({
  page,
  browserName,
}) => {
  await aller(page, "/societes");
  await sommaire(page).click();
  await expect(panneau(page)).toBeVisible();
  const ecran = page.viewportSize()!;
  // The panel fills the screen under the header, whose lens and button stay above it.
  const entete = await page.locator("header.entete").evaluate((e) => e.getBoundingClientRect().bottom);
  expect(await panneau(page).boundingBox()).toEqual({
    x: 0,
    y: entete,
    width: ecran.width,
    height: ecran.height - entete,
  });
  // Nothing of the page shows or is reached through it; its own button stays above it.
  const dessus = await page.evaluate(
    ([l, h]) => !!document.elementFromPoint(l! / 2, h! - 5)?.closest(".navigation-compacte > .navigation"),
    [ecran.width, ecran.height],
  );
  expect(dessus, "le panneau couvre le bas de l'écran").toBe(true);
  // WebKit's telephone has no wheel to turn.
  if (browserName !== "webkit") await page.mouse.wheel(0, 600);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => scrollY), "la page ne défile pas").toBe(0);
  await expect(panneau(page).locator('a[aria-current="page"]')).toHaveText(fr.coque.navigation.societes);
  // The table of contents: every target 48 px at least, nothing wider than the screen.
  const cibles = await page
    .locator(".navigation-compacte > summary, .navigation-compacte .familles a")
    .evaluateAll((liens) =>
      liens.map((a) => [a.textContent, a.getBoundingClientRect().width, a.getBoundingClientRect().height] as const),
    );
  // The button and the thirteen pages of the three families (the language switch is at the foot of the menu, apart).
  expect(cibles.length).toBeGreaterThanOrEqual(14);
  expect(cibles.filter(([, largeur, hauteur]) => largeur < 48 || hauteur < 48)).toEqual([]);
  expect(await panneau(page).evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(
        // The lens stays alive beside the open menu (it puts the focus in the field): the focus may turn round to it.
        () =>
          document.activeElement === document.body ||
          !!document.activeElement?.closest(".navigation-compacte, .touche-loupe"),
      ),
      `focus après ${i + 1} tabulations`,
    ).toBe(true);
  }
});

test("menu : le bouton, Échap et « retour » le ferment, sans quitter la page", async ({ page }) => {
  await aller(page, "/societes");
  await sommaire(page).click();
  await sommaire(page).click();
  expect(await ouvert(page)).toBeNull();
  await revenu(page);
  await ouvrir(page);
  await page.keyboard.press("Escape");
  expect(await ouvert(page)).toBeNull();
  await expect(sommaire(page)).toBeFocused();
  await revenu(page);
  await ouvrir(page);
  await page.goBack();
  await expect.poll(() => ouvert(page)).toBeNull();
  expect(new URL(page.url()).pathname).toBe("/societes");
});

test("menu : rouvert aussitôt fermé, avant que son « retour » arrive, il reste ouvert", async ({ page }) => {
  await aller(page, "/methode");
  await aller(page, "/societes");
  await ouvrir(page);
  // Closing asks the browser for « back », which arrives a moment later: opened again in between.
  await sommaire(page).evaluate((s: HTMLElement) => {
    s.click();
    setTimeout(() => s.click(), 0);
  });
  await page.waitForTimeout(500);
  expect(await ouvert(page)).not.toBeNull();
  await page.goBack();
  await expect.poll(() => ouvert(page)).toBeNull();
  expect(new URL(page.url()).pathname).toBe("/societes");
});

test("menu : une page choisie dedans remplace le menu dans l'historique", async ({ page }) => {
  await aller(page, "/methode");
  await aller(page, "/societes");
  await sommaire(page).click();
  await panneau(page).getByRole("link", { name: fr.coque.navigation.territoires, exact: true }).click();
  await page.waitForURL("**/territoires");
  expect(await ouvert(page)).toBeNull();
  await page.goBack();
  await page.waitForURL("**/societes");
  await page.goBack();
  await page.waitForURL("**/methode");
});

test("menu : le téléphone tourné ferme le menu, la page reste utilisable", async ({ page }) => {
  await aller(page, "/societes");
  await sommaire(page).click();
  await expect(panneau(page)).toBeVisible();
  const ecran = page.viewportSize()!;
  // On its side a phone is wide enough for the header's menu; a shorter screen (the iPhone's here) keeps the compact one.
  await page.setViewportSize({ width: Math.max(ecran.height, 840), height: ecran.width });
  await expect.poll(() => ouvert(page)).toBeNull();
  expect(await page.evaluate(() => !document.querySelector("main")!.closest("[inert]")), "page inerte").toBe(true);
});

test("menu : la page courante choisie le ferme, et « retour » garde son sens", async ({ page }) => {
  await aller(page, "/methode");
  await aller(page, "/societes");
  await sommaire(page).click();
  await panneau(page).getByRole("link", { name: fr.coque.navigation.societes, exact: true }).click();
  await expect.poll(() => ouvert(page)).toBeNull();
  await revenu(page);
  await ouvrir(page);
  await page.goBack();
  await expect.poll(() => ouvert(page)).toBeNull();
  expect(new URL(page.url()).pathname).toBe("/societes");
  await page.goBack();
  await page.waitForURL("**/methode");
});

test("menu : la langue changée depuis le menu, « retour » revient à la page lue, menu fermé", async ({ page }) => {
  await aller(page, "/methode");
  await aller(page, "/societes");
  await sommaire(page).click();
  await panneau(page).locator(".langues a[hreflang]").click();
  await page.waitForURL("**/en/**");
  await page.goBack();
  await page.waitForURL("**/societes");
  expect(await ouvert(page)).toBeNull();
  await page.goBack();
  await page.waitForURL("**/methode");
});

test("menu : sous un en-tête à moitié défilé, le panneau commence où l'en-tête finit", async ({ page }) => {
  await aller(page, "/societes");
  await page.evaluate(() => window.scrollTo(0, 30));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(30);
  await sommaire(page).click();
  await expect(panneau(page)).toBeVisible();
  const [entete, haut] = await page.evaluate(() => [
    document.querySelector("header.entete")!.getBoundingClientRect().bottom,
    document.querySelector(".navigation-compacte > .navigation")!.getBoundingClientRect().top,
  ]);
  expect(
    Math.abs((haut ?? 0) - (entete ?? 0)),
    "aucune bande de page entre l'en-tête et le panneau",
  ).toBeLessThanOrEqual(1);
});
