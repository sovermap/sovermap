import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { en } from "../lib/i18n/en";
import { donneesOuvertes } from "../lib/i18n/en-donnees";
import { erreur } from "../lib/i18n/en-erreur";
import { PAGES_DE_TEXTE } from "../lib/i18n/en-textes";
import { dateEn } from "../lib/i18n/format";
import { fr } from "../lib/i18n/fr";
import { attendreNoms } from "./scene";
import { saisir, telephone } from "./appareil";

// The English pages, door and indexing open, on the made-up published state of
// scripts/donnees-essai.ts, on a computer and a Pixel 7: every kind of page under /en, in English (lang="en"), with its
// status, its title, no request to another domain, no console error, no serious or critical axe violation, no horizontal
// scroll; the alternates of both languages (hreflang), the language switch, the English Radiographies of the « État »
// perimeter only, the English search, sitemaps, share images and clean addresses.
const PAGES: [string, string][] = [
  ["/en", en.site.question],
  ["/en/radiographie/service.example", "service.example"],
  ["/en/radiographie/nuage.example?mode=expert", "nuage.example"],
  ["/en/societes", en.societes.titre],
  ["/en/societes/hebergeur-fr", "Hébergeur Exemple"],
  ["/en/ministeres", en.ministeres.titre],
  ["/en/ministeres/ministere-de-l-exemple", "Ministère de l’Exemple"],
  ["/en/ministeres/comparer/ministere-de-l-exemple/ministere-du-second-exemple", en.ministeres.comparer.titre],
  ["/en/demarches", en.demarches.titre],
  ["/en/journal", en.journal.titre],
  ["/en/journal/2026-11-21", en.journal.jour(dateEn("2026-11-21"))],
  ["/en/pays/etats-unis", "United States"],
  ["/en/territoires", en.territoires.titre],
  ["/en/regions/53-bretagne", en.territoires.titrePage("Bretagne")],
  ["/en/departements/35-ille-et-vilaine", en.territoires.titrePage("Ille-et-Vilaine (35)")],
  ["/en/communes/35238-rennes", en.territoires.titreCommune("Rennes")],
  ["/en/groupements/200000001-metropole-exemple", en.territoires.titreGroupement("Métropole Exemple")],
  ["/en/qualite", en.qualite.titre],
  ["/en/donnees", donneesOuvertes.titre],
  ...PAGES_DE_TEXTE.map((p): [string, string] => [p.chemin, p.titre]),
];

/** The pages an index holds in French only (lib/a-l-index.ts): no alternate names them, the reader keeps the switch. */
const enFrancaisSeulement = (chemin: string) => /^(?:\/en)?\/(?:radiographie|regions|departements)\//.test(chemin);

/** The French address of an English one. */
const francaise = (chemin: string) => (chemin === "/en" ? "/" : chemin.replace(/^\/en/, ""));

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

