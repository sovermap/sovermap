import { expect, type Page, test } from "@playwright/test";
import { PAGES } from "./pages";

// The one scale of type (DESIGN.md §3): each level of the text has the same size on every family of pages, in French and in
// English, and a size never follows the width of the screen. The computed size of each level is read on every family of
// pages, at 1366, 1920 and 2560 px and on a phone; one level with two sizes on two pages turns the test red, and so does a
// text of any size that is not a step of the scale. On the made-up published state of scripts/donnees-essai.ts.
//
// A computer (from 62 rem) and a phone each have their one size for the title of a page; every other level has the same
// size on both, but the seat that a record's thread ends with. The exceptions, which keep their own size: the big figure of
// the home (`--text-chiffre`), and the labels of the map (12 px).

type Niveau = {
  nom: string;
  /** The elements that are this level, as the stylesheet draws them; the size of each text inside them is read. */
  selecteur: string;
  /** What is inside the level yet is another one: the label of a layer's level of confidence, its number. */
  sauf?: string;
  /** What leaves the level on a phone only: the title of a page with a long word (lib/titre.ts). */
  saufTel?: string;
  /** The size, in px, on a computer (from 62 rem) and on a phone. */
  ordi: number;
  tel: number;
  /** On a phone of 24 rem at most, when it is another. */
  etroit?: number;
  /** On how many pages (of the 31 families, in each language) the level must be found at least, so that the test never passes empty. */
  pages: number;
};

const NIVEAUX: Niveau[] = [
  {
    nom: "titre de la page",
    selecteur: "h1.titre-page:not(.titre-long)",
    saufTel: ".nom-insecable",
    ordi: 52,
    tel: 32,
    pages: 24,
  },
  // The pages whose title is a question or an official name: a ministry, a territory.
  {
    nom: "titre long",
    selecteur: "h1.titre-long",
    saufTel: ".nom-insecable",
    ordi: 38,
    tel: 28,
    etroit: 26,
    pages: 10,
  },
  { nom: "chiffre du cartouche", selecteur: ".cartouche .case-mesure", ordi: 24, tel: 24, pages: 20 },
  { nom: "nom du cartouche", selecteur: ".cartouche :is(.case-nom, .case-adresse)", ordi: 18, tel: 16, pages: 10 },
  {
    nom: "titre de section",
    selecteur: ".releve > h2, .texte-section > h2, .texte-sources > h2",
    ordi: 24,
    tel: 24,
    pages: 24,
  },
  {
    nom: "sous-titre",
    selecteur:
      ".couche-titre, .groupes h3, .carte-panneau h3, .entree-nom, .demarche-nom, .texte-sommaire h2, .definitions dt, .tete-de-liste > p:first-child, .atlas-parts .part",
    sauf: ".niveau-couche, .couche-numero",
    ordi: 18,
    tel: 18,
    pages: 4,
  },
  { nom: "chapô", selecteur: ".chapo", ordi: 18, tel: 18, pages: 24 },
  {
    nom: "texte courant",
    selecteur: [
      ".texte-section p",
      ".texte-section li",
      ".definitions dd",
      ".texte-sommaire li",
      ".releve:not(.citer):not(.comparer) > p:not(.releve-note):not(.etiquette-capitales):not(.chapo)",
      ".paires dt",
      ".paires dd",
      ".fichiers > li > span:first-child",
      ".couche-valeur p:not(.releve-note)",
      ".liste-societes a",
      ".carte-panneau p:not(.releve-note)",
      ".demarche > p",
      ".entree-phrase",
      ".atlas-parts dt",
      ".note",
      ".fraicheur-retard",
    ].join(", "),
    sauf: "button, input, select, textarea",
    ordi: 16,
    tel: 16,
    pages: 30,
  },
  {
    // A name, its number, and on a computer who serves it: the running text. Their second lines are the small text, below.
    nom: "nom et nombre d'un tableau",
    selecteur: ".fiche tbody th, .fiche tbody th + .n",
    sauf: ".d",
    ordi: 16,
    tel: 16,
    pages: 12,
  },
  {
    nom: "petit texte",
    selecteur: [
      ".fraicheur > p:not(.fraicheur-retard)",
      ".fil-ariane li",
      ".releve-note",
      ".texte-sources li",
      ".texte-sources > p",
      ".texte-revision",
      ".pied p",
      ".pied-liens a",
      ".etiquette-capitales",
      ".cartouche dt, .cartouche dd > span",
      ".legende-mesure",
      ".couche-meta",
      ".fiche thead th",
      ".fiche .d",
      ".hist-graphe span",
      ".chaine-mot",
      ".chaine-corps > p:not(.chaine-nom)",
      ".pays-autres",
      ".etiquette-pays",
      "label",
    ].join(", "),
    ordi: 14,
    tel: 14,
    pages: 30,
  },
  // The answer of a record, at the end of its thread: larger than a section's title on a computer, the same on a phone.
  { nom: "siège retenu", selecteur: ".chaine-fin:not([data-trait]) .chaine-nom", ordi: 32, tel: 24, pages: 6 },
  { nom: "code", selecteur: "pre.commande, code, kbd, samp", ordi: 14, tel: 14, pages: 3 },
];

