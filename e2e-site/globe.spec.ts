import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test, type TestInfo } from "@playwright/test";
import { readFileSync } from "node:fs";
import { projeter, tangente } from "../components/globe/vue";
import { surSphere } from "../components/globe/geo";
import { en } from "../lib/i18n/en";
import { fr } from "../lib/i18n/fr";
import { attendrePlaques } from "./plaques";
import { telephone } from "./appareil";
import { lirePng, pixelsDifferents } from "./png";

// The globe of the Atlas (proposal A), door and indexing open, on the made-up published state of
// scripts/donnees-essai.ts, in both languages, on a computer and a Pixel 7: the static first image and the plates are on
// the page before any script; a plate is a real link; a click on a country opens its page (a double click zooms, it never
// opens a page); the keyboard does what the pointer does; the view is kept from one language to the other without
// writing anything in the browser; without WebGL the static scene stays, its plates placed; axe finds nothing on it.
const LANGUES = [
  { code: "fr", accueil: "/", mots: fr.globe },
  { code: "en", accueil: "/en", mots: en.globe },
] as const;

type Mesure = { etat?: () => { lat: number; lon: number; zoom: number; distance: number; aspect: number } };

/**
 * How far France is from the centre of the disc, in radii of the globe: where the camera's state
 * (`__sovermap3d`, exposed for the tests) puts France on the screen, over the apparent radius of the sphere.
 */
async function ecartDeLaFrance(page: Page): Promise<number> {
  const origine = JSON.parse((await page.locator(".scene").getAttribute("data-fils")) ?? "{}").origine as {
    lat: number;
    lon: number;
  };
  const vue = await page.evaluate(() => (window as unknown as { __sovermap3d: Mesure }).__sovermap3d.etat?.());
  if (!vue) throw new Error("pas de caméra");
  const q = projeter(surSphere(origine.lat, origine.lon, 1), { lat: vue.lat, lon: vue.lon }, vue.distance, vue.aspect);
  // The limb of a sphere seen from `distance` radii: a circle of radius 1 / √(d² − 1) in the plane at unit distance.
  const rayonY = 1 / (2 * tangente(vue.aspect) * Math.sqrt(vue.distance ** 2 - 1));
  return Math.hypot((q.x - 0.5) * vue.aspect, q.y - 0.5) / rayonY;
}

/** The scene is settled: its state is no longer « attente » (the live scene is ready, or the static one stays). */
async function attendreScene(page: Page, attendu: "pret" | "repli") {
  await expect(page.locator(".scene")).toHaveAttribute("data-etat", attendu, { timeout: 20_000 });
}

/**
 * A point at or near (x, y) where the canvas takes the pointer. A plate set against its point has a sensitive area 44 px tall
 * (22 + 11 above and below), which covers a point 9 px above or below it by a couple of pixels, depending on the width of the
 * letters of the browser: a person aims at the country, not at its label point, and so does the test.
 */
async function surLaToile(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  const essais = [
    [0, 0],
    ...[4, 6, 8].flatMap((r) => [
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
      [r, r],
      [-r, r],
      [r, -r],
      [-r, -r],
    ]),
  ] as [number, number][];
  for (const [dx, dy] of essais) {
    const sur = await page.evaluate(
      ([px, py]) => document.elementFromPoint(px as number, py as number)?.tagName === "CANVAS",
      [x + dx, y + dy],
    );
    if (sur) return { x: x + dx, y: y + dy };
  }
  throw new Error(`aucun point de la toile près de ${x}, ${y}`);
}

/** The view of the live scene, as « lat|lon|zoom ». */
const lireVue = (page: Page) =>
  page.evaluate(() => {
    const e = (window as unknown as { __sovermap3d?: Mesure }).__sovermap3d?.etat?.();
    return e ? { lat: e.lat, lon: e.lon, zoom: e.zoom } : null;
  });

/** « Recentrer » brings the globe back to its resting view; then the plates stand still. */
async function immobiliser(page: Page, recentrer: string) {
  await page.getByRole("button", { name: recentrer }).click();
  // The flight lasts 1.2 s. From the resting view it changes nothing the view could show (the globe does not swing any
  // more), and a zoom asked during it would be taken back at the landing: it is waited out.
  await page.waitForTimeout(1500);
  await attendreImmobile(page);
  // Firefox scrolls a clicked button to the middle of the window (380 px here), which leaves the top of the globe
  // above it, out of reach of the pointer: the page goes back to its top, where the whole scene stands.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
}

/** The view stands still, a flight over: tried again every 400 ms (a browser without a graphics card draws slowly). */
async function attendreImmobile(page: Page, essais = 30) {
  let avant = "";
  for (let i = 0; i < essais; i += 1) {
    const v = JSON.stringify(await lireVue(page));
    if (v === avant) return;
    avant = v;
    await page.waitForTimeout(400);
  }
  throw new Error("le globe ne s'immobilise pas");
}

/** What the page writes in the browser: nothing (the Confidentiality page's promise). */
async function rienEcrit(page: Page, ou: string) {
  expect(await page.context().cookies(), `cookies : ${ou}`).toEqual([]);
  const stockage = await page.evaluate(async () => ({
    local: window.localStorage.length,
    session: window.sessionStorage.length,
    bases: (await window.indexedDB.databases()).map((b) => b.name ?? "?"),
  }));
  expect(stockage, `stockage : ${ou}`).toEqual({ local: 0, session: 0, bases: [] });
}

/** The link to the other language, in the bar on a computer, in the compact menu on a phone. */
async function lienAutreLangue(page: Page, info: TestInfo) {
  if (telephone(info)) await page.locator(".navigation-compacte > summary").click();
  return page.locator(".langues a[hreflang]").filter({ visible: true });
}

/** The country of the first row of the table: its address, and the plate that carries it. */
async function premierPays(page: Page) {
  const lien = page.locator(".releve-table tbody tr").first().locator("a");
  const href = (await lien.getAttribute("href")) ?? "";
  expect(href).toMatch(/\/pays\/[a-z-]+$/);
  return { href, plaque: page.locator(`a.etiquette-pays[href="${href}"]`) };
}

/** A browser without WebGL 2: the static scene must stay. */
async function sansWebgl(page: Page) {
  await page.addInitScript(() => {
    const natif = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...reste: unknown[]) {
      return type === "webgl2" ? null : (natif as (...a: unknown[]) => unknown).call(this, type, ...reste);
    } as unknown as typeof natif;
  });
}

