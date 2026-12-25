import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test, type TestInfo } from "@playwright/test";
import { readFileSync } from "node:fs";
import { projeter, REPOS, surSphere, viser, ZOOM_MAX } from "../components/globe/vue";
import { en } from "../lib/i18n/en";
import { fr } from "../lib/i18n/fr";
import { codeLance, telephone } from "./appareil";
import { lirePng, pixelsDifferents } from "./png";
import {
  attendreNoms,
  attendreScene,
  boiteDeLaScene,
  defautsDesNoms,
  lireNoms,
  lireVue,
  type NomVu,
  retenirLaCarte,
  sansWebgl,
  scenePrete,
} from "./scene";

// The globe of the home page, door and indexing open, on the made-up published state of scripts/donnees-essai.ts, in both
// languages, on a computer and a Pixel 7: the still image and the names are in the page before any script; a name is a real
// link; a click on a country opens its page (a double click zooms, it never opens a page); the keyboard does what the
// pointer does; the view is kept from one language to the other without writing anything in the browser; without WebGL
// the still image stays, with its names; axe finds nothing on it.
const LANGUES = [
  { code: "fr", accueil: "/", mots: fr.globe },
  { code: "en", accueil: "/en", mots: en.globe },
] as const;
const SANS_3D = "WebGL absent dans cet environnement (échec de l'environnement, pas du site)";
const NOMS = ".scene a.etiquette-pays";

type Carte = { pays: { c: string; lx: number; ly: number }[] };
const MONDE = JSON.parse(readFileSync("lib/carte/monde.json", "utf8")) as Carte;
const FRANCE = MONDE.pays.find((p) => p.c === "FR")!;

/** The point of the window where a place of the globe is drawn, now. */
async function aLEcran(page: Page, lat: number, lon: number): Promise<{ x: number; y: number }> {
  const vue = await lireVue(page);
  const boite = await boiteDeLaScene(page);
  if (!vue || !boite) throw new Error("pas de globe");
  const q = projeter(surSphere(lat, lon), vue);
  expect(q.devant, "un lieu que l'on voit").toBe(true);
  return { x: boite.x + q.x, y: boite.y + q.y };
}

/** A point of the planet, at or near (x, y), where the canvas takes the pointer: a name may cover the place that is aimed at. */
async function surLaToile(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  for (const r of [0, 4, 6, 8, 12])
    for (let i = 0; i < (r === 0 ? 1 : 8); i += 1) {
      const p = { x: x + r * Math.cos((i * Math.PI) / 4), y: y + r * Math.sin((i * Math.PI) / 4) };
      if (await page.evaluate((q) => document.elementFromPoint(q.x, q.y)?.tagName === "CANVAS", p)) return p;
    }
  throw new Error(`aucun point de la toile près de ${x}, ${y}`);
}

/** The middle of what the window shows of the planet: out of the names, on the sea or a land. */
async function auMilieu(page: Page): Promise<{ x: number; y: number }> {
  const [scene, affiche] = [await boiteDeLaScene(page), await page.locator(".affiche").boundingBox()];
  if (!scene || !affiche) throw new Error("pas de globe");
  const droite = Math.min(scene.x + scene.width, affiche.x + affiche.width);
  const gauche = Math.max(scene.x, affiche.x);
  const bas = Math.min(scene.y + scene.height, affiche.y + affiche.height);
  return surLaToile(page, (gauche + droite) / 2, affiche.y + (bas - affiche.y) * 0.72);
}

/** « Recentrer » brings the globe back to its resting view; then everything stands still. */
async function immobiliser(page: Page, recentrer: string) {
  await page.getByRole("button", { name: recentrer }).click();
  await attendreImmobile(page);
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 9, { timeout: 10_000 }).toBe(1);
  // Firefox scrolls a clicked button to the middle of the window: the page goes back to its top, where the scene stands.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
}

/** The view stands still, a flight over: tried again every 400 ms (a browser without a graphics card draws slowly). */
async function attendreImmobile(page: Page, essais = 30) {
  let avant = "";
  await page.waitForTimeout(400);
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

/** The country of the first row of the table: its address, and the name that carries it over the globe. */
async function premierPays(page: Page) {
  const lien = page.locator(".fiche tbody tr").first().locator("a");
  const href = (await lien.getAttribute("href")) ?? "";
  expect(href).toMatch(/\/pays\/[a-z-]+$/);
  return { href, nom: page.locator(`${NOMS}[href="${href}"]`) };
}

/** Where the blocks of the page stand: the scene, then everything that follows it. */
const reperes = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("header, h1, .atlas-haut > *, .scene [data-pays] > *, main section, footer")].flatMap(
      (e) => {
        // What has no box of its own has no place either.
        if (e.getClientRects().length === 0) return [];
        const r = e.getBoundingClientRect();
        return [[e.tagName, e.className, ...[r.x, r.y + scrollY, r.width, r.height].map(Math.round)].join(" ")];
      },
    ),
  );

/** How far two readings of the names are from each other: those that came or went, those that moved, and the foot of a line. */
function ecartsEntre(avant: readonly NomVu[], apres: readonly NomVu[], marge: number): string[] {
  const [a, b] = [avant, apres].map((l) => new Map(l.map((n) => [n.code, n]))) as [
    Map<string, NomVu>,
    Map<string, NomVu>,
  ];
  return [...new Set([...a.keys(), ...b.keys()])].flatMap((code) => {
    const [n, m] = [a.get(code), b.get(code)];
    if (!n) return [`${code} arrive`];
    if (!m) return [`${code} part`];
    const dits: string[] = [];
    if (Math.hypot(m.boite.x - n.boite.x, m.boite.y - n.boite.y) > marge) dits.push(`${code} saute`);
    if ((n.trait === null) !== (m.trait === null)) dits.push(`le trait de ${code} change`);
    if (n.trait && m.trait && Math.hypot(m.trait.pied.x - n.trait.pied.x, m.trait.pied.y - n.trait.pied.y) > marge)
      dits.push(`le trait de ${code} bouge`);
    return dits;
  });
}

