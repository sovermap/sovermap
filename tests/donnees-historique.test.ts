// Tests of the figures' history (the time slider): made-up days, no network.
import { describe, expect, it } from "vitest";
import {
  effetsDesPreuves,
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

describe("the figures' history", () => {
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

describe("the days when the proofs moved the figure", () => {
  /** A day of 1,000 sites, `confirmes` of them counted; `preuves`: those that the proofs alone took in, then out. */
  const jour = (date: string, confirmes: number, preuves?: [gagnes: number, perdus: number]) => ({
    date,
    methode: "0.7",
    reglesChangees: false,
    chiffreTitre: { ...figure, auMoinsPourcent: confirmes / 10, domaines: 1000 },
    ...(preuves === undefined ? {} : { parLesPreuves: { gagnes: preuves[0], perdus: preuves[1] } }),
  });
  const effets = (...jours: unknown[]) => effetsDesPreuves({ jours });

  it("are given with the two published figures and the sites that came in less those that left, up or down", () => {
    expect(effets(jour("2026-12-23", 114), jour("2026-12-24", 152, [39, 2]))).toEqual([
      { date: "2026-12-24", avant: 11.4, apres: 15.2, sites: 37 },
    ]);
    expect(effets(jour("2026-12-23", 150), jour("2026-12-24", 140, [1, 8]))).toEqual([
      { date: "2026-12-24", avant: 15, apres: 14, sites: 7 },
    ]);
    // Days without a publication in between: the count is made between the two published states, whatever their dates.
    expect(effets(jour("2026-12-20", 114), jour("2026-12-24", 150, [36, 0]))).toHaveLength(1);
  });

  it("are not those that the proofs did not move, or not for the most part", () => {
    const de = (confirmes: number, preuves?: [number, number]) =>
      effets(jour("2026-12-23", 114), jour("2026-12-24", confirmes, preuves));
    // Nothing counted; one site; the proofs the other way; less than half of the move; a figure that stays where it was.
    expect(de(150)).toEqual([]);
    expect(de(115, [1, 0])).toEqual([]);
    expect(de(110, [6, 0])).toEqual([]);
    expect(de(150, [17, 0])).toEqual([]);
    expect(de(114, [6, 0])).toEqual([]);
    // As many in as out; no day before.
    expect(de(120, [8, 8])).toEqual([]);
    expect(effets(jour("2026-12-24", 150, [36, 0]))).toEqual([]);
    expect(effetsDesPreuves(null)).toEqual([]);
  });

  it("are none when the published file does not count them, or not in its own form", () => {
    for (const parLesPreuves of [undefined, null, "36", { gagnes: 36 }, { gagnes: 36, perdus: -1 }])
      expect(
        effets(jour("2026-12-23", 114), { ...jour("2026-12-24", 150), reglesChangees: true, parLesPreuves }),
      ).toEqual([]);
  });
});

describe("the replayed days", () => {
  const regles: RegleDuJour = {
    cdn: "0.2",
    as: "0.4",
    societes: "0.15",
    methode: "0.5",
    fournisseurs: [],
    relecture: [],
  };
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
    expect(
      reglesDeLEtat({ versions: { regles: { ...regles, fournisseurs: ["64500:b", "64496:a"] } } })?.fournisseurs,
    ).toEqual(["64496:a", "64500:b"]);
    expect(reglesDeLEtat({ versions: { regles: { ...regles, fournisseurs: "64496:a" } } })).toBeNull();
    // The marks of the weekly re-reading: none on the days before it existed, sorted, and nothing when one is not a mark.
    const { relecture, ...sansMarques } = regles;
    expect(reglesDeLEtat({ versions: { regles: sansMarques } })).toEqual({ ...sansMarques, relecture });
    const marques = ["-ripe:as64497", "+as:64496:gleif:gleif:00000000000000000001", "-ripe:as64496"];
    expect(reglesDeLEtat({ versions: { regles: { ...regles, relecture: marques } } })?.relecture).toEqual(
      marques.toSorted(),
    );
    for (const illisible of ["-ripe:as64496", ["ripe:as64496"], [7]])
      expect(reglesDeLEtat({ versions: { regles: { ...regles, relecture: illisible } } })).toBeNull();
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
    const relecture = ["-ripe:as64496"];
    expect(lireRejeu(fichier([jour("2026-12-02", 4.1)], [], { relecture }))?.regles).toEqual({ ...regles, relecture });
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
      { ...regles, relecture: ["-ripe:as64496"] },
    ]) {
      expect(serieAvecRejeu(mesuree, rejeu, autres)).toBe(mesuree);
    }
    expect(serieAvecRejeu(mesuree, rejeu, null)).toBe(mesuree);
    expect(serieAvecRejeu(mesuree, null, regles)).toBe(mesuree);
    expect(serieAvecRejeu(mesuree, lireRejeu(fichier([])), regles)).toBe(mesuree);
  });
});