for (const [chemin, titre] of PAGES) {
  test(`anglais : ${chemin}`, async ({ page, baseURL }) => {
    const { etrangeres, erreurs } = surveiller(page, new URL(baseURL ?? "http://127.0.0.1:3101").origin);
    const reponse = await page.goto(chemin);
    expect(reponse?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(titre);
    await expect(page.locator("h1")).toHaveCount(1);
    // The brand leads the home's title and heading; the other pages end with it.
    if (chemin === "/en") {
      await expect(page).toHaveTitle(/^Sovermap — /);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(/^Sovermap\s+—/);
    } else await expect(page).toHaveTitle(/ · Sovermap$/);
    const description = (await page.locator('meta[name="description"]').getAttribute("content")) ?? "";
    expect(description.length).toBeGreaterThanOrEqual(50);
    expect(description.length).toBeLessThanOrEqual(180);
    // Its canonical address is its own, under /en, without its query; its alternates name both languages, the same on
    // both sides, the French one by default; none on a page that an index holds in French only.
    const lien = async (selecteur: string) =>
      new URL((await page.locator(selecteur).first().getAttribute("href")) ?? "/", "relative:/").pathname;
    const sansRequete = new URL(chemin, "http://exemple").pathname;
    expect(await lien('link[rel="canonical"]')).toBe(sansRequete);
    if (enFrancaisSeulement(chemin)) await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
    else {
      expect(await lien('link[rel="alternate"][hreflang="en"]')).toBe(sansRequete);
      expect(await lien('link[rel="alternate"][hreflang="fr"]')).toBe(francaise(sansRequete));
      expect(await lien('link[rel="alternate"][hreflang="x-default"]')).toBe(francaise(sansRequete));
    }
    // The switch, the navigation's last item (« FR · EN »): English in text, French a link to the same page in French.
    const bascule = page.locator(".navigation-barre .langues");
    await expect(bascule.locator('[aria-current="true"]')).toContainText(en.coque.langues.en.code);
    const versFrancais = bascule.locator("a");
    await expect(versFrancais).toContainText(en.coque.langues.fr.code);
    await expect(versFrancais).toContainText(en.coque.langues.fr.nom);
    await expect(versFrancais).toHaveAttribute("lang", "fr");
    await expect(versFrancais).toHaveAttribute("hreflang", "fr");
    expect(new URL((await versFrancais.getAttribute("href")) ?? "", "http://exemple").pathname).toBe(
      francaise(sansRequete),
    );
    // The home page's plates come in with a fade, which axe reads as a low contrast: it measures them once they are there.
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
    expect(etrangeres).toEqual([]);
    expect(erreurs).toEqual([]);
  });
}

// The text pages, in English: their sources and the day of their revision in English, only where they are asked for.
for (const p of PAGES_DE_TEXTE) {
  test(`anglais, texte : ${p.chemin} donne ses sources et sa date seulement s'il le doit`, async ({ page }) => {
    await page.goto(p.chemin);
    // One source reads as a paragraph, several as a list.
    await expect(page.locator(".texte-sources :is(li, p:not(.texte-revision))")).toHaveCount(p.sources.length);
    await expect(page.locator(".texte-revision")).toHaveCount(p.datee === true ? 1 : 0);
    if (p.datee === true) await expect(page.locator(".texte-revision")).toContainText(dateEn(p.revision));
  });
}

test("anglais : chaque page légale dit que la version française fait foi, et mène à elle", async ({ page }) => {
  for (const chemin of ["/en/corrections", "/en/confidentialite", "/en/mentions-legales"]) {
    await page.goto(chemin);
    const avis = page.locator("main p", { hasText: "the French version is authoritative" });
    await expect(avis, chemin).toHaveCount(1);
    const lien = avis.getByRole("link", { name: "the French version" });
    await expect(lien, chemin).toHaveAttribute("href", francaise(chemin));
    await expect(lien, chemin).toHaveAttribute("hreflang", "fr");
    // At the head of the page: after its title, before its lead and its first section.
    const ordre = await page
      .locator("main *")
      .evaluateAll((elements) =>
        ["h1", ".tete > .releve-note", ".chapo", ".texte-section"].map((s) => elements.findIndex((e) => e.matches(s))),
      );
    expect(ordre[0], chemin).toBeGreaterThan(0);
    expect(ordre[0], chemin).toBeLessThan(ordre[1] ?? 0);
    expect(ordre[1], chemin).toBeLessThan(ordre[2] ?? 0);
    expect(ordre[2], chemin).toBeLessThan(ordre[3] ?? 0);
  }
});

test("anglais : chaque page française mène à sa version anglaise, en anglais", async ({ page }) => {
  for (const chemin of ["/", "/ministeres", "/radiographie/service.example", "/societes/hebergeur-fr", "/methode"]) {
    await page.goto(chemin);
    const bascule = page.locator(".navigation-barre .langues");
    await expect(bascule.locator('[aria-current="true"]'), chemin).toContainText(fr.coque.langues.fr.code);
    const versAnglais = bascule.locator("a");
    await expect(versAnglais, chemin).toContainText(fr.coque.langues.en.code);
    await expect(versAnglais, chemin).toContainText(fr.coque.langues.en.nom);
    await expect(versAnglais, chemin).toHaveAttribute("lang", "en");
    await expect(versAnglais, chemin).toHaveAttribute("hreflang", "en");
    await expect(versAnglais, chemin).toHaveAttribute("href", chemin === "/" ? "/en" : `/en${chemin}`);
    await expect(page.locator('link[rel="alternate"][hreflang="en"]'), chemin).toHaveCount(
      enFrancaisSeulement(chemin) ? 0 : 1,
    );
  }
});

// « FR | EN », the navigation's last item (DESIGN.md § 9): in the bar from 52 rem (832 px), where it holds on one line
// with the three families in both languages, and in the full-screen menu below, never beside it.
test("anglais : « FR | EN » finit la navigation, et la barre tient sur une ligne de 832 à 1920 px", async ({
  page,
}, testInfo) => {
  if (telephone(testInfo)) {
    await page.goto("/en");
    const menu = page.locator(".navigation-compacte");
    await expect(menu.locator(".langues")).toBeHidden();
    await menu.locator("summary").click();
    await expect(menu.locator(".langues")).toBeVisible();
    // On a phone the header has no room for the two flags beside the wordmark and « Menu »: the switch is at the foot of the
    // open menu, under the three families.
    const bas = await menu.evaluate((m) => ({
      famille: Math.max(...[...m.querySelectorAll(".familles > li")].map((li) => li.getBoundingClientRect().bottom)),
      langues: m.querySelector(".langues")!.getBoundingClientRect().top,
    }));
    expect(bas.langues).toBeGreaterThanOrEqual(bas.famille);
    return;
  }
  for (const chemin of ["/", "/en"]) {
    await page.goto(chemin);
    for (const largeur of [360, 480, 768, 800, 831, 832, 1024, 1280, 1920]) {
      await page.setViewportSize({ width: largeur, height: 800 });
      const mesure = await page.evaluate(() => {
        const barre = document.querySelector(".navigation-barre");
        const elements = barre === null ? [] : [...barre.querySelectorAll(".familles > li")];
        const hauts = elements.map((e) => Math.round(e.getBoundingClientRect().top));
        return {
          barre: barre !== null && getComputedStyle(barre).display !== "none",
          derniere: elements.at(-1)?.classList.contains("langues") ?? false,
          uneLigne: hauts.length > 0 && Math.max(...hauts) - Math.min(...hauts) < 4,
          defile: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        };
      });
      const ou = `${chemin} à ${largeur} px`;
      expect(mesure.defile, ou).toBe(false);
      expect(mesure.barre, ou).toBe(largeur >= 832);
      if (mesure.barre) {
        expect(mesure.derniere, ou).toBe(true);
        expect(mesure.uneLigne, ou).toBe(true);
      }
    }
  }
});

// The data's own French words on an English page (WCAG 3.1.2): marked in French there, never on a French page.
test("anglais : les mots français des données sont dits en français, sur les pages anglaises seulement", async ({
  page,
}) => {
  await page.goto("/en/qualite");
  // The Quality page's own words (the state of a source) and the period of an edition are English there.
  await expect(
    page.locator('section[aria-labelledby="q-sources"] td', { hasText: "downloaded for this collection" }).first(),
  ).toBeVisible();
  await expect(page.locator('section[aria-labelledby="q-sources"] td', { hasText: "téléchargée" })).toHaveCount(0);
  await page.goto("/en/demarches");
  await expect(page.locator("main")).toContainText("October 2026");
  await expect(page.locator("main")).not.toContainText("octobre 2026");
  await page.goto("/en/donnees");
  await expect(page.locator(".attributions").first()).toContainText("October 2026");
  await expect(page.locator("main")).not.toContainText("octobre 2026");
  await page.goto("/en/radiographie/nuage.example?mode=expert");
  await expect(page.locator('#couche-5 [lang="fr"]').first()).toBeVisible();
  for (const chemin of ["/qualite", "/demarches", "/donnees", "/radiographie/nuage.example?mode=expert", "/"]) {
    await page.goto(chemin);
    await expect(page.locator('main [lang="fr"]'), chemin).toHaveCount(0);
  }
});

test("anglais : une Radiographie hors du périmètre « État » n'a pas de version anglaise", async ({ page, request }) => {
  // The English one answers « not found »; the French one names no English alternate, and its switch leads to the
  // English home page.
  expect((await request.get("/en/radiographie/mairie.example")).status()).toBe(404);
  await page.goto("/radiographie/mairie.example");
  await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
  await expect(page.locator(".navigation-barre .langues a")).toHaveAttribute("href", "/en");
  // An English page leads such a domain to its French Radiographie, and says so; an « État » domain to its English one.
  await page.goto("/en/communes/35238-rennes");
  const versFrancais = page.locator('main a[href="/radiographie/mairie.example"]');
  await expect(versFrancais).toHaveAttribute("hreflang", "fr");
  await page.goto("/en/groupements/200000001-metropole-exemple");
  await expect(page.locator('main a[href="/en/radiographie/nuage.example"]')).toHaveCount(1);
});

test("anglais : une page inconnue répond 404, en français puis en anglais", async ({ page }) => {
  const reponse = await page.goto("/en/page-qui-n-existe-pas");
  expect(reponse?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(fr.notFound.title);
  const anglais = page.locator('main [lang="en"]');
  await expect(anglais).toContainText(en.notFound.lead);
  await expect(anglais.getByRole("link", { name: en.notFound.back })).toHaveAttribute("href", "/en");
});

test("anglais : une page dont les données ne se lisent pas répond une erreur, en anglais", async ({ page }) => {
  // A record that cannot be read says nothing of its perimeter: an error, never kept by the CDN, as in French.
  const reponse = await page.goto("/en/radiographie/panne.example");
  expect(reponse?.status()).toBeGreaterThanOrEqual(500);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(erreur.titre);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("anglais : les liens internes de chaque type de page anglaise mènent à une page qui répond", async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "les liens sont les mêmes sur téléphone");
  test.setTimeout(120_000);
  const internes = new Map<string, string>();
  for (const [chemin] of PAGES) {
    await page.goto(chemin);
    for (const href of await page
      .locator("a[href]")
      .evaluateAll((liens) => liens.map((a) => a.getAttribute("href") ?? ""))) {
      if (!href.startsWith("/") || href.startsWith("//")) continue;
      const cible = href.split("#")[0] ?? "";
      if (cible !== "" && !internes.has(cible)) internes.set(cible, chemin);
    }
  }
  expect([...internes.keys()].filter((c) => c.startsWith("/en")).length).toBeGreaterThan(20);
  const cassees: string[] = [];
  for (const [cible, depuis] of internes) {
    const reponse = await request.get(cible);
    if (reponse.status() >= 400) cassees.push(`${cible} (${reponse.status()}, depuis ${depuis})`);
  }
  expect(cassees).toEqual([]);
});

test("anglais : à l'index comme en français, sauf les radiographies et les territoires", async ({ page }) => {
  for (const [chemin, regle] of [
    ["/en", "index, follow"],
    ["/en/ministeres/ministere-de-l-exemple", "index, follow"],
    ["/en/societes/hebergeur-fr", "index, follow"],
    ["/en/pays/etats-unis", "index, follow"],
    ["/en/radiographie/impots.gouv.fr", "noindex, follow"],
    ["/en/regions/53-bretagne", "noindex, follow"],
    ["/en/departements/35-ille-et-vilaine", "noindex, follow"],
    ["/en/ministeres/comparer", "noindex, follow"],
    ["/en/pays/allemagne", "noindex, follow"],
    ["/en/journal/2026-11-21", "noindex, follow"],
    ["/en/communes/35238-rennes", "noindex, follow"],
  ] as const) {
    await page.goto(chemin);
    await expect(page.locator('meta[name="robots"]'), chemin).toHaveAttribute("content", regle);
  }
});

test("anglais : la recherche charge l'index anglais, nomme les pays en anglais, et ne garde que les domaines de l'État", async ({
  page,
}) => {
  let chargements = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/en/recherche/index.json")) chargements += 1;
  });
  await page.goto("/en");
  const champ = page.getByLabel(en.recherche.libelle);
  await saisir(champ, "united");
  const resultats = page.locator(".recherche-resultats");
  await expect(resultats.getByRole("link", { name: "United States" })).toHaveAttribute("href", "/en/pays/etats-unis");
  await saisir(champ, "serv");
  await expect(resultats.getByRole("link", { name: "service.example" })).toHaveAttribute(
    "href",
    "/en/radiographie/service.example",
  );
  await saisir(champ, "mairie");
  await expect(page.locator(".recherche-etat")).toHaveText(en.recherche.nombre(0));
  expect(chargements).toBe(1);
});

