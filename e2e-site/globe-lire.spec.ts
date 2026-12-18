import { expect, type Page, test } from "@playwright/test";

// « Comment lire ce globe » opens as a bubble attached to its button and moves nothing: at the width of a phone and at the
// width of a very large screen, in both languages, every element of the page keeps its place and its size, the button
// included; the bubble closes with the button, with Escape and with a press outside.

const LANGUES = [
  { code: "fr", accueil: "/", titre: "Comment lire ce globe" },
  { code: "en", accueil: "/en", titre: "How to read this globe" },
] as const;

const LARGEURS = [
  { largeur: 360, hauteur: 740 },
  { largeur: 412, hauteur: 915 },
  { largeur: 1366, hauteur: 768 },
  { largeur: 2560, hauteur: 1300 },
] as const;

type Boite = { cle: string; x: number; y: number; l: number; h: number };

/** The place and the size of every element of the page's content, but the bubble itself (the paragraph of the fold) and the glow that follows the pointer. */
async function boites(page: Page): Promise<Boite[]> {
  return page.evaluate(() => {
    const lues: Boite[] = [];
    const racine = document.body;
    const parcourir = (element: Element, chemin: string) => {
      if (element.matches(".atlas-lire > p, .geste-lueur, script, style, noscript")) return;
      const r = element.getBoundingClientRect();
      // An element with no box (display: none, display: contents) has no place to compare.
      if (r.width === 0 && r.height === 0) {
        Array.from(element.children).forEach((enfant, i) => parcourir(enfant, `${chemin}>${enfant.tagName}${i}`));
        return;
      }
      lues.push({ cle: chemin, x: r.x, y: r.y + window.scrollY, l: r.width, h: r.height });
      Array.from(element.children).forEach((enfant, i) => parcourir(enfant, `${chemin}>${enfant.tagName}${i}`));
    };
    parcourir(racine, "body");
    return lues;
  });
}

for (const langue of LANGUES) {
  for (const { largeur, hauteur } of LARGEURS) {
    test(`comment lire ce globe (${langue.code}, ${largeur} px) : ouvert, rien d'autre ne bouge`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto(langue.accueil);
      await expect(page.locator(".scene")).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
      const pli = page.locator("details.atlas-lire");
      const bouton = pli.locator("summary");
      await expect(bouton).toHaveText(langue.titre);
      await expect(pli).not.toHaveAttribute("open", "");
      const avant = await boites(page);

      await bouton.click();
      await expect(pli).toHaveAttribute("open", "");
      const bulle = pli.locator("> p");
      await expect(bulle).toBeVisible();
      const apres = await boites(page);

      // Nothing moves, nothing changes size: the same elements, at the same place, to the pixel.
      expect(apres.length).toBe(avant.length);
      const deplaces = apres.filter((b, i) => {
        const a = avant[i];
        return (
          a === undefined ||
          a.cle !== b.cle ||
          Math.abs(a.x - b.x) > 0.5 ||
          Math.abs(a.y - b.y) > 0.5 ||
          Math.abs(a.l - b.l) > 0.5 ||
          Math.abs(a.h - b.h) > 0.5
        );
      });
      expect(
        deplaces.map((b) => `${b.cle} : ${JSON.stringify(avant[apres.indexOf(b)])} -> ${JSON.stringify(b)}`),
        "ce qui a bougé",
      ).toEqual([]);

      // The bubble is attached to the button: it ends where the button begins, within the page's width.
      const cadreBulle = await bulle.boundingBox();
      const cadreBouton = await bouton.boundingBox();
      expect(cadreBulle).not.toBeNull();
      expect(cadreBouton).not.toBeNull();
      if (cadreBulle === null || cadreBouton === null) return;
      expect(cadreBulle.y + cadreBulle.height).toBeLessThanOrEqual(cadreBouton.y + 1);
      expect(cadreBouton.y - (cadreBulle.y + cadreBulle.height)).toBeLessThanOrEqual(8);
      expect(cadreBulle.x).toBeGreaterThanOrEqual(0);
      expect(cadreBulle.x + cadreBulle.width).toBeLessThanOrEqual(largeur + 0.5);
      expect(cadreBulle.y).toBeGreaterThanOrEqual(0);
      // No horizontal scroll appears.
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

      // It closes with the button, again.
      await bouton.click();
      await expect(pli).not.toHaveAttribute("open", "");
      const refermee = await boites(page);
      expect(refermee.length).toBe(avant.length);
    });
  }

  test(`comment lire ce globe (${langue.code}) : Échap et un appui à côté le ferment, le bouton garde le focus`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(langue.accueil);
    await expect(page.locator(".scene")).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
    const pli = page.locator("details.atlas-lire");
    const bouton = pli.locator("summary");

    await bouton.click();
    await expect(pli).toHaveAttribute("open", "");
    await page.keyboard.press("Escape");
    await expect(pli).not.toHaveAttribute("open", "");
    await expect(bouton).toBeFocused();

    await bouton.click();
    await expect(pli).toHaveAttribute("open", "");
    // A press on the question, outside the fold.
    await page.locator("h1").first().click();
    await expect(pli).not.toHaveAttribute("open", "");

    // The keyboard opens it too, and a press inside the bubble does not close it.
    await bouton.focus();
    await page.keyboard.press("Enter");
    await expect(pli).toHaveAttribute("open", "");
    await pli.locator("> p").click();
    await expect(pli).toHaveAttribute("open", "");
  });
}
