// B.1 and B.3 of chantier 5: the resting view stays on Europe, a zoomed view never leaves France out, and the static
// first image has everything the live scene shows.
import { describe, expect, it } from "vitest";
import { surSphere, type Fil } from "../components/globe/geo";
import { angle, distanceDeRepos, garderEnVue, poseDeRepos, projeter, rayonFenetre } from "../components/globe/vue";
import { posterDuGlobe } from "../lib/donnees/poster-globe";

const FRANCE: Fil = { code: "FR", nom: "France", lat: 46.7, lon: 2.55, sites: 1410, horsUE: false };
const pays = (code: string, lat: number, lon: number, sites: number): Fil => ({ code, nom: code, lat, lon, sites, horsUE: true });
/** The countries of 07/12/2026, with the two far ones that once pulled the view to Asia. */
const FILS = [pays("US", 39.5, -98.5, 437), pays("NL", 52.1, 5.3, 388), pays("JP", 36.2, 138.3, 1), pays("VN", 14.1, 108.3, 1)];

describe("the resting view", () => {
  it("is France itself, whatever the far countries (D.1: France at the centre of the disc)", () => {
    expect(poseDeRepos(FRANCE)).toEqual({ lat: FRANCE.lat, lon: FRANCE.lon });
    // France's projected point is the centre of the disc, at the computer (wide) and on the phone (tall).
    for (const [aspect, fils] of [[1, FILS], [0.46, FILS], [1.78, [pays("JP", 36.2, 138.3, 900)]]] as const) {
      const d = distanceDeRepos(FRANCE, fils);
      const q = projeter(surSphere(FRANCE.lat, FRANCE.lon, 1), poseDeRepos(FRANCE), d, aspect);
      expect(q.x).toBeCloseTo(0.5, 9);
      expect(q.y).toBeCloseTo(0.5, 9);
    }
  });
  it("keeps the countries that weigh in view: the United States at the edge of the globe, the others near the middle", () => {
    const pose = poseDeRepos(FRANCE);
    const d = distanceDeRepos(FRANCE, FILS);
    expect(projeter(surSphere(FILS[0]?.lat ?? 0, FILS[0]?.lon ?? 0, 1), pose, d).face).toBeGreaterThan(0.05);
    expect(projeter(surSphere(FILS[1]?.lat ?? 0, FILS[1]?.lon ?? 0, 1), pose, d).face).toBeGreaterThan(0.8);
    expect(angle(pose, FRANCE)).toBe(0);
  });
});

describe("a zoomed view", () => {
  const d = distanceDeRepos(FRANCE, FILS);
  const LOIN = [
    { lat: -60, lon: -150 },
    { lat: 0, lon: 150 },
    { lat: 40, lon: -40 },
  ];
  it("keeps France inside the round window at the nearest zoom, however far the visitor drags", () => {
    const zoom = d / 1.7;
    for (const pose of LOIN)
      expect(angle(garderEnVue(pose, FRANCE, d / zoom, zoom), FRANCE)).toBeLessThanOrEqual(rayonFenetre(d / zoom));
  });
  it("never jumps as the zoom comes in: a small step of the zoom moves the view a little", () => {
    for (const depart of LOIN) {
      let avant = depart;
      for (let zoom = 1; zoom <= d / 1.7; zoom += 0.01) {
        const apres = garderEnVue(avant, FRANCE, d / zoom, zoom);
        expect((angle(avant, apres) * 180) / Math.PI).toBeLessThan(3);
        avant = apres;
      }
    }
  });
  it("still lets the visitor bring a far country into view at a middle zoom", () => {
    const japon = { lat: 36, lon: 138 };
    expect(garderEnVue(japon, FRANCE, d / 1.5, 1.5)).toEqual(japon);
  });
  it("leaves the whole globe free to turn", () => {
    expect(garderEnVue({ lat: -60, lon: -150 }, FRANCE, d, 1)).toEqual({ lat: -60, lon: -150 });
  });
});

describe("the static first image", () => {
  const poster = posterDuGlobe(poseDeRepos(FRANCE), distanceDeRepos(FRANCE, FILS));
  it("draws the land, the coasts, the borders and the graticule, each path whole", () => {
    for (const chemin of [poster.terre, poster.cotes, poster.frontieres, poster.points]) {
      expect(chemin.length).toBeGreaterThan(1000);
      // A command with no number stops an SVG path where it is: what follows is not drawn.
      expect(chemin).not.toMatch(/[Mlmh](?![-0-9])/);
    }
  });
  it("lights the sea, the land and the halo, and stays light enough to be in the page", () => {
    expect(poster.mer.arrets.length).toBeGreaterThanOrEqual(8);
    expect(poster.sol.arrets.length).toBeGreaterThanOrEqual(8);
    expect(poster.halo.arrets.some((a) => (a.opacite ?? 0) > 0)).toBe(true);
    expect(JSON.stringify(poster).length).toBeLessThan(90_000);
  });
});
