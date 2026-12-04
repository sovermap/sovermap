import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { en } from "../lib/i18n/en";
import { formats } from "../lib/i18n/format";
import { fr } from "../lib/i18n/fr";
import type { Langue } from "../lib/i18n/langue";

// The territories' map that descends (chantier 4, 04/12/2026), door and indexing open, on the made-up published state of
// scripts/donnees-essai.ts, on a computer and a Pixel 7. Ille-et-Vilaine (35) has 24 domains, 6 outside the EU: 25 %,
// the last class; Bretagne (53) has 25, 6 outside the EU: « at least 24 % »; Morbihan (56) and Guadeloupe (971, région
// 01) have one domain each: hatched, no share. Its 23 communes are Rennes and « Commune Exemple 01 » to « 22 ».
const D = { fr: fr.carteTerritoires, en: en.carteTerritoires } as const;
const TERR = { fr: fr.territoires, en: en.territoires } as const;

/** The map's SVG, its panel and the root of the widget. */
const carte = (page: Page) => page.locator(".carte-descente");
const panneau = (page: Page) => page.locator(".carte-panneau");
const svg = (page: Page) => page.locator("svg.carte-terr");
const pret = async (page: Page) => expect(carte(page)).toHaveAttribute("data-pret", "oui");
/** The width of the plane the map shows (its viewBox): the smaller, the closer. */
async function largeurDeVue(page: Page): Promise<number> {
  const [, , w] = ((await svg(page).getAttribute("viewBox")) ?? "").split(" ").map(Number);
  return w ?? 0;
}
const bouton = (page: Page, nom: RegExp | string) => panneau(page).getByRole("button", { name: nom });
/** What the page says of a territory (the bubble's and the status line's text). */
const dit = (langue: Langue, nom: string, total: number, pourcent: number) =>
  D[langue].commun.chiffre(
    nom,
    D[langue].commun.domaines(total, formats(langue).nombre(total)),
    formats(langue).pourcent(pourcent, 0),
  );

/** Requests to another domain and console errors, from the page's opening. */
function surveiller(page: Page, origine: string) {
  const etrangeres: string[] = [];
  const erreurs: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.protocol.startsWith("http") && url.origin !== origine) etrangeres.push(url.origin);
  });
  page.on("console", (m) => {
    if (m.type() === "error") erreurs.push(m.text());
  });
  return { etrangeres, erreurs };
}

test("carte : colorée sans script, ses classes et ses hachures sont dans le HTML", async ({ browser, baseURL }) => {
  const contexte = await browser.newContext({ javaScriptEnabled: false, baseURL: baseURL ?? "" });
  const page = await contexte.newPage();
  await page.goto("/territoires");
  // The shapes carry their class of the scale: Bretagne's départements the last one, a département with one domain none.
  await expect(page.locator("#t-35")).toHaveAttribute("data-cr", "4");
  await expect(page.locator("#t-35")).toHaveAttribute("data-cd", "4");
  await expect(page.locator("#t-56")).toHaveAttribute("data-cd", "peu");
  await expect(page.locator("#t-971")).toHaveAttribute("data-cr", "peu");
  // The legend and its reading help, in words; the table of the régions with its share column.
  for (const palier of D.fr.commun.paliers) await expect(page.locator(".legende-classes")).toContainText(palier);
  await expect(page.locator(".legende-classes")).toContainText(D.fr.commun.peu("20"));
  await expect(page.getByRole("heading", { name: fr.carteLire.titre })).toBeVisible();
  const ligneBretagne = page.locator("table.releve-table tbody tr", { hasText: "Bretagne" });
  await expect(ligneBretagne.locator("td").nth(1)).toHaveText(formats("fr").pourcent(24, 0));
  const ligneGuadeloupe = page.locator("table.releve-table tbody tr", { hasText: "Guadeloupe" });
  await expect(ligneGuadeloupe.locator("td").nth(1)).toHaveText(D.fr.carte.sansChiffre);
  await contexte.close();
});

