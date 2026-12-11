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
  const entreeDe = (sans: string[], avec: string[] = [], le = "2026-12-01") => ({
    noms: [...sans, ...avec].map((n) => [n, ok] as const),
    controles: new Map<string, { mesure: { etat: "ok" } }>(),
    reports: new Map(avec.map((n) => [n, { le }])),
  });

  it("asks a name with no agreement once in 3 days, never twice in a cycle, and none with a recent agreement", () => {
    const sans = noms(900, "s");
    const avec = noms(700, "a");
    const entree = entreeDe(sans, avec);
    const vus = new Map<string, number>();
    for (let j = 0; j < TOUR_SANS_ACCORD; j += 1) {
      for (const n of nomsAInterroger(entree, jourPlus("2026-12-12", j), 100_000)) vus.set(n, (vus.get(n) ?? 0) + 1);
    }
    expect(new Set([...vus.keys()].filter((n) => n.startsWith("s"))).size).toBe(sans.length);
    expect([...vus.values()].every((n) => n === 1)).toBe(true);
    // The agreements of 11 days before are Quad9's to renew (its cycle is 33 days): the pass leaves them alone.
    expect([...vus.keys()].some((n) => n.startsWith("a"))).toBe(false);
  });

  it("asks a name whose agreement is as old as Quad9's cycle (its renewal is late), and no younger one", () => {
    const avec = noms(40, "a");
    // The control of 2026-11-09 is 33 days old on 2026-12-12 and 32 days old the day before.
    const entree = entreeDe([], avec, "2026-11-09");
    expect(nomsAInterroger(entree, "2026-12-12", 1000).sort()).toEqual([...avec].sort());
    expect(nomsAInterroger(entree, "2026-12-11", 1000)).toEqual([]);
    // A date that is not a day is no reason to ask.
    expect(nomsAInterroger(entreeDe([], avec, "hier"), "2026-12-12", 1000)).toEqual([]);
  });

  it("leaves out the names that do not work, those a control of the day answered, and those Quad9's fallback answered", () => {
    const entree = {
      noms: [
        ["vivant.example", ok],
        ["mort.example", { etat: "nxdomain" as const }],
        ["controle.example", ok],
        ["bloque.example", ok],
        ["rate.example", ok],
        ["repli.example", { etat: "ok" as const, chemin: "quad9" as const }],
      ] as const,
      controles: new Map([
        ["controle.example", { mesure: { etat: "ok" as const } }],
        // Quad9 answered, with no address: that is an answer, not a failure.
        ["bloque.example", { mesure: { etat: "nxdomain" as const } }],
        ["rate.example", { mesure: { etat: "echec" as const } }],
      ]),
      reports: new Map<string, { le: string }>(),
    };
    const tous = new Set<string>();
    for (let j = 0; j < TOUR_SANS_ACCORD; j += 1)
      for (const n of nomsAInterroger(entree, jourPlus("2026-12-12", j), 100)) tous.add(n);
    // The name of a failed control is asked again; none of the others is.
    expect([...tous].sort()).toEqual(["rate.example", "vivant.example"]);
  });

  it("is the same on the same day, mixes the order from one day to the next, puts the names with no agreement first and caps the count", () => {
    const entree = entreeDe(noms(3000, "s"), noms(3000, "a"), "2026-11-01");
    const jour = "2026-12-14";
    expect(nomsAInterroger(entree, jour, 100_000)).toEqual(nomsAInterroger(entree, jour, 100_000));
    const liste = nomsAInterroger(entree, jour, 100_000);
    const dernierSans = liste.map((n) => n.startsWith("s")).lastIndexOf(true);
    const premierEnRetard = liste.findIndex((n) => n.startsWith("a"));
    expect(dernierSans).toBeLessThan(premierEnRetard);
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

  it("refuses what the pass does not write: bad bytes, a bad day, another resolver, a name that is not the answer's, an unknown state", () => {
    expect(lireSecondAvis(Buffer.from("pas du gzip"))).toBeNull();
    expect(lireSecondAvis(gzipSync("[]"))).toBeNull();
    expect(lireSecondAvis(gzipSync(JSON.stringify({ ...secondAvis, date: "12/12/2026" })))).toBeNull();
    // A label nothing says would reach the published records: only the resolver of the pass is read.
    expect(lireSecondAvis(gzipSync(JSON.stringify({ ...secondAvis, resolveur: "inconnu" })))).toBeNull();
    const faux = {
      ...secondAvis,
      noms: [
        ["autre.example", { resolveur: "cloudflare", mesure: mesure("www.a.example") }],
        ["b.example", { resolveur: "cloudflare", mesure: { ...mesure("b.example"), etat: "inconnu" } }],
        ["c.example", { resolveur: "cloudflare", mesure: mesure("c.example") }],
      ],
    };
    expect(lireSecondAvis(gzipSync(JSON.stringify(faux)))?.noms.map(([n]) => n)).toEqual(["c.example"]);
    // Whatever label an answer carries, it is read as the pass's.
    const etiquette = {
      ...secondAvis,
      noms: [["www.a.example", { resolveur: "quad9", mesure: mesure("www.a.example") }]],
    };
    expect(lireSecondAvis(gzipSync(JSON.stringify(etiquette)))?.noms[0]?.[1].resolveur).toBe("cloudflare");
  });

  it("refuses an answer whose lists hold what the pass never writes (the assembly reads them without checking)", () => {
    const avec = (m: Record<string, unknown>) =>
      gzipSync(JSON.stringify({ ...secondAvis, noms: [["www.a.example", { resolveur: "cloudflare", mesure: m }]] }));
    const bonne = mesure("www.a.example");
    expect(lireSecondAvis(avec({ ...bonne }))?.noms).toHaveLength(1);
    expect(lireSecondAvis(avec({ ...bonne, a: [null] }))?.noms).toHaveLength(0);
    expect(lireSecondAvis(avec({ ...bonne, aaaa: [{ adresse: 1, ttl: 60 }] }))?.noms).toHaveLength(0);
    expect(lireSecondAvis(avec({ ...bonne, a: [{ adresse: "192.0.2.1" }] }))?.noms).toHaveLength(0);
    expect(lireSecondAvis(avec({ ...bonne, cname: [null] }))?.noms).toHaveLength(0);
    expect(
      lireSecondAvis(avec({ ...bonne, a: [{ adresse: "192.0.2.1", ttl: 60 }], cname: ["x.example"] }))?.noms,
    ).toHaveLength(1);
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
