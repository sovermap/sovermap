// Proposal A of the globe: the labels' placement and the camera's geometry, pure and measured.
import { afterAll, describe, expect, it } from "vitest";
import {
  nouvelleMemoire,
  placer,
  seCroisent,
  toucheBoite,
  type Ancre,
  type Place,
} from "../components/globe/placement";
import {
  arc,
  cachePar,
  DISTANCE_MIN,
  distanceDeRepos,
  hauteurArc,
  matrice,
  poseDeRepos,
  projeter,
  molettePourLaPage,
  rayonFenetre,
  rayonFil,
  tangente,
  viser,
  zoomPourFil,
} from "../components/globe/vue";
import { surSphere, type Fil } from "../components/globe/geo";
import { resolveObjectURL } from "node:buffer";
import { IMAGE_MAX, imageValide, longitudeRamenee, urlDeImage, validerReprise } from "../components/globe/reprise";
import { decoderFragment, coderFragment } from "../lib/etat-page";

const FRANCE = { code: "FR", nom: "France", lat: 46.7, lon: 2.55, sites: 1345, horsUE: false };
const pays = (code: string, lat: number, lon: number, sites: number, horsUE: boolean): Fil => ({ code, nom: code, lat, lon, sites, horsUE });
const FILS: Fil[] = [
  pays("US", 39.5, -98.5, 408, true),
  pays("LU", 49.7, 6.1, 237, false),
  pays("CH", 46.8, 8.2, 32, true),
  pays("DE", 51.1, 10.4, 18, false),
  pays("GB", 54, -2.5, 9, true),
  pays("LT", 55.3, 23.9, 4, false),
];

describe("vue (the camera as numbers)", () => {
  it("a short thread lies flat, a long one rises, and the highest never passes a tenth of the radius (D.2)", () => {
    expect(hauteurArc(0.05)).toBeLessThan(0.005);
    expect(hauteurArc(1.17)).toBeGreaterThan(0.04);
    expect(hauteurArc(Math.PI)).toBeLessThanOrEqual(0.1 + 1e-9);
    for (let omega = 0; omega <= Math.PI; omega += 0.05) expect(hauteurArc(omega)).toBeLessThanOrEqual(0.1 + 1e-9);
  });

  it("the thickness of a thread follows the square root of its domains: 1 px for one, 4 px for the heaviest (D.2)", () => {
    // The tube's radius, in radii of the globe: its width in pixels on a globe 200 pixels in radius is 400 times that.
    const px = (sites: number, maximum: number) => 400 * rayonFil(sites, maximum);
    expect(px(444, 444)).toBeCloseTo(4, 6);
    expect(px(1, 444)).toBeGreaterThan(1);
    expect(px(1, 444)).toBeLessThan(1.2);
    // The second country, a hundred more than the first: 4 px against 3.9, not a thread twice as thick.
    expect(px(550, 550)).toBeCloseTo(4, 6);
    expect(px(444, 550)).toBeGreaterThan(3.5);
    // Proportioned between them: the square root, so a quarter of the domains is half of the extra thickness.
    expect(px(110.25, 441) - 1).toBeCloseTo((px(441, 441) - 1) / 2, 6);
    // Never thicker than the heaviest, even for a count above it (a stale maximum).
    expect(px(900, 444)).toBeLessThanOrEqual(4 + 1e-9);
  });

  it("an arc keeps its ends just above the surface and rises in the middle", () => {
    const points = arc(FRANCE, FILS[0] as Fil, 40, 1.002);
    const norme = (p: number[]) => Math.hypot(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0);
    expect(norme(points[0] as number[])).toBeCloseTo(1.002, 3);
    expect(norme(points[40] as number[])).toBeCloseTo(1.002, 3);
    expect(norme(points[20] as number[])).toBeGreaterThan(1.04);
  });

  it("the resting view faces France and every country of arrival, and the camera holds the highest thread", () => {
    const pose = poseDeRepos(FRANCE);
    const d = distanceDeRepos(FRANCE, FILS);
    for (const f of [FRANCE, ...FILS]) {
      const q = projeter([Math.cos(f.lat * (Math.PI / 180)) * Math.sin(f.lon * (Math.PI / 180)), Math.sin(f.lat * (Math.PI / 180)), Math.cos(f.lat * (Math.PI / 180)) * Math.cos(f.lon * (Math.PI / 180))], pose, d, 1);
      // France at the centre; the United States, 69 degrees away, at the edge of the globe but in view (D.1).
      expect(q.face).toBeGreaterThan(f.code === "US" ? 0.05 : 0.25);
      expect(q.x).toBeGreaterThan(0.05);
      expect(q.x).toBeLessThan(0.95);
    }
    // No point of any thread leaves the frame, at the resting view.
    for (const f of FILS)
      for (const p of arc(FRANCE, f, 60, 1.003)) {
        const q = projeter(p, pose, d, 1);
        expect(q.x).toBeGreaterThan(0.02);
        expect(q.x).toBeLessThan(0.98);
        expect(q.y).toBeGreaterThan(0.02);
        expect(q.y).toBeLessThan(0.98);
      }
  });

  it("a thread is never cut whatever the view: its points stay inside the envelope the camera frames", () => {
    const d = distanceDeRepos(FRANCE, FILS);
    for (const lat of [-40, 0, 45, 60])
      for (let lon = -180; lon < 180; lon += 30)
        for (const f of FILS)
          for (const p of arc(FRANCE, f, 30, 1.003)) {
            const q = projeter(p, { lat, lon }, d, 1);
            expect(q.x).toBeGreaterThan(0);
            expect(q.x).toBeLessThan(1);
            expect(q.y).toBeGreaterThan(0);
            expect(q.y).toBeLessThan(1);
          }
  });

  it("the sphere hides what is behind it, and only that", () => {
    const d = distanceDeRepos(FRANCE, FILS);
    expect(cachePar([0, 0, 1.01], { lat: 0, lon: 0 }, d)).toBe(false);
    expect(cachePar([0, 0, -1.01], { lat: 0, lon: 0 }, d)).toBe(true);
    // Just above the limb, sideways: seen.
    expect(cachePar([1.05, 0, 0], { lat: 0, lon: 0 }, d)).toBe(false);
  });
});

