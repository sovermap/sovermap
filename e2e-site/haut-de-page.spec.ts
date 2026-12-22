import { expect, type Page, test } from "@playwright/test";
import { adressesDuSite, enAnglais } from "./adresses-du-site";

// The top of every page (22/12/2026), in both languages, on a computer and a Pixel 7: the date of the last collection, the
// breadcrumb, the label of the page (a record only), the title, the line behind a title with an accent arc, the lead: the
// same order, the same gaps, the same sizes, whatever the page and however short it is (the content column starts at the
// top: it was centred in the height, and a short page put its title lower than the others).

/** A fraction of a pixel's worth of rounding. */
const TOLERANCE = 0.6;
/** The gap between two blocks of the top of a page: 1.25 rem. */
const ECART = 20;

type Haut = {
  adresse: string;
  /** The blocks found, top to bottom, as they come in the content: their names. */
  ordre: string[];
  /** From the top of the content to its first block. */
  debut: number;
  /** The gaps between one block and the next one, in the same order (px). */
  ecarts: number[];
  /** The size of the text of each block (px). */
  tailles: Record<string, number>;
};

/** The top of a page, read in it. */
async function lireLeHaut(page: Page, adresse: string): Promise<Haut> {
  const haut = await page.evaluate(() => {
    const contenu = document.querySelector("main") as HTMLElement;
    const blocs: [string, Element][] = [];
    const prendre = (nom: string, e: Element | null | undefined) => {
      if (e) blocs.push([nom, e]);
    };
    const enfants = [...contenu.children];
    const titre = contenu.querySelector("[data-titre-page]");
    const rang = (e: Element) => enfants.indexOf(e);
    prendre("date", contenu.querySelector(":scope > .fraicheur"));
    prendre("fil", contenu.querySelector(":scope > .fil-ariane"));
    prendre(
      "etiquette",
      enfants.find((e) => e.classList.contains("etiquette-capitales") && titre !== null && rang(e) < rang(titre)),
    );
    prendre("titre", titre);
    // What comes right after the title: the line that says « outside the European Union », then the lead.
    const suivant = titre?.nextElementSibling ?? null;
    if (suivant?.classList.contains("marque-fil")) {
      prendre("fil-hors-ue", suivant);
      prendre("chapo", suivant.nextElementSibling?.classList.contains("chapo") ? suivant.nextElementSibling : null);
    } else prendre("chapo", suivant?.classList.contains("chapo") ? suivant : null);
    const boite = (e: Element) => e.getBoundingClientRect();
    const premier = blocs[0];
    return {
      ordre: blocs.map(([nom]) => nom),
      debut: premier ? boite(premier[1]).top - boite(contenu).top : 0,
      ecarts: blocs.slice(1).map(([, e], i) => boite(e).top - boite(blocs[i]![1]).bottom),
      tailles: Object.fromEntries(blocs.map(([nom, e]) => [nom, Number.parseFloat(getComputedStyle(e).fontSize)])),
    };
  });
  return { adresse, ...haut };
}

for (const [code, versLaPage] of [
  ["fr", (a: string) => a],
  ["en", enAnglais],
] as const) {
  test(`haut de page (${code}) : le même ordre, les mêmes écarts, les mêmes tailles sur toutes les pages`, async ({
    page,
  }) => {
    const adresses = await adressesDuSite(page.request);
    test.setTimeout(30_000 + adresses.length * 3_000);
    const hauts: Haut[] = [];
    for (const adresse of adresses) {
      const reponse = await page.goto(versLaPage(adresse));
      // The pages that answer « not found » are static: no date, no breadcrumb; their code stands where a record's label does.
      const introuvable = reponse?.status() === 404;
      const h = await lireLeHaut(page, adresse);
      const ou = `${adresse}${introuvable ? " (introuvable)" : ""}`;
      hauts.push(h);
      // The home draws its first screen itself (its title is the figure, in a block with the question and the globe): only its start is compared.
      if (adresse === "/") continue;
      // The order: the date, the breadcrumb, the label, the title, then the line of the accent and the lead.
      const attendu = ["date", "fil", "etiquette", "titre", "fil-hors-ue", "chapo"].filter((b) => h.ordre.includes(b));
      expect(h.ordre, `${ou} : l'ordre du haut de la page`).toEqual(attendu);
      expect(h.ordre, `${ou} : le titre y est`).toContain("titre");
      if (!introuvable) expect(h.ordre.slice(0, 2), `${ou} : la date, puis le fil d'Ariane`).toEqual(["date", "fil"]);
      // The same gap between one block and the next, never another.
      for (const [i, ecart] of h.ecarts.entries())
        expect(ecart, `${ou} : l'écart entre « ${h.ordre[i]} » et « ${h.ordre[i + 1]} »`).toBeCloseTo(ECART, 0);
      // The same sizes: 14 px for the date, the label and the line, 18 px for the lead.
      for (const [bloc, taille] of [
        ["date", 14],
        ["etiquette", 14],
        ["fil-hors-ue", 14],
        ["chapo", 18],
      ] as const)
        if (h.tailles[bloc] !== undefined) expect(h.tailles[bloc], `${ou} : taille de « ${bloc} »`).toBe(taille);
    }
    // The top of the content, to the first block: the same on every page, however short (the column is not centred).
    const [premier, ...autres] = hauts;
    for (const h of autres)
      expect(
        Math.abs(h.debut - (premier?.debut ?? 0)),
        `${h.adresse} : ${h.debut} px sous le haut du contenu, ${premier?.adresse} : ${premier?.debut} px`,
      ).toBeLessThan(TOLERANCE);
  });
}