for (const langue of ["fr", "en"] as const) {
  const racine = langue === "fr" ? "/territoires" : "/en/territoires";
  const t = D[langue];

  test(`carte (${langue}) : un clic descend de la région au département puis aux communes, « Recentrer » remonte`, async ({
    page,
    baseURL,
  }) => {
    const { etrangeres, erreurs } = surveiller(page, new URL(baseURL ?? "http://127.0.0.1:3101").origin);
    await page.goto(racine);
    await pret(page);
    await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText(t.carte.regions);
    const largeurFrance = await largeurDeVue(page);

    // A click on a shape chooses its région: the map frames it, the panel says its figures and lists its départements.
    await page.locator("#t-35").click();
    await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Bretagne");
    await expect(panneau(page).getByRole("status")).toHaveText(dit(langue, "Bretagne", 25, 24));
    await expect(panneau(page).getByRole("heading", { level: 4 })).toHaveText(t.carte.departements);
    await expect(bouton(page, /^Ille-et-Vilaine/)).toBeVisible();
    await expect(bouton(page, /^Morbihan/)).toBeVisible();
    await expect(carte(page)).toHaveAttribute("data-zoom", "oui");
    await expect.poll(() => largeurDeVue(page)).toBeLessThan(largeurFrance / 2);

    // Then its département: its communes, once the index is loaded, and the breakdown of its domains in words.
    await bouton(page, /^Ille-et-Vilaine/).click();
    await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
    await expect(panneau(page).getByRole("status")).toHaveText(dit(langue, "Ille-et-Vilaine", 24, 25));
    await expect(panneau(page).getByRole("heading", { level: 4 })).toHaveText(
      t.carte.communes(formats(langue).nombre(23)),
    );
    await expect(panneau(page).locator(".carte-communes li")).toHaveCount(23);
    const rennes = panneau(page).locator(".carte-communes").getByRole("link", { name: "Rennes" });
    await expect(rennes).toHaveAttribute(
      "href",
      langue === "fr" ? "/communes/35238-rennes" : "/en/communes/35238-rennes",
    );
    const repartition = panneau(page).locator(".repartition-liste");
    await expect(repartition).toContainText(`${t.commun.categories.horsUE}6`);
    await expect(repartition).toContainText(`${t.commun.categories.france}17`);
    await expect(repartition).toContainText(`${t.commun.categories.nonDetermine}1`);
    await expect(repartition).toContainText(`${t.commun.categories.neRepondPas}0`);

    // « Recentrer » goes back to France.
    await page.getByRole("button", { name: t.carte.recentrer }).click();
    await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText(t.carte.regions);
    await expect.poll(() => largeurDeVue(page)).toBeCloseTo(largeurFrance, 0);
    expect(etrangeres).toEqual([]);
    expect(erreurs).toEqual([]);
  });
}

test("carte : au clavier, le panneau fait ce que fait la carte, et le fil remonte", async ({ page }) => {
  await page.goto("/territoires");
  await pret(page);
  const region = bouton(page, /^Bretagne/);
  await region.focus();
  await page.keyboard.press("Enter");
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Bretagne");
  await bouton(page, /^Morbihan/).focus();
  await page.keyboard.press("Enter");
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Morbihan");
  // One domain only: the share is not told, and the panel says why.
  await expect(panneau(page).getByRole("status")).toHaveText(
    fr.carteTerritoires.commun.chiffrePeu("Morbihan", fr.carteTerritoires.commun.domaines(1, "1")),
  );
  // The trail goes back up to the région, then to France.
  const fil = page.getByRole("navigation", { name: fr.carteTerritoires.carte.fil });
  await fil.getByRole("button", { name: "Bretagne" }).focus();
  await page.keyboard.press("Enter");
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Bretagne");
  await fil.getByRole("button", { name: fr.carteTerritoires.carte.racine }).focus();
  await page.keyboard.press("Space");
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText(fr.carteTerritoires.carte.regions);
});

test("carte : l'outre-mer a ses boutons, un territoire de moins de 20 domaines ne dit aucune part", async ({
  page,
}) => {
  await page.goto("/territoires");
  await pret(page);
  const groupe = page.getByRole("group", { name: fr.carteTerritoires.carte.outreMer });
  await groupe.getByRole("button", { name: "Guadeloupe" }).click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Guadeloupe");
  await expect(panneau(page).getByRole("status")).toHaveText(
    fr.carteTerritoires.commun.chiffrePeu("Guadeloupe", fr.carteTerritoires.commun.domaines(1, "1")),
  );
  // Hatched on the map: the fill is the pattern's, not a class of the scale.
  await expect(page.locator("#t-971")).toHaveCSS("fill", /url\(.*hachure-terr.*\)/);
  await expect(panneau(page).locator(".repartition-liste")).toContainText(
    `${fr.carteTerritoires.commun.categories.horsUE}1`,
  );
  await expect(panneau(page).locator(".repartition .releve-note")).toContainText("20");
});

