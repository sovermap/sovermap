// The size step of a page's title follows the length of its name (chantier 6, E.3): the steps, their limits, and the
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
});