for (const { code, accueil, mots } of LANGUES) {
  test(`globe (${code}) : l'image fixe, les noms et « Comment lire » sont dans la page, sans script`, async ({
    request,
  }) => {
    const html = await (await request.get(accueil)).text();
    // The still image is drawn by the server: the planet, the lands and the threads, hidden from the readers (the table is
    // the text equivalent); never an empty circle, never a loading message.
    const image = /<div class="affiche"><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg>/.exec(html)?.[0] ?? "";
    expect(image.length, "l'image fixe").toBeGreaterThan(10_000);
    expect(html).toContain(`<summary>${mots.lireTitre}</summary>`);
    expect(html).toContain(mots.lire);
    expect(html).toContain(mots.honnetete);
    // Each country named is a link to its page, in the page's language: France, and those that serve the most domains.
    const noms = [...html.matchAll(/<a class="etiquette-pays"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
    const rangs = [...html.matchAll(/<th role="rowheader" scope="row"><a[^>]*href="([^"]+)"/g)].map((m) => m[1]);
    const france = code === "en" ? "/en/pays/france" : "/pays/france";
    expect(rangs.length).toBeGreaterThanOrEqual(2);
    // The table starts with France; the globe names it too, with the five that follow it.
    expect([...noms].sort()).toEqual([france, ...rangs.filter((r) => r !== france).slice(0, 5)].sort());
    expect(html).not.toMatch(/Chargement de la carte/i);
  });

  test(`globe (${code}) : un clic sur le nom d'un pays ouvre sa page, le retour ramène l'accueil`, async ({ page }) => {
    await page.goto(accueil);
    await attendreScene(page, "pret");
    const { href, nom } = await premierPays(page);
    await expect(nom).toBeVisible();
    await nom.click();
    await page.waitForURL(`**${href}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.goBack();
    await page.waitForURL(`**${accueil === "/" ? "/" : accueil}`);
    await attendreScene(page, "pret");
    await expect(page.locator(`${NOMS}[href="${href}"]`)).toBeVisible();
  });

  test(`globe (${code}) : les flèches, « + », « − » et Origine font ce que fait la souris ; un nom se prend au clavier, Entrée ouvre la page`, async ({
    page,
    browserName,
  }) => {
    // Safari (and the WebKit of Playwright) leaves links out of the Tab order unless the reader turns it on (Option + Tab
    // otherwise): the walk through links by Tab is proven on the two other engines.
    test.skip(browserName === "webkit", "Safari ne met pas les liens dans l'ordre de Tab");
    await page.goto(accueil);
    await attendreScene(page, "pret");
    const zone = page.locator(".scene");
    await zone.focus();
    await page.keyboard.press("+");
    await page.keyboard.press("+");
    await expect.poll(async () => (await lireVue(page))?.zoom ?? 0).toBeGreaterThan(1.5);
    const zoome = await lireVue(page);
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => (await lireVue(page))?.lon ?? 0).not.toBe(zoome?.lon);
    await page.keyboard.press("-");
    await expect.poll(async () => (await lireVue(page))?.zoom ?? 9).toBeLessThan(1.5);
    await page.keyboard.press("Home");
    await expect.poll(async () => (await lireVue(page))?.zoom ?? 9).toBe(1);
    // Each name gets the focus by Tab, one after the other, and shows it.
    await zone.focus();
    const combien = await page.locator(NOMS).filter({ visible: true }).count();
    expect(combien).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < combien; i += 1) {
      await page.keyboard.press("Tab");
      const focus = page.locator("a.etiquette-pays:focus");
      await expect(focus).toBeVisible();
      await expect(focus).toHaveCSS("outline-style", "solid");
    }
    const href = (await page.locator("a.etiquette-pays:focus").getAttribute("href")) ?? "";
    await page.keyboard.press("Enter");
    await page.waitForURL(`**${href}`);
  });

  test(`globe (${code}) : sans WebGL, l'image fixe reste, ses noms sont à leur place et mènent à la page du pays`, async ({
    page,
  }) => {
    await sansWebgl(page);
    await page.goto(accueil);
    await attendreScene(page, "repli");
    await expect(page.locator(".affiche svg")).toBeVisible();
    await expect(page.locator(".scene-toile")).toHaveCSS("visibility", "hidden");
    await expect(page.locator(".scene-outils")).toHaveCount(0);
    await expect(page.locator(".scene-aide")).toHaveText(mots.repli);
    const noms = await lireNoms(page);
    expect(noms.length).toBeGreaterThanOrEqual(3);
    expect(
      noms.filter((n) => n.trait === null).map((n) => n.code),
      "noms sans trait",
    ).toEqual([]);
    expect(defautsDesNoms(noms, (await boiteDeLaScene(page)).width)).toEqual([]);
    const resultats = await new AxeBuilder({ page }).include(".atlas-haut").analyze();
    expect(resultats.violations.map((v) => v.id)).toEqual([]);
    const { href, nom } = await premierPays(page);
    await nom.click();
    await page.waitForURL(`**${href}`);
  });

  test(`globe (${code}) : axe ne trouve rien sur le globe vivant, au repos comme zoomé`, async ({ page }) => {
    await page.goto(accueil);
    await attendreScene(page, "pret");
    await attendreNoms(page);
    // Every rule of WCAG 2.2 AA, the size of the targets (2.5.8) and the contrasts (1.4.3, 1.4.11) among them.
    const regles = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
    const controler = async (quand: string) => {
      const lu = await new AxeBuilder({ page }).include(".atlas-haut").withTags(regles).analyze();
      expect(
        lu.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
        quand,
      ).toEqual([]);
    };
    await controler("au repos");
    const zone = page.locator(".scene");
    await zone.focus();
    for (let i = 0; i < 4; i += 1) await page.keyboard.press("+");
    await attendreImmobile(page);
    await controler("zoomé");
    // The scene is named, described, and says how to use it with the keyboard.
    await expect(zone).toHaveAttribute("role", "group");
    await expect(zone).toHaveAttribute("aria-label", mots.titre);
    await expect(zone).toHaveAttribute("aria-describedby", "scene-aide-clavier");
    await expect(page.locator("#scene-aide-clavier")).toHaveText(mots.aideClavier);
    await expect(page.locator(".scene nav.etiquettes")).toHaveAttribute("aria-label", mots.etiquettes);
  });
}

test("globe : la molette zoome sur la planète ; à côté d'elle, ou quand tout le globe est en vue, elle laisse la page défiler", async ({
  page,
}, info) => {
  test.skip(telephone(info), "la molette est un geste de l'ordinateur");
  await page.goto("/");
  await attendreScene(page, "pret");
  const p = await auMilieu(page);
  await page.mouse.move(p.x, p.y);
  await page.mouse.wheel(0, -400);
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 1).toBeGreaterThan(1.3);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  // The whole globe in view again: the wheel that goes down is the page's.
  await immobiliser(page, fr.globe.recentrer);
  await page.mouse.move(p.x, p.y);
  await page.mouse.wheel(0, 300);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  // Beside the planet, over the text, the wheel is never the globe's.
  await page.evaluate(() => window.scrollTo({ top: 200, behavior: "instant" }));
  const titre = (await page.locator(".atlas-definition").boundingBox())!;
  await page.mouse.move(titre.x + 40, titre.y + titre.height / 2);
  await page.mouse.wheel(0, -120);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(200);
  expect((await lireVue(page))?.zoom).toBe(1);
});

test("globe : la vue du repos est la même à l'arrivée, puis après une rotation, un zoom et « Recentrer » ; la France y est en vue", async ({
  page,
}) => {
  // On a runner without a graphics card every look at the page waits for a frame drawn in software: three times the time.
  test.slow();
  await page.goto("/");
  await attendreScene(page);
  test.skip(!(await scenePrete(page)), SANS_3D);
  const repos = await lireVue(page);
  expect(repos).toMatchObject({ ...REPOS, zoom: 1 });
  // The planet is the still image, at its place, on the nearest pixel of the screen: the server's circle is the camera's.
  const [scene, affiche] = [await boiteDeLaScene(page), await page.locator(".affiche").boundingBox()];
  expect(Math.abs((repos?.r ?? 0) - (affiche?.width ?? 0) / 2)).toBeLessThan(0.1);
  expect(Math.abs((repos?.cx ?? 0) + (scene?.x ?? 0) - (affiche?.x ?? 0) - (affiche?.width ?? 0) / 2)).toBeLessThan(
    0.51,
  );
  const france = await aLEcran(page, FRANCE.ly, FRANCE.lx);
  expect(france.x).toBeGreaterThan(0);
  expect(france.x).toBeLessThan(page.viewportSize()!.width);
  expect(france.y).toBeLessThan(page.viewportSize()!.height);
  await page.waitForTimeout(2500);
  expect(await lireVue(page), "le globe ne tourne pas de lui-même").toEqual(repos);
  // A turn of the globe and a zoom, with the keys (the same on a computer and on a phone).
  await page.locator(".scene").focus();
  for (let i = 0; i < 6; i += 1) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("+");
  await page.keyboard.press("+");
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 1).toBeGreaterThan(1.3);
  await expect.poll(async () => Math.abs(((await lireVue(page))?.lon ?? 0) - REPOS.lon)).toBeGreaterThan(5);
  await attendreImmobile(page);
  await page.getByRole("button", { name: fr.globe.recentrer }).click();
  await expect.poll(() => lireVue(page), { timeout: 10_000 }).toEqual(repos);
  // « Recentrer » while the globe still turns by its own momentum (a key just pressed): it comes to rest all the same.
  await page.locator(".scene").focus();
  for (let i = 0; i < 4; i += 1) await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(250);
  await page.getByRole("button", { name: fr.globe.recentrer }).click();
  await page.waitForTimeout(2500);
  expect(await lireVue(page)).toEqual(repos);
});

