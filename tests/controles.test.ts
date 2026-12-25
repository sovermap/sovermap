// Every company whose referential says who controls it has that said in one plain sentence, in both languages.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { natureDe } from "@/lib/donnees/nature";
import { controleSimple, detentionDe, phraseDeControle } from "@/lib/i18n/controles";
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
    let publics = 0;
    for (const cle of Object.keys(referentiel.societes)) {
      const { mere } = chaineDepuisSociete(cle, referentiel);
      if (!mere?.controle) continue;
      const phrase = phraseDeControle(cle, { mere: mere.cle, maillons: [mere], controle: mere.controle }, langue);
      expect(phrase, cle).not.toBeNull();
      if (mere.cle === cle) continue;
      filiales += 1;
      expect(phrase, cle).toContain(mere.nom);
      // A public body or a foundation at the head is never called a « parent company »: it « controls » its subsidiary.
      if (natureDe(mere.controle) !== null) {
        publics += 1;
        expect(phrase, cle).toMatch(langue === "en" ? /which controls it/ : /qui la contrôle/);
        expect(phrase, cle).not.toMatch(/[Pp]arent company|[Mm]aison mère/);
      } else {
        expect(phrase, cle).toMatch(langue === "en" ? /[Pp]arent company/ : /[Mm]aison mère/);
      }
    }
    expect(filiales).toBeGreaterThan(20);
    expect(publics, "at least the OPT and its subsidiary").toBeGreaterThanOrEqual(1);
  });
  // The second line of a company in a table says the same facts as the sentence of its page, a word and its value.
  it.each(["fr", "en"] as const)("%s: a table says the same as the sentence, after the word that fits", (langue) => {
    const referentiel = JSON.parse(readFileSync("referentiels/societes.json", "utf8")) as Parameters<
      typeof chaineDepuisSociete
    >[1];
    const vues = { mere: 0, controle: 0, statut: 0 };
    for (const cle of Object.keys(referentiel.societes)) {
      const { mere } = chaineDepuisSociete(cle, referentiel);
      if (mere === null) continue;
      const s = { mere: mere.cle, maillons: [mere], controle: mere.controle ?? null };
      const dit = detentionDe(cle, s, langue);
      const tete = controleSimple(mere.cle, langue);
      if (mere.cle === cle && tete === null) {
        // The head of its own chain: « no parent », as its thread says.
        expect(dit, cle).toEqual(natureDe(s.controle) === null ? { sorte: "mere", texte: "" } : null);
        continue;
      }
      if (dit === null) throw new Error(cle);
      vues[dit.sorte] += 1;
      if (mere.cle !== cle) expect(dit.texte.startsWith(mere.nom), cle).toBe(true);
      const sans = /^(?:Sans maison mère|No parent company)\.$/.test(tete ?? "");
      if (tete !== null && !sans)
        expect(`${dit.texte.toLowerCase()}.`.replace(/inc\.\.$/, "inc."), cle).toContain(tete.toLowerCase());
      if (mere.cle === cle) expect(dit.sorte, cle).toBe(sans ? "mere" : "statut");
      // A public body or a foundation controls: it is never announced as a « parent company ».
      if (mere.cle !== cle) expect(dit.sorte, cle).toBe(natureDe(s.controle) === null ? "mere" : "controle");
      const publique =
        /Établissement public|Groupement d|Organisme public|Administration|[Pp]ublic (?:body|interest)|government dep/;
      if (mere.cle !== cle && publique.test(tete ?? "")) expect(dit.sorte, cle).toBe("controle");
    }
    for (const n of Object.values(vues)) expect(n).toBeGreaterThan(0);
  });
  it("says that a foundation controls, on the page as in the tables", () => {
    const proton = {
      mere: "proton-foundation",
      maillons: [{ cle: "proton-foundation", nom: "Proton Foundation" }],
      controle: "fondation suisse sans membres",
    };
    expect(detentionDe("proton-ag", proton, "fr")?.sorte).toBe("controle");
    expect(phraseDeControle("proton-ag", proton, "fr")).toContain("qui la contrôle");
  });
  it("says nothing for a company it knows nothing about", () => {
    expect(controleSimple("inconnue", "fr")).toBeNull();
    expect(controleSimple("constructor", "fr")).toBeNull();
  });
});
