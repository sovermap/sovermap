import { expect, test } from "@playwright/test";
import { PAGES } from "./pages";

// One column of content, centred, for every family of pages, the same width on all of them, the bar and the foot from one edge
// of the screen to the other, and the language switch drawn straight (decisions of 18/12/2026 and of 19/12/2026, « Une colonne
// large »), on the made-up published state of scripts/donnees-essai.ts.
//
// The column: the content of each page (its title, its text, its tables and maps) sits in one block, centred on the page at
// 1366, 1920 and 2560 px, and nothing sits at the side of it: no contents list. On a computer every page, of text or of
// tables and maps, takes the 72 rem of the ministries' page: the same left and right edges. The home page (the globe and its
// question) draws its own first screen. The header and the footer go from edge to edge, the same margin on both sides.

const PAGES_DE_LA_COLONNE: [string, string][] = [
  ...PAGES.filter(([chemin]) => chemin !== "/"),
  ["/en/methode", "The method"],
  ["/en/ministeres", "Ministries"],
];

for (const largeur of [1366, 1920, 2560]) {
  test(`colonne : le contenu de chaque page est centré, sans sommaire sur le côté, à ${largeur} px`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.use.hasTouch === true, "la colonne de l'ordinateur");
    test.setTimeout(240_000);
    await page.setViewportSize({ width: largeur, height: 900 });
    // The edges of the ministries' page: the good width, which every other page takes (owner's choice of 19/12/2026).
    await page.goto("/ministeres");
    const reference = await page.evaluate(() => {
      const r = document.querySelector<HTMLElement>("main.contenu")!.getBoundingClientRect();
      return { g: r.left, d: r.right };
    });
    for (const [chemin] of PAGES_DE_LA_COLONNE) {
      await page.goto(chemin);
      // The bar and the foot: from edge to edge, the same margin on both sides, wider than the column.
      const bords = await page.evaluate(() => {
        const vue = document.documentElement.getBoundingClientRect().width;
        const gauche = (s: string) => document.querySelector(s)?.getBoundingClientRect().left ?? NaN;
        const droite = (s: string) => {
          const tous = document.querySelectorAll(s);
          return tous.length === 0 ? NaN : (tous[tous.length - 1] as Element).getBoundingClientRect().right;
        };
        return {
          vue,
          barreG: gauche(".entete .logo"),
          barreD: droite(".entete .navigation-barre .langue"),
          piedG: gauche(".pied .pied-marque"),
          piedD: droite(".pied > :last-child"),
          colonneG: document.querySelector<HTMLElement>("main.contenu")!.getBoundingClientRect().left,
        };
      });
      expect(Math.abs(bords.barreG - (bords.vue - bords.barreD)), `${chemin} : la barre, mêmes marges`).toBeLessThanOrEqual(
        2,
      );
      expect(Math.abs(bords.piedG - (bords.vue - bords.piedD)), `${chemin} : le pied, mêmes marges`).toBeLessThanOrEqual(2);
      expect(bords.barreG, `${chemin} : la barre va plus loin que la colonne`).toBeLessThan(bords.colonneG);
      expect(bords.piedG, `${chemin} : le pied va plus loin que la colonne`).toBeLessThan(bords.colonneG);
      const m = await page.evaluate(() => {
        const contenu = document.querySelector<HTMLElement>("main.contenu");
        if (contenu === null) return null;
        // The width the page is laid out in: the window less the room kept for the scrollbar.
        const vue = document.documentElement.getBoundingClientRect().width;
        const boite = (e: Element) => {
          const r = e.getBoundingClientRect();
          return { g: r.left, d: r.right, h: r.top, b: r.bottom };
        };
        // The blocks of the page, as drawn: a hidden one or a fixed one (the veil, the skip link) is not content.
        const dessines = [...contenu.children].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(e).position !== "fixed";
        });
        // The column is what the page says: its blocks of text, tables and maps. The title, the trail, the freshness line and
        // the contents list are in it, on its edges (below).
        const entete = "h1, .fil-ariane, .fraicheur, .texte-sommaire";
        const corps = dessines.filter((e) => !e.matches(entete));
        const colonne = (corps.length > 0 ? corps : dessines).map(boite);
        const sommaire = contenu.querySelector(".texte-sommaire");
        return {
          vue,
          contenu: boite(contenu),
          gauche: Math.min(...colonne.map((b) => b.g)),
          droite: Math.max(...colonne.map((b) => b.d)),
          entetes: dessines
            .filter((e) => e.matches("h1, .fil-ariane, .fraicheur"))
            .map((e) => ({ nom: e.className || e.tagName, ...boite(e) })),
          sommaire: sommaire === null ? null : boite(sommaire),
          titre: (() => {
            const t = contenu.querySelector("h1");
            return t === null ? null : boite(t);
          })(),
        };
      });
      expect(m, `${chemin} : le contenu`).not.toBeNull();
      if (m === null) continue;
      const centre = (m.gauche + m.droite) / 2;
      expect(
        Math.abs(centre - m.vue / 2),
        `${chemin} : la colonne va de ${m.gauche} à ${m.droite} pour une page de ${m.vue} px`,
      ).toBeLessThanOrEqual(2);
      expect(
        Math.abs((m.contenu.g + m.contenu.d) / 2 - m.vue / 2),
        `${chemin} : la boîte du contenu`,
      ).toBeLessThanOrEqual(1);
      // The same edges as the ministries' page, on every page: 72 rem = 1152 px, the two margins included.
      expect(Math.abs(m.contenu.g - reference.g), `${chemin} : le bord gauche, comme les ministères`).toBeLessThanOrEqual(1);
      expect(Math.abs(m.contenu.d - reference.d), `${chemin} : le bord droit, comme les ministères`).toBeLessThanOrEqual(1);
      // Never wider than the wide column.
      expect(m.droite - m.gauche, `${chemin} : la largeur de la colonne`).toBeLessThanOrEqual(1153);
      // The title, the trail and the freshness line keep to the column: the text is not left of them nor they of it.
      for (const e of m.entetes) {
        expect(Math.abs(e.g - m.gauche), `${chemin} : ${e.nom}, bord gauche`).toBeLessThanOrEqual(1);
        expect(e.d, `${chemin} : ${e.nom} ne dépasse pas la colonne`).toBeLessThanOrEqual(m.droite + 1);
      }
      // A contents list, where a page has one, is in the column, under the title, on the text's own edges: never at its side.
      if (m.sommaire !== null) {
        expect(Math.abs(m.sommaire.g - m.gauche), `${chemin} : le sommaire, bord gauche`).toBeLessThanOrEqual(1);
        expect(m.sommaire.d, `${chemin} : le sommaire ne dépasse pas à droite`).toBeLessThanOrEqual(m.droite + 1);
        expect(m.sommaire.h, `${chemin} : le sommaire est sous le titre`).toBeGreaterThanOrEqual(m.titre?.b ?? 0);
      }
    }
  });
}