/** The steps of the scale, by context: a text anywhere else is a defect. */
const PALIERS_ORDI = [14, 16, 18, 24];
const PALIERS_TEL = [14, 16, 18, 24];
/** The title of a page, its two steps, and the size of a long word on the narrowest phones (lib/titre.ts). */
const TITRES_ORDI = [52, 38];
const TITRES_TEL = [32, 28, 26];

/** Two pages more than `PAGES`: the page of an unknown address (404), and the Expert view of a domain prepared at build (/vues/radiographie). */
const AUTRES_PAGES = ["/une-adresse-qui-n-existe-pas", "/radiographie/relais.gouv.fr?mode=expert"];

const EN = (chemin: string) => (chemin === "/" ? "/en" : `/en${chemin}`);

type Lecture = {
  /** Per level, the sizes found on this page and how many elements carry them. */
  niveaux: Record<string, { tailles: number[]; elements: number }>;
  /** The texts whose size is not a step of the scale. */
  hors: string[];
  /** The big figure of the home, if there is one. */
  chiffres: number[];
};

/** Reads, on the page shown, the size of each level and every text that is off the scale. */
async function lire(page: Page, ordi: boolean): Promise<Lecture> {
  return page.evaluate(
    ([niveaux, paliers, titres]) => {
      const taille = (e: Element) => Math.round(Number.parseFloat(getComputedStyle(e).fontSize) * 100) / 100;
      const montre = (e: Element) => e.closest(".cache") === null && e.getClientRects().length > 0;
      /** The elements that carry text inside `racine` (itself included). */
      const porteurs = (racine: Element) => {
        const trouves = new Set<Element>();
        const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
        for (let t = marcheur.nextNode(); t !== null; t = marcheur.nextNode()) {
          const p = t.parentElement;
          if ((t.textContent ?? "").trim() === "" || p === null || !montre(p)) continue;
          trouves.add(p);
        }
        return trouves;
      };
      const lecture: Lecture = { niveaux: {}, hors: [], chiffres: [] };
      for (const n of niveaux) {
        const tailles = new Set<number>();
        let elements = 0;
        for (const e of document.querySelectorAll(n.selecteur)) {
          if (!montre(e)) continue;
          elements += 1;
          for (const p of porteurs(e)) if (n.sauf === undefined || p.closest(n.sauf) === null) tailles.add(taille(p));
        }
        lecture.niveaux[n.nom] = { tailles: [...tailles], elements };
      }
      for (const e of document.querySelectorAll(".chiffre-titre")) {
        if (montre(e)) lecture.chiffres.push(taille(e));
      }
      // Every text, wherever it is: a step of the scale, or one of the exceptions.
      for (const p of porteurs(document.body)) {
        const t = taille(p);
        const dans = (s: string) => p.closest(s) !== null;
        if (dans(".chiffre-titre")) continue; // the big figure keeps its own size
        if (t === 32 && dans(".chaine-ligne .chaine-fin:not([data-trait]) .chaine-nom")) continue; // the retained seat, a level above
        if (t === 12 && dans(".carte-credit, .carte-medaillon-nom, .carte-entete .legende-classes")) continue;
        if (t === 20 && dans(".carte-outils .bouton-zoom")) continue; // the two signs « − » and « + » of the map's zoom keys, nothing else
        if (t === 0 && dans(".navigation-compacte")) continue; // « Menu », read by assistive technology only, on a very narrow phone
        if (dans("h1.titre-page") ? titres.includes(t) : paliers.includes(t)) continue;
        lecture.hors.push(
          `${t}px ${p.tagName.toLowerCase()}.${String(p.className).trim().replace(/\s+/g, ".")} « ${(p.textContent ?? "").trim().slice(0, 30)} »`,
        );
      }
      return lecture;
    },
    [
      NIVEAUX.map(({ nom, selecteur, sauf, saufTel }) => ({ nom, selecteur, sauf: ordi ? sauf : (saufTel ?? sauf) })),
      ordi ? PALIERS_ORDI : PALIERS_TEL,
      ordi ? TITRES_ORDI : TITRES_TEL,
    ] as const,
  );
}

