import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { dateEn, dateFrDite, nombre, pourcent, pourcentEn } from "../lib/i18n/format";
import { en } from "../lib/i18n/en";
import { fr } from "../lib/i18n/fr";
import { donneesOuvertes as donneesOuvertesEn } from "../lib/i18n/en-donnees";
import { donneesOuvertes } from "../lib/i18n/fr-donnees";
import { erreur } from "../lib/i18n/fr-erreur";
import { citer, PAGES_DE_TEXTE, questionsFrequentes } from "../lib/i18n/fr-textes";
import { CHEMIN_CLE_INDEXNOW, CLE_INDEXNOW } from "../lib/indexnow";
import { ecartsRobots, lecteurDeRobots } from "../scripts/lib/robots-groupes";
import { attendreNoms } from "./scene";
import { PAGES } from "./pages";
import { saisir, telephone } from "./appareil";

// Every kind of page of the full site, door and indexing open, on the made-up published state of
// scripts/donnees-essai.ts: its status, its title, no request to another domain, no console error, no serious or
// critical axe violation, no horizontal scroll, on a computer and a Pixel 7. And the foundations of indexing: one
// H1, a title that ends with the site's name, a description, an absolute canonical address without its query, the
// robots rule of the indexing policy, the sitemaps and the site's structured data.

// The text pages: their sources and the day of their revision, only where the law or a licence asks for them.
for (const p of PAGES_DE_TEXTE) {
  test(`texte : ${p.chemin} donne ses sources et sa date seulement s'il le doit`, async ({ page }) => {
    await page.goto(p.chemin);
    // One source reads as a paragraph, several as a list.
    await expect(page.locator(".texte-sources :is(li, p:not(.texte-revision))")).toHaveCount(p.sources.length);
    await expect(page.locator(".texte-revision")).toHaveCount(p.datee === true ? 1 : 0);
    if (p.datee === true) await expect(page.locator(".texte-revision")).toContainText(dateFrDite(p.revision));
  });
}

/** The robots rule of the indexing policy (docs/referencement.md), indexing open. */
const ROBOTS: [string, string][] = [
  ["/", "index, follow"],
  // Of the State's sites, those that people look for; the others stay for the reader.
  ["/radiographie/impots.gouv.fr", "index, follow"],
  ["/radiographie/senat.fr", "index, follow"],
  ["/radiographie/service.example", "noindex, follow"],
  ["/radiographie/mairie.example", "noindex, follow"],
  ["/ministeres/ministere-de-l-exemple", "index, follow"],
  ["/ministeres/comparer", "noindex, follow"],
  ["/societes/hebergeur-fr", "index, follow"],
  // One domain, and none of the State.
  ["/societes/imperva-inc", "noindex, follow"],
  ["/pays/etats-unis", "index, follow"],
  ["/pays/allemagne", "noindex, follow"],
  ["/journal/2026-11-21", "noindex, follow"],
  ["/regions/53-bretagne", "index, follow"],
  ["/departements/35-ille-et-vilaine", "index, follow"],
  ["/communes/35238-rennes", "noindex, follow"],
  ["/groupements/200000001-metropole-exemple", "noindex, follow"],
  // The legal notices name the publisher: out of the indexes, their links still followed.
  ["/mentions-legales", "noindex, follow"],
  ["/a-propos", "index, follow"],
];

// The publisher's name: the made-up one of playwright.site.config.ts, on the legal
// notices and nowhere else: not in another page, nor in the sitemaps, the Atom feed or llms.txt.
test("le nom de l'éditeur n'est que sur les mentions légales, en français et en anglais", async ({ page, request }) => {
  // Every page of the list, in both languages: more than the default 30 seconds.
  test.setTimeout(120_000);
  const nom = ["Camille", "Exemple"].join(" ");
  const NBSP = " ";
  const mentions = [
    [
      "/mentions-legales",
      `Éditeur et directeur de la publication${NBSP}: ${nom}, particulier, à titre non professionnel.`,
    ],
    [
      "/en/mentions-legales",
      `Publisher and director of the publication: ${nom}, private individual, in a non-professional capacity.`,
    ],
  ] as const;
  for (const [chemin, ligne] of mentions) {
    const reponse = await page.goto(chemin);
    expect(await page.locator("main").innerText(), chemin).toContain(ligne);
    // Out of the indexes by its header too, indexing open.
    expect(reponse?.headers()["x-robots-tag"], chemin).toBe("noindex, follow");
    // Never in its metadata, wherever Next.js streams them (in the head or the body): title, description, social cards,
    // canonical address, structured data.
    const metadonnees = await page.evaluate(() =>
      [
        document.title,
        ...[...document.querySelectorAll("meta")].map((m) => m.getAttribute("content") ?? ""),
        ...[...document.querySelectorAll("link")].map((l) => l.getAttribute("href") ?? ""),
        ...[...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent ?? ""),
      ].join("\n"),
    );
    expect(metadonnees, chemin).not.toContain(nom);
  }
  // Nowhere else: no other page of the list, no sitemap, the Atom feed, llms.txt and llms-full.txt.
  const ailleurs = [
    ...PAGES.map(([adresse]) => adresse).filter((adresse) => !adresse.endsWith("/mentions-legales")),
    "/plans/pages.xml",
    "/journal/flux.xml",
    "/llms.txt",
    "/llms-full.txt",
    "/sitemap.xml",
  ];
  for (const adresse of ailleurs) {
    const texte = await (await request.get(adresse)).text();
    expect(texte, adresse).not.toContain(nom);
  }
  expect(await (await request.get("/plans/pages.xml")).text()).not.toContain("/mentions-legales");
});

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

// The links: every link of the site's own pages leads to a page that answers, on every kind of page. The links
// to other sites are never followed here (no request leaves the machine in a test). A crawl of every kind of page,
// long by nature: two minutes, and once only (the links are the same on a phone).
test("liens : chaque lien interne de chaque type de page mène à une page qui répond", async ({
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
  expect(internes.size).toBeGreaterThan(20);
  const cassees: string[] = [];
  for (const [cible, depuis] of internes) {
    const reponse = await request.get(cible);
    if (reponse.status() >= 400) cassees.push(`${cible} (${reponse.status()}, depuis ${depuis})`);
  }
  expect(cassees).toEqual([]);
});

/** The paths of a sitemap's addresses, in their order. */
const chemins = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1] ?? "").pathname);