describe("what is under the pointer", () => {
  const vues = [
    { lat: 46.6, lon: 2.4 },
    { lat: -54, lon: 184.9 },
    { lat: 70, lon: -170 },
  ];
  // Points spread over the whole globe, always the same ones.
  const lieux = Array.from({ length: 400 }, (_, i) => ({
    lat: (Math.asin(1 - (2 * (i + 0.5)) / 400) * 180) / Math.PI,
    lon: ((i * 137.508) % 360) - 180,
  }));

  it("is the way back of the projection, on the whole face of the globe, at every view, zoom and shape of the window", () => {
    let vus = 0;
    for (const pose of vues)
      for (const distance of [DISTANCE_MIN, 2.4, 4])
        for (const aspect of [0.7, 1, 1.8])
          for (const lieu of lieux) {
            const p = surSphere(lieu.lat, lieu.lon);
            const q = projeter(p, pose, distance, aspect);
            if (q.face < 0.02) continue;
            const lu = viser(2 * q.x - 1, 1 - 2 * q.y, pose, distance, aspect);
            expect(lu, JSON.stringify({ pose, distance, aspect, lieu })).not.toBeNull();
            const r = surSphere(lu?.lat ?? 0, lu?.lon ?? 0);
            expect(Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2])).toBeLessThan(1e-6);
            vus += 1;
          }
    expect(vus).toBeGreaterThan(3000);
  });

  it("is nothing beside the globe", () => {
    for (const pose of vues) {
      expect(viser(0.99, 0.99, pose, 4)).toBeNull();
      expect(viser(-0.99, 0, pose, 4, 1.8)).toBeNull();
      expect(viser(0, 0, pose, 4)).not.toBeNull();
    }
  });

  it("the graphics card turns the globe as the projection does", () => {
    for (const pose of vues)
      for (const { lat, lon } of lieux.slice(0, 60)) {
        const [x, y, z] = surSphere(lat, lon);
        const m = matrice(pose);
        // Column by column: the third line gives the depth, the two others the place in the window.
        const ligne = (i: number) => (m[i] ?? 0) * x + (m[i + 3] ?? 0) * y + (m[i + 6] ?? 0) * z;
        const q = projeter([x, y, z], pose, 3);
        expect(ligne(2)).toBeCloseTo(q.z, 9);
        expect(ligne(0)).toBeCloseTo((2 * q.x - 1) * (3 - q.z) * tangente(1), 9);
        expect(ligne(1)).toBeCloseTo((1 - 2 * q.y) * (3 - q.z) * tangente(1), 9);
      }
  });
});

