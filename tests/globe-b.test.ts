// B.1 and B.3 of chantier 5: the resting view stays on Europe, a zoomed view never leaves France out, and the static
// first image has everything the live scene shows.
import { describe, expect, it } from "vitest";
import { surSphere, type Fil } from "../components/globe/geo";
import { angle, distanceDeRepos, ECART_FRANCE_MAX, garderEnVue, poseDeRepos, projeter, rayonFenetre } from "../components/globe/vue";
import { posterDuGlobe } from "../lib/donnees/poster-globe";
import { NAVIGATEUR } from "../lib/i18n/navigateur";

const FRANCE: Fil = { code: "FR", nom: "France", lat: 46.7, lon: 2.55, sites: 1410, horsUE: false };
const pays = (code: string, lat: number, lon: number, sites: number): Fil => ({ code, nom: code, lat, lon, sites, horsUE: true });
/** The countries of 07/12/2026, with the two far ones that once pulled the view to Asia. */
const FILS = [pays("US", 39.5, -98.5, 437), pays("NL", 52.1, 5.3, 388), pays("JP", 36.2, 138.3, 1), pays("VN", 14.1, 108.3, 1)];

describe("the resting view", () => {
  it("stays within 30 degrees of France, whatever the far countries", () => {
    for (const fils of [FILS, [pays("JP", 36.2, 138.3, 900)], [pays("NZ", -41, 174, 500), pays("AU", -25, 134, 500)]])
      expect(angle(poseDeRepos(FRANCE, fils), FRANCE)).toBeLessThanOrEqual(ECART_FRANCE_MAX + 1e-6);
  });
  it("shows the countries that weigh, the United States well in view, and is not pulled by a domain or two", () => {
    const pose = poseDeRepos(FRANCE, FILS);
    const d = distanceDeRepos(FRANCE, FILS);
    for (const f of [FRANCE, FILS[0] as Fil, FILS[1] as Fil])
      expect(projeter(surSphere(f.lat, f.lon, 1), pose, d).face).toBeGreaterThan(0.3);
    expect(pose).toEqual(poseDeRepos(FRANCE, FILS.slice(0, 2)));
  });
});

describe("a zoomed view", () => {
  const d = distanceDeRepos(FRANCE, FILS);
  it("keeps France inside the round window, however far the visitor drags", () => {
    for (const zoom of [1.5, 2, d / 1.7])
      for (const pose of [
        { lat: -60, lon: -150 },
        { lat: 0, lon: 150 },
        { lat: 40, lon: -40 },
      ])
        expect(angle(garderEnVue(pose, FRANCE, d / zoom, zoom), FRANCE)).toBeLessThanOrEqual(rayonFenetre(d / zoom));
  });
  it("leaves the whole globe free to turn", () => {
    expect(garderEnVue({ lat: -60, lon: -150 }, FRANCE, d, 1)).toEqual({ lat: -60, lon: -150 });
  });
});

describe("the static first image", () => {
  const poster = posterDuGlobe(poseDeRepos(FRANCE, FILS), distanceDeRepos(FRANCE, FILS));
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

describe("the figure of a country on the globe", () => {
  it("agrees with its number, in both languages", () => {
    expect(NAVIGATEUR.fr.globe.survol("Japon", "1", "hors UE")).toMatch(/ 1\sdomaine,/);
    expect(NAVIGATEUR.fr.globe.etiquette("Japon", "2").endsWith("domaines")).toBe(true);
    expect(NAVIGATEUR.en.globe.survol("Japan", "1", "outside the EU")).toMatch(/ 1 domain,/);
    expect(NAVIGATEUR.en.globe.etiquette("Japan", "437").endsWith("domains")).toBe(true);
  });
});
