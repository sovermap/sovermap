// What changed last, read in the journal's days (lib/donnees/recents.ts): the last change among a group's domains, and the
// last day a domain came to an operator of a group or left them all. Made-up names (RFC 2606), no network.
import { describe, expect, it } from "vitest";
import type { Changement, Jour } from "@/lib/donnees/journal";
import {
  changeDExploitant,
  dernierChangement,
  dernierMouvement,
  relireAvec,
  type Signatures,
} from "@/lib/donnees/recents";

/** A change of one layer, from operators to operators, as the collection signs them. */
const change = (domaine: string, avant: string, apres: string, couche: Changement["couche"] = "adresses") => ({
  domaine,
  couche,
  avant: `France|false|${avant}|`,
  apres: `France|false|${apres}|`,
});
const jour = (date: string, ...changements: Changement[]): Jour => ({
  date,
  etatInitial: false,
  reglesChangees: false,
  changements,
});
/** The latest first, as they are read. */
const JOURS = [
  jour("2026-12-20", change("a.example", "alpha", "beta"), change("b.example", "alpha", "gamma")),
  jour("2026-12-12", change("c.example", "alpha,beta", "beta"), change("a.example", "delta", "alpha")),
  jour("2026-12-04", change("d.example", "", "alpha")),
];

const signature = (operateurs: string) => `France|false|${operateurs}|`;
/** The day's own record of a domain: the operators of its site, of its name servers and of its email. */
const record = (web: string, ns = "autre", courriel = "autre"): Signatures => ({
  adresses: signature(web),
  serveursDeNoms: signature(ns),
  messagerie: signature(courriel),
});
const AUJOURDHUI = new Map([
  ["a.example", record("beta")],
  ["b.example", record("gamma")],
  ["c.example", record("beta")],
  ["d.example", record("alpha")],
]);

describe("the last change of a group of domains", () => {
  const de = (jours: readonly Jour[], duJour: ReadonlyMap<string, Signatures>, ...domaines: string[]) =>
    dernierChangement(jours, duJour, (domaine) => domaines.includes(domaine));

  it("is the latest day that holds one, with those of the group only", () => {
    expect(de(JOURS, AUJOURDHUI, "a.example")).toEqual({
      date: "2026-12-20",
      changements: [change("a.example", "alpha", "beta")],
    });
    expect(de(JOURS, AUJOURDHUI, "c.example", "d.example")?.date).toBe("2026-12-12");
    expect(de(JOURS, AUJOURDHUI, "a.example", "b.example", "c.example")?.changements).toHaveLength(2);
  });

  it("is nothing for a group that no day touches, or that no change of operator touches", () => {
    expect(de(JOURS, AUJOURDHUI, "z.example")).toBeNull();
    expect(de([], AUJOURDHUI, "a.example")).toBeNull();
    expect(de(JOURS, AUJOURDHUI, "d.example")).toBeNull();
  });

  it("is never one that the day's records no longer show: the domain has moved again, and no day noted it", () => {
    const revenu = new Map([...AUJOURDHUI, ["a.example", record("alpha")] as const]);
    // The other domain of the same day holds; alone, the one that moved back says nothing, and its older change neither.
    expect(de(JOURS, revenu, "a.example", "b.example")?.changements).toEqual([change("b.example", "alpha", "gamma")]);
    expect(de(JOURS, revenu, "a.example")).toBeNull();
    // Another domain of the group, on an older day, holds.
    expect(de(JOURS, revenu, "a.example", "c.example")).toEqual({
      date: "2026-12-12",
      changements: [change("c.example", "alpha,beta", "beta")],
    });
    // One operator more, a record that says nothing, no record at all.
    for (const web of [signature("beta,gamma"), "nul", "echec"])
      expect(de(JOURS, new Map([["a.example", { ...record("beta"), adresses: web }]]), "a.example"), web).toBeNull();
    expect(de(JOURS, new Map(), "a.example")).toBeNull();
  });

  it("is read layer by layer, a network of no known company included", () => {
    const jours = [
      jour(
        "2026-12-20",
        change("a.example", "alpha", "beta"),
        change("a.example", "alpha", "beta,AS64500", "messagerie"),
      ),
    ];
    const duJour = new Map([["a.example", record("gamma", "autre", "AS64500;beta")]]);
    expect(de(jours, duJour, "a.example")?.changements.map((c) => c.couche)).toEqual(["messagerie"]);
  });
});

