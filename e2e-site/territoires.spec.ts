import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { en } from "../lib/i18n/en";
import { formats } from "../lib/i18n/format";
import { fr } from "../lib/i18n/fr";
import type { Langue } from "../lib/i18n/langue";
import { saisir, telephone } from "./appareil";

// The territories' map that descends (chantier 4, 04/12/2026), door and indexing open, on the made-up published state of
// scripts/donnees-essai.ts, on a computer and a Pixel 7. Ille-et-Vilaine (35) has 24 domains, 6 outside the EU: 25 %,
// the last class; Bretagne (53) has 25, 6 outside the EU: 24 % (confirmed or probable); Morbihan (56) and Guadeloupe (971, région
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

test("carte : un clic n'importe où dans la vignette d'un territoire d'outre-mer le choisit (souris, toucher, clavier)", async ({
  page,
  hasTouch,
}) => {
  await page.goto("/territoires");
  await pret(page);
  const vignette = page.locator('rect[data-encart="971"]');
  const titre = panneau(page).getByRole("heading", { level: 3 });
  await expect(vignette).toHaveCSS("pointer-events", "all");
  await vignette.scrollIntoViewIfNeeded();
  const boite = await vignette.boundingBox();
  if (boite === null) throw new Error("la vignette de la Guadeloupe n'a pas de boîte");
  // A point of the inset that the island does not cover (its corner, in the sea): the click that the shape's own pixels missed.
  const [x, y] = [boite.x + 4, boite.y + 4];
  expect(
    await page.evaluate(([px, py]) => document.elementFromPoint(px ?? 0, py ?? 0)?.getAttribute("data-encart"), [x, y]),
  ).toBe("971");
  if (hasTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await expect(titre).toHaveText("Guadeloupe");
  await expect(panneau(page).getByRole("status")).toHaveText(
    fr.carteTerritoires.commun.chiffrePeu("Guadeloupe", fr.carteTerritoires.commun.domaines(1, "1")),
  );
  await expect(carte(page)).toHaveAttribute("data-zoom", "oui");
  // Zoomed on it, the insets of the other territories are not drawn, so they are not to be clicked either.
  await expect(page.locator('rect[data-encart="972"]')).toHaveCSS("pointer-events", "none");
  // Nor is the open territory's own inset (its frame is not drawn once the map is zoomed): the sea around it is the map's again.
  await expect(vignette).toHaveCSS("pointer-events", "none");
  // The keyboard goes by the buttons under the map: from « Recentrer », Tab reaches the territory's button, Enter chooses it.
  await page.getByRole("button", { name: fr.carteTerritoires.carte.recentrer }).click();
  await expect(titre).toHaveText(fr.carteTerritoires.carte.regions);
  await expect(page.locator('rect[data-encart="972"]')).toHaveCSS("pointer-events", "all");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("group", { name: fr.carteTerritoires.carte.outreMer }).getByRole("button", { name: "Guadeloupe" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(titre).toHaveText("Guadeloupe");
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

test("carte : l'index des communes se charge une fois, entier, au calme, et la recherche d'une commune centre la carte", async ({
  page,
}) => {
  let chargements = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/territoires/communes.json")) chargements += 1;
  });
  await page.goto("/territoires");
  await pret(page);
  // Fetched whole, once, a moment after the page is shown: a click on a département finds its list there.
  await expect.poll(() => chargements, { timeout: 10_000 }).toBe(1);
  const champ = page.getByLabel(fr.carteTerritoires.commun.recherche.libelle);
  await saisir(champ, "commune exemple 07");
  const resultats = page.locator(".recherche-commune .recherche-resultats");
  await expect(resultats).toContainText("Commune Exemple 07");
  await expect(resultats).toContainText("Ille-et-Vilaine");
  expect(chargements).toBe(1);
  // « Rennes » by its beginning, then a name by one of its words: no accent, no capital.
  await saisir(champ, "renn");
  await expect(resultats.getByRole("link", { name: "Rennes" })).toBeVisible();
  // A choice descends to the commune's département, and lights the commune's row in its list.
  await saisir(champ, "exemple 07");
  await resultats.getByRole("link", { name: "Commune Exemple 07" }).click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
  await expect(panneau(page).locator('.carte-communes li[data-commune="35907"]')).toHaveClass(/choisie/);
  // Opening the list of the communes of a département needs no second load.
  expect(chargements).toBe(1);
  // Typing sends nothing: only the index file was asked for, once.
  await saisir(champ, "zzzz");
  await expect(page.locator(".recherche-etat")).toHaveText(fr.carteTerritoires.commun.recherche.nombre(0));
});

test("carte : la recherche d'une commune n'écrit rien pendant que son index arrive, puis tout d'un coup", async ({
  page,
}) => {
  // The index is held back until the test lets it go (the page asks for it at its first use or a moment after it is shown).
  let liberer = (): void => {};
  const barriere = new Promise<void>((fin) => {
    liberer = fin;
  });
  await page.route("**/territoires/communes.json", async (route) => {
    await barriere;
    await route.continue();
  });
  await page.goto("/territoires");
  await pret(page);
  const champ = page.getByLabel(fr.carteTerritoires.commun.recherche.libelle);
  await saisir(champ, "commune exemple 07");
  const etat = page.locator(".recherche-commune .recherche-etat");
  const resultats = page.locator(".recherche-commune .recherche-resultats");
  for (let i = 0; i < 5; i += 1) {
    await expect(etat).toHaveText("");
    await expect(resultats.locator("li")).toHaveCount(0);
    await expect(page.getByText(/Chargement|Loading/)).toHaveCount(0);
    await page.waitForTimeout(200);
  }
  liberer();
  await expect(resultats).toContainText("Commune Exemple 07");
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
  expect(json.d.map(([dep]) => dep)).toEqual(["35", "56", "971", "977"]);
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
  if (telephone(testInfo)) await page.locator(".navigation-compacte > summary").click();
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

test("carte : une commune d'une collectivité que la carte ne dessine pas s'ouvre par sa page, au clic comme à Entrée", async ({
  page,
}) => {
  await page.goto("/territoires");
  await pret(page);
  const champ = page.getByLabel(fr.carteTerritoires.commun.recherche.libelle);
  const resultats = page.locator(".recherche-commune .recherche-resultats");
  // A click on the result: the link does what a link does, the map has nothing to show of that département.
  await saisir(champ, "gustavia");
  await resultats.getByRole("link", { name: "Gustavia" }).click();
  await expect(page).toHaveURL(/\/communes\/97701-gustavia$/);
  // Enter on the first result does the same.
  await page.goto("/territoires");
  await pret(page);
  await saisir(champ, "gustavia");
  await expect(resultats.getByRole("link", { name: "Gustavia" })).toBeVisible();
  await champ.press("Enter");
  await expect(page).toHaveURL(/\/communes\/97701-gustavia$/);
});

test("carte : un double clic zoome et ne choisit rien, un clic simple choisit", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "le double clic est un geste de souris");
  await page.goto("/territoires");
  await pret(page);
  const large = await largeurDeVue(page);
  await page.locator("#t-35").dblclick();
  await expect.poll(() => largeurDeVue(page)).toBeLessThan(large * 0.7);
  await expect(carte(page)).toHaveAttribute("data-zoom", "oui");
  // Neither click of the double click chose a territory, even after the wait that tells a double click from a click.
  await page.waitForTimeout(700);
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText(fr.carteTerritoires.carte.regions);
  // Inside a région, a double click on a département does not choose it, nor drop it.
  await page.getByRole("button", { name: fr.carteTerritoires.carte.recentrer }).click();
  await page.locator("#t-35").click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Bretagne");
  await page.locator("#t-35").dblclick();
  await page.waitForTimeout(700);
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Bretagne");
  // A single click still chooses it.
  await page.locator("#t-35").click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
});

test("carte : la molette ne retient jamais le défilement de la page", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "la molette est un geste d'ordinateur");
  await page.goto("/territoires");
  await pret(page);
  const defilement = () => page.evaluate(() => window.scrollY);
  const sur = async () => {
    // The pointer over the middle of the map, which is in view.
    await svg(page).scrollIntoViewIfNeeded();
    const b = await svg(page).boundingBox();
    await page.mouse.move((b?.x ?? 0) + (b?.width ?? 0) / 2, (b?.y ?? 0) + (b?.height ?? 0) / 2);
  };
  await sur();
  const large = await largeurDeVue(page);
  // The whole map in view and the wheel going down: the page scrolls, the map stays as it is.
  const avant = await defilement();
  await page.mouse.wheel(0, 300);
  await expect.poll(defilement).toBeGreaterThan(avant);
  expect(await largeurDeVue(page)).toBeCloseTo(large, 0);
  // A horizontal turn is not the map's.
  await sur();
  await page.mouse.wheel(300, 20);
  await page.waitForTimeout(150);
  expect(await largeurDeVue(page)).toBeCloseTo(large, 0);
  // The wheel going up zooms the map...
  await sur();
  await page.mouse.wheel(0, -400);
  await expect.poll(() => largeurDeVue(page)).toBeLessThan(large * 0.9);
  // ... until it is at its nearest: then the wheel going up is the page's again.
  const zoom = page.getByRole("button", { name: fr.carteTerritoires.carte.zoomer, exact: true });
  for (let i = 0; i < 9; i += 1) {
    await zoom.click();
    await page.waitForTimeout(450);
  }
  await expect.poll(() => largeurDeVue(page)).toBeLessThanOrEqual(large / 59);
  await sur();
  const bas = await defilement();
  await page.mouse.wheel(0, -300);
  await expect.poll(defilement).toBeLessThan(bas);
});

test("carte : au téléphone, deux doigts zooment la carte et un doigt fait défiler la page", async ({
  page,
  browserName,
}, testInfo) => {
  test.skip(!telephone(testInfo), "les gestes tactiles sont ceux du téléphone");
  // The two fingers are sent through the Chrome DevTools protocol, which only Chromium has.
  test.skip(browserName !== "chromium", "les deux doigts passent par le protocole de Chromium");
  await page.goto("/territoires");
  await pret(page);
  await svg(page).scrollIntoViewIfNeeded();
  const cdp = await page.context().newCDPSession(page);
  const b = await svg(page).boundingBox();
  const [cx, cy] = [(b?.x ?? 0) + (b?.width ?? 0) / 2, (b?.y ?? 0) + (b?.height ?? 0) / 2];
  const toucher = (type: "touchStart" | "touchMove" | "touchEnd", points: { x: number; y: number; id: number }[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const defilement = () => page.evaluate(() => window.scrollY);
  const large = await largeurDeVue(page);

  // Two fingers moving apart: the map zooms, the page does not scroll (real touch events, through the browser's own
  // handling of touch-action; the pointers are not cancelled).
  const avant = await defilement();
  await toucher("touchStart", [
    { x: cx - 30, y: cy, id: 0 },
    { x: cx + 30, y: cy, id: 1 },
  ]);
  for (let i = 1; i <= 14; i += 1) {
    await toucher("touchMove", [
      { x: cx - 30 - i * 8, y: cy, id: 0 },
      { x: cx + 30 + i * 8, y: cy, id: 1 },
    ]);
  }
  await toucher("touchEnd", []);
  await expect.poll(() => largeurDeVue(page)).toBeLessThan(large * 0.7);
  expect(await defilement()).toBe(avant);

  // One finger swiping up over the map: the page scrolls, the view of the map does not move.
  const vue = await svg(page).getAttribute("viewBox");
  await toucher("touchStart", [{ x: cx, y: cy + 90, id: 0 }]);
  for (let i = 1; i <= 12; i += 1) await toucher("touchMove", [{ x: cx, y: cy + 90 - i * 14, id: 0 }]);
  await toucher("touchEnd", []);
  await expect.poll(defilement).toBeGreaterThan(avant);
  expect(await svg(page).getAttribute("viewBox")).toBe(vue);
});

test("carte : si la liste des communes ne se charge pas, le panneau le dit et propose de réessayer", async ({
  page,
}) => {
  let enPanne = true;
  await page.route("**/territoires/communes.json", (route) =>
    enPanne ? route.fulfill({ status: 503, body: "" }) : route.continue(),
  );
  await page.goto("/territoires");
  await pret(page);
  await page.locator("#t-35").click();
  await bouton(page, /^Ille-et-Vilaine/).click();
  const t = fr.carteTerritoires.commun.recherche;
  await expect(panneau(page).getByRole("heading", { level: 4 })).toHaveText(t.erreur);
  // A new try while the file is still down: the same words.
  await panneau(page).getByRole("button", { name: t.reessayer }).click();
  await expect(panneau(page).getByRole("heading", { level: 4 })).toHaveText(t.erreur);
  // The file is back: the next try loads.
  enPanne = false;
  await panneau(page).getByRole("button", { name: t.reessayer }).click();
  await expect(panneau(page).locator(".carte-communes li")).toHaveCount(23);
});

test("carte : un département choisi avant l'arrivée de l'index attend l'index, et le panneau s'affiche d'un coup, jamais avec « Chargement »", async ({
  page,
}) => {
  const t = fr.carteTerritoires.commun.recherche;
  // Every change of the page is watched from its first byte: the loading line must never have been there, even for a frame.
  await page.addInitScript((mot: string) => {
    const etat = window as unknown as { __chargementVu: boolean };
    etat.__chargementVu = false;
    new MutationObserver(() => {
      if (document.body?.textContent?.includes(mot) === true) etat.__chargementVu = true;
    }).observe(document, { subtree: true, childList: true, characterData: true });
  }, t.chargement);
  // The index comes late (1.2 s): the click on the département comes before it.
  await page.route("**/territoires/communes.json", async (route) => {
    await new Promise((fini) => setTimeout(fini, 1200));
    await route.continue();
  });
  await page.goto("/territoires");
  await pret(page);
  await page.locator("#t-35").click();
  await bouton(page, /^Ille-et-Vilaine/).click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
  await expect(panneau(page).locator(".carte-communes li")).toHaveCount(23);
  expect(await page.evaluate(() => (window as unknown as { __chargementVu: boolean }).__chargementVu)).toBe(false);
});

test("carte : une région d'outre-mer choisie ne laisse aucune forme d'un autre territoire autour d'elle", async ({
  page,
}) => {
  await page.goto("/territoires");
  await pret(page);
  const groupe = page.getByRole("group", { name: fr.carteTerritoires.carte.outreMer });
  const normandie = page.locator('.carte-terr-forme[data-reg="28"]').first();
  const martinique = page.locator("#t-972");
  const visibilite = (cible: ReturnType<Page["locator"]>) => cible.evaluate((e) => getComputedStyle(e).visibility);
  // Nothing chosen: the whole map is drawn.
  await expect(svg(page)).toHaveAttribute("data-outre", "non");
  expect(await visibilite(normandie)).toBe("visible");
  // Guadeloupe: the frame holds the inset stacked under it (Martinique) and metropolitan France beside them, none drawn.
  await groupe.getByRole("button", { name: "Guadeloupe" }).click();
  await expect(svg(page)).toHaveAttribute("data-outre", "oui");
  await expect(carte(page)).toHaveAttribute("data-zoom", "oui");
  await expect.poll(() => visibilite(normandie)).toBe("hidden");
  await expect.poll(() => visibilite(martinique)).toBe("hidden");
  await expect.poll(() => visibilite(page.locator("#t-971"))).toBe("visible");
  await expect.poll(() => visibilite(page.locator(".carte-regions"))).toBe("hidden");
  // A métropolitan région: the shapes around it are back, pale, to be chosen.
  await page.getByRole("button", { name: fr.carteTerritoires.carte.recentrer }).click();
  await page.locator("#t-35").click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Bretagne");
  await expect(svg(page)).toHaveAttribute("data-outre", "non");
  await expect.poll(() => visibilite(normandie)).toBe("visible");
  await expect.poll(() => visibilite(page.locator(".carte-regions"))).toBe("visible");
});

test("carte : la page d'un département a déjà la liste de ses communes : rien n'est chargé, aucun « Chargement »", async ({
  page,
}) => {
  // The index of the communes never arrives: the list of the page's own département is there all the same.
  await page.route("**/territoires/communes.json", () => new Promise(() => {}));
  await page.goto("/departements/35-ille-et-vilaine");
  await pret(page);
  const t = fr.carteTerritoires.commun.recherche;
  await expect(panneau(page).getByRole("heading", { level: 4 })).toHaveText(fr.carteTerritoires.carte.communes("23"));
  await expect(panneau(page).locator(".carte-communes li")).toHaveCount(23);
  await expect(page.getByText(t.chargement)).toHaveCount(0);
});