test("globe : à son zoom maximal, un double clic recentre le globe (il ne zoome pas dans le vide)", async ({
  page,
}, info) => {
  test.skip(telephone(info), "le double clic est un geste de l'ordinateur");
  await page.goto("/");
  await attendreScene(page);
  test.skip(!(await scenePrete(page)), SANS_3D);
  for (let i = 0; i < 8; i += 1) await page.getByRole("button", { name: fr.globe.zoomPlus }).click();
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 1, { timeout: 10_000 }).toBe(ZOOM_MAX);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await doubleClic(page, info, await auMilieu(page));
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 9, { timeout: 10_000 }).toBe(1);
});

/**
 * The Firefox of the workstation (WebDriver BiDi) sends two clicks of count 1 and never the dblclick event: it is sent by
 * hand after them, to the canvas, where a person's double click lands. The three go together: one waiting for the answer of
 * the one before would come after the delay that makes a click a single one.
 */
async function doubleClic(page: Page, info: TestInfo, { x, y }: { x: number; y: number }) {
  if (!info.project.name.startsWith("firefox")) return page.mouse.dblclick(x, y);
  await Promise.all([
    page.mouse.click(x, y),
    page.mouse.click(x, y),
    page.locator(".scene-toile").dispatchEvent("dblclick", { clientX: x, clientY: y, bubbles: true }),
  ]);
}

test("globe : tourné et zoomé, jamais un nom sur un autre, jamais un trait dans un nom, jamais un nom à moitié effacé", async ({
  page,
}) => {
  // Sixty looks at the living globe: 72 s of the 90 that `slow` gives, on a machine of the CI without a graphics card, and
  // more on a slower one.
  test.setTimeout(180_000);
  await page.goto("/");
  await attendreScene(page);
  test.skip(!(await scenePrete(page)), SANS_3D);
  const largeur = (await boiteDeLaScene(page)).width;
  await page.locator(".scene").focus();
  const vus = new Set<string>();
  // At rest, then a turn by the keys (a country goes behind the globe, another comes round), then the same turn zoomed: at
  // every look, whatever the names do.
  for (let i = 0; i < 60; i += 1) {
    if (i === 34) for (let j = 0; j < 4; j += 1) await page.keyboard.press("+");
    if (i >= 4) await page.keyboard.press(["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"][Math.floor(i / 8) % 4]!);
    const noms = await lireNoms(page);
    if (noms.length > 0) for (const d of defautsDesNoms(noms, largeur)) vus.add(d);
    const efface = await page
      .locator(`${NOMS}, .scene [data-pays] > *`)
      .evaluateAll((els) => els.filter((e) => !["0", "1"].includes(getComputedStyle(e).opacity)).length);
    if (efface > 0) vus.add(`${efface} à moitié effacé`);
    await page.waitForTimeout(40);
  }
  expect([...vus]).toEqual([]);
});

