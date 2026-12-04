// The pace of the collection as set on 04/12/2026 (F.6 of chantier 4; docs/methode.md § 7): the figures and what they are
// worth, on documentation names only (RFC 2606). The day's real proof is the page Qualité: the two figures of the tolerance
// of the next published days.
import { describe, expect, it } from "vitest";
import { collecter, PARENT_EN_VOL, POLITESSE } from "./collecte";
import type { ClientDns } from "./dns-bas";
import type { Horloge } from "./politesse";

/** The questions an opening costs the parent's server, as the logs of 04/12/2026 counted them (6 zones: 15 in a second). */
const PAR_OUVERTURE = 2.5;

describe("the pace set on 04/12/2026 (F.6)", () => {
  it("keeps a registry's server under 10 questions a second: 3 openings a second at 2.5 questions each", () => {
    expect(POLITESSE.parentParSeconde).toBe(3);
    expect(POLITESSE.parentParSeconde * PAR_OUVERTURE).toBeLessThan(10);
    // 6 openings a second (until 04/12/2026) gave 15 on average over the worst seconds, 21 with the next ones' addresses.
    expect(6 * PAR_OUVERTURE).toBeGreaterThan(10);
    // The places in flight are left alone: they give the openings' throughput (8 places, 2.8 s of hold: 2.9 a second).
    expect(PARENT_EN_VOL).toBe(8);
    expect(PARENT_EN_VOL / 2.8).toBeLessThanOrEqual(3);
  });

  it("keeps a saturated name server at 6.4 questions a second on average, not 8", () => {
    const AMPLIFICATION_PERMISE = 1.6;
    expect(POLITESSE.serveurParSeconde).toBe(4);
    expect(POLITESSE.serveurParSeconde * AMPLIFICATION_PERMISE).toBeLessThan(8);
    // The chance of a second above 10 for a Poisson count: mean 8 (before) and mean 6.4 (now).
    const auDessusDe10 = (moyenne: number) => {
      let somme = 0;
      let terme = Math.exp(-moyenne);
      for (let k = 0; k <= 10; k += 1) {
        somme += terme;
        terme = (terme * moyenne) / (k + 1);
      }
      return 1 - somme;
    };
    expect(auDessusDe10(8)).toBeGreaterThan(0.15);
    expect(auDessusDe10(6.4)).toBeLessThan(0.07);
    // A third of the chance, and one in seventy under 5 on average (a question costing 1.2 at 4 a second).
    expect(auDessusDe10(6.4)).toBeLessThan(auDessusDe10(8) / 2.5);
    expect(auDessusDe10(4.8)).toBeLessThan(1 / 60);
  });

  it("spaces the openings of the « fr » zones by a third of a second at least, whatever the other limits allow", async () => {
    let t = 0;
    const horloge: Horloge = {
      maintenant: () => t,
      dormir: async (ms) => {
        t += ms;
      },
    };
    const ouvertures: number[] = [];
    const base: ClientDns = {
      id: "base",
      demander: async (nom, type) => {
        if (type === "NS" && /^z[0-9]+\.fr$/.test(nom)) ouvertures.push(horloge.maintenant());
        return { code: "NOERROR", ad: false, reponses: [], duree: 1 };
      },
      fermer: () => {},
    };
    const noms = new Map(Array.from({ length: 12 }, (_, i) => [`z${i}.fr`, `z${i}.fr`] as const));
    // Nothing else slows them: their own domains' pace is the default's (8 a second), and the places are those of
    // production, one domain at a time (a fake clock adds the waits of tasks that wait together); only the registry's pace
    // spaces the openings.
    await collecter(noms, base, {
      ...POLITESSE,
      zoneDe: (nom) => nom.split(".").slice(-2).join("."),
      horloge,
      montee: null,
      enVol: 1,
      aleatoire: () => 0.5,
    });
    expect(ouvertures.length).toBeGreaterThanOrEqual(12);
    const tries = [...ouvertures].sort((a, b) => a - b);
    for (let i = 1; i < tries.length; i += 1) expect((tries[i] ?? 0) - (tries[i - 1] ?? 0)).toBeGreaterThanOrEqual(333);
  });
});
