// « Comparer deux ministères » (R13; brief of chantier 3, E.3): which pair an address names, and each side's facts.
import { describe, expect, it } from "vitest";
import { coteDe, paireDe, PREMIERES_SOCIETES } from "@/lib/donnees/comparaison";
import type { DomaineServi, Ministere } from "@/lib/donnees/ministeres";
import type { IndexSocietes } from "@/lib/donnees/radiographie";

const ministere = (n: number, domaines: string[]): Ministere => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  nom: `Ministère ${n}`,
  slug: `ministere-${n}`,
  domaines,
});
const LISTE = [ministere(1, ["a.example"]), ministere(2, ["b.example"])];

describe("the pair of an address", () => {
  it("is two different ministries of the day's list, one value each", () => {
    expect(paireDe("ministere-1", "ministere-2", LISTE)?.map((m) => m.slug)).toEqual(["ministere-1", "ministere-2"]);
    expect(paireDe("ministere-1", "ministere-1", LISTE)).toBeNull();
    expect(paireDe("ministere-1", "ministere-3", LISTE)).toBeNull();
    expect(paireDe(["ministere-1", "ministere-2"], "ministere-2", LISTE)).toBeNull();
    expect(paireDe(undefined, "ministere-2", LISTE)).toBeNull();
    expect(paireDe("../etat", "ministere-2", LISTE)).toBeNull();
  });
});

describe("one side of the comparison", () => {
  it("counts the domains by category, and keeps the companies that serve the most, most first", () => {
    const societes: IndexSocietes = new Map(
      ["un", "deux", "trois", "quatre", "cinq", "six"].map((cle) => [
        cle,
        { nom: `Société ${cle}`, pays: "FR", paysMere: "FR", paysRetenu: "FR", categorie: "France" as const },
      ]),
    ) as unknown as IndexSocietes;
    const domaines: DomaineServi[] = [
      ...["d1", "d2", "d3"].map((d) => ({ domaine: d, societe: "deux", categorie: "France" as const })),
      ...["d4", "d5"].map((d) => ({ domaine: d, societe: "un", categorie: "hors d'Europe" as const })),
      ...["d6", "d7", "d8", "d9"].map((d, i) => ({
        domaine: d,
        societe: ["trois", "quatre", "cinq", "six"][i] ?? null,
        categorie: "France" as const,
      })),
      { domaine: "d10", societe: null, categorie: "non déterminé" },
    ];
    const cote = coteDe(ministere(1, []), domaines, societes);
    expect(cote.total).toBe(10);
    expect(cote.categories.get("France")).toBe(7);
    expect(cote.categories.get("hors d'Europe")).toBe(2);
    expect(cote.categories.get("non déterminé")).toBe(1);
    expect(cote.societes).toHaveLength(PREMIERES_SOCIETES);
    // Companies only, most first, then by name: the unknown operator is no company, and never takes a place (the review
    // of PR 7: at a tie it came first, and pushed a company out).
    expect(cote.societes.map((s) => [s.societe, s.domaines])).toEqual([
      ["deux", 3],
      ["un", 2],
      ["cinq", 1],
      ["quatre", 1],
      ["six", 1],
    ]);
    expect(cote.societes.some((s) => s.societe === null)).toBe(false);
  });
});
