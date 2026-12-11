import { expect, type Page, test } from "@playwright/test";
import { formesDuLogo, LOGO_FIDELE, LOGO_PETIT } from "../lib/design/logo";
import { en } from "../lib/i18n/en";
import { fr } from "../lib/i18n/fr";

// The logo of the pages (A and D of the logo, chosen on 04/12/2026), door and indexing open, on the made-up published
// state of scripts/donnees-essai.ts, in both languages, on a computer and a Pixel 7: the mark beside the word in the header
// and the footer, the faithful drawing on the not-found page, and the landmark beside the title of the 17 families of
// pages, its arc in the accent only when the page speaks of a thread outside the European Union (and the words that say it).
const FAMILLES = [
  "/",
  "/ministeres",
  "/ministeres/ministere-de-l-exemple",
  "/ministeres/comparer?a=ministere-de-l-exemple&b=ministere-du-second-exemple",
  "/societes",
  "/societes/hebergeur-fr",
  "/territoires",
  "/regions/53-bretagne",
  "/departements/35-ille-et-vilaine",
  "/communes/35238-rennes",
  "/groupements/200000001-metropole-exemple",
  "/journal",
  "/journal/2026-11-21",
  "/methode",
  "/donnees",
  "/pays/etats-unis",
  "/radiographie/service.example",
] as const;

/** The pages that speak of a thread outside the Union, and those of the same family that do not. */
const HORS_UE = ["/", "/pays/etats-unis", "/societes/cdn-us", "/radiographie/nuage.example"] as const;
const SANS_FIL_HORS_UE = [
  "/pays/allemagne",
  "/societes/hebergeur-fr",
  "/radiographie/service.example",
  "/ministeres",
  "/methode",
] as const;

const enAnglais = (chemin: string) => (chemin === "/" ? "/en" : `/en${chemin}`);

/** Where the landmark of a page is, how it is drawn, and what is around it: read in the page. */
async function releverMarque(page: Page) {
  return page.evaluate(() => {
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
    const marques = [...document.querySelectorAll<SVGSVGElement>("main .signe-titre")];
    const m = marques[0];
    const arc = m?.querySelector<SVGPathElement>(".signe-arc");
    const trait = arc ? getComputedStyle(arc).stroke : "";
    const fond = m ? fondDe(m) : "";
    const [a, b] = [luminance(trait), luminance(fond)];
    return {
      nombre: marques.length,
      ariaHidden: m?.getAttribute("aria-hidden") ?? null,
      focusable: m?.getAttribute("focusable") ?? null,
      fil: m?.getAttribute("data-fil") ?? null,
      couleurDuTexte: m ? getComputedStyle(m).color : "",
      trait,
      contraste: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      dansLeTitre: Boolean(m?.closest("h1, .chiffre-titre")),
      largeur: m ? m.getBoundingClientRect().width : 0,
      mots: [...document.querySelectorAll("main .marque-fil")].map((e) => e.textContent ?? ""),
    };
  });
}

for (const [code, mots, versLaPage] of [
  ["fr", fr, (c: string) => c],
  ["en", en, enAnglais],
] as const) {
  test(`logo (${code}) : le repère précède le titre de chacune des 17 familles de pages, caché des lecteurs d'écran`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    expect(FAMILLES).toHaveLength(17);
    for (const famille of FAMILLES) {
      const chemin = versLaPage(famille);
      await page.goto(chemin);
      const m = await releverMarque(page);
      expect(m.nombre, chemin).toBe(1);
      expect(m.dansLeTitre, chemin).toBe(true);
      expect(m.ariaHidden, chemin).toBe("true");
      expect(m.focusable, chemin).toBe("false");
      // The title keeps its own name: the mark adds nothing to it (the Atlas's title is its headline figure).
      if (famille !== "/") {
        const titre = (await page.getByRole("heading", { level: 1 }).innerText()).trim();
        await expect(page.getByRole("heading", { level: 1, name: titre, exact: true }), chemin).toHaveCount(1);
      }
      // 0.8 em of the title: 26 to 42 px, and as little as 12 px on a long name, whose title is smaller (E.3 of chantier 6);
      // never a jump of the page.
      expect(m.largeur, chemin).toBeGreaterThanOrEqual(12);
      expect(m.largeur, chemin).toBeLessThanOrEqual(44);
    }
  });

  test(`logo (${code}) : l'arc ne prend l'accent que sur une page qui parle d'un fil hors de l'Union, et la page le dit en mots`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const accent = await (async () => {
      await page.goto(versLaPage("/"));
      return page.evaluate(() => {
        const el = document.createElement("i");
        el.style.color = "var(--color-accent)";
        document.body.append(el);
        const c = getComputedStyle(el).color;
        el.remove();
        return c;
      });
    })();
    for (const famille of HORS_UE) {
      const chemin = versLaPage(famille);
      await page.goto(chemin);
      const m = await releverMarque(page);
      // The Atlas's arc follows its own figure (« at least N % »): the accent only above zero.
      if (famille === "/") {
        const pourcent = Number((await page.locator("#atlas-chiffre").innerText()).match(/\d+/)?.[0] ?? "0");
        if (pourcent === 0) {
          expect(m.fil, chemin).toBeNull();
          continue;
        }
      }
      expect(m.fil, chemin).toBe("hors-ue");
      expect(m.trait, chemin).toBe(accent);
      // WCAG 2.2, 1.4.11: a graphical object needs 3:1 against its ground.
      expect(m.contraste, chemin).toBeGreaterThanOrEqual(3);
      // Never the colour alone: on every page but the Atlas (whose definition says it under the figure), a line says it.
      if (famille !== "/") expect(m.mots, chemin).toEqual([mots.coque.filHorsUE]);
    }
    for (const famille of SANS_FIL_HORS_UE) {
      const chemin = versLaPage(famille);
      await page.goto(chemin);
      const m = await releverMarque(page);
      expect(m.fil, chemin).toBeNull();
      expect(m.trait, chemin).toBe(m.couleurDuTexte);
      expect(m.mots, chemin).toEqual([]);
    }
  });

  test(`logo (${code}) : le signe de l'en-tête et du pied reste de la couleur du texte, celui de la page introuvable est le dessin fidèle`, async ({
    page,
  }) => {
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
    // The not-found page: the faithful drawing at 72 px, above the code.
    const reponse = await page.goto(versLaPage("/page-qui-n-existe-pas"));
    expect(reponse?.status()).toBe(404);
    const grand = page.locator("main .signe-introuvable");
    await expect(grand).toHaveAttribute("width", "72");
    await expect(grand.locator(".signe-arc")).toHaveAttribute("d", formesDuLogo(LOGO_FIDELE).arc);
  });
}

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
  await page.goto("/pays/etats-unis");
  await page.waitForLoadState("load");
  const decalages = await page.evaluate(() => (window as unknown as { __decalage: number }).__decalage);
  expect(decalages).toBeLessThan(0.02);
});