for (const { code, accueil, mots } of LANGUES) {
  test(`globe (${code}) : l'image fixe, les plaques-liens et « Comment lire » sont dans la page, sans script`, async ({
    request,
  }) => {
    const html = await (await request.get(accueil)).text();
    // The poster is drawn by the server: the sphere, the land and the threads, hidden from the readers (the table is the
    // text equivalent); never an empty circle, never a loading message.
    expect(html).toContain('class="scene-poster"');
    expect(html).toMatch(/<svg class="scene-poster"[^>]*aria-hidden="true"/);
    expect(html).toContain(`<summary>${mots.lireTitre}</summary>`);
    expect(html).toContain(mots.lire);
    // Each country is a plate, and a plate is a link to the country's page, in the page's language.
    const plaques = [...html.matchAll(/<a[^>]*class="etiquette-pays"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
    expect(plaques.length).toBeGreaterThanOrEqual(2);
    for (const href of plaques) expect(href).toMatch(code === "en" ? /^\/en\/pays\/[a-z-]+$/ : /^\/pays\/[a-z-]+$/);
    expect(html).not.toMatch(/Chargement de la carte/i);
  });

  test(`globe (${code}) : un clic sur la plaque d'un pays ouvre sa page, le retour ramène l'accueil`, async ({
    page,
  }) => {
    await page.goto(accueil);
    await attendreScene(page, "pret");
    await immobiliser(page, mots.recentrer);
    const { href, plaque } = await premierPays(page);
    await expect(plaque).toHaveAttribute("data-visible", "oui");
    await plaque.click();
    await page.waitForURL(`**${href}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.goBack();
    await page.waitForURL(`**${accueil === "/" ? "/" : accueil}`);
    await attendreScene(page, "pret");
    await expect(page.locator(`a.etiquette-pays[href="${href}"]`)).toHaveCount(1);
  });

  test(`globe (${code}) : les plaques se lisent au clavier, une plaque cachée ramène sa vue, Entrée ouvre la page`, async ({
    page,
    browserName,
  }) => {
    // Safari (and the WebKit of Playwright) leaves links out of the Tab order unless the reader turns it on (Option + Tab otherwise):
    // the walk through links by Tab is proven on the two other engines; the plates and the skip link stay real links.
    test.skip(browserName === "webkit", "Safari ne met pas les liens dans l'ordre de Tab");
    await page.goto(accueil);
    await attendreScene(page, "pret");
    const zone = page.locator(".scene");
    // The zone itself answers the arrows, plus and minus, Home.
    await zone.focus();
    const depart = await lireVue(page);
    await page.keyboard.press("+");
    await page.keyboard.press("+");
    await expect.poll(async () => (await lireVue(page))?.zoom ?? 0).toBeGreaterThan((depart?.zoom ?? 1) * 1.5);
    const zoome = await lireVue(page);
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => (await lireVue(page))?.lon ?? 0).not.toBe(zoome?.lon);
    await page.keyboard.press("Home");
    await expect.poll(async () => (await lireVue(page))?.zoom ?? 9).toBeLessThan(1.05);
    // A plate gets the focus by Tab, shows its focus, and Enter opens the page of its country.
    await zone.focus();
    await page.keyboard.press("Tab");
    const focus = page.locator("a.etiquette-pays:focus");
    await expect(focus).toHaveCount(1);
    await expect(focus).toHaveCSS("outline-style", "solid");
    const href = (await focus.getAttribute("href")) ?? "";
    await page.keyboard.press("Enter");
    await page.waitForURL(`**${href}`);
    // A plate that is hidden (zoomed in, its country left the round window) takes the view back to it when it gets the focus.
    await page.goBack();
    await attendreScene(page, "pret");
    await page.locator(".scene").focus();
    for (let i = 0; i < 6; i += 1) await page.keyboard.press("+");
    await expect.poll(async () => (await lireVue(page))?.zoom ?? 0).toBeGreaterThan(2);
    const dernier = page.locator("a.etiquette-pays").last();
    await dernier.focus();
    await expect(dernier).toHaveAttribute("data-visible", "oui", { timeout: 5000 });
  });

  test(`globe (${code}) : sans WebGL, la scène fixe reste, ses plaques sont placées et mènent à la page du pays`, async ({
    page,
  }) => {
    await sansWebgl(page);
    await page.goto(accueil);
    await attendreScene(page, "repli");
    await expect(page.locator(".scene-toile")).toHaveCount(0);
    await expect(page.locator(".scene-poster")).toBeVisible();
    await expect(page.locator(".scene-outils")).toHaveCount(0);
    await expect(page.locator(".scene-aide")).toHaveText(mots.repli);
    const { href, plaque } = await premierPays(page);
    await expect(plaque).toHaveAttribute("data-visible", "oui");
    // Every visible plate inside the scene, none over another.
    const boites = await page
      .locator(".scene a.etiquette-pays[data-visible='oui']")
      .evaluateAll((els) =>
        els.map((e) => e.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height })),
      );
    const scene = await page.locator(".scene").boundingBox();
    expect(boites.length).toBeGreaterThanOrEqual(2);
    for (const [i, a] of boites.entries()) {
      expect(a.x).toBeGreaterThanOrEqual((scene?.x ?? 0) - 1);
      expect(a.x + a.w).toBeLessThanOrEqual((scene?.x ?? 0) + (scene?.width ?? 0) + 1);
      for (const b of boites.slice(i + 1)) {
        const separees = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(separees).toBe(true);
      }
    }
    await plaque.click();
    await page.waitForURL(`**${href}`);
    const resultats = await new AxeBuilder({ page }).analyze();
    expect(resultats.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  });

  test(`globe (${code}) : axe ne trouve rien sur la scène, la 3D prête comme la scène fixe`, async ({ page }) => {
    await page.goto(accueil);
    await attendreScene(page, "pret");
    await attendrePlaques(page);
    await expect(page.locator("a.etiquette-pays[data-visible='oui']").first()).toBeVisible();
    await page.locator(".scene").focus();
    // Every rule of WCAG 2.2 AA, the size of the targets (2.5.8) and the contrasts (1.4.3, 1.4.11) among them.
    const regles = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
    const sur3D = await new AxeBuilder({ page }).include(".atlas-globe-bloc").withTags(regles).analyze();
    expect(sur3D.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    // The scene is named, described, and says how to use it with the keyboard.
    const zone = page.locator(".scene");
    await expect(zone).toHaveAttribute("role", "group");
    await expect(zone).toHaveAttribute("aria-label", mots.titre);
    await expect(zone).toHaveAttribute("aria-describedby", "scene-aide-clavier");
    await expect(page.locator("#scene-aide-clavier")).toHaveText(mots.aideClavier);
  });
}

test("globe : la molette zoome, et quand tout le globe est en vue elle laisse la page défiler", async ({
  page,
}, info) => {
  test.skip(telephone(info), "la molette est un geste de l'ordinateur");
  await page.goto("/");
  await attendreScene(page, "pret");
  await immobiliser(page, fr.globe.recentrer);
  const boite = await page.locator(".scene").boundingBox();
  if (!boite) throw new Error("pas de scène");
  await page.mouse.move(boite.x + boite.width / 2, boite.y + boite.height / 2);
  await page.mouse.wheel(0, -400);
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 1).toBeGreaterThan(1.3);
  // Back to the whole globe: the wheel that goes down is the page's.
  await page.getByRole("button", { name: fr.globe.recentrer }).click();
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 9).toBeLessThan(1.0005);
  await page.evaluate(() => window.scrollTo(0, 0));
  const enHaut = await page.locator(".scene").boundingBox();
  if (!enHaut) throw new Error("pas de scène");
  await page.mouse.move(enHaut.x + enHaut.width / 2, enHaut.y + enHaut.height / 2);
  await page.mouse.wheel(0, 300);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test("globe : la France est au centre du disque à l'arrivée, puis après une rotation, un zoom et « Recentrer » (D.1)", async ({
  page,
}) => {
  // On a runner without a graphics card every look at the page waits for a frame drawn in software: three times the time.
  test.slow();
  await page.goto("/");
  await expect(page.locator(".scene")).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
  // No WebGL (a machine without a screen): there is no camera to read, and that says nothing of the site. The static image
  // is checked by the unit test of the poster, which holds the same view.
  test.skip(
    (await page.locator(".scene").getAttribute("data-etat")) === "repli",
    "WebGL absent dans cet environnement : pas de caméra à lire (échec de l'environnement, pas du site)",
  );
  // After the load, at rest: France at the centre of the disc.
  expect(await ecartDeLaFrance(page)).toBeLessThan(0.03);
  await page.waitForTimeout(2500);
  expect(await ecartDeLaFrance(page)).toBeLessThan(0.03);
  // A turn of the globe and a zoom, with the keys (the same on a computer and on a phone): France leaves the centre (the
  // test would prove nothing otherwise).
  await page.locator(".scene").focus();
  for (let i = 0; i < 6; i += 1) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("+");
  await page.keyboard.press("+");
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 1).toBeGreaterThan(1.3);
  await page.waitForTimeout(1200);
  expect(await ecartDeLaFrance(page)).toBeGreaterThan(0.1);
  // « Recentrer »: back to the whole globe, France at the centre again.
  await page.getByRole("button", { name: fr.globe.recentrer }).click();
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 9).toBeLessThan(1.0005);
  await expect.poll(() => ecartDeLaFrance(page), { timeout: 10_000 }).toBeLessThan(0.03);
  // « Recentrer » while the globe still turns by its own momentum (a key just pressed): it ends on France all the same,
  // and stays there once the move is over.
  await page.locator(".scene").focus();
  for (let i = 0; i < 4; i += 1) await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(250);
  await page.getByRole("button", { name: fr.globe.recentrer }).click();
  await page.waitForTimeout(2500);
  expect(await ecartDeLaFrance(page)).toBeLessThan(0.03);
});

test("globe : à son zoom maximal, un double clic recentre le globe (il ne zoome pas dans le vide)", async ({
  page,
}, info) => {
  test.skip(telephone(info), "le double clic est un geste de l'ordinateur");
  await page.goto("/");
  await expect(page.locator(".scene")).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
  test.skip(
    (await page.locator(".scene").getAttribute("data-etat")) === "repli",
    "WebGL absent dans cet environnement : pas de caméra (échec de l'environnement, pas du site)",
  );
  await immobiliser(page, fr.globe.recentrer);
  for (let i = 0; i < 8; i += 1) await page.getByRole("button", { name: fr.globe.zoomPlus }).click();
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 1, { timeout: 10_000 }).toBeGreaterThan(2);
  await page.waitForTimeout(1500);
  const boite = await page.locator(".scene-toile").first().boundingBox();
  if (!boite) throw new Error("pas de scène");
  const centre = await surLaToile(page, boite.x + boite.width / 2, boite.y + boite.height / 2);
  if (info.project.name.startsWith("firefox")) {
    await page.mouse.click(centre.x, centre.y);
    await page.mouse.click(centre.x, centre.y);
    await page
      .locator(".scene-toile")
      .first()
      .dispatchEvent("dblclick", { clientX: centre.x, clientY: centre.y, bubbles: true });
  } else {
    await page.mouse.dblclick(centre.x, centre.y);
  }
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 9, { timeout: 10_000 }).toBeLessThan(1.0005);
});

test("globe : en tournant, jamais deux plaques l'une sur l'autre, jamais une plaque à moitié effacée (D.3)", async ({
  page,
}) => {
  // The same as above: each look waits for a frame drawn in software on a runner without a graphics card.
  test.slow();
  await page.goto("/");
  await expect(page.locator(".scene")).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
  test.skip(
    (await page.locator(".scene").getAttribute("data-etat")) === "repli",
    "WebGL absent dans cet environnement : la scène ne tourne pas (échec de l'environnement, pas du site)",
  );
  const lire = () =>
    page.evaluate(() => {
      const plaques = [...document.querySelectorAll<HTMLElement>(".scene .etiquette-pays")].map((p) => ({
        code: p.dataset["code"] ?? "",
        opacite: Number(getComputedStyle(p).opacity),
        r: p.getBoundingClientRect(),
      }));
      const ecarts: string[] = [];
      for (const p of plaques)
        if (p.opacite > 0 && p.opacite < 1) ecarts.push(`${p.code} à moitié effacée (${p.opacite})`);
      const vues = plaques.filter((p) => p.opacite === 1);
      for (const [i, a] of vues.entries())
        for (const b of vues.slice(i + 1))
          if (a.r.x < b.r.right && b.r.x < a.r.right && a.r.y < b.r.bottom && b.r.y < a.r.bottom)
            ecarts.push(`${a.code} et ${b.code} se recouvrent`);
      return ecarts;
    });
  await page.locator(".scene").focus();
  const vus = new Set<string>();
  // A time at rest, then a turn by the keys (a country goes behind the globe, another comes round): at every look.
  for (let i = 0; i < 40; i += 1) {
    if (i >= 8) await page.keyboard.press(i < 28 ? "ArrowRight" : "ArrowLeft");
    for (const e of await lire()) vus.add(e);
    await page.waitForTimeout(60);
  }
  expect([...vus]).toEqual([]);
});

// The map is the heaviest thing the home page asks for: the page's own small script asks for it as soon as the page is
// loaded, and the scene takes that answer; reached by a link, the scene asks for it itself (components/globe/carte.ts).
for (const [comment, ouvrir] of [
  ["ouverte par son adresse", (page: Page) => page.goto("/").then(() => undefined)],
  [
    "atteinte par un lien",
    async (page: Page) => {
      await page.goto("/methode");
      await page.locator('header a[href="/"]').first().click();
      await page.waitForURL((u) => u.pathname === "/");
    },
  ],
] as const) {
  test(`globe : la page ${comment}, sa carte n'est demandée qu'une fois`, async ({ page }) => {
    const demandees: string[] = [];
    page.on("request", (r) => {
      const { pathname } = new URL(r.url());
      if (pathname.startsWith("/globe/")) demandees.push(pathname);
    });
    await ouvrir(page);
    await expect(page.locator(".scene")).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
    expect(demandees).toEqual(["/globe/carte.json"]);
  });
}

test("globe : la carte graphique reprise par le navigateur puis rendue, la même image revient sans un geste", async ({
  page,
}) => {
  test.slow();
  await page.addInitScript(() => {
    // A fixed quality: two pictures are compared, not the frame rate.
    window.__sovermapQualiteFixe = true;
  });
  await page.goto("/");
  await expect(page.locator(".scene")).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
  test.skip(
    (await page.locator(".scene").getAttribute("data-etat")) === "repli",
    "WebGL absent dans cet environnement : pas de carte graphique à reprendre (échec de l'environnement, pas du site)",
  );
  // On a view that is not the still image's, its lines drawn by the 3D.
  await page.locator(".scene").focus();
  for (let i = 0; i < 4; i += 1) await page.keyboard.press("ArrowRight");
  await attendreImmobile(page, 100);
  await expect(page.locator(".scene")).toHaveAttribute("data-mouvement", "oui");
  const toile = page.locator(".scene-toile");
  const photo = async () => lirePng(await toile.screenshot());
  const avant = await photo();
  const vide = await page.evaluate(async () => {
    const canvas = document.querySelector<HTMLCanvasElement>(".scene-toile");
    const carte = canvas?.getContext("webgl2")?.getExtension("WEBGL_lose_context");
    if (!canvas || !carte) return null;
    const evenement = (nom: string) =>
      new Promise<void>((fin) => canvas.addEventListener(nom, () => fin(), { once: true }));
    const perdue = evenement("webglcontextlost");
    carte.loseContext();
    await perdue;
    const rendue = evenement("webglcontextrestored");
    // The browser gives it back once the event of the loss is over.
    setTimeout(() => carte.restoreContext(), 50);
    await rendue;
    return true;
  });
  expect(vide, "l'extension WEBGL_lose_context").toBe(true);
  await expect
    .poll(async () => pixelsDifferents(avant, await photo(), 8), { timeout: 15_000 })
    .toBeLessThan(avant.pixels.length / 4 / 1000);
});

test("globe : au repos rien n'est dessiné, ni à l'arrivée, ni après un geste, ni au plus près", async ({ page }) => {
  test.slow();
  await page.addInitScript(() => {
    const w = window as unknown as { __dessins: number };
    w.__dessins = 0;
    if (!("WebGL2RenderingContext" in window)) return;
    const prototype = WebGL2RenderingContext.prototype;
    const dessiner = prototype.drawElements;
    prototype.drawElements = function (...mots) {
      w.__dessins += 1;
      dessiner.apply(this, mots);
    };
  });
  await page.goto("/");
  await expect(page.locator(".scene")).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
  test.skip(
    (await page.locator(".scene").getAttribute("data-etat")) === "repli",
    "WebGL absent dans cet environnement : pas de 3D à regarder (échec de l'environnement, pas du site)",
  );
  const dessins = () => page.evaluate(() => (window as unknown as { __dessins: number }).__dessins);
  /** The last movement ends within a few seconds, and a whole second then goes by without a single drawing. */
  const seTaire = (quand: string) =>
    expect
      .poll(
        async () => {
          const avant = await dessins();
          await page.waitForTimeout(1000);
          return (await dessins()) - avant;
        },
        { message: `dessins en une seconde, ${quand}`, timeout: 30_000 },
      )
      .toBe(0);
  await seTaire("à l'arrivée");
  await page.locator(".scene").focus();
  const arrivee = await dessins();
  for (let i = 0; i < 3; i += 1) await page.keyboard.press("ArrowRight");
  await expect.poll(dessins, { message: "un geste se dessine" }).toBeGreaterThan(arrivee);
  await seTaire("après un geste");
  // At the nearest, turned as far from France as the view allows.
  for (let i = 0; i < 6; i += 1) await page.keyboard.press("+");
  for (let i = 0; i < 6; i += 1) await page.keyboard.press("ArrowRight");
  await seTaire("au plus près");
});

test("globe : une carte graphique reprise et jamais rendue laisse la place à l'image fixe, et rien ne bouge autour", async ({
  page,
}) => {
  test.slow();
  await page.goto("/");
  await expect(page.locator(".scene")).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
  test.skip(
    (await page.locator(".scene").getAttribute("data-etat")) === "repli",
    "WebGL absent dans cet environnement : pas de carte graphique à reprendre (échec de l'environnement, pas du site)",
  );
  const avant = await reperes(page);
  await page.evaluate(() =>
    document
      .querySelector<HTMLCanvasElement>(".scene-toile")
      ?.getContext("webgl2")
      ?.getExtension("WEBGL_lose_context")
      ?.loseContext(),
  );
  await attendreScene(page, "repli");
  await expect(page.locator(".scene-toile")).toHaveCount(0);
  await expect(page.locator(".scene")).not.toHaveAttribute("data-dessin", "oui");
  await expect(page.locator(".scene a.etiquette-pays[data-visible='oui']").first()).toBeVisible();
  expect(await reperes(page)).toEqual(avant);
});

test("globe : quand sa carte n'arrive pas, la phrase de l'image fixe prend la place des boutons, sans rien déplacer", async ({
  page,
}) => {
  let couper = () => {};
  const retenue = new Promise<void>((fin) => (couper = fin));
  await page.route("**/globe/carte.json", async (route) => {
    await retenue;
    await route.abort();
  });
  await page.goto("/");
  await expect(page.locator(".scene")).toHaveAttribute("data-pose", "oui");
  await expect(page.locator(".scene-outils")).toBeVisible();
  const avant = await reperes(page);
  couper();
  await attendreScene(page, "repli");
  await expect(page.locator(".scene-outils")).toHaveCount(0);
  expect(await reperes(page)).toEqual(avant);
  // The sentence stands in the room the buttons had, over nothing that follows.
  const phrase = await page.locator(".scene-aide").boundingBox();
  const scene = await page.locator(".scene").boundingBox();
  const bas = (scene?.y ?? 0) + (scene?.height ?? 0);
  expect(phrase?.y).toBeGreaterThanOrEqual(bas);
  expect((phrase?.y ?? 0) + (phrase?.height ?? 0)).toBeLessThanOrEqual(bas + 52);
});

/** Where the blocks of the page stand: the globe's square, then everything that follows it. */
const reperes = (page: Page) =>
  page.evaluate(() =>
    [
      ...document.querySelectorAll(
        "header, h1, .scene, .atlas-globe ~ *, .atlas-globe > :not(.scene), main section, footer",
      ),
    ].map((e) => {
      const r = e.getBoundingClientRect();
      return [e.tagName, ...[r.x, r.y + scrollY, r.width, r.height].map(Math.round)].join(" ");
    }),
  );

/** The plates that are seen, by country, where each stands in the scene's box. */
type Releve = Record<string, { x: number; y: number }>;

const releverLesPlaques = (page: Page) =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll<HTMLElement>(".scene .etiquette-pays[data-visible='oui']")].map((p) => {
        const m = new DOMMatrixReadOnly(p.style.transform);
        return [p.dataset["code"] ?? "", { x: m.m41, y: m.m42 }];
      }),
    ),
  );

/** The plates that came, went, or stand more than `marge` px from where they were. */
function ecartsEntre(avant: Releve, apres: Releve, marge: number): string[] {
  return [...new Set([...Object.keys(avant), ...Object.keys(apres)])].flatMap((code) => {
    const a = avant[code];
    const b = apres[code];
    if (!a) return [`${code} arrive`];
    if (!b) return [`${code} part`];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    return d > marge ? [`${code} saute de ${Math.round(d)} px`] : [];
  });
}

// Nothing moves by itself: at rest the globe does not swing, and no plate moves by so much as a hundredth
// of a pixel, before the first movement of the reader. The made-up state crowds Europe (scripts/donnees-essai.ts).
for (const taille of [
  { nom: "1366 × 768", largeur: 1366, hauteur: 768 },
  { nom: "1920 × 1080", largeur: 1920, hauteur: 1080 },
  { nom: "téléphone", largeur: 0, hauteur: 0 },
]) {
  test(`globe (${taille.nom}) : au repos, ni le globe ni aucune plaque ne bougent ; « Recentrer » les remet à leur place`, async ({
    page,
  }, info) => {
    test.skip((taille.largeur === 0) !== telephone(info), "une taille par appareil");
    test.slow();
    if (taille.largeur > 0) await page.setViewportSize({ width: taille.largeur, height: taille.hauteur });
    // The map is held back: the plates are noted on the still image, before the first image of the 3D.
    let lacher = () => {};
    const tenue = new Promise<void>((fin) => (lacher = fin));
    await page.route("**/globe/carte.json", async (route) => {
      await tenue;
      await route.continue();
    });
    await page.goto("/");
    const scene = page.locator(".scene");
    await expect(scene).toHaveAttribute("data-pose", "oui");
    await page.evaluate(() => document.fonts.ready.then(() => new Promise((fin) => requestAnimationFrame(fin))));
    const depart = await releverLesPlaques(page);
    expect(Object.keys(depart).length).toBeGreaterThanOrEqual(3);
    // Every writing of a plate is kept: a jump there and back between two looks would be seen too.
    await page.evaluate(() => {
      const vus: Record<string, { x: number; y: number } | null>[] = [];
      (window as unknown as { __ecrits: typeof vus }).__ecrits = vus;
      new MutationObserver(() => {
        vus.push(
          Object.fromEntries(
            [...document.querySelectorAll<HTMLElement>(".scene .etiquette-pays")].map((p) => {
              const m = new DOMMatrixReadOnly(p.style.transform);
              return [p.dataset["code"] ?? "", p.dataset["visible"] === "oui" ? { x: m.m41, y: m.m42 } : null];
            }),
          ),
        );
      }).observe(document.querySelector(".scene")!, { subtree: true, attributeFilter: ["style", "data-visible"] });
    });
    lacher();
    await expect(scene).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
    test.skip(
      (await scene.getAttribute("data-etat")) === "repli",
      "WebGL absent dans cet environnement : la 3D n'est pas là (échec de l'environnement, pas du site)",
    );
    await page.waitForTimeout(6000);
    // The globe stood where it was put (the view is the resting one: France at the centre, nothing zoomed), nothing moved
    // by itself (the live lines never took over from the still image's) ...
    const vue = await lireVue(page);
    const origine = JSON.parse((await scene.getAttribute("data-fils")) ?? "{}").origine as { lon: number };
    expect(Math.abs((vue?.lon ?? 999) - origine.lon)).toBeLessThan(0.0001);
    expect(vue?.zoom).toBe(1);
    await expect(scene).not.toHaveAttribute("data-mouvement", "oui");
    // ... and no plate was written anew with a different place.
    const ecrits = await page.evaluate(
      () => (window as unknown as { __ecrits: Record<string, { x: number; y: number } | null>[] }).__ecrits,
    );
    const vus = new Set(
      ecrits.flatMap((e) =>
        ecartsEntre(depart, Object.fromEntries(Object.entries(e).flatMap(([c, p]) => (p ? [[c, p]] : []))), 0.01),
      ),
    );
    expect([...vus]).toEqual([]);
    // A turn of the globe (the plates go with their countries), then « Recentrer »: every plate is back where it was.
    await scene.focus();
    for (let i = 0; i < 6; i += 1) await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(800);
    expect(ecartsEntre(depart, await releverLesPlaques(page), 8)).not.toEqual([]);
    await page.getByRole("button", { name: fr.globe.recentrer }).click();
    await expect
      .poll(async () => ecartsEntre(depart, await releverLesPlaques(page), 1.5), { timeout: 10_000 })
      .toEqual([]);
  });
}

test("globe : « − », « + » et « Recentrer » (et « Explorer ») sont des cibles de 44 px au moins (D.4)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".scene")).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
  test.skip(
    (await page.locator(".scene").getAttribute("data-etat")) === "repli",
    "WebGL absent dans cet environnement : les boutons ne sont pas là (échec de l'environnement, pas du site)",
  );
  const noms = [fr.globe.zoomMoins, fr.globe.zoomPlus, fr.globe.recentrer];
  const vus = await page
    .locator(".scene-outils .bouton")
    .evaluateAll((els) =>
      els
        .filter((e) => getComputedStyle(e).display !== "none")
        .map((e) => ({ nom: e.getAttribute("aria-label") ?? e.textContent ?? "", r: e.getBoundingClientRect() })),
    );
  expect(vus.length).toBeGreaterThanOrEqual(noms.length);
  for (const v of vus) {
    expect(v.r.width, v.nom).toBeGreaterThanOrEqual(43.5);
    expect(v.r.height, v.nom).toBeGreaterThanOrEqual(43.5);
  }
});

/** What is wrong with the plates now: none stands, two overlap, or a leader line runs that is not France's (zoomed in). */
async function ecartsDesPlaques(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const scene = document.querySelector(".scene");
    const toutes = [...(scene?.querySelectorAll<HTMLElement>(".etiquette-pays") ?? [])];
    const plaques = toutes
      .filter((p) => p.dataset["visible"] === "oui" && getComputedStyle(p).visibility === "visible")
      .map((p) => ({ code: p.dataset["code"] ?? "", r: p.getBoundingClientRect() }));
    const ecarts: string[] = [];
    if (plaques.length === 0)
      ecarts.push(
        `aucune plaque ne tient : ${toutes.map((p) => `${p.dataset["code"]}:${p.dataset["visible"]}`).join(" ")}`,
      );
    for (const [i, a] of plaques.entries()) {
      for (const b of plaques.slice(i + 1)) {
        if (a.r.x < b.r.right - 1 && b.r.x < a.r.right - 1 && a.r.y < b.r.bottom - 1 && b.r.y < a.r.bottom - 1)
          ecarts.push(`${a.code} et ${b.code} se recouvrent`);
      }
    }
    const traits = [...(scene?.querySelectorAll<SVGLineElement>(".filets line") ?? [])].filter(
      (l) => Number(getComputedStyle(l).opacity) > 0,
    );
    for (const t of traits)
      if (t.dataset["code"] !== "FR") ecarts.push(`un trait de rappel court pour ${t.dataset["code"] ?? "?"}`);
    return ecarts;
  });
}

test("globe zoomé : la plaque du pays survolé cède à la bulle, aucune ne recouvre une autre, aucun trait de rappel ne court", async ({
  page,
}, info) => {
  test.skip(telephone(info), "la molette est un geste de l'ordinateur");
  await page.goto("/");
  await attendreScene(page, "pret");
  await immobiliser(page, fr.globe.recentrer);
  // The wheel zooms toward the pointer: put it on France, where the plates crowd.
  const monde = JSON.parse(readFileSync("lib/carte/monde.json", "utf8")) as {
    pays: { c: string; lx: number; ly: number }[];
  };
  const france = monde.pays.find((p) => p.c === "FR");
  const boite = await page.locator(".scene").boundingBox();
  const vue = await page.evaluate(() => (window as unknown as { __sovermap3d: Mesure }).__sovermap3d.etat?.());
  if (!france || !boite || !vue) throw new Error("pas de scène");
  const q = projeter(surSphere(france.ly, france.lx, 1), { lat: vue.lat, lon: vue.lon }, vue.distance, vue.aspect);
  const sur = await surLaToile(page, boite.x + q.x * boite.width, boite.y + q.y * boite.height);
  await page.mouse.move(sur.x, sur.y);
  await page.mouse.wheel(0, -1200);
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 1).toBeGreaterThan(1.6);
  // The pointer is on France: its bubble says it, so its plate gives way (the same words are never written twice).
  const plaqueFrance = page.locator('.etiquette-pays[data-code="FR"]');
  await expect.poll(() => plaqueFrance.evaluate((p) => getComputedStyle(p).visibility)).toBe("hidden");
  // The pointer leaves: the plate is back.
  await page.mouse.move(boite.x + 4, boite.y + 4);
  await expect.poll(() => plaqueFrance.evaluate((p) => getComputedStyle(p).visibility)).toBe("visible");
  // Whatever the plates do while the view settles, the moment comes (and holds) when one stands at least, none over
  // another, and the only leader line is the one of France's plate.
  await expect.poll(() => ecartsDesPlaques(page), { timeout: 10_000 }).toEqual([]);
  await attendrePlaques(page);
  // The plate that has the focus stays, with its line if it needs one: the keyboard brings its country into view.
  const autre = page.locator('a.etiquette-pays:not([data-code="FR"])').first();
  await autre.focus();
  await expect
    .poll(() => autre.evaluate((p) => `${p.dataset["visible"]}:${getComputedStyle(p).visibility}`), { timeout: 10_000 })
    .toBe("oui:visible");
  await expect.poll(() => ecartsDesPlaques(page), { timeout: 10_000 }).toEqual([]);
});

test("globe : un clic sur un pays de la sphère ouvre sa page, un double clic zoome sans jamais l'ouvrir", async ({
  page,
}, info) => {
  test.skip(telephone(info), "la souris est un geste de l'ordinateur");
  await page.goto("/");
  await attendreScene(page, "pret");
  await immobiliser(page, fr.globe.recentrer);
  const { href } = await premierPays(page);
  const code = (await page.locator(`a.etiquette-pays[href="${href}"]`).getAttribute("data-code")) ?? "";
  // Where the country's point is on the screen, from the view (the same geometry as the scene's).
  const monde = JSON.parse(readFileSync("lib/carte/monde.json", "utf8")) as {
    pays: { c: string; lx: number; ly: number }[];
  };
  const pays = monde.pays.find((p) => p.c === code);
  if (!pays) throw new Error(`pays absent de la carte : ${code}`);
  const boite = await page.locator(".scene").boundingBox();
  const vue = await page.evaluate(() => (window as unknown as { __sovermap3d: Mesure }).__sovermap3d.etat?.());
  if (!boite || !vue) throw new Error("pas de scène");
  const q = projeter(surSphere(pays.ly, pays.lx, 1), { lat: vue.lat, lon: vue.lon }, vue.distance, vue.aspect);
  const { x, y } = await surLaToile(page, boite.x + q.x * boite.width, boite.y + q.y * boite.height);
  // A double click on it: the globe comes closer, no page opens.
  if (info.project.name.startsWith("firefox")) {
    // The Firefox of the workstation (WebDriver BiDi) sends two clicks of count 1 and never the dblclick event: it is
    // sent by hand after them, to the canvas, where a person's double click lands.
    await page.mouse.click(x, y);
    await page.mouse.click(x, y);
    await page.locator(".scene-toile").first().dispatchEvent("dblclick", { clientX: x, clientY: y, bubbles: true });
  } else {
    await page.mouse.dblclick(x, y);
  }
  await page.waitForTimeout(700);
  expect(new URL(page.url()).pathname).toBe("/");
  expect((await lireVue(page))?.zoom ?? 1).toBeGreaterThan(1.5);
  await immobiliser(page, fr.globe.recentrer);
  // A single click: the country's page, after the short wait that tells it from a double click.
  await page.mouse.click(x, y);
  await page.waitForURL(`**${href}`);
});

test("globe : le passage en anglais garde la vue, sans rien écrire dans le navigateur ni laisser de trace dans l'adresse", async ({
  page,
}, info) => {
  await page.goto("/");
  await attendreScene(page, "pret");
  await rienEcrit(page, "l'accueil français");
  await page.locator(".scene").focus();
  for (let i = 0; i < 3; i += 1) await page.keyboard.press("+");
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 0).toBeGreaterThan(2);
  await page.waitForTimeout(500);
  const avant = await lireVue(page);
  await (await lienAutreLangue(page, info)).click();
  await page.waitForURL("**/en");
  await attendreScene(page, "pret");
  // The state travelled in the fragment, read once and removed: the address is clean again, nothing is stored.
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe("");
  const apres = await lireVue(page);
  expect(apres?.zoom).toBeCloseTo(avant?.zoom ?? 0, 1);
  expect(apres?.lat).toBeCloseTo(avant?.lat ?? 0, 0);
  expect(Math.abs(((apres?.lon ?? 0) - (avant?.lon ?? 0) + 540) % 360) - 180).toBeLessThan(1);
  await rienEcrit(page, "l'accueil anglais, la vue reprise");
  // A country's page by its plate and back, then the globe is as it was left: turned to that country, closer than at rest.
  const { href, plaque } = await premierPays(page);
  await plaque.focus();
  await page.waitForTimeout(1500);
  await attendreImmobile(page);
  await expect(plaque).toHaveAttribute("data-visible", "oui");
  const laissee = await lireVue(page);
  expect(laissee?.zoom ?? 0).toBeGreaterThan(1.1);
  await plaque.press("Enter");
  await page.waitForURL(`**${href}`);
  await rienEcrit(page, "la page d'un pays");
  await page.goBack();
  await attendreScene(page, "pret");
  const retrouvee = await lireVue(page);
  expect(retrouvee?.zoom).toBeCloseTo(laissee?.zoom ?? 0, 1);
  expect(retrouvee?.lat).toBeCloseTo(laissee?.lat ?? 0, 0);
  await rienEcrit(page, "le retour à l'accueil");
});

for (const { code, accueil, mots } of LANGUES) {
  test(`globe (${code}) : au retour d'une page, la vue gardée est reprise et l'ancienne image ne reste pas : un seul globe`, async ({
    page,
  }) => {
    await page.goto(accueil);
    await attendreScene(page, "pret");
    // Zoomed in by three steps, then to a country's page (the view and a small image of the globe go into the history).
    await page.locator(".scene").focus();
    for (let i = 0; i < 3; i += 1) await page.keyboard.press("+");
    await expect.poll(async () => (await lireVue(page))?.zoom ?? 0).toBeGreaterThan(2);
    await page.waitForTimeout(600);
    const { href } = await premierPays(page);
    await page.goto(href);
    await page.goBack();
    await attendreScene(page, "pret");
    // The view is the one that was kept ...
    expect((await lireVue(page))?.zoom ?? 0).toBeGreaterThan(2);
    // ... and once the live scene has drawn over it, the image of the previous page is gone: zoomed out, nothing is left
    // round the sphere, no second globe.
    await expect(page.locator(".scene-instantane")).toHaveCount(0);
    await expect(page.locator(".scene")).toHaveAttribute("data-reprise", "non");
    await page.getByRole("button", { name: mots.recentrer }).click();
    await expect.poll(async () => (await lireVue(page))?.zoom ?? 9).toBeLessThan(1.0005);
    await page.waitForTimeout(400);
    await expect(page.locator(".scene-instantane")).toHaveCount(0);
    await expect(page.locator(".scene-poster")).toHaveCSS("opacity", "0");
    await expect(page.locator(".scene-toile")).toHaveAttribute("data-pret", "oui");
  });
}

test("globe : à son zoom maximal, la molette qui monte rend la page, comme celle qui descend du globe entier", async ({
  page,
}, info) => {
  test.skip(telephone(info), "la molette est un geste de l'ordinateur");
  await page.goto("/");
  await attendreScene(page, "pret");
  await page.locator(".scene").focus();
  for (let i = 0; i < 12; i += 1) await page.keyboard.press("+");
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 0).toBeGreaterThan(1.5);
  const maximum = (await lireVue(page))?.zoom ?? 0;
  // Two more presses change nothing: it is the nearest zoom.
  await page.keyboard.press("+");
  await page.waitForTimeout(300);
  expect((await lireVue(page))?.zoom).toBeCloseTo(maximum, 3);
  // The page is scrolled down a little, the mouse is still over the globe: the wheel that goes up scrolls the page up.
  await page.evaluate(() => window.scrollTo(0, 200));
  const boite = await page.locator(".scene").boundingBox();
  if (!boite) throw new Error("pas de scène");
  await page.mouse.move(boite.x + boite.width / 2, Math.max(boite.y + 40, 120));
  const avant = await page.evaluate(() => window.scrollY);
  expect(avant).toBeGreaterThan(100);
  await page.mouse.wheel(0, -150);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(avant);
  expect((await lireVue(page))?.zoom).toBeCloseTo(maximum, 3);
  // Between the two limits the wheel is the globe's: it zooms out and the page keeps its place.
  const entre = await page.evaluate(() => window.scrollY);
  const sous = await page.locator(".scene").boundingBox();
  if (!sous) throw new Error("pas de scène");
  await page.mouse.move(sous.x + sous.width / 2, sous.y + sous.height / 2);
  await page.mouse.wheel(0, 200);
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 99).toBeLessThan(maximum);
  expect(await page.evaluate(() => window.scrollY)).toBe(entre);
});

test("globe : la scène fixe suit sa boîte, même quand elle n'est pas carrée, et quand la 3D échoue après coup", async ({
  page,
}, info) => {
  test.skip(telephone(info), "la hauteur de la boîte se règle à l'ordinateur");
  // A wide, short window: the box of the scene is limited by the height of the screen and is no longer a square. The home's
  // own style now sizes the scene as a square that fits the first screen (Brume geste, 12/12/2026), so the test gives the box
  // the old rule (full width of its column, limited in height) from the first paint: the static scene must follow any box.
  await page.addInitScript(() => {
    const style = document.createElement("style");
    style.textContent =
      ".atlas-globe .scene { inline-size: 100% !important; max-height: calc(100svh - 13.25rem) !important; margin: 0 auto 3.25rem !important; }";
    new MutationObserver((_, observer) => {
      if (!document.head) return;
      document.head.append(style);
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.setViewportSize({ width: 1500, height: 520 });
  // The map of the globe never arrives: the 3D fails after it has begun, the static scene takes over.
  await page.route("**/globe/carte.json", (route) => route.abort());
  await page.goto("/");
  await attendreScene(page, "repli");
  const plaquesDansLaBoite = async () => {
    const boite = await page.locator(".scene").boundingBox();
    const plaques = await page
      .locator(".scene a.etiquette-pays[data-visible='oui']")
      .evaluateAll((els) =>
        els.map((e) => e.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height })),
      );
    expect(plaques.length).toBeGreaterThanOrEqual(2);
    for (const p of plaques) {
      expect(p.x).toBeGreaterThanOrEqual((boite?.x ?? 0) - 1);
      expect(p.y).toBeGreaterThanOrEqual((boite?.y ?? 0) - 1);
      expect(p.x + p.w).toBeLessThanOrEqual((boite?.x ?? 0) + (boite?.width ?? 0) + 1);
      expect(p.y + p.h).toBeLessThanOrEqual((boite?.y ?? 0) + (boite?.height ?? 0) + 1);
    }
    return boite;
  };
  const avant = await plaquesDansLaBoite();
  expect(Math.abs((avant?.width ?? 0) - (avant?.height ?? 0))).toBeGreaterThan(20);
  await expect(page.locator(".scene-aide")).toHaveText(fr.globe.repli);
  // The box changes: the plates follow it (the observer exists since the scene is the static one, however it came to be).
  await page.setViewportSize({ width: 1100, height: 640 });
  await expect
    .poll(async () => Math.round((await page.locator(".scene").boundingBox())?.height ?? 0))
    .not.toBe(Math.round(avant?.height ?? 0));
  await plaquesDansLaBoite();
});

test("globe : le texte des plaques et des boutons de zoom vient du dictionnaire, dans les deux langues", async ({
  page,
}) => {
  for (const { accueil, mots } of LANGUES) {
    await page.goto(accueil);
    await attendreScene(page, "pret");
    const plaque = page.locator("a.etiquette-pays").first();
    const texte = (await plaque.innerText()).replace(/\s+/g, " ");
    expect(texte).toContain(mots.separateurPlaque.replace(/\s+/g, " ").trim());
    expect(await plaque.getAttribute("aria-label")).toContain(
      texte.split(mots.separateurPlaque.trim())[0]?.trim() ?? "?",
    );
    await expect(page.getByRole("button", { name: mots.zoomPlus })).toHaveText(mots.signeZoomPlus);
    await expect(page.getByRole("button", { name: mots.zoomMoins })).toHaveText(mots.signeZoomMoins);
  }
});

/** The plates: where they are, whether they can be seen, whether they take the focus. */
const relever = (page: Page) =>
  page.locator("a.etiquette-pays").evaluateAll((els) =>
    els.map((e) => ({
      visible: (e as HTMLElement).dataset["visible"] ?? null,
      visibilite: getComputedStyle(e).visibility,
      opacite: Number(getComputedStyle(e).opacity),
    })),
  );

test.describe("a plate that nothing can bring back takes no focus", () => {
  test("sans WebGL, Tab ne s'arrête sur aucune plaque invisible, et une plaque non placée est hors de la tabulation", async ({
    page,
  }) => {
    await sansWebgl(page);
    await page.goto("/");
    await attendreScene(page, "repli");
    const plaques = await relever(page);
    expect(plaques.length).toBeGreaterThanOrEqual(2);
    // Placed and seen, or hidden (out of the tab order): never a link that is there and cannot be seen.
    for (const p of plaques) expect(p.visible === "oui" || p.visibilite === "hidden").toBe(true);
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press("Tab");
      const actif = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e?.classList.contains("etiquette-pays")) return null;
        const s = getComputedStyle(e);
        return { visible: e.dataset["visible"], visibilite: s.visibility, opacite: Number(s.opacity) };
      });
      // Seen: placed, visible, at its full opacity.
      if (actif !== null)
        expect({ visible: actif.visible, visibilite: actif.visibilite }).toEqual({
          visible: "oui",
          visibilite: "visible",
        });
      if (actif !== null) expect(actif.opacite).toBe(1);
    }
  });

  test("pendant que la 3D se charge, une plaque est placée et vue, ou cachée : jamais un lien que l'on atteint sans le voir", async ({
    page,
  }) => {
    // The map of the globe takes its time: the scene stays « attente » (the poster, its plates placed on it as soon as the fonts are there).
    await page.route("**/globe/carte.json", async (route) => {
      await new Promise((fin) => setTimeout(fin, 3000));
      await route.continue();
    });
    await page.goto("/");
    await expect(page.locator(".scene")).toHaveAttribute("data-etat", "attente");
    const plaques = await relever(page);
    expect(plaques.length).toBeGreaterThanOrEqual(2);
    for (const p of plaques) expect(p.visible === "oui" || p.visibilite === "hidden").toBe(true);
    for (let i = 0; i < 30; i += 1) {
      await page.keyboard.press("Tab");
      const actif = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e?.classList.contains("etiquette-pays")) return null;
        return { visible: e.dataset["visible"], visibilite: getComputedStyle(e).visibility };
      });
      if (actif !== null) expect(actif).toEqual({ visible: "oui", visibilite: "visible" });
    }
    // Once the live scene is there, a hidden plate is reachable again: its focus brings its country back (tested above).
    await attendreScene(page, "pret");
  });

  test.describe("sans JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("les plaques sont des liens cachés et hors de la tabulation : le tableau des pays est le chemin au clavier", async ({
      page,
    }, info) => {
      // The Firefox of the workstation (WebDriver BiDi) keeps the scripts running when the context asks for none: the
      // test would then look at the live globe, not at the page without script.
      test.skip(info.project.name.startsWith("firefox"), "Firefox ne coupe pas les scripts par l'émulation");
      await page.goto("/");
      const plaques = page.locator("a.etiquette-pays");
      expect(await plaques.count()).toBeGreaterThanOrEqual(2);
      for (const plaque of await plaques.all()) await expect(plaque).toBeHidden();
      for (let i = 0; i < 40; i += 1) {
        await page.keyboard.press("Tab");
        expect(await page.evaluate(() => document.activeElement?.classList.contains("etiquette-pays") ?? false)).toBe(
          false,
        );
      }
      // The table of countries is there, with its links.
      expect(await page.locator(".releve-table tbody a").count()).toBeGreaterThanOrEqual(1);
    });
    test("la page n'attend pas un script qui ne viendra pas : son contenu est vu tout de suite", async ({ page }) => {
      await page.goto("/");
      // Under four seconds, the fallback's delay: else the test would pass without the rule for no script.
      await expect(page.locator(".contenu").first()).toHaveCSS("opacity", "1", { timeout: 1000 });
    });
  });

  test("les scripts bloqués, l'accueil se montre quand même au bout de quatre secondes", async ({ page }) => {
    await page.route("**/*.js", (route) => route.abort());
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".contenu").first()).toHaveCSS("opacity", "1", { timeout: 7000 });
  });

  test("la pose n'attend pas React : les scripts de l'application bloqués, les plaques sont posées et la page se montre avant quatre secondes", async ({
    page,
  }) => {
    await page.route("**/*.js", (route) => route.abort());
    await page.goto("/", { waitUntil: "domcontentloaded" });
    // The small script of the page (components/globe/pose-precoce.ts) places the plates on the resting view, then lifts the veil.
    await expect(page.locator(".scene")).toHaveAttribute("data-pose", "oui", { timeout: 2500 });
    await expect(page.locator(".contenu").first()).toHaveCSS("opacity", "1", { timeout: 1000 });
    const vues = (await plaquesPosees(page)).filter((p) => p.visible === "oui");
    expect(vues.length).toBeGreaterThanOrEqual(2);
  });

  // With the fonts slowed down, the early pose must still wait for them: placed with the fallback font, the plates
  // would move when the real one arrives.
  for (const retardPolices of [0, 400]) {
    test(`la pose précoce place les plaques là où le composant les place, à un pixel près (polices retardées de ${retardPolices} ms)`, async ({
      page,
    }) => {
      // First load: no script of the application, so the plates are placed by the page's own small script alone.
      await page.route("**/*.js", (route) => route.abort());
      if (retardPolices > 0)
        await page.route("**/*.woff2", async (route) => {
          await new Promise((fini) => setTimeout(fini, retardPolices));
          await route.continue();
        });
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await expect(page.locator(".scene")).toHaveAttribute("data-pose", "oui", { timeout: 2500 + retardPolices });
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
      const precoce = (await plaquesPosees(page)).filter((p) => p.visible === "oui");
      expect(precoce.length).toBeGreaterThanOrEqual(2);
      // Second load: the small script is taken out of the page, so the component places the plates once React has hydrated.
      const autre = await page.context().newPage();
      await autre.route("**/globe/carte.json", () => new Promise(() => {}));
      await autre.route(
        (url) => url.pathname === "/",
        async (route) => {
          const reponse = await route.fetch();
          const corps = (await reponse.text()).replace(/<script>"use strict";\(\(\)=>\{[\s\S]*?<\/script>/, "");
          expect(corps).not.toContain("currentScript");
          await route.fulfill({ response: reponse, body: corps });
        },
      );
      await autre.goto("/");
      await expect(autre.locator(".scene")).toHaveAttribute("data-pose", "oui");
      await autre.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
      const composant = await plaquesPosees(autre);
      for (const p of precoce) {
        const q = composant.find((r) => r.code === p.code);
        expect(q?.visible, `la plaque ${p.code} est vue dans les deux cas`).toBe("oui");
        expect(Math.abs((q?.x ?? 1e6) - p.x), `la plaque ${p.code}, x`).toBeLessThanOrEqual(1);
        expect(Math.abs((q?.y ?? 1e6) - p.y), `la plaque ${p.code}, y`).toBeLessThanOrEqual(1);
      }
      await autre.close();
    });
  }
});

/**
 * The plates with their country, their place in the scene's box (not on the screen: a focus may scroll the page) and
 * whether they can be seen and reached; with the size of the box.
 */
const plaquesPosees = (page: Page) =>
  page.locator("a.etiquette-pays").evaluateAll((els) => {
    const boite = document.querySelector(".scene")?.getBoundingClientRect();
    return els.map((e) => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return {
        code: (e as HTMLElement).dataset["code"] ?? "",
        visible: (e as HTMLElement).dataset["visible"] ?? null,
        visibilite: s.visibility,
        opacite: Number(s.opacity),
        x: r.left - (boite?.left ?? 0),
        y: r.top - (boite?.top ?? 0),
        l: r.width,
        h: r.height,
        largeur: boite?.width ?? 0,
        hauteur: boite?.height ?? 0,
      };
    });
  });

test.describe("le globe arrive d'un coup", () => {
  /** What the page showed at two instants: the first image where it is visible, and the first image of the 3D. */
  type Arrivee = {
    visible: { pose: string | null; plaques: number[]; animations: number } | null;
    dessin: {
      plaques: number[];
      poster: number;
      toile: number;
      animations: number;
      lumiere: number;
      corps: string;
      mouvement: string | null;
    } | null;
  };
  const SONDE = `
    window.__arrivee = { visible: null, dessin: null };
    const opacites = () => [...document.querySelectorAll("a.etiquette-pays[data-visible=oui]")].map((p) => Number(getComputedStyle(p).opacity));
    const animations = () => document.getAnimations().filter((a) => a.playState === "running").length;
    const op = (s) => Number(getComputedStyle(document.querySelector(s)).opacity);
    const voir = () => {
      const main = document.querySelector("main");
      const scene = document.querySelector(".scene");
      if (main && scene && Number(getComputedStyle(main).opacity) === 1) {
        window.__arrivee.visible = { pose: scene.dataset.pose ?? null, plaques: opacites(), animations: animations() };
        return;
      }
      requestAnimationFrame(voir);
    };
    document.addEventListener("DOMContentLoaded", () => {
      voir();
      const scene = document.querySelector(".scene");
      new MutationObserver((_, o) => {
        if (scene.dataset.dessin !== "oui") return;
        o.disconnect();
        window.__arrivee.dessin = {
          plaques: opacites(),
          poster: op(".scene-poster"),
          lumiere: op(".poster-lumiere"),
          corps: getComputedStyle(document.querySelector(".poster-corps")).display,
          mouvement: scene.dataset.mouvement ?? null,
          toile: op(".scene-toile"),
          animations: animations(),
        };
      }).observe(scene, { attributes: true, attributeFilter: ["data-dessin"] });
    });
  `;

  test("le chiffre, la recherche et le globe complet se montrent dans la même image ; la 3D le reprend entier, sans fondu", async ({
    page,
  }) => {
    await page.addInitScript(SONDE);
    await page.goto("/");
    await attendreScene(page, "pret");
    const vu = await page.evaluate(() => (window as unknown as { __arrivee: Arrivee }).__arrivee);
    // The first image where the page shows: the plates are placed, each at its full opacity, nothing is fading in.
    expect(vu.visible?.pose).toBe("oui");
    expect(vu.visible?.plaques.length).toBeGreaterThanOrEqual(2);
    expect(vu.visible?.plaques.filter((o) => o !== 1)).toEqual([]);
    expect(vu.visible?.animations).toBe(0);
    // The first image of the 3D: the plates unchanged, the sphere and its light taken over by the canvas at once; the
    // poster's lines and threads stay until the globe moves.
    expect(vu.dessin?.plaques.filter((o) => o !== 1)).toEqual([]);
    expect(vu.dessin?.poster).toBe(1);
    expect(vu.dessin?.lumiere).toBe(0);
    expect(vu.dessin?.corps).toBe("none");
    expect(vu.dessin?.mouvement).toBeNull();
    expect(vu.dessin?.toile).toBe(1);
    expect(vu.dessin?.animations).toBe(0);
    for (const selecteur of [".scene-toile", ".scene-poster"])
      await expect(page.locator(selecteur)).toHaveCSS("transition-duration", "0s");
  });

  test("sans la 3D, l'image fixe montre le quadrillage, les côtes, les fils et les plaques entières", async ({
    page,
  }) => {
    // The map never arrives: the poster stays.
    await page.route("**/globe/carte.json", () => new Promise(() => {}));
    await page.goto("/");
    await expect(page.locator(".scene")).toHaveAttribute("data-pose", "oui");
    for (const selecteur of [".poster-quadrillage", ".poster-traits path >> nth=1", ".poster-traits path >> nth=2"])
      expect((await page.locator(selecteur).getAttribute("d"))?.length ?? 0).toBeGreaterThan(500);
    await expect(page.locator(".scene-poster")).toHaveCSS("opacity", "1");
    const plaques = (await plaquesPosees(page)).filter((p) => p.visible === "oui");
    expect(plaques.length).toBeGreaterThanOrEqual(2);
    expect(plaques.filter((p) => p.opacite !== 1)).toEqual([]);
  });

  test("la 3D démarre d'elle-même, sans geste, une fois la première image à l'écran", async ({ page }) => {
    await page.addInitScript(() => {
      const natif = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...reste: unknown[]) {
        if (type === "webgl2")
          Object.assign(window, { __vues: performance.getEntriesByName("first-contentful-paint").length });
        return (natif as (...a: unknown[]) => unknown).call(this, type, ...reste);
      } as typeof natif;
    });
    await page.goto("/");
    await attendreScene(page, "pret");
    // The graphics card prepares the page until then: a canvas asked for sooner holds the page while it does.
    expect(await page.evaluate(() => (window as unknown as { __vues?: number }).__vues), "la toile demandée").toBe(1);
  });

  test("pendant l'attente, le poster et ses plaques sont là : posées, vues, au bon endroit, tabulables", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "Safari ne met pas les liens dans l'ordre de Tab");
    // The map never arrives: the scene stays « attente » whatever the keyboard does.
    await page.route("**/globe/carte.json", () => new Promise(() => {}));
    await page.goto("/");
    await page.waitForTimeout(2000);
    await expect(page.locator(".scene")).toHaveAttribute("data-etat", "attente");
    await expect(page.locator(".scene-poster")).toBeVisible();
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
    const attente = await plaquesPosees(page);
    const vues = attente.filter((p) => p.visible === "oui");
    expect(vues.length).toBeGreaterThanOrEqual(2);
    for (const p of vues) {
      expect(p.visibilite, `la plaque ${p.code} est cachée pendant l'attente`).toBe("visible");
      expect(p.opacite, `la plaque ${p.code} n'est pas entière pendant l'attente`).toBe(1);
    }
    // At the right place: on the static scene's layout (the same plates, placed on the same poster), inside the scene's box.
    for (const p of vues) {
      expect(p.x).toBeGreaterThanOrEqual(-1);
      expect(p.y).toBeGreaterThanOrEqual(-1);
      expect(p.x + p.l).toBeLessThanOrEqual(p.largeur + 1);
      expect(p.y + p.h).toBeLessThanOrEqual(p.hauteur + 1);
    }
    const fixe = await page.context().newPage();
    await sansWebgl(fixe);
    await fixe.goto("/");
    await attendreScene(fixe, "repli");
    const repli = await plaquesPosees(fixe);
    await fixe.close();
    for (const p of vues) {
      const q = repli.find((r) => r.code === p.code);
      expect(q?.visible, `la plaque ${p.code} n'est pas posée sur la scène fixe`).toBe("oui");
      expect(
        Math.abs((q?.x ?? 1e6) - p.x),
        `la plaque ${p.code} n'est pas à la place de la scène fixe`,
      ).toBeLessThanOrEqual(2);
      expect(
        Math.abs((q?.y ?? 1e6) - p.y),
        `la plaque ${p.code} n'est pas à la place de la scène fixe`,
      ).toBeLessThanOrEqual(2);
    }
    // Reachable by the keyboard: the focus stops on the plates, each of them placed.
    const atteintes = new Set<string>();
    for (let i = 0; i < 60; i += 1) {
      await page.keyboard.press("Tab");
      const actif = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e?.classList.contains("etiquette-pays")) return null;
        return { code: e.dataset["code"] ?? "", visible: e.dataset["visible"] };
      });
      if (actif !== null) {
        expect(actif.visible).toBe("oui");
        atteintes.add(actif.code);
      }
    }
    expect(atteintes.size).toBeGreaterThanOrEqual(2);
  });

  test("la 3D reprend les plaques là où elles sont : aucun saut quand le globe démarre", async ({ page }) => {
    // The map is held back until the plates of the poster are measured, then let go: the 3D takes them over.
    let lacher = () => {};
    const tenue = new Promise<void>((fin) => (lacher = fin));
    await page.route("**/globe/carte.json", async (route) => {
      await tenue;
      await route.continue();
    });
    await page.goto("/");
    await expect(page.locator(".scene")).toHaveAttribute("data-pose", "oui");
    await expect(page.locator(".scene")).toHaveAttribute("data-etat", "attente");
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
    const avant = (await plaquesPosees(page)).filter((p) => p.visible === "oui");
    expect(avant.length).toBeGreaterThanOrEqual(2);
    // The focus without a scroll: what is measured is the plates' place in the box.
    await page.locator(".scene").evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }));
    lacher();
    await attendreScene(page, "pret");
    const apres = await plaquesPosees(page);
    for (const p of avant) {
      const q = apres.find((r) => r.code === p.code);
      if (q?.visible !== "oui") continue;
      expect(Math.abs(q.x - p.x), `la plaque ${p.code} saute au démarrage de la 3D`).toBeLessThanOrEqual(12);
      expect(Math.abs(q.y - p.y), `la plaque ${p.code} saute au démarrage de la 3D`).toBeLessThanOrEqual(12);
    }
  });
});

