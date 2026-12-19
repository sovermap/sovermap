// The silhouette of metropolitan France, for the medallion of the territories' map: the outline of the 96 départements of the base
// map, joined. Two départements that touch draw their shared border twice, once each way: the edges that cancel are the inner
// borders, and the edges left are the coast and the frontiers. The outline is then simplified, since the medallion is about 50 px.
/** What is read of the base map: each département's code and path. */
export type Fond = { departements: readonly { code: string; d: string }[] };

export type Silhouette = { source: string; x: number; y: number; largeur: number; hauteur: number; d: string };

type Point = readonly [number, number];

const OUTRE_MER = new Set(["971", "972", "973", "974", "976"]);
/** The simplification, in units of the base map (2 000 wide): under a pixel at the size of the medallion. */
const TOLERANCE = 5;
/** The smallest island kept, in square units of the base map. */
const AIRE_MINIMALE = 100;
const MARGE = 0.04;

const cle = (p: Point): string => `${p[0]},${p[1]}`;
const aire = (anneau: readonly Point[]): number => {
  let s = 0;
  for (let i = 0; i < anneau.length; i++) {
    const a = anneau[i];
    const b = anneau[(i + 1) % anneau.length];
    if (a === undefined || b === undefined) continue;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
};

/** The rings of a département's path (« M x y x y … Z », one « M » per ring), as lists of points. */
function anneauxDe(d: string): Point[][] {
  return d
    .split("M")
    .slice(1)
    .map((morceau) => {
      const nombres = morceau.replace("Z", "").trim().split(/\s+/).map(Number);
      const points: Point[] = [];
      for (let i = 0; i + 1 < nombres.length; i += 2) points.push([nombres[i] as number, nombres[i + 1] as number]);
      return points;
    });
}

/** Douglas-Peucker on a closed ring: cut at its two farthest points, simplify each half. */
function simplifier(anneau: readonly Point[], tolerance: number): Point[] {
  if (anneau.length < 4) return [...anneau];
  const distance = (p: Point, a: Point, b: Point): number => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const longueur = Math.hypot(dx, dy);
    if (longueur === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
    return Math.abs(dx * (a[1] - p[1]) - (a[0] - p[0]) * dy) / longueur;
  };
  const ligne = (points: readonly Point[]): Point[] => {
    const premier = points[0];
    const dernier = points[points.length - 1];
    if (points.length < 3 || premier === undefined || dernier === undefined) return [...points];
    let pire = -1;
    let ou = 0;
    for (let i = 1; i < points.length - 1; i++) {
      const p = points[i];
      if (p === undefined) continue;
      const dist = distance(p, premier, dernier);
      if (dist > pire) {
        pire = dist;
        ou = i;
      }
    }
    if (pire <= tolerance) return [premier, dernier];
    return [...ligne(points.slice(0, ou + 1)).slice(0, -1), ...ligne(points.slice(ou))];
  };
  // The ring's two ends are the first point and the point farthest from it.
  const origine = anneau[0] as Point;
  let loin = 1;
  let max = -1;
  anneau.forEach((p, i) => {
    const dist = Math.hypot(p[0] - origine[0], p[1] - origine[1]);
    if (dist > max) {
      max = dist;
      loin = i;
    }
  });
  const moitieA = ligne(anneau.slice(0, loin + 1));
  const moitieB = ligne([...anneau.slice(loin), origine]);
  return [...moitieA.slice(0, -1), ...moitieB.slice(0, -1)];
}

/** The outline of metropolitan France, from the base map. */
export function silhouetteMetropole(fond: Fond): Silhouette {
  const aretes = new Map<string, [Point, Point]>();
  for (const dep of fond.departements) {
    if (OUTRE_MER.has(dep.code)) continue;
    for (const anneau of anneauxDe(dep.d)) {
      anneau.forEach((a, i) => {
        const b = anneau[(i + 1) % anneau.length] as Point;
        const inverse = `${cle(b)}>${cle(a)}`;
        if (aretes.has(inverse)) aretes.delete(inverse);
        else aretes.set(`${cle(a)}>${cle(b)}`, [a, b]);
      });
    }
  }
  const suivants = new Map<string, Point[]>();
  for (const [a, b] of aretes.values()) suivants.set(cle(a), [...(suivants.get(cle(a)) ?? []), b]);
  const anneaux: Point[][] = [];
  for (const depart of [...suivants.keys()]) {
    while ((suivants.get(depart)?.length ?? 0) > 0) {
      const points: Point[] = [];
      let k = depart;
      for (;;) {
        const sorties = suivants.get(k);
        const b = sorties?.pop();
        if (b === undefined) break;
        points.push(k.split(",").map(Number) as unknown as Point);
        k = cle(b);
        if (k === depart) break;
      }
      anneaux.push(points);
    }
  }
  const gardes = anneaux
    .filter((a) => Math.abs(aire(a)) >= AIRE_MINIMALE)
    .map((a) => simplifier(a, TOLERANCE))
    .filter((a) => a.length >= 3);
  const points = gardes.flat();
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const marge = Math.max(x1 - x0, y1 - y0) * MARGE;
  return {
    source: "Contour de la France métropolitaine : les départements du fond de carte, réunis puis simplifiés",
    x: Math.round(x0 - marge),
    y: Math.round(y0 - marge),
    largeur: Math.round(x1 - x0 + 2 * marge),
    hauteur: Math.round(y1 - y0 + 2 * marge),
    d: gardes.map((a) => `M${a.map((p) => `${p[0]} ${p[1]}`).join(" ")}Z`).join(""),
  };
}
