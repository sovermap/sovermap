// A page arrives whole: the compositor's frames are recorded from the click (or the load) for two
// seconds; every frame that shows the new page is the same as the last one, the globe apart (its own test). Chromium
// only: the frames come from its protocol.
import { writeFileSync } from "node:fs";
import { expect, type Page, test, type TestInfo } from "@playwright/test";

/** From a page, a link clicked, the page it leads to. */
const TRAJETS = [
  ["/", "/pays/etats-unis"],
  ["/", "/societes"],
  ["/societes", "/societes/hebergeur-fr"],
  ["/ministeres", "/ministeres/ministere-de-l-exemple"],
  ["/territoires", "/regions/53-bretagne"],
  ["/en", "/en/pays/etats-unis"],
  ["/en/societes", "/en/societes/hebergeur-fr"],
  // Back to the home page, whose globe places its plates in the browser.
  ["/societes", "/"],
] as const;
// The pages of the territories' map arrive with what is chosen on them: the outline, the medallions' mark.
const CHARGEMENTS = [
  "/",
  "/pays/etats-unis",
  "/societes",
  "/radiographie/service.example",
  "/en",
  "/regions/53-bretagne",
  "/regions/01-guadeloupe",
  "/departements/35-ille-et-vilaine",
] as const;

/** The compositor's frames while `agir` runs and two seconds after it. */
async function filmer(page: Page, agir: () => Promise<unknown>): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  // Each frame with the time it was drawn: on a busy machine they do not always come in that order.
  const vues: { data: string; t: number }[] = [];
  cdp.on("Page.screencastFrame", (f) => {
    vues.push({ data: f.data, t: f.metadata.timestamp ?? 0 });
    void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  // The image of the page as it stands is in hand before anything is done.
  await expect.poll(() => vues.length).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  const depart = Math.max(...vues.map((v) => v.t));
  const debut = Date.now() / 1000;
  await agir();
  await page.waitForTimeout(2000);
  // A busy machine delivers its frames late: wait until none has come for half a second, or until they reach a
  // second past the two seconds (a page whose globe moves never stops sending them).
  for (let i = 0; i < 12; i++) {
    const n = vues.length;
    await page.waitForTimeout(500);
    if (vues.length === n || vues.some((v) => v.t > debut + 3)) break;
  }
  await cdp.send("Page.stopScreencast");
  await cdp.detach();
  // The last image before the action, then every image drawn after it.
  vues.sort((a, b) => a.t - b.t);
  return vues
    .slice(
      Math.max(
        0,
        vues.findLastIndex((v) => v.t <= depart),
      ),
    )
    .map((v) => v.data);
}

/** The planet and the keys on it, in CSS pixels: what the comparison leaves out (the live globe has its own test). */
const zoneDuGlobe = (page: Page) =>
  page.evaluate(() => {
    const r = document.querySelector(".affiche")?.getBoundingClientRect();
    return r ? { x: r.left - 4, y: r.top - 4, l: r.width + 8, h: r.height + 8 } : null;
  });

/** The share of pixels that differ by more than 8/255, each frame against the first and against the last, globes apart. */
async function ecarts(page: Page, images: string[], avant: Awaited<ReturnType<typeof zoneDuGlobe>> = null) {
  const masques = [avant, await zoneDuGlobe(page)].filter((m) => m !== null);
  return page.evaluate(
    async ({ images, masques }) => {
      const lire = async (d: string) => {
        const octets = Uint8Array.from(atob(d), (c) => c.charCodeAt(0));
        const bm = await createImageBitmap(new Blob([octets], { type: "image/png" }));
        const c = Object.assign(document.createElement("canvas"), { width: bm.width, height: bm.height });
        const g = c.getContext("2d")!;
        g.drawImage(bm, 0, 0);
        const k = bm.width / innerWidth;
        // Only the background, nothing of the page yet (it waits for its fonts, components/design/PageEntiere.tsx). The
        // right edge is left out: a scrollbar may be drawn there.
        const brut = g.getImageData(0, 0, bm.width - Math.round(20 * k), bm.height).data;
        let vide = true;
        for (let i = 4; vide && i < brut.length; i += 4)
          vide = [0, 1, 2].every((j) => Math.abs(brut[i + j]! - brut[j]!) <= 8);
        for (const m of masques) g.fillRect(m.x * k, m.y * k, m.l * k, m.h * k);
        return { image: g.getImageData(0, 0, bm.width, bm.height), vide };
      };
      const lues = await Promise.all(images.map(lire));
      const pixels = lues.map((l) => l.image);
      const part = (a: ImageData, b: ImageData) => {
        if (a.width !== b.width || a.height !== b.height)
          return { part: 1, zone: `${a.width}×${a.height} puis ${b.width}×${b.height}` };
        let n = 0;
        const boite = [a.width, a.height, 0, 0];
        for (let i = 0; i < a.data.length; i += 4)
          if (
            Math.abs(a.data[i]! - b.data[i]!) > 8 ||
            Math.abs(a.data[i + 1]! - b.data[i + 1]!) > 8 ||
            Math.abs(a.data[i + 2]! - b.data[i + 2]!) > 8
          ) {
            n++;
            const x = (i / 4) % a.width;
            const y = Math.floor(i / 4 / a.width);
            boite[0] = Math.min(boite[0]!, x);
            boite[1] = Math.min(boite[1]!, y);
            boite[2] = Math.max(boite[2]!, x);
            boite[3] = Math.max(boite[3]!, y);
          }
        // In CSS pixels, with what stands in its middle: what to look at when a page arrives in pieces.
        const k = a.width / innerWidth;
        const [x0, y0, x1, y1] = boite.map((v) => Math.round(v / k));
        const au = n === 0 ? null : document.elementFromPoint((x0! + x1!) / 2, (y0! + y1!) / 2);
        const zone = n === 0 ? "" : `${x0},${y0}→${x1},${y1} ${au?.tagName}.${au?.getAttribute("class") ?? ""}`;
        return { part: n / (a.width * a.height), zone };
      };
      const premier = pixels[0]!;
      const dernier = pixels[pixels.length - 1]!;
      return pixels.map((p, i) => ({
        vide: lues[i]!.vide,
        depart: part(p, premier).part,
        fin: part(p, dernier).part,
        zone: part(p, dernier).zone,
      }));
    },
    { images, masques },
  );
}

type Film = { images: string[]; mesures: Awaited<ReturnType<typeof ecarts>> };

/** The first frame that shows the new page: no longer the start, nor its bare background. */
const premiereNeuve = ({ mesures }: Film) => mesures.findIndex((m) => m.depart > 0.02 && !m.vide);

/**
 * A film that shows the new page. While two frames are still on their way, Chromium drops the next one, and a page that does
 * not move is drawn once: on a busy machine its only frame may be missing. Such a film says nothing, and the scene is played
 * again, three times at most. A film that shows the new page is judged, whatever it shows, and a page that stayed empty
 * is a fault at once.
 */
async function film(page: Page, prise: () => Promise<Film>): Promise<Film> {
  let f = await prise();
  for (let i = 1; i < 3 && premiereNeuve(f) < 0; i += 1) {
    const [aLaFin] = await ecarts(page, [(await page.screenshot()).toString("base64")]);
    expect(aLaFin?.vide, "la page est restée vide").toBe(false);
    test.setTimeout(90_000);
    f = await prise();
  }
  return f;
}

/** Every frame that shows the new page is already the last one. */
function toutEntiere(f: Film, quoi: string, info: TestInfo) {
  const { images, mesures } = f;
  const nouvelles = premiereNeuve(f);
  expect(nouvelles, `${quoi} : la nouvelle page est filmée`).toBeGreaterThan(0);
  const morceaux = mesures.slice(nouvelles).map((m) => Math.round(m.fin * 10_000) / 100);
  const zone = mesures[nouvelles]?.zone ?? "";
  // To look at, when it fails: the first frame of the new page and the last one.
  if (Math.max(...morceaux) > 0.1) {
    writeFileSync(info.outputPath("premiere.png"), Buffer.from(images[nouvelles]!, "base64"));
    writeFileSync(info.outputPath("derniere.png"), Buffer.from(images[images.length - 1]!, "base64"));
  }
  expect(
    Math.max(...morceaux),
    `${quoi} : part de l'écran (%) qui change encore, image par image : ${morceaux.join(" ")} ; zone ${zone}`,
  ).toBeLessThanOrEqual(0.1);
}

/** The film of a click on the link of a page that leads to another. */
const filmDUnClic = (page: Page, depuis: string, vers: string) =>
  film(page, async () => {
    await page.goto(depuis);
    await page.evaluate(() => document.fonts.ready);
    // The map of the territories offers the page of a région once the région is chosen (its row in the list).
    if (depuis === "/territoires") {
      await expect(page.locator(".carte-descente")).toHaveAttribute("data-pret", "oui");
      await page
        .locator(".carte-panneau")
        .getByRole("button", { name: /^Bretagne/ })
        .click();
    }
    const liens = page.locator(`a[href="${vers}"]`);
    // A link in the menu: the lists around it that this screen shows are opened, the outer one first.
    if ((await liens.filter({ visible: true }).count()) === 0)
      for (const liste of await page.locator("details", { has: liens }).all()) {
        const titre = liste.locator("> summary");
        if ((await titre.isVisible()) && (await liste.getAttribute("open")) === null) await titre.click();
      }
    const lien = liens.filter({ visible: true }).first();
    await lien.scrollIntoViewIfNeeded();
    await lien.hover();
    await page.waitForTimeout(300);
    const avant = await zoneDuGlobe(page);
    const images = await filmer(page, async () => {
      await lien.click();
      await page.waitForURL(`**${vers}`);
    });
    return { images, mesures: await ecarts(page, images, avant) };
  });

/** The new page comes whole, straight after the one before: no empty frame between the two. */
function sansTrou(f: Film, quoi: string, info: TestInfo) {
  toutEntiere(f, quoi, info);
  expect(
    f.mesures.findIndex((m) => m.vide),
    "une image vide entre les deux pages",
  ).toBe(-1);
}

for (const [depuis, vers] of TRAJETS) {
  test(`arrivée : de ${depuis} à ${vers}, la page arrive d'un seul coup`, async ({ page, browserName }, info) => {
    test.skip(browserName !== "chromium", "le film image par image vient du protocole de Chromium");
    sansTrou(await filmDUnClic(page, depuis, vers), `${depuis} → ${vers} (${info.project.name})`, info);
    expect(await page.evaluate(() => document.getAnimations().length), "animations").toBe(0);
  });
}

test("arrivée : le retour à l'accueil arrive d'un seul coup", async ({ page, browserName }, info) => {
  test.skip(browserName !== "chromium", "le film image par image vient du protocole de Chromium");
  const f = await film(page, async () => {
    await page.goto("/");
    await page.locator(".atlas-haut .affiche").waitFor();
    await page.locator('a[href="/pays/etats-unis"]').last().click();
    await page.waitForURL("**/pays/etats-unis");
    // The pointer is out of the lists: a row that it lights when the page comes back under it is its doing, not the page's.
    await page.mouse.move(0, 0);
    await page.waitForTimeout(500);
    const images = await filmer(page, async () => {
      await page.goBack();
      await page.waitForURL((u) => u.pathname === "/");
    });
    return { images, mesures: await ecarts(page, images) };
  });
  toutEntiere(f, `retour à / (${info.project.name})`, info);
});

const filmDUnChargement = (page: Page, chemin: string) =>
  film(page, async () => {
    await page.goto("about:blank");
    const images = await filmer(page, () => page.goto(chemin));
    return { images, mesures: await ecarts(page, images) };
  });

for (const chemin of CHARGEMENTS) {
  test(`arrivée : ${chemin} chargée directement s'affiche d'un seul coup`, async ({ page, browserName }, info) => {
    test.skip(browserName !== "chromium", "le film image par image vient du protocole de Chromium");
    toutEntiere(await filmDUnChargement(page, chemin), `${chemin} (${info.project.name})`, info);
  });
}

// A name holds « Š », of the second half of the fonts: a file more, that a browser asks for by itself only once the page is
// laid out, and until then it draws no word of that font (components/pli/polices.tsx). However late the file comes, the
// page comes whole: at its first load, and after a click, where the page before stays on the screen.
const NOMS_RARES: readonly (readonly [depuis: string | null, vers: string])[] = [
  [null, "/societes"],
  [null, "/en/societes"],
  [null, "/societes/imperva-inc"],
  ["/", "/societes"],
  ["/societes", "/societes/imperva-inc"],
];
for (const [depuis, vers] of NOMS_RARES) {
  test(`arrivée : ${depuis === null ? vers : `de ${depuis} à ${vers}`}, avec la police d'un nom en retard`, async ({
    page,
    browserName,
  }, info) => {
    test.skip(browserName !== "chromium", "le film image par image vient du protocole de Chromium");
    let demandes = 0;
    await page.route(/latin_ext/, async (route) => {
      demandes += 1;
      await new Promise((r) => setTimeout(r, 400));
      await route.continue();
    });
    const quoi = `${depuis ?? "chargement"} → ${vers} (${info.project.name})`;
    if (depuis === null) toutEntiere(await filmDUnChargement(page, vers), quoi, info);
    else sansTrou(await filmDUnClic(page, depuis, vers), quoi, info);
    expect(demandes, "la police du nom est demandée").toBeGreaterThan(0);
  });
}
