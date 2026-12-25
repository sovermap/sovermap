// The still image of the globe and the live globe at rest are the same picture: the one the server writes in the page
// (affiche.ts), the other drawn by the graphics card (rendu.ts), with the same shapes and the same colours. The still one stays
// on the screen until the globe first moves: nothing at all may be seen to change when the live one is ready. Then the globe
// turns and comes back, drawn by the card, and the gap that the eye could see is measured. On what the window shows of the
// planet, in the home page of each language, at the desktop sizes and on the phone.
import { expect, test, type Page } from "@playwright/test";
import { ECRAN_A_150, telephone, TELEPHONE_DE_432 } from "./appareil";
import { attendreNoms, attendreScene, calerLaScene, lireVue, retenirLaCarte } from "./scene";

type Ecart = { moyen: number; loin: number };

/** The planet in the picture: its centre and its radius, in parts of the width of the picture. */
type Disque = { x: number; y: number; r: number };

/** The mean gap (over 255) and the share (%) of the planet's pixels more than 8 levels apart, between two screenshots. */
async function ecart(page: Page, a: Buffer, b: Buffer, disque: Disque): Promise<Ecart> {
  return page.evaluate(
    async ({ images, disque }) => {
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
      const l = x!.width;
      let n = 0;
      let somme = 0;
      let loin = 0;
      for (let j = 0; j < x!.height; j += 1)
        for (let i = 0; i < x!.width; i += 1) {
          if (Math.hypot((i + 0.5) / l - disque.x, (j + 0.5) / l - disque.y) > disque.r) continue;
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
    { images: [a, b].map((i) => i.toString("base64")), disque },
  );
}

type Taille = { nom: string; largeur: number; hauteur: number };

function essayer(langue: string, adresse: string, taille: Taille) {
  test(`globe (${langue}, ${taille.nom}) : la 3D arrive sans que rien ne change, et son globe au repos est l'image fixe`, async ({
    page,
  }, info) => {
    test.skip((taille.largeur === 0) !== telephone(info), "une taille par appareil");
    if (taille.largeur > 0) await page.setViewportSize({ width: taille.largeur, height: taille.hauteur });
    await page.addInitScript(() => {
      // A fixed quality: the two images are compared, not the frame rate.
      window.__sovermapQualiteFixe = true;
    });
    const lacher = await retenirLaCarte(page);
    await page.goto(adresse);
    const scene = page.locator(".scene");
    await attendreNoms(page);
    await calerLaScene(page);
    await page.waitForTimeout(300);
    const b = (await scene.boundingBox())!;
    const a = (await page.locator(".affiche").boundingBox())!;
    const clip = { x: b.x, y: b.y, width: b.width, height: Math.min(b.height, page.viewportSize()!.height - b.y) };
    const disque = {
      x: (a.x - b.x + a.width / 2) / b.width,
      y: (a.y - b.y + a.height / 2) / b.width,
      r: a.width / 2 / b.width,
    };
    const fixe = await page.screenshot({ clip });
    lacher();
    await attendreScene(page, "pret");
    await page.waitForTimeout(500);
    await expect(scene).not.toHaveAttribute("data-dessin", "oui");
    const e = await ecart(page, fixe, await page.screenshot({ clip }), disque);
    info.annotations.push({
      type: "écart",
      description: `à l'arrivée : ${e.moyen.toFixed(3)}/255, ${e.loin.toFixed(3)} % au-delà de 8`,
    });

    // Once the globe has moved and come back, the live one is what is seen, and it is the same picture.
    const repos = await lireVue(page);
    // The page stays where it is: the two pictures are of the same place.
    await scene.evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }));
    await page.keyboard.press("ArrowLeft");
    await expect.poll(async () => (await lireVue(page))?.lon).not.toBe(repos?.lon);
    await page.keyboard.press("Home");
    await expect.poll(() => lireVue(page), { timeout: 20_000 }).toEqual(repos);
    await scene.evaluate((el) => (el as HTMLElement).blur());
    await page.waitForTimeout(300);
    await expect(scene).toHaveAttribute("data-dessin", "oui");
    const r = await ecart(page, fixe, await page.screenshot({ clip }), disque);
    console.log(
      `${langue} ${taille.nom} : à l'arrivée ${e.moyen.toFixed(3)}/255 (${e.loin.toFixed(2)} %), au retour ${r.moyen.toFixed(3)}/255 (${r.loin.toFixed(2)} %)`,
    );
    expect(e.moyen).toBeLessThan(0.2);
    expect(e.loin).toBeLessThan(0.2);
    // The edges of the lines, smoothed by the card and no longer by the browser: never a line in another place.
    expect(r.moyen).toBeLessThan(1.5);
    expect(r.loin).toBeLessThan(5);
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
