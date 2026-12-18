import { expect, type Page, test } from "@playwright/test";
import { formats } from "../lib/i18n/format";
import { fr } from "../lib/i18n/fr";
import { saisir } from "./appareil";

// Reading comfort (owner's corrections of 18/12/2026), on the made-up published state of scripts/donnees-essai.ts.
//
// 1. A scrolling list keeps room between the end of its text (the « % » of the territories' list) and its scrollbar:
//    12 px at least, at every width, in Edge and in Firefox (PW_NAVIGATEURS="firefox").
// 2. The long paragraphs of the text pages are justified, their words cut in the language of the page; never a title, a
//    list, a table, a button or a figure.

/** The room between the end of the text of a scrolling element and its scrollbar, in px, or null when it does not scroll. */
async function ecartAvantLaBarre(page: Page, selecteur: string): Promise<{ ecart: number; defile: boolean } | null> {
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
    return { ecart: finClient - finTexte, defile: el.scrollHeight > el.clientHeight + 1 };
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

test("défilement : le panneau de la recherche et le menu ouvert gardent 12 px avant leur barre", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.use.hasTouch === true, "les panneaux de la barre de l'ordinateur");
  // A short window: the panels have to scroll.
  await page.setViewportSize({ width: 1366, height: 360 });
  await page.goto("/methode");
  await page.getByRole("button", { name: fr.coque.navigation.rechercher }).click();
  await saisir(page.getByLabel(fr.recherche.libelle), "e");
  await expect(page.locator(".entete-recherche-panneau .recherche-resultats")).not.toBeEmpty();
  const recherche = await ecartAvantLaBarre(page, ".entete-recherche-panneau");
  expect(recherche?.ecart, "le panneau de la recherche").toBeGreaterThanOrEqual(12);
  await page.keyboard.press("Escape");
  await page.locator(".navigation-barre li.famille summary").first().click();
  const menu = await ecartAvantLaBarre(
    page,
    ".navigation-barre li.famille[open] .famille-liens, .navigation-barre details[open] .famille-liens",
  );
  expect(menu?.ecart, "le menu ouvert").toBeGreaterThanOrEqual(12);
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
    test.skip(testInfo.project.use.hasTouch === true, "l'ordinateur ; le téléphone a son propre essai");
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto(chemin);
    const p = await style(page, ".texte-section p");
    expect(p.alignement).toBe("justify");
    expect(p.coupure).toBe("auto");
    expect(p.langue).toBe(langue);
    // Never the titles, the lists, the buttons and the lead-in.
    for (const sel of [
      "h1",
      ".texte-section h2",
      ".texte-section li",
      ".chapo",
      ".navigation-barre button",
      "summary",
    ]) {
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
  for (const chemin of ["/ministeres", "/societes", "/qualite", "/territoires"]) {
    await page.goto(chemin);
    for (const sel of ["td", "th", "button", ".carte-ligne-chiffre"]) {
      if ((await page.locator(sel).count()) === 0) continue;
      expect((await style(page, sel)).alignement, `${chemin} : ${sel}`).not.toBe("justify");
    }
  }
});

test("texte justifié : au téléphone, le texte reste aligné à gauche (des lignes courtes feraient de grands trous)", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.use.hasTouch !== true, "le téléphone");
  await page.goto("/methode");
  expect((await style(page, ".texte-section p")).alignement).not.toBe("justify");
});
