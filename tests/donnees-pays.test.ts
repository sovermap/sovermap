// Tests of a country's page's data (D.2): the countries' table of the repository and made-up indexes, no network.
import { describe, expect, it } from "vitest";
import {
  lireIndexPays,
  nomDuPays,
  paysDuSlug,
  slugDuCode,
  slugPays,
  societesDuPays,
  societesLiees,
} from "@/lib/donnees/pays";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";

describe("a country's page (D.2)", () => {
  it("gives a country a readable address from its French name, both ways", () => {
    expect(slugPays("États-Unis")).toBe("etats-unis");
    expect(paysDuSlug("etats-unis")).toEqual({ code: "US", nom: "États-Unis" });
    expect(slugDuCode("FR")).toBe("france");
    expect(paysDuSlug("atlantide")).toBeNull();
  });

  it("reads the countries' index, checked, and lists a country's companies alphabetically", () => {
    expect(
      lireIndexPays({
        US: { domaines: 10, domainesEtat: 2 },
        us: { domaines: 1, domainesEtat: 0 },
        FR: { domaines: -1, domainesEtat: 0 },
      }),
    ).toEqual(new Map([["US", { domaines: 10, domainesEtat: 2 }]]));
    const societes = lireIndexSocietes({
      b: { nom: "Bêta, Inc.", pays: "US", mere: "b", paysMere: "US", categorie: "hors d'Europe" },
      a: { nom: "Alpha Europe B.V.", pays: "NL", mere: "b", paysMere: "US", categorie: "hors d'Europe" },
      c: { nom: "Gamma SAS", pays: "FR", mere: "c", paysMere: "FR", categorie: "France" },
    });
    expect(societesDuPays("US", societes ?? new Map()).map(([cle]) => cle)).toEqual(["a", "b"]);
  });

  it("lists apart the companies tied to a country whose retained seat is elsewhere, and names a country in both languages", () => {
    const societes = lireIndexSocietes({
      // Its own seat in France, its parent in the United States: retained there, tied to France.
      a: {
        nom: "Alpha France SAS",
        pays: "FR",
        mere: "b",
        paysMere: "US",
        paysRetenu: "US",
        categorie: "hors d'Europe",
      },
      // Its parent in France, its own seat in the United States, the farther one retained.
      b: { nom: "Bêta, Inc.", pays: "US", mere: "c", paysMere: "FR", paysRetenu: "US", categorie: "hors d'Europe" },
      // Retained in France: on the country's own list, never on this one.
      c: { nom: "Gamma SAS", pays: "FR", mere: "c", paysMere: "FR", paysRetenu: "FR", categorie: "France" },
      // Nothing to do with France.
      d: { nom: "Delta GmbH", pays: "DE", mere: "d", paysMere: "DE", paysRetenu: "DE", categorie: "UE hors France" },
    });
    const index = societes ?? new Map();
    expect(societesLiees("FR", index).map(([cle]) => cle)).toEqual(["a", "b"]);
    expect(societesDuPays("FR", index).map(([cle]) => cle)).toEqual(["c"]);
    expect(societesLiees("DE", index)).toEqual([]);
    // A company whose parent was not found has no retained seat: tied to no country's page, whatever its own seat.
    const sansMere = lireIndexSocietes({
      e: { nom: "Epsilon SAS", pays: "FR", mere: null, paysMere: null, paysRetenu: null, categorie: "non déterminé" },
    });
    expect(societesLiees("FR", sansMere ?? new Map())).toEqual([]);
    expect(nomDuPays("US", "fr")).toBe("États-Unis");
    expect(nomDuPays("US", "en")).toBe("United States");
    expect(nomDuPays("ZZ", "fr")).toBeNull();
  });
});