// The plates come in with a fade: axe reads a half-faded plate as a low contrast, a state nobody reads. The tests that run axe on
// the home page wait for the plates first (e2e-site/plaques.ts); this one proves that the wait holds.
test("globe : l'attente des plaques tient jusqu'à la fin du fondu : figé à 0,3, axe lit un contraste trop bas et l'attente ne rend pas la main", async ({
  page,
}) => {
  await page.goto("/");
  await attendrePlaques(page);
  const net = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  expect(net.violations.map((v) => v.id)).toEqual([]);
  // The fade of the labels, frozen at 0.3: axe flags the plates, and the wait does not hand over.
  await page.addStyleTag({ content: ".scene > .etiquettes { animation: none !important; opacity: 0.3 !important; }" });
  const fige = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  expect(fige.violations.map((v) => v.id)).toEqual(["color-contrast"]);
  await expect(attendrePlaques(page, 1000)).rejects.toThrow(/ne sont pas arrivées/);
  // The fade over, the wait hands over, and axe finds nothing.
  await page.addStyleTag({ content: ".scene > .etiquettes { opacity: 1 !important; }" });
  await attendrePlaques(page, 1000);
  const fini = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  expect(fini.violations.map((v) => v.id)).toEqual([]);
});

test("globe : la zone sensible d'une plaque fait 44 px de haut sans changer ce qu'on voit", async ({ page }) => {
  await sansWebgl(page);
  await page.goto("/");
  await attendreScene(page, "repli");
  const { plaque } = await premierPays(page);
  await plaque.scrollIntoViewIfNeeded();
  const boite = await plaque.boundingBox();
  if (!boite) throw new Error("pas de plaque");
  expect(boite.height).toBeLessThan(30);
  // Ten pixels under and over the visible plate, the pointer still lands on the link.
  const touche = (dy: number) =>
    plaque.evaluate(
      (el, [x, y]) => document.elementFromPoint(x as number, y as number)?.closest("a.etiquette-pays") === el,
      [boite.x + boite.width / 2, dy],
    );
  expect(await touche(boite.y + boite.height + 9)).toBe(true);
  expect(await touche(boite.y - 9)).toBe(true);
  expect(await touche(boite.y + boite.height + 30)).toBe(false);
});
