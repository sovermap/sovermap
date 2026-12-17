// The site never cites, links to or compares another site or observatory of the same subject (chantier 8, B.6): no
// « contrairement à », no « le seul », no « le meilleur ». Made-up checks on the words of the pages, of the llms files
// and of the README, in both languages; and, for the names only, the documents of docs/ and specs/ (every tracked
// Markdown file, but the register of the sources, which names what Sovermap reads). A source that Sovermap reads (the DINUM's Observatoire, a
// register) is a source, never a rival: the words below are the words of a comparison, and the names are those of the
// other sites and observatories of the same subject (assembled at run time, so that this file does not cite them).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { en } from "@/lib/i18n/en";
import { llms as llmsEn } from "@/lib/i18n/en-donnees";
import { PAGES_DE_TEXTE as PAGES_EN } from "@/lib/i18n/en-textes";
import { fr } from "@/lib/i18n/fr";
import { llms } from "@/lib/i18n/fr-donnees";
import { PAGES_DE_TEXTE } from "@/lib/i18n/fr-textes";

const COMPARAISON = new RegExp(
  [
    "contrairement (?:à|aux)",
    "à la différence d",
    "le meilleur",
    "la meilleure",
    "les meilleurs",
    "le plus complet",
    "la plus complète",
    "le seul (?:site|observatoire|outil|projet|instrument)",
    "(?:le seul|la seule) à(?=\\s)",
    "le premier (?:site|observatoire|outil|projet|instrument)",
    "à notre connaissance",
    "aucun autre (?:site|observatoire|outil|projet|instrument)",
    "la seule (?:plateforme|source|carte|base)",
    "mieux que",
    "plus fiable que",
    "\\bunlike\\b",
    "\\bthe only one\\b",
    "\\bthe first (?:site|observatory|tool|project|instrument)\\b",
    "\\bto our knowledge\\b",
    "\\bno other (?:site|observatory|tool|project|instrument)\\b",
    "\\bthe best\\b",
    "\\bthe only (?:site|observatory|tool|project|instrument|platform)\\b",
    "\\bbetter than\\b",
    "\\bmore (?:reliable|complete) than\\b",
  ].join("|"),
  "i",
);

// Each name in two pieces, joined here: this file never holds a name it refuses.
const PARTIES_DES_NOMS = [
  ["bleu ?", "blanc"],
  ["municipal", "ytics"],
  ["egovernment ?", "benchmark"],
  ["ed", "rix"],
  ["internet ", "society"],
  ["mx", "mairies"],
  ["mx", "map"],
  ["site ", "scanning"],
  ["basis", "beveiliging"],
  ["cap", "gemini"],
];
const NOMS_D_AUTRES_SITES = new RegExp(
  `\\b(?:${PARTIES_DES_NOMS.map((morceaux) => morceaux.join("")).join("|")})\\b`,
  "i",
);

/** The Markdown documents that Git tracks in docs/ and specs/, but the register of the sources. */
function documentsSuivis(): [string, string][] {
  return execFileSync("git", ["ls-files", "-z", "--", "docs", "specs"], { cwd: process.cwd(), encoding: "utf8" })
    .split("\0")
    .filter((f) => f.endsWith(".md") && f !== "docs/sources.md")
    .map((f): [string, string] => [f, readFileSync(join(process.cwd(), f), "utf8")]);
}

describe("no other site or observatory is cited or compared (chantier 8, B.6)", () => {
  const textes: [string, string][] = [
    ...[...PAGES_DE_TEXTE, ...PAGES_EN].map((p): [string, string] => [p.chemin, JSON.stringify(p)]),
    ["the name and descriptions of the site (fr)", JSON.stringify(fr.site)],
    ["the name and descriptions of the site (en)", JSON.stringify(en.site)],
    ["llms (fr)", JSON.stringify(llms)],
    ["llms (en)", JSON.stringify(llmsEn)],
    ["README", readFileSync(join(process.cwd(), "README.md"), "utf8")],
  ];

  it.each(textes)("%s holds no word of comparison", (_nom, texte) => {
    expect(texte.match(COMPARAISON)?.[0]).toBeUndefined();
  });

  // The documents are read for the names only: their words of method (« le meilleur de leurs niveaux ») are not comparisons.
  it.each([...textes, ...documentsSuivis()])("%s names no other site or observatory", (_nom, texte) => {
    expect(texte.match(NOMS_D_AUTRES_SITES)?.[0]).toBeUndefined();
  });

  it("reads the documents of docs/ and specs/", () => {
    const chemins = documentsSuivis().map(([f]) => f);
    expect(chemins).toContain("docs/methode.md");
    expect(chemins).toContain("specs/001-sovermap/spec.md");
    expect(chemins).not.toContain("docs/sources.md");
  });

  it("catches the words of a comparison", () => {
    for (const phrase of [
      "Contrairement à d’autres sites",
      "le seul observatoire",
      "le seul à montrer",
      "à notre connaissance",
      "the only tool",
      "the first observatory",
      "no other site",
      "Unlike others",
    ]) {
      expect(COMPARAISON.test(phrase), phrase).toBe(true);
    }
    expect(COMPARAISON.test("Il mesure par le seul DNS")).toBe(false);
  });

  it("catches the names of other sites and observatories", () => {
    for (const morceaux of PARTIES_DES_NOMS) {
      const nom = morceaux.join("").replace(" ?", " ");
      expect(NOMS_D_AUTRES_SITES.test(`${nom}.example`), nom).toBe(true);
    }
    expect(NOMS_D_AUTRES_SITES.test("Observatoire du SIG, registre, Sirene")).toBe(false);
  });
});
