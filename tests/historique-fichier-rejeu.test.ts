// The file of the replayed history: written with its own checksum, read back only when it is sound and made with the same
// rules, and accepted by the site's reading (lib/donnees/lecture.ts checks the same sum). Made-up days, no git, no network.
import { describe, expect, it } from "vitest";
import { lireRejeu } from "@/lib/donnees/historique";
import { jsonStable, sha256 } from "@/pipeline/publication";
import { ecrireFichier, lirePrecedent, type CorpsRejeu, VERSION_REJEU } from "../scripts/historique/fichier-rejeu";
import type { JourSerie } from "../scripts/historique/serie";

const figure = {
  auMoinsPourcent: 5.3,
  probablePourcent: 2.1,
  nonDeterminePourcent: 41.4,
  domaines: 1424,
  perimetre: "État",
};
const jour = (date: string, pourcent = 5.3): JourSerie =>
  ({
    date,
    methode: "0.5",
    reglesChangees: false,
    chiffreTitre: { ...figure, auMoinsPourcent: pourcent },
    sousChiffreGouvFr: null,
  }) as unknown as JourSerie;
const regle = {
  methode: "0.5",
  referentiels: { cdn: "0.2", as: "0.4", societes: "0.15" },
  fournisseurs: ["64496:plages-exemple"],
};
const corps = (jours: JourSerie[]): CorpsRejeu => ({
  ...regle,
  version: VERSION_REJEU,
  jours,
  exclus: [{ date: "2026-11-21", pourquoi: "schéma 2 : le jour ne se rejoue pas" }],
});

describe("the replayed history's file", () => {
  it("is written in date order, in canonical form, with the checksum of the rest of it", () => {
    const texte = ecrireFichier(corps([jour("2026-12-03"), jour("2026-12-02")]));
    expect(texte.endsWith("}\n")).toBe(true);
    const lu = JSON.parse(texte) as Record<string, unknown> & { jours: { date: string }[] };
    expect(lu.jours.map((j) => j.date)).toEqual(["2026-12-02", "2026-12-03"]);
    const { somme, ...reste } = lu;
    expect(somme).toBe(sha256(jsonStable(reste)));
    // The same days again give the same bytes: the publication has nothing to commit.
    expect(ecrireFichier(corps([jour("2026-12-02"), jour("2026-12-03")]))).toBe(texte);
  });

  it("is read by the site once its sum is checked: the days marked as replayed, the exclusions named", () => {
    const texte = ecrireFichier(corps([jour("2026-12-02", 4.1)]));
    const { somme, ...reste } = JSON.parse(texte) as Record<string, unknown>;
    expect(sha256(jsonStable(reste))).toBe(somme);
    const lu = lireRejeu(reste);
    expect(lu?.regles).toEqual({
      ...regle.referentiels,
      methode: "0.5",
      fournisseurs: regle.fournisseurs,
      relecture: [],
    });
    expect(lu?.jours.map((j) => [j.date, j.rejoue, j.chiffreTitre.auMoinsPourcent])).toEqual([
      ["2026-12-02", true, 4.1],
    ]);
    expect(lu?.exclus).toEqual(["2026-11-21"]);
  });

  it("gives back the days it holds, for the same rules only", () => {
    const texte = ecrireFichier(corps([jour("2026-12-02")]));
    expect(lirePrecedent(texte, regle)?.jours.map((j) => j.date)).toEqual(["2026-12-02"]);
    expect(lirePrecedent(texte, regle)?.exclus.map((e) => e.date)).toEqual(["2026-11-21"]);
    expect(lirePrecedent(texte, { ...regle, methode: "0.6" })).toBeNull();
    // A link raised or no longer raised by a provider's own file is a change of rules too.
    for (const fournisseurs of [[], ["64496:plages-exemple", "64500:plages-exemple"]])
      expect(lirePrecedent(texte, { ...regle, fournisseurs })).toBeNull();
    // So is what the weekly re-reading says of the tables; saying nothing and not saying it are the same thing.
    const relecture = ["-ripe:as64496"];
    expect(lirePrecedent(texte, { ...regle, relecture })).toBeNull();
    expect(lirePrecedent(texte, { ...regle, relecture: [] })).not.toBeNull();
    const marque = ecrireFichier({ ...corps([jour("2026-12-02")]), relecture });
    expect(lirePrecedent(marque, { ...regle, relecture })?.jours).toHaveLength(1);
    expect(lirePrecedent(marque, regle)).toBeNull();
    for (const t of ["cdn", "as", "societes"] as const) {
      expect(lirePrecedent(texte, { ...regle, referentiels: { ...regle.referentiels, [t]: "9.9" } })).toBeNull();
    }
  });

  it("replays everything when the file is not sound: wrong sum, other format, damaged days, no JSON", () => {
    const texte = ecrireFichier(corps([jour("2026-12-02")]));
    const o = JSON.parse(texte) as Record<string, unknown>;
    const avecSomme = (changement: Record<string, unknown>) => {
      const reste = Object.fromEntries(Object.entries({ ...o, ...changement }).filter(([cle]) => cle !== "somme"));
      return JSON.stringify({ ...reste, somme: sha256(jsonStable(reste)) });
    };
    // The days changed by hand, the sum no longer fits.
    expect(lirePrecedent(JSON.stringify({ ...o, jours: [] }), regle)).toBeNull();
    expect(lirePrecedent(JSON.stringify({ ...o, somme: undefined }), regle)).toBeNull();
    // Right sum, but not a file of this format.
    expect(lirePrecedent(avecSomme({}), regle)).not.toBeNull();
    expect(lirePrecedent(avecSomme({ version: VERSION_REJEU + 1 }), regle)).toBeNull();
    expect(lirePrecedent(avecSomme({ jours: [{ date: "hier" }] }), regle)).toBeNull();
    expect(lirePrecedent(avecSomme({ jours: "beaucoup" }), regle)).toBeNull();
    expect(lirePrecedent(avecSomme({ exclus: [{ date: "2026-11-21" }] }), regle)).toBeNull();
    expect(lirePrecedent("pas du JSON", regle)).toBeNull();
    expect(lirePrecedent("[1]", regle)).toBeNull();
  });
});
