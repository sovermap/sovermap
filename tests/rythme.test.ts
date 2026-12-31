// The rhythm of the pages in the stylesheet (DESIGN.md §3): one scale of spaces, one line for each size of text. The browser
// test (e2e-site/rythme.spec.ts) measures what the eye meets on every page; this one reads the source, so that a value off the
// scale is refused where it is written, even in a state that no page of the tests shows.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { classeDeTitre, classeDuNom, morceauxDuNom } from "@/lib/titre";
import { ecartsDuRythme, espaceVoulu, type Rythme } from "@/scripts/lib/rythme";

type Declaration = { selecteur: string; propriete: string; valeur: string; bloc: number };

/** The declarations of the sheet, each with the selector of its rule and the number of its block. */
function declarations(): Declaration[] {
  const css = readFileSync("app/globals.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const lues: Declaration[] = [];
  const ouverts: { selecteur: string; bloc: number }[] = [];
  let debut = 0;
  let blocs = 0;
  for (let i = 0; i < css.length; i++) {
    const signe = css[i];
    if (signe !== "{" && signe !== "}" && signe !== ";") continue;
    const texte = css.slice(debut, i).trim().replace(/\s+/g, " ");
    debut = i + 1;
    if (signe === "{") ouverts.push({ selecteur: texte, bloc: blocs++ });
    else {
      const bloc = ouverts.at(-1);
      const deux = texte.indexOf(":");
      if (bloc !== undefined && deux > 0 && !texte.startsWith("@"))
        lues.push({ ...bloc, propriete: texte.slice(0, deux).trim(), valeur: texte.slice(deux + 1).trim() });
      if (signe === "}") ouverts.pop();
    }
  }
  return lues;
}

const feuille = declarations();
const jeton = (nom: string) => feuille.filter((d) => d.propriete === nom).map((d) => d.valeur);

describe("l'échelle des espaces (app/globals.css)", () => {
  /**
   * What a space is made of: a step (0, 4, 8, 12, 16, 24, 32, 48 or 64 px), a token, the notch of a phone; and, for the
   * margin that takes back what the eye does not see around a target or a line kept for later, the 44 px of the target,
   * the line of its text, a half or its opposite.
   */
  const PERMIS =
    /^(-?(0|0\.25|0\.5|0\.75|1|1\.5|2|3|4)rem|0|0px|44px|1lh|2|-1|var\(--(entre|marge|ligne)[a-z0-9-]*\)|env\([a-z-]+\))$/;
  const morceaux = (valeur: string): string[] => valeur.match(/(?:var|env)\([^)]*\)|-?[\d.]+[a-z%]*/g) ?? [];
  /** What does not follow the scale, and why: a drawing, or the size of the logo. */
  const DESSINS: Readonly<Record<string, string>> = {
    ".titre-marque | gap": "0.4em",
    ".titre-marque > .signe | margin-top": "calc((1lh - 0.8em) / 2)",
    ".titre-page.titre-long > .signe | margin-inline-end": "0.4em",
    // The scene of the globe is as wide as the window, wherever the column stands, and its clear edge one pixel beyond.
    ".scene | margin-inline": "calc(50% - 50vw - 1px)",
    // A hairline hides under the edge of its panel: above the first row of each half, under the last row of a table.
    ":is(.paires, .groupes) > div | margin-top": "-1px",
    ".fiche > :last-child | margin-bottom": "-1px",
    // The room of the drawing of the days: its graduations on the left.
    ".hist-jours | margin": "1rem 0 2rem 3.5rem",
    // Where the thread of a site divides, between its name and the branches.
    ".chaine-fourche.chaine-ligne > :first-child | padding-right": "6.5rem",
    ".geste-lueur | margin": "-16vmax 0 0 -16vmax",
  };
  const espaces = feuille.filter((d) => /^(margin|padding|gap|row-gap|column-gap)(-|$)/.test(d.propriete));

  it("n'a que huit pas : 4, 8, 12, 16, 24, 32, 48 et 64 px", () => {
    expect(espaces.length).toBeGreaterThan(300);
    const hors = espaces.filter(
      ({ selecteur, propriete, valeur }) =>
        DESSINS[`${selecteur} | ${propriete}`] !== valeur && !morceaux(valeur).every((m) => PERMIS.test(m)),
    );
    expect(hors.map((d) => `${d.selecteur} { ${d.propriete}: ${d.valeur} }`)).toEqual([]);
  });

  it("ne garde pas une exception que plus aucune règle n'emploie", () => {
    for (const [cle, valeur] of Object.entries(DESSINS))
      expect(
        espaces.some((d) => `${d.selecteur} | ${d.propriete}` === cle && d.valeur === valeur),
        cle,
      ).toBe(true);
  });

  it("donne aux voisinages leurs jetons, et deux valeurs seulement entre deux sections", () => {
    expect(jeton("--entre-lignes")).toEqual(["0.5rem"]);
    expect(jeton("--entre-blocs")).toEqual(["1rem"]);
    expect(jeton("--entre-parties")).toEqual(["2rem"]);
    expect(jeton("--entre-sections")).toEqual(["3rem", "4rem"]);
  });
});

