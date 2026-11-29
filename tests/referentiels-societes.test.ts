// The companies' referential (referentiels/societes.json), version by version (brief of chantier 3, D.5): each new
// confirmation is a version, and its chains are checked here with the real file.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chaineDepuisSociete, maillonsDe } from "@/pipeline/societes";
import type { ReferentielSocietes } from "@/pipeline/societes";

const societes = JSON.parse(readFileSync("referentiels/societes.json", "utf8")) as ReferentielSocietes;

describe("the companies' referential", () => {
  it("is version 0.5", () => {
    expect(societes.version).toBe("0.5");
  });

  it("confirms Outscale's chain up to its top, GIMD, by GLEIF and Dassault Systèmes' 2025 registration document (D.2)", () => {
    const chaine = chaineDepuisSociete("outscale", societes);
    expect(chaine.mere?.cle).toBe("groupe-industriel-marcel-dassault");
    expect(chaine.niveau).toBe("confirmé");
    expect(maillonsDe("outscale", societes).map((m) => m.cle)).toEqual([
      "dassault-systemes",
      "groupe-industriel-marcel-dassault",
    ]);
    // The intermediate holding company is no link of the chain, and no longer an entry of the referential.
    expect(societes.societes["dassault-systemes-international"]).toBeUndefined();
  });

  it("names no person: the top of a chain says « personnes physiques », never a name", () => {
    expect(societes.societes["groupe-industriel-marcel-dassault"]?.controle).toContain("personnes physiques");
    expect(JSON.stringify(societes.societes["groupe-industriel-marcel-dassault"])).not.toMatch(/famille/i);
  });
});