for (const [chemin, titre] of PAGES) {
  test(`site complet : ${chemin}`, async ({ page, baseURL }) => {
    const { etrangeres, erreurs } = surveiller(page, new URL(baseURL ?? "http://127.0.0.1:3101").origin);
    const reponse = await page.goto(chemin);
    expect(reponse?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(titre);
    await expect(page.locator("h1")).toHaveCount(1);
    // The brand leads the home's title and heading; the other pages end with it.
    if (chemin === "/") {
      await expect(page).toHaveTitle(/^Sovermap — /);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(/^Sovermap\s+—/);
      await expect(page.locator('meta[name="application-name"]')).toHaveAttribute("content", "Sovermap");
    } else await expect(page).toHaveTitle(/ · Sovermap$/);
    const description = (await page.locator('meta[name="description"]').getAttribute("content")) ?? "";
    expect(description.length).toBeGreaterThanOrEqual(50);
    expect(description.length).toBeLessThanOrEqual(180);
    const canonique = new URL((await page.locator('link[rel="canonical"]').getAttribute("href")) ?? "/", "relative:/");
    expect(canonique.protocol).toMatch(/^https?:$/);
    expect(canonique.pathname).toBe(new URL(chemin, "http://exemple").pathname);
    expect(canonique.search).toBe("");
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

for (const [chemin, regle] of ROBOTS) {
  test(`indexation : ${chemin} en « ${regle} »`, async ({ page }) => {
    await page.goto(chemin);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", regle);
  });
}

test("plans du site : un index de deux sous-plans, qui ne listent que les pages indexables", async ({ request }) => {
  const index = await request.get("/sitemap.xml");
  expect(index.status()).toBe(200);
  const texteIndex = await index.text();
  expect(texteIndex).toContain("<sitemapindex");
  expect(chemins(texteIndex)).toEqual(["/plans/pages.xml", "/plans/radiographies.xml"]);
  const pages = chemins(await (await request.get("/plans/pages.xml")).text());
  expect(pages).toEqual(
    expect.arrayContaining([
      "/",
      "/ministeres",
      "/ministeres/ministere-de-l-exemple",
      "/demarches",
      "/societes",
      "/societes/hebergeur-fr",
      "/pays/etats-unis",
      "/journal",
      "/qualite",
      "/territoires",
      "/regions/53-bretagne",
      "/departements/35-ille-et-vilaine",
    ]),
  );
  expect(pages).not.toContain("/pays/allemagne");
  expect(pages.filter((c) => c.startsWith("/communes/") || c.startsWith("/groupements/"))).toEqual([]);
  expect(pages.filter((c) => c.startsWith("/journal/") || c.startsWith("/radiographie/"))).toEqual([]);
  expect(pages).not.toContain("/societes/imperva-inc");
  // Each page in French, then in English; the régions, the départements and the Radiographies in French only.
  expect(pages).toEqual(expect.arrayContaining(["/en", "/en/ministeres", "/en/societes/hebergeur-fr", "/en/methode"]));
  const enFrancais = pages.filter((c) => c !== "/en" && !c.startsWith("/en/"));
  const enAnglais = pages.filter((c) => c === "/en" || c.startsWith("/en/"));
  expect(enAnglais).toEqual(
    enFrancais.filter((c) => !/^\/(?:regions|departements)\//.test(c)).map((c) => (c === "/" ? "/en" : `/en${c}`)),
  );
  const radiographies = chemins(await (await request.get("/plans/radiographies.xml")).text());
  expect(radiographies).toEqual(["/radiographie/impots.gouv.fr", "/radiographie/senat.fr"]);
});

// The Sitemap line needs the site's configured address (NEXT_PUBLIC_SITE_URL), which this build has not: the unit test
// of app/robots.ts checks it (tests/robots-ia.test.ts).
test("robots.txt : les moteurs lisent chaque page des plans, et aucune des familles hors de l'index", async ({
  request,
}) => {
  const reponse = await request.get("/robots.txt");
  expect(reponse.status()).toBe(200);
  const texte = await reponse.text();
  expect(ecartsRobots(texte, await (await request.get("/plans/radiographies.xml")).text())).toEqual([]);
  const peutLire = lecteurDeRobots(texte);
  const adresses = (
    await Promise.all(["/plans/pages.xml", "/plans/radiographies.xml"].map(async (p) => (await request.get(p)).text()))
  ).flatMap((plan) => [...plan.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map((m) => m[1] || "/"));
  expect(adresses.length).toBeGreaterThan(50);
  for (const robot of ["Googlebot", "bingbot", "OAI-SearchBot"]) {
    expect(
      adresses.filter((a) => !peutLire(robot, a)),
      robot,
    ).toEqual([]);
    for (const ferme of [
      "/radiographie/mairie.example",
      "/radiographie/relais.gouv.fr?mode=expert",
      "/societes/hebergeur-fr?page=2",
      "/communes/35238-rennes",
      "/en/journal/2026-11-22",
    ])
      expect(peutLire(robot, ferme), `${robot} ${ferme}`).toBe(false);
  }
  expect(peutLire("GPTBot", "/radiographie/relais.gouv.fr")).toBe(false);
  expect(peutLire("ChatGPT-User", "/communes/35238-rennes")).toBe(true);
});

test("petits fichiers : security.txt, llms.txt et la clé IndexNow répondent, chacun en texte brut", async ({
  request,
}) => {
  const securite = await request.get("/.well-known/security.txt");
  expect(securite.status()).toBe(200);
  expect(securite.headers()["content-type"]).toMatch(/^text\/plain/);
  expect(await securite.text()).toContain("Contact: mailto:security@sovermap.com");
  const llms = await request.get("/llms.txt");
  expect(llms.status()).toBe(200);
  expect(await llms.text()).toContain("/releases/download/donnees-courant/sovermap-domains.csv");
  const complet = await request.get("/llms-full.txt");
  expect(complet.status()).toBe(200);
  expect(complet.headers()["content-type"]).toMatch(/^text\/plain/);
  const textComplet = await complet.text();
  expect(textComplet).toContain("\n## Français\n");
  expect(textComplet).toContain("\n## English\n");
  expect(textComplet).not.toContain("mentions-legales");
  const cle = await request.get(CHEMIN_CLE_INDEXNOW);
  expect(cle.status()).toBe(200);
  expect(await cle.text()).toBe(CLE_INDEXNOW);
});

test("accueil : les données structurées WebSite et Organization donnent le nom du site, son adresse et son logo", async ({
  page,
}) => {
  await page.goto("/");
  const scripts = page.locator('script[type="application/ld+json"]');
  await expect(scripts).toHaveCount(1);
  const donnees = JSON.parse((await scripts.textContent()) ?? "{}") as { "@graph"?: Record<string, unknown>[] };
  const [site, organisation] = donnees["@graph"] ?? [];
  expect(site?.["@type"]).toBe("WebSite");
  expect(site?.["name"]).toBe(fr.site.name);
  expect(String(site?.["url"])).toMatch(/^https?:\/\/[^/]+\/$/);
  expect(organisation?.["@type"]).toBe("Organization");
  expect(String(organisation?.["logo"])).toMatch(/\/apple-touch-icon\.png$/);
});

test("clavier : le lien d'évitement d'abord, puis chaque élément atteint montre son focus", async ({
  context,
  browserName,
}) => {
  // One walk through every element of several pages: long on a busy machine.
  test.setTimeout(120_000);
  // Safari (and the WebKit of Playwright) leaves links out of the Tab order unless the reader turns it on (Option + Tab otherwise):
  // the walk through links by Tab is proven on the two other engines; the plates and the skip link stay real links.
  test.skip(browserName === "webkit", "Safari ne met pas les liens dans l'ordre de Tab");
  for (const chemin of ["/", "/radiographie/service.example", "/ministeres", "/societes/hebergeur-fr", "/qualite"]) {
    // A new tab for each page: the first Tab then starts at the top of a page nothing has touched (Firefox keeps the
    // focus where the last page left it, in its own bar after a full turn).
    const page = await context.newPage();
    await page.goto(chemin);
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus"), chemin).toHaveText(fr.coque.evitement);
    for (let i = 0; i < 20; i += 1) {
      await page.keyboard.press("Tab");
      const focus = await page.evaluate(() => {
        const e = document.activeElement;
        // The body: the focus has left the page for the browser's own bar, which is the end of the turn.
        if (e === null || e === document.body) return { nom: "body", visible: true, tour: true };
        const s = getComputedStyle(e);
        return {
          nom: `${e.tagName} ${e.textContent?.trim().slice(0, 40) ?? ""}`,
          visible: s.outlineStyle !== "none" && Number.parseFloat(s.outlineWidth) > 0,
          // Back on the skip link: the page has been walked through once.
          tour: e.classList.contains("evitement"),
        };
      });
      if (focus.tour) break;
      expect(focus.visible, `${chemin} : ${focus.nom}`).toBe(true);
    }
    await page.close();
  }
});

test("accessibilité : un lien dans le texte se voit sans la couleur, souligné (WCAG 1.4.1)", async ({ page }) => {
  // Tailwind's preflight sets « text-decoration: inherit » on links: a link in a paragraph, of the text's own colour,
  // could not be told from the words around it. The navigation and the buttons keep their own look.
  for (const [chemin, lien] of [
    ["/methode", "Les enjeux"],
    ["/", fr.atlas.limites.lien],
    ["/radiographie/relais.gouv.fr", fr.radiographie.limitesLien],
  ] as const) {
    await page.goto(chemin);
    const a = page.locator("main p a", { hasText: lien }).first();
    await expect(a, chemin).toHaveCSS("text-decoration-line", "underline");
  }
  await page.goto("/");
  await expect(page.locator(".navigation a").first()).toHaveCSS("text-decoration-line", "none");
});

test("partage : chaque type de page annonce son image, un fichier servi tel quel", async ({ page, request }) => {
  const TYPES: [string, string][] = [
    ["/", "accueil"],
    ["/radiographie/service.example", "radiographie"],
    ["/ministeres/ministere-de-l-exemple", "ministere"],
    ["/societes/hebergeur-fr", "societe"],
    ["/pays/etats-unis", "pays"],
  ];
  for (const [chemin, type] of TYPES) {
    await page.goto(chemin);
    const image = new URL(
      (await page.locator('meta[property="og:image"]').getAttribute("content")) ?? "",
      "relative:/",
    );
    expect(image.protocol, chemin).toMatch(/^https?:$/);
    expect(image.pathname, chemin).toBe(`/partage/${type}.png`);
    const reponse = await request.get(image.pathname);
    expect(reponse.status(), chemin).toBe(200);
    expect(reponse.headers()["content-type"], chemin).toContain("image/png");
  }
});

test("site complet : une page dont les données ne se lisent pas répond une erreur, jamais gardée par le CDN", async ({
  page,
}) => {
  const reponse = await page.goto("/radiographie/panne.example");
  expect(reponse?.status()).toBeGreaterThanOrEqual(500);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(erreur.titre);
});

test("site complet : une Radiographie dont le nom web ne se lit pas répond une erreur, jamais « non déterminé »", async ({
  page,
}) => {
  const reponse = await page.goto("/radiographie/nompanne.example");
  expect(reponse?.status()).toBeGreaterThanOrEqual(500);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(erreur.titre);
});

test("site complet : un domaine que l'état du jour ne publie pas répond 404", async ({ page }) => {
  const reponse = await page.goto("/radiographie/inconnu.example");
  expect(reponse?.status()).toBe(404);
});

// A 404 page never carries an index rule: the one Next writes is `noindex`, and a second tag saying « index, follow » would
// contradict it. An address that no route serves has that one tag alone; a page that finds nothing may carry another
// « noindex » rule beside it, never an « index » one.
test("site complet : l'adresse qu'aucune route ne sert (404) ne porte qu'une balise robots, noindex", async ({
  page,
}) => {
  for (const chemin of ["/page-qui-n-existe-pas", "/en/page-qui-n-existe-pas"]) {
    const reponse = await page.goto(chemin);
    expect(reponse?.status(), chemin).toBe(404);
    await expect(page.locator('meta[name="robots"]'), chemin).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]'), chemin).toHaveAttribute("content", "noindex");
  }
});

test("site complet : une page qui ne trouve rien (404) ne porte jamais une règle index", async ({ page }) => {
  for (const chemin of [
    "/radiographie/inconnu.example",
    "/en/radiographie/mairie.example",
    "/societes/inconnu",
    "/en/societes/inconnu",
    "/regions/99-inconnue",
    "/departements/99-inconnu",
    "/en/regions/99-inconnue",
    "/ministeres/inconnu",
  ]) {
    const reponse = await page.goto(chemin);
    expect(reponse?.status(), chemin).toBe(404);
    const regles = await page
      .locator('meta[name="robots"]')
      .evaluateAll((l) => l.map((m) => m.getAttribute("content")));
    expect(regles.length, chemin).toBeGreaterThan(0);
    for (const regle of regles) expect(regle, chemin).toMatch(/^noindex/);
  }
});

test("site complet : un site servi par la filiale américaine d'un groupe français montre ses deux sièges", async ({
  page,
}) => {
  // The retained seat, the farther one, gives the category and the link; both seats are written below it.
  await page.goto("/radiographie/relais.gouv.fr");
  const pays = fr.radiographie.pays;
  await expect(
    page.getByText(pays.valeur("États-Unis", fr.radiographie.categories["hors d'Europe"])).first(),
  ).toBeVisible();
  await expect(page.getByText(pays.deuxSieges("États-Unis", "France"))).toBeVisible();
  // A company outside Europe whose parent is unknown: no retained seat, so no country, but its category stays.
  await page.goto("/radiographie/bouclier.example");
  const couche = page.locator("#couche-7");
  await expect(couche).toContainText(fr.radiographie.categories["hors d'Europe"]);
  await expect(couche).toContainText(pays.sansMere);
  await expect(couche.locator('a[href^="/pays/"]')).toHaveCount(0);
  // The country's page files it under the United States, the farther seat.
  await page.goto("/pays/etats-unis");
  await expect(page.locator("main")).toContainText("Relais Exemple, Inc.");
});

// A record page prepared at build for every value of the day (dynamicParams = false), the Radiographie of a domain
// that ends in « .gouv.fr » included, answers a real 404 page: its language, one title, one robots rule; never an
// empty page.
test("site complet : la 404 d'une fiche préparée est une vraie page, avec sa langue et son titre", async ({ page }) => {
  for (const chemin of [
    "/societes/inconnu",
    "/en/societes/inconnu",
    "/regions/99-inconnue",
    "/en/regions/99-inconnue",
    "/departements/99-inconnu",
    "/en/departements/99-inconnu",
    "/radiographie/inconnu.gouv.fr",
    "/en/radiographie/inconnu.gouv.fr",
  ]) {
    const reponse = await page.goto(chemin);
    expect(reponse?.status(), chemin).toBe(404);
    await expect(page.locator("html"), chemin).toHaveAttribute("lang", /^(fr|en)$/);
    await expect(page.getByRole("heading", { level: 1 }), chemin).toHaveCount(1);
    // One robots rule, and it keeps the page out of the index: a page that answers 404 never carries another one.
    await expect(page.locator('meta[name="robots"]'), chemin).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]'), chemin).toHaveAttribute("content", /noindex/);
  }
});

test("site complet : l'ancienne adresse d'une société mène pour de bon à la nouvelle, dans les deux langues", async ({
  request,
}) => {
  for (const langue of ["", "/en"]) {
    const reponse = await request.get(`${langue}/societes/incapsula-inc`, { maxRedirects: 0 });
    expect(reponse.status(), langue).toBe(308);
    expect(new URL(reponse.headers()["location"] ?? "", "http://localhost").pathname).toBe(
      `${langue}/societes/imperva-inc`,
    );
    expect((await request.get(`${langue}/societes/imperva-inc`)).status(), langue).toBe(200);
  }
});

// The internal addresses of the views and of the pages prepared at build are no second public address: each one is sent,
// permanently, to the public address (its query goes along), which still answers: no circle between the two.
test("site complet : une adresse interne renvoie vers l'adresse publique, qui reste servie", async ({ request }) => {
  for (const [interne, publique] of [
    ["/preparees/radiographie/relais.gouv.fr", "/radiographie/relais.gouv.fr"],
    ["/en/preparees/radiographie/relais.gouv.fr", "/en/radiographie/relais.gouv.fr"],
    ["/vues/radiographie/relais.gouv.fr?mode=expert", "/radiographie/relais.gouv.fr?mode=expert"],
    ["/en/vues/radiographie/relais.gouv.fr?mode=expert", "/en/radiographie/relais.gouv.fr?mode=expert"],
    ["/vues/societes/hebergeur-fr?page=2", "/societes/hebergeur-fr?page=2"],
    ["/en/vues/societes/hebergeur-fr", "/en/societes/hebergeur-fr"],
  ] as const) {
    const reponse = await request.get(interne, { maxRedirects: 0 });
    expect(reponse.status(), interne).toBe(308);
    const cible = new URL(reponse.headers()["location"] ?? "", "http://localhost");
    expect(cible.pathname + cible.search, interne).toBe(publique);
  }
  for (const publique of [
    "/radiographie/relais.gouv.fr",
    "/en/radiographie/relais.gouv.fr",
    "/radiographie/relais.gouv.fr?mode=expert",
    "/societes/hebergeur-fr",
  ]) {
    expect((await request.get(publique, { maxRedirects: 0 })).status(), publique).toBe(200);
  }
});

test("site complet : l'accueil et chaque Radiographie disent ce que le site montre et ne montre pas", async ({
  page,
}) => {
  const versMethode = "/methode#ce-que-sovermap-montre";
  await page.goto("/");
  const limites = page.locator("section", { has: page.getByRole("heading", { name: fr.atlas.limites.titre }) });
  await expect(limites).toContainText(fr.atlas.limites.montre);
  await expect(limites.getByRole("link", { name: fr.atlas.limites.lien })).toHaveAttribute("href", versMethode);
  await page.goto("/radiographie/relais.gouv.fr");
  const note = page.locator("p", { hasText: fr.radiographie.limites.trim() });
  await expect(note.getByRole("link", { name: fr.radiographie.limitesLien })).toHaveAttribute("href", versMethode);
  // The Method's section the links lead to.
  await page.goto(versMethode);
  await expect(page.locator("#ce-que-sovermap-montre")).toBeVisible();
});

// A région or a département is prepared at build for its one address: another name for it is « not found ».
test("territoires : une adresse au mauvais nom (région, département) ou un territoire absent répond 404", async ({
  request,
}) => {
  expect((await request.get("/departements/35-ille-et-vilaine")).status()).toBe(200);
  expect((await request.get("/departements/35-autre-nom", { maxRedirects: 0 })).status()).toBe(404);
  expect((await request.get("/departements/22-cotes-d-armor")).status()).toBe(404);
  expect((await request.get("/communes/99999-nulle-part")).status()).toBe(404);
  expect((await request.get("/groupements/123456789-inconnu")).status()).toBe(404);
});

// Each page and view rendered on demand has one address, so that the CDN keeps
// one entry for it, never one per made-up address. A key a page does not read, a value it does not use, a domain in capitals or encoded:
// a 308 to the clean address; a page of a list past its end: a 307. A segment that is not one of the site's: « not
// found ». What Next.js cleans before the page (an empty pair, its own keys) is not seen here.
test("adresses propres : une clé inventée ou une valeur inutile renvoie vers l'adresse propre de la page", async ({
  request,
}) => {
  for (const [sale, propre] of [
    ["/radiographie/nuage.example?mode=simple", "/radiographie/nuage.example"],
    ["/radiographie/nuage.example?mode=expert&n=1", "/radiographie/nuage.example?mode=expert"],
    ["/radiographie/NUAGE.example", "/radiographie/nuage.example"],
    ["/societes/hebergeur-fr?page=1", "/societes/hebergeur-fr"],
    ["/societes/hebergeur-fr?page=01", "/societes/hebergeur-fr"],
    ["/communes/35238-rennes?x=1", "/communes/35238-rennes"],
  ] as const) {
    const reponse = await request.get(sale, { maxRedirects: 0 });
    expect(reponse.status(), sale).toBe(308);
    const cible = new URL(reponse.headers()["location"] ?? "", "http://localhost");
    expect(cible.pathname + cible.search, sale).toBe(propre);
  }
  // What the day's data decides is a 307, never read as final by a search engine: a page of a list past its end, a ministry
  // the day's list does not have.
  for (const [sale, propre] of [["/societes/hebergeur-fr?page=9", "/societes/hebergeur-fr"]] as const) {
    const reponse = await request.get(sale, { maxRedirects: 0 });
    expect(reponse.status(), sale).toBe(307);
    const cible = new URL(reponse.headers()["location"] ?? "", "http://localhost");
    expect(cible.pathname + cible.search, sale).toBe(propre);
  }
  const expert = await request.get("/radiographie/nuage.example?mode=expert", { maxRedirects: 0 });
  expect(expert.status()).toBe(200);
  // The Expert view is a page of its own, never the simple view again.
  expect(await expert.text()).not.toBe(await (await request.get("/radiographie/nuage.example")).text());
  // A domain that ends in « .gouv.fr » is prepared at build: the same views, through the routing (lib/vues.ts).
  const expertPrepare = await request.get("/radiographie/relais.gouv.fr?mode=expert", { maxRedirects: 0 });
  expect(expertPrepare.status()).toBe(200);
  expect(await expertPrepare.text()).not.toBe(await (await request.get("/radiographie/relais.gouv.fr")).text());
  for (const [sale, propre] of [
    ["/radiographie/relais.gouv.fr?mode=simple", "/radiographie/relais.gouv.fr"],
    ["/radiographie/relais.gouv.fr?mode=expert&n=1", "/radiographie/relais.gouv.fr?mode=expert"],
    ["/en/radiographie/relais.gouv.fr?mode=simple", "/en/radiographie/relais.gouv.fr"],
  ] as const) {
    const reponse = await request.get(sale, { maxRedirects: 0 });
    expect(reponse.status(), sale).toBe(308);
    const cible = new URL(reponse.headers()["location"] ?? "", "http://localhost");
    expect(cible.pathname + cible.search, sale).toBe(propre);
  }
  // Prepared at build for its one address: a domain in capitals is not that address.
  expect((await request.get("/radiographie/RELAIS.GOUV.FR", { maxRedirects: 0 })).status()).toBe(404);
  // A page or a file prepared at build ignores the query: the same answer, from the same file (the Radiographie of a
  // domain of the « État » perimeter, a company, too).
  for (const [sale, propre] of [
    ["/?fbclid=essai", "/"],
    ["/radiographie/relais.gouv.fr?utm_source=essai", "/radiographie/relais.gouv.fr"],
    ["/en/radiographie/relais.gouv.fr?utm_source=essai", "/en/radiographie/relais.gouv.fr"],
    ["/societes/hebergeur-fr?x=1", "/societes/hebergeur-fr"],
    ["/qualite?utm_source=essai", "/qualite"],
    ["/methode?n=1", "/methode"],
    ["/pays/etats-unis?x=1", "/pays/etats-unis"],
    ["/recherche/index.json?n=1", "/recherche/index.json"],
    ["/territoires/communes.json?n=1", "/territoires/communes.json"],
    ["/journal/flux.xml?n=1", "/journal/flux.xml"],
  ] as const) {
    const reponse = await request.get(sale, { maxRedirects: 0 });
    expect(reponse.status(), sale).toBe(200);
    expect(await reponse.text(), sale).toBe(await (await request.get(propre)).text());
  }
  // Next.js decodes a segment before the page reads it: an encoded one goes to the door's target (lib/porte.ts).
  for (const encodee of ["/pays/%65tats-unis", "/radiographie/nuage%2Eexample", "/societes/hebergeur%2Dfr"]) {
    expect((await request.get(encodee, { maxRedirects: 0 })).status(), encodee).toBe(404);
  }
});

test("navigation : une barre à l'ordinateur, un menu compact au téléphone, et les territoires dedans", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  const menu = page.locator(".navigation-compacte > summary");
  const lien = page.getByRole("link", { name: fr.coque.navigation.territoires, exact: true }).filter({ visible: true });
  if (telephone(testInfo)) {
    // DESIGN.md § 9: on a phone, a single « Menu », closed until asked for.
    await expect(menu).toBeVisible();
    await expect(lien).toHaveCount(0);
    await menu.click();
  } else {
    // On a computer, three families, each closed until asked for; opening one closes the others.
    await expect(menu).toBeHidden();
    const familles = page.locator(".navigation-barre .famille > details > summary");
    await expect(familles).toHaveCount(3);
    await expect(lien).toHaveCount(0);
    await familles.nth(0).click();
    await expect(lien).toHaveCount(1);
    await familles.nth(1).click();
    await expect(lien).toHaveCount(0);
    await familles.nth(0).click();
  }
  await expect(lien).toHaveAttribute("href", "/territoires");
});

// The figure's history is on the Quality page only (nothing on the home page).
test("site complet : l'accueil n'a plus de curseur du temps ni d'historique, en français et en anglais", async ({
  page,
}) => {
  for (const [chemin, titre] of [
    ["/", fr.historique.titre],
    ["/en", en.historique.titre],
  ] as const) {
    await page.goto(chemin);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator(".curseur-temps")).toHaveCount(0);
    await expect(page.getByRole("slider")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: titre })).toHaveCount(0);
    await expect(page.locator(".hist")).toHaveCount(0);
  }
});

