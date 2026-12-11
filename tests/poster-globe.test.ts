// The land of the globe's poster (lib/donnees/poster-globe.ts): one path, in whole units, each ring as steps from its first
// point. It comes twice in the page (its markup and the data the browser takes to hydrate it): its weight counts.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { indexPays, surSphere, type Fil, type Monde } from "../components/globe/geo";
import { distanceDeRepos, poseDeRepos, projeter } from "../components/globe/vue";
import { arcDuLimbe, sensDeLAnneau, terreDuPoster, tracerAnneaux } from "../lib/donnees/poster-globe";

const monde = JSON.parse(readFileSync("public/globe/monde.json", "utf8")) as Monde;
const FRANCE: Fil = { code: "FR", nom: "France", lat: 46.7, lon: 2.55, sites: 1345, horsUE: false };
const FILS: Fil[] = [
  { code: "US", nom: "US", lat: 39.5, lon: -98.5, sites: 408, horsUE: true },
  { code: "LU", nom: "LU", lat: 49.7, lon: 6.1, sites: 237, horsUE: false },
  { code: "GB", nom: "GB", lat: 54, lon: -2.5, sites: 9, horsUE: true },
];

/** The points of every ring of the path, in absolute units. */
function lire(chemin: string): { x: number; y: number }[][] {
  return chemin
    .split("Z")
    .filter((r) => r !== "")
    .map((anneau) => {
      const m = /^M(-?\d+) (-?\d+)l(.*)$/.exec(anneau);
      if (!m) throw new Error(`anneau illisible : ${anneau.slice(0, 40)}`);
      let x = Number(m[1]);
      let y = Number(m[2]);
      const points = [{ x, y }];
      const pas = (m[3] ?? "").match(/-?\d+/g) ?? [];
      expect(pas.length % 2, "des pas par paires").toBe(0);
      for (let i = 0; i < pas.length; i += 2) {
        const dx = Number(pas[i]);
        const dy = Number(pas[i + 1]);
        expect(dx !== 0 || dy !== 0, "aucun pas nul").toBe(true);
        x += dx;
        y += dy;
        points.push({ x, y });
      }
      return points;
    });
}

describe("the land of the poster", () => {
  const chemin = terreDuPoster(poseDeRepos(FRANCE), distanceDeRepos(FRANCE, FILS));
  const anneaux = lire(chemin);
  it("is the world seen from the resting view, in many rings, inside the 1000-unit square", () => {
    expect(anneaux.length).toBeGreaterThan(100);
    for (const a of anneaux) {
      expect(a.length).toBeGreaterThanOrEqual(3);
      for (const p of a) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(1000);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(1000);
      }
    }
  });
  it("weighs little: it is in the page twice (about 20 KB today; the same land in absolute coordinates was 56 KB)", () => {
    expect(chemin.length).toBeLessThan(30_000);
  });
  it("holds only whole numbers, and is the same each time", () => {
    expect(chemin).toMatch(/^[-0-9 MlZ]+$/);
    expect(terreDuPoster(poseDeRepos(FRANCE), distanceDeRepos(FRANCE, FILS))).toBe(chemin);
  });
  it("is seen from France (D.1): the centre of the square is land, and the Atlantic off Spain, a good way to its left, is sea", () => {
    expect(dansLaTerre(anneaux, 500, 500)).toBe(true);
    const d = distanceDeRepos(FRANCE, FILS);
    const atlantique = projeter(surSphere(40, -20, 1), poseDeRepos(FRANCE), d);
    expect(atlantique.x * 1000).toBeLessThan(450);
    expect(dansLaTerre(anneaux, atlantique.x * 1000, atlantique.y * 1000)).toBe(false);
  });
});

/** The even-odd rule on the rings of a path (read once): is a point of the 1000-unit square in the land? */
function dansLaTerre(anneaux: { x: number; y: number }[][], x: number, y: number): boolean {
  let dedans = false;
  for (const a of anneaux) {
    let c = false;
    for (let i = 0, j = a.length - 1; i < a.length; j = i, i += 1) {
      const pi = a[i] as { x: number; y: number };
      const pj = a[j] as { x: number; y: number };
      if (pi.y > y !== pj.y > y && x < ((pj.x - pi.x) * (y - pi.y)) / (pj.y - pi.y) + pi.x) c = !c;
    }
    if (c) dedans = !dedans;
  }
  return dedans;
}

