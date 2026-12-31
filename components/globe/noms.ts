// The names in the sky above the globe: which countries, and where. The rule is the same whatever the day's data: France
// and the five other countries that serve the most domains; when a screen cannot hold them all without one
// touching another, the one that serves the fewest gives way (it is then in the list under the globe, with the others).
// The names stand as a fan, in the order of their places on the globe, the middle ones highest, each at the top of a straight
// line; a country far on the left has its name above its own place. Everything is worked out by the server, as
// lengths that follow the screen (mesure.ts): the names are in place in the HTML, before any script.
import { axe, bout } from "./fils";
import type { Fil } from "./geo";
import { enCss, enPixels, leMax, leMin, plus, type Ecran, type Mesure } from "./mesure";
import { cadreDeRepos } from "./cadre";
import { DISTANCE, matrice, projeter, REPOS, traverse, type Boite, type Point, type V3 } from "./vue";

/** How many countries are named beside France. */
export const NOMMES = 5;

/** The place of a name: its edge on the side of its line (`cote` 1: the text goes to the right), its middle height, both
 *  ends of its line. */
export type Place = {
  code: string;
  cote: 1 | -1;
  x: Mesure;
  y: Mesure;
  /** The foot of the line, on the globe; its top, beside the name (or under it). */
  pied: readonly [Mesure, Mesure];
  tete: readonly [Mesure, Mesure];
  /** The word « domaines » follows its number: said once, on the name that has the room. */
  unite: boolean;
};
export type Noms = { ordinateur: Place[]; telephone: Place[] };

type Reglages = {
  /** The heights between two rows, the widths between two lines, the height of the lowest row above the globe. */
  rang: number;
  colonnes: readonly number[];
  haut: number;
  /** How far a name over its own place stands from the horizon. */
  dessus: readonly number[];
  /** Where the names stop: under the sentence that says how to read the threads, on the left and on the right. */
  plafond: number;
  gauche: Mesure;
  droite: Mesure;
  /** A name far on the left stands over its line, not beside it: a phone has no room on the left. */
  auDessus: boolean;
  /** The windows that the places are tried on: width and height. */
  ecrans: readonly (readonly [number, number])[];
};
const ORDINATEUR: Reglages = {
  rang: 28,
  colonnes: [40, 48, 72, 96, 120],
  haut: 32,
  dessus: [42, 56],
  // Three lines of the sentence, on the narrowest computer, under the margin of a low screen.
  plafond: 84,
  // The column of the text (30 rem in the site's 72 rem), and a margin.
  gauche: leMax({ px: 516 }, { l: 0.5, px: -64 }),
  // The page's scrollbar, half of it, then a margin.
  droite: { l: 1, px: -24 },
  auDessus: false,
  // prettier-ignore
  ecrans: [[992, 768], [1024, 768], [1180, 820], [1280, 720], [1280, 800], [1366, 768], [1440, 900], [1536, 864], [1707, 800], [1920, 1080], [2560, 1440]],
};
const TELEPHONE: Reglages = {
  rang: 24,
  colonnes: [27, 33, 40, 48],
  haut: 28,
  dessus: [24, 32, 40],
  plafond: 0,
  gauche: { px: 16 },
  droite: { l: 1, px: -16 },
  auDessus: true,
  // prettier-ignore
  ecrans: [[360, 640], [375, 667], [384, 832], [393, 852], [412, 915], [432, 960], [540, 720], [600, 960], [768, 1024], [820, 1180], [990, 700]],
};

/** What a computer's window always shows of the globe, in radii from its centre: a foot beyond is brought back on its thread. */
const VU = { x: 0.16, y: -0.285 };
/** Farther than this on the left, in radii, a country is under a low horizon: its name stands over its own place. */
const LOIN = -0.43;

/** The widths of the letters of the site's font, in hundredths of its size: letters of one width together. */
const LETTRES = new Map(
  Object.entries({
    20: " \u00a0\u202f'’",
    24: "ilîïIÎj.,",
    36: "fr",
    42: "t-",
    47: "J",
    51: "kFLv",
    54: "sxyzcç",
    57: "aàâäáãåYEÉ",
    59: "bdeghnopquéèêëôöóûüùúñKPTV",
    63: "ABRSXZ",
    66: "0123456789D",
    72: "CGHNOQU",
    77: "w",
    85: "mM",
    94: "W",
  }).flatMap(([l, lettres]) => [...lettres].map((c) => [c, Number(l)] as const)),
);
const largeur = (texte: string): number => [...texte].reduce((n, c) => n + (LETTRES.get(c) ?? 72), 0) * 0.14 + 1;