test("site complet : la page Qualité montre l'historique du chiffre, des barres depuis zéro et une phrase, en français et en anglais", async ({
  page,
}) => {
  // The made-up history has three days: the first was measured with other rules, the second is the day the new rules
  // began, the third is the day: two comparable days, from 20/11/2026.
  const langues = [
    { chemin: "/qualite", t: fr.historique, date: dateFrDite, pc: pourcent, deux: "deux" },
    { chemin: "/en/qualite", t: en.historique, date: dateEn, pc: pourcentEn, deux: "two" },
  ] as const;
  for (const { chemin, t, date, pc, deux } of langues) {
    await page.goto(chemin);
    const section = page.locator("section.hist");
    await expect(section.getByRole("heading", { name: t.titre })).toBeVisible();
    await expect(section).toContainText(t.compare("0.2.1", date("2026-11-20"), true, false));
    // That day, the proofs of two sites moved the figure: said in a sentence.
    await expect(section).toContainText(t.effetDesPreuves(date("2026-11-20"), pc(0, 1), pc(33.3, 1), deux, true));
    await expect(section.locator(".hist-jour")).toHaveCount(2);
    // The figure of the last day is written in full beside the drawing.
    await expect(section.locator(".hist-dernier")).toContainText(t.barres.date(date("2026-11-21")));
    const valeurs = section.locator("ul.cache li");
    await expect(valeurs).toHaveCount(2);
    await expect(valeurs.nth(0)).toHaveText(t.barres.jour(date("2026-11-20"), pc(33.3, 1)));
    await expect(valeurs.nth(1)).toContainText(date("2026-11-21"));
    // Nothing is stored, nothing is hatched, no table, no legend.
    await expect(section.locator("table, legend, pattern")).toHaveCount(0);
  }
});

