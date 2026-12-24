// Tests of the guards of the Quality page: limits, verdicts, and no verdict without a value. The pace towards the servers
// is not one of them: it stays in the published data and in the collection's own summary, never on the page.
import { describe, expect, it } from "vitest";
import { gardeFous } from "@/components/qualite/garde-fous";
import { lireEtatPublie } from "@/lib/donnees/lecture";
import { qualiteDe } from "@/lib/donnees/qualite";

const etat = (qualite: Record<string, unknown>) =>
  qualiteDe(lireEtatPublie({ statut: "preparation", date: "2026-11-21", sommes: {}, qualite })!);

describe("the guards of the Quality page", () => {
  it("compares each published value with its limit, the day-1 figures included", () => {
    const q = etat({
      tauxEchecNonConfirmesPourcent: 0.07,
      pannesConfirmeesPourcent: 0.61,
      debitMaxParServeur: { secondes: 9204, secondesAuDela: 5, partAuDelaPourcent: 0.054, max: 19 },
    });
    const g = gardeFous(q, { derniereCollecte: "2026-11-21T21:18:08.728Z", ageHeures: 3.5, enRetard: false });
    expect(g.map((x) => [x.cle, x.tenu])).toEqual([
      ["echecs", true],
      ["pannes", true],
      ["fraicheur", true],
    ]);
  });

  it("never shows the pace towards the servers, in either language", () => {
    const q = etat({ debitMaxParServeur: { secondes: 9204, secondesAuDela: 5, partAuDelaPourcent: 0.054, max: 19 } });
    for (const langue of ["fr", "en"] as const) {
      const g = gardeFous(q, { derniereCollecte: "2026-11-21T21:18:08.728Z", ageHeures: 3.5, enRetard: false }, langue);
      expect(g.map((x) => x.libelle).join(" ")).not.toMatch(/serveur|server|politesse|politeness/i);
    }
  });

  it("gives no verdict when a value is not published, and holds the limit itself as within it where the rule says « at most »", () => {
    const q = etat({});
    const g = gardeFous(q, { derniereCollecte: "2026-11-21T00:00:00.000Z", ageHeures: 36, enRetard: false });
    expect(g.find((x) => x.cle === "echecs")).toMatchObject({ valeur: null, texte: null, tenu: null });
    expect(g.find((x) => x.cle === "fraicheur")?.tenu).toBe(true);
  });

  it("says the age in hours and minutes, so that an age just past the limit never reads like the limit", () => {
    const age = (ageHeures: number, langue: "fr" | "en" = "fr") =>
      gardeFous(etat({}), { derniereCollecte: "2026-11-21T00:00:00.000Z", ageHeures, enRetard: ageHeures > 36 }, langue)
        .find((x) => x.cle === "fraicheur")
        ?.texte?.replace(/\s/g, " ");
    expect([age(3.5), age(36), age(36.001), age(0)]).toEqual(["3 h 30", "36 h", "36 h 01", "0 h"]);
    expect(age(3.5, "en")).toBe("3 h 30 min");
  });
});