/** A ring of angular radius `rayon` degrees round a place, followed from the north and on towards the east: clockwise seen from outside. */
function calotte(lat0: number, lon0: number, rayon: number): number[] {
  const R = Math.PI / 180;
  const anneau: number[] = [];
  for (let cap = 0; cap < 360; cap += 4) {
    const lat = Math.asin(Math.sin(lat0 * R) * Math.cos(rayon * R) + Math.cos(lat0 * R) * Math.sin(rayon * R) * Math.cos(cap * R));
    const lon =
      lon0 * R +
      Math.atan2(Math.sin(cap * R) * Math.sin(rayon * R) * Math.cos(lat0 * R), Math.cos(rayon * R) - Math.sin(lat0 * R) * Math.sin(lat));
    anneau.push(((lon / R + 540) % 360) - 180, lat / R);
  }
  return anneau;
}

describe("a land cut by the horizon is closed along it in the sense of its ring", () => {
  it("knows an exterior ring from a hole, on a small ring and on the real map", () => {
    const petite = calotte(10, 20, 5);
    expect(sensDeLAnneau(petite)).toBe(1);
    const retournee: number[] = [];
    for (let i = petite.length - 2; i >= 0; i -= 2) retournee.push(petite[i] as number, petite[i + 1] as number);
    expect(sensDeLAnneau(retournee)).toBe(-1);
    const rings = monde.pays.flatMap((p) => p.p);
    const sens = rings.map((r) => sensDeLAnneau(r));
    // The map's exterior rings all go the same way; only the rare holes (Lesotho, in South Africa) go the other.
    expect(sens.filter((s) => s === 1).length / sens.length).toBeGreaterThan(0.98);
    expect(sens.some((s) => s === -1)).toBe(true);
  });

  it("goes round the horizon the way the sense says, never by the shorter way", () => {
    const fin = { x: 900, y: 500 };
    const debut = { x: 500, y: 900 };
    const horaire = arcDuLimbe(fin, debut, 1, 400);
    expect(horaire.length).toBeGreaterThan(10);
    for (const p of horaire) {
      expect(p.x).toBeGreaterThan(500);
      expect(p.y).toBeGreaterThan(500);
    }
    // Anticlockwise (a hole): the three quarters of the circle that lie the other way, through the left of the poster.
    const anti = arcDuLimbe(fin, debut, -1, 400);
    expect(anti.some((p) => p.x < 500)).toBe(true);
    expect(anti.some((p) => p.y < 500)).toBe(true);
    // A sense that would go all the way round but a hair is not believed: the short way back, a few points at most.
    expect(arcDuLimbe({ x: 900, y: 500 }, { x: 900, y: 500 - 3 }, 1, 400).length).toBeLessThan(4);
  });

  it("keeps a land whose visible part is more than half the horizon: its inside is land, the sea beyond is not", () => {
    // A cap of 80 degrees round (0, 0) seen from (0, 40): its visible part reaches 183 degrees of the horizon, and the
    // shorter way round (177 degrees) would cut the land off through the sea.
    const anneau = calotte(0, 0, 80);
    const pose = { lat: 0, lon: 40 };
    const anneaux = lire(tracerAnneaux([anneau], pose, 4));
    const place = (lat: number, lon: number) => {
      const q = projeter(surSphere(lat, lon, 1), pose, 4, 1);
      expect(q.face).toBeGreaterThan(0.05);
      return dansLaTerre(anneaux, q.x * 1000, q.y * 1000);
    };
    expect(place(0, 0)).toBe(true);
    expect(place(0, -30)).toBe(true);
    expect(place(30, -20)).toBe(true);
    expect(place(0, 100)).toBe(false);
    expect(place(40, 90)).toBe(false);
    expect(place(-40, 90)).toBe(false);
  });
});

describe("the poster agrees with the map of the countries, seen from several views", () => {
  it("lands and seas of a grid of visible places are where the map says, but for the coasts", () => {
    const terre = indexPays(monde);
    for (const [lat0, lon0, distance] of [
      [34, -50, 4],
      [62, 95, 4],
      [85, 20, 4],
      [-80, 0, 4],
      [10, -160, 4],
      [48, 5, 1.8],
    ] as const) {
      const anneaux = lire(terreDuPoster({ lat: lat0, lon: lon0 }, distance));
      let vus = 0;
      let faux = 0;
      for (let lat = -87; lat <= 87; lat += 4)
        for (let lon = -179; lon <= 179; lon += 4) {
          const q = projeter(surSphere(lat, lon, 1), { lat: lat0, lon: lon0 }, distance, 1);
          if (q.face < 0.15) continue;
          vus += 1;
          if (dansLaTerre(anneaux, q.x * 1000, q.y * 1000) !== (terre(lat, lon) !== null)) faux += 1;
        }
      expect(faux / vus, `vue ${lat0}, ${lon0}, ${distance}`).toBeLessThan(0.02);
    }
  });
});
