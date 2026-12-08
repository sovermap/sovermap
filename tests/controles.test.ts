// Every company whose referential says who controls it has that said in one plain sentence, in both languages (E.2).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { controleSimple, phraseDeControle } from "@/lib/i18n/controles";
import { chaineDepuisSociete } from "@/pipeline/societes";

const societes = (
  JSON.parse(readFileSync("referentiels/societes.json", "utf8")) as {
    societes: Record<string, { controle?: string }>;
  }
).societes;

describe("who controls a company, in plain words", () => {
  const avec = Object.entries(societes).flatMap(([cle, s]) => (s.controle ? [cle] : []));
  it.each(["fr", "en"] as const)("%s: every statement of the referential has its short sentence", (langue) => {
    expect(avec.filter((cle) => controleSimple(cle, langue) === null)).toEqual([]);
    for (const cle of avec) {
      const phrase = controleSimple(cle, langue) ?? "";
      expect(phrase.length, cle).toBeLessThanOrEqual(90);
      expect(phrase, cle).toMatch(/\.$/);
      // No jargon of a register or a report (« NO_KNOWN_PERSON », « GLEIF », a paragraph of a document).
      expect(phrase, cle).not.toMatch(/GLEIF|NO_KNOWN|§|10-K|consolide/);
    }
  });
  // The published statement is the one of the chain's head (OVH SAS carries OVH Groupe's): the sentence names it.
  it.each(["fr", "en"] as const)("%s: a subsidiary's sentence names the parent it speaks of", (langue) => {
    const referentiel = JSON.parse(readFileSync("referentiels/societes.json", "utf8")) as Parameters<
      typeof chaineDepuisSociete
    >[1];
    let filiales = 0;
    for (const cle of Object.keys(referentiel.societes)) {
      const { mere } = chaineDepuisSociete(cle, referentiel);
      if (!mere?.controle) continue;
      const phrase = phraseDeControle(cle, { mere: mere.cle, maillons: [mere] }, langue);
      expect(phrase, cle).not.toBeNull();
      if (mere.cle === cle) continue;
      filiales += 1;
      expect(phrase, cle).toContain(mere.nom);
      expect(phrase, cle).toMatch(langue === "en" ? /[Pp]arent company/ : /[Mm]aison mère/);
    }
    expect(filiales).toBeGreaterThan(20);
  });
  it("says nothing for a company it knows nothing about", () => {
    expect(controleSimple("inconnue", "fr")).toBeNull();
    expect(controleSimple("constructor", "fr")).toBeNull();
  });
});