const HAUTEUR = 22;

/** How far the middle of the fan moves to the right, when a long name on the left leaves no room to the next line. */
const DECALES = [0, 16, 32, 48];

export type ANommer = {
  code: string;
  nom: string;
  nombre: string;
  domaines: string;
  pied: Point;
  fil: readonly Point[] | null;
  horsUE: boolean;
  sites: number;
};
type Trace = { code: string; sites: number; horsUE: boolean; points: readonly Point[] };

const croix = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const secroisent = (a: Point, b: Point, c: Point, d: Point) =>
  Math.sign(croix(a, b, c)) * Math.sign(croix(a, b, d)) < 0 &&
  Math.sign(croix(c, d, a)) * Math.sign(croix(c, d, b)) < 0;
const seTouchent = (a: Boite, b: Boite, dx: number, dy: number) =>
  a.x < b.x + b.w + dx && b.x < a.x + a.w + dx && a.y < b.y + b.h + dy && b.y < a.y + a.h + dy;
const DOUZE = Math.PI / 15;
const cap = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
const ecart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** The places of the names, `gauches` of them on the left of the middle, with these distances between the lines. */
function eventail(
  noms: readonly ANommer[],
  gauches: number,
  colG: number,
  colD: number,
  dessus: number,
  decale: number,
  unite: string | null,
  g: Reglages,
): Place[] {
  const X = (a: ANommer): Mesure => ({ cx: 1, r: a.pied.x });
  const w = (a: ANommer) => largeur(`${a.nom} ${a.nombre}${a.code === unite ? ` ${a.domaines}` : ""}`);
  const loin = (a: ANommer) => a.pied.x < LOIN;
  const [avant, apres] = [noms.slice(0, gauches), noms.slice(gauches)];
  const [a, b] = [avant.filter((x) => !loin(x)).at(-1), apres[0]];
  const deux = [a, b].filter((x) => x !== undefined);
  const naturel: Mesure = { cx: 1, r: deux.reduce((n, x) => n + x.pied.x, 0) / Math.max(1, deux.length), px: decale };
  // The middle leaves the feet of its two lines when a name would leave the window.
  const proches = avant.filter((x) => !loin(x)).reverse();
  const mini = proches.map((x, i) => plus(g.gauche, { px: w(x) + 6 + (i + 0.5) * colG }));
  const maxi = apres.map((x, i) => plus(g.droite, { px: -(w(x) + 6 + (i + 0.5) * colD) }));
  const milieu = leMax(...mini, maxi.length === 0 ? naturel : leMin(naturel, ...maxi));

  const places: Place[] = [];
  const bas: Mesure = { cy: 1, r: -1, px: -g.haut };
  const poser = (x: ANommer, cote: 1 | -1, colonne: Mesure, y: Mesure, sous = false): Mesure => {
    const l = w(x);
    const pied = [X(x), { cy: 1, r: x.pied.y }] as const;
    // Beside its line, or over it, inside the window.
    const bord = sous ? leMax(g.gauche, plus(X(x), { px: 12 - l })) : plus(colonne, { px: 6 * cote });
    places.push({
      code: x.code,
      cote: sous ? 1 : cote,
      x: bord,
      y,
      pied,
      tete: sous ? [X(x), plus(y, { px: 12 })] : [colonne, y],
      unite: x.code === unite,
    });
    return y;
  };
  // The columns from the middle outwards, each at its foot when it is farther; the rows from the outside inwards.
  const cote = (liste: readonly ANommer[], sens: 1 | -1, col: number) => {
    const colonnes: Mesure[] = [];
    liste.forEach((x, i) => {
      const place = i === 0 ? plus(milieu, { px: sens * 0.5 * col }) : plus(colonnes[i - 1]!, { px: sens * col });
      const colonne =
        i === 0 ? place : sens < 0 ? leMin(X(x), place) : leMax(leMin(X(x), plus(g.droite, { px: -w(x) - 6 })), place);
      // Narrower than the screens the places are tried on, a name on the right would leave the window: its line comes nearer.
      colonnes.push(sens < 0 ? colonne : leMin(colonne, { l: 1, px: -w(x) - 8 }));
    });
    let y: Mesure | null = null;
    for (let i = liste.length - 1; i >= 0; i -= 1) {
      const x = liste[i]!;
      const base: Mesure = loin(x) ? { cy: 1, r: -Math.sqrt(1 - x.pied.x ** 2), px: -dessus } : bas;
      const rang: Mesure = y === null ? base : leMin(base, plus(y, { px: -g.rang }));
      y = poser(x, sens, colonnes[i]!, rang, g.auDessus && loin(x));
    }
  };
  cote([...avant].reverse(), -1, colG);
  cote(apres, 1, colD);
  return places;
}

