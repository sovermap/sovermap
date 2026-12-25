// The size of a page's title: the step of its kind of page, the smaller one of a phone for a long word, and the characters
// counted as a reader counts them (an accent is one character).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { classeDeTitre } from "../lib/titre";

describe("the class of a page's title", () => {
  it("is empty for a name whose words hold on a line, however long it is", () => {
    expect(classeDeTitre("Ministère de l’Exemple")).toBe("");
    expect(classeDeTitre("a".repeat(15))).toBe("");
    expect(
      classeDeTitre(
        "Ministère de la Ville, de la Mer, des Sports et de la Vie locale, chargé des Exemples et de la Nature du Pays",
      ),
    ).toBe("");
  });

  it("asks for the smaller title of a phone when a word is longer than its line", () => {
    expect(classeDeTitre("a".repeat(16))).toBe(" nom-insecable");
    expect(classeDeTitre(`Exemple ${"a".repeat(16)} (EX)`)).toBe(" nom-insecable");
    expect(classeDeTitre("a".repeat(20))).toBe(" nom-insecable");
    expect(classeDeTitre("a".repeat(21))).toBe(" nom-insecable mot-long");
    // It breaks at a space and after a hyphen: each piece is measured alone.
    expect(classeDeTitre(`${"a".repeat(14)}-${"b".repeat(14)}`)).toBe("");
  });

  it("counts the characters of a name, not its bytes", () => {
    expect(classeDeTitre("é".repeat(15))).toBe("");
    expect(classeDeTitre("𝔸".repeat(15))).toBe("");
  });

  it("gives every step a font size, never only a class name", () => {
    const css = readFileSync("app/globals.css", "utf8");
    for (const classe of ["titre-long", "nom-insecable", "mot-long"]) {
      expect(css, classe).toMatch(new RegExp(`\\.titre-page\\.${classe}\\s*\\{[^}]*font-size:`));
    }
  });

  it("is applied by every page whose title is a long name, with the string the page shows", () => {
    // The seven families whose name comes from the data (a ministry, a company, a group of communes, a commune, a department, a
    // region, a country): each gives its name to TitrePage as `mesure`, which calls classeDeTitre (a page that forgot it
    // would let a word leave a phone's screen), and TitrePage does call it.
    for (const page of ["Ministere", "Societe", "Groupement", "Commune", "Departement", "Region", "Pays"]) {
      const source = readFileSync(`components/pages/${page}.tsx`, "utf8");
      expect(source, page).toMatch(/<TitrePage[^>]*\bmesure=\{/);
    }
    // One step for all the pages of a kind: the small one where the title is a question or an official name.
    for (const page of ["Ministere", "Groupement", "Commune", "Departement", "Region"])
      expect(readFileSync(`components/pages/${page}.tsx`, "utf8"), page).toMatch(/<TitrePage longue\b/);
    for (const page of ["Societe", "Pays", "Radiographie", "Ministeres", "Territoires", "Societes", "Demarches"])
      expect(readFileSync(`components/pages/${page}.tsx`, "utf8"), page).not.toMatch(/<TitrePage longue\b/);
    // The eighth family, the profile of a site: its name breaks at its own points and sets the size by its longest word.
    expect(readFileSync("components/pages/Radiographie.tsx", "utf8")).toMatch(/<TitrePage[^>]*\bsite=\{/);
    const composant = readFileSync("components/coque/TitrePage.tsx", "utf8");
    expect(composant).toMatch(/import \{ classeDeTitre, classeDuNom, morceauxDuNom \} from "@\/lib\/titre"/);
    expect(composant).toContain(
      'site !== undefined ? classeDuNom(site) : mesure !== undefined ? classeDeTitre(mesure) : ""',
    );
    expect(composant).toContain("className={`${classe} titre-marque${taille}`}");
  });
});