test("anglais : les plans du site nomment chaque page dans ses deux langues, une fiche en français seulement", async ({
  request,
}) => {
  const xml = await (await request.get("/plans/pages.xml")).text();
  expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  expect(xml).toMatch(
    /<loc>[^<]*\/en\/ministeres<\/loc><xhtml:link rel="alternate" hreflang="fr" href="[^"]*\/ministeres"\/>/,
  );
  const radiographies = await (await request.get("/plans/radiographies.xml")).text();
  expect(radiographies).toContain("/radiographie/impots.gouv.fr</loc>");
  expect(radiographies).not.toContain("/en/");
});

test("anglais : chaque type de page annonce son image de partage anglaise, un fichier servi tel quel", async ({
  page,
  request,
}) => {
  for (const [chemin, type] of [
    ["/en", "accueil"],
    ["/en/radiographie/service.example", "radiographie"],
    ["/en/ministeres/ministere-de-l-exemple", "ministere"],
    ["/en/societes/hebergeur-fr", "societe"],
    ["/en/pays/etats-unis", "pays"],
  ] as const) {
    await page.goto(chemin);
    await expect(page.locator('meta[property="og:locale"]'), chemin).toHaveAttribute("content", "en_GB");
    const image = new URL(
      (await page.locator('meta[property="og:image"]').getAttribute("content")) ?? "",
      "relative:/",
    );
    expect(image.pathname, chemin).toBe(`/partage/en/${type}.png`);
    const reponse = await request.get(image.pathname);
    expect(reponse.status(), chemin).toBe(200);
    expect(reponse.headers()["content-type"], chemin).toContain("image/png");
  }
});