test("site complet : la recherche charge son index une fois et trouve un domaine par le début d'un mot", async ({
  page,
}) => {
  let chargements = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/recherche/index.json")) chargements += 1;
  });
  await page.goto("/");
  const champ = page.getByLabel(fr.recherche.libelle);
  await saisir(champ, "serv");
  await expect(page.locator(".recherche-resultats")).toContainText("service.example");
  await saisir(champ, "nuage");
  await expect(page.locator(".recherche-resultats")).toContainText("nuage.example");
  expect(chargements).toBe(1);
});

test("site complet : la recherche de l'accueil n'écrit rien pendant que son index arrive, puis tout d'un coup", async ({
  page,
}) => {
  // The index is held back until the test lets it go: what is typed meanwhile shows no « Chargement », no results,
  // then all the results together.
  let liberer = (): void => {};
  const barriere = new Promise<void>((fin) => {
    liberer = fin;
  });
  await page.route("**/recherche/index.json", async (route) => {
    await barriere;
    await route.continue();
  });
  await page.goto("/");
  const champ = page.getByLabel(fr.recherche.libelle);
  await saisir(champ, "serv");
  const etat = page.locator(".recherche .recherche-etat");
  for (let i = 0; i < 5; i += 1) {
    await expect(etat).toHaveText("");
    await expect(page.locator(".recherche-resultats li")).toHaveCount(0);
    await expect(page.getByText(/Chargement|Loading/)).toHaveCount(0);
    await page.waitForTimeout(200);
  }
  liberer();
  await expect(page.locator(".recherche-resultats")).toContainText("service.example");
});

