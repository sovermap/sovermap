// The names in the sky above the globe: the rule that chooses them and their places, for the day's data and for any other.
import { describe, expect, it } from "vitest";
import { cadreDeRepos, LARGE } from "../components/globe/cadre";
import { axe, SOL } from "../components/globe/fils";
import type { Fil } from "../components/globe/geo";
import { enCss, enPixels, leMax, leMin, plus, type Mesure } from "../components/globe/mesure";
import { ecrireNoms, nommer, NOMMES, surEcran, type Noms, type Place } from "../components/globe/noms";
import { DISTANCE, matrice, projeter, REPOS, surSphere, type Boite, type Point } from "../components/globe/vue";

const pays = (code: string, nom: string, lat: number, lon: number, sites: number, horsUE = false): Fil => ({
  code,
  nom,
  lat,
  lon,
  sites,
  horsUE,
});
const FRANCE = pays("FR", "France", 46.7, 2.55, 1426);
const US = (nom = "États-Unis", sites = 460) => pays("US", nom, 39.5, -98.5, sites, true);
const VOISINS = [
  pays("BE", "Belgique", 50.6, 4.7, 210),
  pays("LU", "Luxembourg", 49.7, 6.1, 180),
  pays("NL", "Pays-Bas", 52.2, 5.6, 150),
  pays("CH", "Suisse", 46.8, 8.2, 120, true),
  pays("DE", "Allemagne", 51.1, 10.4, 90),
];

const JEUX: Record<string, Fil[]> = {
  "a day of data": [
    pays("NL", "Pays-Bas", 52.2, 5.6, 551),
    US(),
    pays("LU", "Luxembourg", 49.7, 6.1, 277),
    pays("AT", "Autriche", 47.6, 14.1, 188),
    pays("DE", "Allemagne", 51.1, 10.4, 41),
    pays("CH", "Suisse", 46.8, 8.2, 36, true),
    pays("GB", "Royaume-Uni", 54, -2.5, 31, true),
    pays("LT", "Lituanie", 55.3, 23.9, 4),
    pays("JP", "Japon", 36.5, 138, 2, true),
  ],
  "the same day in English": [
    pays("NL", "Netherlands", 52.2, 5.6, 551),
    US("United States"),
    pays("LU", "Luxembourg", 49.7, 6.1, 277),
    pays("AT", "Austria", 47.6, 14.1, 188),
    pays("DE", "Germany", 51.1, 10.4, 41),
    pays("CH", "Switzerland", 46.8, 8.2, 36, true),
  ],
  "no other country": [],
  "one country, far away": [US()],
  "one country, behind the planet": [pays("JP", "Japon", 36.5, 138, 12, true)],
  "five neighbours, side by side": VOISINS,
  "ten countries": [
    ...VOISINS,
    US(),
    pays("GB", "Royaume-Uni", 54, -2.5, 70, true),
    pays("ES", "Espagne", 40.2, -3.6, 60),
    pays("IT", "Italie", 42.8, 12.8, 50),
    pays("PL", "Pologne", 52.1, 19.4, 40),
  ],
  "only countries at the edge of the globe, or behind it": [
    US(),
    pays("CA", "Canada", 60, -105, 90, true),
    pays("BR", "Brésil", -10, -53, 80, true),
    pays("AU", "Australie", -25, 134, 70, true),
    pays("JP", "Japon", 36.5, 138, 60, true),
  ],
  "long names, great numbers": [
    pays("BA", "Bosnie-Herzégovine", 44.2, 17.8, 1200, true),
    pays("MK", "Macédoine du Nord", 41.6, 21.7, 1100, true),
    pays("PG", "Papouasie-Nouvelle-Guinée", -6.5, 144.2, 1000, true),
    pays("GB", "Royaume-Uni", 54, -2.5, 990, true),
    US("États-Unis d’Amérique", 980),
  ],
};
const nombre = (n: number) => n.toLocaleString("fr-FR");
const domaines = () => "domaines";

/** Every width of the site's rules, and what is between them. */
const FENETRES: [number, number][] = [
  [360, 640],
  [360, 800],
  [375, 667],
  [384, 832],
  [412, 915],
  [432, 960],
  [480, 800],
  [560, 900],
  [640, 360],
  [768, 1024],
  [900, 700],
  [991, 768],
  [992, 640],
  [1024, 768],
  [1024, 1366],
  [1100, 720],
  [1180, 820],
  [1280, 720],
  [1366, 768],
  [1536, 864],
  [1600, 900],
  [1707, 800],
  [1920, 1080],
  [2560, 1440],
];