describe("a change of operator", () => {
  it("is one only when the operators before and after are known and differ", () => {
    expect(changeDExploitant(change("a.example", "alpha", "beta"))).toBe(true);
    expect(changeDExploitant(change("a.example", "alpha", "alpha,beta"))).toBe(true);
    // The same ones in another order or on another server, a server that fell silent, one that came back.
    expect(changeDExploitant(change("a.example", "alpha,beta", "beta,alpha"))).toBe(false);
    expect(changeDExploitant(change("a.example", "alpha;alpha", "alpha", "serveursDeNoms"))).toBe(false);
    expect(changeDExploitant(change("a.example", "alpha", ""))).toBe(false);
    expect(changeDExploitant(change("a.example", "", "alpha"))).toBe(false);
  });

  it("is none when the tables only name the same operator otherwise since that day", () => {
    const actuelle = (cle: string) => (cle === "ancienne" ? "nouvelle" : cle);
    const lu = relireAvec(
      jour(
        "2026-12-20",
        change("a.example", "ancienne", "nouvelle"),
        change("b.example", "alpha;ancienne,beta", "ancienne-bis", "serveursDeNoms"),
        { ...change("c.example", "", ""), avant: "echec", apres: "ancienne|false|alpha|ancienne" },
      ),
      actuelle,
    );
    expect(lu.changements.map((c) => [c.avant, c.apres])).toEqual([
      ["France|false|nouvelle|", "France|false|nouvelle|"],
      ["France|false|alpha;nouvelle,beta|", "France|false|ancienne-bis|"],
      ["echec", "ancienne|false|alpha|ancienne"],
    ]);
    expect(lu.changements.map(changeDExploitant)).toEqual([false, true, false]);
    // The day's record gives the new key, an older day the old one: the change still holds, and still counts.
    const jours = [relireAvec(jour("2026-12-20", change("a.example", "alpha", "ancienne")), actuelle)];
    const duJour = new Map([["a.example", record("nouvelle")]]);
    expect(dernierChangement(jours, duJour, () => true)?.date).toBe("2026-12-20");
    expect(dernierMouvement(jours, duJour, (cle) => cle === "nouvelle")).toEqual({
      date: "2026-12-20",
      arrives: 1,
      partis: 0,
    });
  });
});