test("anglais : une clé inventée ou une valeur inutile renvoie vers l'adresse propre de la page anglaise", async ({
  request,
}) => {
  for (const [sale, propre] of [
    ["/en/radiographie/NUAGE.example", "/en/radiographie/nuage.example"],
    ["/en/radiographie/nuage.example?mode=simple", "/en/radiographie/nuage.example"],
    ["/en/societes/hebergeur-fr?page=1", "/en/societes/hebergeur-fr"],
  ] as const) {
    const reponse = await request.get(sale, { maxRedirects: 0 });
    expect(reponse.status(), sale).toBe(308);
    const cible = new URL(reponse.headers()["location"] ?? "", "http://localhost");
    expect(cible.pathname + cible.search, sale).toBe(propre);
  }
  // The old address of the comparison, with its query, leads to the page of its pair (a 307: the day's list decides).
  {
    const reponse = await request.get(
      "/en/ministeres/comparer?a=ministere-du-second-exemple&b=ministere-de-l-exemple",
      { maxRedirects: 0 },
    );
    expect(reponse.status()).toBe(307);
    const suite = await request.get("/en/ministeres/comparer?a=ministere-du-second-exemple&b=ministere-de-l-exemple");
    expect(new URL(suite.url()).pathname).toBe(
      "/en/ministeres/comparer/ministere-de-l-exemple/ministere-du-second-exemple",
    );
    expect(suite.status()).toBe(200);
  }
  for (const encodee of ["/en/pays/%65tats-unis", "/en/radiographie/nuage%2Eexample"]) {
    expect((await request.get(encodee, { maxRedirects: 0 })).status(), encodee).toBe(404);
  }
});

