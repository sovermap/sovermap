// The camera of the globe, as numbers: no three.js here, so that the server draws the static first image of the scene
// (the poster) and the browser draws the live one with the very same geometry. Proposal A of the globe (rule 0.4).
import { surSphere, versLatLon, type Fil } from "./geo";

export const RAD = Math.PI / 180;
/** The vertical field of view of the camera (degrees). */
export const FOV = 35;
const TAN = Math.tan((FOV / 2) * RAD);
/** The tangent of half the vertical field of view: wider on a portrait scene, so that the whole globe stays in its width. */
export const tangente = (aspect: number): number => (aspect < 1 ? TAN / aspect : TAN);

export type Pose = { lat: number; lon: number };
export type V3 = [number, number, number];

/** The zoom's limit: the closest the camera comes to the centre of the globe, in radii (1.7: a window on one region). */
export const DISTANCE_MIN = 1.7;

/** A thread rises like a trajectory with its length: a short one lies on the map, the longest ones reach 0.26 radius. */
export const hauteurArc = (omega: number): number => 0.26 * Math.sin(omega / 2) ** 1.1;

/** The radius of the tube of a thread: its thickness says the number of domains (a few pixels to about twelve). */
export const rayonFil = (sites: number): number => 0.0028 + 0.00062 * Math.sqrt(Math.max(0, sites));

/** The angle between two places (radians). */
export function angle(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const va = surSphere(a.lat, a.lon);
  const vb = surSphere(b.lat, b.lon);
  return Math.acos(Math.min(1, Math.max(-1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2])));
}

/**
 * Points of a thread: a great-circle arc raised above the sphere, highest in the middle, its ends at `rayonBout` (just
 * above the surface, so that the tube never sinks into it). Same curve for the tube, the poster and the labels' clear zones.
 */
export function arc(a: { lat: number; lon: number }, b: { lat: number; lon: number }, n: number, rayonBout: number): V3[] {
  const va = surSphere(a.lat, a.lon);
  const vb = surSphere(b.lat, b.lon);
  const omega = angle(a, b);
  const s = Math.sin(omega) || 1;
  const h = hauteurArc(omega);
  const points: V3[] = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const k1 = Math.sin((1 - t) * omega) / s;
    const k2 = Math.sin(t * omega) / s;
    const r = rayonBout + h * Math.sin(Math.PI * t);
    points.push([(k1 * va[0] + k2 * vb[0]) * r, (k1 * va[1] + k2 * vb[1]) * r, (k1 * va[2] + k2 * vb[2]) * r]);
  }
  return points;
}

/** How far from France the centre of the resting view may be (radians, 30°): France and Europe stay in front. */
export const ECART_FRANCE_MAX = 30 * RAD;

/** `de`, brought along the great circle towards `vers` until the two are at most `maximum` radians apart. */
export function rapprocher(de: Pose, vers: { lat: number; lon: number }, maximum: number): Pose {
  const omega = angle(de, vers);
  if (omega <= maximum) return de;
  const a = surSphere(de.lat, de.lon);
  const b = surSphere(vers.lat, vers.lon);
  const t = 1 - maximum / omega;
  const s = Math.sin(omega) || 1;
  const k1 = Math.sin((1 - t) * omega) / s;
  const k2 = Math.sin(t * omega) / s;
  const { lat, lon } = versLatLon(k1 * a[0] + k2 * b[0], k1 * a[1] + k2 * b[1], k1 * a[2] + k2 * b[2]);
  return { lat, lon };
}

/**
 * The resting view: the middle of the smallest cap that holds France and the countries that weigh (a twentieth of the
 * heaviest one, at least), never farther than 30° from France. A far country with a domain or two never pulls the view
 * away from Europe (the view once rested on Asia, France on the edge): its thread goes round the globe, and the visitor
 * turns to it.
 */
export function poseDeRepos(origine: { lat: number; lon: number }, fils: readonly Fil[]): Pose {
  if (fils.length === 0) return { lat: origine.lat, lon: origine.lon };
  const seuil = Math.max(...fils.map((f) => f.sites)) / 20;
  const pts = [origine, ...fils.filter((f) => f.sites >= seuil)].map((f) => surSphere(f.lat, f.lon));
  const norme = (v: V3): V3 => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  // The mean first, then pushed towards the farthest point until no point is much farther than the others.
  let c = norme(pts.reduce<V3>((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]));
  for (let i = 0; i < 60; i += 1) {
    let loin = c;
    let dmin = 2;
    for (const p of pts) {
      const d = c[0] * p[0] + c[1] * p[1] + c[2] * p[2];
      if (d < dmin) [dmin, loin] = [d, [p[0], p[1], p[2]]];
    }
    c = norme([c[0] + (loin[0] - c[0]) * 0.06, c[1] + (loin[1] - c[1]) * 0.06, c[2] + (loin[2] - c[2]) * 0.06]);
  }
  const milieu = versLatLon(c[0], c[1], c[2]);
  // Never seen from too high (34°: the threads rise above the globe, they do not lie flat against it), never so low that
  // France is more than 30° away; then the longitude, as far from France's as the 30° still allow at that latitude.
  const lat = Math.min(34, Math.max(origine.lat - ECART_FRANCE_MAX / RAD, milieu.lat));
  const cosinus = (Math.cos(ECART_FRANCE_MAX) - Math.sin(lat * RAD) * Math.sin(origine.lat * RAD)) / (Math.cos(lat * RAD) * Math.cos(origine.lat * RAD));
  const portee = Math.acos(Math.min(1, Math.max(-1, cosinus))) / RAD;
  const ecart = ((((milieu.lon - origine.lon) % 360) + 540) % 360) - 180;
  return { lat, lon: origine.lon + Math.max(-portee, Math.min(portee, ecart)) };
}

