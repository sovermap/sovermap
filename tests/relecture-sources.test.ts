// The written list of second sources (referentiels/relecture-sources.json) and the real tables: every entry can serve, and
// the re-reading finds in the tables the records that its registers hold. No network.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { avecRelecture, estMarque, ficheDe, MARQUES_AU_PLUS, REGISTRES } from "@/pipeline/relecture";
import { lireReferentiels } from "@/scripts/historique/lire";
import { attendusDe, registreDe, type ReferentielRelecture, verifierSecondes } from "@/scripts/relecture/regles";

const tables = lireReferentiels("referentiels");
const liste = JSON.parse(readFileSync("referentiels/relecture-sources.json", "utf8")) as ReferentielRelecture;

describe("the written list of second sources", () => {
  it("can serve as it is, each entry once", () => {
    expect(liste.version).toMatch(/^\d+\.\d+$/);
    expect(verifierSecondes(liste, tables)).toEqual([]);
    expect(new Set(liste.secondes.map((s) => s.usage)).size).toBe(liste.secondes.length);
  });

  it("raises a level where a second producer is missing, and nowhere else", () => {
    for (const s of liste.secondes) {
      const marque = `+${s.usage}:${s.producteur}:${ficheDe(s.adresse)}`;
      expect(estMarque(marque), marque).toBe(true);
      const { utiles } = avecRelecture(tables, { date: "2026-12-30", marques: [marque] });
      const [sorte = "", cle = ""] = s.usage.split(":");
      const ligne = sorte === "societe" ? tables.societes.societes[cle] : tables.tableAs.as[cle];
      const producteurs = new Set(ligne?.sources.map((x) => x.producteur));
      // An entry whose row has found two producers since does nothing any more: it can leave the list.
      expect(utiles, s.usage).toEqual(producteurs.size >= 2 ? [] : [marque]);
    }
  });

  it("says a country that the row says too: the list never moves a seat", () => {
    for (const s of liste.secondes) {
      const [sorte = "", cle = ""] = s.usage.split(":");
      const societe = sorte === "societe" ? cle : (tables.tableAs.as[cle]?.societe ?? "");
      expect(tables.societes.societes[societe]?.pays, s.usage).toBe(s.attendu.pays);
    }
  });
});

describe("the records that the tables cite", () => {
  const attendus = attendusDe(tables);

  it("are found in each register, in a number that one run can read", () => {
    const parRegistre = Map.groupBy(attendus.keys(), registreDe);
    expect([...parRegistre.keys()].sort()).toEqual([...REGISTRES].sort());
    expect(attendus.size).toBeGreaterThan(500);
    // 1.6 seconds each, one register beside the other: the slowest must hold in the job's time (relecture.yml).
    for (const [registre, fiches] of parRegistre) expect(fiches.length, registre).toBeLessThan(1500);
    expect(attendus.size).toBeLessThan(MARQUES_AU_PLUS);
  });

  it("each have the day a person read them and the rows they support", () => {
    for (const [fiche, a] of attendus) {
      expect(a.lu_le, fiche).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(a.usages.length, fiche).toBeGreaterThan(0);
    }
  });
});