test("carte : les boutons + et − zooment, la molette aussi à l'ordinateur", async ({ page }, testInfo) => {
  await page.goto("/territoires");
  await pret(page);
  const large = await largeurDeVue(page);
  await page.getByRole("button", { name: fr.carteTerritoires.carte.zoomer, exact: true }).click();
  await expect.poll(() => largeurDeVue(page)).toBeLessThan(large * 0.7);
  await expect(carte(page)).toHaveAttribute("data-zoom", "oui");
  await page.getByRole("button", { name: fr.carteTerritoires.carte.dezoomer, exact: true }).click();
  await expect.poll(() => largeurDeVue(page)).toBeCloseTo(large, 0);
  if (testInfo.project.name === "desktop") {
    const boite = await svg(page).boundingBox();
    await page.mouse.move((boite?.x ?? 0) + (boite?.width ?? 0) / 2, (boite?.y ?? 0) + (boite?.height ?? 0) / 2);
    await page.mouse.wheel(0, -400);
    await expect.poll(() => largeurDeVue(page)).toBeLessThan(large * 0.9);
  }
});

test("carte : la recherche d'une commune ne charge son index qu'au premier usage, une fois, et centre la carte", async ({
  page,
}) => {
  let chargements = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/territoires/communes.json")) chargements += 1;
  });
  await page.goto("/territoires");
  await pret(page);
  expect(chargements).toBe(0);
  const champ = page.getByLabel(fr.carteTerritoires.commun.recherche.libelle);
  await champ.fill("commune exemple 07");
  const resultats = page.locator(".recherche-commune .recherche-resultats");
  await expect(resultats).toContainText("Commune Exemple 07");
  await expect(resultats).toContainText("Ille-et-Vilaine");
  expect(chargements).toBe(1);
  // « Rennes » by its beginning, then a name by one of its words: no accent, no capital.
  await champ.fill("renn");
  await expect(resultats.getByRole("link", { name: "Rennes" })).toBeVisible();
  // A choice descends to the commune's département, and lights the commune's row in its list.
  await champ.fill("exemple 07");
  await resultats.getByRole("link", { name: "Commune Exemple 07" }).click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
  await expect(panneau(page).locator('.carte-communes li[data-commune="35907"]')).toHaveClass(/choisie/);
  // Opening the list of the communes of a département needs no second load.
  expect(chargements).toBe(1);
  // Typing sends nothing: only the index file was asked for.
  await champ.fill("zzzz");
  await expect(page.locator(".recherche-etat")).toHaveText(fr.carteTerritoires.commun.recherche.nombre(0));
});

test("carte : l'index des communes est un fichier de données, partagé par le CDN, sans stockage dans le navigateur", async ({
  request,
}) => {
  const reponse = await request.get("/territoires/communes.json");
  expect(reponse.status()).toBe(200);
  expect(reponse.headers()["content-type"]).toMatch(/^application\/json/);
  expect(reponse.headers()["cache-control"]).toMatch(/s-maxage=21600/);
  const json = (await reponse.json()) as { v: number; d: [string, string, unknown[]][] };
  expect(json.v).toBe(1);
  expect(json.d.map(([dep]) => dep)).toEqual(["35", "56", "971"]);
  expect(json.d[0]?.[2]).toHaveLength(23);
  expect(json.d[0]?.[2]?.[0]).toEqual(["238", "Rennes", 1, 0]);
  // Counts only: no domain name travels in it.
  expect(JSON.stringify(json)).not.toContain("mairie.example");
});

