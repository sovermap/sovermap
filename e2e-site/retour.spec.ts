// The back button gives back the page it says, wherever in that page the reader had gone: a place followed by the browser
// itself (a question, a section, a note, « skip to the content ») is a history entry of the page like the others
// (components/design/Clics.tsx).
import { expect, type Page, test } from "@playwright/test";
import { fr } from "../lib/i18n/fr";
import { PAGES_DE_TEXTE } from "../lib/i18n/fr-textes";

const titreDe = (chemin: string) => PAGES_DE_TEXTE.find((p) => p.chemin === chemin)?.titre ?? "?";
const h1 = (page: Page) => page.getByRole("heading", { level: 1 });

/** What only this document knows: still there, the document was never loaded again. */
const marquer = (page: Page) => page.evaluate(() => Object.assign(window, { __marque: 42 }) && undefined);
const marque = (page: Page) => page.evaluate(() => (window as unknown as { __marque?: number }).__marque);

for (const [chemin, ancre] of [
  ["/questions-frequentes", 'main a[href^="/questions-frequentes#"]'],
  ["/methode", 'main a[href^="#section-"]'],
] as const) {
  test(`retour : ${chemin}, une place de la page puis une autre page, et la page revient`, async ({ page }) => {
    await page.goto(chemin, { waitUntil: "networkidle" });
    await marquer(page);
    const lien = page.locator(ancre).nth(1);
    const place = new URL((await lien.getAttribute("href")) ?? "", page.url()).hash;
    expect(place).toMatch(/^#./);
    await lien.click();
    await expect.poll(() => page.evaluate(() => location.hash)).toBe(place);
    // The same place asked for again: the browser replaces its entry with a bare one.
    await lien.click();
    // Another page, by a link of the page.
    await page.locator('footer a[href="/a-propos"]').click();
    await page.waitForURL("**/a-propos");
    await expect(h1(page)).not.toHaveText(titreDe(chemin));
    await page.goBack();
    await page.waitForURL(`**${chemin}${place}`);
    await expect(h1(page)).toHaveText(titreDe(chemin));
    await expect(page).toHaveTitle(new RegExp(titreDe(chemin)));
    // Back again: the same page, before the place was asked for; then forward to the other page.
    await page.goBack();
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("");
    await expect(h1(page)).toHaveText(titreDe(chemin));
    await page.evaluate(() => history.go(2));
    await page.waitForURL("**/a-propos");
    await expect(h1(page)).not.toHaveText(titreDe(chemin));
    expect(await marque(page), "sans recharger").toBe(42);
  });
}

test("retour : « aller au contenu » au clavier, puis une autre page, et la page revient", async ({ page }) => {
  await page.goto("/societes", { waitUntil: "networkidle" });
  await marquer(page);
  await page.locator("a.evitement").focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => location.hash)).toBe("#contenu");
  await page.locator('main a[href="/societes/hebergeur-fr"]').first().click();
  await page.waitForURL("**/societes/hebergeur-fr");
  await expect(h1(page)).toContainText("Hébergeur Exemple");
  await page.goBack();
  await expect(h1(page)).toHaveText(fr.societes.titre);
  expect(await marque(page), "sans recharger").toBe(42);
});
