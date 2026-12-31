import { expect, type Page, test } from "@playwright/test";
import { formats } from "../lib/i18n/format";
import { fr } from "../lib/i18n/fr";
import { saisir } from "./appareil";
import { PAGES } from "./pages";

// Reading comfort, on the made-up published state of scripts/donnees-essai.ts.
//
// 1. A scrolling list keeps room between the end of its text (the « % » of the territories' list) and its scrollbar:
//    12 px at least, at every width, in Edge and in Firefox (PW_NAVIGATEURS="firefox"). The scrollbar sits outside the client area:
//    the room is measured to its edge, so it holds whatever the width of the bar.
// 2. Every block of text is justified, at every width, phone included (paragraphs, leads, lists of sentences, notes,
//    sources, legends, the home's narrow column), its words cut in the language of the page; never a title, a table, a
//    button or a figure. On every family of pages, in both languages, nothing else is, and no long text is left out.

/** The room between the end of the text of a scrolling element and the edge of its client area, where its scrollbar starts, in px. */
async function ecartAvantLaBarre(page: Page, selecteur: string): Promise<{ ecart: number } | null> {
  return page.evaluate((sel) => {
    const el = document.querySelector<HTMLElement>(sel);
    if (el === null) return null;
    const r = el.getBoundingClientRect();
    // The scrollbar sits outside the client area: whatever its width (classic or overlay), the text must end before it.
    const finClient = r.left + el.clientLeft + el.clientWidth;
    const marcheur = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let finTexte = -Infinity;
    for (let n = marcheur.nextNode(); n !== null; n = marcheur.nextNode()) {
      // The words said to a screen reader only (« .cache ») are not drawn: they are not text to keep room for.
      if ((n.textContent ?? "").trim() === "" || n.parentElement?.closest(".cache") != null) continue;
      const plage = document.createRange();
      plage.selectNodeContents(n);
      for (const rect of plage.getClientRects()) if (rect.width > 0) finTexte = Math.max(finTexte, rect.right);
    }
    return { ecart: finClient - finTexte };
  }, selecteur);
}

for (const [largeur, hauteur] of [
  [1366, 768],
  [1920, 1080],
  [1100, 800],
] as const) {
  test(`défilement : sur les territoires, la fin des chiffres est à 12 px au moins de la barre à ${largeur} px`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.use.hasTouch === true, "le panneau à droite de la carte est celui de l'ordinateur");
    await page.setViewportSize({ width: largeur, height: hauteur });
    await page.goto("/territoires");
    await expect(page.locator(".carte-descente")).toHaveAttribute("data-pret", "oui");
    const liste = await ecartAvantLaBarre(page, ".carte-panneau");
    expect(liste, "le panneau de la carte").not.toBeNull();
    expect(liste?.ecart, "la liste des régions").toBeGreaterThanOrEqual(12);
    // One level down at a time: the région's panel, its départements, a département's panel and its communes.
    const t = fr.carteTerritoires;
    const bouton = (nom: RegExp | string) =>
      page.locator(".carte-panneau").getByRole("button", { name: nom }).and(page.locator(":not(.carte-fil-lien)"));
    await bouton(/^Bretagne/).click();
    expect((await ecartAvantLaBarre(page, ".carte-panneau"))?.ecart, "le panneau d'une région").toBeGreaterThanOrEqual(
      12,
    );
    await bouton(t.carte.descendre.departements(formats("fr").nombre(2))).click();
    await bouton(/^Ille-et-Vilaine/).click();
    expect(
      (await ecartAvantLaBarre(page, ".carte-panneau"))?.ecart,
      "le panneau d'un département",
    ).toBeGreaterThanOrEqual(12);
    await bouton(t.carte.descendre.communes).click();
    await expect(page.locator(".carte-communes")).toHaveCount(1);
    expect((await ecartAvantLaBarre(page, ".carte-panneau"))?.ecart, "le panneau des communes").toBeGreaterThanOrEqual(
      12,
    );
    expect((await ecartAvantLaBarre(page, ".carte-communes"))?.ecart, "la liste des communes").toBeGreaterThanOrEqual(
      12,
    );
  });
}

