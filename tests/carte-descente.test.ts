// The territories' map that descends (chantier 4, 04/12/2026): the arithmetic of the view (wheel, pinch, framing) and the
// boxes of the territories on the base map.
import { describe, expect, it } from "vitest";
import {
  adoucir,
  borner,
  cadrer,
  dansLePlan,
  entre,
  validerVue,
  zoomDe,
  zoomerAutour,
  ZOOM_MAX,
} from "@/components/territoires/vue-carte";
import { boiteDeChemins, territoiresCarte } from "@/lib/donnees/carte-territoires";
import { lireIndexTerritoires } from "@/lib/donnees/territoires";

const PLAN = { l: 2000, h: 1567 };

describe("the view of the map", () => {
  it("frames a box with its margin, centred on it, within the plane", () => {
    const v = cadrer([800, 600, 100, 60], PLAN, 0.1);
    expect(v.w).toBeCloseTo(120);
    expect(v.x + v.w / 2).toBeCloseTo(850);
    expect(v.y + (v.w * PLAN.h) / PLAN.l / 2).toBeCloseTo(630);
    expect(cadrer([0, 0, 2000, 1567], PLAN).w).toBe(2000);
  });

  it("never goes past the whole plane nor closer than a sixtieth of it", () => {
    expect(borner({ x: 0, y: 0, w: 5000 }, PLAN).w).toBe(2000);
    expect(borner({ x: 0, y: 0, w: 1 }, PLAN).w).toBeCloseTo(2000 / ZOOM_MAX);
    const v = borner({ x: -9000, y: 9000, w: 500 }, PLAN);
    expect(v.x).toBeGreaterThanOrEqual(-2000 * 0.04);
    expect(v.y).toBeLessThanOrEqual(1567 * 1.04);
  });

  it("zooms around a point so that the point stays where it is on screen", () => {
    const v = { x: 300, y: 200, w: 1000 };
    const [px, py] = dansLePlan(v, PLAN, 0.25, 0.75);
    const z = zoomerAutour(v, 2, px, py, PLAN);
    expect(z.w).toBeCloseTo(500);
    const [qx, qy] = dansLePlan(z, PLAN, 0.25, 0.75);
    expect(qx).toBeCloseTo(px);
    expect(qy).toBeCloseTo(py);
    expect(zoomDe(z, PLAN)).toBeCloseTo(4);
  });

  it("goes from a view to another by an even zoom, and ends exactly on the second", () => {
    const [a, b] = [
      { x: 0, y: 0, w: 2000 },
      { x: 900, y: 700, w: 200 },
    ];
    expect(entre(a, b, 0, PLAN).w).toBeCloseTo(2000);
    expect(entre(a, b, 1, PLAN).w).toBeCloseTo(200);
    expect(entre(a, b, 1, PLAN).x).toBeCloseTo(900);
    expect(entre(a, b, 0.5, PLAN).w).toBeCloseTo(Math.sqrt(2000 * 200));
    expect(adoucir(0)).toBe(0);
    expect(adoucir(1)).toBe(1);
  });

  it("reads a kept view only when it is in the plane's bounds", () => {
    expect(validerVue([10, 20, 500], PLAN)).toEqual({ x: 10, y: 20, w: 500 });
    expect(validerVue([10, 20, 9000], PLAN)).toBeNull();
    expect(validerVue([10, 20, 1], PLAN)).toBeNull();
    expect(validerVue([1e9, 0, 500], PLAN)).toBeNull();
    expect(validerVue("x", PLAN)).toBeNull();
    expect(validerVue([1, 2], PLAN)).toBeNull();
  });
});

describe("the territories on the base map", () => {
  const index = lireIndexTerritoires({
    regions: {
      "53": { nom: "Bretagne", domaines: 3, conseil: [] },
      "01": { nom: "Guadeloupe", domaines: 1, conseil: [] },
    },
    departements: {
      "35": { nom: "Ille-et-Vilaine", region: "53", domaines: 2, conseil: [] },
      "22": { nom: "Côtes-d’Armor", region: "53", domaines: 1, conseil: [] },
      "971": { nom: "Guadeloupe", region: "01", domaines: 1, conseil: [] },
    },
  });

  it("gives each département its box (an overseas one its inset) and each région the union of theirs", () => {
    const { regions, departements } = territoiresCarte(index!, { regions: new Map(), departements: new Map() });
    expect(departements.map((d) => d.code).sort()).toEqual(["22", "35", "971"]);
    const guadeloupe = departements.find((d) => d.code === "971");
    expect(guadeloupe?.boite[2]).toBe(300);
    const [a, b] = [departements.find((d) => d.code === "22"), departements.find((d) => d.code === "35")];
    const bretagne = regions.find((r) => r.code === "53");
    expect(bretagne?.boite[0]).toBeCloseTo(Math.min(a?.boite[0] ?? 0, b?.boite[0] ?? 0));
    expect(bretagne?.adresse).toBe("/regions/53-bretagne");
    expect(a?.adresse).toBe("/departements/22-cotes-d-armor");
  });

  it("says the same figures on the map as in the list for a région of one département (C.2 of chantier 5)", () => {
    const part = (total: number, horsUE: number) => ({
      total,
      horsUE,
      france: total - horsUE,
      ueHorsFrance: 0,
      nonDetermine: 0,
      neRepondPas: 0,
    });
    // Guadeloupe: the région counts the collectivity's own site too (29 against 28 on the live data).
    const { departements } = territoiresCarte(index!, {
      regions: new Map([
        ["01", part(37, 3)],
        ["53", part(90, 9)],
      ]),
      departements: new Map([
        ["971", part(36, 3)],
        ["22", part(40, 4)],
        ["35", part(45, 4)],
      ]),
    });
    expect(departements.find((d) => d.code === "971")).toMatchObject({ total: 37, horsUE: 3 });
    expect(departements.find((d) => d.code === "22")).toMatchObject({ total: 40, horsUE: 4 });
  });

  it("reads the box of an outline from its points", () => {
    expect(boiteDeChemins(["M10 20 30 5Z", "M-4 8 12 40Z"])).toEqual([-4, 5, 34, 35]);
    expect(boiteDeChemins([])).toBeNull();
  });
});