// « Citer cette page »: each kind of record gives its title, the date of its data and its address.
test("citer : une Radiographie, un ministère, une société et un pays donnent la date de leurs données et leur adresse", async ({
  page,
}) => {
  for (const chemin of [
    "/radiographie/service.example",
    "/ministeres/ministere-de-l-exemple",
    "/societes/hebergeur-fr",
    "/pays/etats-unis",
  ]) {
    await page.goto(chemin);
    const bloc = page.locator("section.citer");
    await expect(bloc.getByRole("heading", { name: fr.citer.titre })).toBeVisible();
    await expect(bloc).toContainText(`données du ${dateFrDite("2026-11-21")}`);
    await expect(bloc.locator(".citer-adresse")).toContainText(chemin);
  }
});

// The démarches: the most used first; a measured name with the company that serves it and the country of
// its seat, a name the day does not measure, a démarche without a usable address; reached from the ministries' list,
// and credited on the open data's page with its edition.
test("démarches : les plus utilisées d'abord, chacune avec le nom de son adresse et qui le sert", async ({ page }) => {
  const t = fr.demarches;
  await page.goto("/demarches");
  // Named by the line above it, which also says what the volume is.
  const lignes = page.getByRole("table", { name: t.tableau }).locator("tbody tr");
  await expect(page.getByText(t.noteVolume)).toBeVisible();
  await expect(lignes.locator("th")).toHaveText([
    "Déclarer un exemple",
    "Demander un document d’exemple",
    "Une démarche sans adresse",
  ]);
  const [mesuree, nonMesuree, sansAdresse] = [lignes.nth(0), lignes.nth(1), lignes.nth(2)];
  // After the démarche's name: its volume, who serves it and the seat, then its address and its ministerial sector.
  await expect(mesuree.locator("td").nth(0)).toHaveText(nombre(1_200_000));
  await expect(mesuree.locator("td").nth(1).getByRole("link", { name: "Hébergeur Exemple" })).toHaveAttribute(
    "href",
    "/societes/hebergeur-fr",
  );
  await expect(mesuree.locator("td").nth(1).locator("p").nth(1)).toHaveText("France");
  await expect(mesuree.locator("td").nth(2)).toHaveText(/^www\.service\.example · ./);
  await expect(nonMesuree.locator("td").nth(1)).toHaveText(t.nonMesure);
  await expect(nonMesuree.locator("td").nth(2)).toHaveText(/^demarche\.ailleurs\.example · ./);
  await expect(sansAdresse.locator("td").nth(0)).toHaveText(t.sansVolume);
  await expect(sansAdresse.locator("td").nth(2)).toHaveText(new RegExp(`^${t.sansAdresse} · .`));
  await expect(page.locator("main")).toContainText(t.source("15", "octobre 2026"));
  await page.goto("/ministeres");
  await expect(page.getByRole("link", { name: t.lien })).toHaveAttribute("href", "/demarches");
  // The attribution of the démarches, on the page that lists the attributions the licences require; the page of the
  // sources leads there, and its contents name every one of its sections.
  await page.goto("/donnees");
  await expect(page.locator(".attributions").first()).toContainText(
    "Observatoire de la qualité des démarches en ligne, édition 15 (octobre 2026)",
  );
  await page.goto("/sources");
  await expect(page.locator('main a[href="/donnees#sources-du-jour"]')).toBeVisible();
  const titres = await page.locator("main h2:not(#texte-sommaire)").allTextContents();
  expect(await page.locator(".texte-sommaire li").allTextContents()).toEqual(titres);
});