test("anglais : le journal a son flux Atom anglais, bien formé, annoncé par sa page", async ({ page, request }) => {
  const reponse = await request.get("/en/journal/flux.xml");
  expect(reponse.status()).toBe(200);
  expect(reponse.headers()["content-type"]).toContain("application/atom+xml");
  const texte = await reponse.text();
  expect(texte).toContain('xml:lang="en"');
  await page.goto("/en/journal");
  const lecture = await page.evaluate((xml) => {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    return {
      erreur: doc.getElementsByTagName("parsererror").length,
      entrees: [...doc.getElementsByTagName("entry")].map((e) => e.getElementsByTagName("id")[0]?.textContent ?? ""),
    };
  }, texte);
  expect(lecture.erreur).toBe(0);
  expect(lecture.entrees[0]).toMatch(/[/]en[/]journal[/]2026-11-21$/);
  await expect(page.getByRole("link", { name: en.journal.flux.lien })).toHaveAttribute("href", "/en/journal/flux.xml");
});

test("anglais : la Radiographie dit ses dates et ses pays en anglais", async ({ page }) => {
  await page.goto("/en/radiographie/relais.gouv.fr");
  const pays = en.radiographie.pays;
  await expect(
    page.getByText(pays.valeur("United States", en.radiographie.categories["hors d'Europe"])).first(),
  ).toBeVisible();
  await expect(page.getByText(pays.deuxSieges("United States", "France"))).toBeVisible();
  await expect(page.locator("section.citer")).toContainText(`data of ${dateEn("2026-11-21")}`);
  await expect(page.locator("section.citer .citer-adresse")).toContainText("/en/radiographie/relais.gouv.fr");
});

