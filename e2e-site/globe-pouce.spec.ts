// The globe under a thumb (chantier 7, F.2): a drag across turns it at once, up or down scrolls the page, two fingers
// zoom it, with no mode to turn on; its buttons are at least 44 px. Phone only: the gestures come from Chromium's
// protocol, which goes through the browser's own gesture recognition (touch-action included).
import { type CDPSession, expect, type Page, test } from "@playwright/test";
import { telephone } from "./appareil";

type Vue = { lat: number; lon: number; zoom: number };
const lireVue = (page: Page) =>
  page.evaluate(() => (window as unknown as { __sovermap3d: { etat: () => Vue } }).__sovermap3d.etat());

/** The live globe, at rest (no drift), and a point of its canvas that no plate covers, below the middle. */
async function preparer(page: Page): Promise<{ cdp: CDPSession; x: number; y: number }> {
  await page.addInitScript(() => {
    (window as unknown as { __sovermapSansDerive: boolean }).__sovermapSansDerive = true;
  });
  await page.goto("/");
  await expect(page.locator(".scene")).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
  test.skip((await page.locator(".scene").getAttribute("data-etat")) === "repli", "pas de 3D dans ce navigateur");
  const boite = (await page.locator(".scene canvas").boundingBox())!;
  const x = boite.x + boite.width / 2;
  const y = boite.y + boite.height * 0.72;
  expect(await page.evaluate(([px, py]) => document.elementFromPoint(px!, py!)?.tagName, [x, y])).toBe("CANVAS");
  return { cdp: await page.context().newCDPSession(page), x, y };
}

/** A finger that slides from (x, y) by the distances given, in steps, as a thumb does. */
async function glisser(page: Page, cdp: CDPSession, x: number, y: number, dx: number, dy: number) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let i = 1; i <= 20; i++) {
    const point = { x: x + (dx * i) / 20, y: y + (dy * i) / 20 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point] });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test.beforeEach(({ browserName }, info) => {
  test.skip(!telephone(info) || browserName !== "chromium", "les gestes du pouce se jouent au téléphone, par Chromium");
});

test("pouce : un glissement en travers tourne le globe tout de suite, la page ne bouge pas", async ({ page }) => {
  const { cdp, x, y } = await preparer(page);
  const avant = await lireVue(page);
  await glisser(page, cdp, x, y, 120, 0);
  await expect.poll(async () => Math.abs((await lireVue(page)).lon - avant.lon)).toBeGreaterThan(10);
  expect(await page.evaluate(() => scrollY), "défilement").toBe(0);
  expect(new URL(page.url()).pathname, "aucune page ouverte").toBe("/");
});

test("pouce : un glissement de bas en haut fait défiler la page, le globe ne tourne pas", async ({ page }) => {
  const { cdp, x, y } = await preparer(page);
  const avant = await lireVue(page);
  await glisser(page, cdp, x, y, 0, -250);
  await expect.poll(() => page.evaluate(() => scrollY), { message: "défilement" }).toBeGreaterThan(100);
  const apres = await lireVue(page);
  expect(Math.abs(apres.lon - avant.lon) + Math.abs(apres.lat - avant.lat), "le globe").toBeLessThan(1);
});

test("pouce : deux doigts zooment le globe, pas la page", async ({ page }) => {
  const { cdp, x, y } = await preparer(page);
  const avant = await lireVue(page);
  await cdp.send("Input.synthesizePinchGesture", { x, y: y - 40, scaleFactor: 1.8, gestureSourceType: "touch" });
  await expect.poll(async () => (await lireVue(page)).zoom).toBeGreaterThan(avant.zoom * 1.2);
  expect(await page.evaluate(() => window.visualViewport?.scale), "page").toBe(1);
});

test("pouce : aucun mode à activer, et des boutons d'au moins 44 px", async ({ page }) => {
  await preparer(page);
  const boutons = page.locator(".scene-outils button");
  await expect(boutons).toHaveCount(3);
  for (const bouton of await boutons.all()) {
    const b = (await bouton.boundingBox())!;
    expect(Math.min(b.width, b.height), await bouton.innerText()).toBeGreaterThanOrEqual(44);
  }
});
