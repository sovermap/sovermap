// The days of the journal's page, split in two (chantier 6, E.3): a day with changes stays listed, a day whose file cannot
// be read never hides, the rest is folded.
import { describe, expect, it } from "vitest";
import { type Jour, partagerJours } from "@/lib/donnees/journal";

const jour = (date: string, extra: Partial<Jour> = {}): { date: string; jour: Jour | null } => ({
  date,
  jour: { date, etatInitial: false, reglesChangees: false, changements: [], ...extra },
});
const changement = { domaine: "a.example", couche: "adresses", avant: "1", apres: "2" } as const;

describe("the days of the journal", () => {
  it("lists a day with changes, folds the first day, a day of new rules and a day with no change", () => {
    const jours = [
      jour("2026-12-05", { changements: [changement] }),
      jour("2026-12-04"),
      jour("2026-12-03", { reglesChangees: true, changements: [changement] }),
      jour("2026-12-02", { etatInitial: true, changements: [changement] }),
    ];
    const { avecChangements, autres } = partagerJours(jours);
    expect(avecChangements.map((j) => j.date)).toEqual(["2026-12-05"]);
    expect(autres.map((j) => j.date)).toEqual(["2026-12-04", "2026-12-03", "2026-12-02"]);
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