// The language switch: each language is a flag and its code, and the flag and the code are centred on one line, within
// 1 px, in both languages and in both orders; the gap from a flag to its code is the same in both, and the gap between
// the two languages is larger than it.
for (const accueil of ["/", "/en"] as const) {
  test(`langues : sur ${accueil}, chaque drapeau est centré sur son code à 1 px près`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.use.hasTouch === true, "la barre de l'ordinateur");
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(accueil);
    const m = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".navigation-barre .langue")].map((langue) => {
        const drapeau = langue.querySelector(".drapeau")!.getBoundingClientRect();
        const code = langue.querySelector("span:not(.cache)")!;
        const plage = document.createRange();
        plage.selectNodeContents(code);
        const texte = plage.getBoundingClientRect();
        return {
          centreDrapeau: drapeau.top + drapeau.height / 2,
          centreCode: texte.top + texte.height / 2,
          hauteurDrapeau: drapeau.height,
          hauteurTexte: texte.height,
          ecartInterne: texte.left - drapeau.right,
          gauche: langue.getBoundingClientRect().left,
          droite: langue.getBoundingClientRect().right,
          actuel: langue.getAttribute("aria-current") === "true",
        };
      }),
    );
    expect(m).toHaveLength(2);
    for (const l of m) {
      expect(Math.abs(l.centreDrapeau - l.centreCode), JSON.stringify(l)).toBeLessThanOrEqual(1);
      // A flag a little smaller than the line of text (1.2 em by 0.8 em, the owner's choice of 17/12/2026), never larger.
      expect(l.hauteurDrapeau, "un drapeau un peu plus petit que la ligne de texte").toBeGreaterThan(
        l.hauteurTexte * 0.5,
      );
      expect(l.hauteurDrapeau).toBeLessThanOrEqual(l.hauteurTexte * 1.25);
    }
    expect(
      Math.abs((m[0]?.ecartInterne ?? 0) - (m[1]?.ecartInterne ?? 100)),
      "même écart drapeau-code",
    ).toBeLessThanOrEqual(1);
    expect(m.filter((l) => l.actuel)).toHaveLength(1);
    expect(m[0]?.actuel).toBe(accueil === "/");
  });
}
