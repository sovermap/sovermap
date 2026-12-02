// The companies' referential (referentiels/societes.json), version by version (brief of chantier 3, D.5): each new
// confirmation is a version, and its chains are checked here with the real file.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chaineDepuisSociete, maillonsDe } from "@/pipeline/societes";
import type { ReferentielSocietes } from "@/pipeline/societes";

const societes = JSON.parse(readFileSync("referentiels/societes.json", "utf8")) as ReferentielSocietes;

describe("the companies' referential", () => {
  it("is version 0.6", () => {
    expect(societes.version).toBe("0.6");
  });

  it("confirms the tops of Thales, Worldline and Bouygues by their own annual documents, with GLEIF (D.5, 0.6)", () => {
    for (const cle of ["thales", "worldline", "bouygues", "bouygues-telecom"]) {
      const chaine = chaineDepuisSociete(cle, societes);
      expect(chaine.niveau, cle).toBe("confirmé");
    }
    expect(chaineDepuisSociete("bouygues-telecom", societes).mere?.cle).toBe("bouygues");
    // Who controls a top is said by its nature, never by a person's name.
    expect(societes.societes["thales"]?.controle).toContain("de concert par TSA, que l'État détient en entier");
    expect(societes.societes["bouygues"]?.controle).toContain("personnes physiques");
    expect(societes.societes["worldline"]?.note).toBeUndefined();
  });

  it("confirms F5's French company by Sirene and the SEC's exhibit, never its link by two statements of F5 itself (0.6)", () => {
    const chaine = chaineDepuisSociete("f5-networks-sarl", societes);
    expect(chaine.mere?.cle).toBe("f5-inc");
    expect(chaine.niveauSociete).toBe("confirmé");
    // Its tax report and its 10-K are both F5's own: one producer in substance (the fresh review of PR 18).
    expect(chaine.niveau).toBe("probable");
    // The exact host, never a part of the address (CodeQL: incomplete URL substring sanitization).
    const hotes = (societes.societes["f5-networks-sarl"]?.sources_mere ?? []).map((x) => new URL(x.url).hostname);
    expect(hotes).not.toContain("www.sec.gov");
    expect(hotes.length).toBeGreaterThan(0);
  });

  it("confirms Google LLC's seat (GLEIF and Alphabet's exhibit), so that its names are « hors UE » confirmed; its chain stays probable (0.6)", () => {
    const chaine = chaineDepuisSociete("google-llc", societes);
    expect(chaine.niveauSociete).toBe("confirmé");
    expect(chaine.niveau).toBe("probable");
    expect(chaine.categorie).toBe("hors d'Europe");
  });

  it("keeps Incapsula's own seat on one source: its names stay « probable », whatever Thales's top", () => {
    expect(chaineDepuisSociete("incapsula-inc", societes).niveauSociete).toBe("probable");
    expect(chaineDepuisSociete("thales", societes).niveau).toBe("confirmé");
  });

  it("names Akamai International B.V.'s parent on one source only: « probable », outside Europe (0.6)", () => {
    const chaine = chaineDepuisSociete("akamai-international-bv", societes);
    expect(chaine.mere?.cle).toBe("akamai-technologies-inc");
    expect(chaine.niveau).toBe("probable");
    expect(chaine.categorie).toBe("hors d'Europe");
  });

  it("cites each document read by hand at a page of its producer, read on 01/12/2026, and names no person", () => {
    const lus = Object.values(societes.societes)
      .flatMap((s) => [...s.sources, ...s.sources_mere])
      .filter((x) => x.lu_le === "2026-12-01");
    expect(new Set(lus.map((x) => new URL(x.url).hostname))).toEqual(
      new Set(["www.thalesgroup.com", "investors.worldline.com", "www.bouygues.com", "www.sec.gov"]),
    );
    expect(JSON.stringify(lus)).not.toMatch(/famille|fondateur|président/i);
    // Anywhere in the referential, control is said by its nature (« personnes physiques », « une famille »): never a
    // title or a role that would introduce a person's name.
    const textes = JSON.stringify(societes);
    expect(textes).not.toMatch(/président|directeur général|\bPDG\b|héritier/i);
    expect(textes).not.toMatch(/\bM\.\s|\bMme\s|\bMM\.\s/);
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
