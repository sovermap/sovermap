// Tests of the Quality page's figures (part D, lib/donnees/qualite.ts): a made-up published state, shaped as the
// collection writes etat.json, and malformed fields.
import { describe, expect, it } from "vitest";
import { lireEtatPublie } from "@/lib/donnees/lecture";
import { ageEnJours, copiesDatees, derniersJours, estUneCopie, qualiteDe } from "@/lib/donnees/qualite";

const ETAT = {
  statut: "preparation",
  date: "2026-11-21",
  jours: 1,
  sommes: {},
  collecte: {
    debut: "2026-11-21T18:09:00.000Z",
    fin: "2026-11-21T21:18:08.728Z",
    dureeMinutes: 189,
    pointDeMesure: "serveur de GitHub Actions (ubuntu-24.04)",
  },
  versions: { regles: { methode: "0.2.1" } },
  sources: [
    { id: "dila", fiche: 4, etat: "du jour", date: "2026-11-21T03:32:02.000Z", ageJours: 0 },
    { id: "", etat: "du jour" },
    "pas une source",
  ],
  qualite: {
    nomsDeLaListe: 101827,
    nomsMesures: 101827,
    couverturePourcent: 100,
    domaines: 41720,
    domainesEtat: 1903,
    echecs: 1133,
    tauxEchecPourcent: 1.11,
    echecsParCode: { SERVFAIL: 721, ZONE_MUETTE: 344, "<script>": 1 },
    pannesConfirmees: 256,
    pannesConfirmeesPourcent: 0.61,
    tauxEchecNonConfirmesPourcent: 0.07,
    temoins: { concordants: true, ecarts: [] },
    regleSousZoneInterne: {
      texte: "sous-zone interne : une étiquette du sous-domaine, autre que la première, vaut « in »",
      noms: 3901,
      etat: "appliquée",
      controle: { date: "2026-11-21", poses: 20, codes: { avecAdresse: 0, nxdomain: 1, servfail: 14, delai: 5 } },
    },
    debitMaxParServeur: { secondes: 9204, secondesAuDela: 5, partAuDelaPourcent: 0.054, max: 19 },
  },
};

