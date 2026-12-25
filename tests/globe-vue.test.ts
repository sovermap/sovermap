// The camera of the globe: the same numbers for the still image, the live scene and what is under the pointer.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cadreDeRepos } from "../components/globe/cadre";
import { axe, bout, cache, epaisseur, fibres, nombreDeFibres, SOL } from "../components/globe/fils";
import type { Fil } from "../components/globe/geo";
import { STYLE } from "../components/globe/style";
import {
  cadreAuZoom,
  DISTANCE,
  matrice,
  molettePourLaPage,
  projeter,
  REPOS,
  surSphere,
  traverse,
  viser,
  ZOOM_MAX,
  type Vue,
} from "../components/globe/vue";

const pays = (code: string, lat: number, lon: number, sites: number, horsUE = false): Fil => ({
  code,
  nom: code,
  lat,
  lon,
  sites,
  horsUE,
});
const FRANCE = pays("FR", 46.7, 2.55, 1426);
const FILS = [
  pays("US", 39.5, -98.5, 460, true),
  pays("NL", 52.2, 5.6, 551),
  pays("LU", 49.7, 6.1, 277),
  pays("CH", 46.8, 8.2, 36, true),
  pays("JP", 36.5, 138, 2, true),
];
const auRepos: Vue = { ...REPOS, d: DISTANCE, cx: 900, cy: 700, r: 600 };

describe("the camera", () => {
  const vues = [{ ...REPOS }, { lat: -54, lon: 184.9 }, { lat: 70, lon: -170 }];
  // Points spread over the whole globe, always the same ones.
  const lieux = Array.from({ length: 400 }, (_, i) => ({
    lat: (Math.asin(1 - (2 * (i + 0.5)) / 400) * 180) / Math.PI,
    lon: ((i * 137.508) % 360) - 180,
  }));

  it("what is under the pointer is the way back of the projection, on the whole face of the globe, at every view and zoom", () => {
    let vus = 0;
    for (const lieuDeVue of vues)
      for (const zoom of [1, 1.4, ZOOM_MAX]) {
        const v = { ...lieuDeVue, d: DISTANCE / zoom, ...cadreAuZoom({ cx: 900, cy: 700, r: 600 }, zoom, true) };
        for (const lieu of lieux) {
          const p = surSphere(lieu.lat, lieu.lon);
          const q = projeter(p, v);
          // The very edge aside: there, a hair on the screen is a long way on the ground.
          if (!q.devant || Math.hypot(q.x - v.cx, q.y - v.cy) > 0.995 * v.r) continue;
          const lu = viser(q.x, q.y, v);
          expect(lu, JSON.stringify({ v, lieu })).not.toBeNull();
          const r = surSphere(lu?.lat ?? 0, lu?.lon ?? 0);
          expect(Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2])).toBeLessThan(1e-6);
          vus += 1;
        }
      }
    expect(vus).toBeGreaterThan(900);
  });

  it("there is nothing under the pointer beside the globe", () => {
    expect(viser(900 + 601, 700, auRepos)).toBeNull();
    expect(viser(900, 700 - 601, auRepos)).toBeNull();
    expect(viser(900 + 599, 700, auRepos)).not.toBeNull();
  });

  it("the outline of the sphere has the radius that it is given, at every zoom", () => {
    for (const zoom of [1, 1.5, ZOOM_MAX]) {
      const v = { ...REPOS, d: DISTANCE / zoom, ...cadreAuZoom({ cx: 900, cy: 700, r: 600 }, zoom, false) };
      const rayons = lieux
        .map((l) => projeter(surSphere(l.lat, l.lon), v))
        .filter((q) => q.devant)
        .map((q) => Math.hypot(q.x - v.cx, q.y - v.cy));
      expect(Math.max(...rayons)).toBeLessThanOrEqual(v.r + 1e-6);
      expect(viser(v.cx + v.r - 0.01, v.cy, v)).not.toBeNull();
    }
  });

  it("the sphere hides what is behind it, and only that", () => {
    const v = { ...auRepos, lat: 0, lon: 0 };
    expect(projeter([0, 0, 1.01], v).devant).toBe(true);
    expect(projeter([0, 0, -1.01], v).devant).toBe(false);
    // Just above the edge, sideways: seen.
    expect(projeter([1.05, 0, 0], v).devant).toBe(true);
  });

  it("the graphics card turns the globe as the projection does: the matrix has a place in front, the north up", () => {
    for (const v of vues) {
      const m = matrice(v);
      const [x, y, z] = surSphere(v.lat, v.lon);
      const ligne = (i: number) => m[i]! * x + m[i + 3]! * y + m[i + 6]! * z;
      expect([ligne(0), ligne(1), ligne(2)].map((n) => +n.toFixed(9) + 0)).toEqual([0, 0, 1]);
      expect(m[4]).toBeCloseTo(Math.cos((v.lat * Math.PI) / 180), 9);
    }
  });

  it("zoomed, the planet never comes over the text of a computer, nor over the names of a phone", () => {
    for (const [l, h] of [
      [1024, 768],
      [1280, 720],
      [1707, 800],
      [2560, 1440],
    ] as const)
      for (let zoom = 1; zoom <= ZOOM_MAX; zoom += 0.1) {
        const c = cadreAuZoom(cadreDeRepos(l, h), zoom, true);
        // The column of the text: 30 rem in the page's 72 rem; the edge of the planet beside it, down to its last line (45 rem).
        const colonne = Math.max(16, l / 2 - 35 * 16) + 30 * 16;
        const y = Math.min(c.cy, Math.max(h - 63, 640), 45 * 16);
        const bord = c.cx - Math.sqrt(c.r ** 2 - (y - c.cy) ** 2);
        expect(bord, `${l} x ${h}, ${zoom}`).toBeGreaterThan(colonne);
      }
    for (const [l, h] of [
      [360, 640],
      [432, 960],
      [768, 1024],
    ] as const) {
      const repos = cadreDeRepos(l, h);
      const c = cadreAuZoom(repos, ZOOM_MAX, false);
      expect(c.cy - c.r).toBeCloseTo(repos.cy - repos.r, 6);
    }
  });
});

