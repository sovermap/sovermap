// The comparable series of the figure's history: days measured with the same rules, nothing filled in.
import { describe, expect, it } from "vitest";
import { ecartDe, joursEntre, lireSerie } from "@/lib/donnees/historique";

const figure = (auMoins: number) => ({
  auMoinsPourcent: auMoins,
  probablePourcent: 6,
  nonDeterminePourcent: 6,
  mereNonTrouveePourcent: 15,
  domaines: 1475,
});
const jour = (date: string, auMoins: number, methode = "0.4", reglesChangees = false) => ({
  date,
  methode,
  reglesChangees,
  chiffreTitre: figure(auMoins),
});

describe("lireSerie", () => {
  it("garde tous les jours d'une histoire recalculée, et dit que d'autres ont été écartés", () => {
    const s = lireSerie({ jours: [jour("2026-12-02", 10.7), jour("2026-12-04", 10.5)], exclus: [{ date: "2026-12-01" }] });
    expect(s.jours.map((j) => j.date)).toEqual(["2026-12-02", "2026-12-04"]);
    expect(s.ecartes).toBe(true);
  });
  it("ne dit rien d'écarté quand rien ne l'a été", () => {
    expect(lireSerie({ jours: [jour("2026-12-02", 10.7), jour("2026-12-04", 10.5)] }).ecartes).toBe(false);
    expect(lireSerie({ jours: [jour("2026-12-02", 10.7)], exclus: [] }).ecartes).toBe(false);
  });
  it("repart du dernier jour de règles nouvelles : les jours d'avant n'ont pas été mesurés pareil", () => {
    const s = lireSerie({
      jours: [jour("2026-11-27", 10.4, "0.3.2", true), jour("2026-11-28", 10.4, "0.3.2"), jour("2026-12-01", 9.9, "0.3.3", true), jour("2026-12-02", 10.7, "0.3.3")],
    });
    expect(s.jours.map((j) => j.date)).toEqual(["2026-12-01", "2026-12-02"]);
    expect(s.ecartes).toBe(true);
  });
  it("repart aussi d'un changement de numéro de méthode, même sans règles marquées", () => {
    const s = lireSerie({ jours: [jour("2026-11-28", 10.4, "0.3.2"), jour("2026-11-30", 10.4, "0.3.3")] });
    expect(s.jours.map((j) => j.date)).toEqual(["2026-11-30"]);
  });
  it("ne comble aucun jour et lit en date, quel que soit l'ordre du fichier", () => {
    const s = lireSerie({ jours: [jour("2026-12-04", 10.5), jour("2026-12-02", 10.7)] });
    expect(s.jours.map((j) => j.date)).toEqual(["2026-12-02", "2026-12-04"]);
  });
  it("un fichier absent ou mal formé donne une série vide", () => {
    expect(lireSerie(null)).toEqual({ jours: [], ecartes: false });
    expect(lireSerie({ jours: "x" })).toEqual({ jours: [], ecartes: false });
    expect(lireSerie({ jours: [{ date: "pas un jour" }] }).jours).toEqual([]);
  });
});

describe("ecartDe", () => {
  it("donne le départ, l'arrivée, l'écart au dixième et les jours du calendrier entre les deux", () => {
    const e = ecartDe(lireSerie({ jours: [jour("2026-12-02", 10.7), jour("2026-12-04", 10.5)] }).jours);
    expect(e).toMatchObject({ points: -0.2, jours: 2, nombre: 2 });
    expect(e?.depart.date).toBe("2026-12-02");
  });
  it("n'invente pas un bruit de virgule flottante", () => {
    expect(ecartDe([jour("2026-12-02", 10.1), jour("2026-12-03", 10.4)].map((j) => ({ ...j })))?.points).toBe(0.3);
  });
  it("rien avant deux jours", () => {
    expect(ecartDe([])).toBeNull();
    expect(ecartDe([jour("2026-12-04", 10.5)])).toBeNull();
  });
});

describe("joursEntre", () => {
  it("compte les jours du calendrier, d'un mois à l'autre", () => {
    expect(joursEntre("2026-11-28", "2026-12-02")).toBe(4);
    expect(joursEntre("2026-12-04", "2026-12-04")).toBe(0);
  });
});