test("carte : l'état se garde sans rien écrire dans le navigateur, d'une langue à l'autre et au retour", async ({
  page,
}, testInfo) => {
  await page.goto("/territoires");
  await pret(page);
  await page.locator("#t-35").click();
  await bouton(page, /^Ille-et-Vilaine/).click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");

  // The other language's link carries the state in its fragment, which is read once then removed.
  if (testInfo.project.name === "pixel-7") await page.locator(".navigation-compacte > summary").click();
  await page.locator(".langues a[hreflang='en']").filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/en\/territoires(#.*)?$/);
  await pret(page);
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
  await expect(panneau(page).getByRole("status")).toHaveText(dit("en", "Ille-et-Vilaine", 24, 25));

  // A page of the site, then the back button: the map is where it was left.
  await panneau(page).locator(".carte-communes").getByRole("link", { name: "Rennes" }).click();
  await expect(page).toHaveURL(/\/en\/communes\/35238-rennes$/);
  await page.goBack();
  await pret(page);
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");

  // Nothing was written in the browser: no cookie, no local or session storage.
  const stockage = await page.evaluate(() => ({
    cookie: document.cookie,
    local: window.localStorage.length,
    session: window.sessionStorage.length,
  }));
  expect(stockage).toEqual({ cookie: "", local: 0, session: 0 });
  expect(await page.context().cookies()).toEqual([]);
});

test("carte : une adresse de région ou de département s'ouvre déjà cadrée, avec ses parts dans le tableau", async ({
  page,
}) => {
  await page.goto("/regions/53-bretagne");
  await pret(page);
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Bretagne");
  const tableau = page.locator("table.releve-table");
  await expect(tableau.locator("tbody tr", { hasText: "Ille-et-Vilaine" }).locator("td").nth(1)).toHaveText(
    formats("fr").pourcent(25, 0),
  );
  await expect(tableau.locator("tbody tr", { hasText: "Morbihan" }).locator("td").nth(1)).toHaveText(
    fr.carteTerritoires.carte.sansChiffre,
  );
  await page.goto("/departements/35-ille-et-vilaine");
  await pret(page);
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
  await expect(panneau(page).locator(".carte-communes li")).toHaveCount(23);
  // An overseas département is drawn in its inset: its page opens on it.
  await page.goto("/departements/971-guadeloupe");
  await pret(page);
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Guadeloupe");
});

test("carte : la page anglaise parle anglais, de la légende aux boutons", async ({ page }) => {
  await page.goto("/en/territoires");
  await pret(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: en.carteTerritoires.carte.section })).toBeVisible();
  await expect(page.locator(".legende-part")).toContainText(en.carteTerritoires.commun.mesure);
  for (const palier of en.carteTerritoires.commun.paliers)
    await expect(page.locator(".legende-classes")).toContainText(palier);
  await expect(page.getByRole("button", { name: en.carteTerritoires.carte.zoomer })).toBeVisible();
  await expect(page.getByRole("heading", { name: en.carteLire.titre })).toBeVisible();
  await expect(page.getByLabel(en.carteTerritoires.commun.recherche.libelle)).toBeVisible();
  await expect(page.locator(".carte-zone .releve-note")).toContainText(/zoom|Zoom/);
  await expect(page.locator("figcaption")).toContainText(TERR.en.fond);
  await expect(page.locator("main")).not.toContainText(fr.carteTerritoires.carte.regions);
});

for (const [langue, racine] of [
  ["fr", "/territoires"],
  ["en", "/en/territoires"],
] as const) {
  test(`carte (${langue}) : axe, aucun défilement horizontal et un tableau équivalent à chaque niveau`, async ({
    page,
  }) => {
    await page.goto(racine);
    await pret(page);
    const sans = async (etape: string) => {
      const resultats = await new AxeBuilder({ page }).analyze();
      expect(
        resultats.violations
          .filter((v) => v.impact === "serious" || v.impact === "critical")
          .map((v) => `${etape} : ${v.id}`),
        etape,
      ).toEqual([]);
      const [largeur, visible] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(largeur, etape).toBeLessThanOrEqual(visible ?? 0);
    };
    await sans("France");
    // For a reader who does not see the map: the régions in a table, with their figures.
    await expect(page.getByRole("table", { name: TERR[langue].regions })).toBeVisible();
    await expect(page.locator("table.releve-table thead th")).toHaveCount(3);
    await page.locator("#t-35").click();
    await sans("région");
    await bouton(page, /^Ille-et-Vilaine/).click();
    await expect(panneau(page).locator(".carte-communes li")).toHaveCount(23);
    await sans("département");
    // A figure is never told by the colour alone: every territory's row of the panel has its words.
    await page.getByRole("button", { name: D[langue].carte.recentrer }).click();
    for (const ligne of await panneau(page).locator(".carte-ligne").all()) {
      await expect(ligne.locator(".carte-ligne-chiffre")).toContainText(/\d/);
    }
  });
}