describe("the threads", () => {
  it("the width says the number of domains: a fibre for so many, a single line under it", () => {
    expect(FILS.map((f) => nombreDeFibres(f.sites))).toEqual([9, 11, 6, 1, 1]);
    // Alone, from 1 to 2 pixels; in a bundle, the same line for all.
    expect(epaisseur(1)).toBe(1);
    expect(epaisseur(36)).toBeCloseTo(1.8, 6);
    expect(epaisseur(460)).toBe(epaisseur(551));
    for (let n = 1; n < 74; n += 1) expect(epaisseur(n + 1), String(n)).toBeGreaterThanOrEqual(epaisseur(n));
  });

  it("two bundles are as wide on the screen as their numbers, whatever the length of their way", () => {
    const m = matrice(auRepos);
    const largeur = (f: Fil) => {
      const l = fibres(FRANCE, f, 40);
      const px = (i: number, j: number) => projeter(l.at(i)![j]!, { ...auRepos, r: STYLE.fils.rayon }, m);
      const [a, b, p, q] = [px(0, 20), px(-1, 20), px(Math.floor(l.length / 2), 19), px(Math.floor(l.length / 2), 21)];
      // Across the way of the thread.
      return Math.abs((b.x - a.x) * (q.y - p.y) - (b.y - a.y) * (q.x - p.x)) / Math.hypot(q.x - p.x, q.y - p.y);
    };
    for (const code of ["US", "NL", "LU"]) {
      const f = FILS.find((x) => x.code === code)!;
      expect(largeur(f) / (f.sites / STYLE.fils.domainesParPx - STYLE.fils.largeur), code).toBeCloseTo(1, 1);
    }
  });

  it("every fibre starts at France's point, ends at the country's, and rises little above the ground", () => {
    for (const f of FILS)
      for (const l of fibres(FRANCE, f)) {
        for (const [bout, lieu] of [
          [l[0]!, FRANCE],
          [l.at(-1)!, f],
        ] as const) {
          const p = surSphere(lieu.lat, lieu.lon, SOL);
          expect(Math.hypot(bout[0] - p[0], bout[1] - p[1], bout[2] - p[2])).toBeLessThan(1e-9);
        }
        for (const p of l) expect(Math.hypot(...p)).toBeLessThanOrEqual(SOL + STYLE.fils.hauteur + 1e-9);
      }
  });

  it("a thread whose country the planet hides fades before the edge, and its end is on the globe", () => {
    const m = matrice(REPOS);
    expect(cache(FILS[1]!, DISTANCE, m)).toBe(0);
    expect(cache(FILS[0]!, DISTANCE, m)).toBe(1);
    for (const f of FILS) {
      const p = bout(f, axe(FRANCE, f), auRepos, m);
      expect(p.devant, f.code).toBe(true);
      expect(Math.hypot(p.x - auRepos.cx, p.y - auRepos.cy), f.code).toBeLessThan(auRepos.r);
    }
  });
});