// « Comparer deux ministères »: a form of two closed lists, then the two ministries side by side.
test("comparer : deux ministères côte à côte, chacun avec ses domaines et ses exploitants", async ({ page }) => {
  const t = fr.ministeres.comparer;
  await page.goto("/ministeres");
  await page.getByRole("link", { name: t.lien }).click();
  await expect(page).toHaveURL(/\/ministeres\/comparer$/);
  await expect(page.locator("main")).toContainText(t.choisir);
  // The two lists in the reverse order of the pair's page: the page of the pair is the same.
  await page.getByLabel(t.premier).selectOption("ministere-du-second-exemple");
  await page.getByLabel(t.second).selectOption("ministere-de-l-exemple");
  await page.getByRole("button", { name: t.bouton }).click();
  await expect(page).toHaveURL(/\/ministeres\/comparer\/ministere-de-l-exemple\/ministere-du-second-exemple$/);
  // The page shows the pair in the order of its two addresses, whichever way it was asked.
  await expect(page.getByLabel(t.premier)).toHaveValue("ministere-de-l-exemple");
  await expect(page.getByLabel(t.second)).toHaveValue("ministere-du-second-exemple");
  // The facts of the two ministries, then the operators of each, every table named by its title.
  await expect(page.locator("main table")).toHaveCount(3);
  const tableau = page.locator('main table[aria-labelledby="comparer-tableau"]');
  await expect(tableau.locator("thead th")).toHaveCount(3);
  // Short names in the narrow header, the full name in the headings below.
  await expect(tableau.locator("thead th").nth(1)).toHaveText("Exemple");
  await expect(tableau.locator("thead th").nth(2)).toHaveText("Second Exemple");
  await expect(tableau.locator("tfoot td").nth(0)).toHaveText("3");
  await expect(tableau.locator("tfoot td").nth(1)).toHaveText("1");
  await expect(page.getByRole("heading", { name: t.exploitants("Ministère du Second Exemple") })).toBeVisible();
  // The same ministry twice: its own page, the form with it chosen, never an error.
  await page.goto("/ministeres/comparer/aller?a=ministere-de-l-exemple&b=ministere-de-l-exemple");
  await expect(page).toHaveURL(/\/ministeres\/comparer\/ministere-de-l-exemple$/);
  await expect(page.locator("main table")).toHaveCount(0);
  await expect(page.locator("main")).toContainText(t.choisir);
  await expect(page.getByLabel(t.premier)).toHaveValue("ministere-de-l-exemple");
});

