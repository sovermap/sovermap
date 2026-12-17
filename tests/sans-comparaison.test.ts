// The site never cites, links to or compares another site or observatory of the same subject (chantier 8, B.6): no
// « contrairement à », no « le seul », no « le meilleur ». Made-up checks on the words of the pages, of the llms files
// and of the README, in both languages. A source that Sovermap reads (the DINUM's Observatoire, a register) is a
// source, never a rival: the words below are the words of a comparison.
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
});