describe("the place of the globe at rest", () => {
  /** The lengths of the rule « .scene », then those of a computer: the page follows them, the server has a copy. */
  const css = readFileSync("app/globals.css", "utf8").replaceAll("\r", "");
  const regles = [...css.matchAll(/^( *)\.scene \{\n([\s\S]*?)\n\1\}/gm)].map((r) => r[2]!);
  const variable = (nom: string, ordinateur: boolean) => {
    const valeurs = regles.flatMap((r) =>
      [...r.matchAll(new RegExp(`--${nom}:([^;]+);`, "g"))].map((v) => v[1]!.trim()),
    );
    return (ordinateur ? valeurs.at(-1) : valeurs[0]) ?? "";
  };
  const calculer = (nom: string, l: number, h: number): number => {
    const ordinateur = l >= 992;
    const texte = variable(nom, ordinateur)
      .replace(/var\(--(\w+)\)/g, (_, n: string) => `(${calculer(n, l, h)})`)
      .replace(/([\d.]+)rem/g, (_, n: string) => String(Number(n) * 16))
      .replace(/([\d.]+)vw/g, (_, n: string) => String((Number(n) * l) / 100))
      .replace(/([\d.]+)svh/g, (_, n: string) => String((Number(n) * h) / 100))
      .replace(/calc/g, "")
      .replace(/(max|min)\(/g, "Math.$1(");
    expect(texte, nom).toMatch(/^(?:Math\.(?:max|min)|[-+*/., ()\d\n])+$/);
    return Number(new Function(`return ${texte}`)());
  };
  it("is the same in the stylesheet and for the server, at every size", () => {
    for (const [l, h] of [
      [360, 640],
      [432, 960],
      [700, 900],
      [991, 700],
      [992, 600],
      [1024, 1366],
      [1280, 720],
      [1707, 800],
      [2560, 1440],
    ] as const) {
      const c = cadreDeRepos(l, h);
      for (const nom of ["cx", "cy", "r"] as const)
        expect(calculer(nom, l, h), `--${nom}, ${l} x ${h}`).toBeCloseTo(c[nom], 6);
    }
  });
});

describe("a line and a box", () => {
  const boite = { x: 10, y: 10, w: 20, h: 10 };
  it("says whether the line goes into it, its margin counted", () => {
    expect(traverse({ x: 0, y: 0 }, { x: 40, y: 30 }, boite, 0)).toBe(true);
    expect(traverse({ x: 0, y: 5 }, { x: 40, y: 5 }, boite, 0)).toBe(false);
    expect(traverse({ x: 0, y: 5 }, { x: 40, y: 5 }, boite, 6)).toBe(true);
    // Upright, and too short to reach it.
    expect(traverse({ x: 20, y: 0 }, { x: 20, y: 30 }, boite, 0)).toBe(true);
    expect(traverse({ x: 20, y: 0 }, { x: 20, y: 8 }, boite, 0)).toBe(false);
  });
});

describe("the wheel is left to the page when the globe cannot zoom the way it turns (never a trap for the scroll)", () => {
  it("lets the page scroll down from the whole globe, and up from the nearest zoom", () => {
    expect(molettePourLaPage(120, 1)).toBe(true);
    expect(molettePourLaPage(120, 1.0005)).toBe(true);
    expect(molettePourLaPage(-120, ZOOM_MAX)).toBe(true);
    expect(molettePourLaPage(-120, ZOOM_MAX - 0.0005)).toBe(true);
  });
  it("keeps the wheel for the globe where it can still zoom", () => {
    expect(molettePourLaPage(-120, 1)).toBe(false);
    expect(molettePourLaPage(120, ZOOM_MAX)).toBe(false);
    for (const zoom of [1.2, 1.6, ZOOM_MAX - 0.2]) {
      expect(molettePourLaPage(120, zoom), `down at ${zoom}`).toBe(false);
      expect(molettePourLaPage(-120, zoom), `up at ${zoom}`).toBe(false);
    }
  });
  it("never holds back a turn that is not a vertical one", () => {
    expect(molettePourLaPage(0, 1)).toBe(true);
    expect(molettePourLaPage(0, 1.5)).toBe(true);
  });
});