// The Confidentiality page says that Sovermap writes nothing in the browser: proved on every kind of English page too,
// then after the English search and its result.
test("anglais : rien n'est écrit dans le navigateur, sur aucune page anglaise", async ({ page, context }) => {
  test.setTimeout(120_000);
  const rienEcrit = async (ou: string) => {
    expect(await context.cookies(), `cookies : ${ou}`).toEqual([]);
    const stockage = await page.evaluate(async () => ({
      local: window.localStorage.length,
      session: window.sessionStorage.length,
      bases: (await window.indexedDB.databases()).map((b) => b.name ?? "?"),
    }));
    expect(stockage, `stockage : ${ou}`).toEqual({ local: 0, session: 0, bases: [] });
  };
  for (const [chemin] of PAGES) {
    await page.goto(chemin);
    await rienEcrit(chemin);
  }
  await page.goto("/en");
  await saisir(page.getByLabel(en.recherche.libelle), "serv");
  await page.locator(".recherche-resultats a", { hasText: "service.example" }).click();
  await page.waitForURL("**/en/radiographie/service.example");
  await rienEcrit("après la recherche anglaise");
});

test("anglais : le nom officiel d'un ministère, en français, porte sa langue (RGAA 8.7)", async ({ page }) => {
  await page.goto("/en/ministeres/ministere-de-l-exemple");
  await expect(page.locator("h1")).toHaveAttribute("lang", "fr");
  // On the French page, the title is in the page's own language: no attribute of its own.
  await page.goto("/ministeres/ministere-de-l-exemple");
  expect(await page.locator("h1").getAttribute("lang")).toBeNull();
});