describe("the Quality page's figures (part D)", () => {
  it("reads what etat.json publishes about the day's collection", () => {
    const etat = lireEtatPublie(ETAT);
    expect(etat).not.toBeNull();
    const q = qualiteDe(etat!);
    expect(q).toMatchObject({
      date: "2026-11-21",
      jours: 1,
      collecte: { dureeMinutes: 189, pointDeMesure: "serveur de GitHub Actions (ubuntu-24.04)" },
      methode: "0.2.1",
      couverture: { nomsMesures: 101827, domaines: 41720, domainesEtat: 1903 },
      echecs: { noms: 1133, pannesConfirmees: 256, pannesPourcent: 0.61, nonConfirmesPourcent: 0.07 },
      temoinsConcordants: true,
      regleInterne: { noms: 3901, etat: "appliquée", controle: { poses: 20, codes: { servfail: 14, delai: 5 } } },
      debit: { secondesAuDela: 5, secondes: 9204, max: 19 },
    });
    // A code that is not a code, and a source without an identity, are left out.
    expect(Object.keys(q.echecs.parCode)).toEqual(["SERVFAIL", "ZONE_MUETTE"]);
    expect(q.sources).toEqual([
      { id: "dila", fiche: 4, etat: "du jour", date: "2026-11-21T03:32:02.000Z", ageJours: 0 },
    ]);
  });

  it("says « not published » (null) for a missing or malformed field, and never throws", () => {
    const etat = lireEtatPublie({
      statut: "preparation",
      date: "2026-11-21",
      sommes: {},
      collecte: { dureeMinutes: -3, debut: "hier" },
      qualite: { couverturePourcent: "100", debitMaxParServeur: "rapide", regleSousZoneInterne: { noms: Infinity } },
    });
    const q = qualiteDe(etat!);
    expect(q.collecte).toEqual({ debut: null, fin: null, dureeMinutes: null, pointDeMesure: null });
    expect(q.couverture.pourcent).toBeNull();
    expect(q.debit).toBeNull();
    expect(q.regleInterne).toEqual({ texte: null, noms: null, etat: null, controle: null });
    expect(q.temoinsConcordants).toBeNull();
    expect(q.sources).toEqual([]);
    expect(q.methode).toBeNull();
    // No list of days in the state: none, never an error.
    expect(q.collectes).toEqual([]);
  });

  it("reads the days the collection published, leaves out a malformed entry, and shows the last seven days (B.4)", () => {
    const jour = (date: string, heureFin: string, duree: number) => ({
      date,
      debut: `${date}T04:00:00.000Z`,
      fin: `${date}T${heureFin}:00.000Z`,
      dureeMinutes: duree,
    });
    const etat = lireEtatPublie({
      statut: "preparation",
      date: "2026-12-04",
      sommes: {},
      collectes: [
        jour("2026-12-02", "08:07", 245),
        { date: "2026-12-03", debut: "hier", fin: "2026-12-03T08:00:00.000Z", dureeMinutes: 240 },
        jour("2026-12-04", "08:15", 250),
        "pas un jour",
      ],
    });
    const q = qualiteDe(etat!);
    expect(q.collectes.map((j) => j.date)).toEqual(["2026-12-02", "2026-12-04"]);
    // What Quad9 answered in place of a failure: the day's own counts, or nothing when the state does not say (C.5).
    expect(q.repli).toBeNull();
    const avecRepli = lireEtatPublie({
      statut: "preparation",
      date: "2026-12-04",
      sommes: {},
      qualite: { cheminQuad9: { domaines: 58, noms: 72 } },
    });
    expect(qualiteDe(avecRepli!).repli).toEqual({ domaines: 58, noms: 72 });
    const jours = derniersJours(q);
    // The most recent first, ending on the published day; a day without a collection, after the oldest one known, is
    // there, marked null; the days before the oldest one known are not (their history is not published).
    expect(jours.map((j) => [j.date, j.jour === null ? null : j.jour.dureeMinutes])).toEqual([
      ["2026-12-04", 250],
      ["2026-12-03", null],
      ["2026-12-02", 245],
    ]);
    // A long history is cut at seven days.
    const longue = Array.from({ length: 40 }, (_, i) =>
      jour(new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10), "08:00", 240),
    );
    const sept = derniersJours({
      date: "2026-12-10",
      collectes: qualiteDe(
        lireEtatPublie({ statut: "preparation", date: "2026-12-10", sommes: {}, collectes: longue })!,
      ).collectes,
    });
    expect(sept).toHaveLength(7);
    expect(sept.at(-1)?.date).toBe("2026-12-04");
    // No history published yet (the state of a day before the first collection of the new code): nothing to show.
    expect(derniersJours({ date: "2026-12-02", collectes: [] })).toEqual([]);
    expect(derniersJours({ date: "pas une date", collectes: [] })).toEqual([]);
  });

  it("calls a copy a source the state says is kept from an earlier reading, and dates its age with the build's time", () => {
    const source = (etat: string, date: string | null) => ({ etat, date });
    expect(estUneCopie(source("de la veille", "2026-11-20T00:00:00.000Z"))).toBe(true);
    expect(estUneCopie(source("de la semaine", "2026-12-12T08:00:00.000Z"))).toBe(true);
    expect(estUneCopie(source("relevé manuel", "2026-11-20T00:00:00.000Z"))).toBe(true);
    // The day's download, a failure and a copy without a date are not dated copies.
    expect(estUneCopie(source("du jour", "2026-12-19T03:00:00.000Z"))).toBe(false);
    expect(estUneCopie(source("en échec", null))).toBe(false);
    expect(estUneCopie(source("de la veille", null))).toBe(false);
    // Whole days between the date and the moment of the build, never below zero, null for a date that does not read.
    const construction = Date.parse("2026-12-19T16:00:00Z");
    expect(ageEnJours("2026-11-20T00:00:00.000Z", construction)).toBe(29);
    expect(ageEnJours("2026-11-20", construction)).toBe(29);
    expect(ageEnJours("2026-12-19T03:00:00.000Z", construction)).toBe(0);
    expect(ageEnJours("2026-12-30T00:00:00.000Z", construction)).toBe(0);
    expect(ageEnJours("pas une date", construction)).toBeNull();
    // A state that is not renewed keeps ageing: the same date, built a year later.
    expect(ageEnJours("2026-11-20", Date.parse("2027-11-20T00:00:00Z"))).toBe(365);
  });

  it("lists the dated copies the state carries outside its sources, with the dates it holds and no other", () => {
    const copies = (regles: unknown) => copiesDatees({ versions: { regles } });
    const hors = (c: { id: string }[]) => c.filter((x) => x.id !== "secnumcloud");
    expect(
      hors(
        copies({
          listes: ["2024-12-11", "2026-11-19"],
          perimetre: ["sig:2026-11-01:ab12", "mesr:2026-11-21:cd34"],
          psl: "2026-12-03_08-30-20_UTC",
        }),
      ),
    ).toEqual([
      { id: "liste-dinum", date: "2026-11-19" },
      { id: "perimetre-sig", date: "2026-11-01" },
      { id: "perimetre-mesr", date: "2026-11-21" },
      { id: "psl", date: "2026-12-03" },
    ]);
    // A date that is missing or malformed leaves the copy out: nothing is dated wrong or made up.
    expect(
      hors(copies({ listes: ["hier", 3], perimetre: ["sig:pas-une-date:ab", "autre:2026-11-01:ab"], psl: 7 })),
    ).toEqual([]);
    expect(hors(copiesDatees({}))).toEqual([]);
    // The SecNumCloud catalogue the site is built with carries the date of its edition.
    expect(copiesDatees({}).find((c) => c.id === "secnumcloud")?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