describe("a hidden plate that gets the focus brings its country back on the screen", () => {
  const d = distanceDeRepos(FRANCE, FILS);
  const zoomMax = d / 1.7;
  const surSphereDe = (p: { lat: number; lon: number }): [number, number, number] => {
    const phi = (p.lat * Math.PI) / 180;
    const lam = (p.lon * Math.PI) / 180;
    return [Math.cos(phi) * Math.sin(lam), Math.sin(phi), Math.cos(phi) * Math.cos(lam)];
  };
  /** Whether France and a country are in the round window of the scene when the view is centred between them, at a zoom. */
  const dansLaFenetre = (f: Fil, zoom: number) => {
    const milieu = { lat: (f.lat + FRANCE.lat) / 2, lon: (f.lon + FRANCE.lon) / 2 };
    return [FRANCE, f].every((p) => {
      const q = projeter(surSphereDe(p), milieu, d / zoom, 1);
      return Math.hypot(q.x - 0.5, q.y - 0.5) * 2 < 0.97 && q.face > 0.06;
    });
  };
  it("the window is wider seen from afar, and never wider than the horizon", () => {
    expect(rayonFenetre(1.7)).toBeLessThan(rayonFenetre(4));
    expect(rayonFenetre(4)).toBeLessThanOrEqual(Math.acos(1 / 4) + 1e-9);
  });
  it("keeps the zoom when both ends fit, and brings it down only as far as they need, never below 1", () => {
    const lu = FILS.find((f) => f.code === "LU") as Fil;
    const us = FILS.find((f) => f.code === "US") as Fil;
    expect(zoomPourFil(FRANCE, lu, d, 1.5)).toBe(1.5);
    const zoom = zoomPourFil(FRANCE, us, d, zoomMax);
    expect(zoom).toBeLessThan(zoomMax);
    expect(zoom).toBeGreaterThanOrEqual(1);
    expect(zoomPourFil(FRANCE, us, d, 1)).toBe(1);
  });
  it("after it, France and the country are both in the round window, at every zoom the globe allows", () => {
    for (const f of FILS)
      for (let zoom = 1; zoom <= zoomMax; zoom += 0.25) expect(dansLaFenetre(f, zoomPourFil(FRANCE, f, d, zoom)), `${f.code} at ${zoom}`).toBe(true);
  });
});

