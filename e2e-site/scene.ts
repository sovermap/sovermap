import { expect, type Page } from "@playwright/test";
import { traverse, type Boite, type Point } from "../components/globe/vue";

/** The view of the live globe (`__sovermap3d`, exposed for the tests): its place on the ground, and on the screen. */
export type VueLue = { lat: number; lon: number; zoom: number; d: number; cx: number; cy: number; r: number };

export const lireVue = (page: Page): Promise<VueLue | null> =>
  page.evaluate(() => {
    const globe = (window as unknown as { __sovermap3d?: { vue: () => VueLue } }).__sovermap3d;
    return globe ? globe.vue() : null;
  });

/** The scene is settled: its state is no longer « attente » (the live globe is ready, or the still one stays). */
export async function attendreScene(page: Page, attendu: "pret" | "repli" | RegExp = /^(pret|repli)$/): Promise<void> {
  await expect(page.locator(".scene")).toHaveAttribute("data-etat", attendu, { timeout: 20_000 });
}

export const scenePrete = async (page: Page): Promise<boolean> =>
  (await page.locator(".scene").getAttribute("data-etat")) === "pret";

/**
 * Waits until the page shows what a visitor reads: its fonts are there, nothing moves in the scene, every name that can be
 * seen is whole. For 5 seconds at most, then it fails and says what it saw. A page without a scene returns at once.
 */
export async function attendreNoms(page: Page, delai = 5000): Promise<void> {
  try {
    await page.waitForFunction(
      () => {
        const scene = document.querySelector(".scene");
        if (!scene) return true;
        if (document.fonts.status !== "loaded") return false;
        if (scene.getAnimations({ subtree: true }).some((a) => a.playState === "running")) return false;
        const vus = [...scene.querySelectorAll<HTMLElement>(".etiquette-pays")].filter(
          (n) => getComputedStyle(n).visibility === "visible",
        );
        return vus.length > 0 && vus.every((n) => n.checkVisibility({ opacityProperty: true }));
      },
      undefined,
      { timeout: delai },
    );
  } catch (erreur) {
    const vu = await page
      .evaluate(() => ({
        polices: document.fonts.status,
        etat: document.querySelector(".scene")?.getAttribute("data-etat") ?? null,
        noms: [...document.querySelectorAll<HTMLElement>("[data-pays]")].map(
          (n) => `${n.dataset["pays"]}:${n.dataset["sur"]}`,
        ),
      }))
      .catch(() => null);
    throw new Error(`les noms du globe ne sont pas là en ${delai} ms : ${JSON.stringify(vu)} (${String(erreur)})`);
  }
}

/** The inside of the scene in the window: on a phone its border is a pixel out of the screen on each side (globals.css). */
export const boiteDeLaScene = (page: Page): Promise<{ x: number; y: number; width: number; height: number }> =>
  page.locator(".scene").evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { x: r.left + e.clientLeft, y: r.top + e.clientTop, width: e.clientWidth, height: e.clientHeight };
  });

/** A name that is seen: its words' box and its line, in the box of the scene; the line is null when there is none. */
export type NomVu = { code: string; sur: string; boite: Boite; trait: { tete: Point; pied: Point } | null };

/** Read on the page as it is drawn, whoever placed the names: the server's stylesheet or the live globe. */
export const lireNoms = (page: Page): Promise<NomVu[]> =>
  page.locator(".scene [data-pays]").evaluateAll((els) => {
    const cadre = document.querySelector(".scene")!;
    const { x, y } = cadre.getBoundingClientRect();
    const scene = { x: x + cadre.clientLeft, y: y + cadre.clientTop };
    return els.flatMap((li): NomVu[] => {
      const nom = li.querySelector<HTMLElement>(".etiquette-pays");
      if (!nom || getComputedStyle(nom).visibility !== "visible") return [];
      const mots = document.createRange();
      mots.selectNodeContents(nom);
      const b = mots.getBoundingClientRect();
      const filet = li.querySelector(":scope > .filet");
      const s = filet && getComputedStyle(filet);
      let trait: NomVu["trait"] = null;
      if (s && s.display !== "none") {
        // An upright box leant by a skew: its top is fixed, its foot moves aside by its height times the skew.
        const [x, y, h] = [parseFloat(s.left) + 0.5, parseFloat(s.top), parseFloat(s.height)];
        trait = { tete: { x, y }, pied: { x: x + h * new DOMMatrixReadOnly(s.transform).m21, y: y + h } };
      }
      return [
        {
          code: (li as HTMLElement).dataset["pays"] ?? "",
          sur: (li as HTMLElement).dataset["sur"] ?? "ciel",
          boite: { x: b.x - scene.x, y: b.y - scene.y, w: b.width, h: b.height },
          trait,
        },
      ];
    });
  });

/** What is wrong with these names: one on another, a line in a name, a name cut by the edge of the scene. */
export function defautsDesNoms(noms: readonly NomVu[], largeur: number): string[] {
  const dits: string[] = [];
  if (noms.length === 0) dits.push("aucun nom");
  for (const [i, a] of noms.entries()) {
    const p = a.boite;
    if (p.x < 0 || p.x + p.w > largeur || p.y < 0) dits.push(`${a.code} sort de la page`);
    for (const { code, boite: q } of noms.slice(i + 1))
      if (p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h - 2 && q.y < p.y + p.h - 2)
        dits.push(`${a.code} et ${code} se recouvrent`);
    if (a.trait === null) continue;
    for (const b of noms) {
      // The line starts beside its own name, or under it: only its first pixel may be on the edge of the words.
      if (traverse(a.trait.tete, a.trait.pied, b.boite, b.code === a.code ? -4 : 0))
        dits.push(`le trait de ${a.code} passe dans ${b.code}`);
    }
  }
  return dits;
}

/**
 * Puts the scene and the globe at rest on whole pixels of the page. A real screen puts both pictures on its own pixels, whatever
 * its density; the emulated ones put them on the page's, and the two would be half a pixel apart for a reason that no
 * visitor has.
 */
export const calerLaScene = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const scene = document.querySelector<HTMLElement>(".scene")!;
    const affiche = document.querySelector(".affiche")!.getBoundingClientRect();
    const [r, x, y] = [affiche.width / 2, affiche.left, affiche.top].map(Math.round) as [number, number, number];
    const haut = scene.getBoundingClientRect().top;
    scene.style.marginTop = `${parseFloat(getComputedStyle(scene).marginTop) + Math.round(haut) - haut}px`;
    const coin = scene.getBoundingClientRect();
    scene.style.setProperty("--r", `${r}px`);
    scene.style.setProperty("--cx", `${x + r - coin.left - scene.clientLeft}px`);
    scene.style.setProperty("--cy", `${y + r - Math.round(coin.top)}px`);
  });

/** A browser without WebGL 2: the still globe stays. */
export async function sansWebgl(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const natif = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...reste: unknown[]) {
      return type === "webgl2" ? null : (natif as (...a: unknown[]) => unknown).call(this, type, ...reste);
    } as unknown as typeof natif;
  });
}

/** Holds the map of the globe back: the page keeps its still image until the function that is returned lets it go. */
export async function retenirLaCarte(page: Page): Promise<() => void> {
  let lacher = () => {};
  const tenue = new Promise<void>((fin) => (lacher = fin));
  await page.route("**/globe/carte.json", async (route) => {
    await tenue;
    await route.continue();
  });
  return () => lacher();
}