/** The place of a name on a screen, as numbers: its box, its line. */
export function surEcran(
  p: Place,
  a: Pick<ANommer, "nom" | "nombre" | "domaines">,
  e: Ecran,
  w = largeur(`${a.nom} ${a.nombre}${p.unite ? ` ${a.domaines}` : ""}`),
) {
  const px = (m: Mesure) => enPixels(m, e);
  const x = px(p.x);
  return {
    boite: { x: p.cote > 0 ? x : x - w, y: px(p.y) - HAUTEUR / 2, w, h: HAUTEUR },
    pied: { x: px(p.pied[0]), y: px(p.pied[1]) },
    tete: { x: px(p.tete[0]), y: px(p.tete[1]) },
  };
}

/** What these places cost on a screen: infinite when a name touches something, else the length of the lines and what they cross. */
function cout(
  places: readonly Place[],
  noms: readonly ANommer[],
  fils: readonly Trace[],
  e: Ecran,
  l: number,
  g: Reglages,
): number {
  const par = new Map(noms.map((a) => [a.code, a]));
  const vus = places.map((p) => ({ code: p.code, ...surEcran(p, par.get(p.code)!, e) }));
  const [gauche, droite] = [enPixels(g.gauche, e), enPixels(g.droite, e)];
  let somme = 0;
  for (const [i, a] of vus.entries()) {
    const { boite: b, pied, tete } = a;
    if (b.x < gauche - 0.5 || b.x + b.w > droite + 0.5 || b.y < g.plafond) return Infinity;
    // The name is in the sky: its two lower corners are out of the planet.
    for (const x of [b.x, b.x + b.w]) if (Math.hypot(x - e.cx, b.y + b.h - e.cy) < e.r + 2) return Infinity;
    for (const [j, c] of vus.entries()) {
      if (j === i) continue;
      if (seTouchent(b, c.boite, 10, 0)) return Infinity;
      if (traverse(pied, tete, c.boite, 3)) return Infinity;
      if (j > i && secroisent(pied, tete, c.pied, c.tete)) somme += 6;
    }
    // A line that comes from under its own name goes through it.
    if (
      tete.y > b.y + b.h
        ? false
        : traverse(pied, { x: tete.x + (pied.x - tete.x) * 0.02, y: tete.y + (pied.y - tete.y) * 0.02 }, b, 0)
    )
      return Infinity;
    const longueur = Math.hypot(pied.x - tete.x, pied.y - tete.y);
    somme += longueur / l + Math.abs(cap(pied, tete) + Math.PI / 2);
    const enRayons = (p: Point) => ({ x: (p.x - e.cx) / e.r, y: (p.y - e.cy) / e.r });
    const [p, q] = [enRayons(pied), enRayons(tete)];
    for (const f of fils) {
      const depart = f.points[0]!;
      const recul = Math.hypot(p.x - depart.x, p.y - depart.y);
      if (f.code !== a.code && recul > 0.01 && f.points.some((s, k) => k > 0 && secroisent(p, q, f.points[k - 1]!, s)))
        somme += (f.horsUE ? 1 : 0.3) + f.sites / 300;
      // A line that runs beside a thread, close to where the threads part, is taken for one of them.
      const direction = f.points[Math.min(3, f.points.length - 1)]!;
      const angle = ecart(cap(p, q), cap(depart, direction));
      if (f.code !== a.code && recul < 0.05 && angle < DOUZE) somme += 2 * (1 - angle / DOUZE);
    }
  }
  return somme;
}

