// The still image of the globe and the first image of the 3D are the same picture. The still one is what the
// server and the early script draw (the light painted pixel by pixel with the shaders' formulas, the lines in SVG); the
// 3D then takes the sphere's place and keeps those lines until the globe moves. Measured on the sphere's disc, in the
// home page of each language, at the two desktop sizes and on the phone.
import { expect, test, type Page } from "@playwright/test";
import { ECRAN_A_150, TELEPHONE_DE_432 } from "./appareil";

const telephone = (projet: string) => projet === "pixel-7";

type Ecart = { moyen: number; loin: number };

/** The mean gap (over 255) and the share (%) of the disc's pixels more than 8 levels apart, between two screenshots. */
async function ecart(page: Page, a: Buffer, b: Buffer, part: number): Promise<Ecart> {
  return page.evaluate(
    async ({ images, part }) => {
      const lire = async (d: string) => {
        // The site's own policy refuses to fetch a data: address: the bytes are decoded here.
        const bm = await createImageBitmap(
          new Blob([Uint8Array.from(atob(d), (c) => c.charCodeAt(0))], { type: "image/png" }),
        );
        const k = Object.assign(document.createElement("canvas"), { width: bm.width, height: bm.height });
        const g = k.getContext("2d")!;
        g.drawImage(bm, 0, 0);
        return g.getImageData(0, 0, bm.width, bm.height);
      };
      const [x, y] = await Promise.all(images.map(lire));
      const rayon = (Math.min(x!.width, x!.height) * part) / 2;
      let n = 0;
      let somme = 0;
      let loin = 0;
      for (let j = 0; j < x!.height; j += 1)
        for (let i = 0; i < x!.width; i += 1) {
          if (Math.hypot(i + 0.5 - x!.width / 2, j + 0.5 - x!.height / 2) > rayon) continue;
          const o = (j * x!.width + i) * 4;
          const d =
            (Math.abs(x!.data[o]! - y!.data[o]!) +
              Math.abs(x!.data[o + 1]! - y!.data[o + 1]!) +
              Math.abs(x!.data[o + 2]! - y!.data[o + 2]!)) /
            3;
          n += 1;
          somme += d;
          if (d > 8) loin += 1;
        }
      return { moyen: somme / n, loin: (100 * loin) / n };
    },
    { images: [a, b].map((i) => i.toString("base64")), part },
  );
}

type Taille = { nom: string; largeur: number; hauteur: number };

function essayer(langue: string, adresse: string, taille: Taille) {
  test(`globe (${langue}, ${taille.nom}) : la première image de la 3D est l'image fixe`, async ({ page }, info) => {
    test.skip((taille.largeur === 0) !== telephone(info.project.name), "une taille par appareil");
    if (taille.largeur > 0) await page.setViewportSize({ width: taille.largeur, height: taille.hauteur });
    await page.addInitScript(() => {
      // A fixed quality: the two images are compared, not the frame rate.
      window.__sovermapQualiteFixe = true;
    });
    let lacher = () => {};
    const tenue = new Promise<void>((fin) => (lacher = fin));
    await page.route("**/globe/carte.json", async (route) => {
      await tenue;
      await route.continue();
    });
    await page.goto(adresse);
    const scene = page.locator(".scene");
    await expect(scene).toHaveAttribute("data-pose", "oui");
    await expect(scene).toHaveAttribute("data-lumiere", "oui");
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const b = (await scene.boundingBox())!;
    const clip = { x: b.x, y: b.y, width: b.width, height: b.height };
    const fixe = await page.screenshot({ clip });
    lacher();
    await expect(scene).toHaveAttribute("data-dessin", "oui", { timeout: 20_000 });
    await page.waitForTimeout(300);
    const vivante = await page.screenshot({ clip });
    // Nothing has moved: the lines shown are still the poster's.
    await expect(scene).not.toHaveAttribute("data-mouvement", "oui");
    const part = await scene.evaluate((e) => Number(getComputedStyle(e).getPropertyValue("--sphere")));
    const e = await ecart(page, fixe, vivante, part);
    info.annotations.push({
      type: "écart",
      description: `première image : ${e.moyen.toFixed(3)}/255, ${e.loin.toFixed(3)} % au-delà de 8`,
    });
    expect(e.moyen).toBeLessThan(1);
    expect(e.loin).toBeLessThan(1);

    // Once the globe has moved and come back, the live lines have taken over: the gap the eye could see is measured too.
    await scene.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(scene).toHaveAttribute("data-mouvement", "oui", { timeout: 20_000 });
    await page.keyboard.press("Home");
    await page.waitForTimeout(2500);
    const relais = await page.screenshot({ clip });
    const r = await ecart(page, fixe, relais, part);
    info.annotations.push({
      type: "écart",
      description: `traits de la 3D : ${r.moyen.toFixed(3)}/255, ${r.loin.toFixed(3)} % au-delà de 8`,
    });
    console.log(
      `${langue} ${taille.nom} : première image ${e.moyen.toFixed(3)}/255 (${e.loin.toFixed(2)} %), traits de la 3D ${r.moyen.toFixed(3)}/255 (${r.loin.toFixed(2)} %)`,
    );
  });
}

for (const [langue, adresse] of [
  ["fr", "/"],
  ["en", "/en"],
] as const) {
  for (const taille of [
    { nom: "1366", largeur: 1366, hauteur: 768 },
    { nom: "1920", largeur: 1920, hauteur: 1080 },
    { nom: "téléphone", largeur: 0, hauteur: 0 },
  ])
    essayer(langue, adresse, taille);
}

// The two screens whose pixels do not fall on the page's own.
test.describe("écran à 150 %", () => {
  test.use(ECRAN_A_150);
  const { width: largeur, height: hauteur } = ECRAN_A_150.viewport;
  essayer("fr", "/", { nom: "1707 à 150 %", largeur, hauteur });
});
test.describe("téléphone de 432 px", () => {
  test.use(TELEPHONE_DE_432);
  essayer("fr", "/", { nom: "téléphone de 432 px", largeur: 0, hauteur: 0 });
});