test("globe : un appui dans le ciel relâché ailleurs, un clic du milieu, une touche du navigateur : il reste comme il était", async ({
  page,
}, info) => {
  test.skip(telephone(info), "des gestes de la souris");
  await page.goto("/");
  await attendreScene(page);
  test.skip(!(await scenePrete(page)), SANS_3D);
  const repos = await lireVue(page);
  // The point that a country's line touches on the globe: the pointer there is on that country.
  const pied = (await page.locator(".scene [data-pays] .filet-pied").first().boundingBox())!;
  const milieu = { x: pied.x + pied.width / 2, y: pied.y + pied.height / 2 };
  const curseur = () => page.locator(".scene-toile").evaluate((e) => (e as HTMLElement).style.cursor);
  const { x, y, width } = await boiteDeLaScene(page);
  // In the sky, at the top right corner of the scene, then released on the page's header.
  await page.mouse.move(x + width - 12, y + 12);
  await page.mouse.down();
  await page.mouse.move(x + width - 40, 4, { steps: 4 });
  await page.mouse.up();
  await page.mouse.move(milieu.x + 3, milieu.y + 3);
  await page.mouse.move(milieu.x, milieu.y);
  await expect.poll(curseur, "le survol répond encore").toBe("pointer");
  await page.mouse.click(milieu.x, milieu.y, { button: "middle" });
  await page.locator(".scene").focus();
  await page.locator(".scene").evaluate((e) => {
    for (const touche of [
      { key: "+", ctrlKey: true },
      { key: "ArrowLeft", altKey: true },
      { key: "0", metaKey: true },
    ]) {
      const evenement = new KeyboardEvent("keydown", { ...touche, bubbles: true, cancelable: true });
      e.dispatchEvent(evenement);
      if (evenement.defaultPrevented) throw new Error(`${touche.key} prise à la page`);
    }
  });
  await page.waitForTimeout(500);
  expect(new URL(page.url()).pathname).toBe("/");
  expect(await lireVue(page)).toEqual(repos);
});

// The map is the heaviest thing the home page asks for: the page's own line of script asks for it as soon as the page is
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
    await attendreScene(page);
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
  await attendreScene(page);
  test.skip(!(await scenePrete(page)), SANS_3D);
  // On a view that is not the still image's.
  await page.locator(".scene").focus();
  for (let i = 0; i < 4; i += 1) await page.keyboard.press("ArrowRight");
  await attendreImmobile(page, 100);
  const scene = page.locator(".scene");
  const photo = async () => lirePng(await scene.screenshot());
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
    // Meanwhile the still image is back, with the globe at rest.
    const fixe = document.querySelector<HTMLElement>(".scene")?.dataset["dessin"];
    const rendue = evenement("webglcontextrestored");
    // The browser gives it back once the event of the loss is over.
    setTimeout(() => carte.restoreContext(), 50);
    await rendue;
    return fixe;
  });
  expect(vide, "l'extension WEBGL_lose_context, puis l'image fixe").toBe("non");
  await expect(scene).toHaveAttribute("data-dessin", "oui", { timeout: 15_000 });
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
    const [formes, points, troncons] = [prototype.drawElements, prototype.drawArrays, prototype.drawArraysInstanced];
    prototype.drawElements = function (...mots) {
      w.__dessins += 1;
      formes.apply(this, mots);
    };
    prototype.drawArrays = function (...mots) {
      w.__dessins += 1;
      points.apply(this, mots);
    };
    prototype.drawArraysInstanced = function (...mots) {
      w.__dessins += 1;
      troncons.apply(this, mots);
    };
  });
  await page.goto("/");
  await attendreScene(page);
  test.skip(!(await scenePrete(page)), SANS_3D);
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
  expect(arrivee, "la première image").toBeGreaterThan(0);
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
  await attendreScene(page);
  test.skip(!(await scenePrete(page)), SANS_3D);
  const blocs = async () => (await reperes(page)).filter((l) => !/scene-(pied|aide|outils)/.test(l));
  const avant = await blocs();
  // Turned first: the names come back with the still image, on the globe at rest.
  await page.locator(".scene").focus();
  for (let i = 0; i < 6; i += 1) await page.keyboard.press("ArrowRight");
  await attendreImmobile(page);
  await page.evaluate(() =>
    document
      .querySelector<HTMLCanvasElement>(".scene-toile")
      ?.getContext("webgl2")
      ?.getExtension("WEBGL_lose_context")
      ?.loseContext(),
  );
  await attendreScene(page, "repli");
  await expect(page.locator(".scene-toile")).toHaveCSS("visibility", "hidden");
  await expect(page.locator(".affiche")).toBeVisible();
  await expect(page.locator(".scene-aide")).toBeVisible();
  expect(await blocs()).toEqual(avant);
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
  await codeLance(page);
  const outils = (await page.locator(".scene-outils").boundingBox())!;
  const blocs = async () => (await reperes(page)).filter((l) => !/scene-pied/.test(l));
  const avant = await blocs();
  couper();
  await attendreScene(page, "repli");
  await expect(page.locator(".scene-outils")).toHaveCount(0);
  expect(await blocs()).toEqual(avant);
  // The sentence stands in the room the buttons had: no lower, over nothing that follows.
  const phrase = (await page.locator(".scene-aide").boundingBox())!;
  expect(phrase.y).toBeGreaterThanOrEqual(outils.y - 20);
  expect(phrase.y + phrase.height).toBeLessThanOrEqual(outils.y + outils.height + 1);
});

