// The seat of a table, in words: made-up companies, no network.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ListeSocietes } from "@/components/societes/ListeSocietes";
import { Siege } from "@/components/texte/Siege";
import type { Categorie, SocieteIndex } from "@/lib/donnees/radiographie";
import { siegeDeMesure, siegeDeSociete, siegeDeZone } from "@/lib/i18n/sieges";

const societe = (categorie: Categorie, pays: string, paysRetenu: string | null): SocieteIndex => ({
  nom: "Exemple",
  pays,
  mere: null,
  paysMere: null,
  paysRetenu,
  categorie,
  maillons: [],
  controle: null,
  mereCherchee: null,
  domaines: 1,
});
const lu = (s: { texte: string }) => s.texte.replaceAll("\u00a0", " ");

describe("the seat of a company", () => {
  it("is its country, then whether it is in the Union; France alone", () => {
    expect(lu(siegeDeSociete(societe("France", "FR", "FR"), "fr"))).toBe("France");
    expect(lu(siegeDeSociete(societe("UE hors France", "FR", "LU"), "fr"))).toBe("Luxembourg · dans l’Union");
    expect(lu(siegeDeSociete(societe("Europe hors UE", "CH", "CH"), "fr"))).toBe("Suisse · hors de l’Union");
    expect(lu(siegeDeSociete(societe("UE hors France", "FR", "LU"), "en"))).toBe("Luxembourg · in the EU");
    expect(lu(siegeDeSociete(societe("hors d'Europe", "FR", "US"), "en"))).toBe("United States · outside the EU");
  });

  it("is its own when that alone puts it outside Europe, and « inconnu » when none is retained", () => {
    expect(siegeDeSociete(societe("hors d'Europe", "ML", null), "fr")).toMatchObject({ horsUE: true, connu: true });
    // The retained country is not known: the row says why, and whose seat it is, unless its other column does.
    expect(lu(siegeDeSociete(societe("hors d'Europe", "ML", null), "fr"))).toBe(
      "hors de l’Union, maison mère non trouvée (siège de l’exploitant : Mali)",
    );
    expect(lu(siegeDeSociete(societe("hors d'Europe", "ML", null), "en"))).toBe(
      "outside the EU, parent company not found (operator’s headquarters: Mali)",
    );
    expect(lu(siegeDeSociete(societe("hors d'Europe", "ML", null), "fr", true))).toBe("hors de l’Union");
    expect(siegeDeSociete(societe("non déterminé", "FR", null), "fr")).toEqual({
      texte: "inconnu",
      horsUE: false,
      connu: false,
    });
    // Outside the Union by its own seat, its parent not found: outside the Union whatever the parent.
    const suisse = siegeDeSociete(societe("non déterminé", "CH", null), "fr");
    expect(suisse).toMatchObject({ horsUE: true, connu: false });
    expect(lu(suisse)).toBe("hors de l’Union");
  });

  it("takes the accent only with the words « outside the Union », in both languages", () => {
    const categories: Categorie[] = ["France", "UE hors France", "Europe hors UE", "hors d'Europe", "non déterminé"];
    for (const langue of ["fr", "en"] as const)
      for (const c of categories)
        for (const s of [siegeDeSociete(societe(c, "US", "US"), langue), siegeDeZone(c, null, langue)]) {
          const mots = /hors de l’Union|outside the EU/.test(lu(s));
          expect(mots, `${c} ${langue}`).toBe(s.horsUE);
          expect(renderToStaticMarkup(createElement(Siege, { siege: s })).includes("hors-ue")).toBe(mots);
        }
  });
});

describe("the seat of a name served by several companies", () => {
  const index = new Map([
    ["fr", societe("France", "FR", "FR")],
    ["us", societe("hors d'Europe", "US", "US")],
    ["ca", societe("hors d'Europe", "CA", "CA")],
  ]);
  const mesure = (
    categorie: Categorie,
    societes: string[],
    raison: "mere-non-trouvee" | "exploitant-inconnu" | null = null,
  ) => lu(siegeDeMesure({ categorie, raison, societes }, index, "fr"));

  it("is the one of those that decide its category, each country once", () => {
    expect(mesure("France", ["fr", "fr"])).toBe("France");
    expect(mesure("hors d'Europe", ["fr", "us"])).toBe("États-Unis · hors de l’Union");
    expect(mesure("hors d'Europe", ["us", "ca"])).toBe("États-Unis · hors de l’Union, Canada · hors de l’Union");
    // A company that the day's index does not name: its zone alone.
    expect(mesure("UE hors France", ["absente"])).toBe("reste de l’Union");
  });

  it("says why there is none", () => {
    expect(mesure("non déterminé", ["fr"], "mere-non-trouvee")).toBe("inconnu, maison mère non trouvée");
    expect(mesure("non déterminé", [], "exploitant-inconnu")).toBe("inconnu");
  });
});

describe("a row of the companies' list", () => {
  const rang = (s: SocieteIndex, langue: "fr" | "en") =>
    lu({
      texte: renderToStaticMarkup(createElement(ListeSocietes, { titre: "t", liste: [["exemple", s]], langue })),
    });

  it("says that no parent was found, and the operator's own seat, when none is retained", () => {
    const inconnu = societe("non déterminé", "MC", null);
    expect(rang(inconnu, "fr")).toContain(
      '>hors de l’Union</b></p></td><td role="cell" class="d"><p data-l="Maison mère">non trouvée</p><p data-l="Siège de l’exploitant">Monaco</p></td>',
    );
    expect(rang(inconnu, "en")).toContain(
      '>outside the EU</b></p></td><td role="cell" class="d"><p data-l="Parent company">not found</p><p data-l="Operator’s headquarters">Monaco</p></td>',
    );
    expect(rang(societe("hors d'Europe", "ML", null), "fr")).toContain(
      '>hors de l’Union</b></p></td><td role="cell" class="d"><p data-l="Maison mère">non trouvée</p><p data-l="Siège de l’exploitant">Mali</p></td>',
    );
    const enFrance = societe("non déterminé", "FR", null);
    expect(rang(enFrance, "fr")).toContain(
      '<p><b class="z">inconnu</b></p></td><td role="cell" class="d"><p data-l="Maison mère">non trouvée</p><p data-l="Siège de l’exploitant">France</p></td>',
    );
  });

  it("does not repeat a seat that is the retained one", () => {
    expect(rang(societe("France", "FR", "FR"), "fr")).not.toContain("Siège de l’exploitant");
    expect(rang(societe("UE hors France", "FR", "LU"), "fr")).toContain('<p data-l="Siège de l’exploitant">France</p>');
  });
});
