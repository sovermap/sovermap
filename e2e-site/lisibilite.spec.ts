import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { en } from "../lib/i18n/en";
import { fr } from "../lib/i18n/fr";
import { classeDeTitre } from "../lib/titre";
import { attendreNoms } from "./scene";
import { PAGES } from "./pages";
import { telephone } from "./appareil";

// The pages read at 360 px as on a computer: no serious or critical axe violation on every kind
// of page at 360 px; a number never parted from its unit by a line; a long name in a title is never cut, and runs to three
// lines at most on a computer, six on a phone; the labels of the menu never run onto a second line. The made-up published state, the door open.

const LARGEURS = [360, 1280] as const;
/** The lines that the longest name of the State's ministries takes, at one size for all of them (lib/titre.ts). */
const LIGNES = { 360: 6, 1280: 3 } as const;

/** Where a number and its unit (« 88 % », « 3 min », « 12 Mo ») are written, and on which lines they fall. */
async function nombresCoupes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const coupes: string[] = [];
    const motif = /(\d)([\s  ]?)(%|min|Mo|Go|ko|Ko)(?![\p{L}\d])/gu;
    const marcheur = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let noeud = marcheur.nextNode(); noeud !== null; noeud = marcheur.nextNode()) {
      const parent = noeud.parentElement;
      if (parent === null || parent.closest("script, style, noscript, [hidden], svg") !== null) continue;
      const texte = noeud.textContent ?? "";
      for (const m of texte.matchAll(motif)) {
        const debut = (m.index ?? 0) + m[1]!.length - 1;
        const fin = (m.index ?? 0) + m[0].length;
        const zone = document.createRange();
        zone.setStart(noeud, debut);
        zone.setEnd(noeud, fin);
        const lignes = new Set([...zone.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top / 4)));
        if (lignes.size > 1) coupes.push(texte.slice(Math.max(0, debut - 12), fin + 6));
      }
    }
    return coupes;
  });
}

for (const [chemin] of PAGES) {
  test(`360 px : ${chemin} : axe sans défaut grave, aucun défilement de côté, aucun nombre séparé de son unité`, async ({
    page,
  }, info) => {
    test.skip(telephone(info), "la largeur est posée par le test : un seul projet suffit");
    await page.setViewportSize({ width: 360, height: 800 });
    const reponse = await page.goto(chemin);
    expect(reponse?.status()).toBe(200);
    await attendreNoms(page);
    const resultats = await new AxeBuilder({ page }).analyze();
    expect(
      resultats.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id),
    ).toEqual([]);
    const [largeur, visible] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    expect(largeur).toBeLessThanOrEqual(visible ?? 0);
    expect(await nombresCoupes(page)).toEqual([]);
  });
}

/** The names of the ministries that were seen as titles: from the longest of the State's to short ones, on either side of each step. */
const NOMS = [
  "Ministère de la Transition écologique, de la Biodiversité et des Négociations internationales sur le Climat et la Nature",
  "Ministère de l’Enseignement supérieur, de la Recherche et de l’Espace, chargé de la Transformation numérique",
  "Ministère de l’Europe et des Affaires étrangères, chargé de la Francophonie",
  "Ministère de l’Agriculture, de la Souveraineté alimentaire et de la Forêt",
  "Direction interministérielle du numérique et du système d’information",
  "Ministère de l’Exemple pour les essais",
  "Ministère de l’Exemple",
];