describe("the last movement of an operator, or of a country's operators", () => {
  const de = (jours: readonly Jour[], duJour: ReadonlyMap<string, Signatures>, ...cles: string[]) =>
    dernierMouvement(jours, duJour, (cle) => cles.includes(cle));

  it("counts the domains that came and those that left, on the latest day with one", () => {
    expect(de(JOURS, AUJOURDHUI, "alpha")).toEqual({ date: "2026-12-20", arrives: 0, partis: 2 });
    expect(de(JOURS, AUJOURDHUI, "beta")).toEqual({ date: "2026-12-20", arrives: 1, partis: 0 });
    expect(de(JOURS, AUJOURDHUI, "delta")).toEqual({ date: "2026-12-12", arrives: 0, partis: 1 });
    expect(de(JOURS, AUJOURDHUI, "epsilon")).toBeNull();
  });

  it("is no movement when a domain only changes operators inside the group, or keeps one of them", () => {
    // Between them, alpha and beta lost b.example only: a.example went from one to the other.
    expect(de(JOURS, AUJOURDHUI, "alpha", "beta")).toEqual({ date: "2026-12-20", arrives: 0, partis: 1 });
    // c.example left alpha for beta, which already served it: nothing moved for both.
    expect(de(JOURS.slice(1), AUJOURDHUI, "beta")).toBeNull();
  });

  it("holds a domain for an operator's as long as one of its three layers is, moved that day or not", () => {
    const courriel = [jour("2026-12-20", change("a.example", "alpha", "beta", "messagerie"))];
    // Its site has never left alpha, and beta already served its name servers.
    const reste = new Map([["a.example", record("alpha", "beta", "beta")]]);
    expect(de(courriel, reste, "alpha")).toBeNull();
    expect(de(courriel, reste, "beta")).toBeNull();
    const parti = new Map([["a.example", record("gamma", "gamma", "beta")]]);
    expect(de(courriel, parti, "alpha")).toEqual({ date: "2026-12-20", arrives: 0, partis: 1 });
    expect(de(courriel, parti, "beta")).toEqual({ date: "2026-12-20", arrives: 1, partis: 0 });
  });

  it("walks the days back from the latest one: a layer that moved later is read as it was before", () => {
    const jours = [
      jour("2026-12-20", change("a.example", "alpha", "beta")),
      jour("2026-12-12", change("a.example", "gamma", "alpha", "messagerie")),
    ];
    const duJour = new Map([["a.example", record("beta", "autre", "alpha")]]);
    // On the 20th its site left alpha, which kept its email; on the 12th the email came to alpha, already its site's.
    expect(de(jours, duJour, "alpha")).toBeNull();
    expect(de(jours, duJour, "gamma")).toEqual({ date: "2026-12-12", arrives: 0, partis: 1 });
  });

  it("leaves out a movement that the days after it contradict: another one undid it, that no day noted", () => {
    const jours = [jour("2026-12-16", change("a.example", "alpha", "beta"), change("b.example", "alpha", "beta"))];
    const duJour = new Map([
      ["a.example", record("alpha")],
      ["b.example", record("beta")],
    ]);
    expect(de(jours, duJour, "beta")).toEqual({ date: "2026-12-16", arrives: 1, partis: 0 });
    expect(de(jours, duJour, "alpha")).toEqual({ date: "2026-12-16", arrives: 0, partis: 1 });
  });

  it("counts a domain once, and reads each server of a layer", () => {
    const deux = [
      jour(
        "2026-12-20",
        change("a.example", "alpha", "beta"),
        change("a.example", "alpha;alpha", "alpha;beta", "serveursDeNoms"),
        change("a.example", "gamma,alpha", "beta", "messagerie"),
      ),
    ];
    const duJour = new Map([["a.example", record("beta", "alpha;beta", "beta")]]);
    expect(de(deux, duJour, "beta")).toEqual({ date: "2026-12-20", arrives: 1, partis: 0 });
    // It left alpha for the site and the email, and keeps a name server there: it is still on alpha's page.
    expect(de(deux, duJour, "alpha")).toBeNull();
    expect(de(deux, duJour, "gamma")).toEqual({ date: "2026-12-20", arrives: 0, partis: 1 });
  });

  it("says nothing of a domain whose other layers cannot tell: a server without an operator, a failure, no record", () => {
    const jours = [jour("2026-12-20", change("a.example", "alpha", "beta"))];
    const reste = { serveursDeNoms: signature("autre"), messagerie: signature("autre") };
    for (const muette of ["echec", "nul", signature(""), signature("autre;")])
      expect(
        de(jours, new Map([["a.example", { ...reste, adresses: signature("beta"), messagerie: muette }]]), "alpha"),
        muette,
      ).toBeNull();
    expect(de(jours, new Map(), "alpha")).toBeNull();
    // A domain with no email, or whose name answers nothing, has no operator there: that much is known.
    for (const absente of ["absent", "nodata", "nxdomain"])
      expect(de(jours, new Map([["a.example", { ...record("beta"), messagerie: absente }]]), "alpha")).toEqual({
        date: "2026-12-20",
        arrives: 0,
        partis: 1,
      });
  });
});
