// Tests of the second opinion (chantier 6, C.2): the plan of the pass, its file, and its merge into the day's controls.
// Documentation names only (RFC 2606).
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { MesureNom } from "./mesure";
import {
  ecrireSecondAvis,
  fusionnerSecondAvis,
  lireSecondAvis,
  nomsAInterroger,
  type SecondAvis,
  TOUR_AVEC_ACCORD,
  TOUR_SANS_ACCORD,
} from "./second-avis";

const ok = { etat: "ok" as const };
const mesure = (nom: string, etat: MesureNom["etat"] = "ok"): MesureNom => ({
  nom,
  etat,
  echec: etat === "echec" ? "TIMEOUT" : null,
  cname: [],
  a: etat === "ok" ? [{ adresse: "192.0.2.1", ttl: 60 }] : [],
  aaaa: [],
  ad: false,
});
const jourPlus = (debut: string, n: number): string =>
  new Date(Date.parse(`${debut}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const noms = (n: number, prefixe = "d") => Array.from({ length: n }, (_, i) => `${prefixe}${i}.example`);

describe("the plan of the second opinion", () => {
  it("asks a name with no agreement once in 3 days, and one with an agreement once in 7, never twice in a cycle", () => {
    const sans = noms(900, "s");
    const avec = noms(700, "a");
    const reports = new Map(avec.map((n) => [n, {}]));
    const entree = {
      noms: [...sans, ...avec].map((n) => [n, ok] as const),
      controles: new Map<string, { mesure: { etat: "ok" } }>(),
      reports,
    };
    const vusSans = new Map<string, number>();
    for (let j = 0; j < TOUR_SANS_ACCORD; j += 1) {
      for (const n of nomsAInterroger(entree, jourPlus("2026-12-12", j), 100_000).filter((x) => x.startsWith("s")))
        vusSans.set(n, (vusSans.get(n) ?? 0) + 1);
    }
    expect(vusSans.size).toBe(sans.length);
    expect([...vusSans.values()].every((n) => n === 1)).toBe(true);
    const vusAvec = new Map<string, number>();
    for (let j = 0; j < TOUR_AVEC_ACCORD; j += 1) {
      for (const n of nomsAInterroger(entree, jourPlus("2026-12-12", j), 100_000).filter((x) => x.startsWith("a")))
        vusAvec.set(n, (vusAvec.get(n) ?? 0) + 1);
    }
    expect(vusAvec.size).toBe(avec.length);
    expect([...vusAvec.values()].every((n) => n === 1)).toBe(true);
  });

  it("leaves out the names that do not work and those a control of the day reached, and asks again a control that failed", () => {
    const entree = {
      noms: [
        ["vivant.example", ok],
        ["mort.example", { etat: "nxdomain" as const }],
        ["controle.example", ok],
        ["rate.example", ok],
      ] as const,
      controles: new Map([
        ["controle.example", { mesure: { etat: "ok" as const } }],
        ["rate.example", { mesure: { etat: "echec" as const } }],
      ]),
      reports: new Map<string, unknown>(),
    };
    const tous = new Set<string>();
    for (let j = 0; j < TOUR_SANS_ACCORD; j += 1) for (const n of nomsAInterroger(entree, jourPlus("2026-12-12", j), 100)) tous.add(n);
    expect([...tous].sort()).toEqual(["rate.example", "vivant.example"]);
  });

  it("is the same on the same day, mixes the order from one day to the next, puts the names with no agreement first and caps the count", () => {
    const entree = {
      noms: [...noms(3000, "s"), ...noms(3000, "a")].map((n) => [n, ok] as const),
      controles: new Map<string, { mesure: { etat: "ok" } }>(),
      reports: new Map(noms(3000, "a").map((n) => [n, {}])),
    };
    const jour = "2026-12-14";
    expect(nomsAInterroger(entree, jour, 100_000)).toEqual(nomsAInterroger(entree, jour, 100_000));
    const liste = nomsAInterroger(entree, jour, 100_000);
    const dernierSans = liste.map((n) => n.startsWith("s")).lastIndexOf(true);
    const premierAvec = liste.findIndex((n) => n.startsWith("a"));
    expect(dernierSans).toBeLessThan(premierAvec);
    // Not in alphabetical order: the names of one zone never follow each other.
    expect(liste.slice(0, 50)).not.toEqual([...liste.slice(0, 50)].sort());
    expect(nomsAInterroger(entree, jour, 10)).toEqual(liste.slice(0, 10));
    expect(nomsAInterroger(entree, jour, 0)).toEqual([]);
    expect(() => nomsAInterroger(entree, "14/12/2026", 10)).toThrow(/illisible/);
  });
});

describe("the file of the pass", () => {
  const secondAvis: SecondAvis = {
    date: "2026-12-12",
    resolveur: "cloudflare",
    noms: [["www.a.example", { resolveur: "cloudflare", mesure: mesure("www.a.example") }]],
  };

  it("is written and read back as it was", () => {
    expect(lireSecondAvis(ecrireSecondAvis(secondAvis))).toEqual(secondAvis);
  });

  it("refuses what the pass does not write: bad bytes, a bad day, a name that is not the answer's, an unknown state", () => {
    expect(lireSecondAvis(Buffer.from("pas du gzip"))).toBeNull();
    expect(lireSecondAvis(gzipSync("[]"))).toBeNull();
    expect(lireSecondAvis(gzipSync(JSON.stringify({ ...secondAvis, date: "12/12/2026" })))).toBeNull();
    const faux = {
      ...secondAvis,
      noms: [
        ["autre.example", { resolveur: "cloudflare", mesure: mesure("www.a.example") }],
        ["b.example", { resolveur: "cloudflare", mesure: { ...mesure("b.example"), etat: "inconnu" } }],
        ["c.example", { resolveur: "cloudflare", mesure: mesure("c.example") }],
      ],
    };
    expect(lireSecondAvis(gzipSync(JSON.stringify(faux)))?.noms.map(([n]) => n)).toEqual(["c.example"]);
  });
});

describe("the merge into the day's controls", () => {
  const secondAvis: SecondAvis = {
    date: "2026-12-12",
    resolveur: "cloudflare",
    noms: [
      ["nouveau.example", { resolveur: "cloudflare", mesure: mesure("nouveau.example") }],
      ["quad9.example", { resolveur: "cloudflare", mesure: mesure("quad9.example") }],
      ["rate.example", { resolveur: "cloudflare", mesure: mesure("rate.example") }],
    ],
  };
  const controles = () =>
    new Map([
      ["quad9.example", { resolveur: "quad9", mesure: mesure("quad9.example") }],
      ["rate.example", { resolveur: "quad9", mesure: mesure("rate.example", "echec") }],
    ]);

  it("adds the answers for the day they were made for, never over a control that answered", () => {
    const c = controles();
    expect(fusionnerSecondAvis(c, secondAvis, "2026-12-12")).toBe(2);
    expect(c.get("nouveau.example")?.resolveur).toBe("cloudflare");
    expect(c.get("quad9.example")?.resolveur).toBe("quad9");
    // A control that failed is a control missed: the second opinion takes its place.
    expect(c.get("rate.example")?.resolveur).toBe("cloudflare");
  });

  it("adds nothing for another day", () => {
    const c = controles();
    expect(fusionnerSecondAvis(c, secondAvis, "2026-12-13")).toBe(0);
    expect(c.size).toBe(2);
  });
});
