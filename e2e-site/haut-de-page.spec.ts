import { expect, type Page, test } from "@playwright/test";
import { adressesDuSite, enAnglais } from "./adresses-du-site";

// The top of every page, in both languages, on a computer and a Pixel 7: where one is and the day of the last collection,
// the title, the line behind a title with an accent arc, the facts between two rules, the text and its note, then what
// follows: the same order, the same gaps, the same sizes, whatever the page and however short it is.

/** A fraction of a pixel's worth of rounding. */
const TOLERANCE = 0.6;
/** The order of the blocks, for the eye and in the code. */
const ORDRE = ["fil", "date", "titre", "fil-hors-ue", "précision", "cartouche", "chapo", "note", "suite"] as const;

type Haut = {
  adresse: string;
  /** Whether the page has the head of the pages (the home and « not found » have none). */
  tete: boolean;
  /** The blocks found, as they come in the code: their names. */
  ordre: string[];
  /** From the top of the content to its first block. */
  debut: number;
  boites: Record<string, { haut: number; bas: number; gauche: number; droite: number }>;
  /** The size of the text of each block (px). */
  tailles: Record<string, number>;
  /** The facts of the cartouche, as they are read: their label and their value. */
  faits: string[];
  /** The places, from the top, of the labels and of the first line of the values. */
  mots: number[];
  valeurs: number[];
  /** The words of the title, and those the eye reads in the breadcrumb. */
  titre: string;
  fil: string[];
  colonne: { gauche: number; droite: number };
};

