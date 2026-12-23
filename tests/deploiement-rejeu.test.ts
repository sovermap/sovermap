// A new replay of the history that changes nothing a visitor reads does not start a deployment
// (scripts/deploiement/rejeu-visible.mjs, read by the job « decider » of the workflow « Déploiement »).
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { joursExclus, sansEffetVisible } from "../scripts/deploiement/rejeu-visible.mjs";

const jour = (date: string) => ({
  date,
  methode: "0.7",
  reglesChangees: false,
  chiffreTitre: { auMoinsPourcent: 40, probablePourcent: 30, nonDeterminePourcent: 30, domaines: 41000 },
});
const exclus = (...dates: string[]) => dates.map((date) => ({ date, raison: "0 nom ambigu, 1 incohérent" }));
const fichier = (jours: string[], ex: string[], plus: Record<string, unknown> = {}) => ({
  version: 2,
  methode: "0.7",
  referentiels: { cdn: "a", as: "b", societes: "c" },
  fournisseurs: ["64496:plages-exemple"],
  jours: jours.map(jour),
  exclus: exclus(...ex),
  somme: "x",
  ...plus,
});
const JOURS = ["2026-12-11", "2026-12-12", "2026-12-13"];

describe("a replay that changes nothing visible", () => {
  it("is the daily one: a newer excluded day appended, the same days replayed (the case of every day)", () => {
    const servi = fichier(JOURS, ["2026-11-21", "2026-11-22", "2026-12-18", "2026-12-20"]);
    const nouveau = fichier(JOURS, ["2026-11-21", "2026-11-22", "2026-12-18", "2026-12-20", "2026-12-21"], {
      somme: "y",
    });
    expect(sansEffetVisible(servi, nouveau)).toBe(true);
  });

  it("is the daily one too when every day replays: the day the pages serve is measured, so its replay is not read", () => {
    const servi = fichier(JOURS, ["2026-11-21"]);
    const nouveau = fichier([...JOURS, "2026-12-14"], ["2026-11-21"], { somme: "y" });
    expect(sansEffetVisible(servi, nouveau, "2026-12-14")).toBe(true);
    // Its figure moves in the replay (a new rule, a new link): the page keeps showing the measured one.
    const [avant, apres] = [fichier([...JOURS, "2026-12-14"], []), fichier([...JOURS, "2026-12-14"], [])];
    (apres.jours[3] as { chiffreTitre: { auMoinsPourcent: number } }).chiffreTitre.auMoinsPourcent = 41;
    expect(sansEffetVisible(avant, apres, "2026-12-14")).toBe(true);
  });

  it("does not depend on the order of the keys", () => {
    const servi = fichier(JOURS, ["2026-11-21", "2026-12-20"]);
    const nouveau = JSON.parse(JSON.stringify(servi)) as Record<string, unknown>;
    nouveau["jours"] = (nouveau["jours"] as Record<string, unknown>[]).map((j) =>
      Object.fromEntries(Object.entries(j).reverse()),
    );
    expect(sansEffetVisible(servi, nouveau)).toBe(true);
  });
});

