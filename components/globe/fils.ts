// A thread is a bundle: its greatest width says the number of domains, and nothing else (the length of the way does not
// count). One fibre for so many domains; under that number, a single line. The fibres leave France's point together, open in
// flight and close on the point of arrival.
import type { Fil } from "./geo";
import { FONDU, STYLE } from "./style";
import {
  angle,
  DISTANCE,
  matrice,
  projeter,
  REPOS,
  surSphere,
  tourner,
  type Lieu,
  type Point,
  type V3,
  type Vue,
} from "./vue";

const S = STYLE.fils;
/** The end of a thread stands a hair above the ground. */
export const SOL = 1.002;

const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unite = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

export const nombreDeFibres = (sites: number) => Math.max(1, Math.round(sites / S.parFibre));

/** The width of a line, in pixels: the same in every bundle; from 1 to 2 for a thread alone. */
export const epaisseur = (sites: number) =>
  nombreDeFibres(sites) > 1 ? S.largeur : Math.min(2, Math.max(1, sites / 20));

/** A point of a fibre: `u` is its place across the bundle (-1 to 1), `ouvert` half the bundle's opening, `t` the way done. */
function point(o: Lieu, f: Lieu, u: number, ouvert: number, t: number): V3 {
  const [a, b] = [surSphere(o.lat, o.lon), surSphere(f.lat, f.lon)];
  const om = angle(o, f);
  const n = unite(croix(a, b));
  const [k1, k2] = [Math.sin((1 - t) * om) / Math.sin(om), Math.sin(t * om) / Math.sin(om)];
  const e = u * ouvert * Math.sin(Math.PI * t) ** S.galbe;
  const [x, y, z] = unite([
    k1 * a[0] + k2 * b[0] + e * n[0],
    k1 * a[1] + k2 * b[1] + e * n[1],
    k1 * a[2] + k2 * b[2] + e * n[2],
  ]);
  const r = SOL + S.hauteur * Math.sin(om / 2) ** 1.1 * Math.sin(Math.PI * t);
  return [x * r, y * r, z * r];
}

/** Half the opening of a bundle, in radii, so that at rest it has the width it must have on the screen. */
function ouverture(o: Lieu, f: Fil): number {
  if (nombreDeFibres(f.sites) === 1) return 0;
  const voulu = (f.sites / S.domainesParPx - S.largeur) / S.rayon;
  const v: Vue = { ...REPOS, d: DISTANCE, cx: 0, cy: 0, r: 1 };
  const m = matrice(v);
  const px = (u: number, t: number) => projeter(point(o, f, u, 1, t), v, m);
  const [a, b] = [px(0, 0.48), px(0, 0.52)];
  const [p, q] = [px(-0.01, 0.5), px(0.01, 0.5)];
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  // What an opening of one radius is on the screen, across the thread.
  const facteur = Math.abs((q.x - p.x) * (b.y - a.y) - (q.y - p.y) * (b.x - a.x)) / l / 0.02;
  return voulu / 2 / Math.max(0.4, facteur);
}

/** The points are closer together at the two ends, where the bundle opens. */
const uneFibre = (o: Lieu, f: Lieu, u: number, ouvert: number, pas: number): V3[] =>
  Array.from({ length: pas + 1 }, (_, i) => point(o, f, u, ouvert, (1 - Math.cos((Math.PI * i) / pas)) / 2));

/** The fibres of a thread, each as `pas` + 1 points. */
export function fibres(o: Lieu, f: Fil, pas = 40): V3[][] {
  const n = nombreDeFibres(f.sites);
  const ouvert = ouverture(o, f);
  return Array.from({ length: n }, (_, j) => uneFibre(o, f, n === 1 ? 0 : (2 * j) / (n - 1) - 1, ouvert, pas));
}

/** The middle of a thread. */
export const axe = (o: Lieu, f: Lieu, pas = 48): V3[] => uneFibre(o, f, 0, 0, pas);

/** How much of a thread fades before the edge: 0, its country is in view; 1, the planet hides it. */
export function cache(f: Lieu, d: number, m: readonly number[]): number {
  const z = tourner(m, surSphere(f.lat, f.lon))[2] - 1 / d;
  return Math.min(1, Math.max(0, (0.03 - z) / 0.03));
}

/**
 * Where what is seen of a thread ends: at its country or, when the planet hides it, in the middle of the stretch over which
 * the thread fades. `ligne` is the middle of the thread, null for France, the place where they all start.
 */
export function bout(f: Lieu, ligne: readonly V3[] | null, v: Vue, m: readonly number[]): Point & { devant: boolean } {
  const q = tourner(m, surSphere(f.lat, f.lon, SOL));
  const p = projeter(surSphere(f.lat, f.lon, SOL), v, m);
  if (q[2] > 1 / v.d || ligne === null) return p;
  let fin: (Point & { devant: boolean }) | null = null;
  for (const c of ligne) {
    const e = projeter(c, v, m);
    if (tourner(m, c)[2] <= 1 / v.d || Math.hypot(e.x - v.cx, e.y - v.cy) > v.r * (1 - FONDU / 2)) break;
    fin = e;
  }
  return fin ?? p;
}