describe("the wheel is left to the page when the globe cannot zoom the way it turns (never a trap for the scroll)", () => {
  const zoomMax = distanceDeRepos(FRANCE, FILS) / 1.7;
  it("lets the page scroll down from the whole globe, and up from the nearest zoom", () => {
    expect(molettePourLaPage(120, 1, zoomMax)).toBe(true);
    expect(molettePourLaPage(120, 1.0005, zoomMax)).toBe(true);
    expect(molettePourLaPage(-120, zoomMax, zoomMax)).toBe(true);
    expect(molettePourLaPage(-120, zoomMax - 0.0005, zoomMax)).toBe(true);
  });
  it("keeps the wheel for the globe where it can still zoom", () => {
    // Whole globe in view, the wheel going up: it zooms in. Nearest zoom, the wheel going down: it zooms out.
    expect(molettePourLaPage(-120, 1, zoomMax)).toBe(false);
    expect(molettePourLaPage(120, zoomMax, zoomMax)).toBe(false);
    for (const zoom of [1.2, 2, zoomMax / 2, zoomMax - 0.2]) {
      expect(molettePourLaPage(120, zoom, zoomMax), `down at ${zoom}`).toBe(false);
      expect(molettePourLaPage(-120, zoom, zoomMax), `up at ${zoom}`).toBe(false);
    }
  });
  it("never holds back a turn that is not a vertical one", () => {
    expect(molettePourLaPage(0, 1, zoomMax)).toBe(true);
    expect(molettePourLaPage(0, 2, zoomMax)).toBe(true);
  });
});

const croise = (a: Place, b: Place) => !(a.x + a.l + 2 < b.x || b.x + b.l + 2 < a.x || a.y + a.h + 2 < b.y || b.y + b.h + 2 < a.y);

