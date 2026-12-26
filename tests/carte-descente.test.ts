// The territories' map that descends: the arithmetic of the view (buttons, pinch, framing) and the
// boxes of the territories on the base map.
import { describe, expect, it } from "vitest";
import {
  adoucir,
  borner,
  boiteSurLePlan,
  cadrer,
  dansLePlan,
  entre,
  memeVue,
  planEntier,
  validerVue,
  zoomDe,
  zoomerAutour,
  ZOOM_MAX,
} from "@/components/territoires/vue-carte";
import {
  CADRES,
  estOutreMer,
  lignesDeCarte,
  PLAN_METROPOLE,
  territoiresDeCarte,
} from "@/lib/donnees/carte-territoires";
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
    // Never a view outside the plane: the frame is always full of map.
    const v = borner({ x: -9000, y: 9000, w: 500 }, PLAN);
    expect(v.x).toBe(0);
    expect(v.y).toBeCloseTo(1567 - (500 * 1567) / 2000);
    const w = borner({ x: 9000, y: -9000, w: 500 }, PLAN);
    expect(w.x).toBe(2000 - 500);
    expect(w.y).toBe(0);
  });

  it("keeps the same rules on a plane that does not start at the origin", () => {
    const plan = { x0: 300, y0: 10, l: 1000, h: 800 };
    expect(planEntier(plan)).toEqual({ x: 300, y: 10, w: 1000 });
    const v = borner({ x: 0, y: 0, w: 400 }, plan);
    expect(v).toEqual({ x: 300, y: 10, w: 400 });
    const f = borner({ x: 5000, y: 5000, w: 400 }, plan);
    expect(f.x).toBe(300 + 1000 - 400);
    expect(f.y).toBe(10 + 800 - 320);
    expect(validerVue([300, 10, 400], plan)).toEqual({ x: 300, y: 10, w: 400 });
    expect(validerVue([100, 10, 400], plan)).toBeNull();
    expect(validerVue([300, 10, 1000], plan)).toEqual({ x: 300, y: 10, w: 1000 });
  });

  it("knows whether a box is on the plane (an overseas inset is not) and whether a view is where a level puts it", () => {
    expect(boiteSurLePlan([800, 600, 100, 60], PLAN_METROPOLE)).toBe(true);
    expect(boiteSurLePlan([20, 20, 300, 289], PLAN_METROPOLE)).toBe(false);
    expect(memeVue({ x: 100, y: 100, w: 1000 }, { x: 102, y: 99, w: 1001 })).toBe(true);
    expect(memeVue({ x: 100, y: 100, w: 1000 }, { x: 140, y: 100, w: 1000 })).toBe(false);
    expect(memeVue({ x: 100, y: 100, w: 1000 }, { x: 100, y: 100, w: 500 })).toBe(false);
  });

  it("draws the metropole alone on its plane: every outline of the mainland is inside it, no overseas one is", () => {
    const [x0, y0, l, h] = [PLAN_METROPOLE.x0, PLAN_METROPOLE.y0, PLAN_METROPOLE.l, PLAN_METROPOLE.h];
    expect(CADRES.length).toBe(101);
    for (const {
      code,
      boite: [x, y, bl, bh],
    } of CADRES) {
      if (estOutreMer(code)) {
        expect(x + bl).toBeLessThan(x0);
      } else {
        expect(x).toBeGreaterThanOrEqual(x0);
        expect(y).toBeGreaterThanOrEqual(y0);
        expect(x + bl).toBeLessThanOrEqual(x0 + l);
        expect(y + bh).toBeLessThanOrEqual(y0 + h);
      }
    }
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
    const { regions, departements } = territoiresDeCarte(
      lignesDeCarte(index!, { regions: new Map(), departements: new Map() }),
    );
    expect(departements.map((d) => d.code).sort()).toEqual(["22", "35", "971"]);
    const guadeloupe = departements.find((d) => d.code === "971");
    expect(guadeloupe?.boite[2]).toBe(300);
    const [a, b] = [departements.find((d) => d.code === "22"), departements.find((d) => d.code === "35")];
    const bretagne = regions.find((r) => r.code === "53");
    expect(bretagne?.boite[0]).toBeCloseTo(Math.min(a?.boite[0] ?? 0, b?.boite[0] ?? 0));
    expect(bretagne?.adresse).toBe("/regions/53-bretagne");
    expect(a?.adresse).toBe("/departements/22-cotes-d-armor");
  });

  it("says the same figures on the map as in the list for a région of one département", () => {
    const part = (total: number, horsUE: number) => ({
      total,
      horsUE,
      france: total - horsUE,
      ueHorsFrance: 0,
      nonDetermine: 0,
      neRepondPas: 0,
    });
    // Guadeloupe: the région counts the collectivity's own site too (29 against 28 on the live data).
    const { departements } = territoiresDeCarte(
      lignesDeCarte(index!, {
        regions: new Map([
          ["01", part(37, 3)],
          ["53", part(90, 9)],
        ]),
        departements: new Map([
          ["971", part(36, 3)],
          ["22", part(40, 4)],
          ["35", part(45, 4)],
        ]),
      }),
    );
    expect(departements.find((d) => d.code === "971")).toMatchObject({ total: 37, horsUE: 3 });
    expect(departements.find((d) => d.code === "22")).toMatchObject({ total: 40, horsUE: 4 });
  });

  it("sends every figure of a territory and reads each back in its place", () => {
    const figures = { total: 90, horsUE: 9, france: 50, ueHorsFrance: 11, nonDetermine: 13, neRepondPas: 7 };
    const lignes = lignesDeCarte(index!, {
      regions: new Map([["53", figures]]),
      departements: new Map([["22", figures]]),
    });
    const { regions, departements } = territoiresDeCarte(lignes);
    expect(regions.find((r) => r.code === "53")).toMatchObject({
      ...figures,
      nom: "Bretagne",
      region: null,
      classe: 2,
    });
    expect(departements.find((d) => d.code === "22")).toMatchObject({ ...figures, region: "53", classe: 2 });
  });

  it("keeps a territory that the base map does not draw for the list alone", () => {
    const avec = lireIndexTerritoires({
      regions: {
        "53": { nom: "Bretagne", domaines: 3, conseil: [] },
        "99": { nom: "Ailleurs", domaines: 1, conseil: [] },
      },
      departements: {
        "35": { nom: "Ille-et-Vilaine", region: "53", domaines: 2, conseil: [] },
        "987": { nom: "Polynésie française", region: null, domaines: 4, conseil: [] },
        "977": { nom: "Saint-Barthélemy", region: null, domaines: 1, conseil: [] },
      },
    });
    const { regions, departements, horsCarte } = territoiresDeCarte(lignesDeCarte(avec!, null));
    expect(regions.map((r) => r.code)).toEqual(["53"]);
    expect(departements.map((d) => d.code)).toEqual(["35"]);
    expect(horsCarte).toEqual([
      { code: "987", nom: "Polynésie française", adresse: "/departements/987-polynesie-francaise", domaines: 4 },
      { code: "977", nom: "Saint-Barthélemy", adresse: "/departements/977-saint-barthelemy", domaines: 1 },
    ]);
  });
});