// Nothing moves by itself: neither the globe nor a name nor a line, by so much as a hundredth of a pixel, from the image of
// the server to the first movement of the reader.
for (const taille of [
  { nom: "1366 × 768", largeur: 1366, hauteur: 768 },
  { nom: "1920 × 1080", largeur: 1920, hauteur: 1080 },
  { nom: "téléphone", largeur: 0, hauteur: 0 },
]) {
  test(`globe (${taille.nom}) : au repos, ni le globe ni aucun nom ne bougent ; « Recentrer » les remet à leur place`, async ({
    page,
  }, info) => {
    test.skip((taille.largeur === 0) !== telephone(info), "une taille par appareil");
    test.slow();
    if (taille.largeur > 0) await page.setViewportSize({ width: taille.largeur, height: taille.hauteur });
    const lacher = await retenirLaCarte(page);
    await page.goto("/");
    await attendreNoms(page);
    const depart = await lireNoms(page);
    expect(depart.length).toBeGreaterThanOrEqual(3);
    // Every writing of a name's place is kept: a jump there and back between two looks would be seen too.
    await page.evaluate(() => {
      const w = window as unknown as { __ecrits: string[] };
      w.__ecrits = [];
      new MutationObserver((vus) => {
        for (const { target } of vus) {
          const li = (target as HTMLElement).closest<HTMLElement>("[data-pays]");
          const places =
            li && ["--x", "--y", "--c", "--px", "--py", "--dy"].filter((c) => li.style.getPropertyValue(c));
          if (places && places.length > 0) w.__ecrits.push(`${li.dataset["pays"]} : ${places.join(" ")}`);
        }
      }).observe(document.querySelector(".scene")!, { subtree: true, attributeFilter: ["style"] });
    });
    lacher();
    await attendreScene(page);
    test.skip(!(await scenePrete(page)), SANS_3D);
    await page.waitForTimeout(4000);
    expect(await lireVue(page)).toMatchObject({ ...REPOS, zoom: 1 });
    expect(await page.evaluate(() => (window as unknown as { __ecrits: string[] }).__ecrits)).toEqual([]);
    expect(ecartsEntre(depart, await lireNoms(page), 0.01)).toEqual([]);
    // A turn of the globe: the lines follow their countries. Then « Recentrer »: everything is back where it was.
    await page.locator(".scene").focus();
    for (let i = 0; i < 3; i += 1) await page.keyboard.press("ArrowRight");
    await attendreImmobile(page);
    expect(ecartsEntre(depart, await lireNoms(page), 4).join()).toMatch(/trait/);
    await page.getByRole("button", { name: fr.globe.recentrer }).click();
    await expect.poll(async () => ecartsEntre(depart, await lireNoms(page), 0.01), { timeout: 10_000 }).toEqual([]);
  });
}

// Light words are for the planet: they would not be seen on the page, where a phone writes the sentence, under the globe.
test("globe : la phrase qui dit comment le lire reste de l'encre de la page tant que la planète n'est pas dessous", async ({
  page,
}, info) => {
  await page.goto("/");
  await attendreScene(page);
  const phrase = page.locator(".scene + .releve-note");
  const couleur = () => phrase.evaluate((e) => getComputedStyle(e).color);
  const servie = await phrase.evaluate((e) => {
    const p = document.createElement("p");
    p.className = "releve-note";
    e.parentElement!.append(p);
    const c = getComputedStyle(p).color;
    p.remove();
    return c;
  });
  expect(await couleur()).toBe(servie);
  test.skip(!(await scenePrete(page)), SANS_3D);
  await page.locator(".scene").focus();
  for (let i = 0; i < 6; i += 1) await page.keyboard.press("+");
  await attendreImmobile(page);
  if (telephone(info)) expect(await couleur()).toBe(servie);
});

test("globe : « − », « + » et « Recentrer » sont des cibles de 44 px au moins", async ({ page }) => {
  await page.goto("/");
  await attendreScene(page);
  test.skip(!(await scenePrete(page)), SANS_3D);
  for (const nom of [fr.globe.zoomMoins, fr.globe.zoomPlus, fr.globe.recentrer]) {
    const b = (await page.getByRole("button", { name: nom }).boundingBox())!;
    expect(b.width, nom).toBeGreaterThanOrEqual(43.5);
    expect(b.height, nom).toBeGreaterThanOrEqual(43.5);
  }
});

test("globe : le pays survolé allume son nom et ne le redit pas ; un autre pays se dit dans la bulle", async ({
  page,
}, info) => {
  test.skip(telephone(info), "le survol est un geste de l'ordinateur");
  await page.goto("/");
  await attendreScene(page, "pret");
  await attendreNoms(page);
  const bulle = page.locator(".scene-bulle");
  const france = page.locator('.scene [data-pays="FR"] .etiquette-pays');
  const p = await aLEcran(page, FRANCE.ly, FRANCE.lx);
  const sur = await surLaToile(page, p.x, p.y);
  await page.mouse.move(sur.x, sur.y);
  await expect(france).toHaveAttribute("data-allume", "oui");
  await expect(bulle).toBeHidden();
  // Its name gone behind a turn of the globe... a name in the sky never leaves: the bubble is for a country without a name.
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('.scene [data-pays="FR"]')!.dataset["sur"] = "rien";
  });
  await page.mouse.move(sur.x + 1, sur.y);
  await expect(bulle).toBeVisible();
  await expect(bulle).toContainText("France");
  await expect(bulle).toContainText(fr.atlas.dansUE);
  // The pointer leaves the planet: nothing is said any more.
  const chiffre = (await page.locator(".chiffre-titre").boundingBox())!;
  await page.mouse.move(chiffre.x + 10, chiffre.y + 10);
  await expect(bulle).toBeHidden();
  await expect(france).toHaveAttribute("data-allume", "non");
});