describe("placement of the labels", () => {
  const cadre = { largeur: 520, hauteur: 520, basLibre: 56 };
  const centre = { x: 260, y: 260 };
  /** Six crowded points, each plate 90 × 22. */
  const serrees: Ancre[] = [
    { code: "FR", x: 300, y: 210, l: 80, h: 22 },
    { code: "LU", x: 306, y: 204, l: 70, h: 22 },
    { code: "CH", x: 308, y: 216, l: 70, h: 22 },
    { code: "DE", x: 314, y: 206, l: 70, h: 22 },
    { code: "GB", x: 292, y: 196, l: 70, h: 22 },
    { code: "US", x: 120, y: 240, l: 110, h: 22 },
  ];

  it("never two plates overlap, never a plate covers a point, even with crowded points", () => {
    const places = placer(serrees, [], cadre, nouvelleMemoire(), centre);
    expect(places.length).toBe(serrees.length);
    for (let i = 0; i < places.length; i += 1)
      for (let j = i + 1; j < places.length; j += 1) expect(croise(places[i] as Place, places[j] as Place)).toBe(false);
    for (const p of places)
      for (const a of serrees) {
        const dedans = a.x > p.x - 3 && a.x < p.x + p.l + 3 && a.y > p.y - 3 && a.y < p.y + p.h + 3;
        expect(dedans, `${p.code} covers the point of ${a.code}`).toBe(false);
      }
  });

  it("a leader line never crosses another leader line nor a plate", () => {
    const places = placer(serrees, [], cadre, nouvelleMemoire(), centre);
    for (const p of places) {
      if (!p.ligne) continue;
      for (const q of places) {
        if (q === p) continue;
        if (q.ligne) expect(seCroisent(p.ligne, q.ligne)).toBe(false);
        expect(toucheBoite(p.ligne.x1, p.ligne.y1, p.ligne.x2, p.ligne.y2, q, 2)).toBe(false);
      }
    }
  });

  it("a plate keeps off the threads and stays inside the frame", () => {
    const fil = [
      [
        { x: 100, y: 300 },
        { x: 200, y: 240 },
        { x: 300, y: 215 },
      ],
    ];
    const places = placer(serrees, fil, cadre, nouvelleMemoire(), centre);
    for (const p of places) {
      expect(p.x).toBeGreaterThanOrEqual(4);
      expect(p.x + p.l).toBeLessThanOrEqual(cadre.largeur - 4);
      expect(p.y).toBeGreaterThanOrEqual(4);
      expect(p.y + p.h).toBeLessThanOrEqual(cadre.hauteur - cadre.basLibre);
      for (let k = 1; k < (fil[0]?.length ?? 0); k += 1) {
        const a = fil[0]?.[k - 1];
        const b = fil[0]?.[k];
        if (a && b) expect(toucheBoite(a.x, a.y, b.x, b.y, p, 3), `${p.code} covers the thread`).toBe(false);
      }
    }
  });

  it("zoomed in, a plate without a leader line stays against its point or is left out, and never blocks another", () => {
    const zoomees = serrees.map((x) => (x.code === "FR" ? x : { ...x, sansLigne: true }));
    const places = placer(zoomees, [], cadre, nouvelleMemoire(), centre);
    // No plate but France's is at the end of a line, and no two overlap.
    for (const p of places) if (p.code !== "FR") expect(p.ligne, `${p.code} has a leader line`).toBeNull();
    for (let i = 0; i < places.length; i += 1)
      for (let j = i + 1; j < places.length; j += 1) expect(croise(places[i] as Place, places[j] as Place)).toBe(false);
    // The crowd is thinner than with lines, never fuller: nothing hidden is kept in the way of what is shown.
    expect(places.length).toBeLessThanOrEqual(serrees.length);
    expect(places.some((p) => p.code === "FR")).toBe(true);
  });

  it("forgets a remembered spot at the end of a line once the plate may not have one", () => {
    const memoire = nouvelleMemoire();
    const avec = placer(serrees, [], cadre, memoire, centre);
    const avecLigne = avec.filter((p) => p.ligne !== null).map((p) => p.code);
    expect(avecLigne.length).toBeGreaterThan(0);
    const sans = placer(
      serrees.map((x) => ({ ...x, sansLigne: true })),
      [],
      cadre,
      memoire,
      centre,
    );
    for (const p of sans) expect(p.ligne, `${p.code} kept its line`).toBeNull();
  });

  it("a plate left out by the zoom frees its spot to the next plate", () => {
    // Two plates with no room but the same spot: the bigger destination (first) takes it, the other is left out, and the
    // third, far away, is untouched.
    const deux: Ancre[] = [
      { code: "AA", x: 200, y: 200, l: 80, h: 22, sansLigne: true },
      { code: "BB", x: 204, y: 202, l: 80, h: 22, sansLigne: true },
      { code: "CC", x: 60, y: 80, l: 60, h: 22, sansLigne: true },
    ];
    const places = placer(deux, [], cadre, nouvelleMemoire(), centre);
    expect(places.some((p) => p.code === "AA")).toBe(true);
    expect(places.some((p) => p.code === "CC")).toBe(true);
    for (const p of places) expect(p.ligne).toBeNull();
  });

  it("the plates follow their points without any jump while nothing is in their way", () => {
    const memoire = nouvelleMemoire();
    let avant = placer(serrees, [], cadre, memoire, centre);
    for (let pas = 1; pas <= 40; pas += 1) {
      // The whole cluster drifts by one pixel and a half per frame.
      const bouge = serrees.map((a) => ({ ...a, x: a.x - 1.5 * pas, y: a.y + 0.4 * pas }));
      const apres = placer(bouge, [], cadre, memoire, centre);
      for (const p of apres) {
        const q = avant.find((x) => x.code === p.code);
        if (!q || q.essai !== p.essai) continue;
        // Same candidate: the plate moved by the point's own step, nothing more.
        expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(4);
      }
      avant = apres;
    }
  });

  it("a thread that comes under a plate does not move it: it keeps its spot", () => {
    const memoire = nouvelleMemoire();
    const avant = placer(serrees, [], cadre, memoire, centre);
    // A thread through the middle of every plate, as a turn of the globe would bring one.
    const fils = avant.map((p) => [
      { x: p.x - 10, y: p.y + p.h / 2 },
      { x: p.x + p.l + 10, y: p.y + p.h / 2 },
    ]);
    expect(placer(serrees, fils, cadre, memoire, centre)).toEqual(avant);
  });

  it("a plate that comes into view never pushes away one that holds its spot, and none comes while the globe is at rest", () => {
    const [france, ...autres] = serrees as [Ancre, ...Ancre[]];
    const luxembourg = autres[0] as Ancre;
    // Germany comes before Luxembourg in the order of priority, and arrives after it.
    const allemagne = { code: "DE", x: luxembourg.x + 4, y: luxembourg.y, l: 70, h: 22 };
    const memoire = nouvelleMemoire();
    const avant = placer([france, luxembourg], [], cadre, memoire, centre);
    const place = (places: Place[], code: string) => places.find((p) => p.code === code);
    // While the globe is at rest, a plate that was not there does not come ...
    expect(place(placer([france, allemagne, luxembourg], [], cadre, memoire, centre, true), "DE")).toBeUndefined();
    // ... otherwise it takes what is left, and Luxembourg stays where it was.
    const apres = placer([france, allemagne, luxembourg], [], cadre, memoire, centre);
    expect(place(apres, "DE")).toBeDefined();
    expect(place(apres, "LU")).toEqual(place(avant, "LU"));
  });

  it("the point at the centre of the view takes the same spot whatever the last digit of its coordinates", () => {
    // France at rest stands at the very centre; « Recentrer » lands on it with a rounding of its own.
    const posee = (dx: number, dy: number) =>
      placer([{ code: "FR", x: centre.x + dx, y: centre.y + dy, l: 60, h: 22 }], [], cadre, nouvelleMemoire(), centre)[0]?.essai;
    for (const [dx, dy] of [[1e-12, 0], [-1e-12, 0], [0, 1e-12], [0, -1e-12], [-1e-12, -1e-12]] as const)
      expect(posee(dx, dy), `${dx} ${dy}`).toBe(posee(0, 0));
  });

  it("a plate that finds no room at all is left out, never drawn over another", () => {
    const foule: Ancre[] = Array.from({ length: 60 }, (_, i) => ({ code: `P${i}`, x: 200 + (i % 8) * 12, y: 150 + Math.floor(i / 8) * 12, l: 90, h: 22 }));
    const places = placer(foule, [], cadre, nouvelleMemoire(), centre);
    for (let i = 0; i < places.length; i += 1)
      for (let j = i + 1; j < places.length; j += 1) expect(croise(places[i] as Place, places[j] as Place)).toBe(false);
  });
});

