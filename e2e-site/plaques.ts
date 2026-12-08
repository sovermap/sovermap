import type { Page } from "@playwright/test";

/**
 * Waits until the plates of the globe are settled, so that axe measures what a visitor reads. A plate is whole or absent
 * as it arrives; while the live globe turns, a plate whose country goes behind it fades for 200 ms: axe would read a
 * half-faded plate as a low contrast, a state nobody reads.
 *
 * It waits, for 5 seconds at most (then fails, saying what it saw, never a wait without end), until the fonts are there,
 * every plate is placed (`data-visible` is written), no animation or transition runs in the scene, the labels' container
 * has its full opacity and so has every plate that can be seen. A page without a scene (or without plates) returns at once.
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