test("globe : un clic sur un pays de la planète ouvre sa page, un double clic zoome sans jamais l'ouvrir", async ({
  page,
}, info) => {
  test.skip(telephone(info), "la souris est un geste de l'ordinateur");
  await page.goto("/");
  await attendreScene(page, "pret");
  const p = await aLEcran(page, FRANCE.ly, FRANCE.lx);
  const sur = await surLaToile(page, p.x, p.y);
  // A double click on it: the globe comes closer, its place stays under the pointer, no page opens.
  const lieu = async () => {
    const [vue, boite] = [await lireVue(page), await boiteDeLaScene(page)];
    return viser(sur.x - boite!.x, sur.y - boite!.y, vue!)!;
  };
  const avant = await lieu();
  await doubleClic(page, info, sur);
  await page.waitForTimeout(700);
  expect(new URL(page.url()).pathname).toBe("/");
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 1).toBeGreaterThan(1.5);
  await attendreImmobile(page);
  const apres = await lieu();
  expect(Math.hypot(apres.lat - avant.lat, apres.lon - avant.lon), "le lieu reste sous le pointeur").toBeLessThan(1);
  await immobiliser(page, fr.globe.recentrer);
  // A single click: the country's page, after the short wait that tells it from a double click.
  await page.mouse.click(sur.x, sur.y);
  await page.waitForURL("**/pays/france");
});

test("globe : glissée à la souris, la planète tourne ; à côté d'elle, rien ne tourne et le texte se sélectionne", async ({
  page,
}, info) => {
  test.skip(telephone(info), "la souris est un geste de l'ordinateur");
  await page.goto("/");
  await attendreScene(page, "pret");
  const p = await auMilieu(page);
  const repos = await lireVue(page);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x - 120, p.y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs(((await lireVue(page))?.lon ?? 0) - REPOS.lon)).toBeGreaterThan(5);
  await attendreImmobile(page);
  expect(new URL(page.url()).pathname, "un glissement n'ouvre aucune page").toBe("/");
  await immobiliser(page, fr.globe.recentrer);
  const phrase = (await page.locator(".atlas-definition").boundingBox())!;
  await page.mouse.move(phrase.x + 4, phrase.y + 10);
  await page.mouse.down();
  await page.mouse.move(phrase.x + 200, phrase.y + phrase.height - 6, { steps: 6 });
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()?.toString().length ?? 0)).toBeGreaterThan(10);
  expect(await lireVue(page)).toEqual(repos);
});

test("globe : le passage en anglais garde la vue, sans rien écrire dans le navigateur ni laisser de trace dans l'adresse", async ({
  page,
}, info) => {
  await page.goto("/");
  await attendreScene(page, "pret");
  await rienEcrit(page, "l'accueil français");
  await page.locator(".scene").focus();
  await page.keyboard.press("ArrowRight");
  for (let i = 0; i < 3; i += 1) await page.keyboard.press("+");
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 0).toBeGreaterThan(2);
  await attendreImmobile(page);
  const avant = await lireVue(page);
  await (await lienAutreLangue(page, info)).click();
  await page.waitForURL("**/en");
  await attendreScene(page, "pret");
  // The state travelled in the fragment, read once and removed: the address is clean again, nothing is stored.
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe("");
  const apres = await lireVue(page);
  expect(apres?.zoom).toBeCloseTo(avant?.zoom ?? 0, 1);
  expect(apres?.lat).toBeCloseTo(avant?.lat ?? 0, 0);
  expect(Math.abs((apres?.lon ?? 0) - (avant?.lon ?? 0))).toBeLessThan(1);
  await rienEcrit(page, "l'accueil anglais, la vue reprise");
  // A country's page and back: the globe is as it was left.
  const { href } = await premierPays(page);
  await page.locator(`.fiche a[href="${href}"]`).click();
  await page.waitForURL(`**${href}`);
  await rienEcrit(page, "la page d'un pays");
  await page.goBack();
  await attendreScene(page, "pret");
  const retrouvee = await lireVue(page);
  expect(retrouvee?.zoom).toBeCloseTo(apres?.zoom ?? 0, 1);
  expect(retrouvee?.lat).toBeCloseTo(apres?.lat ?? 0, 0);
  await rienEcrit(page, "le retour à l'accueil");
});

for (const { code, accueil, mots } of LANGUES) {
  test(`globe (${code}) : au retour d'une page, la vue gardée est reprise et l'ancienne image ne reste pas : un seul globe`, async ({
    page,
  }) => {
    await page.goto(accueil);
    await attendreScene(page, "pret");
    // Zoomed in, then to a country's page (the view and a small image of the globe go into the history).
    await page.locator(".scene").focus();
    for (let i = 0; i < 3; i += 1) await page.keyboard.press("+");
    await expect.poll(async () => (await lireVue(page))?.zoom ?? 0).toBeGreaterThan(2);
    await attendreImmobile(page);
    const { href } = await premierPays(page);
    await page.goto(href);
    await page.goBack();
    await attendreScene(page, "pret");
    expect((await lireVue(page))?.zoom ?? 0).toBeGreaterThan(2);
    // Once the live globe has drawn over it, the image of the previous page is gone: no second globe.
    await expect(page.locator(".scene-instantane")).toHaveCount(0);
    await expect(page.locator(".scene")).toHaveAttribute("data-reprise", "non");
    await page.getByRole("button", { name: mots.recentrer }).click();
    await expect.poll(async () => (await lireVue(page))?.zoom ?? 9).toBe(1);
    await expect(page.locator(".affiche")).toBeHidden();
    await expect(page.locator(".scene-toile")).toBeVisible();
  });
}

