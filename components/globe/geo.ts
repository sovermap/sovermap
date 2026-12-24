// Geography of the scene, as numbers. Natural Earth data (public domain).

/** The countries (code, rings), the coasts and the borders: lines of [longitude, latitude, …], in degrees. */
export type Monde = { pays: { c: string; p: number[][] }[]; cotes: number[][]; frontieres: number[][] };
/**
 * The map as the browser takes it (public/globe/carte.json, written by scripts/contours.ts): its lines as paths, in tenths
 * of a degree, the north up: « M », the first point, « l », then each point as a step from the one before.
 */
export type CarteEcrite = {
  source: string;
  pays: [code: string, anneaux: string][];
  cotes: string;
  frontieres: string;
};

/** The map file checked at the boundary, before any use: null when it is not a map. */
export function lireCarte(v: unknown): CarteEcrite | null {
  if (typeof v !== "object" || v === null) return null;
  const { source, pays, cotes, frontieres } = v as Partial<Record<keyof CarteEcrite, unknown>>;
  const chemin = (texte: unknown): texte is string =>
    typeof texte === "string" && /^(?:M-?\d+[ -]\d+l[-\d ]+z?)*$/.test(texte);
  const unPays = (p: unknown): p is [string, string] =>
    Array.isArray(p) && p.length === 2 && typeof p[0] === "string" && chemin(p[1]);
  if (typeof source !== "string" || !chemin(cotes) || !chemin(frontieres)) return null;
  if (!Array.isArray(pays) || !pays.every(unPays)) return null;
  return { source, pays, cotes, frontieres };
}

/** The lines of a path of the map, in degrees: [longitude, latitude, …]. */
export function lignesDe(chemin: string): number[][] {
  return chemin
    .split("M")
    .slice(1)
    .map((ligne) => {
      const points: number[] = [];
      let [x, y] = [0, 0];
      for (const pas of ligne.matchAll(/(-?\d+)[ l]?(-?\d+)/g)) {
        x += Number(pas[1]);
        y += Number(pas[2]);
        points.push(x / 10, y / 10);
      }
      return points;
    });
}

/**
 * A thread from France to the country of the headquarters of the ultimate parents, thicker with more sites. `horsUE`
 * says whether that country is outside the European Union: only those threads take the accent.
 */
export type Fil = { code: string; nom: string; lat: number; lon: number; sites: number; horsUE: boolean };

const RAD = Math.PI / 180;

/** Position on a sphere: longitude 0 faces +z, east is +x, north is +y. */
export function surSphere(lat: number, lon: number, r = 1): [number, number, number] {
  const phi = lat * RAD;
  const lam = lon * RAD;
  return [r * Math.cos(phi) * Math.sin(lam), r * Math.sin(phi), r * Math.cos(phi) * Math.cos(lam)];
}

export function versLatLon(x: number, y: number, z: number): { lat: number; lon: number } {
  const r = Math.hypot(x, y, z) || 1;
  return { lat: Math.asin(y / r) / RAD, lon: Math.atan2(x, z) / RAD };
}

type Boite = { code: string; minX: number; maxX: number; minY: number; maxY: number; anneaux: number[][] };
/** Point-in-polygon search over the countries, with bounding boxes. */
export function indexPays(monde: Pick<Monde, "pays">): (lat: number, lon: number) => string | null {
  const boites: Boite[] = [];
  for (const p of monde.pays) {
    for (const anneau of p.p) {
      let minX = 180;
      let maxX = -180;
      let minY = 90;
      let maxY = -90;
      for (let i = 0; i < anneau.length; i += 2) {
        const x = anneau[i] ?? 0;
        const y = anneau[i + 1] ?? 0;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
      boites.push({ code: p.c, minX, maxX, minY, maxY, anneaux: [anneau] });
    }
  }
  return (lat, lon) => {
    for (const b of boites) {
      if (lon < b.minX || lon > b.maxX || lat < b.minY || lat > b.maxY) continue;
      for (const anneau of b.anneaux) {
        let dedans = false;
        for (let i = 0, j = anneau.length - 2; i < anneau.length; j = i, i += 2) {
          const xi = anneau[i] ?? 0;
          const yi = anneau[i + 1] ?? 0;
          const xj = anneau[j] ?? 0;
          const yj = anneau[j + 1] ?? 0;
          if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dedans = !dedans;
        }
        if (dedans) return b.code;
      }
    }
    return null;
  };
}

/** Graticule lines every `pas` degrees, as polylines of [lon, lat] pairs. */
export function graticule(pas = 15, finesse = 2): number[][] {
  const lignes: number[][] = [];
  for (let lat = -75; lat <= 75; lat += pas) {
    const l: number[] = [];
    for (let lon = -180; lon <= 180; lon += finesse) l.push(lon, lat);
    lignes.push(l);
  }
  for (let lon = -180; lon < 180; lon += pas) {
    const l: number[] = [];
    for (let lat = -85; lat <= 85; lat += finesse) l.push(lon, lat);
    lignes.push(l);
  }
  return lignes;
}
