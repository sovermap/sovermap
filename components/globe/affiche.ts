// The still image of the globe, an SVG written by the server: what a visitor sees at once, and what stays without a script,
// without WebGL or when the graphics card is taken back. The numbers of the live scene (style.ts), its geometry (vue.ts,
// fils.ts): radial gradients, flat shapes, strokes, nothing else. A pure function.
import { cache, epaisseur, fibres, SOL } from "./fils";
import type { Fil } from "./geo";
import { FONDU, STYLE, type Degrade, type Trait } from "./style";
import type { Lignes, Terres } from "./terres";
import { DISTANCE, ecran, matrice, projeter, REPOS, surSphere, tourner, type Lieu, type Point, type Vue } from "./vue";

/** The drawing's units in a radius of the globe, and the gap allowed between a line of the map and its drawing, in units. */
const U = 900;
const SERRE = 0.85;
const TOUR = 2 * Math.PI;
/** A point seen from the camera; `z` above zero: on the near side of the horizon. */
type Vu = Point & { z: number };

const n1 = (n: number) => +n.toFixed(1);

export function affiche(terres: Terres, o: Lieu, fils: readonly Fil[]): string {
  const v: Vue = { ...REPOS, d: DISTANCE, cx: U, cy: U, r: U };
  const m = matrice(v);
  const horizon = 1 / DISTANCE;
  const vers = (l: readonly number[], i: number): Vu => {
    const q = tourner(m, surSphere(l[2 * i + 1]!, l[2 * i]!));
    return { ...ecran(q, v), z: q[2] - horizon };
  };
  /** An open line: its pieces on the near side, cut at the horizon. */
  const ouverte = (l: readonly number[]) =>
    courses(Array.from({ length: l.length / 2 }, (_, i) => vers(l, i)))
      .map((c) => chemin(c, SERRE, 1))
      .join("");
  /** A ring: its pieces on the near side, joined along the horizon (a little outside it: the disc cuts what is beyond). */
  const anneau = (l: readonly number[]): string => {
    const pts = Array.from({ length: l.length / 2 - 1 }, (_, i) => vers(l, i));
    if (!pts.some((p) => p.z > 0)) return "";
    if (pts.every((p) => p.z > 0)) return ferme(chemin(pts, SERRE, 1));
    const debut = pts.findIndex((p, i) => p.z > 0 && !(pts.at(i - 1)!.z > 0));
    const morceaux = courses([pts.at(debut - 1)!, ...pts.slice(debut), ...pts.slice(0, debut)]);
    const cap = (p: Point) => Math.atan2(p.y - U, p.x - U);
    const sens = sensDe(l);
    const libres = new Set(morceaux);
    let sortie = "";
    for (const premier of morceaux) {
      if (!libres.has(premier)) continue;
      const contour: Point[] = [];
      for (let ici: Point[] | null = premier; ici !== null;) {
        libres.delete(ici);
        contour.push(...ici);
        const fin = cap(ici.at(-1)!);
        // The land stays on the same side: the ring goes on along the horizon, one way only, to the next piece it meets.
        const reste = (p: Point[]) => (((sens * (cap(p[0]!) - fin)) % TOUR) + 2 * TOUR) % TOUR;
        const suite: Point[] = [premier, ...libres].sort((x, y) => reste(x) - reste(y))[0]!;
        // Nearly a whole turn is noise: the piece ends where it starts, a hair too far.
        const de = reste(suite) > TOUR - 0.3 ? reste(suite) - TOUR : reste(suite);
        const n = Math.max(1, Math.ceil(Math.abs(de) / 0.12));
        for (let k = 0; k <= n; k += 1) {
          const g = fin + (sens * de * k) / n;
          contour.push({ x: U + 1.012 * U * Math.cos(g), y: U + 1.012 * U * Math.sin(g) });
        }
        ici = suite === premier ? null : suite;
      }
      sortie += ferme(chemin(contour, SERRE, 1));
    }
    return sortie;
  };

  // A line keeps its width in pixels whatever the size of the globe: the same drawing serves every screen.
  const fixe = ` vector-effect="non-scaling-stroke"`;
  const disque = `<circle cx="${U}" cy="${U}" r="${U}"`;
  const degrade = (nom: string, g: { x: number; y: number; r: number }, arrets: string) =>
    `<radialGradient id="globe-${nom}" gradientUnits="userSpaceOnUse" cx="${n1(U + g.x * U)}" cy="${n1(U + g.y * U)}" r="${n1(g.r * U)}">${arrets}</radialGradient>`;
  const arret = (a: number, couleur: string, opacite = 1) =>
    `<stop offset="${a}" stop-color="${couleur}"${opacite === 1 ? "" : ` stop-opacity="${opacite}"`}/>`;
  const couleurs = (nom: string, d: Degrade) => degrade(nom, d, d.arrets.map(([a, c]) => arret(a, c)).join(""));
  const trait = (nom: string, t: Trait, d: string) =>
    `<path d="${d}" stroke="url(#globe-${nom})" stroke-width="${t.largeur}"${fixe}/>`;
  const lignes = (l: Lignes) => l.map(ouverte).join("");

  // The threads: what the planet does not hide of them. One fibre, one path: where they meet, their lights add up, as in the
  // live scene. A thread that goes behind the planet takes a gradient that dies at the edge.
  const fondus = new Map<string, string>();
  const faisceaux = [...fils]
    .sort((x, y) => y.sites - x.sites)
    .map((f) => {
      const couleur = f.horsUE ? STYLE.fils.hors : STYLE.fils.ue;
      const c = Math.round(cache(f, DISTANCE, m) * 100);
      const nom = `${f.horsUE ? "x" : "y"}${c}`;
      if (c > 0) {
        const arrets = arret(+(1 - FONDU).toFixed(3), couleur) + arret(1, couleur, (100 - c) / 100);
        fondus.set(nom, degrade(nom, { x: 0, y: 0, r: 1 }, arrets));
      }
      const traces = fibres(o, f).flatMap((l) =>
        courses(l.map((p) => ({ ...projeter(p, v, m), z: tourner(m, p)[2] - horizon }))).map((c) =>
          chemin(c, 0.12, 10),
        ),
      );
      return `<g stroke="${c > 0 ? `url(#globe-${nom})` : couleur}" stroke-width="${epaisseur(f.sites)}">${traces
        .map((d) => `<path d="${d}"${fixe}/>`)
        .join("")}</g>`;
    })
    .join("");

  const rivages = terres.rivages.map(anneau).join("");
  const f = projeter(surSphere(o.lat, o.lon, SOL), v, m);
  const { bord, france } = STYLE;
  const defs = [
    couleurs("m", STYLE.mer),
    couleurs("s", STYLE.sol),
    couleurs("u", STYLE.union),
    couleurs("l", STYLE.lisere.couleur),
    couleurs("c", STYLE.cotes.couleur),
    couleurs("f", STYLE.frontieres.couleur),
    couleurs("e", STYLE.frontieresEurope.couleur),
    degrade("b", bord, bord.arrets.map(([a, op]) => arret(a, bord.couleur, op)).join("")),
    ...fondus.values(),
    `<clipPath id="globe-d">${disque}/></clipPath>`,
    // The shores, used twice: the shallows, then the land over them. What each one paints is said where it is used.
    `<path id="globe-t" d="${rivages}"${fixe}/>`,
  ].join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${2 * U} ${2 * U}" fill="none" aria-hidden="true"><defs>${defs}</defs>`,
    `${disque} fill="url(#globe-m)"/><g clip-path="url(#globe-d)" stroke-linejoin="round">`,
    `<use href="#globe-t" stroke="url(#globe-l)" stroke-width="${STYLE.lisere.largeur}"/>`,
    `<use href="#globe-t" fill="url(#globe-s)" fill-rule="evenodd"/>`,
    `<path d="${terres.union.map(anneau).join("")}" fill="url(#globe-u)"/>${disque} fill="url(#globe-b)"/>`,
    trait("f", STYLE.frontieres, lignes(terres.frontieres)),
    trait("e", STYLE.frontieresEurope, lignes(terres.europe)),
    trait("c", STYLE.cotes, rivages),
    `<g stroke-opacity="${STYLE.fils.opacite}">${faisceaux}</g></g>`,
    `<path d="M${n1(f.x)} ${n1(f.y)}h0" stroke="${france.couleur}" stroke-width="${2 * france.rayon}" stroke-linecap="round"${fixe}/></svg>`,
  ].join("");
}

const ferme = (d: string) => (d === "" ? "" : `${d}Z`);

/** The pieces of a line on the near side, carried on to the horizon. */
function courses(l: readonly Vu[]): Point[][] {
  const sortie: Point[][] = [];
  let c: Point[] | null = null;
  l.forEach((q, i) => {
    const p = l[i - 1];
    if (p !== undefined && p.z > 0 !== q.z > 0) {
      const t = p.z / (p.z - q.z);
      const bord = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
      if (q.z > 0) sortie.push((c = [bord]));
      else {
        c?.push(bord);
        c = null;
      }
    }
    if (q.z <= 0) return;
    if (c === null) sortie.push((c = [q]));
    else c.push(q);
  });
  return sortie.filter((x) => x.length > 1);
}

/**
 * A line as a path: its first point, then each point as a step from the one before, in whole units (`fin` = 1) or in tenths
 * (`fin` = 10). Empty when it is all in one point: an « l » without a number would stop the whole path there.
 */
function chemin(l: readonly Point[], serre: number, fin: 1 | 10): string {
  const e = alleger(l, serre).map((p) => [Math.round(p.x * fin), Math.round(p.y * fin)] as const);
  const n = (k: number) => String(k / fin).replace(/^(-?)0\./, "$1.");
  let [x, y] = e[0]!;
  let sortie = `M${n(x)} ${n(y)}l`;
  let debut = true;
  for (const [a, b] of e.slice(1)) {
    if (a === x && b === y) continue;
    const [dx, dy] = [n(a - x), n(b - y)];
    sortie += `${debut || dx.startsWith("-") ? "" : " "}${dx}${dy.startsWith("-") ? "" : " "}${dy}`;
    debut = false;
    [x, y] = [a, b];
  }
  return debut ? "" : sortie;
}

/** The points of a line whose absence would show (Douglas-Peucker). */
function alleger(l: readonly Point[], serre: number): Point[] {
  if (l.length < 3) return [...l];
  const garde = new Uint8Array(l.length);
  garde[0] = garde[l.length - 1] = 1;
  const pile: [number, number][] = [[0, l.length - 1]];
  for (let morceau = pile.pop(); morceau !== undefined; morceau = pile.pop()) {
    const [a, b] = morceau;
    const [p, q] = [l[a]!, l[b]!];
    const [dx, dy] = [q.x - p.x, q.y - p.y];
    const l2 = dx * dx + dy * dy;
    let loin = -1;
    let dmax = serre * serre;
    for (let i = a + 1; i < b; i += 1) {
      const [x, y] = [l[i]!.x - p.x, l[i]!.y - p.y];
      const t = l2 > 0 ? Math.max(0, Math.min(1, (x * dx + y * dy) / l2)) : 0;
      const e = (x - t * dx) ** 2 + (y - t * dy) ** 2;
      if (e > dmax) [loin, dmax] = [i, e];
    }
    if (loin < 0) continue;
    garde[loin] = 1;
    pile.push([a, loin], [loin, b]);
  }
  return l.filter((_, i) => garde[i] === 1);
}

/**
 * Which way a ring runs on the sphere: 1 when the land is on the right of whoever follows it, seen from outside; -1 for a
 * hole. The sum is that of the area on the sphere, counted from the South Pole: Antarctica, whose ring goes round it, has its
 * sense like any other (no land goes round the other pole).
 */
export function sensDe(l: readonly number[]): 1 | -1 {
  const RAD = Math.PI / 180;
  let somme = 0;
  for (let i = 0; i + 3 < l.length; i += 2) {
    let dl = (l[i + 2]! - l[i]!) * RAD;
    while (dl > Math.PI) dl -= TOUR;
    while (dl < -Math.PI) dl += TOUR;
    somme += dl * (2 + Math.sin(l[i + 1]! * RAD) + Math.sin(l[i + 3]! * RAD));
  }
  return somme > 0 ? 1 : -1;
}