// The pages of « Comparer » are prepared at build, one for each pair in the order of its two addresses:
// any other address is « not found », the old address with its query leads to the page of its pair, and the form works
// without JavaScript too, through the answer that puts the pair in order.
test("comparer : une page par paire, dans l'ordre de ses deux adresses ; l'ancienne adresse et le formulaire sans script y mènent", async ({
  browser,
  request,
}) => {
  const t = fr.ministeres.comparer;
  const paire = "/ministeres/comparer/ministere-de-l-exemple/ministere-du-second-exemple";
  expect((await request.get(paire)).status()).toBe(200);
  for (const absente of [
    "/ministeres/comparer/ministere-du-second-exemple/ministere-de-l-exemple",
    "/ministeres/comparer/ministere-inconnu",
    "/ministeres/comparer/ministere-de-l-exemple/ministere-inconnu",
    "/ministeres/comparer/ministere-de-l-exemple/ministere-de-l-exemple",
  ]) {
    expect((await request.get(absente)).status(), absente).toBe(404);
  }
  for (const ancienne of [
    "/ministeres/comparer?a=ministere-de-l-exemple&b=ministere-du-second-exemple",
    "/ministeres/comparer?b=ministere-de-l-exemple&a=ministere-du-second-exemple&x=1",
  ]) {
    const premiere = await request.get(ancienne, { maxRedirects: 0 });
    expect(premiere.status(), ancienne).toBe(307);
    const suite = await request.get(ancienne);
    expect(new URL(suite.url()).pathname + new URL(suite.url()).search, ancienne).toBe(paire);
    expect(suite.status()).toBe(200);
  }
  // One ministry in the old address: its own page.
  const seule = await request.get("/ministeres/comparer?a=ministere-de-l-exemple");
  expect(new URL(seule.url()).pathname + new URL(seule.url()).search).toBe(
    "/ministeres/comparer/ministere-de-l-exemple",
  );
  expect(seule.status()).toBe(200);
  // The answer reads no data and sends back nothing but a ministry's address.
  const aller = await request.get("/ministeres/comparer/aller?a=https://autre.example/&b=ministere-de-l-exemple", {
    maxRedirects: 0,
  });
  expect(aller.status()).toBe(307);
  expect(aller.headers()["location"]).toBe("/ministeres/comparer/ministere-de-l-exemple");
  // Without JavaScript: the form is sent to that answer, which sends the pair to its page.
  const contexte = await browser.newContext({ javaScriptEnabled: false });
  const sansScript = await contexte.newPage();
  try {
    await sansScript.goto("/ministeres/comparer");
    await sansScript.getByLabel(t.premier).selectOption("ministere-du-second-exemple");
    await sansScript.getByLabel(t.second).selectOption("ministere-de-l-exemple");
    await sansScript.getByRole("button", { name: t.bouton }).click();
    await expect(sansScript).toHaveURL(/\/ministeres\/comparer\/ministere-de-l-exemple\/ministere-du-second-exemple$/);
    await expect(sansScript.locator("main table")).toHaveCount(3);
  } finally {
    await contexte.close();
  }
});

// The Journal's Atom feed: served as Atom, well formed, announced by the journal's page.
test("flux : le journal a un flux Atom bien formé, annoncé par sa page", async ({ page, request }) => {
  const reponse = await request.get("/journal/flux.xml");
  expect(reponse.status()).toBe(200);
  expect(reponse.headers()["content-type"]).toContain("application/atom+xml");
  const texte = await reponse.text();
  await page.goto("/journal");
  const lecture = await page.evaluate((xml) => {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    return {
      erreur: doc.getElementsByTagName("parsererror").length,
      entrees: [...doc.getElementsByTagName("entry")].map((e) => e.getElementsByTagName("id")[0]?.textContent ?? ""),
    };
  }, texte);
  expect(lecture.erreur).toBe(0);
  expect(lecture.entrees[0]).toMatch(/[/]journal[/]2026-11-21$/);
  await expect(page.locator('link[rel="alternate"][type="application/atom+xml"]')).toHaveAttribute(
    "href",
    /[/]journal[/]flux[.]xml$/,
  );
  await expect(page.getByRole("link", { name: fr.journal.flux.lien })).toHaveAttribute("href", "/journal/flux.xml");
});

// « Partager »: the browser's own share sheet only; no button without one.
test("partager : le bouton n'apparaît qu'avec la feuille de partage du navigateur, et lui passe l'adresse de la page", async ({
  context,
}) => {
  const sans = await context.newPage();
  await sans.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
  });
  await sans.goto("/radiographie/service.example");
  await expect(sans.locator("section.citer")).toBeVisible();
  await expect(sans.getByRole("button", { name: fr.citer.partager })).toHaveCount(0);

  const avec = await context.newPage();
  await avec.addInitScript(() => {
    const appels: unknown[] = [];
    Object.defineProperty(window, "__partages", { value: appels });
    Object.defineProperty(navigator, "share", {
      value: (donnees: unknown) => {
        appels.push(donnees);
        return Promise.resolve();
      },
      configurable: true,
    });
  });
  await avec.goto("/radiographie/service.example");
  await avec.getByRole("button", { name: fr.citer.partager }).click();
  const partages = await avec.evaluate(() => (window as unknown as { __partages: { url: string }[] }).__partages);
  expect(partages).toHaveLength(1);
  expect(partages[0]?.url).toMatch(/[/]radiographie[/]service[.]example$/);
});

// Printing a Radiographie: the layers and the reference, without the header, the modes or the footer.
test("impression : une Radiographie s'imprime sans en-tête, modes ni pied de page, ses couches et sa référence gardées", async ({
  page,
  browserName,
}) => {
  // The Firefox of the workstation (driven through WebDriver BiDi) does not take the print media emulation: `matchMedia("print")` stays false.
  test.skip(browserName === "firefox", "Firefox n'émule pas le média d'impression");
  await page.goto("/radiographie/service.example");
  await page.emulateMedia({ media: "print" });
  for (const masque of [".entete", ".radiographie-modes", ".pied"])
    await expect(page.locator(masque).first()).toBeHidden();
  await expect(page.locator(".couche").first()).toBeVisible();
  await expect(page.locator("section.citer")).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await expect(page.locator(".entete")).toBeVisible();
  // The keys of the day's files are the content of their column: they are printed.
  await page.goto("/donnees");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".fiche .bouton").first()).toBeVisible();
});

// The Confidentiality page says that Sovermap writes nothing in the browser: no cookie, nothing in localStorage,
// sessionStorage or IndexedDB. Proved on every kind of page, then after what a visitor does: the menu (on a phone), the
// globe, the search and its result, the Expert mode.
test("confidentialité : rien n'est écrit dans le navigateur, sur aucun type de page", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(180_000);
  const rienEcrit = async (ou: string) => {
    expect(await context.cookies(), `cookies : ${ou}`).toEqual([]);
    const stockage = await page.evaluate(async () => ({
      local: window.localStorage.length,
      session: window.sessionStorage.length,
      bases: (await window.indexedDB.databases()).map((b) => b.name ?? "?"),
    }));
    expect(stockage, `stockage : ${ou}`).toEqual({ local: 0, session: 0, bases: [] });
  };
  for (const chemin of [...PAGES.map(([c]) => c), ...PAGES_DE_TEXTE.map((p) => p.chemin)]) {
    await page.goto(chemin);
    await rienEcrit(chemin);
  }
  await page.goto("/");
  if (telephone(testInfo)) {
    await page.locator(".navigation-compacte > summary").click();
    await page.locator(".navigation-compacte > summary").click();
  }
  await page.getByRole("button", { name: fr.globe.recentrer }).click();
  // On a phone the closed menu's panel holds a field of the same name, once the search is loaded: the one in sight.
  await saisir(page.getByLabel(fr.recherche.libelle).filter({ visible: true }), "serv");
  await page.locator(".recherche-resultats a", { hasText: "service.example" }).click();
  await page.waitForURL("**/radiographie/service.example");
  await page.getByRole("link", { name: fr.radiographie.modes.expert, exact: true }).click();
  await page.waitForURL(/mode=expert/);
  await rienEcrit("après le menu, le globe, la recherche et le mode Expert");
  // The territories' map: the descent from the région to the département and the search of a commune write
  // nothing either (its state lives in the history entry and the language link's fragment, never in the browser's storage).
  await page.goto("/territoires");
  await expect(page.locator(".carte-descente")).toHaveAttribute("data-pret", "oui");
  await page.getByRole("button", { name: /^Bretagne/ }).click();
  await page.getByRole("button", { name: fr.carteTerritoires.carte.descendre.departements("2") }).click();
  await page.getByRole("button", { name: /^Ille-et-Vilaine/ }).click();
  await saisir(page.getByLabel(fr.carteTerritoires.commun.recherche.libelle), "renn");
  await expect(page.locator(".recherche-commune .recherche-resultats")).toContainText("Rennes");
  await rienEcrit("après la descente de la carte des territoires et la recherche d'une commune");
});

