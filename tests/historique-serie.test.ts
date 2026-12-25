// The comparable series of the figure's history: days measured with the same rules, nothing filled in.
import { describe, expect, it } from "vitest";
import { estJourDuCalendrier, joursEntre, lireHistorique, lireSerie } from "@/lib/donnees/historique";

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
    const s = lireSerie({
      jours: [jour("2026-12-02", 10.7), jour("2026-12-04", 10.5)],
      exclus: [{ date: "2026-12-01" }],
    });
    expect(s.jours.map((j) => j.date)).toEqual(["2026-12-02", "2026-12-04"]);
    expect(s.ecartes).toBe(true);
  });
  it("distingue les jours écartés avant le premier de ceux écartés après lui : la phrase ne date que les premiers", () => {
    const jours = [jour("2026-12-02", 10.7), jour("2026-12-04", 10.5)];
    // The 03/12 is left out, between the two days kept: nothing is left out before the first.
    const entre = lireSerie({ jours, exclus: [{ date: "2026-12-03" }] });
    expect(entre.ecartes).toBe(false);
    expect(entre.autres).toBe(true);
    // The 01/12 is left out before the first: the sentence may date it.
    const avant = lireSerie({ jours, exclus: [{ date: "2026-12-01" }] });
    expect([avant.ecartes, avant.autres]).toEqual([true, false]);
    // Both, and a day after the last one.
    const les2 = lireSerie({ jours, exclus: [{ date: "2026-12-01" }, { date: "2026-12-05" }] });
    expect([les2.ecartes, les2.autres]).toEqual([true, true]);
    // An undated entry cannot be placed: the sentence does not date.
    const sans = lireSerie({ jours, exclus: [{ pourquoi: "?" }, { date: "2026-13-45" }] });
    expect([sans.ecartes, sans.autres]).toEqual([false, true]);
    // A day that is also kept is no exclusion.
    expect(lireSerie({ jours, exclus: [{ date: "2026-12-02" }] })).toMatchObject({ ecartes: false, autres: false });
  });
  it("ne dit rien d'écarté quand rien ne l'a été", () => {
    expect(lireSerie({ jours: [jour("2026-12-02", 10.7), jour("2026-12-04", 10.5)] }).ecartes).toBe(false);
    expect(lireSerie({ jours: [jour("2026-12-02", 10.7)], exclus: [] }).ecartes).toBe(false);
  });
  it("repart du dernier jour de règles nouvelles : les jours d'avant n'ont pas été mesurés pareil", () => {
    const s = lireSerie({
      jours: [
        jour("2026-11-27", 10.4, "0.3.2", true),
        jour("2026-11-28", 10.4, "0.3.2"),
        jour("2026-12-01", 9.9, "0.3.3", true),
        jour("2026-12-02", 10.7, "0.3.3"),
      ],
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
  it("avec le fichier publié aujourd'hui : un seul jour comparable, le 04/12 (règles nouvelles ce jour-là)", () => {
    const publie = {
      jours: [
        jour("2026-11-30", 10.4, "0.3.2", true),
        jour("2026-12-01", 9.9, "0.3.3", true),
        jour("2026-12-02", 10.7, "0.3.3", true),
        jour("2026-12-04", 10.5, "0.3.3", true),
      ],
    };
    const s = lireSerie(publie);
    expect(s.jours.map((j) => j.date)).toEqual(["2026-12-04"]);
    expect(s.ecartes).toBe(true);
  });
  it("demain, la collecte de la 0.4.1 marque des règles nouvelles : la série repart de ce jour, puis grandit", () => {
    const base = [jour("2026-12-02", 10.7, "0.3.3", true), jour("2026-12-04", 10.5, "0.3.3", true)];
    const lendemain = [...base, jour("2026-12-05", 10.4, "0.4.1", true)];
    expect(lireSerie({ jours: lendemain }).jours.map((j) => j.date)).toEqual(["2026-12-05"]);
    // The day after, no new rules: two comparable days, the first of them the day the rules began.
    const surlendemain = [...lendemain, jour("2026-12-06", 10.3, "0.4.1")];
    const s = lireSerie({ jours: surlendemain });
    expect(s.jours.map((j) => j.date)).toEqual(["2026-12-05", "2026-12-06"]);
    expect(s.ecartes).toBe(true);
    // And ninety days later, still from that first day.
    const longue = [
      ...surlendemain,
      ...Array.from({ length: 88 }, (_, i) =>
        jour(new Date(Date.UTC(2026, 11, 7 + i)).toISOString().slice(0, 10), 10.3, "0.4.1"),
      ),
    ];
    expect(lireSerie({ jours: longue }).jours).toHaveLength(90);
  });
  it("un fichier absent ou mal formé donne une série vide", () => {
    expect(lireSerie(null)).toEqual({ jours: [], ecartes: false, autres: false });
    expect(lireSerie({ jours: "x" })).toEqual({ jours: [], ecartes: false, autres: false });
    expect(lireSerie({ jours: [{ date: "pas un jour" }] }).jours).toEqual([]);
  });
});

describe("lireHistorique : la frontière", () => {
  it("rejette une date qui n'est pas un jour du calendrier, sans perdre les autres jours", () => {
    const l = lireHistorique({
      jours: [jour("2026-12-02", 10.7), jour("2026-13-45", 1), jour("2026-02-30", 2), jour("2026-12-04", 10.5)],
    });
    expect(l.map((j) => j.date)).toEqual(["2026-12-02", "2026-12-04"]);
    // The series is not lost, and no distance between days is NaN.
    const s = lireSerie({ jours: [jour("2026-12-02", 10.7), jour("2026-13-45", 1), jour("2026-12-04", 10.5)] });
    expect(s.jours).toHaveLength(2);
    expect(joursEntre(s.jours[0]?.date ?? "", s.jours[1]?.date ?? "")).toBe(2);
  });
  it("une même date ne fait qu'un jour : le dernier du fichier l'emporte", () => {
    const l = lireHistorique({ jours: [jour("2026-12-02", 10.7), jour("2026-12-04", 10.5), jour("2026-12-02", 11.1)] });
    expect(l.map((j) => [j.date, j.chiffreTitre.auMoinsPourcent])).toEqual([
      ["2026-12-02", 11.1],
      ["2026-12-04", 10.5],
    ]);
  });
  it("reconnaît un jour du calendrier, bissextile compris", () => {
    expect(estJourDuCalendrier("2028-02-29")).toBe(true);
    expect(estJourDuCalendrier("2026-02-29")).toBe(false);
    expect(estJourDuCalendrier("2026-12-31")).toBe(true);
    expect(estJourDuCalendrier("2026-00-10")).toBe(false);
    expect(estJourDuCalendrier("26-12-04")).toBe(false);
    expect(estJourDuCalendrier(20261204)).toBe(false);
  });
});

describe("joursEntre", () => {
  it("compte les jours du calendrier, d'un mois à l'autre", () => {
    expect(joursEntre("2026-11-28", "2026-12-02")).toBe(4);
    expect(joursEntre("2026-12-04", "2026-12-04")).toBe(0);
  });
});
