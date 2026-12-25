import { expect, type Page, test } from "@playwright/test";
import { PAGES } from "./pages";

// One column of content, centred, for every family of pages, the same width on all of them, the bar and the foot from one edge
// of the screen to the other, and the language switch drawn straight,
// on the made-up published state of scripts/donnees-essai.ts.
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
    // The edges of the ministries' page: the good width, which every other page takes.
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
      expect(
        Math.abs(bords.barreG - (bords.vue - bords.barreD)),
        `${chemin} : la barre, mêmes marges`,
      ).toBeLessThanOrEqual(2);
      expect(
        Math.abs(bords.piedG - (bords.vue - bords.piedD)),
        `${chemin} : le pied, mêmes marges`,
      ).toBeLessThanOrEqual(2);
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
        // The column is what the page says: its blocks of text, tables and maps. The head of the page and the
        // contents list are in it, on its edges (below).
        // A paragraph or a note keeps to the measure of a text (DESIGN.md §9): it does not say how wide the column is.
        const corps = dessines.filter((e) => !e.matches(".tete, .texte-sommaire, p, details"));
        const colonne = (corps.length > 0 ? corps : dessines).map(boite);
        const sommaire = contenu.querySelector(".texte-sommaire");
        return {
          vue,
          contenu: boite(contenu),
          gauche: Math.min(...colonne.map((b) => b.g)),
          droite: Math.max(...colonne.map((b) => b.d)),
          entetes: [...contenu.querySelectorAll(".tete, .tete > *, .fil-ariane, .chapo")].map((e) => ({
            nom: e.className || e.tagName,
            ...boite(e),
          })),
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
      expect(
        Math.abs(m.contenu.g - reference.g),
        `${chemin} : le bord gauche, comme les ministères`,
      ).toBeLessThanOrEqual(1);
      expect(
        Math.abs(m.contenu.d - reference.d),
        `${chemin} : le bord droit, comme les ministères`,
      ).toBeLessThanOrEqual(1);
      // Never wider than the wide column.
      expect(m.droite - m.gauche, `${chemin} : la largeur de la colonne`).toBeLessThanOrEqual(1153);
      // The head keeps to the column, its trail, its title, its facts and its text: the page is not left of them nor they of it.
      expect(m.entetes.length, `${chemin} : la tête de la page`).toBeGreaterThan(3);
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

/** What the bar and the foot of the page shown look like: their margins, their height, what runs on two lines. */
async function mesurerBarres(page: Page) {
  return page.evaluate(() => {
    const vue = document.documentElement.getBoundingClientRect().width;
    const boite = (s: string, cote: "left" | "right") =>
      document.querySelector(s)?.getBoundingClientRect()[cote] ?? NaN;
    /** The texts of a bar that run on more than one line. */
    const coupes = (racine: string) => {
      const trouves: string[] = [];
      const marcheur = document.createTreeWalker(document.querySelector(racine)!, NodeFilter.SHOW_TEXT);
      for (let t = marcheur.nextNode(); t !== null; t = marcheur.nextNode()) {
        const p = t.parentElement;
        if ((t.textContent ?? "").trim() === "" || p === null || p.closest(".cache") !== null) continue;
        if (p.getClientRects().length === 0) continue;
        const zone = document.createRange();
        zone.selectNodeContents(t);
        const lignes = new Set([...zone.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top / 4)));
        if (lignes.size > 1) trouves.push((t.textContent ?? "").trim().slice(0, 40));
      }
      return trouves;
    };
    return {
      vue,
      barreG: boite(".entete .logo", "left"),
      // The key of the two languages itself: the last half of it ends inside its border.
      barreD: boite(".entete .navigation-barre .langues", "right"),
      piedG: boite(".pied .pied-marque", "left"),
      piedD: boite(".pied > :last-child", "right"),
      hauteurBarre: document.querySelector(".entete")!.getBoundingClientRect().height,
      hauteurPied: document.querySelector(".pied")!.getBoundingClientRect().height,
      coupesBarre: coupes(".entete"),
      coupesPied: coupes(".pied"),
      /** Room between the end of the wordmark and the first link of the foot. */
      ecartMarque: (() => {
        const zone = document.createRange();
        zone.selectNodeContents(document.querySelector(".pied .pied-marque")!);
        return (
          document.querySelector(".pied .pied-liens a")!.getBoundingClientRect().left -
          zone.getBoundingClientRect().right
        );
      })(),
      deborde: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
}

// The bar and the foot, from 62 rem: a fixed margin of 1.5 rem (24 px, about half a centimetre) on each side, the same left and
// right, in the top bar and in the bottom bar, whatever the width: near the edge without touching it, nothing overflowing,
// nothing wrapping to a new line. The widths are those of the screens of 1280 to 2560 px and of
// Windows' zoom: 125 % and 150 % turn a 1920 px screen into 1536 and 1280 px, a 2560 px one into 2048 and 1707 px. A
// classic scrollbar takes 17 px of the page: each width is tried with it too (the narrowest case, English the longest).
// 1024 px (64 rem, the narrowest width with the foot on one row), 1100 and 1250 px (1083 and 1233 with the scrollbar) are
// narrower than any screen of the list, to leave a margin to a font drawn a little wider than this one: the line of
// independence in the foot never takes a second row, whatever its width. A third value lists the scrollbars to try (1024 px
// with one is 1007 px of page, under 64 rem: the next test).
const LARGEURS_BARRES: [number, string, number[]?][] = [
  [1024, "1024, soit 64 rem", [0]],
  [1100, "1100"],
  [1250, "1250"],
  [1280, "1280, ou 1920 à 150 %"],
  [1366, "1366"],
  [1440, "1440"],
  [1536, "1536, ou 1920 à 125 %"],
  [1707, "1707, ou 2560 à 150 %"],
  [1920, "1920"],
  [2048, "2048, ou 2560 à 125 %"],
  [2560, "2560"],
];

for (const [largeur, nom, barres] of LARGEURS_BARRES) {
  for (const barre of barres ?? [0, 17]) {
    test(`barres : marge fixe de 1,5 rem de chaque côté, rien qui touche, déborde ou passe à la ligne, à ${largeur} px (${nom})${barre === 0 ? "" : ", avec la barre de défilement"}`, async ({
      page,
    }, testInfo) => {
      test.skip(testInfo.project.use.hasTouch === true, "la barre et le pied de l'ordinateur");
      await page.setViewportSize({ width: largeur - barre, height: 900 });
      for (const chemin of ["/", "/en", "/methode", "/en/methode", "/en/ministeres"]) {
        await page.goto(chemin);
        await page.evaluate(() => document.fonts.ready);
        const m = await mesurerBarres(page);
        const ou = `${chemin} à ${largeur - barre} px`;
        // 1.5 rem on each side, the same on both.
        expect(Math.abs(m.barreG - 24), `${ou} : la barre, marge gauche`).toBeLessThanOrEqual(1);
        expect(Math.abs(m.vue - m.barreD - 24), `${ou} : la barre, marge droite`).toBeLessThanOrEqual(1);
        expect(Math.abs(m.piedG - 24), `${ou} : le pied, marge gauche`).toBeLessThanOrEqual(1);
        expect(Math.abs(m.vue - m.piedD - 24), `${ou} : le pied, marge droite`).toBeLessThanOrEqual(1);
        // Nothing wraps: one row for the bar (63 px) and for the foot (79 px), not a text on two lines.
        expect(m.coupesBarre, `${ou} : rien ne passe à la ligne dans la barre`).toEqual([]);
        expect(m.coupesPied, `${ou} : rien ne passe à la ligne dans le pied`).toEqual([]);
        expect(m.ecartMarque, `${ou} : le mot-symbole du pied ne touche pas le premier lien`).toBeGreaterThanOrEqual(
          16,
        );
        expect(m.hauteurBarre, `${ou} : la barre tient sur une rangée`).toBeLessThanOrEqual(70);
        expect(m.hauteurPied, `${ou} : le pied tient sur une rangée`).toBeLessThanOrEqual(90);
        expect(m.deborde, `${ou} : rien ne déborde de côté`).toBe(false);
      }
    });
  }
}

// From 62 to 64 rem the French links and the wordmark leave no room for the line of independence on one row: it may take two
// (the foot is then 100 px high). The margins, the bar, the gap to the first link and the width of the page hold all the same.
for (const largeur of [992, 1007, 1023]) {
  test(`barres : de 62 à 64 rem, à ${largeur} px, les marges tiennent, le pied peut prendre deux rangées, rien ne déborde`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.use.hasTouch === true, "la barre et le pied de l'ordinateur");
    await page.setViewportSize({ width: largeur, height: 900 });
    for (const chemin of ["/", "/en", "/en/methode"]) {
      await page.goto(chemin);
      await page.evaluate(() => document.fonts.ready);
      const m = await mesurerBarres(page);
      const ou = `${chemin} à ${largeur} px`;
      expect(Math.abs(m.barreG - 24), `${ou} : la barre, marge gauche`).toBeLessThanOrEqual(1);
      expect(Math.abs(m.vue - m.barreD - 24), `${ou} : la barre, marge droite`).toBeLessThanOrEqual(1);
      expect(Math.abs(m.piedG - 24), `${ou} : le pied, marge gauche`).toBeLessThanOrEqual(1);
      expect(Math.abs(m.vue - m.piedD - 24), `${ou} : le pied, marge droite`).toBeLessThanOrEqual(1);
      expect(m.coupesBarre, `${ou} : rien ne passe à la ligne dans la barre`).toEqual([]);
      expect(m.ecartMarque, `${ou} : le mot-symbole du pied ne touche pas le premier lien`).toBeGreaterThanOrEqual(16);
      expect(m.hauteurPied, `${ou} : le pied tient sur deux rangées au plus`).toBeLessThanOrEqual(110);
      expect(m.deborde, `${ou} : rien ne déborde de côté`).toBe(false);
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
          couleurs: [
            ...new Set(
              [...langue.querySelectorAll(".drapeau > *")].map((e) => {
                const { fill, stroke } = getComputedStyle(e);
                return stroke === "none" ? fill : stroke;
              }),
            ),
          ],
        };
      }),
    );
    expect(m).toHaveLength(2);
    for (const l of m) {
      expect(Math.abs(l.centreDrapeau - l.centreCode), JSON.stringify(l)).toBeLessThanOrEqual(1);
      // A flag a little smaller than the line of text (1.2 em by 0.8 em), never larger.
      expect(l.hauteurDrapeau, "un drapeau un peu plus petit que la ligne de texte").toBeGreaterThan(
        l.hauteurTexte * 0.5,
      );
      expect(l.hauteurDrapeau).toBeLessThanOrEqual(l.hauteurTexte * 1.25);
    }
    expect(
      Math.abs((m[0]?.ecartInterne ?? 0) - (m[1]?.ecartInterne ?? 100)),
      "même écart drapeau-code",
    ).toBeLessThanOrEqual(1);
    // Each flag has its country's own colours: tokens that no rule of the style sheet names.
    expect(m[0]?.couleurs).toEqual(["rgb(0, 85, 164)", "rgb(255, 255, 255)", "rgb(239, 65, 53)"]);
    expect(m[1]?.couleurs).toEqual(["rgb(1, 33, 105)", "rgb(255, 255, 255)", "rgb(200, 16, 46)"]);
    expect(m.filter((l) => l.actuel)).toHaveLength(1);
    expect(m[0]?.actuel).toBe(accueil === "/");
  });
}
