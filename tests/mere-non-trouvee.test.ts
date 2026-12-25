// One rule for an operator whose parent company was not found, and four places that say it: its site counts outside the
// Union when its own headquarters is there, yet it is placed in no country (pipeline/publication.ts counts a country by
// the retained headquarters alone).
import { describe, expect, it } from "vitest";
import { questionsFrequentes as questionsEn, methode as methodeEn } from "@/lib/i18n/en-textes";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { methode, questionsFrequentes } from "@/lib/i18n/fr-textes";
import type { PageDeTexte } from "@/lib/textes";
import { siegeRetenu } from "@/pipeline/societes";

const lisible = (texte: string) => texte.replaceAll(/[\u00a0\u202f]/g, " ");
/** The paragraph or the line of a page that holds some words. */
const passage = (page: PageDeTexte, mots: string): string => {
  const lignes = page.sections.flatMap((s) => s.blocs.flatMap((b) => ("liste" in b ? b.liste : [b.paragraphe])));
  return lisible(
    lignes.map((l) => l.map((s) => (typeof s === "string" ? s : "")).join("")).find((l) => l.includes(mots)) ?? "",
  );
};

describe("an operator whose parent company was not found", () => {
  it("has no country of its own, wherever its headquarters is, and stays outside the Union when it is outside Europe", () => {
    expect(siegeRetenu("FR", null)).toEqual({ pays: null, categorie: "non déterminé" });
    expect(siegeRetenu("US", null)).toEqual({ pays: null, categorie: "hors d'Europe" });
  });

  it("is said to be placed in no country by the home page, the pages of countries, the method and the glossary", () => {
    const { atlas, pays } = dictionnaire("fr");
    for (const texte of [
      atlas.tableauBase,
      pays.honnetete,
      passage(methode, "Quand la maison mère n’est pas trouvée"),
      passage(questionsFrequentes, "Maison mère non trouvée"),
    ])
      expect(lisible(texte)).toMatch(/n’est rangée? dans aucun pays.*[Ss]a maison mère pourrait être ailleurs\./);
    const anglais = dictionnaire("en");
    for (const texte of [
      anglais.atlas.tableauBase,
      anglais.pays.honnetete,
      passage(methodeEn, "When the parent company is not found"),
      passage(questionsEn, "Parent company not found"),
    ])
      expect(lisible(texte)).toMatch(/is placed in no country.*[Ii]ts parent company could be elsewhere\./);
  });

  it("still counts its site outside the Union, as the method and the glossary say", () => {
    expect(passage(methode, "Quand la maison mère n’est pas trouvée")).toContain("le site est compté hors UE.");
    expect(passage(questionsFrequentes, "Maison mère non trouvée")).toContain("le site est compté hors de l’Union.");
  });
});