describe("the image of the previous page becomes a blob: address, never a string that came in", () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
  const png = (octets: Buffer) => `data:image/png;base64,${octets.toString("base64")}`;
  const jpeg = (octets: Buffer) => `data:image/jpeg;base64,${octets.toString("base64")}`;
  const adresses: string[] = [];
  const garder = (a: string | null) => {
    if (a !== null) adresses.push(a);
    return a;
  };
  afterAll(() => {
    for (const a of adresses) URL.revokeObjectURL(a);
  });

  it("makes a blob: address of the bytes of a PNG and of a JPEG, with the type the bytes show", async () => {
    const a = garder(urlDeImage(png(PNG)));
    expect(a).toMatch(/^blob:/);
    const blob = resolveObjectURL(a as string);
    expect(blob?.type).toBe("image/png");
    expect(Buffer.from((await blob?.arrayBuffer()) ?? new ArrayBuffer(0)).equals(PNG)).toBe(true);
    const b = garder(urlDeImage(jpeg(JPEG)));
    expect(b).toMatch(/^blob:/);
    expect(resolveObjectURL(b as string)?.type).toBe("image/jpeg");
    // Nothing of the text that came in is in the address.
    expect(a).not.toContain("image/");
    expect(a).not.toContain(PNG.toString("base64"));
  });

  it("refuses bytes that are not the image the address says: a JPEG under the name of a PNG, a PNG under that of a JPEG, anything else", () => {
    expect(urlDeImage(png(JPEG))).toBeNull();
    expect(urlDeImage(jpeg(PNG))).toBeNull();
    expect(urlDeImage(png(Buffer.from("<svg onload=alert(1)></svg>")))).toBeNull();
    expect(urlDeImage(jpeg(Buffer.from("<html><script>alert(1)</script>")))).toBeNull();
    expect(urlDeImage(png(Buffer.alloc(0)))).toBeNull();
  });

  it("refuses what is not base64, what is not a data address of those two types, and what is too long", () => {
    expect(urlDeImage("data:image/png;base64,@@@@")).toBeNull();
    expect(urlDeImage("data:image/png;base64,iVBOR")).toBeNull();
    expect(urlDeImage("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=")).toBeNull();
    expect(urlDeImage("https://exemple.test/x.png")).toBeNull();
    expect(urlDeImage("javascript:alert(1)")).toBeNull();
    expect(urlDeImage("")).toBeNull();
    expect(urlDeImage(`data:image/png;base64,${"A".repeat(IMAGE_MAX)}`)).toBeNull();
  });
});

