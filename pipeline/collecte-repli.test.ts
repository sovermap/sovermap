// The fallback by Quad9 (04/12/2026): in the first pass, a domain that fails is asked to the
// public resolver before the emergency stop counts it; what Quad9 answers is kept, marked « quad9 »; a domain it does not
// answer stays a failure; the stop's threshold counts what still fails after it. A simulated resolver for each path, a
// fake clock, documentation names only (RFC 2606, RFC 5737).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { collecter, POLITESSE, REPLI_DOMAINES, REPLI_EN_VOL, REPLI_FILE, REPLI_SANS_REPONSE } from "./collecte";
import { ClientCadence, ControleEnContinu } from "./controle";
import type { ClientDns, Reponse } from "./dns-bas";
import type { Horloge } from "./politesse";
import { ResolveurSimule, type ZoneSimulee } from "./resolveur-simule";

const zoneDe = (nom: string) => nom.split(".").slice(-2).join(".");

/** A clock that never waits: it moves its own time forward when something sleeps. */
function fausseHorloge(): Horloge {
  let t = 0;
  return {
    maintenant: () => t,
    dormir: async (ms) => {
      t += ms;
    },
  };
}

/** `n` domains « pN.example », each with a name server, a mail exchanger, an SPF record and its web name. */
function monde(n: number): { zone: ZoneSimulee; liste: Map<string, string> } {
  const zone: ZoneSimulee = {
    "ns.hebergeur.example": { A: [{ type: "A", adresse: "192.0.2.53" }] },
    "mx.hebergeur.example": { A: [{ type: "A", adresse: "192.0.2.25" }] },
    "spf.hebergeur.example": { TXT: [{ type: "TXT", spf: "v=spf1 ip4:203.0.113.0/24 -all" }] },
  };
  const liste = new Map<string, string>();
  for (let i = 0; i < n; i += 1) {
    zone[`p${i}.example`] = {
      NS: [{ type: "NS", cible: "ns.hebergeur.example" }],
      SOA: [{ type: "SOA", mname: "ns.hebergeur.example", serial: 1 }],
      MX: [{ type: "MX", preference: 10, hote: "mx.hebergeur.example" }],
      TXT: [{ type: "TXT", spf: "v=spf1 include:spf.hebergeur.example -all" }],
    };
    zone[`www.p${i}.example`] = { A: [{ type: "A", adresse: `198.51.100.${(i % 200) + 1}` }] };
    liste.set(`www.p${i}.example`, `p${i}.example`);
  }
  return { zone, liste };
}

/** The failures of a collection's resolver, by name: every question about the domain and its web name. */
const pannesDe = (indices: Iterable<number>) =>
  new Set([...indices].flatMap((i) => [`p${i}.example`, `www.p${i}.example`]));
const tous = (n: number) => Array.from({ length: n }, (_, i) => i);

/** A resolver whose every question times out (Quad9 unreachable), counting them. */
function injoignable(): ClientDns & { questions: number } {
  const c = {
    id: "quad9",
    questions: 0,
    demander: async (): Promise<Reponse> => {
      c.questions += 1;
      return { code: "TIMEOUT", ad: false, reponses: [], duree: 8000 };
    },
    fermer: () => {},
  };
  return c;
}

/** One task at a time and the list's order kept: the window holds exactly the last domains measured. */
const enOrdre = { enVol: 1, aleatoire: () => 0.999_999 };

const OPTIONS = (horloge: Horloge, part = 0.5) => ({
  ...POLITESSE,
  zoneDe,
  horloge,
  arret: { fenetre: 10, part, pauseMs: 60_000, depassements: 3, pausesMax: 3 },
  nomWebDe: (domaine: string) => `www.${domaine}`,
});