/** The best fan for these names on all the screens of a family, or null when one of them cannot hold it. */
function meilleur(noms: readonly ANommer[], fils: readonly Trace[], g: Reglages): Place[] | null {
  const ecrans = g.ecrans.map(([l, h]) => ({ ...cadreDeRepos(l, h), l }));
  let [mieux, prix]: [Place[] | null, number] = [null, Infinity];
  // The unit is said beside France, the greatest number; beside another name when France has no room for it.
  const unites = [...noms].sort((a, b) => b.sites - a.sites).map((a) => a.code);
  const [france] = noms.filter((a) => a.fil === null);
  if (france) unites.unshift(france.code);
  for (const unite of new Set(unites))
    for (const decale of DECALES) {
      for (let gauches = 0; gauches <= noms.length; gauches += 1)
        for (const colG of g.colonnes)
          for (const colD of g.colonnes.slice(0, 3))
            for (const dessus of g.dessus) {
              const places = eventail(noms, gauches, colG, colD, dessus, decale, unite, g);
              // As many names on the left as on the right of the middle, when nothing else decides.
              const proches = noms.slice(0, gauches).filter((x) => x.pied.x >= LOIN).length;
              let somme = 0.4 * Math.abs(noms.length - gauches - proches);
              for (const e of ecrans) {
                somme += cout(places, noms, fils, e, e.r, g) / ecrans.length;
                if (somme >= prix) break;
              }
              if (somme < prix) [mieux, prix] = [places, somme];
            }
      if (mieux !== null) return mieux;
    }
  return null;
}

/** The names in the sky and their places, for the computer and for the phone: the same names for both. */
export function nommer(
  origine: Fil,
  fils: readonly Fil[],
  dire: { nombre: (n: number) => string; domaines: (n: number) => string },
): Noms {
  const v = { ...REPOS, d: DISTANCE, cx: 0, cy: 0, r: 1 };
  const m = matrice(v);
  const ligne = (f: Fil) => axe(origine, f);
  const enVue = (l: readonly V3[], fin: Point) => {
    const points: Point[] = [];
    for (const q of l) {
      const p = projeter(q, v, m);
      points.push(p);
      if (Math.hypot(p.x - fin.x, p.y - fin.y) < 0.01) break;
    }
    return points;
  };
  const aNommer = (f: Fil): ANommer => {
    const l = f.code === origine.code ? null : ligne(f);
    let pied: Point = bout(f, l, v, m);
    const fil = l === null ? null : enVue(l, pied);
    // Out of a window: the line stops on the thread, at the last place that every window shows.
    if (fil !== null && (pied.x > VU.x || pied.y > VU.y))
      pied = fil.filter((p) => p.x <= VU.x && p.y <= VU.y).at(-1) ?? pied;
    return {
      code: f.code,
      nom: f.nom,
      nombre: dire.nombre(f.sites),
      domaines: dire.domaines(f.sites),
      pied,
      fil,
      horsUE: f.horsUE,
      sites: f.sites,
    };
  };
  const grands = [...fils].sort((a, b) => b.sites - a.sites).slice(0, NOMMES);
  const traces = fils.map((f) => ({ code: f.code, sites: f.sites, horsUE: f.horsUE, points: aNommer(f).fil! }));
  for (let n = grands.length; n >= 0; n -= 1) {
    const noms = [origine, ...grands.slice(0, n)]
      .map(aNommer)
      .sort((a, b) => a.pied.x - b.pied.x || b.pied.y - a.pied.y);
    const ordinateur = meilleur(noms, traces, ORDINATEUR);
    const telephone = ordinateur && meilleur(noms, traces, TELEPHONE);
    if (ordinateur !== null && telephone !== null) return { ordinateur, telephone };
  }
  return { ordinateur: [], telephone: [] };
}

/** The names as the page takes them: the lengths of both layouts, as the custom properties that the stylesheet chooses from. */
export type NomEcrit = { code: string; style: Record<string, string>; unite: string };

export function ecrireNoms({ ordinateur, telephone }: Noms): NomEcrit[] {
  const lettre = (l: "o" | "t", p: Place) => ({
    [`--${l}x`]: enCss(p.x),
    [`--${l}y`]: enCss(p.y),
    [`--${l}c`]: p.cote > 0 ? "0%" : "-100%",
    [`--${l}px`]: enCss(p.pied[0]),
    [`--${l}py`]: enCss(p.pied[1]),
    [`--${l}hx`]: enCss(p.tete[0]),
    [`--${l}hy`]: enCss(p.tete[1]),
  });
  return ordinateur.flatMap((o) => {
    const t = telephone.find((x) => x.code === o.code);
    if (t === undefined) return [];
    return [
      {
        code: o.code,
        style: { ...lettre("o", o), ...lettre("t", t) },
        unite: `${o.unite ? "o" : ""}${t.unite ? "t" : ""}`,
      },
    ];
  });
}
