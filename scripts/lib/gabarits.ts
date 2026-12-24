// The table of the common gabarits (components/pli/communs.json), drawn from folded pages: which tags, with which
// attributes, come back on enough pages to be written once in the site's code. Pure: scripts/gabarits.ts reads the pages.
import type { Attributs, Forme, Gabarit } from "../../components/pli/forme";

/**
 * The folded content of a page in its navigation data: what Deplier.tsx is given, at the end of a line. It comes alone, or
 * last of the two pieces that Pli.tsx draws (the fonts that the page asks for, or nothing, come first).
 */
const PLIEE = /\["\$","\$L[0-9a-f]+",null,(\{"g":\[.*\})\]\]?$/;

/** The folded page of a line of the navigation data, or undefined when the line holds something else. */
export function formeDeLaLigne(ligne: string): Forme | undefined {
  const pliee = PLIEE.exec(ligne)?.[1];
  return pliee === undefined ? undefined : (JSON.parse(pliee) as Forme);
}

/** An attribute is common when it is the same, on the same tag, on this many pages at least. */
const PAGES_AU_MOINS = 40;
/** The length of the table: past it, a gabarit saves less than it weighs in the code that every visitor loads. */
export const LONGUEUR = 120;
/** A value of the day (a date, a time) is the same on every page of a build, and another one tomorrow. */
const DU_JOUR = /\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4}/;
/** The address of a page of the site, or a place in the page; a record's address (a company, a ministry) is data. */
const DU_SITE = /^"(?:#[\w-]+|(?:\/en)?(?:\/[a-z-]*)?(?:#[\w-]+)?)"$/;
/** An identifier made of a record's name (« comparer-ministere-de-la-culture »): data too. */
const D_UNE_FICHE = /^"#?(?:\w+-){3}/;
const DESIGNE = new Set(["id", "htmlFor", "aria-labelledby", "aria-describedby", "aria-controls"]);
const usuel = ([nom, valeur]: readonly [string, string]) =>
  !DU_JOUR.test(valeur) && (nom !== "href" || DU_SITE.test(valeur)) && !(DESIGNE.has(nom) && D_UNE_FICHE.test(valeur));

type Lu = { balise: string; attributs: [nom: string, valeur: string][] };

/** Every element of a folded page, with all its attributes. */
function elements({ g, n }: Forme, communs: readonly Gabarit[]): Lu[] {
  const lus: Lu[] = [];
  const voir = (noeud: unknown) => {
    if (!Array.isArray(noeud) || typeof noeud[0] !== "number") return;
    const [rang, ...suite] = noeud as [number, ...unknown[]];
    const [balise, usuels] = communs[rang] ?? g[rang - communs.length] ?? ["?"];
    const propres = typeof suite[0] === "object" && !Array.isArray(suite[0]) ? (suite[0] as Attributs) : {};
    const attributs = Object.entries({ ...usuels, ...propres });
    lus.push({ balise, attributs: attributs.map(([nom, valeur]) => [nom, JSON.stringify(valeur)]) });
    suite.forEach(voir);
  };
  n.forEach(voir);
  return lus;
}

/** The table for these pages, themselves folded with the table `communs`: the most used first, so that its rank is short. */
export function tableDe(pages: Iterable<Forme>, communs: readonly Gabarit[], longueur = LONGUEUR): Gabarit[] {
  const lues = [...pages].map((forme) => elements(forme, communs));
  const nombreDePages = new Map<string, number>();
  for (const page of lues) {
    const vus = new Set(page.flatMap((e) => e.attributs.map((a) => JSON.stringify([e.balise, a]))));
    for (const cle of vus) nombreDePages.set(cle, (nombreDePages.get(cle) ?? 0) + 1);
  }
  const gabarits = new Map<string, { pages: number; emplois: number }>();
  for (const page of lues) {
    const vus = new Set<string>();
    for (const { balise, attributs } of page) {
      const usuels = attributs
        .filter((a) => usuel(a) && (nombreDePages.get(JSON.stringify([balise, a])) ?? 0) >= PAGES_AU_MOINS)
        .sort(([a], [b]) => (a < b ? -1 : 1));
      const cle = JSON.stringify([balise, ...usuels]);
      const compte = gabarits.get(cle) ?? { pages: 0, emplois: 0 };
      compte.emplois += 1;
      if (!vus.has(cle)) compte.pages += 1;
      vus.add(cle);
      gabarits.set(cle, compte);
    }
  }
  return [...gabarits]
    .filter(([, { pages: n }]) => n >= PAGES_AU_MOINS)
    .sort(([a, x], [b, y]) => y.pages * b.length - x.pages * a.length)
    .slice(0, longueur)
    .sort(([a, x], [b, y]) => y.emplois - x.emplois || (a < b ? -1 : 1))
    .map(([cle]): Gabarit => {
      const [balise, ...usuels] = JSON.parse(cle) as [string, ...[string, string][]];
      if (usuels.length === 0) return [balise];
      return [balise, Object.fromEntries(usuels.map(([nom, valeur]) => [nom, JSON.parse(valeur) as unknown]))];
    });
}
