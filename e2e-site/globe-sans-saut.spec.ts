// Once the home page shows, nothing in it moves, jumps or redraws itself. The browser's frames are
// recorded (Chromium's protocol, so Chromium only) from the page's first image to at least five seconds in, the 3D being
// ready, and nobody having touched the globe: the still image stays, no frame differs from the one before. A second test follows
// the names: at their places from the first image, which nothing writes again.
import { expect, test } from "@playwright/test";
import { ECRAN_A_150, telephone, TELEPHONE_DE_432 } from "./appareil";
import { lirePng, pixelsDifferents, type Image } from "./png";
import { retenirLaCarte } from "./scene";

/** The most pixels (over 6 levels of 255) that two frames in a row may differ by: far fewer than one name that moves. */
const MARCHE_MAX = 300;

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
        // The map of the globe is held back until the film runs: it starts before the 3D is ready.
        const lacher = await retenirLaCarte(page);
        await page.goto(adresse);
        const scene = page.locator(".scene");
        await page.evaluate(() => document.fonts.ready);
        const cdp = await page.context().newCDPSession(page);
        const vues: { data: string; t: number }[] = [];
        let jugees = 0;
        cdp.on("Page.screencastFrame", (f) => {
          vues.push({ data: f.data, t: f.metadata.timestamp ?? 0 });
          void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
        });
        await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
        // However the test ends (a skip included), the recording is stopped.
        try {
          await expect.poll(() => vues.length, { message: "le film commence sur l'image fixe" }).toBeGreaterThan(0);
          await expect(scene).toHaveAttribute("data-etat", "attente");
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
        // The live globe is ready, and waits for a hand to be seen.
        await expect(scene).not.toHaveAttribute("data-dessin", "oui");

        vues.length = jugees;
        vues.sort((a, b) => a.t - b.t);
        expect(vues.length).toBeGreaterThan(0);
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
  test(`globe (${langue}) : les noms sont à leur place dès la première image, et rien ne les y écrit une seconde fois`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      type Pas = { visible: boolean; noms: string };
      const pas: Pas[] = [];
      (window as unknown as { __pas: Pas[] }).__pas = pas;
      const regarder = () => {
        const scene = document.querySelector<HTMLElement>(".scene");
        const noms = [...document.querySelectorAll<HTMLElement>(".scene [data-pays]:not([data-sur=rien])")]
          .flatMap((li) => [li, ...li.querySelectorAll<HTMLElement>(".etiquette-pays, .filet, .filet-pied")])
          .map((e) => {
            const r = e.getBoundingClientRect();
            return e.dataset["pays"] ?? [r.x, r.y + scrollY, r.width, r.height].map((n) => n.toFixed(2)).join(" ");
          })
          .join(" ; ");
        // What the reader sees: the page unveiled (its fonts are there) with the globe in it.
        const visible = scene !== null && getComputedStyle(document.body).opacity === "1";
        pas.push({ visible, noms });
        requestAnimationFrame(regarder);
      };
      requestAnimationFrame(regarder);
    });
    await page.goto(adresse);
    await expect(page.locator(".scene")).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
    await page.waitForTimeout(2500);
    const pas = await page.evaluate(() => (window as unknown as { __pas: { visible: boolean; noms: string }[] }).__pas);
    const premier = pas.findIndex((p) => p.visible);
    expect(premier, "la page s'est montrée avec son globe").toBeGreaterThanOrEqual(0);
    const depart = pas[premier]!.noms;
    expect(depart, "les noms sont là dès la première image").toMatch(/FR/);
    const autres = [...new Set(pas.slice(premier).map((p) => p.noms))].filter((p) => p !== depart);
    expect(autres, `noms placés autrement après la première image, ${depart}`).toEqual([]);
  });
}