/** The top of a page, read in it. */
async function lireLeHaut(page: Page, adresse: string): Promise<Haut> {
  const haut = await page.evaluate(() => {
    const contenu = document.querySelector("main") as HTMLElement;
    const tete = contenu.querySelector(":scope > .tete");
    const blocs: [string, Element][] = [];
    for (const [nom, s] of [
      ["fil", ".fil-ariane"],
      ["date", ".fraicheur"],
      ["titre", "h1[data-titre-page]"],
      ["fil-hors-ue", ".tete > .marque-fil"],
      ["précision", ".tete > .releve-note"],
      ["cartouche", ".cartouche, .chaine-cartouche"],
      ["chapo", ".chapo"],
      ["note", ".tete-note"],
      ["suite", ".tete-suite:not(:empty)"],
    ] as const) {
      const e = (tete ?? contenu).querySelector(s);
      if (e) blocs.push([nom, e]);
    }
    blocs.sort(([, a], [, b]) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    const boite = (e: Element) => {
      const r = e.getBoundingClientRect();
      return { haut: r.top + scrollY, bas: r.bottom + scrollY, gauche: r.left, droite: r.right };
    };
    const premier = tete ?? contenu.firstElementChild;
    const style = getComputedStyle(contenu);
    const c = boite(contenu);
    const cases = [...(tete?.querySelectorAll(".case") ?? [])];
    return {
      tete: tete !== null,
      ordre: blocs.map(([nom]) => nom),
      debut: premier === null ? 0 : boite(premier).haut - c.haut,
      boites: Object.fromEntries(blocs.map(([nom, e]) => [nom, boite(e)])),
      tailles: Object.fromEntries(
        blocs.map(([nom, e]) => [
          nom,
          Number.parseFloat(
            getComputedStyle(nom === "fil" || nom === "date" ? (e.querySelector("li, p") ?? e) : e).fontSize,
          ),
        ]),
      ),
      faits: cases.map(
        (e) => `${e.querySelector("dt")?.textContent ?? ""} : ${e.querySelector("dd")?.textContent ?? ""}`,
      ),
      mots: cases.map((e) => boite(e.querySelector("dt") ?? e).haut),
      valeurs: cases.map((e) => (e.querySelector("b") ?? e).getClientRects()[0]?.bottom ?? 0),
      titre: contenu.querySelector("h1 > span")?.textContent ?? "",
      fil: [...contenu.querySelectorAll(".fil-ariane li:not(.cache)")].map((e) => e.textContent ?? ""),
      colonne: {
        gauche: c.gauche + Number.parseFloat(style.paddingLeft),
        droite: c.droite - Number.parseFloat(style.paddingRight),
      },
    };
  });
  return { adresse, ...haut };
}

/** On a site's page, the thread stands in the cartouche's place (e2e-site/fil.spec.ts reads its steps). */
const AVEC_FIL = /^\/radiographie\/./;
/**
 * The pages that hold a figure of their own have a cartouche; the others have none, and never an empty one. The quality has
 * its own when the day gives its counts, which the made-up state does not, and a place without a measured site says it in a
 * sentence (tests/ouvertures.test.ts reads both).
 */
const AVEC_CARTOUCHE =
  /^\/(ministeres|ministeres\/(?!comparer|inconnu)[^/]+|territoires|(regions|departements|communes|groupements|societes|pays)\/.+|societes|demarches)$/;

for (const [code, versLaPage] of [
  ["fr", (a: string) => a],
  ["en", enAnglais],
] as const) {
  test(`haut de page (${code}) : le même ordre, les mêmes écarts, les mêmes tailles sur toutes les pages`, async ({
    page,
  }) => {
    const adresses = await adressesDuSite(page.request);
    test.setTimeout(30_000 + adresses.length * 3_000);
    const ordi = (page.viewportSize()?.width ?? 0) >= 992;
    const hauts: Haut[] = [];
    for (const adresse of adresses) {
      const reponse = await page.goto(versLaPage(adresse));
      const h = await lireLeHaut(page, adresse);
      // The home draws its first screen itself; the pages that answer « not found » are static: no date, no breadcrumb.
      if (adresse === "/" || reponse?.status() === 404) {
        expect(h.tete, `${adresse} : sans la tête des pages`).toBe(false);
        continue;
      }
      expect(h.tete, `${adresse} : la tête des pages`).toBe(true);
      hauts.push(h);
      expect(h.ordre, `${adresse} : l'ordre du haut de la page`).toEqual(ORDRE.filter((b) => h.ordre.includes(b)));
      expect(h.ordre.slice(0, 3), `${adresse} : le fil d'Ariane, la date, puis le titre`).toEqual([
        "fil",
        "date",
        "titre",
      ]);
      // The same gap between one block and the next, never another.
      const { fil, date, titre, cartouche, chapo, note } = h.boites;
      if (!fil || !date || !titre) throw new Error(`${adresse} : pas de haut de page`);
      const [piece, pres] = ordi ? [24, 12] : [16, 12];
      const lignes: [string, { haut: number; bas: number }][] = [
        ["la ligne du haut", { haut: fil.haut, bas: Math.max(fil.bas, date.bas) }],
        ...["titre", "fil-hors-ue", "précision", "cartouche"].flatMap((b): [string, { haut: number; bas: number }][] =>
          h.boites[b] ? [[b, h.boites[b]]] : [],
        ),
        ...(chapo ? [["chapo", chapo] as [string, { haut: number; bas: number }]] : []),
      ];
      for (const [i, [nom, bloc]] of lignes.slice(1).entries()) {
        const [avant, precedent] = lignes[i]!;
        const attendu = avant === "titre" && (nom === "fil-hors-ue" || nom === "précision") ? pres : piece;
        expect(bloc.haut - precedent.bas, `${adresse} : l'écart entre « ${avant} » et « ${nom} »`).toBeCloseTo(
          attendu,
          0,
        );
      }
      // On a computer the day is at the right of the breadcrumb, and the note at the right of the text, on one edge; on a
      // phone each is under it. A note without a text takes the place of the text.
      const [dessous, dessousNote] = [date.haut - fil.bas, note && chapo ? note.haut - chapo.bas : null];
      if (ordi) {
        expect(Math.abs(date.haut - fil.haut), `${adresse} : la date sur la ligne du fil`).toBeLessThan(TOLERANCE);
        expect(Math.abs(date.gauche - (h.colonne.droite - 320)), `${adresse} : la date à droite`).toBeLessThan(
          TOLERANCE,
        );
        if (note && chapo) {
          expect(Math.abs(note.gauche - date.gauche), `${adresse} : la note sous la date`).toBeLessThan(TOLERANCE);
          expect(Math.abs(note.haut - chapo.haut), `${adresse} : la note en face du texte`).toBeLessThan(TOLERANCE);
        }
      } else {
        expect(dessous, `${adresse} : la date sous le fil`).toBeCloseTo(4, 0);
        if (dessousNote !== null) expect(dessousNote, `${adresse} : la note sous le texte`).toBeCloseTo(16, 0);
      }
      for (const [bloc, b] of Object.entries(h.boites)) {
        if (!(ordi && (bloc === "date" || (bloc === "note" && chapo))))
          expect(Math.abs(b.gauche - h.colonne.gauche), `${adresse} : « ${bloc} » au bord gauche`).toBeLessThan(
            TOLERANCE,
          );
        expect(b.droite, `${adresse} : « ${bloc} » dans la colonne`).toBeLessThanOrEqual(h.colonne.droite + TOLERANCE);
      }
      // The same sizes: 14 px for what surrounds the text, 18 px for the text.
      for (const [bloc, taille] of [
        ["fil", 14],
        ["date", 14],
        ["fil-hors-ue", 14],
        ["précision", 14],
        ["note", 14],
        ["chapo", 18],
      ] as const)
        if (h.tailles[bloc] !== undefined) expect(h.tailles[bloc], `${adresse} : taille de « ${bloc} »`).toBe(taille);
      // The facts: one to three, each with its label and its value, on the same lines from one cell to the next.
      const lieu = /^\/(regions|departements)\//.test(adresse);
      if (lieu && h.faits.length === 0) expect(chapo, `${adresse} : la phrase d'un lieu sans compte`).toBeDefined();
      else if (AVEC_CARTOUCHE.test(adresse)) expect(h.faits.length, `${adresse} : ses faits`).toBeGreaterThan(0);
      else if (AVEC_FIL.test(adresse)) expect(cartouche, `${adresse} : le fil`).toBeDefined();
      else if (adresse !== "/qualite") expect(cartouche, `${adresse} : aucun cartouche`).toBeUndefined();
      expect(h.faits.length, `${adresse} : trois faits au plus`).toBeLessThanOrEqual(3);
      for (const fait of h.faits) expect(fait, adresse).toMatch(/^\S.* : \S/);
      if (ordi) {
        for (const haut of h.mots)
          expect(Math.abs(haut - (h.mots[0] ?? 0)), `${adresse} : les mots`).toBeLessThan(TOLERANCE);
        for (const bas of h.valeurs)
          expect(Math.abs(bas - (h.valeurs[0] ?? 0)), `${adresse} : les valeurs sur une ligne`).toBeLessThan(5);
      }
      // The breadcrumb never repeats the title.
      expect(h.fil, `${adresse} : le fil d'Ariane ne redit pas le titre`).not.toContain(h.titre);
    }
    expect(hauts.length, "des pages lues").toBeGreaterThan(30);
    for (const famille of ["/regions/", "/departements/"])
      expect(
        hauts.filter(({ adresse, faits }) => adresse.startsWith(famille) && faits.length > 0).length,
        `${famille} : un cartouche`,
      ).toBeGreaterThan(0);
    // The top of the content, to the first block: the same on every page, however short (the column is not centred).
    const [premier, ...autres] = hauts;
    for (const h of autres)
      expect(
        Math.abs(h.debut - (premier?.debut ?? 0)),
        `${h.adresse} : ${h.debut} px sous le haut du contenu, ${premier?.adresse} : ${premier?.debut} px`,
      ).toBeLessThan(TOLERANCE);
  });
}
