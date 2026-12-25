import { expect, type Page, test } from "@playwright/test";
import { formesDuLogo, LOGO_PETIT } from "../lib/design/logo";
import { en } from "../lib/i18n/en";
import { fr } from "../lib/i18n/fr";
import { adressesDuSite, enAnglais, routeDe, routesDesPages, routesNonCouvertes } from "./adresses-du-site";
import { codeLance } from "./appareil";

// The logo of the pages, door and indexing open, on the made-up published state of
// scripts/donnees-essai.ts, in both languages, on a computer and a Pixel 7: the same logo, the same size, at the same
// place and at the same distance, to the left of the title of EVERY page of the site, the pages that answer « not found »
// included. The addresses are not a list of families written here: they come from the site's sitemaps, from its families
// of pages (e2e-site/pages.ts) and from its routes, and the test turns red while a route has no address in the list.
// The mark in the header and in the footer keeps the colour of the text, and the arc of the one in a title takes the
// accent only when the page speaks of a thread outside the European Union (and says it in words).

/** The pages that speak of a thread outside the Union, and those of the same family that do not (read in the page, by hand). */
const HORS_UE = ["/", "/pays/etats-unis", "/societes/cdn-us", "/radiographie/nuage.example"] as const;
const SANS_FIL_HORS_UE = [
  "/pays/allemagne",
  "/societes/hebergeur-fr",
  "/radiographie/service.example",
  "/ministeres",
  "/methode",
  "/qualite",
  "/a-propos",
] as const;

/** A fraction of a pixel's worth of rounding: positions and sizes are read in fractions of a pixel. */
const TOLERANCE = 0.6;
/** The rule of the logo, in em of the title: its size, its distance to the text; and it sits at the middle of the first line. */
const TAILLE_EM = 0.8;
const ECART_EM = 0.4;

type Mesure = {
  adresse: string;
  /** The `<h1>`s and the drawings of the logo in the content of the page (the header and the footer are outside it). */
  nombreDeH1: number;
  nombreDeSignes: number;
  /** The titles written by the component (data-titre-page), and the drawings of the logo inside the one that is the title. */
  nombreDeTitres: number;
  signesDansLeTitre: number;
  /** The `<h1>` is the title; on the Atlas it is the label of the headline figure, which is. */
  h1EstLeTitre: boolean;
  h1EstLEtiquetteDeLAtlas: boolean;
  ariaHidden: string | null;
  focusable: string | null;
  fil: string | null;
  couleurDuTexte: string;
  trait: string;
  contraste: number;
  mots: string[];
  /** The title: its text, its class, its size, the height of its line, and where the logo sits in it (px). */
  texte: string;
  classe: string;
  taille: number;
  ligne: number;
  largeur: number;
  haut: number;
  gauche: number;
  ecart: number;
  /** The left edge of each line of the title's text, and the right edge of the logo. */
  lignes: number[];
  droiteDuLogo: number;
  /** The logo is in the first line of the text, not in a column of its own. */
  logoDansLeTexte: boolean;
};