describe("what the globe takes back from the previous page (checked, wherever it comes from)", () => {
  const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAHnOcQAAAAABJRU5ErkJggg==";
  const vue = { lat: 34, lon: -51.3, zoom: 1.8 };

  it("takes a real view, and its image from the history only", () => {
    expect(validerReprise({ ...vue, image: PNG }, "histoire", 2.4)).toEqual({ ...vue, image: PNG });
    expect(validerReprise({ ...vue, image: "data:image/jpeg;base64,/9j/4AAQSkZJRg==" }, "histoire", 2.4)?.image).toContain("image/jpeg");
  });

  it("never takes an image from a fragment: the view is kept, the image is not", () => {
    const reprise = validerReprise({ ...vue, image: PNG }, "fragment", 2.4);
    expect(reprise).toEqual({ ...vue, image: null });
    // And a fragment that carries an image is too long to be read at all.
    const fragment = coderFragment({ globe: { ...vue, image: `data:image/png;base64,${"A".repeat(3000)}` } });
    expect(decoderFragment(fragment)).toBeNull();
  });

  it("refuses an image that is not a PNG or a JPEG in base64: an SVG, a page, a script, another kind", () => {
    expect(imageValide("data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+")).toBeNull();
    expect(imageValide("data:image/svg+xml;utf8,<svg onload=alert(1)>")).toBeNull();
    expect(imageValide("data:text/html;base64,PHNjcmlwdD4=")).toBeNull();
    expect(imageValide("data:image/webp;base64,UklGRg==")).toBeNull();
    expect(imageValide("data:image/png;base64,AAAA\"><script>alert(1)</script>")).toBeNull();
    expect(imageValide("https://exemple.example/image.png")).toBeNull();
    expect(imageValide("javascript:alert(1)")).toBeNull();
    expect(imageValide(42)).toBeNull();
    expect(validerReprise({ ...vue, image: "data:image/svg+xml;base64,PHN2Zz4=" }, "histoire", 2.4)).toEqual({ ...vue, image: null });
  });

  it("refuses an image that is too large", () => {
    expect(imageValide(`data:image/png;base64,${"A".repeat(IMAGE_MAX)}`)).toBeNull();
    expect(imageValide(`data:image/png;base64,${"A".repeat(1000)}`)).not.toBeNull();
  });

  it("ignores a view that is not one: latitude, longitude and zoom out of their bounds, or not numbers", () => {
    expect(validerReprise({ ...vue, lat: 91 }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, lat: -90.5 }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, lon: 181 }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, lon: -1e9 }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, zoom: 0.5 }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, zoom: 2.5 }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, zoom: 1e6 }, "fragment", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, lat: "12" }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, lon: Number.NaN }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, zoom: Number.POSITIVE_INFINITY }, "histoire", 2.4)).toBeNull();
    expect(validerReprise(null, "histoire", 2.4)).toBeNull();
    expect(validerReprise([1, 2, 3], "histoire", 2.4)).toBeNull();
    expect(validerReprise("globe", "fragment", 2.4)).toBeNull();
  });

  it("a longitude that went round the globe is brought back into the bounds the check holds", () => {
    expect(longitudeRamenee(190)).toBeCloseTo(-170, 9);
    expect(longitudeRamenee(-541)).toBeCloseTo(179, 9);
    expect(longitudeRamenee(12.5)).toBeCloseTo(12.5, 9);
  });
});