describe("la ligne de chaque taille de texte (app/globals.css)", () => {
  it("est un nombre entier de pixels, un seul par taille", () => {
    const lignes = feuille.filter((d) => d.propriete.startsWith("--ligne-"));
    expect(new Set(lignes.map((d) => d.propriete)).size).toBe(lignes.length);
    for (const { propriete, valeur } of lignes)
      if (propriete !== "--ligne-chiffre")
        expect(Number.parseFloat(valeur) * 16, propriete).toSatisfy(Number.isInteger);
  });

  it("vient avec la taille, dans la même règle", () => {
    const deLaRegle = (bloc: number, propriete: string) =>
      feuille.find((d) => d.bloc === bloc && d.propriete === propriete)?.valeur;
    const seules = feuille
      .filter((d) => d.propriete === "font-size" && d.valeur !== "0")
      .filter((d) => deLaRegle(d.bloc, "line-height") !== d.valeur.replace("--text-", "--ligne-"))
      .map((d) => d.selecteur);
    // The word of the logo is one line, drawn beside its sign.
    expect(seules).toEqual([".logo"]);
  });

  it("n'est écrite autrement que pour un signe seul dans sa touche", () => {
    const autres = feuille.filter(
      (d) => d.propriete === "line-height" && !/^var\(--ligne-[a-z0-9-]+\)$/.test(d.valeur),
    );
    expect(autres.map((d) => `${d.selecteur} : ${d.valeur}`)).toEqual([
      ".langue : 1",
      ".logo : 1",
      ".bouton-zoom : 1",
      ".carte-outils .bouton : 1",
    ]);
  });
});

describe("la règle des voisinages (scripts/lib/rythme.ts)", () => {
  const page = (morceau: Partial<Rythme>): Rythme => ({
    voisins: [],
    rangs: [],
    bases: [],
    interlignes: {},
    dehors: [],
    ...morceau,
  });
  const voisins = (avant: string, apres: string, ecart: number) =>
    page({ voisins: [{ avant, apres, ecart, noms: "a → b", ou: "Un texte" }] });
  const quoi = (r: Rythme, telephone = false) => ecartsDuRythme(r, telephone).map((e) => e.quoi);

  it("donne l'espace commun à un voisinage que personne n'a nommé", () => {
    expect(espaceVoulu("tableau", "chose nouvelle", false)).toBe(16);
    expect(quoi(voisins("tableau", "chose nouvelle", 16))).toEqual([]);
    expect(quoi(voisins("tableau", "chose nouvelle", 24))).toEqual(["tableau → chose nouvelle : 24 px au lieu de 16"]);
  });

  it("écarte deux sections, et la dernière du pied, de 64 px à l'ordinateur et de 48 px au téléphone", () => {
    for (const apres of ["titre de section", "pied", "filet"]) {
      expect(espaceVoulu("texte", apres, false)).toBe(64);
      expect(espaceVoulu("texte", apres, true)).toBe(48);
    }
    // The hairline of a table counts for one pixel: 65 is 64.
    expect(quoi(voisins("tableau", "titre de section", 65))).toEqual([]);
    expect(quoi(voisins("texte", "titre de section", 72))).toHaveLength(1);
  });

  it("dit une ligne de base, un pas de liste, une hauteur de ligne ou un débordement qui ne va pas", () => {
    expect(quoi(page({ bases: [{ nom: "li › span", ecart: 2, ou: "x" }] }))).toHaveLength(1);
    const rangs = (nom: string, ecarts: number[]) => quoi(page({ rangs: [{ sorte: "liste", nom, ecarts, ou: "x" }] }));
    expect(rangs("ul.liste-domaines", [8])).toEqual([]);
    expect(rangs("ul.liste-domaines", [8, 14])).toHaveLength(1);
    // The step of another list, lines that overlap, a list that has no step yet.
    expect(rangs("ul.liste-domaines", [25])).toHaveLength(1);
    expect(rangs("ul.liste-societes", [-6])).toHaveLength(1);
    expect(rangs("ul.une-liste-neuve", [8])).toHaveLength(1);
    expect(quoi(page({ interlignes: { "16 26": "p", "14 14": "button.bouton" } }))).toEqual([]);
    expect(quoi(page({ interlignes: { "16 24": "p" } }))).toHaveLength(1);
    expect(quoi(page({ interlignes: { "15 22": "p" } }))).toHaveLength(1);
    expect(quoi(page({ dehors: [{ nom: "h1", de: 40, ou: "x" }] }))).toHaveLength(1);
  });
});

describe("le nom d'un site dans son titre (lib/titre.ts)", () => {
  it("se coupe après un trait d'union ou un point, jamais avant sa terminaison", () => {
    expect(morceauxDuNom("prix-du-pain.gouv.example")).toEqual(["prix-", "du-", "pain.", "gouv.example"]);
    expect(morceauxDuNom("rennes.example")).toEqual(["rennes.example"]);
    expect(morceauxDuNom("xn--caf-dma.example")).toEqual(["xn--", "caf-", "dma.example"]);
  });

  it("prend un titre plus petit au téléphone quand un mot est long, et seulement alors", () => {
    expect(classeDuNom("un-nom-tres-long-fait-de-mots-courts.example")).toBe("");
    // The dot that ends the word counts: it stays on its line.
    expect(classeDuNom(`${"a".repeat(14)}.gouv.example`)).toBe("");
    expect(classeDuNom(`${"a".repeat(15)}.gouv.example`)).toBe(" nom-insecable");
    expect(classeDuNom(`${"a".repeat(20)}.gouv.example`)).toBe(" nom-insecable mot-long");
    expect(classeDeTitre("Électricité de l’Exemple")).toBe("");
    expect(classeDeTitre("Telecommunications Exemple")).toBe(" nom-insecable");
    // A name breaks after its hyphens and at its no-break spaces, which the title may use.
    expect(classeDeTitre("Exemple-la-Très-Jolie-Ville\u00a0(75)")).toBe("");
  });
});