/** Where the logo of a page is, how it is drawn, and what is around it: read in the page. */
async function mesurer(page: Page, adresse: string): Promise<Mesure> {
  const m = await page.evaluate(() => {
    const canal = (c: string) => {
      const v = Number.parseFloat(c) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    const luminance = (rgb: string) => {
      const [r, g, b] = (rgb.match(/[\d.]+/g) ?? ["0", "0", "0"]).map(canal);
      return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
    };
    const fondDe = (el: Element) => {
      for (let e: Element | null = el; e; e = e.parentElement) {
        const c = getComputedStyle(e).backgroundColor;
        if (c !== "rgba(0, 0, 0, 0)" && c !== "transparent") return c;
      }
      return "rgb(255, 255, 255)";
    };
    const contenu = document.querySelector("main") as HTMLElement;
    const titres = [...contenu.querySelectorAll<HTMLElement>("[data-titre-page]")];
    const titre = titres[0];
    const h1 = contenu.querySelector("h1");
    const signes = [...(titre?.querySelectorAll<SVGSVGElement>(".signe-titre") ?? [])];
    const signe = signes[0];
    const arc = signe?.querySelector<SVGPathElement>(".signe-arc");
    const trait = arc ? getComputedStyle(arc).stroke : "";
    const fond = signe ? fondDe(signe) : "";
    const [a, b] = [luminance(trait), luminance(fond)];
    const texte = titre?.querySelector(":scope > span") ?? null;
    // The left edge of each line of the text: a name made of pieces (an address) has several boxes on one line.
    const debuts = new Map<number, number>();
    if (texte) {
      const noeuds = document.createTreeWalker(texte, NodeFilter.SHOW_TEXT);
      for (let n = noeuds.nextNode(); n; n = noeuds.nextNode()) {
        const plage = document.createRange();
        plage.selectNodeContents(n);
        for (const r of plage.getClientRects()) {
          if (r.width === 0) continue;
          const ligne = Math.round(r.top / 4);
          debuts.set(ligne, Math.min(debuts.get(ligne) ?? r.left, r.left));
        }
      }
    }
    const lignes = [...debuts.entries()].sort((x, y) => x[0] - y[0]).map(([, gauche]) => gauche);
    const rs = signe?.getBoundingClientRect();
    const rt = titre?.getBoundingClientRect();
    return {
      nombreDeH1: contenu.querySelectorAll("h1").length,
      nombreDeSignes: contenu.querySelectorAll(".signe").length,
      nombreDeTitres: titres.length,
      signesDansLeTitre: signes.length,
      h1EstLeTitre: h1 !== null && h1.hasAttribute("data-titre-page"),
      h1EstLEtiquetteDeLAtlas:
        h1?.classList.contains("question") === true &&
        contenu.querySelector("#atlas-chiffre[data-titre-page]") !== null,
      ariaHidden: signe?.getAttribute("aria-hidden") ?? null,
      focusable: signe?.getAttribute("focusable") ?? null,
      fil: signe?.getAttribute("data-fil") ?? null,
      couleurDuTexte: signe ? getComputedStyle(signe).color : "",
      trait,
      contraste: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      mots: [...contenu.querySelectorAll(".marque-fil")].map((e) => e.textContent ?? ""),
      texte: (texte?.textContent ?? "").trim(),
      classe: titre?.className ?? "",
      taille: titre ? Number.parseFloat(getComputedStyle(titre).fontSize) : 0,
      ligne: titre ? Number.parseFloat(getComputedStyle(titre).lineHeight) : 0,
      largeur: rs?.width ?? 0,
      haut: rs && rt ? rs.top - rt.top : 0,
      gauche: rs && rt ? rs.left - rt.left : 0,
      ecart: rs && lignes[0] !== undefined ? lignes[0] - rs.right : 0,
      lignes,
      droiteDuLogo: rs?.right ?? 0,
      logoDansLeTexte: titre !== undefined && getComputedStyle(titre).display === "block",
    };
  });
  return { adresse, ...m };
}

/** What every title of the site has, whatever its page. */
function verifierLeTitre(m: Mesure): void {
  const ou = m.adresse;
  expect(m.nombreDeH1, `${ou} : un seul titre de premier niveau`).toBe(1);
  expect(m.nombreDeTitres, `${ou} : un seul titre écrit par le composant`).toBe(1);
  expect(
    m.h1EstLeTitre || m.h1EstLEtiquetteDeLAtlas,
    `${ou} : le <h1> passe par le composant (ou est l'étiquette du chiffre de l'Atlas)`,
  ).toBe(true);
  // Exactly one logo in the content of the page, and it is the one of the title (the header and the footer have theirs, outside).
  expect(m.nombreDeSignes, `${ou} : un seul logo dans le contenu`).toBe(1);
  expect(m.signesDansLeTitre, `${ou} : un seul logo dans le titre`).toBe(1);
  expect(m.ariaHidden, ou).toBe("true");
  expect(m.focusable, ou).toBe("false");
  expect(m.texte, `${ou} : le titre a un texte`).not.toBe("");
  // The rule, in em of the title: its size, its height, its distance to the text, and the text starts after it.
  const e = m.taille;
  expect(e, `${ou} : taille du titre`).toBeGreaterThan(0);
  expect(Math.abs(m.largeur - TAILLE_EM * e), `${ou} : logo de ${m.largeur} px pour un titre de ${e} px`).toBeLessThan(
    TOLERANCE,
  );
  expect(Math.abs(m.gauche), `${ou} : le logo est au bord gauche du titre`).toBeLessThan(TOLERANCE);
  expect(
    Math.abs(m.haut + m.largeur / 2 - m.ligne / 2),
    `${ou} : logo à ${m.haut} px du haut d'un titre de ${e} px, sur une ligne de ${m.ligne} px`,
  ).toBeLessThan(TOLERANCE);
  expect(
    Math.abs(m.ecart - ECART_EM * e),
    `${ou} : ${m.ecart} px entre le logo et le texte, pour un titre de ${e} px`,
  ).toBeLessThan(TOLERANCE);
  // A second line starts under the text, never under the logo; but on a phone a question or an official name takes the whole
  // width (app/globals.css): its logo sits in the text, and its lines start at the edge of the title.
  expect(m.lignes.length, `${ou} : le texte du titre a des lignes`).toBeGreaterThan(0);
  if (m.logoDansLeTexte) {
    expect(m.classe, ou).toContain("titre-long");
    for (const gauche of m.lignes.slice(1))
      expect(Math.abs(gauche - (m.droiteDuLogo - m.largeur)), `${ou} : une ligne part du bord du titre`).toBeLessThan(
        TOLERANCE,
      );
    return;
  }
  for (const gauche of m.lignes) {
    expect(
      Math.abs(gauche - (m.lignes[0] ?? 0)),
      `${ou} : une ligne du titre ne part pas sous le texte de la première`,
    ).toBeLessThan(TOLERANCE);
    expect(gauche, `${ou} : une ligne du titre part sous le logo`).toBeGreaterThanOrEqual(m.droiteDuLogo);
  }
}

for (const [code, mots, versLaPage] of [
  ["fr", fr, (a: string) => a],
  ["en", en, enAnglais],
] as const) {
  test(`logo (${code}) : chaque titre de chaque page a un logo, le même, à la même place`, async ({ page }) => {
    const adresses = await adressesDuSite(page.request);
    expect(adresses.length, "les adresses du site").toBeGreaterThan(30);
    test.setTimeout(30_000 + adresses.length * 4_000);
    const mesures: Mesure[] = [];
    for (const adresse of adresses) {
      const reponse = await page.goto(versLaPage(adresse));
      const statut = reponse?.status() ?? 0;
      expect([200, 404], `${adresse} : ${statut}`).toContain(statut);
      const m = await mesurer(page, adresse);
      verifierLeTitre(m);
      // A page that answers « not found » is the page of that name: the global one is in French, even behind /en.
      if (statut === 404) expect([fr.notFound.title, en.notFound.title], adresse).toContain(m.texte);
      // The title is the name of the page, as the page says it: the logo adds nothing to its name (the Atlas's label is in capitals).
      if (!m.h1EstLEtiquetteDeLAtlas) {
        const titre = (await page.getByRole("heading", { level: 1 }).innerText()).trim();
        await expect(page.getByRole("heading", { level: 1, name: titre, exact: true }), adresse).toHaveCount(1);
      }
      mesures.push(m);
    }
    // At an equal size of title, the same logo, at the same place, at the same distance: from one page to the other.
    const parTaille = new Map<number, Mesure[]>();
    for (const m of mesures) {
      const cle = Math.round(m.taille * 100);
      parTaille.set(cle, [...(parTaille.get(cle) ?? []), m]);
    }
    for (const groupe of parTaille.values()) {
      const [premier, ...autres] = groupe;
      if (premier === undefined) continue;
      for (const m of autres) {
        const de = `${m.adresse} et ${premier.adresse} (titres de ${m.taille} px)`;
        expect(Math.abs(m.largeur - premier.largeur), `taille du logo : ${de}`).toBeLessThan(TOLERANCE);
        expect(Math.abs(m.haut - premier.haut), `place du logo : ${de}`).toBeLessThan(TOLERANCE);
        expect(Math.abs(m.gauche - premier.gauche), `bord du logo : ${de}`).toBeLessThan(TOLERANCE);
        expect(Math.abs(m.ecart - premier.ecart), `écart du logo : ${de}`).toBeLessThan(TOLERANCE);
      }
    }
  });

  test(`logo (${code}) : l'arc ne prend l'accent que sur une page qui parle d'un fil hors de l'Union, et la page le dit en mots`, async ({
    page,
  }) => {
    const adresses = [...new Set([...(await adressesDuSite(page.request)), ...HORS_UE, ...SANS_FIL_HORS_UE])];
    test.setTimeout(30_000 + adresses.length * 4_000);
    await page.goto(versLaPage("/"));
    const accent = await page.evaluate(() => {
      const el = document.createElement("i");
      el.style.color = "var(--color-accent)";
      document.body.append(el);
      const c = getComputedStyle(el).color;
      el.remove();
      return c;
    });
    const pourcentDeLAtlas = Number((await page.locator("#atlas-chiffre").innerText()).match(/\d+/)?.[0] ?? "0");
    const vus = new Map<string, Mesure>();
    for (const adresse of adresses) {
      await page.goto(versLaPage(adresse));
      vus.set(adresse, await mesurer(page, adresse));
    }
    for (const [adresse, m] of vus) {
      if (m.fil === "hors-ue") {
        expect(m.trait, adresse).toBe(accent);
        // WCAG 2.2, 1.4.11: a graphical object needs 3:1 against its ground.
        expect(m.contraste, adresse).toBeGreaterThanOrEqual(3);
        // Never the colour alone: on every page but the Atlas (whose definition says it under the figure), a line says it;
        // for a country, that the seat it holds is outside the Union; for a site or an operator, that either seat is.
        const ligne = adresse.startsWith("/pays/") ? mots.coque.filHorsUE : mots.coque.filExploitantHorsUE;
        if (adresse !== "/") expect(m.mots, adresse).toEqual([ligne]);
      } else {
        // Everywhere else the logo is the colour of the text, whole, and the page says nothing of a thread outside the Union.
        expect(m.fil, adresse).toBeNull();
        expect(m.trait, adresse).toBe(m.couleurDuTexte);
        expect(m.mots, adresse).toEqual([]);
      }
    }
    for (const adresse of HORS_UE) {
      // The Atlas's arc follows its own figure (« at least N % »): the accent only above zero.
      const attendu = adresse === "/" && pourcentDeLAtlas === 0 ? null : "hors-ue";
      expect(vus.get(adresse)?.fil ?? null, adresse).toBe(attendu);
    }
    for (const adresse of SANS_FIL_HORS_UE) {
      expect(vus.has(adresse), `${adresse} : une adresse à lire`).toBe(true);
      expect(vus.get(adresse)?.fil ?? null, adresse).toBeNull();
    }
  });

  test(`logo (${code}) : un titre sur deux lignes repart sous le texte, ou du bord pour un nom officiel, à 360 px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    for (const adresse of [
      "/",
      "/a-propos",
      "/qualite",
      "/pays/etats-unis",
      "/societes/hebergeur-fr",
      "/ministeres/ministere-de-l-exemple",
      "/regions/53-bretagne",
      "/page-qui-n-existe-pas",
    ]) {
      await page.goto(versLaPage(adresse));
      await codeLance(page);
      // A name that needs two lines at this width, then one that needs more.
      for (const nom of [
        "Un titre de cinquante caracteres, ni plus ni moins",
        "Un nom de quatre-vingts signes environ, bien plus long que la ligne, et encore un peu plus",
      ]) {
        await page.evaluate((texte) => {
          const boite = document.querySelector("main [data-titre-page] > span");
          if (boite) boite.textContent = texte;
        }, nom);
        const m = await mesurer(page, adresse);
        verifierLeTitre(m);
        expect(m.lignes.length, `${adresse} : « ${nom} » tient sur plusieurs lignes à 360 px`).toBeGreaterThan(1);
      }
    }
  });

  test(`logo (${code}) : le plus long des noms garde la règle, le logo dans le texte, à la même place et au même écart`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto(versLaPage("/ministeres/ministere-de-l-exemple"));
    await codeLance(page);
    await page.evaluate(() => {
      const titre = document.querySelector("main [data-titre-page]");
      const boite = titre?.querySelector(":scope > span");
      if (!titre || !boite) throw new Error("pas de titre");
      boite.textContent =
        "Ministère de la Transition écologique, de la Biodiversité et des Négociations internationales sur le Climat et la Nature";
      titre.className = "titre-page titre-marque titre-long";
    });
    const m = await mesurer(page, "ministère au nom de plus de cent caractères");
    verifierLeTitre(m);
    expect(m.taille, "la taille des noms officiels à 360 px").toBe(26);
    expect(m.lignes.length, "six lignes au plus").toBeLessThanOrEqual(6);
  });

  test(`logo (${code}) : le signe de l'en-tête et du pied reste de la couleur du texte`, async ({ page }) => {
    await page.goto(versLaPage("/methode"));
    const petit = formesDuLogo(LOGO_PETIT).arc;
    for (const [lieu, taille] of [
      [".entete .logo .signe", 26],
      [".pied-marque .signe", 22],
    ] as const) {
      const signe = page.locator(lieu);
      await expect(signe, lieu).toHaveCount(1);
      await expect(signe, lieu).toHaveAttribute("width", String(taille));
      await expect(signe, lieu).toHaveAttribute("aria-hidden", "true");
      await expect(signe, lieu).not.toHaveAttribute("data-fil", /.*/);
      await expect(signe.locator(".signe-arc"), lieu).toHaveAttribute("d", petit);
      const [trait, texte] = await signe.evaluate((el) => [
        getComputedStyle(el.querySelector(".signe-arc") as Element).stroke,
        getComputedStyle(el).color,
      ]);
      expect(trait, lieu).toBe(texte);
    }
    // The link home keeps its name, whatever the mark beside the word.
    await expect(page.locator(".entete .logo")).toHaveAttribute("aria-label", mots.coque.logo);
  });
}

