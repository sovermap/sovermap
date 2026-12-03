// The list of the days published (pipeline/collectes.ts): read back with care, today's day put in, 60 days kept.
import { describe, expect, it } from "vitest";
import { AMORCE, JOURS_GARDES, joursDeCollecte, lireJoursCollecte } from "./collectes";

const jour = (date: string) => ({
  date,
  debut: `${date}T04:00:00.000Z`,
  fin: `${date}T08:10:00.000Z`,
  dureeMinutes: 250,
});

describe("the days the collection published", () => {
  it("starts from the days of the data branch's history when the state holds no list yet", () => {
    const liste = joursDeCollecte(undefined, jour("2026-12-04"));
    expect(liste).toHaveLength(AMORCE.length + 1);
    expect(liste[0]?.date).toBe("2026-11-21");
    expect(liste.at(-1)?.date).toBe("2026-12-04");
    // The days in between were not published: they are not in the list (the page shows them as such).
    expect(liste.map((j) => j.date)).not.toContain("2026-11-26");
    expect(liste.map((j) => j.date)).not.toContain("2026-11-29");
  });

  it("puts today's day in the published list, replaces a day already there, and keeps the days sorted", () => {
    const publiees = [jour("2026-12-02"), jour("2026-12-01")];
    const liste = joursDeCollecte(publiees, { ...jour("2026-12-02"), dureeMinutes: 99 });
    expect(liste.map((j) => j.date)).toEqual(["2026-12-01", "2026-12-02"]);
    expect(liste.at(-1)?.dureeMinutes).toBe(99);
    expect(joursDeCollecte(publiees, jour("2026-12-04")).map((j) => j.date)).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-04",
    ]);
  });

  it("keeps the last 60 days", () => {
    // 70 distinct days from September on, then December 10th.
    const dates = Array.from({ length: 70 }, (_, i) => new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10));
    const liste = joursDeCollecte(dates.map(jour), jour("2026-12-10"));
    expect(liste).toHaveLength(JOURS_GARDES);
    expect(liste.at(-1)?.date).toBe("2026-12-10");
    expect(liste[0]?.date).toBe(dates[11]); // 71 days in all: the 11 oldest are dropped
  });

  it("leaves out every entry that is not well formed: the published state is an outside input", () => {
    const sale = [
      jour("2026-12-01"),
      null,
      "texte",
      { date: "2026-12-02" },
      { ...jour("2026-12-03"), fin: "demain" },
      { ...jour("2026-12-03"), dureeMinutes: -1 },
      { ...jour("2026-12-03"), dureeMinutes: "250" },
      { ...jour("12/03/2026") },
      { ...jour("2026-12-05"), debut: "2026-13-45T00:00:00Z" },
    ];
    expect(lireJoursCollecte(sale).map((j) => j.date)).toEqual(["2026-12-01"]);
    expect(lireJoursCollecte({ pas: "une liste" })).toEqual([]);
    // A published list that holds nothing readable is a list: it is not replaced by the history's days.
    expect(joursDeCollecte([], jour("2026-12-04")).map((j) => j.date)).toEqual(["2026-12-04"]);
  });

  it("holds ten days of history, each coherent (the end is after the start, the duration is the difference)", () => {
    expect(AMORCE).toHaveLength(10);
    for (const j of AMORCE) {
      const ecart = (Date.parse(j.fin) - Date.parse(j.debut)) / 60_000;
      expect(Math.abs(ecart - j.dureeMinutes), j.date).toBeLessThan(1);
      expect(j.debut.slice(0, 10), j.date).toBe(j.date);
    }
  });
});
