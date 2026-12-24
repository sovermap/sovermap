// The size step of a page's title follows the length of its name: the steps, their limits, and the
// characters counted as a reader counts them (an accent is one character).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { classeDeTitre, PALIERS_DE_TITRE } from "../lib/titre";

describe("the class of a page's title", () => {
  it("is empty for a short name and grows by four steps with its length", () => {
    expect(classeDeTitre("Ministère de l’Exemple")).toBe("");
    expect(classeDeTitre("a".repeat(40))).toBe("");
    expect(classeDeTitre("a".repeat(41))).toBe(" titre-long");
    expect(classeDeTitre("a".repeat(70))).toBe(" titre-long");
    expect(classeDeTitre("a".repeat(71))).toBe(" titre-tres-long");
    expect(classeDeTitre("a".repeat(100))).toBe(" titre-tres-long");
    expect(classeDeTitre("a".repeat(101))).toBe(" titre-immense");
    expect(
      classeDeTitre(
        "Ministère de la Transition écologique, de la Biodiversité et des Négociations internationales sur le Climat et la Nature",
      ),
    ).toBe(" titre-immense");
  });

  it("counts the characters of a name, not its bytes", () => {
    expect(classeDeTitre("é".repeat(40))).toBe("");
    expect(classeDeTitre("𝔸".repeat(40))).toBe("");
  });

  it("has every step of the code in the stylesheet", () => {
    for (const classe of [...PALIERS_DE_TITRE.map((p) => p.classe.trim()), "titre-immense"].filter((c) => c !== "")) {
      expect(readFileSync("app/globals.css", "utf8"), classe).toContain(`.titre-page.${classe}`);
    }
  });

  it("gives every step a font size, never only a class name", () => {
    const css = readFileSync("app/globals.css", "utf8");
    for (const classe of ["titre-long", "titre-tres-long", "titre-immense"]) {
      expect(css, classe).toMatch(new RegExp(`\\.titre-page\\.${classe}\\s*\\{[^}]*font-size:`));
    }
  });

  it("is applied by every page whose title is a long name, with the string the page shows", () => {
    // The seven families whose name comes from the data (a ministry, a company, a group of communes, a commune, a department, a
    // region, a country): each gives its name to TitrePage as `mesure`, which calls classeDeTitre (a page that forgot it
    // would keep six giant lines), and TitrePage does call it.
    for (const page of ["Ministere", "Societe", "Groupement", "Commune", "Departement", "Region", "Pays"]) {
      const source = readFileSync(`components/pages/${page}.tsx`, "utf8");
      expect(source, page).toMatch(/<TitrePage[^>]*\bmesure=\{/);
    }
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