test("défilement : le panneau de la recherche garde 12 px de rembourrage à droite, avant sa barre", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.use.hasTouch === true, "le panneau de la barre de l'ordinateur");
  // A short window: the panel has to scroll. Its results are text aligned to the left, so the room is the panel's padding.
  await page.setViewportSize({ width: 1366, height: 360 });
  await page.goto("/methode");
  await page.getByRole("button", { name: fr.coque.navigation.rechercher }).click();
  await saisir(page.getByLabel(fr.recherche.libelle), "e");
  await expect(page.locator(".entete-recherche-panneau .recherche-resultats")).not.toBeEmpty();
  const rembourrage = await page
    .locator(".entete-recherche-panneau")
    .evaluate((e) => Number.parseFloat(getComputedStyle(e).paddingRight));
  expect(rembourrage, "le rembourrage à droite du panneau de la recherche").toBeGreaterThanOrEqual(12);
});

// Justified text.
const style = (page: Page, selecteur: string) =>
  page
    .locator(selecteur)
    .first()
    .evaluate((e) => {
      const s = getComputedStyle(e);
      return { alignement: s.textAlign, coupure: s.hyphens, langue: e.closest("[lang]")?.getAttribute("lang") ?? "" };
    });

for (const [chemin, langue] of [
  ["/methode", "fr"],
  ["/en/methode", "en"],
  ["/pourquoi-ca-compte", "fr"],
  ["/en/questions-frequentes", "en"],
] as const) {
  test(`texte justifié : les longs paragraphes de ${chemin} sont justifiés, leurs mots coupés en ${langue}`, async ({
    page,
  }, testInfo) => {
    if (testInfo.project.use.hasTouch !== true) await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto(chemin);
    const p = await style(page, ".texte-section p");
    expect(p.alignement).toBe("justify");
    expect(p.coupure).toBe("auto");
    expect(p.langue).toBe(langue);
    // The lead of the page is running text too.
    if ((await page.locator(".chapo").count()) > 0) expect((await style(page, ".chapo")).alignement).toBe("justify");
    // Never the titles, the buttons and the summaries.
    for (const sel of ["h1", ".texte-section h2", ".navigation-barre button", "summary"]) {
      if ((await page.locator(sel).count()) === 0) continue;
      expect((await style(page, sel)).alignement, `${chemin} : ${sel}`).not.toBe("justify");
    }
    // A value or a number that must stay whole is never cut.
    for (const sel of [".texte-section .valeur", ".texte-section .nb"]) {
      if ((await page.locator(sel).count()) === 0) continue;
      expect((await style(page, sel)).coupure, `${chemin} : ${sel}`).toBe("manual");
    }
  });
}

test("texte justifié : jamais un tableau ni une liste de chiffres", async ({ page }, testInfo) => {
  test.skip(testInfo.project.use.hasTouch === true, "l'ordinateur");
  await page.setViewportSize({ width: 1366, height: 900 });
  for (const chemin of ["/ministeres", "/societes", "/qualite", "/territoires", "/donnees"]) {
    await page.goto(chemin);
    for (const sel of ["td", "th", "th > .d", "button", ".carte-ligne-chiffre"]) {
      if ((await page.locator(sel).count()) === 0) continue;
      expect((await style(page, sel)).alignement, `${chemin} : ${sel}`).not.toBe("justify");
    }
  }
});

// The one rule, on every family of pages: what is justified is the running text, and nothing else. The list is the
// stylesheet's own (app/globals.css); a new running text enters both.
const TEXTE_COURANT = [
  ":is(.contenu, .releve, .demarche, .liste-societes) > p:not(.rangee-liens)",
  ":is(.texte-section, .texte-sources) :is(p:not(:where(.reference)), li:not(:where(:has(> .reference))), dd)",
  ":is(.chapo, .atlas-definition, .entree-phrase, .carte-invite, .carte-credit)",
  ":is(p, details).releve-note",
  ".atlas-voisins li",
  ".hist > p",
  ":is(.couche-valeur, .couche-meta) p",
  ".liste-societes li > p",
  ":is(.atlas-lire, .carte-lire) :is(p, li)",
].join(", ");

