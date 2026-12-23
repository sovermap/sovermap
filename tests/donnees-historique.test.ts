// Tests of the figures' history (D.2, the time slider): made-up days, no network.
import { describe, expect, it } from "vitest";
import {
  lireHistorique,
  lireRejeu,
  lireSerie,
  reglesDeLEtat,
  type RegleDuJour,
  serieAvecRejeu,
} from "@/lib/donnees/historique";

const figure = {
  auMoinsPourcent: 5.3,
  probablePourcent: 2.1,
  nonDeterminePourcent: 41.4,
  domaines: 1424,
  perimetre: "État",
};

describe("the figures' history (D.2)", () => {
  it("reads the published days in date order, leaving out what is not a day", () => {
    const jours = lireHistorique({
      jours: [
        {
          date: "2026-11-22",
          methode: "0.2.2",
          reglesChangees: true,
          chiffreTitre: { ...figure, auMoinsPourcent: 5.1 },
        },
        { date: "2026-11-21", methode: "0.2.1", reglesChangees: false, chiffreTitre: figure },
        {
          date: "2026-11-23",
          methode: "0.2.3",
          reglesChangees: false,
          chiffreTitre: { ...figure, auMoinsPourcent: 140 },
        },
        { date: "hier", methode: "x", chiffreTitre: figure },
      ],
    });
    expect(jours.map((j) => [j.date, j.reglesChangees, j.chiffreTitre.auMoinsPourcent])).toEqual([
      ["2026-11-21", false, 5.3],
      ["2026-11-22", true, 5.1],
    ]);
    expect(lireHistorique(null)).toEqual([]);
    expect(lireHistorique({ jours: "beaucoup" })).toEqual([]);
  });
});

describe("the replayed days (K.2)", () => {
  const regles: RegleDuJour = { cdn: "0.2", as: "0.4", societes: "0.15", methode: "0.5", fournisseurs: [] };
  const jour = (date: string, pourcent: number, plus: Record<string, unknown> = {}) => ({
    date,
    methode: "0.5",
    reglesChangees: false,
    chiffreTitre: { ...figure, auMoinsPourcent: pourcent },
    ...plus,
  });
  const fichier = (jours: unknown[], exclus: unknown[] = [], autres: Record<string, unknown> = {}) => ({
    methode: "0.5",
    referentiels: { cdn: "0.2", as: "0.4", societes: "0.15" },
    jours,
    exclus,
    ...autres,
  });

  it("reads the rules of a state, and nothing when it does not say them all", () => {
    expect(reglesDeLEtat({ versions: { regles: { ...regles, iptoasn: "2026-11-20" } } })).toEqual(regles);
    const { fournisseurs, ...sansLiens } = regles;
    expect(reglesDeLEtat({ versions: { regles: sansLiens } })).toEqual({ ...sansLiens, fournisseurs });
    expect(reglesDeLEtat({ versions: { regles: { ...regles, fournisseurs: ["64500:b", "64496:a"] } } })?.fournisseurs).toEqual(["64496:a", "64500:b"]);
    expect(reglesDeLEtat({ versions: { regles: { ...regles, fournisseurs: "64496:a" } } })).toBeNull();
    expect(reglesDeLEtat({ versions: { regles: { cdn: "0.2", as: "0.4" } } })).toBeNull();
    expect(reglesDeLEtat({ versions: null })).toBeNull();
    expect(reglesDeLEtat(null)).toBeNull();
  });

  it("reads the replayed file: its rules, its days marked as replayed, the days it could not replay", () => {
    const lu = lireRejeu(
      fichier([jour("2026-12-02", 4.1), jour("2026-12-03", 4.3)], [{ date: "2026-12-01", pourquoi: "x" }]),
    );
    expect(lu?.regles).toEqual(regles);
    expect(lu?.jours.map((j) => [j.date, j.rejoue, j.reglesChangees])).toEqual([
      ["2026-12-02", true, false],
      ["2026-12-03", true, false],
    ]);
    expect(lu?.exclus).toEqual(["2026-12-01"]);
    expect(lireRejeu(null)).toBeNull();
    expect(lireRejeu({ jours: [jour("2026-12-02", 4.1)] })).toBeNull();
  });

  it("puts the replayed days before the measured ones, and a measured day wins on its date", () => {
    const mesuree = lireSerie({ jours: [jour("2026-12-05", 4.0, { reglesChangees: true }), jour("2026-12-06", 4.2)] });
    const rejeu = lireRejeu(fichier([jour("2026-12-03", 3.9), jour("2026-12-04", 4.1), jour("2026-12-05", 9.9)]));
    const s = serieAvecRejeu(mesuree, rejeu, regles);
    expect(s.jours.map((j) => [j.date, j.chiffreTitre.auMoinsPourcent, j.rejoue === true])).toEqual([
      ["2026-12-03", 3.9, true],
      ["2026-12-04", 4.1, true],
      ["2026-12-05", 4.0, false],
      ["2026-12-06", 4.2, false],
    ]);
    expect(s.rejoues).toEqual({ nombre: 2, premier: "2026-12-03", dernier: "2026-12-04" });
    expect(s.ecartes).toBe(false);
    expect(s.autres).toBe(false);
  });

  it("names the days that could not be replayed, before the first one or after it", () => {
    const rejeu = lireRejeu(fichier([jour("2026-12-03", 3.9)], [{ date: "2026-12-01" }, { date: "2026-12-04" }]));
    const s = serieAvecRejeu({ jours: [], ecartes: false, autres: false }, rejeu, regles);
    expect([s.ecartes, s.autres]).toEqual([true, true]);
  });

  it("leaves the replay out when it was made with other rules than the state's, or when there is none", () => {
    const mesuree = lireSerie({ jours: [jour("2026-12-06", 4.2)] });
    const rejeu = lireRejeu(fichier([jour("2026-12-03", 3.9)]));
    for (const autres of [
      { ...regles, societes: "0.16" },
      { ...regles, methode: "0.6" },
      { ...regles, cdn: "0.3" },
      { ...regles, as: "0.5" },
      { ...regles, fournisseurs: ["64496:plages-exemple"] },
    ]) {
      expect(serieAvecRejeu(mesuree, rejeu, autres)).toBe(mesuree);
    }
    expect(serieAvecRejeu(mesuree, rejeu, null)).toBe(mesuree);
    expect(serieAvecRejeu(mesuree, null, regles)).toBe(mesuree);
    expect(serieAvecRejeu(mesuree, lireRejeu(fichier([])), regles)).toBe(mesuree);
  });
});
