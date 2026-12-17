// Nothing moves under the pointer, the focus or the finger (chantier 7, E.4): on each family of pages, in both languages,
// the first control of every kind keeps its box, and every style that could move, lift or resize it, at rest, hovered,
// focused and pressed. Colours, borders and underlines may change.
import { expect, type ElementHandle, type Page, test } from "@playwright/test";
import { telephone } from "./appareil";

const PAGES = [
  "/",
  "/ministeres",
  "/ministeres/ministere-de-l-exemple",
  "/ministeres/comparer",
  "/ministeres/comparer/ministere-de-l-exemple/ministere-du-second-exemple",
  "/societes",
  "/societes/hebergeur-fr",
  "/pays/etats-unis",
  "/radiographie/service.example",
  "/territoires",
  "/regions/53-bretagne",
  "/demarches",
  "/journal",
  "/qualite",
  "/donnees",
  "/methode",
  "/en",
  "/en/societes",
  "/en/radiographie/service.example",
];

const STYLES = [
  "transform",
  "scale",
  "translate",
  "box-shadow",
  "padding",
  // The sides of an « auto » margin are only layout: a displacement shows in the box.
  "margin-top",
  "margin-bottom",
  "font-size",
  "font-weight",
  "letter-spacing",
];
const CONTROLES = "a[href], button, input, select, summary, [role=button], [tabindex]:not([tabindex='-1'])";

/** The first visible control of every kind: its tag and classes, and those of its parent. */
async function unParSorte(page: Page): Promise<ElementHandle<HTMLElement>[]> {
  // Sorted out in one pass in the page: a round trip for each of the home page's many links waits for a frame each time,
  // and a runner without a graphics card draws the globe slowly.
  const tous = await page.$$(CONTROLES);
  const gardes = await page.evaluate((selecteur) => {
    const nom = (x: Element | null) => (x ? `${x.tagName}.${[...x.classList].sort().join(".")}` : "");
    const vus = new Set<string>();
    return [...document.querySelectorAll(selecteur)].map((n) => {
      const sorte = `${nom(n.parentElement)}>${nom(n)}`;
      const r = n.getBoundingClientRect();
      const visible = r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== "hidden";
      if (vus.has(sorte) || !visible) return false;
      vus.add(sorte);
      return true;
    });
  }, CONTROLES);
  return tous.filter((_, i) => gardes[i]) as ElementHandle<HTMLElement>[];
}

/** The box in the document and the styles that could move it. */
const mesurer = (e: ElementHandle<HTMLElement>) =>
  e.evaluate((n, styles) => {
    const r = n.getBoundingClientRect();
    const s = getComputedStyle(n);
    return [
      `boîte ${(r.left + scrollX).toFixed(1)} ${(r.top + scrollY).toFixed(1)} ${r.width.toFixed(1)} ${r.height.toFixed(1)}`,
      ...styles.map((p) => `${p}: ${s.getPropertyValue(p)}`),
    ];
  }, STYLES);

for (const chemin of PAGES) {
  test(`immobile : sur ${chemin}, rien ne bouge au survol, au focus ni à l'appui`, async ({ page }, info) => {
    test.skip(telephone(info), "le survol n'existe qu'avec un pointeur fin");
    const accueil = chemin === "/" || chemin === "/en";
    // The home's globe is drawn by software on a runner without a graphics card: every step waits for a frame.
    test.slow(accueil);
    // The globe swings by itself at rest. That is no answer to the pointer: it is held still for the measure.
    if (accueil) await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(chemin);
    await page.evaluate(() => document.fonts.ready);
    if (accueil) {
      await expect(page.locator(".scene")).toHaveAttribute("data-etat", /pret|repli/, { timeout: 20_000 });
      // A software-drawn frame takes long, and every step waits for one: once drawn, the globe's loop is stopped, as
      // in a hidden tab. Its image and its labels stay where they are.
      await page.evaluate(() => Object.defineProperty(document, "hidden", { configurable: true, get: () => true }));
    }
    for (const e of await unParSorte(page)) {
      const quoi = await e.evaluate(
        (n) => `${n.tagName} ${n.className} « ${(n.textContent ?? "").trim().slice(0, 40)} »`,
      );
      await e.scrollIntoViewIfNeeded();
      await page.mouse.move(0, 0);
      // Measured twice: the browser gives an « auto » margin's used value only once it has worked the layout out.
      await mesurer(e);
      const repos = await mesurer(e);
      // Hovered and pressed at the element's middle, only when nothing covers it there.
      const centre = await e.evaluate((n) => {
        const r = n.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        const dessus = document.elementFromPoint(x, y);
        return dessus !== null && (n === dessus || n.contains(dessus)) ? { x, y } : null;
      });
      if (centre !== null) {
        await page.mouse.move(centre.x, centre.y, { steps: 2 });
        expect(await mesurer(e), `${quoi} au survol`).toEqual(repos);
        // Two presses are left alone: a native list would open, and a press held on the globe's scene drags the globe (a
        // gesture, meant to turn it), which the rest of the measures would then follow.
        if (!(await e.evaluate((n) => n.tagName === "SELECT" || n.querySelector("canvas") !== null))) {
          await page.mouse.down();
          await page.waitForTimeout(50);
          expect(await mesurer(e), `${quoi} à l'appui`).toEqual(repos);
          // Released away from the control: no click follows.
          await page.mouse.move(0, 0);
          await page.mouse.up();
        }
      }
      await page.mouse.move(0, 0);
      await e.focus();
      expect(await mesurer(e), `${quoi} au focus`).toEqual(repos);
      await e.evaluate((n) => n.blur());
    }
  });
}
