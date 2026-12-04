// The land of the globe's poster (lib/donnees/poster-globe.ts): one path, in whole units, each ring as steps from its first
// point. It comes twice in the page (its markup and the data the browser takes to hydrate it): its weight counts.
import { describe, expect, it } from "vitest";
import type { Fil } from "../components/globe/geo";
import { distanceDeRepos, poseDeRepos } from "../components/globe/vue";
import { terreDuPoster } from "../lib/donnees/poster-globe";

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
  const chemin = terreDuPoster(poseDeRepos(FRANCE, FILS), distanceDeRepos(FRANCE, FILS));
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
    expect(terreDuPoster(poseDeRepos(FRANCE, FILS), distanceDeRepos(FRANCE, FILS))).toBe(chemin);
  });
});