for (const largeur of LARGEURS) {
  test(`titres longs : ${LIGNES[largeur]} lignes au plus à ${largeur} px, sans rien couper du nom`, async ({
    page,
  }, info) => {
    test.skip(telephone(info), "la largeur est posée par le test : un seul projet suffit");
    await page.setViewportSize({ width: largeur, height: 800 });
    await page.goto("/ministeres/ministere-de-l-exemple");
    const mesures = await page.evaluate(
      ([noms, classes]) =>
        (noms as string[]).map((nom, i) => {
          const h1 = document.querySelector("h1");
          if (h1 === null) throw new Error("pas de titre");
          // The name is the text in the title's own box (the mark is a drawing before it).
          const texte = [...(h1.querySelector(":scope > span")?.childNodes ?? [])]
            .filter((n) => n.nodeType === Node.TEXT_NODE)
            .pop();
          if (texte === undefined) throw new Error("pas de texte de titre");
          texte.textContent = nom;
          h1.className = `titre-page titre-marque titre-long${(classes as string[])[i]}`;
          const style = getComputedStyle(h1);
          const interligne = parseFloat(style.lineHeight);
          return {
            nom,
            lignes: Math.round(h1.getBoundingClientRect().height / interligne),
            taille: style.fontSize,
            coupe: h1.scrollWidth > h1.clientWidth + 1,
          };
        }),
      [NOMS, NOMS.map(classeDeTitre)] as const,
    );
    for (const m of mesures) {
      expect(m.lignes, `${m.nom} : ${m.lignes} lignes à ${m.taille}`).toBeLessThanOrEqual(LIGNES[largeur]);
      expect(m.coupe, `${m.nom} : coupé`).toBe(false);
    }
  });
}

test("menu : aucun libellé ne passe à la ligne, le panneau s'élargit", async ({ page }, info) => {
  test.skip(telephone(info), "le menu déroulant est celui de l'ordinateur");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const familles = page.locator(".navigation-barre .famille > details");
  expect(await familles.count()).toBeGreaterThanOrEqual(3);
  for (let i = 0; i < (await familles.count()); i += 1) {
    const famille = familles.nth(i);
    await famille.locator("summary").click();
    const hauteurs = await famille
      .locator(".famille-liens a")
      .evaluateAll((liens) => liens.map((a) => ({ texte: a.textContent ?? "", h: a.getBoundingClientRect().height })));
    expect(hauteurs.length).toBeGreaterThan(0);
    // One line is 44 px (the target's minimum height); two lines would be taller.
    for (const l of hauteurs) expect(l.h, l.texte).toBeLessThanOrEqual(46);
    await famille.locator("summary").click();
  }
});

for (const { chemin, mots, chiffre } of [
  { chemin: "/journal", mots: fr.journal, chiffre: "Ce jour-là, le chiffre de l’accueil est monté" },
  { chemin: "/en/journal", mots: en.journal, chiffre: "That day, the home page’s figure rose" },
] as const) {
  test(`journal (${chemin}) : la règle se dit une fois en tête, et aucun jour sans changement n'a d'entrée à lui`, async ({
    page,
  }) => {
    await page.goto(chemin);
    // Said once at the top, never beside each day.
    await expect(page.getByText(mots.noteJours)).toHaveCount(1);
    // No fold, and every day of the list carries changes: none says « no change », « first day » or « new rules ».
    await expect(page.locator("details.journal-autres")).toHaveCount(0);
    const textes = await page.locator(".liste-societes li p").allTextContents();
    for (const texte of textes) {
      for (const sans of [mots.etatInitial, mots.reglesChangees, mots.aucunDemenagement, mots.changements(0, "0")]) {
        expect(texte, "un jour sans changement n'a pas d'entrée").not.toBe(sans);
      }
    }
    // A day when the proofs moved the home page's figure says it, and so does its own page.
    const jourDesPreuves = page.locator(".liste-societes li", { hasText: chiffre });
    await expect(jourDesPreuves).toHaveCount(1);
    await jourDesPreuves.getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`${chemin}/2026-11-20$`));
    await expect(page.locator("main")).toContainText(mots.aucunDemenagement);
    await expect(page.locator("main")).toContainText(chiffre);
    await page.goto(chemin);
    // The other days are said once, in one sentence.
    const phrase = page.locator("p.releve-note", { hasText: /(aucun changement à montrer|no change to show)\.$/ });
    expect(await phrase.count()).toBeLessThanOrEqual(1);
  });
}
