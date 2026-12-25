// The still image of the globe: an SVG that the server writes from the map and the day's threads. It is in the page: its
// weight counts; and it is what stays without a script: what it says must be right.
import { readFileSync } from "node:fs";
import { brotliCompressSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { affiche, sensDe } from "../components/globe/affiche";
import { nombreDeFibres, SOL } from "../components/globe/fils";
import { indexPays, lignesDe, type Fil, type Monde } from "../components/globe/geo";
import { dansLUnion, recoudre, terresDe } from "../components/globe/terres";
import { STYLE } from "../components/globe/style";
import { angle, DISTANCE, projeter, REPOS, surSphere, type Point } from "../components/globe/vue";

const lire = (chemin: string): unknown => JSON.parse(readFileSync(chemin, "utf8"));
const monde = lire("lib/carte/monde.json") as Monde;
const terres = terresDe({
  pays: monde.pays.map((p) => [p.c, p.p] as const),
  cotes: monde.cotes,
  frontieres: monde.frontieres,
});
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
const U = 900;
const image = affiche(terres, FRANCE, FILS);

/** The points of every line of a path, in the units of the drawing. */
function tracer(chemin: string): Point[][] {
  return chemin
    .split("M")
    .slice(1)
    .map((ligne) => {
      const [debut, suite = ""] = ligne.replace("Z", "").split("l");
      const nombres = (t: string) => [...t.matchAll(/-?(?:\d+\.?\d*|\.\d+)/g)].map((n) => Number(n[0]));
      let [x, y] = nombres(debut!) as [number, number];
      const points = [{ x, y }];
      const pas = nombres(suite);
      expect(pas.length % 2, "steps by pairs").toBe(0);
      for (let i = 0; i < pas.length; i += 2) {
        [x, y] = [x + pas[i]!, y + pas[i + 1]!];
        points.push({ x, y });
      }
      return points;
    });
}
/** The even-odd rule on the rings of a path. */
function dedans(anneaux: readonly Point[][], { x, y }: Point): boolean {
  let oui = false;
  for (const a of anneaux)
    a.forEach((p, i) => {
      const q = a.at(i - 1)!;
      if (p.y > y !== q.y > y && x < ((q.x - p.x) * (y - p.y)) / (q.y - p.y) + p.x) oui = !oui;
    });
  return oui;
}
const attribut = (avant: RegExp) => tracer(avant.exec(image)?.[1] ?? "");
const rivages = attribut(/id="globe-t" d="([^"]+)"/);
const union = attribut(/<path d="([^"]+)" fill="url\(#globe-u\)"/);

describe("the still image of the globe", () => {
  it("is light enough to be in the page, and the same each time", () => {
    expect(image.length).toBeLessThan(60_000);
    expect(brotliCompressSync(image).length).toBeLessThan(14_000);
    expect(affiche(terres, FRANCE, FILS)).toBe(image);
  });

  it("is a drawing that a reader of the screen leaves out, without a script nor an address", () => {
    expect(image).toMatch(/^<svg [^>]*aria-hidden="true">/);
    expect(image).not.toMatch(/<script|<image|<foreignObject|\son\w+=|https?:(?!\/\/www\.w3\.org\/2000\/svg)/);
    expect(image).not.toMatch(/NaN|undefined|Infinity/);
    // A command without a number would stop its path where it is: what follows would not be drawn.
    for (const [, d] of image.matchAll(/ d="([^"]*)"/g)) expect(d).not.toMatch(/[Mlh](?![-.0-9])|^$/);
  });

  it("has every gradient it asks for, once", () => {
    const poses = [...image.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(poses).size).toBe(poses.length);
    for (const [, id] of image.matchAll(/(?:url\(#|href="#)([\w-]+)/g)) expect(poses).toContain(id);
  });

  it("its lands and its seas are where the map says, but for the coasts and the small islands", () => {
    const terre = indexPays(monde);
    let [vus, faux, fauxUnion] = [0, 0, 0];
    const v = { ...REPOS, d: DISTANCE, cx: U, cy: U, r: U };
    for (let lat = -87; lat <= 87; lat += 3)
      for (let lon = -179; lon <= 179; lon += 3) {
        const p = projeter(surSphere(lat, lon), v);
        if (!p.devant || Math.hypot(p.x - U, p.y - U) > 0.97 * U) continue;
        vus += 1;
        const code = terre(lat, lon);
        if (dedans(rivages, p) !== (code !== null)) faux += 1;
        if (dedans(union, p) !== (code !== null && dansLUnion(code))) fauxUnion += 1;
      }
    expect(vus).toBeGreaterThan(1500);
    expect(faux / vus).toBeLessThan(0.02);
    expect(fauxUnion / vus).toBeLessThan(0.005);
  });

  it("France is in it where the projection puts her in the live scene too, at the foot of her threads, on the land of the European Union", () => {
    // The live scene draws her point a hair above the ground (SOL): the still image must do the same, or the point jumps.
    const p = projeter(surSphere(FRANCE.lat, FRANCE.lon, SOL), { ...REPOS, d: DISTANCE, cx: U, cy: U, r: U });
    expect(image).toContain(`M${+p.x.toFixed(1)} ${+p.y.toFixed(1)}h0`);
    expect(dedans(union, p)).toBe(true);
    expect(dedans(rivages, p)).toBe(true);
  });

  it("the shallows are under the land: the shores drawn twice carry no paint of their own", () => {
    // What the path itself says would win over what each use asks for: the shallows would come back over the land.
    const rives = /<path id="globe-t"[^>]*>/.exec(image)![0].replace(/ d="[^"]+"/, "");
    expect(rives).not.toMatch(/fill|stroke=|stroke-width/);
    const [fonds, sol] = [...image.matchAll(/<use href="#globe-t"([^>]*)\/>/g)].map((m) => m[1]!);
    expect(fonds).toContain('stroke="url(#globe-l)"');
    expect(sol).toContain('fill="url(#globe-s)"');
    expect(sol).not.toContain("stroke");
  });

  it("a bundle for each country, as many lines as its number asks for, blue outside the European Union only", () => {
    const groupes = [...image.matchAll(/<g stroke="([^"]+)" stroke-width="[\d.]+">(.*?)<\/g>/g)].map((m) => ({
      couleur: m[1]!,
      traces: (m[2]!.match(/<path/g) ?? []).length,
    }));
    const attendus = [...FILS].sort((a, b) => b.sites - a.sites);
    expect(groupes).toHaveLength(attendus.length);
    for (const [i, f] of attendus.entries()) {
      const { couleur, traces } = groupes[i]!;
      expect(traces, f.code).toBe(nombreDeFibres(f.sites));
      // A country behind the planet has the same colour, that fades before the edge.
      const id = /^url\(#(.+)\)$/.exec(couleur)?.[1];
      const dite = id === undefined ? couleur : new RegExp(`id="${id}".*?stop-color="([^"]+)"`).exec(image)?.[1];
      expect(dite, f.code).toBe(f.horsUE ? STYLE.fils.hors : STYLE.fils.ue);
    }
  });

  it("stands without any thread", () => {
    expect(affiche(terres, FRANCE, [])).toMatch(/^<svg .*<\/svg>$/);
  });
});

/** A ring of so many degrees round a place, followed from the north and on towards the east: clockwise seen from outside. */
function calotte(lat0: number, lon0: number, rayon: number): number[] {
  const R = Math.PI / 180;
  const [a, r] = [lat0 * R, rayon * R];
  return Array.from({ length: 91 }, (_, i) => {
    const cap = i * 4 * R;
    const lat = Math.asin(Math.sin(a) * Math.cos(r) + Math.cos(a) * Math.sin(r) * Math.cos(cap));
    const lon = Math.atan2(Math.sin(cap) * Math.sin(r) * Math.cos(a), Math.cos(r) - Math.sin(a) * Math.sin(lat));
    return [((((lon / R + lon0 + 540) % 360) + 360) % 360) - 180, lat / R];
  }).flat();
}

describe("a land cut by the horizon", () => {
  it("knows a land from a hole, on a small ring", () => {
    const petite = calotte(10, 20, 5);
    expect(sensDe(petite)).toBe(1);
    const envers = petite.flatMap((_, i) => (i % 2 === 0 ? [petite.at(-2 - i)!, petite.at(-1 - i)!] : []));
    expect(sensDe(envers)).toBe(-1);
  });

  it("is closed along it the way its ring goes, never by the shorter way: more than half of the horizon may be land", () => {
    // A cap of 80 degrees, its middle 40 degrees away from the middle of the picture: what is seen of it reaches more than
    // half of the horizon, and the shorter way round would cut the land off through the sea.
    const [lat0, lon0] = [REPOS.lat - 40, REPOS.lon];
    const seule = { rivages: [calotte(lat0, lon0, 80)], union: [], frontieres: [], europe: [] };
    const trace = tracer(/id="globe-t" d="([^"]+)"/.exec(affiche(seule, FRANCE, FILS))![1]!);
    const v = { ...REPOS, d: DISTANCE, cx: U, cy: U, r: U };
    const [vus, faux] = [{ terre: 0, mer: 0 }, [] as string[]];
    for (let lat = -80; lat <= 80; lat += 5)
      for (let lon = -180; lon < 180; lon += 5) {
        const p = projeter(surSphere(lat, lon), v);
        if (!p.devant || Math.hypot(p.x - U, p.y - U) > 0.97 * U) continue;
        const ecart = (angle({ lat, lon }, { lat: lat0, lon: lon0 }) * 180) / Math.PI;
        if (Math.abs(ecart - 80) < 2) continue;
        vus[ecart < 80 ? "terre" : "mer"] += 1;
        if (dedans(trace, p) !== ecart < 80) faux.push(`${lat}, ${lon}`);
      }
    expect(Math.min(vus.terre, vus.mer)).toBeGreaterThan(20);
    expect(faux).toEqual([]);
  });
});

describe("the lands of the globe", () => {
  it("the members of the European Union are those of the table of the countries", () => {
    const { pays: table } = lire("referentiels/pays.json") as { pays: { a2: string; ue: boolean }[] };
    const membres = new Set(table.filter((p) => p.ue).map((p) => p.a2));
    expect(membres.size).toBeGreaterThanOrEqual(27);
    for (const { c } of monde.pays) expect(dansLUnion(c), c).toBe(membres.has(c));
  });

  it("the browser's map gives the same lands as the server's", () => {
    const carte = lire("public/globe/carte.json") as { pays: [string, string][]; cotes: string; frontieres: string };
    const du = terresDe({
      pays: carte.pays.map(([c, a]) => [c, lignesDe(a)] as const),
      cotes: lignesDe(carte.cotes),
      frontieres: lignesDe(carte.frontieres),
    });
    for (const cle of ["rivages", "union", "frontieres", "europe"] as const)
      expect(du[cle].length, cle).toBe(terres[cle].length);
  });

  it("the coasts are sewn into whole rings, the land always on the same side", () => {
    for (const a of terres.rivages) expect([a[0], a[1]]).toEqual([a.at(-2), a.at(-1)]);
    const sens = terres.rivages.map(sensDe);
    expect(sens.filter((s) => s === 1).length / sens.length).toBeGreaterThan(0.95);
    // Three pieces of a square, in any order.
    expect(
      recoudre([
        [1, 1, 0, 1],
        [0, 0, 1, 0, 1, 1],
        [0, 1, 0, 0],
      ]),
    ).toHaveLength(1);
  });
});