/**
 * Zoomed in, the view is brought back towards France (never a screen of empty ocean). The limit comes in little by
 * little, so that no step of the zoom makes the view jump: none at the whole globe, then ever closer, until at the
 * nearest zoom France is inside the round window. In between, far countries can still be brought into view.
 */
export function garderEnVue(pose: Pose, origine: { lat: number; lon: number }, distance: number, zoom: number): Pose {
  // The camera is `distance` away at `zoom`: so this is the zoom of the nearest view (DISTANCE_MIN).
  const zoomMax = (distance * zoom) / DISTANCE_MIN;
  const part = Math.min(1, Math.max(0, (zoom - 1.15) / (zoomMax - 1.15)));
  if (part === 0) return pose;
  const aLaFin = rayonFenetre(distance) * 0.85;
  return rapprocher(pose, origine, Math.PI + (aLaFin - Math.PI) * part);
}

/** The camera's distance that keeps the sphere and the highest thread in the frame (the radius of their envelope). */
export function distanceDeRepos(origine: { lat: number; lon: number }, fils: readonly Fil[]): number {
  const h = Math.max(0.03, ...fils.map((f) => hauteurArc(angle(origine, f)) + rayonFil(f.sites)));
  const enveloppe = 1 + h + 0.05;
  return enveloppe / Math.sin((FOV / 2) * RAD);
}

/**
 * Is a turn of the wheel left to the page? Never trapped: the whole globe is in view and the wheel goes down, or the
 * globe is at its nearest and the wheel goes up (the page is read upwards from the globe too), or the turn is not a
 * vertical one. What can still zoom is the globe's.
 */
export function molettePourLaPage(deltaY: number, zoom: number, zoomMax: number): boolean {
  if (deltaY === 0) return true;
  return deltaY > 0 ? zoom <= 1.001 : zoom >= zoomMax - 0.001;
}

/**
 * How far from the centre of the view a place can be (an angle on the sphere, radians) and still be inside the round
 * window of the scene, the camera `distance` radii from the centre of the globe (the plates' rule: within 0.97 of the half-width).
 */
export function rayonFenetre(distance: number): number {
  const horizon = Math.acos(Math.min(1, 1 / distance));
  const exces = (t: number) => Math.sin(t) / ((distance - Math.cos(t)) * tangente(1)) - 0.97;
  if (exces(horizon) <= 0) return horizon;
  let bas = 0;
  let haut = horizon;
  for (let i = 0; i < 40; i += 1) {
    const milieu = (bas + haut) / 2;
    if (exces(milieu) > 0) haut = milieu;
    else bas = milieu;
  }
  return bas;
}

/**
 * The zoom to go to when the view is centred between France and a country (a plate that is hidden asks for it): the
 * zoom of the moment, brought down only as far as both ends of the thread stay in the round window, with a margin for the plate.
 */
export function zoomPourFil(origine: { lat: number; lon: number }, pays: { lat: number; lon: number }, distanceRepos: number, zoom: number): number {
  const demi = angle(origine, pays) / 2 + 0.12;
  let z = Math.max(1, zoom);
  while (z > 1 && demi > rayonFenetre(distanceRepos / z)) z = Math.max(1, z - 0.05);
  return z;
}

/** Where a point of the scene (a sphere of radius 1, turned to `pose`) appears: unit square, y down; and how much it faces the camera. */
export function projeter(p: V3, pose: Pose, distance: number, aspect = 1): { x: number; y: number; z: number; face: number; profondeur: number } {
  const b = -pose.lon * RAD;
  const a = pose.lat * RAD;
  const x1 = p[0] * Math.cos(b) + p[2] * Math.sin(b);
  const z1 = -p[0] * Math.sin(b) + p[2] * Math.cos(b);
  const y2 = p[1] * Math.cos(a) - z1 * Math.sin(a);
  const z2 = p[1] * Math.sin(a) + z1 * Math.cos(a);
  const profondeur = distance - z2;
  const longueur = Math.hypot(x1, y2, z2) || 1;
  // How much the point faces the camera: the dot of its direction with the direction to the camera.
  const vx = -x1;
  const vy = -y2;
  const vz = distance - z2;
  const lv = Math.hypot(vx, vy, vz) || 1;
  const face = (x1 * vx + y2 * vy + z2 * vz) / (longueur * lv);
  const t = tangente(aspect);
  return { x: (x1 / (profondeur * t * aspect) + 1) / 2, y: (1 - y2 / (profondeur * t)) / 2, z: z2, face, profondeur };
}

/** A point is hidden by the sphere when the segment from the camera to it crosses the unit sphere. */
export function cachePar(p: V3, pose: Pose, distance: number): boolean {
  const b = -pose.lon * RAD;
  const a = pose.lat * RAD;
  const x1 = p[0] * Math.cos(b) + p[2] * Math.sin(b);
  const z1 = -p[0] * Math.sin(b) + p[2] * Math.cos(b);
  const y2 = p[1] * Math.cos(a) - z1 * Math.sin(a);
  const z2 = p[1] * Math.sin(a) + z1 * Math.cos(a);
  // The segment from the camera C = (0, 0, d) to the point Q; its point nearest to the origin, P = C + s (Q - C).
  const dz = z2 - distance;
  const l2 = x1 * x1 + y2 * y2 + dz * dz || 1;
  const s = Math.max(0, Math.min(1, (-distance * dz) / l2));
  const px = x1 * s;
  const py = y2 * s;
  const pz = distance + dz * s;
  return px * px + py * py + pz * pz < 0.9995;
}
