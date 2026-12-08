// Every company whose referential says who controls it has that said in one plain sentence, in both languages (E.2).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { controleSimple } from "@/lib/i18n/controles";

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
  it("says nothing for a company it knows nothing about", () => {
    expect(controleSimple("inconnue", "fr")).toBeNull();
    expect(controleSimple("constructor", "fr")).toBeNull();
  });
});
