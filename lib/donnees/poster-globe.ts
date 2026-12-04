// The land of the globe's static first image (the poster): the countries of the map of the globe (public/globe/monde.json,
// Natural Earth) seen from the resting view, as one SVG path in a 1000 × 1000 square, drawn by the server with the very
// geometry of the live scene (components/globe/vue.ts). The poster is what a visitor sees at once, while the 3D loads.
import "server-only";
import { surSphere } from "@/components/globe/geo";
import { projeter, tangente, type Pose } from "@/components/globe/vue";
import monde from "@/public/globe/monde.json";

const COTE = 1000;
/** Points closer than this (in the 1000-unit square) to the last kept one are dropped: the poster needs no finer line. */
const PAS = 1.5;
/** An arc of the horizon longer than a whole turn less this (radians, about 34 degrees) is not believed: see arcDuLimbe. */
const PRESQUE_UN_TOUR = 0.6;

/** The land seen from `pose` at the camera's `distance`: front-facing runs of each ring, thinned, one path (« M x y … Z »). */
const MEMOIRE = new Map<string, string>();
export function terreDuPoster(pose: Pose, distance: number): string {
  const cle = `${pose.lat.toFixed(3)}|${pose.lon.toFixed(3)}|${distance.toFixed(4)}`;
  const connue = MEMOIRE.get(cle);
  if (connue !== undefined) return connue;
  const trace = tracer(pose, distance);
  MEMOIRE.clear();
  MEMOIRE.set(cle, trace);
  return trace;
}

/**
 * One ring as a path: the first point whole, the next ones as steps from the previous one (whole units: half a unit is a
 * quarter of a pixel at the poster's largest). The path comes twice in the page (its markup and the data the browser
 * takes to hydrate it): the steps are short, and it weighs a third of the same ring written in absolute coordinates.
 */
function chemin(points: { x: number; y: number }[]): string {
  const entiers = points.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
  const premier = entiers[0];
  if (!premier) return "";
  let sortie = `M${premier.x} ${premier.y}l`;
  let { x, y } = premier;
  let debut = true;
  for (const p of entiers.slice(1)) {
    const dx = p.x - x;
    const dy = p.y - y;
    if (dx === 0 && dy === 0) continue;
    sortie += `${debut || dx < 0 ? "" : " "}${dx}${dy < 0 ? "" : " "}${dy}`;
    debut = false;
    x = p.x;
    y = p.y;
  }
  return `${sortie}Z`;
}

type P = { x: number; y: number };
const RAD = Math.PI / 180;

/**
 * Which way a ring runs on the sphere: 1 when it runs clockwise seen from outside, which is how the map's exterior rings
 * go (the land is on the right of whoever follows them), -1 for a hole (a country inside another). The sum is the one of
 * the area on the sphere (the longitude steps weighted by the latitudes), so that a ring round a pole, or across the
 * antimeridian, has its sense like any other.
 */
export function sensDeLAnneau(anneau: readonly number[]): 1 | -1 {
  const n = Math.floor(anneau.length / 2);
  let somme = 0;
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    let dl = ((anneau[2 * j] ?? 0) - (anneau[2 * i] ?? 0)) * RAD;
    while (dl > Math.PI) dl -= 2 * Math.PI;
    while (dl < -Math.PI) dl += 2 * Math.PI;
    somme += dl * (2 + Math.sin((anneau[2 * i + 1] ?? 0) * RAD) + Math.sin((anneau[2 * j + 1] ?? 0) * RAD));
  }
  return somme > 0 ? 1 : -1;
}

/** The angle of a point round the centre of the poster (the screen's y goes down, so the angle grows clockwise). */
const angleAutourDuCentre = (p: P) => Math.atan2(p.y - COTE / 2, p.x - COTE / 2);

/**
 * The points of the horizon that close a visible run of a ring, from its last point back to its first, going one way
 * only: the one that keeps the land on the same side as the run does. Whoever follows an exterior ring (sense 1) has the
 * land on the right, so on the horizon too: clockwise round the globe (the angle grows). A hole is followed the other way.
 * Not « the shorter way »: a land whose visible part is more than half the horizon would be cut through. A sense that would
 * go almost the whole way round is not believed, though: a sliver of land at the very edge starts and ends at the same
 * place, and noise may put its end a hair ahead of its start; the short way back is taken then.
 */