const seTouchent = (a: Boite, b: Boite) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** Fifty points of the line, without its first pixels beside its own name. */
const points = (a: Point, b: Point) =>
  Array.from({ length: 50 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / 49, y: a.y + ((b.y - a.y) * i) / 49 }));

/** What is wrong with the names on a screen: nothing, if the rule holds. */
function defauts(noms: Noms, tous: readonly Fil[], [l, h]: [number, number]): string[] {
  const e = { ...cadreDeRepos(l, h), l };
  const places = l >= LARGE ? noms.ordinateur : noms.telephone;
  const vus = places.map((p) => {
    const f = tous.find((x) => x.code === p.code)!;
    return { code: p.code, ...surEcran(p, { nom: f.nom, nombre: nombre(f.sites), domaines: domaines() }, e) };
  });
  const dits: string[] = [];
  for (const a of vus) {
    const { x, y, w, h: haut } = a.boite;
    if (x < 8 || x + w > l - 8) dits.push(`${a.code} out of the page`);
    if (y < (l >= LARGE ? 82 : 0)) dits.push(`${a.code} on the sentence above the names`);
    if ([x, x + w].some((b) => Math.hypot(b - e.cx, y + haut - e.cy) < e.r)) dits.push(`${a.code} on the planet`);
    for (const b of vus) {
      if (b.code !== a.code && seTouchent(a.boite, b.boite)) dits.push(`${a.code} on ${b.code}`);
      if (points(a.tete, a.pied).some((p) => seTouchent({ ...p, w: 0, h: 0 }, b.boite)))
        dits.push(`the line of ${a.code} in ${b.code}`);
    }
  }
  return dits;
}