describe("a replay that a visitor could read differently", () => {
  const servi = fichier(JOURS, ["2026-11-21", "2026-12-20"]);

  it("changes a replayed day, a figure, the method or the referentials", () => {
    expect(sansEffetVisible(servi, fichier([...JOURS, "2026-12-14"], ["2026-11-21", "2026-12-20"]))).toBe(false);
    expect(sansEffetVisible(servi, fichier(JOURS.slice(1), ["2026-11-21", "2026-12-20"]))).toBe(false);
    const autreChiffre = fichier(JOURS, ["2026-11-21", "2026-12-20"]);
    (autreChiffre.jours[0] as { chiffreTitre: { auMoinsPourcent: number } }).chiffreTitre.auMoinsPourcent = 41;
    expect(sansEffetVisible(servi, autreChiffre)).toBe(false);
    expect(sansEffetVisible(servi, fichier(JOURS, ["2026-11-21", "2026-12-20"], { methode: "0.8" }))).toBe(false);
    expect(
      sansEffetVisible(
        servi,
        fichier(JOURS, ["2026-11-21", "2026-12-20"], { referentiels: { cdn: "a2", as: "b", societes: "c" } }),
      ),
    ).toBe(false);
  });

  it("changes another day than the one the pages serve, or a day while the one served is unknown", () => {
    const nouveau = fichier([...JOURS, "2026-12-14"], ["2026-11-21", "2026-12-20"]);
    for (const jourServi of [undefined, "", "2026-12-15", "2026-02-30", "2026-12-14T05:00"])
      expect(sansEffetVisible(servi, nouveau, jourServi)).toBe(false);
    const deux = fichier([...JOURS, "2026-12-14", "2026-12-15"], ["2026-11-21", "2026-12-20"]);
    expect(sansEffetVisible(servi, deux, "2026-12-15")).toBe(false);
    // Nothing left to compare once the served day is out: doubt.
    expect(sansEffetVisible(fichier(["2026-12-14"], []), fichier(["2026-12-14"], []), "2026-12-14")).toBe(false);
  });

  it("changes the links raised by the providers' files: the page then uses the replay, or stops using it", () => {
    for (const fournisseurs of [[], undefined, ["64496:plages-exemple", "64500:plages-autre"]]) {
      const autre = fichier(JOURS, ["2026-11-21", "2026-12-20"], { fournisseurs });
      expect(sansEffetVisible(servi, autre)).toBe(false);
      expect(sansEffetVisible(autre, servi)).toBe(false);
    }
  });

  it("adds an excluded day before every other one, which can say « days before are left out » for the first time", () => {
    // Before: no excluded day before the first replayed day (2026-12-11); after: one, earlier than all the others.
    expect(sansEffetVisible(fichier(JOURS, ["2026-12-15"]), fichier(JOURS, ["2026-12-01", "2026-12-15"]))).toBe(false);
  });

  it("adds the first excluded day after the first replayed day, which can say « other days are left out » for the first time", () => {
    expect(sansEffetVisible(fichier(JOURS, ["2026-12-01"]), fichier(JOURS, ["2026-12-01", "2026-12-20"]))).toBe(false);
  });

  it("goes from no excluded day to one, or back", () => {
    expect(sansEffetVisible(fichier(JOURS, []), fichier(JOURS, ["2026-12-20"]))).toBe(false);
    expect(sansEffetVisible(fichier(JOURS, ["2026-12-20"]), fichier(JOURS, []))).toBe(false);
    expect(sansEffetVisible(fichier(JOURS, []), fichier(JOURS, []))).toBe(true);
  });

  it("takes anything that is not a replay file for a change", () => {
    for (const faux of [null, undefined, 3, "x", [], {}, { jours: [] }, { ...servi, jours: "x" }]) {
      expect(sansEffetVisible(servi, faux)).toBe(false);
      expect(sansEffetVisible(faux, servi)).toBe(false);
    }
    // A day without a date of the calendar in the days: doubt.
    expect(sansEffetVisible({ ...servi, jours: [jour("2026-02-30")] }, { ...servi, jours: [jour("2026-02-30")] })).toBe(
      false,
    );
  });

  it("counts only the excluded days that are days of the calendar", () => {
    expect(joursExclus({ exclus: [{ date: "2026-12-20" }, { date: "2026-02-30" }, { date: 3 }, null, "x"] })).toEqual([
      "2026-12-20",
    ]);
    expect(joursExclus({})).toEqual([]);
  });
});

describe("the command", () => {
  const dossier = mkdtempSync(path.join(tmpdir(), "rejeu-"));
  const ecrire = (nom: string, contenu: unknown) => {
    const chemin = path.join(dossier, nom);
    writeFileSync(chemin, typeof contenu === "string" ? contenu : JSON.stringify(contenu));
    return chemin;
  };
  const lancer = (...args: string[]) =>
    spawnSync(process.execPath, ["scripts/deploiement/rejeu-visible.mjs", ...args], { encoding: "utf8" });

  it("exits 0 when nothing visible changes, 1 when something does or when a file cannot be read", () => {
    const a = ecrire("a.json", fichier(JOURS, ["2026-11-21", "2026-12-20"]));
    const b = ecrire("b.json", fichier(JOURS, ["2026-11-21", "2026-12-20", "2026-12-21"]));
    const c = ecrire("c.json", fichier(JOURS.slice(1), ["2026-11-21", "2026-12-20"]));
    const d = ecrire("d.json", fichier([...JOURS, "2026-12-14"], ["2026-11-21", "2026-12-20"]));
    const casse = ecrire("casse.json", "{ pas du json");
    try {
      expect(lancer(a, b).status).toBe(0);
      expect(lancer(a, c).status).toBe(1);
      expect(lancer(a, d).status).toBe(1);
      expect(lancer(a, d, "").status).toBe(1);
      expect(lancer(a, d, "2026-12-14").status).toBe(0);
      expect(lancer(a, casse).status).toBe(1);
      expect(lancer(a, path.join(dossier, "absent.json")).status).toBe(1);
      expect(lancer(a).status).toBe(1);
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  }, 60_000);
});
