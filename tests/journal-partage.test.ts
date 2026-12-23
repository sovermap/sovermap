// The days of the journal's page, split in two: a day with changes stays listed, a day whose file cannot
// be read never hides, the rest is folded.
import { describe, expect, it } from "vitest";
import { type Jour, partagerJours, sansListe } from "@/lib/donnees/journal";

const jour = (date: string, extra: Partial<Jour> = {}): { date: string; jour: Jour | null } => ({
  date,
  jour: { date, etatInitial: false, reglesChangees: false, changements: [], ...extra },
});
const changement = { domaine: "a.example", couche: "adresses", avant: "1", apres: "2" } as const;

describe("the days of the journal", () => {
  it("lists a day with changes, certain moves of a day of new rules included, and folds the rest", () => {
    const jours = [
      jour("2026-12-05", { changements: [changement] }),
      jour("2026-12-04"),
      jour("2026-12-03", { reglesChangees: true, certainsSeulement: true, changements: [changement] }),
      jour("2026-12-01", { reglesChangees: true, certainsSeulement: true }),
      jour("2026-12-02", { etatInitial: true, changements: [changement] }),
    ];
    const { avecChangements, autres } = partagerJours(jours);
    expect(avecChangements.map((j) => j.date)).toEqual(["2026-12-05", "2026-12-03"]);
    expect(autres.map((j) => j.date)).toEqual(["2026-12-04", "2026-12-01", "2026-12-02"]);
  });

  it("lists a day when the proofs moved the home page's figure, even without a certain move", () => {
    const jours = [
      jour("2026-12-03", { reglesChangees: true, certainsSeulement: true }),
      jour("2026-12-02", { reglesChangees: true, certainsSeulement: true }),
    ];
    const { avecChangements, autres } = partagerJours(jours, new Set(["2026-12-03"]));
    expect(avecChangements.map((j) => j.date)).toEqual(["2026-12-03"]);
    expect(autres.map((j) => j.date)).toEqual(["2026-12-02"]);
  });

  it("says why a day has no list: not compared, or compared with no certain move", () => {
    const de = (extra: Partial<Jour>) => sansListe(jour("2026-12-05", extra).jour as Jour);
    expect(de({ etatInitial: true })).toBe("etatInitial");
    expect(de({ reglesChangees: true })).toBe("reglesChangees");
    expect(de({ reglesChangees: true, certainsSeulement: true })).toBe("aucunDemenagement");
    expect(de({ reglesChangees: true, certainsSeulement: true, changements: [changement] })).toBeNull();
    expect(de({})).toBeNull();
  });

  it("never folds a day whose file cannot be read", () => {
    const { avecChangements, autres } = partagerJours([{ date: "2026-12-06", jour: null }, jour("2026-12-04")]);
    expect(avecChangements.map((j) => j.date)).toEqual(["2026-12-06"]);
    expect(autres.map((j) => j.date)).toEqual(["2026-12-04"]);
  });

  it("keeps the order of the days it is given, and loses none", () => {
    const jours = ["2026-12-09", "2026-12-08", "2026-12-07"].map((d, i) =>
      i === 1 ? jour(d, { changements: [changement] }) : jour(d),
    );
    const { avecChangements, autres } = partagerJours(jours);
    expect(avecChangements.length + autres.length).toBe(jours.length);
    expect(autres.map((j) => j.date)).toEqual(["2026-12-09", "2026-12-07"]);
  });
});