test("globe : à son zoom maximal, la molette qui monte rend la page, comme celle qui descend du globe entier", async ({
  page,
}, info) => {
  test.skip(telephone(info), "la molette est un geste de l'ordinateur");
  await page.goto("/");
  await attendreScene(page, "pret");
  await page.locator(".scene").focus();
  for (let i = 0; i < 8; i += 1) await page.keyboard.press("+");
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 0).toBe(ZOOM_MAX);
  // Two more presses change nothing: it is the nearest zoom.
  await page.keyboard.press("+");
  await page.waitForTimeout(300);
  expect((await lireVue(page))?.zoom).toBe(ZOOM_MAX);
  // The page is scrolled down a little, the mouse is still over the globe: the wheel that goes up scrolls the page up.
  await page.evaluate(() => window.scrollTo({ top: 200, behavior: "instant" }));
  const p = await auMilieu(page);
  await page.mouse.move(p.x, p.y);
  await page.mouse.wheel(0, -100);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(200);
  expect((await lireVue(page))?.zoom).toBe(ZOOM_MAX);
  // Between the two limits the wheel is the globe's: it zooms out and the page keeps its place.
  await page.waitForTimeout(500);
  const entre = await page.evaluate(() => scrollY);
  const q = await auMilieu(page);
  await page.mouse.move(q.x, q.y);
  await page.mouse.wheel(0, 200);
  await expect.poll(async () => (await lireVue(page))?.zoom ?? 99).toBeLessThan(ZOOM_MAX);
  expect(await page.evaluate(() => scrollY)).toBe(entre);
});

test("globe : l'image fixe et le globe vivant suivent la fenêtre quand elle change de taille", async ({
  page,
}, info) => {
  test.skip(telephone(info), "la fenêtre se règle à l'ordinateur");
  const tailles = [
    [1500, 700],
    [1100, 760],
    [900, 700],
    [2000, 1100],
  ] as const;
  for (const vivant of [false, true]) {
    // Without its map the still image stays, whatever began before.
    if (!vivant) await page.route("**/globe/carte.json", (route) => route.abort());
    else await page.unroute("**/globe/carte.json");
    await page.goto("/");
    await attendreScene(page, vivant ? "pret" : "repli");
    for (const [width, height] of tailles) {
      await page.setViewportSize({ width, height });
      await attendreNoms(page);
      const [scene, affiche] = [await boiteDeLaScene(page), (await page.locator(".affiche").boundingBox())!];
      const ou = `${vivant ? "vivant" : "fixe"}, ${width} × ${height}`;
      expect(defautsDesNoms(await lireNoms(page), scene.width), ou).toEqual([]);
      if (!vivant) continue;
      // The canvas follows its box, and the camera the place that the stylesheet gives to the planet.
      await expect
        .poll(async () => Math.round(2 * ((await lireVue(page))?.r ?? 0)), { message: ou })
        .toBe(Math.round(affiche.width));
    }
  }
});

test("globe : le texte des noms et des boutons vient du dictionnaire, dans les deux langues", async ({ page }) => {
  for (const { accueil, mots } of LANGUES) {
    await page.goto(accueil);
    await attendreScene(page, "pret");
    const nom = page.locator('.scene [data-pays="FR"] .etiquette-pays');
    const nombre = await nom.locator("b").innerText();
    expect(await nom.getAttribute("aria-label")).toBe(mots.etiquette("France", nombre));
    // The words that are read are in the name that is heard (WCAG 2.5.3).
    expect((await nom.innerText()).replace(/\s+/g, " ")).toContain(`France ${nombre}`);
    await expect(page.getByRole("button", { name: mots.zoomPlus })).toHaveText(mots.signeZoomPlus);
    await expect(page.getByRole("button", { name: mots.zoomMoins })).toHaveText(mots.signeZoomMoins);
  }
});

test.describe("un nom que l'on ne voit pas ne prend pas le focus", () => {
  /** The names that Tab stops on, and those among them that are not seen. */
  async function parcourir(page: Page, pas: number) {
    const atteints = new Set<string>();
    const caches = new Set<string>();
    for (let i = 0; i < pas; i += 1) {
      await page.keyboard.press("Tab");
      const actif = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e?.classList.contains("etiquette-pays")) return null;
        const vu = e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
        return { code: e.closest<HTMLElement>("[data-pays]")?.dataset["pays"] ?? "?", vu };
      });
      if (actif === null) continue;
      atteints.add(actif.code);
      if (!actif.vu) caches.add(actif.code);
    }
    return { atteints: [...atteints].sort(), caches: [...caches] };
  }

  for (const [quand, preparer] of [
    ["sans WebGL", (page: Page) => sansWebgl(page)],
    ["pendant que la 3D se charge", (page: Page) => page.route("**/globe/carte.json", () => new Promise(() => {}))],
    ["le globe vivant zoomé", () => Promise.resolve()],
  ] as const) {
    test(`${quand}, Tab s'arrête sur chaque nom que l'on voit, et sur aucun autre`, async ({ page, browserName }) => {
      test.skip(browserName === "webkit", "Safari ne met pas les liens dans l'ordre de Tab");
      await preparer(page);
      await page.goto("/");
      if (quand === "le globe vivant zoomé") {
        await attendreScene(page, "pret");
        await page.locator(".scene").focus();
        for (let i = 0; i < 4; i += 1) await page.keyboard.press("+");
        await page.keyboard.press("ArrowRight");
        await attendreImmobile(page);
      } else if (quand === "sans WebGL") await attendreScene(page, "repli");
      await attendreNoms(page);
      const vus = (await lireNoms(page)).map((n) => n.code).sort();
      const { atteints, caches } = await parcourir(page, 40);
      expect(caches).toEqual([]);
      expect(atteints).toEqual(vus);
    });
  }

  test.describe("sans JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("l'image fixe, ses noms et leurs traits sont là, comme avec le globe vivant", async ({
      page,
      context,
    }, info) => {
      // The Firefox of the workstation (WebDriver BiDi) keeps the scripts running when the context asks for none: the test
      // would then look at the live globe, not at the page without script.
      test.skip(info.project.name.startsWith("firefox"), "Firefox ne coupe pas les scripts par l'émulation");
      await page.goto("/");
      await expect(page.locator("body")).toHaveCSS("opacity", "1", { timeout: 1000 });
      await expect(page.locator(".affiche")).toBeVisible();
      const noms = page.locator(NOMS);
      expect(await noms.count()).toBeGreaterThanOrEqual(3);
      for (const nom of await noms.all()) await expect(nom).toBeVisible();
      expect(await page.locator(".fiche tbody a").count()).toBeGreaterThanOrEqual(1);
      expect(context.pages().length).toBe(1);
    });
  });

  test("les scripts bloqués, l'accueil se montre avec son globe et ses noms en moins de quatre secondes", async ({
    page,
  }) => {
    await page.route("**/*.js", (route) => route.abort());
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toHaveCSS("opacity", "1", { timeout: 3500 });
    await expect(page.locator(".affiche")).toBeVisible();
    const noms = await lireNoms(page);
    expect(noms.length).toBeGreaterThanOrEqual(3);
    expect(defautsDesNoms(noms, (await boiteDeLaScene(page)).width)).toEqual([]);
  });
});