test("logo : chaque route de page a une adresse dans la liste, en français comme en anglais", async ({ page }) => {
  const routes = routesDesPages();
  // The two languages have the same pages.
  expect(routes.en, "les routes anglaises sont les routes françaises").toEqual(routes.fr);
  expect(routes.fr.length).toBeGreaterThan(20);
  const reconnues: string[] = [];
  for (const adresse of await adressesDuSite(page.request)) {
    if ((await page.request.get(adresse)).status() === 200) reconnues.push(adresse);
  }
  // A route no address of the list reaches is a family of pages the logo test would not read: add its address to the list.
  expect(routesNonCouvertes(reconnues, routes.fr), "routes sans adresse dans la liste").toEqual([]);
  expect(routeDe("/ministeres/comparer", routes.fr)).toBe("/ministeres/comparer");
  expect(routeDe("/ministeres/ministere-de-l-exemple", routes.fr)).toBe("/ministeres/[slug]");
});

test("logo : la page se lit comme avant, le titre garde son nom et rien ne bouge au chargement", async ({ page }) => {
  // The marks are in the page's own HTML (no image, no request, no script): the same markup before and after hydration.
  const html = await (await page.request.get("/pays/etats-unis")).text();
  expect(html.match(/class="signe signe-titre"/g)).toHaveLength(1);
  expect(html).not.toMatch(/<img[^>]+logo|logo[^"]*\.(png|svg)/i);
  // A page that speaks of no thread outside the Union carries no accent marker in its HTML.
  expect(await (await page.request.get("/methode")).text()).not.toContain("data-fil=");
  await page.addInitScript(() => {
    new PerformanceObserver((liste) => {
      for (const e of liste.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[])
        if (!e.hadRecentInput) (window as unknown as { __decalage: number }).__decalage += e.value;
    }).observe({ type: "layout-shift", buffered: true });
    (window as unknown as { __decalage: number }).__decalage = 0;
  });
  for (const adresse of ["/pays/etats-unis", "/a-propos", "/qualite", "/page-qui-n-existe-pas"]) {
    await page.goto(adresse);
    await page.waitForLoadState("load");
    const decalages = await page.evaluate(() => (window as unknown as { __decalage: number }).__decalage);
    expect(decalages, adresse).toBeLessThan(0.02);
  }
});