export function arcDuLimbe(fin: P, debut: P, sens: 1 | -1, limbe: number): P[] {
  const centre = COTE / 2;
  const a0 = angleAutourDuCentre(fin);
  let delta = sens === 1 ? angleAutourDuCentre(debut) - a0 : a0 - angleAutourDuCentre(debut);
  while (delta < 0) delta += 2 * Math.PI;
  while (delta >= 2 * Math.PI) delta -= 2 * Math.PI;
  if (delta > 2 * Math.PI - PRESQUE_UN_TOUR) delta -= 2 * Math.PI;
  delta *= sens;
  const n = Math.max(1, Math.ceil(Math.abs(delta) / 0.06));
  const points: P[] = [];
  for (let k = 1; k < n; k += 1) points.push({ x: centre + limbe * Math.cos(a0 + (delta * k) / n), y: centre + limbe * Math.sin(a0 + (delta * k) / n) });
  return points;
}

function tracer(pose: Pose, distance: number): string {
  return tracerAnneaux(
    monde.pays.flatMap((pays) => pays.p),
    pose,
    distance,
  );
}

/** A run of points without those closer than `PAS` to the last one kept, the last point always kept. */
function amincie(course: readonly P[]): P[] {
  const garde: P[] = [];
  for (const p of course) {
    const dernier = garde[garde.length - 1];
    if (!dernier || Math.hypot(p.x - dernier.x, p.y - dernier.y) >= PAS) garde.push(p);
  }
  const dernierPoint = course[course.length - 1];
  if (dernierPoint && garde[garde.length - 1] !== dernierPoint) garde.push(dernierPoint);
  return garde;
}

/** The rings ([longitude, latitude, …]) seen from `pose` at the camera's `distance`, as one path. */
export function tracerAnneaux(anneaux: readonly (readonly number[])[], pose: Pose, distance: number): string {
  const morceaux: string[] = [];
  // The silhouette of the sphere: a ring cut by the horizon follows it, so that no straight line crosses the globe.
  const limbe = COTE / 2 / (Math.sqrt(distance * distance - 1) * tangente(1));
  for (const anneau of anneaux) {
    const pts: { x: number; y: number; devant: boolean }[] = [];
    for (let i = 0; i + 1 < anneau.length; i += 2) {
      const q = projeter(surSphere(anneau[i + 1] ?? 0, anneau[i] ?? 0, 1), pose, distance, 1);
      pts.push({ x: q.x * COTE, y: q.y * COTE, devant: q.face > 0.03 });
    }
    // The runs of consecutive front-facing points (the ring is closed: the end joins the start).
    const n = pts.length;
    if (n < 3 || !pts.some((p) => p.devant)) continue;
    const debut = pts.findIndex((p, i) => p.devant && !(pts[(i + n - 1) % n]?.devant ?? false));
    const depart = debut < 0 ? 0 : debut;
    const courses: P[][] = [];
    let course: P[] = [];
    const finir = () => {
      if (course.length >= 2) courses.push(amincie(course));
      course = [];
    };
    for (let k = 0; k < n; k += 1) {
      const p = pts[(depart + k) % n];
      if (!p) continue;
      if (p.devant) course.push(p);
      else finir();
    }
    finir();
    const coupe = pts.some((p) => !p.devant);
    // Each run is closed on its own along the horizon, in the sense of the ring.
    const sens = coupe ? sensDeLAnneau(anneau) : 1;
    const contours = coupe
      ? courses.map((c) => [...c, ...arcDuLimbe(c[c.length - 1] as P, c[0] as P, sens, limbe)])
      : courses;
    for (const contour of contours) {
      const xs = contour.map((p) => p.x);
      const ys = contour.map((p) => p.y);
      // A speck smaller than a pixel is not worth its bytes.
      if (contour.length >= 3 && (Math.max(...xs) - Math.min(...xs) > 1.2 || Math.max(...ys) - Math.min(...ys) > 1.2)) morceaux.push(chemin(contour));
    }
  }
  return morceaux.join("");
}
