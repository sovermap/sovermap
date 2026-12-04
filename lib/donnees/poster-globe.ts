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

function tracer(pose: Pose, distance: number): string {
  const morceaux: string[] = [];
  // The silhouette of the sphere: a ring cut by the horizon follows it, so that no straight line crosses the globe.
  const limbe = (COTE / 2) / (Math.sqrt(distance * distance - 1) * tangente(1));
  for (const pays of monde.pays) {
    for (const anneau of pays.p) {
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
      let course: { x: number; y: number }[] = [];
      const coupe = pts.some((p) => !p.devant);
      const finir = () => {
        if (course.length >= 3) {
          const xs = course.map((p) => p.x);
          const ys = course.map((p) => p.y);
          // A speck smaller than a pixel is not worth its bytes.
          if (Math.max(...xs) - Math.min(...xs) > 1.2 || Math.max(...ys) - Math.min(...ys) > 1.2) {
            const garde: { x: number; y: number }[] = [];
            for (const p of course) {
              const dernier = garde[garde.length - 1];
              if (!dernier || Math.hypot(p.x - dernier.x, p.y - dernier.y) >= PAS) garde.push(p);
            }
            if (coupe) {
              // From the last point back to the first one, along the horizon, by the shorter way.
              const premier = garde[0];
              const dernier = garde[garde.length - 1];
              if (premier && dernier) {
                const a0 = Math.atan2(dernier.y - COTE / 2, dernier.x - COTE / 2);
                let delta = Math.atan2(premier.y - COTE / 2, premier.x - COTE / 2) - a0;
                while (delta > Math.PI) delta -= 2 * Math.PI;
                while (delta < -Math.PI) delta += 2 * Math.PI;
                const n = Math.max(1, Math.ceil(Math.abs(delta) / 0.06));
                for (let k = 1; k < n; k += 1) garde.push({ x: COTE / 2 + limbe * Math.cos(a0 + (delta * k) / n), y: COTE / 2 + limbe * Math.sin(a0 + (delta * k) / n) });
              }
            }
            if (garde.length >= 3) morceaux.push(chemin(garde));
          }
        }
        course = [];
      };
      for (let k = 0; k < n; k += 1) {
        const p = pts[(depart + k) % n];
        if (!p) continue;
        if (p.devant) course.push(p);
        else finir();
      }
      finir();
    }
  }
  return morceaux.join("");
}