test.describe("le globe arrive d'un coup", () => {
  /** What the page showed at three instants: the first image where it is visible, the 3D ready, its first image. */
  type Vu = { noms: number; affiche: string; toile: string; animations: number };
  type Arrivee = Record<"visible" | "pret" | "dessin", Vu | null>;
  const SONDE = `
    window.__arrivee = { visible: null, pret: null, dessin: null };
    const voit = (s) => {
      const css = getComputedStyle(document.querySelector(s));
      return css.visibility === "visible" && css.opacity === "1" ? "visible" : "hidden";
    };
    const lire = () => ({
      noms: [...document.querySelectorAll(".scene a.etiquette-pays")].filter((n) => n.checkVisibility({ visibilityProperty: true, opacityProperty: true })).length,
      affiche: voit(".affiche"),
      toile: voit(".scene-toile"),
      animations: document.getAnimations().filter((a) => a.playState === "running").length,
    });
    const voir = () => {
      const page = document.body;
      if (page && document.querySelector(".scene") && Number(getComputedStyle(page).opacity) === 1) {
        window.__arrivee.visible = lire();
        return;
      }
      requestAnimationFrame(voir);
    };
    document.addEventListener("DOMContentLoaded", () => {
      voir();
      const scene = document.querySelector(".scene");
      new MutationObserver(() => {
        if (scene.dataset.etat === "pret") window.__arrivee.pret ??= lire();
        if (scene.dataset.dessin === "oui") window.__arrivee.dessin ??= lire();
      }).observe(scene, { attributes: true, attributeFilter: ["data-etat", "data-dessin"] });
    });
  `;

  test("le chiffre, la recherche et le globe complet se montrent dans la même image ; la 3D le reprend entier au premier geste, sans fondu", async ({
    page,
  }) => {
    await page.addInitScript(SONDE);
    await page.goto("/");
    await attendreScene(page, "pret");
    await page.locator(".scene").focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator(".scene")).toHaveAttribute("data-dessin", "oui");
    const vu = await page.evaluate(() => (window as unknown as { __arrivee: Arrivee }).__arrivee);
    const noms = (await lireNoms(page)).length;
    expect(noms).toBeGreaterThanOrEqual(3);
    // The first image where the page shows: the still globe, all the names, nothing fading in.
    expect(vu.visible).toEqual({ noms, affiche: "visible", toile: "hidden", animations: 0 });
    // The 3D ready, nothing has changed.
    expect(vu.pret).toEqual(vu.visible);
    // The first image of the 3D: it takes the still image's place at once, the names unchanged.
    expect(vu.dessin).toEqual({ noms, affiche: "hidden", toile: "visible", animations: 0 });
    for (const selecteur of [".scene-toile", ".affiche", ".etiquette-pays"])
      await expect(page.locator(selecteur).first()).toHaveCSS("transition-duration", "0s");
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
});

test("globe : la zone sensible d'un nom fait 44 px de haut sans changer ce qu'on voit", async ({ page }) => {
  await sansWebgl(page);
  await page.goto("/");
  await attendreScene(page, "repli");
  // The lowest name has no other one under it.
  const boites = await Promise.all(
    (await page.locator(NOMS).all()).map(async (n) => ({ n, b: (await n.boundingBox())! })),
  );
  const { n: nom, b: boite } = boites.sort((a, b) => b.b.y - a.b.y)[0]!;
  expect(boite.height).toBeLessThan(30);
  const touche = (y: number) =>
    nom.evaluate(
      (el, [x, py]) => document.elementFromPoint(x as number, py as number)?.closest("a.etiquette-pays") === el,
      [boite.x + boite.width / 2, y],
    );
  expect(await touche(boite.y + boite.height + 9)).toBe(true);
  expect(await touche(boite.y - 9)).toBe(true);
  expect(await touche(boite.y + boite.height + 30)).toBe(false);
});

test("globe : au téléphone, la planète va jusqu'au dernier pixel de l'écran, aussi quand un point en vaut deux et demi", async ({
  browser,
}, info) => {
  test.skip(info.project.name !== "desktop", "la densité est posée ici");
  for (const deviceScaleFactor of [2.5, 2.625, 3]) {
    const contexte = await browser.newContext({ viewport: { width: 432, height: 960 }, deviceScaleFactor });
    const page = await contexte.newPage();
    await page.goto(info.project.use.baseURL ?? "/");
    await attendreScene(page);
    const { r, cy } = await page.locator(".affiche").evaluate((e) => {
      const b = e.getBoundingClientRect();
      return { r: b.width / 2, cy: b.top + window.scrollY + b.height / 2 };
    });
    // A row of pixels where the planet is wider than the screen: its first and its last pixels are those beside them.
    const image = lirePng(
      await page.screenshot({ clip: { x: 0, y: Math.round(cy - r * 0.2), width: 432, height: 2 }, fullPage: true }),
    );
    const rouge = (x: number) => image.pixels[x * 4]!;
    for (const [bord, voisin] of [
      [0, 3],
      [image.largeur - 1, image.largeur - 4],
    ] as const)
      expect(Math.abs(rouge(bord) - rouge(voisin)), `densité ${deviceScaleFactor}, pixel ${bord}`).toBeLessThan(12);
    const [contenu, ecran] = await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement;
      return [scrollWidth, clientWidth] as const;
    });
    expect(contenu, "aucun défilement de côté").toBeLessThanOrEqual(ecran);
    await contexte.close();
  }
});
