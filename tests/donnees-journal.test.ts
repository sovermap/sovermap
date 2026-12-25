// Tests of the journal's pages' data: a made-up state and days, documentation names (RFC 2606), no network.
import { describe, expect, it } from "vitest";
import { cheminJour, estJour, joursPrepares, joursPublies, lireJour, parCouche } from "@/lib/donnees/journal";
import type { EtatPublie } from "@/lib/donnees/lecture";

const SOMME = "a".repeat(64);

describe("the journal", () => {
  it("lists the published days, the latest first, and only real journal files", () => {
    const etat: EtatPublie = {
      date: "2026-11-23",
      statut: "preparation",
      jours: 3,
      sommes: {
        "journal/2026/11/2026-11-21.json": SOMME,
        "journal/2026/11/2026-11-23.json": SOMME,
        "journal/2026/11/2026-12-01.json": SOMME,
        "journal/2026/11/x.json": SOMME,
        "index/as.json": SOMME,
      },
      brut: {},
    };
    expect(joursPublies(etat)).toEqual(["2026-11-23", "2026-11-21"]);
    expect(cheminJour("2026-11-21")).toBe("journal/2026/11/2026-11-21.json");
    expect(estJour("2026-11-21")).toBe(true);
    expect(estJour("2026-13-45")).toBe(false);
    expect(estJour("../etat")).toBe(false);
  });

  it("prepares the days of the last published month and of the three before, whatever the length of the journal", () => {
    const publies = (debut: string, fin: string): EtatPublie => {
      const jours: string[] = [];
      for (let t = Date.parse(debut); t <= Date.parse(fin); t += 86_400_000)
        jours.push(new Date(t).toISOString().slice(0, 10));
      return {
        date: fin,
        statut: "publie",
        jours: jours.length,
        sommes: Object.fromEntries(jours.map((date) => [cheminJour(date), SOMME])),
        brut: {},
      } as EtatPublie;
    };
    // Every day so far, on the day this rule came.
    expect(joursPrepares(publies("2026-11-21", "2026-12-25"))).toHaveLength(35);
    // Across the turn of a year, and in a year of days: never more than four months.
    expect(joursPrepares(publies("2026-11-21", "2027-02-10")).at(-1)).toBe("2026-11-21");
    expect(joursPrepares(publies("2026-11-21", "2027-03-01")).at(-1)).toBe("2026-12-01");
    const unAn = publies("2026-11-21", "2027-12-31");
    expect(joursPrepares(unAn).at(0)).toBe("2027-12-31");
    expect(joursPrepares(unAn).at(-1)).toBe("2027-09-01");
    expect(joursPrepares(unAn)).toHaveLength(122);
    expect(joursPublies(unAn)).toHaveLength(406);
  });

  it("reads a day checked against its schema, and sorts its changes by layer then domain", () => {
    const jour = lireJour({
      date: "2026-11-23",
      etatInitial: false,
      reglesChangees: false,
      changements: [
        { domaine: "b.example", couche: "messagerie", avant: "A", apres: "B" },
        { domaine: "z.example", couche: "adresses", avant: "A", apres: "B" },
        { domaine: "a.example", couche: "adresses", avant: "A", apres: "C" },
      ],
    });
    expect(parCouche(jour?.changements ?? []).map(([c, l]) => [c, l.map((x) => x.domaine)])).toEqual([
      ["adresses", ["a.example", "z.example"]],
      ["messagerie", ["b.example"]],
    ]);
    expect(lireJour({ date: "2026-11-23", changements: "beaucoup" })).toBeNull();
  });
});