describe("the names in the sky", () => {
  for (const [jeu, fils] of Object.entries(JEUX)) {
    const noms = nommer(FRANCE, fils, { nombre, domaines });
    const tous = [FRANCE, ...fils];

    it(`${jeu}: no name on another, no line in a name, nothing on the sentence nor out of the page, at every size`, () => {
      for (const f of FENETRES) expect(defauts(noms, tous, f), f.join(" x ")).toEqual([]);
    });

    it(`${jeu}: France and the greatest ones, the same on a phone and on a computer`, () => {
      const codes = (l: Place[]) => l.map((p) => p.code).sort();
      expect(codes(noms.telephone)).toEqual(codes(noms.ordinateur));
      // The rule: in the order of the numbers, none left out before a smaller one.
      const n = noms.ordinateur.length - 1;
      const grands = [...fils].sort((a, b) => b.sites - a.sites).slice(0, n);
      expect(codes(noms.ordinateur)).toEqual(["FR", ...grands.map((f) => f.code)].sort());
      expect(n).toBeLessThanOrEqual(NOMMES);
    });

    it(`${jeu}: the word « domaines » is said once in each layout`, () => {
      for (const l of [noms.ordinateur, noms.telephone]) expect(l.filter((p) => p.unite)).toHaveLength(1);
    });
  }

  it("keeps a day's names whole and apart on a phone narrower than the ones the places are tried on", () => {
    for (const jeu of ["a day of data", "the same day in English"])
      for (const f of [
        [320, 568],
        [320, 640],
        [340, 700],
      ] as [number, number][]) {
        const noms = nommer(FRANCE, JEUX[jeu]!, { nombre, domaines });
        // Narrower margins than elsewhere: two pixels are left at the edge.
        const e = { ...cadreDeRepos(...f), l: f[0] };
        for (const p of noms.telephone) {
          const pays = [FRANCE, ...JEUX[jeu]!].find((x) => x.code === p.code)!;
          const { x, w } = surEcran(p, { nom: pays.nom, nombre: nombre(pays.sites), domaines: domaines() }, e).boite;
          expect(x, `${jeu} ${f.join(" x ")} ${p.code}`).toBeGreaterThanOrEqual(2);
          expect(x + w, `${jeu} ${f.join(" x ")} ${p.code}`).toBeLessThanOrEqual(f[0] - 2 + 0.01);
        }
        expect(
          defauts(noms, [FRANCE, ...JEUX[jeu]!], f).filter((d) => / on [A-Z]{2}$/.test(d)),
          `${jeu} ${f.join(" x ")}`,
        ).toEqual([]);
      }
  });

  it("names the five countries that serve the most domains, and France, in both languages", () => {
    for (const jeu of ["a day of data", "the same day in English", "ten countries"])
      expect(nommer(FRANCE, JEUX[jeu]!, { nombre, domaines }).ordinateur, jeu).toHaveLength(NOMMES + 1);
    expect(nommer(FRANCE, JEUX["one country, far away"]!, { nombre, domaines }).ordinateur).toHaveLength(2);
    expect(nommer(FRANCE, [], { nombre, domaines }).ordinateur.map((p) => p.code)).toEqual(["FR"]);
  });

  it("gives the same places for the same data, whatever the order it comes in", () => {
    const fils = JEUX["a day of data"]!;
    const dire = { nombre, domaines };
    expect(nommer(FRANCE, [...fils].reverse(), dire)).toEqual(nommer(FRANCE, fils, dire));
  });

  it("a line ends at its country or, when the planet hides it, on the country's own thread", () => {
    const fils = JEUX["a day of data"]!;
    const e = { ...cadreDeRepos(1707, 800), l: 1707 };
    const v = { ...REPOS, d: DISTANCE, ...e };
    const m = matrice(v);
    for (const p of nommer(FRANCE, fils, { nombre, domaines }).ordinateur) {
      const f = [FRANCE, ...fils].find((x) => x.code === p.code)!;
      const pied = { x: enPixels(p.pied[0], e), y: enPixels(p.pied[1], e) };
      const fil = p.code === "FR" ? [] : axe(FRANCE, f, 400).map((q) => projeter(q, v, m));
      const ici = projeter(surSphere(f.lat, f.lon, SOL), v, m);
      const loin = Math.min(...[...fil, ici].map((q) => Math.hypot(q.x - pied.x, q.y - pied.y)));
      expect(loin, p.code).toBeLessThan(2);
    }
  });

  it("is written as lengths of the stylesheet, for the two layouts", () => {
    const [un] = ecrireNoms(nommer(FRANCE, [], { nombre, domaines }));
    expect(Object.keys(un!.style).sort()).toEqual(
      ["o", "t"].flatMap((l) => ["c", "hx", "hy", "px", "py", "x", "y"].map((k) => `--${l}${k}`)),
    );
    for (const [cle, valeur] of Object.entries(un!.style))
      expect(valeur, cle).toMatch(cle.endsWith("c") ? /^(?:0%|-100%)$/ : /^calc\([-+*/., ()\w%]+\)$/);
    expect(un!.unite).toBe("ot");
  });
});

describe("the lengths that follow the screen", () => {
  const e = { cx: 500, cy: 700, r: 300, l: 1000 };
  /** What the browser would find: the expression, its variables replaced. */
  const calculer = (m: Mesure): number => {
    const texte = enCss(m)
      .replace(/var\(--(cx|cy|r)\)/g, (_, k: "cx" | "cy" | "r") => String(e[k]))
      .replace(/100vw/g, String(e.l))
      .replace(/px/g, "")
      .replace(/calc/g, "")
      .replace(/(max|min)\(/g, "Math.$1(");
    expect(texte).toMatch(/^(?:Math\.(?:max|min)|[-+*/., ()\d])+$/);
    return Number(new Function(`return ${texte}`)());
  };
  it("are the same in the stylesheet and as numbers", () => {
    const cas: Mesure[] = [
      {},
      { cx: 1, r: -0.25, px: 12 },
      { cy: 1, r: -1, px: -32 },
      { r: -0.5, px: -4 },
      leMax({ px: 16 }, { cx: 1, r: -0.4 }),
      plus(leMin({ l: 1, px: -24 }, plus(leMax({ cx: 1 }, { l: 0.5 }), { px: 40, r: 0.1 })), { px: -6 }),
      plus(leMax({ px: 16 }, { px: 20 }), { r: -0.5 }),
    ];
    for (const m of cas) expect(calculer(m), enCss(m)).toBeCloseTo(enPixels(m, e), 3);
  });
});
