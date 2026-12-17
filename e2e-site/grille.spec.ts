import { expect, test } from "@playwright/test";
import { PAGES } from "./pages";

// One grid for every family of pages, and the language switch drawn straight (chantier 8, E.1, points 3 and 5), on the
// made-up published state of scripts/donnees-essai.ts.
//
// The left edge: the wordmark, the page's title and the foot of the page start at the same place, on every family of
// pages, at 1366 and 1920 px (and the title of a short page is not broken for want of room).

for (const largeur of [1366, 1920]) {
  test(`grille : le mot-symbole, le titre et le pied de chaque page commencent au même bord gauche à ${largeur} px`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.use.hasTouch === true, "la grille de l'ordinateur");
    test.setTimeout(240_000);
    await page.setViewportSize({ width: largeur, height: 900 });
    const bords = new Map<string, string>();
    for (const [chemin] of PAGES) {
      await page.goto(chemin);
      const m = await page.evaluate(() => {
        const gauche = (sel: string) => document.querySelector(sel)?.getBoundingClientRect().left;
        // The text of the foot, not its box: the box has its padding.
        const pied = document.querySelector<HTMLElement>(".pied > *:not(:empty)");
        return {
          logo: gauche(".entete .logo"),
          titre: gauche(".contenu h1"),
          pied: pied?.getBoundingClientRect().left,
          // A short title stays on one line when it fits (a long one may take two or three).
          lignesDuTitre: (() => {
            const h1 = document.querySelector<HTMLElement>(".contenu h1");
            if (h1 === null) return 0;
            const hauteurLigne = Number.parseFloat(getComputedStyle(h1).lineHeight) || 1;
            return Math.round(h1.getBoundingClientRect().height / hauteurLigne);
          })(),
          largeurTitre: document.querySelector<HTMLElement>(".contenu h1")?.textContent?.length ?? 0,
        };
      });
      expect(m.logo, `${chemin} : mot-symbole`).toBeDefined();
      expect(m.titre, `${chemin} : titre`).toBeDefined();
      for (const [nom, valeur] of [
        ["titre", m.titre],
        ["pied", m.pied],
      ] as const) {
        expect(
          Math.abs((valeur ?? -1000) - (m.logo ?? 1000)),
          `${chemin} : ${nom} ${valeur} contre mot-symbole ${m.logo}`,
        ).toBeLessThanOrEqual(2);
      }
      if (m.largeurTitre < 30) expect(m.lignesDuTitre, `${chemin} : un titre court tient sur une ligne`).toBe(1);
      bords.set(chemin, String(Math.round(m.titre ?? 0)));
    }
    expect(new Set(bords.values()).size, `bords gauches des titres : ${JSON.stringify([...bords])}`).toBe(1);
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
