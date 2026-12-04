// Tests of the health probe (pipeline/sonde.ts): a simulated resolver, a fake clock, documentation names only (RFC 2606,
// RFC 5737).
import { describe, expect, it } from "vitest";
import type { Horloge } from "./politesse";
import { ResolveurSimule, type ZoneSimulee } from "./resolveur-simule";
import { choisirEchantillon, SEUIL_SONDE, sonder, verdictDe } from "./sonde";

const zoneDe = (nom: string) => nom.split(".").slice(-2).join(".");

/** A clock that never waits: it moves its own time forward. */
function fausseHorloge(): Horloge {
  let t = 0;
  return {
    maintenant: () => t,
    dormir: async (ms) => {
      t += ms;
    },
  };
}

/** `nombre` healthy domains `d0.example`… (a zone, its name server, an address). */
function domainesSains(nombre: number): { domaines: string[]; zone: ZoneSimulee } {
  const domaines: string[] = [];
  const zone: ZoneSimulee = { "ns.hebergeur.example": { A: [{ type: "A", adresse: "192.0.2.53" }] } };
  for (let i = 0; i < nombre; i += 1) {
    const d = `d${i}.example`;
    domaines.push(d);
    zone[d] = {
      A: [{ type: "A", adresse: "192.0.2.10" }],
      NS: [{ type: "NS", cible: "ns.hebergeur.example" }],
      SOA: [{ type: "SOA", mname: "ns.hebergeur.example", serial: 1 }],
    };
  }
  return { domaines, zone };
}

describe("the verdict", () => {
  it("is degraded above the threshold only, never at it", () => {
    expect(verdictDe(300, 36, 0.12).degradee).toBe(false); // exactly 12 %
    expect(verdictDe(300, 37, 0.12).degradee).toBe(true);
    expect(verdictDe(300, 0, 0.12)).toMatchObject({ taux: 0, degradee: false });
    expect(verdictDe(0, 0, 0.12).degradee).toBe(false);
  });
});

describe("the sample", () => {
  const liste = Array.from({ length: 1000 }, (_, i) => `d${i}.example`);

  it("holds distinct domains, as many as asked, the same for the same seed and not for another", () => {
    const a = choisirEchantillon([...liste, ...liste], 300, 7);
    expect(a).toHaveLength(300);
    expect(new Set(a).size).toBe(300);
    expect(choisirEchantillon(liste, 300, 7)).toEqual(a);
    expect(choisirEchantillon(liste, 300, 8)).not.toEqual(a);
  });

  it("is the whole list when it is shorter than the sample", () => {
    expect(choisirEchantillon(["a.example", "b.example"], 300, 1)).toHaveLength(2);
  });
});

describe("the probe", () => {
  it("says a healthy path healthy: nothing in failure", async () => {
    const { domaines, zone } = domainesSains(40);
    const verdict = await sonder(domaines, new ResolveurSimule(zone, zoneDe), zoneDe, { horloge: fausseHorloge() });
    expect(verdict).toMatchObject({ echantillon: 40, mesures: 40, enEchec: 0, taux: 0, degradee: false });
    expect(verdict.seuil).toBe(SEUIL_SONDE);
  });

  it("keeps the threshold: 4 failed domains of 40 (10 %) pass, 5 (12.5 %) do not", async () => {
    const { domaines, zone } = domainesSains(40);
    const panne = (k: number) => new Set(domaines.slice(0, k));
    const sain = await sonder(domaines, new ResolveurSimule(zone, zoneDe, panne(4)), zoneDe, {
      horloge: fausseHorloge(),
    });
    expect(sain).toMatchObject({ enEchec: 4, degradee: false });
    const degrade = await sonder(domaines, new ResolveurSimule(zone, zoneDe, panne(5)), zoneDe, {
      horloge: fausseHorloge(),
    });
    expect(degrade).toMatchObject({ enEchec: 5, degradee: true });
  });

  it("says a path that answers nothing degraded", async () => {
    const { domaines, zone } = domainesSains(30);
    const verdict = await sonder(domaines, new ResolveurSimule(zone, zoneDe, new Set(domaines)), zoneDe, {
      horloge: fausseHorloge(),
    });
    expect(verdict).toMatchObject({ enEchec: 30, taux: 1, degradee: true });
  });

  it("never retries and never stops: a domain in failure is asked once, however many fail", async () => {
    const { domaines, zone } = domainesSains(30);
    const r = new ResolveurSimule(zone, zoneDe, new Set(domaines));
    const verdict = await sonder(domaines, r, zoneDe, { horloge: fausseHorloge() });
    expect(verdict.mesures).toBe(30);
    // No second attempt (the collection's two, ten minutes apart, are off): a question is put at most twice, the zone's
    // NS question once alone and once with its measurement, never a third time.
    const parQuestion = new Map<string, number>();
    for (const q of r.questions) parQuestion.set(q, (parQuestion.get(q) ?? 0) + 1);
    expect(Math.max(...parQuestion.values())).toBeLessThanOrEqual(2);
  });

  it("gives no verdict of its own on an empty sample: the command refuses it (exit 1, « no verdict »), never « healthy »", async () => {
    const verdict = await sonder([], new ResolveurSimule({}, zoneDe), zoneDe, { horloge: fausseHorloge() });
    // The function measures nothing and says nothing worse; the command checks the sample before (pipeline/cli/sonder.ts).
    expect(verdict).toMatchObject({ echantillon: 0, enEchec: 0, degradee: false });
  });
});
