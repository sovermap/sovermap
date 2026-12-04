// The pace of the questions to a costly zone (chantier 4, B.2): on 01/12/2026, 96 % of the seconds above 10 questions to
// one server came from a single third-party zone whose resolver asked about twelve DNSKEY questions for each of ours;
// two of our questions in flight met their bursts (24 to 32 in a second). A simulated resolver, a fake clock,
// documentation names only (RFC 2606).
import { describe, expect, it } from "vitest";
import { ClientParZone } from "./collecte";
import type { ClientDns, Reponse } from "./dns-bas";
import type { Horloge } from "./politesse";

const zoneDe = (nom: string) => nom.split(".").slice(-2).join(".");

/** A clock that moves its own time forward when something waits, and records nothing else. */
function fausseHorloge(): Horloge {
  let t = 0;
  return {
    maintenant: () => t,
    dormir: async (ms) => {
      t += ms;
    },
  };
}

const journalDeCout = (cout: number | (() => number)) => ({
  cout: (zone: string) => (zone === "lourde.example" ? (typeof cout === "number" ? cout : cout()) : 1),
  envoi: () => {},
  adresses: () => [],
  adressesDeCoupe: () => [],
});

describe("a zone whose questions cost the servers a dozen questions each", () => {
  it("takes up to 8 instants of a question at 5 a second: under 10 questions a second, not 24", async () => {
    const horloge = fausseHorloge();
    const envois: number[] = [];
    const base: ClientDns = {
      id: "base",
      demander: async (nom, type) => {
        if (type === "A") envois.push(horloge.maintenant());
        const reponses: Reponse["reponses"] =
          type === "NS" ? [{ proprietaire: nom, ttl: 1, donnee: { type: "NS", cible: `ns.${nom}` } }] : [];
        return { code: "NOERROR", ad: false, reponses, duree: 1 };
      },
      fermer: () => {},
    };
    const client = new ClientParZone(
      base,
      zoneDe,
      2,
      undefined,
      Number.POSITIVE_INFINITY,
      horloge,
      5,
      journalDeCout(12),
    );
    await client.demander("lourde.example", "NS");
    const debut = horloge.maintenant();
    for (const n of ["a", "b", "c", "d"]) await client.demander(`${n}.lourde.example`, "A");
    const ecarts = envois.map((t, i) => t - (envois[i - 1] ?? debut));
    // 12 questions of the zone's own for one of ours, 1.6 allowed at full pace: 8 instants of a fifth of a second each:
    // a question every 1.6 s at least (the old cap of 6 gave 1.2 s: ten a second on average, no more room for a burst).
    for (const e of ecarts.slice(1)) expect(e).toBeGreaterThanOrEqual(1600);
    // 12 upstream questions each 1.6 s apart at least: 7.5 a second on average, under the limit of 10.
    expect(12 / (Math.min(...ecarts.slice(1)) / 1000)).toBeLessThan(10);
  });

  it("caps the instants a question takes at 16, whatever its cost (a cost of 30 takes 3.2 s, not 6)", async () => {
    const horloge = fausseHorloge();
    const envois: number[] = [];
    const base: ClientDns = {
      id: "base",
      demander: async (nom, type) => {
        if (type === "A") envois.push(horloge.maintenant());
        const reponses: Reponse["reponses"] =
          type === "NS" ? [{ proprietaire: nom, ttl: 1, donnee: { type: "NS", cible: `ns.${nom}` } }] : [];
        return { code: "NOERROR", ad: false, reponses, duree: 1 };
      },
      fermer: () => {},
    };
    const client = new ClientParZone(
      base,
      zoneDe,
      2,
      undefined,
      Number.POSITIVE_INFINITY,
      horloge,
      5,
      journalDeCout(30),
    );
    await client.demander("lourde.example", "NS");
    const debut = horloge.maintenant();
    for (const n of ["a", "b", "c"]) await client.demander(`${n}.lourde.example`, "A");
    const ecarts = envois.map((t, i) => t - (envois[i - 1] ?? debut));
    for (const e of ecarts.slice(1)) {
      expect(e).toBeGreaterThanOrEqual(3200);
      expect(e).toBeLessThan(4000);
    }
  });

  it("has one question in flight at a time, whoever asks: the bursts of two never meet", async () => {
    const horloge = fausseHorloge();
    let enVol = 0;
    let maxEnVol = 0;
    const base: ClientDns = {
      id: "base",
      demander: async (nom, type) => {
        enVol += 1;
        maxEnVol = Math.max(maxEnVol, enVol);
        await new Promise((fin) => setTimeout(fin, 3));
        enVol -= 1;
        const reponses: Reponse["reponses"] =
          type === "NS" ? [{ proprietaire: nom, ttl: 1, donnee: { type: "NS", cible: `ns.${nom}` } }] : [];
        return { code: "NOERROR", ad: false, reponses, duree: 3 };
      },
      fermer: () => {},
    };
    const lourd = new ClientParZone(
      base,
      zoneDe,
      2,
      undefined,
      Number.POSITIVE_INFINITY,
      horloge,
      5,
      journalDeCout(12),
    );
    await lourd.demander("lourde.example", "NS");
    await Promise.all(["a", "b", "c", "d", "e"].map((n) => lourd.demander(`${n}.lourde.example`, "A")));
    expect(maxEnVol).toBe(1);
    // A zone that costs one question for each of ours keeps its two in flight.
    enVol = 0;
    maxEnVol = 0;
    const leger = new ClientParZone(base, zoneDe, 2, undefined, Number.POSITIVE_INFINITY, horloge, 5, journalDeCout(1));
    await leger.demander("legere.example", "NS");
    await Promise.all(["a", "b", "c", "d", "e"].map((n) => leger.demander(`${n}.legere.example`, "A")));
    expect(maxEnVol).toBe(2);
  });

  it("is put down for the attempt after five failed questions in a row, whatever they asked, and asked again at the next", async () => {
    const horloge = fausseHorloge();
    const questions: string[] = [];
    let defaillant = true;
    const base: ClientDns = {
      id: "base",
      demander: async (nom, type) => {
        questions.push(`${nom} ${type}`);
        const reponses: Reponse["reponses"] =
          type === "NS" && nom === "lourde.example"
            ? [{ proprietaire: nom, ttl: 1, donnee: { type: "NS", cible: "ns.lourde.example" } }]
            : [];
        // The apex answers; every name below fails while the zone is « defaillant ».
        const echec = defaillant && nom !== "lourde.example";
        return { code: echec ? "SERVFAIL" : "NOERROR", ad: false, reponses, duree: 1 };
      },
      fermer: () => {},
    };
    const client = new ClientParZone(
      base,
      zoneDe,
      2,
      undefined,
      Number.POSITIVE_INFINITY,
      horloge,
      5,
      journalDeCout(12),
    );
    await client.demander("lourde.example", "NS");
    const codes: string[] = [];
    // Twenty different names (so that no sub-zone is put down first): the zone itself is put down at the fifth failure.
    for (let i = 0; i < 20; i += 1) codes.push((await client.demander(`n${i}.lourde.example`, "A")).code);
    expect(codes.slice(0, 5)).toEqual(Array(5).fill("SERVFAIL"));
    expect(codes.slice(5)).toEqual(Array(15).fill("ZONE_MUETTE"));
    // Five questions reached the servers after the opening: the loop is bounded.
    expect(questions.filter((q) => q.endsWith(".lourde.example A"))).toHaveLength(5);
    // The next attempt asks again.
    defaillant = false;
    client.oublierZonesMortes();
    expect((await client.demander("n99.lourde.example", "A")).code).toBe("NOERROR");
  });

  it("puts down the questions that waited for their place when the zone was put down meanwhile", async () => {
    const horloge = fausseHorloge();
    const questions: string[] = [];
    const base: ClientDns = {
      id: "base",
      demander: async (nom, type) => {
        questions.push(`${nom} ${type}`);
        await new Promise((fin) => setTimeout(fin, 1));
        const reponses: Reponse["reponses"] =
          type === "NS" && nom === "lourde.example"
            ? [{ proprietaire: nom, ttl: 1, donnee: { type: "NS", cible: "ns.lourde.example" } }]
            : [];
        return { code: nom === "lourde.example" ? "NOERROR" : "SERVFAIL", ad: false, reponses, duree: 1 };
      },
      fermer: () => {},
    };
    const client = new ClientParZone(
      base,
      zoneDe,
      2,
      undefined,
      Number.POSITIVE_INFINITY,
      horloge,
      5,
      journalDeCout(12),
    );
    await client.demander("lourde.example", "NS");
    // Eight questions at once, one in flight at a time: the fifth failure puts the zone down, the three that waited are
    // never asked.
    const codes = (
      await Promise.all(Array.from({ length: 8 }, (_, i) => client.demander(`n${i}.lourde.example`, "A")))
    ).map((r) => r.code);
    expect(codes.filter((c) => c === "SERVFAIL")).toHaveLength(5);
    expect(codes.filter((c) => c === "ZONE_MUETTE")).toHaveLength(3);
    expect(questions.filter((q) => q.endsWith(".lourde.example A"))).toHaveLength(5);
  });

  it("counts the failures in a row again from zero after an answer, whatever the zone's cost has become meanwhile", async () => {
    const horloge = fausseHorloge();
    // The cost is a moving average of one minute: it may fall under the threshold between two failures.
    let cout = 12;
    let k = 0;
    const base: ClientDns = {
      id: "base",
      demander: async (nom, type) => {
        const reponses: Reponse["reponses"] =
          type === "NS" && nom === "lourde.example"
            ? [{ proprietaire: nom, ttl: 1, donnee: { type: "NS", cible: "ns.lourde.example" } }]
            : [];
        if (nom === "lourde.example") return { code: "NOERROR", ad: false, reponses, duree: 1 };
        k += 1;
        // Four failures, three answers (the cost has fallen to 2), four failures: never five in a row.
        const echec = k <= 4 || k > 7;
        cout = k >= 4 && k < 7 ? 2 : 12;
        return { code: echec ? "SERVFAIL" : "NOERROR", ad: false, reponses, duree: 1 };
      },
      fermer: () => {},
    };
    const client = new ClientParZone(
      base,
      zoneDe,
      2,
      undefined,
      Number.POSITIVE_INFINITY,
      horloge,
      5,
      journalDeCout(() => cout),
    );
    await client.demander("lourde.example", "NS");
    const codes: string[] = [];
    for (let i = 0; i < 11; i += 1) codes.push((await client.demander(`n${i}.lourde.example`, "A")).code);
    expect(codes).not.toContain("ZONE_MUETTE");
  });

  it("never puts down a zone that is not costly, nor one whose failures are interrupted by an answer", async () => {
    const horloge = fausseHorloge();
    let i = 0;
    const base: ClientDns = {
      id: "base",
      demander: async (nom, type) => {
        const reponses: Reponse["reponses"] =
          type === "NS" && nom === "lourde.example"
            ? [{ proprietaire: nom, ttl: 1, donnee: { type: "NS", cible: "ns.lourde.example" } }]
            : [];
        // Four failures, one answer, and again: never five in a row.
        i += 1;
        const echec = nom !== "lourde.example" && i % 5 !== 0;
        return { code: echec ? "SERVFAIL" : "NOERROR", ad: false, reponses, duree: 1 };
      },
      fermer: () => {},
    };
    const client = new ClientParZone(
      base,
      zoneDe,
      2,
      undefined,
      Number.POSITIVE_INFINITY,
      horloge,
      5,
      journalDeCout(12),
    );
    await client.demander("lourde.example", "NS");
    const codes: string[] = [];
    for (let k = 0; k < 20; k += 1) codes.push((await client.demander(`n${k}.lourde.example`, "A")).code);
    expect(codes).not.toContain("ZONE_MUETTE");
    // The same failures in a zone that costs one question for each of ours: never put down by this rule.
    const leger = new ClientParZone(base, zoneDe, 2, undefined, Number.POSITIVE_INFINITY, horloge, 5, journalDeCout(1));
    await leger.demander("legere.example", "NS");
    const autres: string[] = [];
    i = 0;
    for (let k = 0; k < 7; k += 1) autres.push((await leger.demander(`n${k}.legere.example`, "A")).code);
    expect(autres.filter((c) => c === "ZONE_MUETTE")).toEqual([]);
  });
});
