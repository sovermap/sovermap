import { expect, type Page, test } from "@playwright/test";
import { en } from "../lib/i18n/en";
import { fr } from "../lib/i18n/fr";
import { attendreNoms, attendreScene, scenePrete } from "./scene";

// « − », « + » and « Recentrer »: in one order, the same for the globe and for the territories' map. Those of the map are centred
// under it, within 2 px; those of the globe are on one row at the right edge of the page's text, on the planet on a computer and
// just under it on a phone, in the first screen, from the smallest phone to the widest. On the made-up
// published state of scripts/donnees-essai.ts, door and indexing open.

const TAILLES = [
  { largeur: 360, hauteur: 740 },
  { largeur: 393, hauteur: 852 },
  { largeur: 432, hauteur: 800 },
  { largeur: 1366, hauteur: 768 },
  { largeur: 1707, hauteur: 800 },
  { largeur: 1920, hauteur: 1080 },
] as const;

/** The horizontal centre of a group of boxes, and of the one they stand under. */
async function centres(page: Page, boutons: string, sous: string) {
  return page.evaluate(
    ([lesBoutons, laBoite]) => {
      const caisses = [...document.querySelectorAll<HTMLElement>(lesBoutons!)]
        .filter((b) => getComputedStyle(b).display !== "none")
        .map((b) => b.getBoundingClientRect());
      const boite = document.querySelector(laBoite!)?.getBoundingClientRect();
      if (caisses.length === 0 || boite === undefined) return null;
      const gauche = Math.min(...caisses.map((c) => c.left));
      const droite = Math.max(...caisses.map((c) => c.right));
      return {
        groupe: (gauche + droite) / 2,
        boite: boite.left + boite.width / 2,
        nombre: caisses.length,
        // Row by row, left to right: the order the eye reads.
        lecture: [...document.querySelectorAll<HTMLElement>(lesBoutons!)].map((b) => b.textContent?.trim() ?? ""),
      };
    },
    [boutons, sous],
  );
}

for (const accueil of ["/", "/en"] as const) {
  for (const t of TAILLES) {
    test(`commandes : au globe de ${accueil}, « − », « + », « Recentrer », sur une ligne, au bord droit de la page à ${t.largeur} px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: t.largeur, height: t.hauteur });
      await page.goto(accueil);
      await attendreScene(page);
      // Without WebGL 2 the scene stays an image and has no commands.
      test.skip(!(await scenePrete(page)), "pas de WebGL 2 sur ce poste : l'image fixe n'a pas de commandes");
      await attendreNoms(page);
      // The made-up state is old: the notice « données en retard » takes a few lines that a day on time does not have.
      await page.evaluate(() => document.querySelector(".fraicheur-retard")?.remove());
      const m = await page.evaluate(() => {
        const cadre = (e: Element) => e.getBoundingClientRect();
        const boutons = [...document.querySelectorAll<HTMLElement>(".scene-outils .bouton")];
        const terre = cadre(document.querySelector(".affiche")!);
        const [x, y, r] = [terre.x + terre.width / 2, terre.y + terre.height / 2, terre.width / 2];
        return {
          lecture: boutons.map((b) => b.textContent?.trim() ?? ""),
          rangs: new Set(boutons.map((b) => Math.round(cadre(b).top))).size,
          droite: Math.max(...boutons.map((b) => cadre(b).right)),
          bas: Math.max(...boutons.map((b) => cadre(b).bottom)),
          // The page's own right edge: the one of the list under the first screen.
          bord: cadre(document.querySelector(".entrees-liste")!).right,
          surLaTerre: boutons.every((b) => {
            const c = cadre(b);
            return [c.left, c.right].every((bx) => [c.top, c.bottom].every((by) => Math.hypot(bx - x, by - y) < r));
          }),
        };
      });
      expect(m.lecture).toEqual(["−", "+", accueil === "/" ? fr.globe.recentrer : en.globe.recentrer]);
      expect(m.rangs, "une seule ligne").toBe(1);
      expect(
        Math.abs(m.droite - m.bord),
        `bord droit des boutons ${m.droite}, de la page ${m.bord}`,
      ).toBeLessThanOrEqual(2);
      expect(m.bas, "dans le premier écran").toBeLessThanOrEqual(t.hauteur);
      if (t.largeur >= 992) expect(m.surLaTerre, "sur la planète, en entier").toBe(true);
    });
  }
}

for (const adresse of ["/territoires", "/en/territoires"] as const) {
  for (const t of TAILLES) {
    test(`commandes : sous la carte de ${adresse}, « − », « + », « Recentrer », centrés à 2 px près à ${t.largeur} px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: t.largeur, height: t.hauteur });
      await page.goto(adresse);
      await expect(page.locator(".carte-descente")).toHaveAttribute("data-pret", "oui");
      const m = await centres(page, ".carte-outils .bouton", ".carte-cadre");
      expect(m, "la carte a ses boutons").not.toBeNull();
      expect(m?.nombre).toBe(3);
      expect(m?.lecture.slice(0, 2)).toEqual(["−", "+"]);
      expect(
        Math.abs((m?.groupe ?? 0) - (m?.boite ?? 1000)),
        `centre du groupe ${m?.groupe}, centre de la carte ${m?.boite}`,
      ).toBeLessThanOrEqual(2);
    });
  }
}
