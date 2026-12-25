// The camera of the globe, as numbers: a sphere of radius 1 seen from `d` radii away, set anywhere in the scene (its centre
// and its radius on the screen, in CSS pixels). The server draws the still image with it (affiche.ts) and the browser the
// live one (rendu.ts).

export type V3 = [number, number, number];
export type Lieu = { lat: number; lon: number };
/** Where the sphere is in the scene: its centre, the radius of its outline. */
export type Cadre = { cx: number; cy: number; r: number };
export type Vue = Lieu & Cadre & { d: number };
export type Point = { x: number; y: number };
/** The place of a name in the scene, in CSS pixels. */
export type Boite = { x: number; y: number; w: number; h: number };

const RAD = Math.PI / 180;

/** The resting view: Europe under the horizon, the Atlantic on its left and the Mediterranean below. */
export const REPOS: Lieu = { lat: 18, lon: 20 };
/** The camera, in radii of the globe, and the closest it comes: this many times nearer. */
export const DISTANCE = 3.85;
export const ZOOM_MAX = 2.1;

/** Position on a sphere: longitude 0 faces +z, east is +x, north is +y. */
export function surSphere(lat: number, lon: number, r = 1): V3 {
  const phi = lat * RAD;
  const lam = lon * RAD;
  return [r * Math.cos(phi) * Math.sin(lam), r * Math.sin(phi), r * Math.cos(phi) * Math.cos(lam)];
}

/** The turn of the globe that brings a place in front of the camera, column by column, as a shader takes it. */
export function matrice({ lat, lon }: Lieu): number[] {
  const b = -lon * RAD;
  const a = lat * RAD;
  const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  return [cb, sb * sa, -sb * ca, 0, ca, sa, sb, -cb * sa, cb * ca];
}

export const tourner = (m: readonly number[], p: V3): V3 => [
  m[0]! * p[0] + m[3]! * p[1] + m[6]! * p[2],
  m[1]! * p[0] + m[4]! * p[1] + m[7]! * p[2],
  m[2]! * p[0] + m[5]! * p[1] + m[8]! * p[2],
];

/** The focal length, in pixels, that gives the outline of the sphere its radius. */
export const focale = (v: Vue) => v.r * Math.sqrt(v.d * v.d - 1);

/** A turned point on the screen (y down); `devant`: the sphere does not hide it. */
export function ecran(q: V3, v: Vue): Point & { devant: boolean } {
  const k = focale(v) / (v.d - q[2]);
  const [x, y] = [q[0] * k, -q[1] * k];
  return { x: v.cx + x, y: v.cy + y, devant: q[2] > 1 / v.d || Math.hypot(x, y) > v.r };
}

export const projeter = (p: V3, v: Vue, m: readonly number[] = matrice(v)) => ecran(tourner(m, p), v);

/** The place of the globe under a point of the screen, or null beside the globe: the way back of `projeter`. */
export function viser(x: number, y: number, v: Vue): Lieu | null {
  const f = focale(v);
  const [dx, dy] = [(x - v.cx) / f, (v.cy - y) / f];
  // The ray leaves the camera (0, 0, d) along (dx, dy, -1): where it first meets the sphere.
  const a = dx * dx + dy * dy + 1;
  const reste = v.d * v.d - a * (v.d * v.d - 1);
  if (reste < 0) return null;
  const s = (v.d - Math.sqrt(reste)) / a;
  const q: V3 = [dx * s, dy * s, v.d - s];
  const m = matrice(v);
  const [px, py, pz] = [0, 3, 6].map((i) => m[i]! * q[0] + m[i + 1]! * q[1] + m[i + 2]! * q[2]) as V3;
  return { lat: Math.asin(Math.max(-1, Math.min(1, py))) / RAD, lon: Math.atan2(px, pz) / RAD };
}

/** Does a line go into a box, a margin round it? */
export function traverse(a: Point, b: Point, q: Boite, marge: number): boolean {
  const [x0, x1, y0, y1] = [q.x - marge, q.x + q.w + marge, q.y - marge, q.y + q.h + marge];
  let [t0, t1] = [0, 1];
  for (const [p, d, bas, haut] of [
    [a.x, b.x - a.x, x0, x1],
    [a.y, b.y - a.y, y0, y1],
  ] as const) {
    if (d === 0) {
      if (p < bas || p > haut) return false;
      continue;
    }
    const [u, w] = [(bas - p) / d, (haut - p) / d];
    [t0, t1] = [Math.max(t0, Math.min(u, w)), Math.min(t1, Math.max(u, w))];
  }
  return t0 < t1;
}

/** The angle between two places (radians). */
export function angle(a: Lieu, b: Lieu): number {
  const [p, q] = [surSphere(a.lat, a.lon), surSphere(b.lat, b.lon)];
  return Math.acos(Math.min(1, Math.max(-1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
}

/** The radius on the screen when the camera is `zoom` times nearer (the focal length does not change). */
const rayonAuZoom = (r: number, zoom: number) =>
  (r * Math.sqrt(DISTANCE * DISTANCE - 1)) / Math.sqrt((DISTANCE / zoom) ** 2 - 1);

/**
 * The sphere at a zoom, from its place at rest. On a computer it grows from a point of its left edge, which stays where it
 * is: the planet never comes over the text. On a phone it grows from its top, which stays under the names.
 */
export function cadreAuZoom({ cx, cy, r: r0 }: Cadre, zoom: number, large: boolean): Cadre {
  const r = rayonAuZoom(r0, zoom);
  const t = large ? 170 * RAD : Math.PI / 2;
  return { cx: cx + (r0 - r) * Math.cos(t), cy: cy - (r0 - r) * Math.sin(t), r };
}

/**
 * Is a turn of the wheel left to the page? Never trapped: the whole globe is in view and the wheel goes down, or the globe
 * is at its nearest and the wheel goes up, or the turn is not a vertical one. What can still zoom is the globe's.
 */
export function molettePourLaPage(deltaY: number, zoom: number, zoomMax = ZOOM_MAX): boolean {
  if (deltaY === 0) return true;
  return deltaY > 0 ? zoom <= 1.001 : zoom >= zoomMax - 0.001;
}
