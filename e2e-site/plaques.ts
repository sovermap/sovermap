import type { Page } from "@playwright/test";

/**
 * Waits until the plates of the globe have arrived, so that axe measures what a visitor reads. The plates come in with a
 * fade (the scene's labels, 900 ms after 400 ms from the first paint, then 200 ms for a plate when it is placed on the
 * scene): axe reads a half-faded plate at 3.7:1 or less (2.2:1 at 0.4, 1.45:1 at 0.2), a state nobody reads, which a slower
 * machine (the CI) meets when the test goes straight from the load to axe.
 *
 * It waits, for 5 seconds at most (then fails, saying what it saw, never a wait without end), until the fonts are there,
 * every plate is placed (`data-visible` is written), no animation or transition runs in the scene, the labels' container
 * has its full opacity and, while the scene is the static one, so has every plate that can be seen. In the live scene a
 * plate near the edge of the globe has the opacity of the country going behind it: it is the globe's own fade, not an
 * arrival, and it is left alone. A page without a scene (or without plates) returns at once.
 */
export async function attendrePlaques(page: Page, delai = 5000): Promise<void> {
  try {
    await page.waitForFunction(
      () => {
        const scene = document.querySelector(".scene");
        if (!scene) return true;
        const plaques = [...scene.querySelectorAll<HTMLElement>(".etiquette-pays")];
        if (plaques.length === 0) return true;
        if (document.fonts.status !== "loaded") return false;
        if (plaques.some((p) => p.dataset["visible"] === undefined)) return false;
        if (scene.getAnimations({ subtree: true }).some((a) => a.playState === "running")) return false;
        const conteneur = scene.querySelector<HTMLElement>(".etiquettes");
        if (conteneur && Number(getComputedStyle(conteneur).opacity) !== 1) return false;
        if (scene.getAttribute("data-etat") === "pret") return true;
        return plaques
          .filter((p) => p.dataset["visible"] === "oui" && getComputedStyle(p).visibility === "visible")
          .every((p) => Number(getComputedStyle(p).opacity) === 1);
      },
      undefined,
      { timeout: delai },
    );
  } catch (erreur) {
    const vu = await page
      .evaluate(() => ({
        polices: document.fonts.status,
        etat: document.querySelector(".scene")?.getAttribute("data-etat") ?? null,
        conteneur: Number(getComputedStyle(document.querySelector(".scene .etiquettes") ?? document.body).opacity),
        animations: (document.querySelector(".scene")?.getAnimations({ subtree: true }) ?? []).map((a) => a.playState),
        plaques: [...document.querySelectorAll<HTMLElement>(".etiquette-pays")].map(
          (p) => `${p.dataset["code"]}:${p.dataset["visible"]}:${getComputedStyle(p).opacity}`,
        ),
      }))
      .catch(() => null);
    throw new Error(`les plaques de la scène ne sont pas arrivées en ${delai} ms : ${JSON.stringify(vu)} (${String(erreur)})`);
  }
}