// The pages of answers: the frequently asked questions and « Citer Sovermap » name figures of the day
// by key; each is read from the day's data, so it is the one the Atlas shows, in each language; and each question has its
// anchor and its answer.
test("questions fréquentes et citer : les chiffres du jour sont ceux de l'Atlas, lus dans les données", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const langues = [
    { prefixe: "", debut: /^Au moins (.+)$/, sans: donneesOuvertes.sansReference },
    {
      prefixe: "/en",
      debut: /^At least (.+)$/,
      sans: donneesOuvertesEn.sansReference,
    },
  ];
  for (const { prefixe, debut, sans } of langues) {
    await page.goto(prefixe === "" ? "/" : prefixe);
    const chiffre = ((await page.locator("#atlas-chiffre").innerText()).trim().match(debut) ?? [])[1] ?? "";
    expect(chiffre, `chiffre de l'Atlas ${prefixe}`).toMatch(/\d/);
    await page.goto(`${prefixe}/questions-frequentes`);
    const principal = page.locator("main");
    await expect(principal).toContainText(chiffre);
    // The summary names the questions, then each question is a section of its own, under the same words.
    const questions = await page.locator(".texte-section h2").allInnerTexts();
    expect(questions.length).toBeGreaterThan(10);
    const liste = page.locator(".texte-sommaire li a");
    expect(await liste.allInnerTexts()).toEqual(questions);
    // Each link of the list is a target of 44 px at least (DESIGN.md § 10), on a phone as on a computer.
    for (const lien of await liste.all()) expect((await lien.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(43.5);
    for (const href of await liste.evaluateAll((liens) => liens.map((a) => a.getAttribute("href") ?? ""))) {
      const ancre = href.split("#")[1] ?? "";
      expect(await page.locator(`section[id="${ancre}"] h2`).count(), href).toBe(1);
    }
    // No figure is a placeholder, and the page names the day of its figures.
    await expect(principal).not.toContainText(/undefined|NaN|\{\w+\}/);
    // « Citer » gives the same figure as an example; the made-up state is never published, so it has no reference to
    // give, and says so (the reference itself: tests/reponses.test.ts).
    await page.goto(`${prefixe}/citer`);
    await expect(page.locator("main")).toContainText(sans);
    await expect(page.locator("main")).toContainText(chiffre);
  }
});

// The glossary and the credits are sections of two other pages: their old addresses, in both languages,
// answer a permanent redirect to the section (the site is built with the door open, as production is).
test("anciennes adresses : le glossaire et les crédits mènent à leur section par une redirection permanente (301)", async ({
  request,
}) => {
  for (const [ancienne, section] of [
    ["/glossaire", "/questions-frequentes#glossaire"],
    ["/credits", "/sources#credits"],
    ["/en/glossaire", "/en/questions-frequentes#glossaire"],
    ["/en/credits", "/en/sources#credits"],
  ] as const) {
    const reponse = await request.get(ancienne, { maxRedirects: 0 });
    expect(reponse.status(), ancienne).toBe(301);
    expect(reponse.headers()["location"], ancienne).toBe(section);
  }
});

test("llms.txt : le chiffre du jour, la référence à citer et les pages qui répondent, lus dans les données", async ({
  request,
}) => {
  const texte = await (await request.get("/llms.txt")).text();
  expect(texte).toContain("## Le chiffre du jour");
  expect(texte).toMatch(/au moins \d[\d,\s\u00a0\u202f]*%/);
  // The made-up state is never published: no reference to cite (the reference itself: tests/llms.test.ts).
  expect(texte).not.toContain("À citer");
  expect(texte).toContain("/questions-frequentes");
  expect(texte).toContain("/en/questions-frequentes");
  expect(texte).not.toContain("mentions-legales");
});

test("plans du site : les pages qui répondent y sont, en français et en anglais, avec le jour de leur texte", async ({
  request,
}) => {
  const xml = await (await request.get("/plans/pages.xml")).text();
  for (const page of [questionsFrequentes, citer]) {
    const entree = xml.split("<url>").find((u) => u.includes(`/${page.chemin.slice(1)}</loc>`)) ?? "";
    expect(entree, page.chemin).toContain(`<lastmod>${page.revision}</lastmod>`);
    expect(entree, page.chemin).toContain(`hreflang="en" href="http://localhost:3101/en${page.chemin}"`);
    expect(entree, page.chemin).toContain(`hreflang="x-default" href="http://localhost:3101${page.chemin}"`);
  }
  // The legal notices stay out.
  expect(xml).not.toContain("mentions-legales");
});

// The folders of the search index hold no page, only the index: both answer the 404 page, never the platform's 500 that
// Vercel gave on 05/12/2026 (lib/porte.ts, REECRITURES_DOSSIER_DE_RECHERCHE). The real proof is probe:prod on a preview.
test("the folders of the search index answer the 404 page, and the index itself stays served", async ({ request }) => {
  for (const chemin of ["/recherche", "/en/recherche"]) {
    const reponse = await request.get(chemin, { maxRedirects: 0 });
    expect(reponse.status(), chemin).toBe(404);
    expect(await reponse.text(), chemin).toContain(fr.notFound.title);
  }
  for (const chemin of ["/recherche/index.json", "/en/recherche/index.json"]) {
    expect((await request.get(chemin, { maxRedirects: 0 })).status(), chemin).toBe(200);
  }
});

test("the tab title of a region and of a department keeps the name first, gives a department's number and fits 70 characters", async ({
  page,
}) => {
  for (const [chemin, debut] of [
    ["/regions/53-bretagne", /^Bretagne\s:/],
    ["/departements/35-ille-et-vilaine", /^Ille-et-Vilaine \(35\)\s:/],
    ["/en/regions/53-bretagne", /^Bretagne:/],
    ["/en/departements/35-ille-et-vilaine", /^Ille-et-Vilaine \(35\):/],
  ] as const) {
    await page.goto(chemin);
    await expect(page, chemin).toHaveTitle(debut);
    expect((await page.title()).length, chemin).toBeLessThanOrEqual(70);
  }
});