/** The long texts of the page, three lines and more, that are not justified: a block of text left out of the list. */
async function longsNonJustifies(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main :is(p, li, dd)")]
      .filter((e) => {
        if (
          e.offsetParent === null ||
          e.closest("table, .scene, .cache, nav, button, .reference, li:has(> .reference)") !== null
        )
          return false;
        const s = getComputedStyle(e);
        const texte = [...e.childNodes]
          .filter((n) => n.nodeType === Node.TEXT_NODE)
          .map((n) => n.textContent)
          .join("");
        if (texte.trim().length < 60 || s.textAlign === "justify") return false;
        return e.getBoundingClientRect().height > 2.5 * parseFloat(s.lineHeight);
      })
      .map((e) => `${e.tagName.toLowerCase()}.${e.className} : ${(e.textContent ?? "").trim().slice(0, 50)}`),
  );
}

/** The elements of the page that are justified without being running text, by their tag and class. */
async function justifiesEnTrop(page: Page): Promise<string[]> {
  return page.evaluate((courant) => {
    const trop: string[] = [];
    for (const e of document.querySelectorAll("body *")) {
      if (getComputedStyle(e).textAlign !== "justify") continue;
      if (e.closest(courant) === null)
        trop.push(
          e.tagName.toLowerCase() + (e.className ? "." + String(e.className).trim().split(/\s+/).join(".") : ""),
        );
    }
    return trop;
  }, TEXTE_COURANT);
}

const EN = (chemin: string) => (chemin === "/" ? "/en" : `/en${chemin}`);

for (const [largeur, hauteur] of [
  [360, 740],
  [432, 960],
  [1366, 768],
  [1920, 1080],
  [2560, 1300],
] as const) {
  test(`texte justifié : sur chaque famille de pages, à ${largeur} px, en français et en anglais, tout le texte courant l'est, et lui seul`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.use.hasTouch === true, "la fenêtre de l'ordinateur prend toutes les largeurs");
    // Every page of the list, in both languages: more than the default 30 seconds on a busy machine.
    test.setTimeout(300_000);
    await page.setViewportSize({ width: largeur, height: hauteur });
    let paragraphes = 0;
    for (const [chemin] of PAGES) {
      for (const adresse of [chemin, EN(chemin)]) {
        await page.goto(adresse);
        expect(await justifiesEnTrop(page), adresse).toEqual([]);
        expect(await longsNonJustifies(page), adresse).toEqual([]);
        paragraphes += await page.locator(TEXTE_COURANT).count();
        // No forced line break inside the running text.
        expect(
          await page.locator(".texte-section p br, .chapo br, .atlas-definition br, .demarche > p br").count(),
          adresse,
        ).toBe(0);
      }
    }
    expect(paragraphes, "des paragraphes de texte courant ont été vus").toBeGreaterThan(100);
  });
}

for (const largeur of [1366, 1707, 1920, 2560]) {
  test(`texte : à ${largeur} px, chaque bloc de texte va jusqu'au bord droit de la colonne`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.use.hasTouch === true, "l'ordinateur");
    test.setTimeout(300_000);
    await page.setViewportSize({ width: largeur, height: 900 });
    for (const [chemin] of PAGES) {
      await page.goto(chemin);
      // Each text of the column itself and of its sections: two lines and more, its box ends where the column ends.
      const courts = await page.evaluate(() => {
        const main = document.querySelector<HTMLElement>("main")!;
        const s = getComputedStyle(main);
        const droite = main.getBoundingClientRect().right - parseFloat(s.paddingRight);
        const blocs =
          "main > p, main > .tete .chapo, main > .tete p.releve-note, .releve > p, .texte-section > p, .texte-section > ul > li, .texte-sources p";
        return [...document.querySelectorAll<HTMLElement>(blocs)]
          .filter((e) => {
            if (
              e.offsetParent === null ||
              e.closest("form, .plaque, .carte-descente, .cote-a-cote, .atlas-haut") !== null
            )
              return false;
            const deuxLignes = e.getBoundingClientRect().height > 1.5 * parseFloat(getComputedStyle(e).lineHeight);
            return deuxLignes && droite - e.getBoundingClientRect().right > 2;
          })
          .map((e) => `${e.className} : ${(e.textContent ?? "").trim().slice(0, 50)}`);
      });
      expect(courts, chemin).toEqual([]);
    }
  });
}
