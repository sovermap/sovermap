// Chantier 8, D.1: once the home page shows, nothing in it moves, jumps or redraws itself. The browser's frames are
// recorded (Chromium's protocol, so Chromium only) from the page's first image to at least five seconds in, the 3D having
// taken over, and nobody having touched the globe. Between two frames the picture may change by the takeover of the 3D
// (the rim of the sphere), never by a step of the lines. That step, twenty thousand pixels on a computer, was the live
// lines taking over from the still image's by themselves, two seconds in, once the globe had swung by a hair; the swing
// is gone. A second test follows the plates: placed once, with the page's own fonts, before the first image.
import { expect, test } from "@playwright/test";
import { telephone } from "./appareil";
import { lirePng, pixelsDifferents, type Image } from "./png";

/**
 * The most pixels (over 6 levels of 255) that two frames in a row may differ by. The takeover of the 3D redraws the
 * rim of the sphere (about 600 pixels on a 1366-pixel screen, none of them a line): the step of the lines it replaces was
 * twenty times that.
 */
const MARCHE_MAX = 1500;

const TAILLES = [
  { nom: "1366 × 768", largeur: 1366, hauteur: 768 },
  { nom: "1920 × 1080", largeur: 1920, hauteur: 1080 },
  { nom: "téléphone", largeur: 0, hauteur: 0 },
];
const PAGES = [
  { langue: "fr", adresse: "/" },
  { langue: "en", adresse: "/en" },
];

for (const taille of TAILLES) {
  for (const { langue, adresse } of PAGES) {
    test(`globe (${langue}, ${taille.nom}) : aucune image ne change d'un cran à l'autre, cinq secondes au moins sans aucun geste`, async ({
      page,
      browserName,
    }, info) => {
      test.skip(browserName !== "chromium", "les images viennent du protocole de Chromium");
      test.skip((taille.largeur === 0) !== telephone(info), "une taille par appareil");
      test.slow();
      if (taille.largeur > 0) await page.setViewportSize({ width: taille.largeur, height: taille.hauteur });
      await page.goto(adresse);
      const scene = page.locator(".scene");
      await expect(scene).toHaveAttribute("data-pose", "oui");
      const cdp = await page.context().newCDPSession(page);
      const vues: { data: string; t: number }[] = [];
      cdp.on("Page.screencastFrame", (f) => {
        vues.push({ data: f.data, t: f.metadata.timestamp ?? 0 });
        void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
      });
      await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
      // However the test ends (a skip included), the recording is stopped.
      try {
        await expect(scene).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
        test.skip(
          (await scene.getAttribute("data-etat")) === "repli",
          "WebGL absent dans cet environnement : pas de 3D à regarder (échec de l'environnement, pas du site)",
        );
        await page.waitForTimeout(3500);
      } finally {
        await cdp.send("Page.stopScreencast").catch(() => {});
        await cdp.detach().catch(() => {});
      }
      // The 3D did take over (the picture is not the still image's any more), and nothing moved it.
      await expect(scene).toHaveAttribute("data-dessin", "oui");
      await expect(scene).not.toHaveAttribute("data-mouvement", "oui");

      vues.sort((a, b) => a.t - b.t);
      expect(vues.length, "des images ont été filmées").toBeGreaterThan(1);
      // The frames are decoded here, one after the other; two byte-for-byte equal frames are one picture.
      const pas: number[] = [];
      let precedente: Image | null = null;
      let precedentes: Buffer | null = null;
      for (const v of vues) {
        const octets = Buffer.from(v.data, "base64");
        if (precedentes?.equals(octets)) continue;
        const image = lirePng(octets);
        if (precedente) pas.push(pixelsDifferents(precedente, image, 6));
        precedente = image;
        precedentes = octets;
      }
      expect(
        Math.max(0, ...pas),
        `pixels qui changent (plus de 6 niveaux sur 255) d'une image à la suivante : ${pas.join(" ")}`,
      ).toBeLessThanOrEqual(MARCHE_MAX);
    });
  }
}

for (const { langue, adresse } of PAGES) {
  test(`globe (${langue}) : les plaques sont posées une fois, avec les polices de la page, avant la première image`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      type Pas = { visible: boolean; plaques: string };
      const pas: Pas[] = [];
      (window as unknown as { __pas: Pas[] }).__pas = pas;
      const regarder = () => {
        const scene = document.querySelector<HTMLElement>(".scene");
        const plaques = [...document.querySelectorAll<HTMLElement>(".scene .etiquette-pays")]
          .map((p) => `${p.dataset["code"]}|${p.dataset["visible"]}|${p.getAttribute("style")}`)
          .join(" ; ");
        // What the reader sees: the page unveiled (its fonts are there) and the globe's box shown.
        const visible =
          document.body !== null && getComputedStyle(document.body).opacity === "1" && scene?.dataset["pose"] === "oui";
        pas.push({ visible, plaques });
        requestAnimationFrame(regarder);
      };
      requestAnimationFrame(regarder);
    });
    await page.goto(adresse);
    await expect(page.locator(".scene")).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
    await page.waitForTimeout(2500);
    const pas = await page.evaluate(
      () => (window as unknown as { __pas: { visible: boolean; plaques: string }[] }).__pas,
    );
    const premier = pas.findIndex((p) => p.visible);
    expect(premier, "la page s'est montrée avec son globe").toBeGreaterThanOrEqual(0);
    const depart = pas[premier]!.plaques;
    expect(depart, "des plaques sont posées dès la première image").not.toBe("");
    const autres = [...new Set(pas.slice(premier).map((p) => p.plaques))].filter((p) => p !== depart);
    expect(autres, "plaques écrites autrement après la première image").toEqual([]);
  });
}