describe("the fallback by Quad9 in the first pass", { timeout: 60_000 }, () => {
  it("keeps what Quad9 answers for a domain that failed, marked « quad9 », and never counts it as a failure", async () => {
    const { zone, liste } = monde(40);
    // Every domain fails at the collection's resolver, and every one of them would have stopped the day.
    const knot = new ResolveurSimule(zone, zoneDe, pannesDe(tous(40)));
    const quad9 = new ResolveurSimule(zone, zoneDe);
    const lignes: string[] = [];
    const r = await collecter(liste, knot, {
      ...OPTIONS(fausseHorloge()),
      ...enOrdre,
      repli: quad9,
      suivi: (l) => lignes.push(l),
    });
    expect(r.arret).toBeNull();
    expect(lignes.filter((l) => l.startsWith("pause d'urgence"))).toEqual([]);
    expect(r.repli).toMatchObject({ domaines: 40, zones: 40, noms: 40, sansReponse: 0, suspensions: 0 });
    for (const [nom, m] of r.noms) {
      expect(m, nom).toMatchObject({ etat: "ok", chemin: "quad9", echec: null });
      expect(m.a).toHaveLength(1);
    }
    for (const [domaine, z] of r.domaines) {
      expect(z, domaine).toMatchObject({ etat: "ok", chemin: "quad9", mxEtat: "ok", ns: ["ns.hebergeur.example"] });
      expect(z.spf).toBe("v=spf1 include:spf.hebergeur.example -all");
    }
    // The hosts and the expansion of the SPF record of a zone Quad9 answered are measured by the collection's resolver.
    expect(r.hotes.get("ns.hebergeur.example")).toMatchObject({ etat: "ok" });
    expect(r.hotes.get("ns.hebergeur.example")).not.toHaveProperty("chemin");
    expect(r.spf.get("p0.example")?.statut).toBe("lu");
    expect(lignes.find((l) => l.startsWith("repli par Quad9, première passe"))).toMatch(
      /40 domaines reposés, 40 zones et 40 noms web répondus .*0 sans réponse utile.*0 suspension/,
    );
  });

  it("without the fallback, the same day stops: the fallback is what the stop no longer counts", async () => {
    const { zone, liste } = monde(40);
    const knot = new ResolveurSimule(zone, zoneDe, pannesDe(tous(40)));
    const r = await collecter(liste, knot, { ...OPTIONS(fausseHorloge()), ...enOrdre });
    expect(r.arret).toMatch(/^arrêt d'urgence après/);
    expect(r.repli).toEqual({
      domaines: 0,
      zones: 0,
      noms: 0,
      sansReponse: 0,
      suspensions: 0,
      refus: { budget: 0, file: 0 },
    });
    for (const m of r.noms.values()) expect(m).not.toHaveProperty("chemin");
  });

  it("leaves a domain Quad9 fails too as a failure of the collection, and counts it for the stop", async () => {
    const { zone, liste } = monde(40);
    const knot = new ResolveurSimule(zone, zoneDe, pannesDe(tous(40)));
    const quad9 = new ResolveurSimule(zone, zoneDe, pannesDe(tous(40)));
    const r = await collecter(liste, knot, { ...OPTIONS(fausseHorloge()), ...enOrdre, repli: quad9 });
    // The failures are shared: nothing is rescued, so the stop comes as it did.
    expect(r.arret).toMatch(/^arrêt d'urgence après/);
    expect(r.repli.zones).toBe(0);
    expect(r.repli.noms).toBe(0);
    expect(r.repli.sansReponse).toBe(r.repli.domaines);
    for (const m of r.noms.values()) {
      expect(m).toMatchObject({ etat: "echec", echec: "SERVFAIL" });
      expect(m).not.toHaveProperty("chemin");
    }
    for (const z of r.domaines.values()) expect(z).not.toHaveProperty("chemin");
  });

  it("never keeps a NXDOMAIN of Quad9 (it blocks domains by answering it): the name stays a failure", async () => {
    const { zone, liste } = monde(20);
    // Quad9 knows none of the names: it answers NXDOMAIN to every question.
    const quad9 = new ResolveurSimule({}, zoneDe);
    const knot = new ResolveurSimule(zone, zoneDe, pannesDe(tous(20)));
    const r = await collecter(liste, knot, { ...OPTIONS(fausseHorloge(), 0.9), ...enOrdre, repli: quad9 });
    expect(r.repli).toMatchObject({ zones: 0, noms: 0 });
    for (const m of r.noms.values()) expect(m).toMatchObject({ etat: "echec" });
    for (const z of r.domaines.values()) expect(z).toMatchObject({ etat: "echec" });
  });

  it("keeps a name Quad9 answers without an address (« nodata »), and never one it half answers for its zone", async () => {
    const zone: ZoneSimulee = {
      "ns.hebergeur.example": { A: [{ type: "A", adresse: "192.0.2.53" }] },
      "p0.example": {
        NS: [{ type: "NS", cible: "ns.hebergeur.example" }],
        SOA: [{ type: "SOA", mname: "ns.hebergeur.example", serial: 1 }],
        MX: [{ type: "MX", preference: 0, hote: "" }],
      },
      // The web name exists, with no address.
      "www.p0.example": { TXT: [] },
    };
    const knot = new ResolveurSimule(zone, zoneDe, pannesDe([0]));
    // Quad9 answers the zone's questions but fails its CAA question: the zone is left half-failed, never kept.
    const quad9 = new ResolveurSimule(zone, zoneDe, new Set(["p0.example CAA"]));
    const r = await collecter(new Map([["www.p0.example", "p0.example"]]), knot, {
      ...OPTIONS(fausseHorloge()),
      ...enOrdre,
      repli: quad9,
    });
    expect(r.noms.get("www.p0.example")).toMatchObject({ etat: "nodata", chemin: "quad9" });
    expect(r.domaines.get("p0.example")).not.toHaveProperty("chemin");
  });

  it("counts for the stop only the domains that still fail after the fallback", async () => {
    // 20 domains fail at the collection's resolver; Quad9 answers the even ones. With a threshold of 60 % of the last
    // 10, half of them still failing never pauses; without the fallback, the same day pauses at the tenth.
    const { zone, liste } = monde(20);
    const knot = new ResolveurSimule(zone, zoneDe, pannesDe(tous(20)));
    const impairs = tous(20).filter((i) => i % 2 === 1);
    const quad9 = new ResolveurSimule(zone, zoneDe, pannesDe(impairs));
    const avec: string[] = [];
    const r = await collecter(liste, knot, {
      ...OPTIONS(fausseHorloge(), 0.6),
      ...enOrdre,
      repli: quad9,
      suivi: (l) => avec.push(l),
    });
    expect(avec.filter((l) => l.startsWith("pause d'urgence"))).toEqual([]);
    expect(r.arret).toBeNull();
    expect(r.repli).toMatchObject({ domaines: 20, zones: 10, noms: 10, sansReponse: 10 });
    const sans: string[] = [];
    await collecter(liste, new ResolveurSimule(zone, zoneDe, pannesDe(tous(20))), {
      ...OPTIONS(fausseHorloge(), 0.6),
      ...enOrdre,
      suivi: (l) => sans.push(l),
    });
    expect(sans.some((l) => l.startsWith("pause d'urgence de 1 min après 10 domaines"))).toBe(true);
  });

  it("is left alone for ten minutes after ten domains in a row without any answer, and the stop counts at once", async () => {
    const { zone, liste } = monde(60);
    const knot = new ResolveurSimule(zone, zoneDe, pannesDe(tous(60)));
    const quad9 = injoignable();
    const lignes: string[] = [];
    const r = await collecter(liste, knot, {
      ...OPTIONS(fausseHorloge()),
      ...enOrdre,
      repli: quad9,
      suivi: (l) => lignes.push(l),
    });
    expect(r.repli.suspensions).toBeGreaterThanOrEqual(1);
    expect(lignes.some((l) => l.startsWith("repli par Quad9 suspendu 10 min"))).toBe(true);
    // Each domain asked it 7 questions at most (the zone's five, the web name's two); it was asked of ten domains, then
    // left alone: never of all sixty.
    expect(quad9.questions).toBeLessThanOrEqual(REPLI_SANS_REPONSE * 7 + 7 * REPLI_EN_VOL);
    expect(quad9.questions).toBeLessThan(60 * 7);
    // The failures counted as without it: the stop came.
    expect(r.arret).toMatch(/^arrêt d'urgence après/);
  });

  it("does not suspend itself when Quad9 answers, even with SERVFAIL (it is reachable)", async () => {
    const { zone, liste } = monde(30);
    const knot = new ResolveurSimule(zone, zoneDe, pannesDe(tous(30)));
    const quad9 = new ResolveurSimule(zone, zoneDe, pannesDe(tous(30)));
    const r = await collecter(liste, knot, { ...OPTIONS(fausseHorloge(), 0.95), ...enOrdre, repli: quad9 });
    expect(r.repli.suspensions).toBe(0);
    expect(r.repli.domaines).toBe(30);
  });

  it("asks nothing of Quad9 once the day is stopped, nor for a domain that did not fail", async () => {
    const { zone, liste } = monde(10);
    // Nothing fails: Quad9 is never asked.
    const quad9 = new ResolveurSimule(zone, zoneDe);
    const r = await collecter(liste, new ResolveurSimule(zone, zoneDe), {
      ...OPTIONS(fausseHorloge()),
      ...enOrdre,
      repli: quad9,
    });
    expect(quad9.questions).toEqual([]);
    expect(r.repli.domaines).toBe(0);
    for (const m of r.noms.values()) expect(m).not.toHaveProperty("chemin");
  });

  it("asks Quad9 only through the pace of its client, whoever asks and however many domains wait", async () => {
    // The collection's own clock is a fake one; the client's pace (50 a second here, 2 in production) counts real time.
    const instants: number[] = [];
    const { zone, liste } = monde(12);
    const base = new ResolveurSimule(zone, zoneDe);
    const noteur: ClientDns = {
      id: "quad9",
      demander: async (nom, type) => {
        instants.push(performance.now());
        return base.demander(nom, type);
      },
      fermer: () => {},
    };
    const quad9 = new ClientCadence(noteur, 50);
    const avant = performance.now();
    const r = await collecter(liste, new ResolveurSimule(zone, zoneDe, pannesDe(tous(12))), {
      ...OPTIONS(fausseHorloge()),
      repli: quad9,
    });
    expect(r.repli.zones).toBe(12);
    expect(instants.length).toBe(12 * 7);
    // Every question of every domain waited for its slot, 20 ms after the one before: the k-th never starts before k slots,
    // and no ten slots in a row are a burst. A loaded machine only makes a question later (unpaced, all would start at once).
    const tries = [...instants].sort((a, b) => a - b);
    expect(tries.filter((instant, k) => instant < avant + 20 * k - 5)).toEqual([]);
    const dizaines = tries.slice(10).map((instant, k) => instant - (tries[k] ?? 0));
    expect(Math.min(...dizaines)).toBeGreaterThan(100);
  });

  it("holds at most eight domains at once with Quad9, however many fail together", async () => {
    const { zone, liste } = monde(40);
    const base = new ResolveurSimule(zone, zoneDe);
    const enVol = new Map<string, number>();
    let maxDomaines = 0;
    const quad9: ClientDns = {
      id: "quad9",
      demander: async (nom, type) => {
        const domaine = zoneDe(nom);
        enVol.set(domaine, (enVol.get(domaine) ?? 0) + 1);
        maxDomaines = Math.max(maxDomaines, [...enVol.values()].filter((n) => n > 0).length);
        try {
          return await base.demander(nom, type);
        } finally {
          enVol.set(domaine, (enVol.get(domaine) ?? 1) - 1);
        }
      },
      fermer: () => {},
    };
    // 512 domains in flight at the collection's resolver, all failing: they all want Quad9 at once.
    const r = await collecter(liste, new ResolveurSimule(zone, zoneDe, pannesDe(tous(40))), {
      ...OPTIONS(fausseHorloge(), 0.99),
      repli: quad9,
      // A queue long enough for every domain (the queue's own bound has its test below).
      repliFile: 1_000,
    });
    expect(r.repli.zones).toBe(40);
    expect(maxDomaines).toBeGreaterThan(1);
    expect(maxDomaines).toBeLessThanOrEqual(REPLI_EN_VOL);
  });

  it("never replaces a zone Quad9 answered with a failure of an attempt of the collection's resolver", async () => {
    // The collection's resolver fails the zone, and the SPF lookup too (the domain is asked again by the attempts): its
    // second failure never takes Quad9's answer away.
    const { zone, liste } = monde(1);
    const knot = new ResolveurSimule(zone, zoneDe, new Set([...pannesDe([0]), "spf.hebergeur.example"]));
    const quad9 = new ResolveurSimule(zone, zoneDe);
    const r = await collecter(liste, knot, { ...OPTIONS(fausseHorloge()), ...enOrdre, repli: quad9 });
    expect(r.essais.get("p0.example")).toBe(3);
    expect(r.domaines.get("p0.example")).toMatchObject({ etat: "ok", chemin: "quad9" });
  });

  it("lets an attempt that succeeds take over (the collection's own path is the first)", async () => {
    const { zone, liste } = monde(1);
    const pannes = new Set([...pannesDe([0]), "spf.hebergeur.example"]);
    const knot = new ResolveurSimule(zone, zoneDe, pannes);
    const quad9 = new ResolveurSimule(zone, zoneDe);
    const r = await collecter(liste, knot, {
      ...OPTIONS(fausseHorloge()),
      ...enOrdre,
      repli: quad9,
      // The collection's resolver recovers before the first attempt.
      suivi: (l) => {
        if (l.startsWith("reprise 1 dans")) pannes.clear();
      },
    });
    const z = r.domaines.get("p0.example");
    expect(z).toMatchObject({ etat: "ok", mxEtat: "ok" });
    expect(z).not.toHaveProperty("chemin");
    expect(r.spf.get("p0.example")?.statut).toBe("lu");
  });

  it("works without any fallback exactly as before (every other option unchanged)", async () => {
    const { zone, liste } = monde(5);
    const r = await collecter(liste, new ResolveurSimule(zone, zoneDe), { ...OPTIONS(fausseHorloge()), ...enOrdre });
    expect(r.repli).toEqual({
      domaines: 0,
      zones: 0,
      noms: 0,
      sansReponse: 0,
      suspensions: 0,
      refus: { budget: 0, file: 0 },
    });
    expect(r.noms.size).toBe(5);
  });

  it("is the collection's one Quad9 client, at its 2 questions a second, shared with the controls and the confirmations", () => {
    const source = readFileSync("pipeline/cli/collecter.ts", "utf8");
    // One client of Quad9, paced at 2 a second: the controls, the confirmations and the fallback all ask through it,
    // so that everything the collection asks Quad9 shares one pace (docs/sources.md, card 13).
    expect(source.split('new ClientUdp("quad9"')).toHaveLength(2);
    expect(source).toContain('const quad9 = new ClientCadence(new ClientUdp("quad9", o.controle, 53, 8_000), 2);');
    expect(source).toContain("repli: quad9,");
  });

  it("is spent after its budget: a path broken for 30 % of 3 000 domains still stops the day in time, and the controls keep their share", async () => {
    // The collection's own path loses 3 domains in 10; Quad9 answers every question. The budget is 200 domains here
    // (800 in production): once it is spent the failures are counted at once, the stop is decided, and nothing waits for
    // Quad9 for hours (900 failing domains, 7 questions each, at 2 a second: 52 minutes of Quad9 alone).
    const n = 3_000;
    const { zone, liste } = monde(n);
    const knot = new ResolveurSimule(zone, zoneDe, pannesDe(tous(n).filter((i) => i % 10 < 3)));
    const quad9 = new ResolveurSimule(zone, zoneDe);
    const lignes: string[] = [];
    const fin = Date.now() + 60_000;
    const r = await collecter(liste, knot, {
      ...OPTIONS(fausseHorloge()),
      arret: { fenetre: 100, part: 0.15, pauseMs: 60_000, depassements: 3, pausesMax: 3 },
      // 20 domains in flight and the list's order kept: the window sees the 3 failures in 10 as they come.
      enVol: 20,
      aleatoire: () => 0.999_999,
      finPremierePasse: fin,
      repli: quad9,
      repliDomaines: 200,
      suivi: (l) => lignes.push(l),
    });
    expect(r.repli.domaines).toBeLessThanOrEqual(200);
    expect(r.repli.refus.budget).toBeGreaterThan(0);
    expect(lignes.filter((l) => l.startsWith("repli par Quad9 : le budget de 200 domaines"))).toHaveLength(1);
    // The stop is decided by the first pass itself, long before its deadline, and no domain was left unmeasured for it.
    expect(r.arret).toMatch(/^arrêt d'urgence après/);
    expect(r.premierePasseCoupee).toBe(0);
    expect(Date.now()).toBeLessThan(fin);
    // Quad9 was asked for the admitted domains only: seven questions at most each (the controls keep the rest).
    expect(quad9.questions.length).toBeLessThanOrEqual(7 * 200);
    // The figures of production: the budget's questions and the controls' fit in a half's first pass at 2 a second.
    const questionsParMoitie = 2 * 130 * 60;
    const controlesParMoitie = (5_418 * 2 + 2_012) / 2;
    expect(REPLI_DOMAINES * 7 + controlesParMoitie).toBeLessThan(questionsParMoitie);
    // A queue of REPLI_FILE and the places: 84 seconds at most between a domain's arrival and the end of its turn.
    expect(((REPLI_FILE + REPLI_EN_VOL) * 7) / 2).toBeLessThan(90);
  });

  it("counts at once the domain that finds the queue full, and answers the others", async () => {
    const { zone, liste } = monde(60);
    const knot = new ResolveurSimule(zone, zoneDe, pannesDe(tous(60)));
    const r = await collecter(liste, knot, {
      ...OPTIONS(fausseHorloge(), 0.99),
      repli: new ResolveurSimule(zone, zoneDe),
      repliFile: 5,
    });
    // 512 domains' places at once: eight take a place, five wait, the others are counted at once.
    expect(r.repli.refus.file).toBeGreaterThan(0);
    expect(r.repli.domaines + r.repli.refus.file + r.repli.refus.budget).toBe(60);
    expect(r.repli.zones).toBe(r.repli.domaines);
  });

  it("announces a rescued domain's hosts to the controls twice without asking them twice, and never after their end", async () => {
    // collecter.ts gives `apresDomaine` the hosts of each zone; a rescued domain is announced twice (its failed zone,
    // then Quad9's): the controls' queue asks each host once, and what comes after its end is never asked.
    const { zone, liste } = monde(1);
    const demandes: string[] = [];
    const quad9: ClientDns = {
      id: "quad9",
      demander: async (nom) => {
        demandes.push(nom);
        return { code: "NOERROR", ad: false, reponses: [], duree: 1 };
      },
      fermer: () => {},
    };
    const controle = new ControleEnContinu(quad9, 2);
    const annonces: string[][] = [];
    await collecter(liste, new ResolveurSimule(zone, zoneDe, pannesDe([0])), {
      ...OPTIONS(fausseHorloge()),
      ...enOrdre,
      repli: new ResolveurSimule(zone, zoneDe),
      apresDomaine: (_domaine, z) => {
        const hotes = [...z.ns, ...z.mx.map((m) => m.hote)];
        annonces.push(hotes);
        controle.ajouter(hotes);
      },
    });
    // Announced twice: the failed zone (no host), then Quad9's (its name server and its mail exchanger).
    expect(annonces).toEqual([[], ["ns.hebergeur.example", "mx.hebergeur.example"]]);
    const fini = await controle.fermer();
    expect([...fini.noms.keys()].sort()).toEqual(["mx.hebergeur.example", "ns.hebergeur.example"]);
    const avant = demandes.length;
    // A late announcement (a rescue after the controls ended) is neither an error nor a question.
    controle.ajouter(["ns.hebergeur.example", "retard.hebergeur.example"]);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(demandes.length).toBe(avant);
    expect(demandes.filter((nom) => nom === "ns.hebergeur.example")).toHaveLength(2);
  });

  it("gives its place back before measuring a rescued domain's hosts by the collection's own resolver, however slow", async () => {
    // The path of the collection's resolver just failed: its answers about the hosts take seconds (a second here). The
    // domains Quad9 rescued measure them after giving their place back: the next failing domain never waits for them.
    const { zone, liste } = monde(12);
    const base = new ResolveurSimule(zone, zoneDe, pannesDe(tous(12)));
    const lent: ClientDns = {
      id: "knot",
      demander: async (nom, type) => {
        if (/^(ns|mx).hebergeur.example$/.test(nom)) await new Promise((fin) => setTimeout(fin, 1_000));
        return base.demander(nom, type);
      },
      fermer: () => {},
    };
    const rapide = new ResolveurSimule(zone, zoneDe);
    const premieres = new Map<string, number>();
    const quad9: ClientDns = {
      id: "quad9",
      demander: async (nom, type) => {
        const domaine = zoneDe(nom);
        if (!premieres.has(domaine)) premieres.set(domaine, performance.now());
        return rapide.demander(nom, type);
      },
      fermer: () => {},
    };
    // Twelve domains fail at once, and only eight places: with a place held during the hosts' measurement (two seconds),
    // the last four would wait for it.
    const r = await collecter(liste, lent, { ...OPTIONS(fausseHorloge(), 0.99), repli: quad9 });
    expect(r.repli.zones).toBe(12);
    expect(r.repli.refus).toEqual({ budget: 0, file: 0 });
    const instants = [...premieres.values()];
    expect(instants).toHaveLength(12);
    expect(Math.max(...instants) - Math.min(...instants)).toBeLessThan(600);
    // The hosts were measured all the same, by the collection's own resolver, after the places were given back.
    expect(r.hotes.get("ns.hebergeur.example")).toMatchObject({ etat: "ok" });
  });
});
