// Once the home page shows, nothing in it moves, jumps or redraws itself. The browser's frames are
// recorded (Chromium's protocol, so Chromium only) from the page's first image to at least five seconds in, the 3D having
// taken over, and nobody having touched the globe. Between two frames the picture may change by the takeover of the 3D
// (the rim of the sphere), never by a step of the lines. That step, twenty thousand pixels on a computer, was the live
// lines taking over from the still image's by themselves, two seconds in, once the globe had swung by a hair; the swing
// is gone. A second test follows the plates: placed once, with the page's own fonts, before the first image.
import { expect, test } from "@playwright/test";
import { ECRAN_A_150, telephone, TELEPHONE_DE_432 } from "./appareil";
import { lirePng, pixelsDifferents, type Image } from "./png";

/**
 * The most pixels (over 6 levels of 255) that two frames in a row may differ by. The takeover of the 3D redraws the
 * rim of the sphere (about 600 pixels on a 1366-pixel screen, none of them a line): the step of the lines it replaces was
 * twenty times that.
 */
const MARCHE_MAX = 1500;

const TAILLES = [
  { nom: "1366 × 768", tel: false, ecran: { viewport: { width: 1366, height: 768 } } },
  { nom: "1707 × 800 à 150 %", tel: false, ecran: ECRAN_A_150 },
  { nom: "1920 × 1080", tel: false, ecran: { viewport: { width: 1920, height: 1080 } } },
  { nom: "téléphone", tel: true, ecran: {} },
  { nom: "téléphone de 432 px", tel: true, ecran: TELEPHONE_DE_432 },
];
const PAGES = [
  { langue: "fr", adresse: "/" },
  { langue: "en", adresse: "/en" },
];

for (const taille of TAILLES) {
  test.describe(taille.nom, () => {
    test.use(taille.ecran);
    for (const { langue, adresse } of PAGES) {
      test(`globe (${langue}, ${taille.nom}) : aucune image ne change d'un cran à l'autre, cinq secondes au moins sans aucun geste`, async ({
        page,
        browserName,
      }, info) => {
        test.skip(browserName !== "chromium", "les images viennent du protocole de Chromium");
        test.skip(taille.tel !== telephone(info), "une taille par appareil");
        test.slow();
        // The map of the globe is held back until the film runs: it starts on the still image, before the 3D takes its place.
        let lacher = () => {};
        const retenue = new Promise<void>((fin) => (lacher = fin));
        await page.route("**/globe/carte.json", async (route) => {
          await retenue;
          await route.continue();
        });
        await page.goto(adresse);
        const scene = page.locator(".scene");
        await expect(scene).toHaveAttribute("data-pose", "oui");
        const cdp = await page.context().newCDPSession(page);
        const vues: { data: string; t: number }[] = [];
        let jugees = 0;
        let avantLa3D = 0;
        cdp.on("Page.screencastFrame", (f) => {
          vues.push({ data: f.data, t: f.metadata.timestamp ?? 0 });
          void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
        });
        await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
        // However the test ends (a skip included), the recording is stopped.
        try {
          await expect.poll(() => vues.length, { message: "le film commence sur l'image fixe" }).toBeGreaterThan(0);
          await expect(scene).toHaveAttribute("data-etat", "attente");
          avantLa3D = vues.length;
          lacher();
          await expect(scene).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
          test.skip(
            (await scene.getAttribute("data-etat")) === "repli",
            "WebGL absent dans cet environnement : pas de 3D à regarder (échec de l'environnement, pas du site)",
          );
          await page.waitForTimeout(3500);
          // The globe draws nothing at rest, so nothing is filmed once the 3D has taken over. The film was running to the end
          // all the same: a mark put in the page now has a frame of its own.
          jugees = vues.length;
          await page.evaluate(() => {
            const marque = document.createElement("div");
            marque.style.cssText = "position:fixed;left:0;top:0;width:40px;height:40px;background:#000;z-index:9999";
            document.body.append(marque);
          });
          await expect.poll(() => vues.length, { message: "le film tournait jusqu'à la fin" }).toBeGreaterThan(jugees);
        } finally {
          await cdp.send("Page.stopScreencast").catch(() => {});
          await cdp.detach().catch(() => {});
        }
        // The 3D did take over (the picture is not the still image's any more), and nothing moved it.
        await expect(scene).toHaveAttribute("data-dessin", "oui");
        await expect(scene).not.toHaveAttribute("data-mouvement", "oui");

        vues.length = jugees;
        vues.sort((a, b) => a.t - b.t);
        expect(vues.length, "la reprise par la 3D est filmée").toBeGreaterThan(avantLa3D);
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
  });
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