/** Reads every family of pages, in both languages, and checks each level against the scale. */
async function verifier(page: Page, ordi: boolean) {
  // Per level, per size found: the pages that carry it.
  const vus = new Map<string, Map<number, string[]>>();
  const trouves = new Map<string, number>();
  const hors: string[] = [];
  const chiffres: string[] = [];
  for (const chemin of [...PAGES.map(([c]) => c), ...AUTRES_PAGES]) {
    for (const adresse of [chemin, EN(chemin)]) {
      await page.goto(adresse);
      await page.evaluate(() => document.fonts.ready);
      const l = await lire(page, ordi);
      for (const [nom, { tailles, elements }] of Object.entries(l.niveaux)) {
        if (elements > 0) trouves.set(nom, (trouves.get(nom) ?? 0) + 1);
        const parTaille = vus.get(nom) ?? new Map<number, string[]>();
        for (const t of tailles) parTaille.set(t, [...(parTaille.get(t) ?? []), adresse]);
        vus.set(nom, parTaille);
      }
      for (const h of l.hors) hors.push(`${adresse} : ${h}`);
      for (const c of l.chiffres) chiffres.push(`${adresse} : ${c}`);
    }
  }
  for (const n of NIVEAUX) {
    const attendu = ordi ? n.ordi : (page.viewportSize()?.width ?? 0) <= 384 ? (n.etroit ?? n.tel) : n.tel;
    const parTaille = vus.get(n.nom) ?? new Map<number, string[]>();
    expect(trouves.get(n.nom) ?? 0, `« ${n.nom} » : trouvé sur assez de pages`).toBeGreaterThanOrEqual(n.pages);
    // One size for the level, the same on every page; the message lists the pages that stray.
    const autres = [...parTaille.entries()].filter(([t]) => t !== attendu);
    expect(
      autres.map(
        ([t, pages]) =>
          `${t}px sur ${pages.slice(0, 4).join(", ")}${pages.length > 4 ? ` (+${pages.length - 4})` : ""}`,
      ),
      `« ${n.nom} » : une seule taille, ${attendu}px, sur toutes les pages`,
    ).toEqual([]);
    expect([...parTaille.keys()], `« ${n.nom} » : lu avec ${attendu}px`).toEqual([attendu]);
  }
  expect(hors, "aucun texte hors de l'échelle").toEqual([]);
  return chiffres;
}

for (const largeur of [1366, 1920, 2560]) {
  test(`échelle : chaque niveau a la même taille sur toutes les pages, en français et en anglais, à ${largeur} px`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.use.hasTouch === true, "l'ordinateur ; le téléphone a son propre essai");
    test.setTimeout(300_000);
    await page.setViewportSize({ width: largeur, height: 1000 });
    const chiffres = await verifier(page, true);
    // The big figures keep their size, 52 px on a computer.
    expect(chiffres.length, "le grand chiffre de l'accueil").toBeGreaterThan(0);
    for (const c of chiffres) expect(c, "grand chiffre").toMatch(/ : 52$/);
  });
}

test("échelle : au téléphone (360 px), chaque niveau a la même taille sur toutes les pages, en français et en anglais", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.use.hasTouch === true,
    "la fenêtre étroite de l'ordinateur ; le téléphone a son propre essai",
  );
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 360, height: 740 });
  const chiffres = await verifier(page, false);
  for (const c of chiffres) expect(c, "grand chiffre").toMatch(/ : 32$/);
});

test("échelle : sur le téléphone du projet, chaque niveau a la même taille sur toutes les pages", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.use.hasTouch !== true, "le téléphone");
  test.setTimeout(300_000);
  await verifier(page, false);
});

// The steps of the title (lib/titre.ts): fixed, two sizes each, a phone's and a computer's, never in between; and a name
// with a long word, smaller on a phone only.
for (const [largeur, ordi] of [
  [360, false],
  [800, false],
  [1366, true],
  [1920, true],
  [2560, true],
] as const) {
  test(`échelle : les paliers du titre sont fixes à ${largeur} px`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.use.hasTouch === true, "la largeur est posée par le test : un seul projet suffit");
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto("/ministeres/ministere-de-l-exemple");
    const tailles = await page.evaluate(() => {
      const h1 = document.querySelector("h1")!;
      return [
        "titre-page",
        "titre-page titre-long",
        "titre-page nom-insecable",
        "titre-page nom-insecable mot-long",
      ].map((c) => {
        h1.className = c;
        return Number.parseFloat(getComputedStyle(h1).fontSize);
      });
    });
    const petit = largeur <= 384 ? 26 : 28;
    expect(tailles, `à ${largeur} px`).toEqual(ordi ? [52, 38, 52, 52] : [32, petit, petit, 20]);
  });
}
