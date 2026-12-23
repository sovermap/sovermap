import { expect, type Page, test } from "@playwright/test";
import { attendrePlaques } from "./plaques";

// « − », « + » et « Recentrer »: in one order, « − », « + », « Recentrer », the same under the
// globe and under the territories' map, and centred under what they drive: the centre of the group of buttons is the centre
// of the globe's square (of the map's frame), within 2 px, from the smallest phone to the widest screen. On the made-up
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
    test(`commandes : sous le globe de ${accueil}, « − », « + », « Recentrer », centrés à 2 px près à ${t.largeur} px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: t.largeur, height: t.hauteur });
      await page.goto(accueil);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator(".scene")).toHaveAttribute("data-etat", /pret|repli/, { timeout: 20_000 });
      // Without WebGL 2 the scene stays an image and has no commands to centre.
      test.skip(
        (await page.locator(".scene").getAttribute("data-etat")) === "repli",
        "pas de WebGL 2 sur ce poste : l'image fixe n'a pas de commandes",
      );
      await attendrePlaques(page);
      const m = await centres(page, ".scene-outils .bouton", ".atlas-globe .scene");
      expect(m, "le globe a ses boutons").not.toBeNull();
      expect(m?.nombre).toBe(3);
      expect(m?.lecture.slice(0, 2)).toEqual(["−", "+"]);
      expect(
        Math.abs((m?.groupe ?? 0) - (m?.boite ?? 1000)),
        `centre du groupe ${m?.groupe}, centre du globe ${m?.boite}`,
      ).toBeLessThanOrEqual(2);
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
