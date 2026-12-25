// The first screen of the home page at every size, in both languages: no name on another, no line in a name, the sentence that
// says how to read the globe over the names, nothing out of the page; the text on the left never on the planet. Read on the
// page as the server writes it, before the live globe (which moves nothing: globe.spec.ts). The rule that places the names
// is tried on other data in tests/globe-noms.test.ts.
import { expect, test } from "@playwright/test";
import { telephone } from "./appareil";
import { attendreNoms, defautsDesNoms, lireNoms } from "./scene";

const TAILLES = [
  [360, 740],
  [384, 832],
  [412, 915],
  [432, 960],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1366, 768],
  [1536, 864],
  [1707, 800],
  [1920, 1080],
  [2560, 1440],
] as const;

for (const accueil of ["/", "/en"] as const) {
  for (const [width, height] of TAILLES) {
    test(`noms du globe : ${accueil} à ${width} × ${height}, chacun à sa place, sous la phrase, rien hors de la page`, async ({
      page,
    }, info) => {
      test.skip(telephone(info) !== width < 992, "une taille par appareil");
      await page.setViewportSize({ width, height });
      await page.route("**/globe/carte.json", () => new Promise(() => {}));
      await page.goto(accueil);
      await attendreNoms(page);
      const noms = await lireNoms(page);
      expect(noms.length).toBeGreaterThanOrEqual(3);
      expect(defautsDesNoms(noms, width)).toEqual([]);
      expect(noms.filter((n) => n.trait === null)).toEqual([]);
      const m = await page.evaluate(() => {
        const scene = document.querySelector(".scene")!.getBoundingClientRect();
        const mots = (s: string) => {
          const r = document.createRange();
          r.selectNodeContents(document.querySelector(s)!);
          const b = r.getBoundingClientRect();
          return {
            gauche: b.left - scene.x,
            droite: b.right - scene.x,
            haut: b.top - scene.y,
            bas: b.bottom - scene.y,
          };
        };
        const terre = document.querySelector(".affiche")!.getBoundingClientRect();
        return {
          phrase: mots(".scene + .releve-note"),
          textes: [".question", ".chiffre-titre", ".atlas-definition", ".atlas-voisins", ".demarche"].map(mots),
          terre: {
            x: terre.x - scene.x + terre.width / 2,
            y: terre.y - scene.y + terre.height / 2,
            r: terre.width / 2,
          },
          defile: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      expect(m.defile, "défilement en travers").toBeLessThanOrEqual(0);
      expect(m.phrase.gauche).toBeGreaterThanOrEqual(0);
      expect(m.phrase.droite).toBeLessThanOrEqual(width);
      for (const n of noms) {
        // On a computer the sentence is over the names; on a phone, between the globe and its keys.
        if (width >= 992) expect(n.boite.y, `${n.code} sous la phrase`).toBeGreaterThanOrEqual(m.phrase.bas - 2);
        else expect(n.boite.y + n.boite.h, `${n.code} au-dessus de la phrase`).toBeLessThan(m.phrase.haut);
        // Its foot is on the planet, its words are in the sky.
        expect(Math.hypot(n.trait!.pied.x - m.terre.x, n.trait!.pied.y - m.terre.y), n.code).toBeLessThan(m.terre.r);
        for (const x of [n.boite.x, n.boite.x + n.boite.w])
          expect(Math.hypot(x - m.terre.x, n.boite.y + n.boite.h - 4 - m.terre.y), n.code).toBeGreaterThan(m.terre.r);
      }
      if (width < 992) return;
      // On a computer the planet is beside the text, never under it.
      for (const t of m.textes) {
        const dy = Math.min(Math.max(m.terre.y, t.haut), t.bas) - m.terre.y;
        expect(Math.hypot(t.droite - m.terre.x, dy), JSON.stringify(t)).toBeGreaterThan(m.terre.r);
      }
    });
  }
}
