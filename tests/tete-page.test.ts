// The head of every page but the home (components/coque/TetePage.tsx): one order, the same for the eye and for the ear, and a
// cartouche on the pages that hold a figure of their own. The facts themselves: tests/ouvertures.test.ts; the lists of
// definitions of the text pages: here.
import { readdirSync, readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { Cartouche } from "@/components/coque/Cartouche";
import { TetePage } from "@/components/coque/TetePage";
import { TitrePage } from "@/components/coque/TitrePage";
import { PAGES_DE_TEXTE as PAGES_EN } from "@/lib/i18n/en-textes";
import { PAGES_DE_TEXTE as PAGES_FR } from "@/lib/i18n/fr-textes";
import { type PageDeTexte, type Segment, terme } from "@/lib/textes";
import { rendreServeur } from "./rendu-serveur";

vi.mock("@/components/coque/Fraicheur", () => ({
  Fraicheur: () => createElement("div", { className: "fraicheur" }),
}));

const source = (page: string) => readFileSync(`components/pages/${page}.tsx`, "utf8");

describe("the head of a page", () => {
  type Proprietes = Omit<Parameters<typeof TetePage>[0], "langue" | "miettes" | "titre">;
  const tete = (proprietes: Proprietes = {}, enfants?: ReactNode) =>
    rendreServeur(
      createElement(
        TetePage,
        {
          langue: "fr",
          miettes: [{ nom: "Ministères", chemin: "/ministeres" }],
          // The title is the element's child, as in a page; createElement's types ask for it in the props too.
          titre: createElement(TitrePage, null, "Un titre"),
          ...proprietes,
        },
        enfants,
      ),
    );

  it("says where one is, the day, the title, the facts, the text, its note, then what follows, in that order", async () => {
    const html = await tete(
      {
        marque: "Siège hors de l’Union européenne",
        precision: createElement("p", { className: "releve-note" }, "Une traduction"),
        cartouche: createElement(Cartouche, { cases: [{ mot: "Sites", valeur: "8", genre: "mesure" }] }),
        phrases: ["Une phrase.", "Une autre."],
        note: "Une note",
      },
      createElement("p", null, "Une suite"),
    );
    const places = [
      'class="fil-ariane"',
      'class="fraicheur"',
      "<h1",
      'class="marque-fil hors-ue"',
      "Une traduction",
      '<dl class="cartouche"',
      '<p class="chapo">Une phrase. Une autre.</p>',
      '<p class="tete-note releve-note">Une note</p>',
      '<div class="tete-suite"><p>Une suite</p></div>',
    ].map((morceau) => html.indexOf(morceau));
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });

  it("keeps no empty box for what it has nothing to say of", async () => {
    const html = await tete();
    for (const classe of ["tete-corps", "chapo", "tete-note", "tete-suite", "marque-fil", "cartouche"])
      expect(html, classe).not.toContain(classe);
  });

  it("is the head of every page of the site but the home", () => {
    const pages = readdirSync("components/pages").filter((f) => f.endsWith(".tsx") && f !== "Accueil.tsx");
    const sans = pages.filter((f) => !readFileSync(`components/pages/${f}`, "utf8").includes("<TetePage"));
    // These give another page or its text to the head that they share.
    expect(sans).toEqual(["PlanDuSite.tsx", "RadiographieVue.tsx", "Reponses.tsx", "SocieteVue.tsx", "Texte.tsx"]);
    expect(readFileSync("components/texte/PageTexte.tsx", "utf8")).toContain("<TetePage");
    for (const f of pages)
      expect(readFileSync(`components/pages/${f}`, "utf8"), f).not.toMatch(/<FilAriane|<Fraicheur/);
  });

  it("holds a cartouche on the pages with a figure of their own, and on no other", () => {
    for (const page of [
      "Ministeres",
      "Ministere",
      "Territoires",
      "Region",
      "Departement",
      "Groupement",
      "Commune",
      "Demarches",
      "Societes",
      "Societe",
      "Pays",
      "Qualite",
    ])
      expect(source(page), page).toContain("cartouche={<Cartouche cases={ouverture.cases} />}");
    for (const page of ["Comparer", "Journal", "JourDuJournal", "Donnees"])
      expect(source(page), page).not.toContain("cartouche");
    expect(readFileSync("components/texte/PageTexte.tsx", "utf8")).not.toContain("cartouche");
  });
});

describe("the lists of definitions of the text pages", () => {
  const listes = (pages: readonly PageDeTexte[]) =>
    pages.flatMap((p) =>
      p.sections.flatMap((s) => s.blocs.flatMap((b) => ("liste" in b && b.termes === true ? [b.liste] : []))),
    );
  const [fr, en] = [listes(PAGES_FR), listes(PAGES_EN)];
  const texte = (segments: readonly Segment[]) => segments.filter((s) => typeof s === "string").join("");

  it("have a term and its meaning on every line, the same lists in both languages", () => {
    expect(fr.length).toBeGreaterThanOrEqual(4);
    expect(en.map((l) => l.length)).toEqual(fr.map((l) => l.length));
    for (const liste of [...fr, ...en]) {
      const mots = liste.map((l) => terme(l).mot);
      expect(new Set(mots).size).toBe(mots.length);
      for (const ligne of liste) {
        const { mot, sens } = terme(ligne);
        expect(mot).toMatch(/^[\p{Lu}\d]/u);
        expect(mot.length, mot).toBeLessThanOrEqual(45);
        expect(mot).not.toMatch(/[:.]$|\u00a0$/);
        // Nothing is lost of the sentence that the text files keep: its term, its colon, its meaning.
        const entiere = texte(ligne);
        const reste = texte(sens);
        expect(entiere.endsWith(reste.slice(1)), mot).toBe(true);
        expect(entiere.length - reste.length - mot.length, mot).toBeLessThanOrEqual(3);
      }
    }
  });

  it("begin a meaning like a sentence, but for the name of a site", () => {
    expect(terme(["Domaine\u00a0: un nom, par exemple ", { valeur: "a.example" }, "."])).toEqual({
      mot: "Domaine",
      sens: ["Un nom, par exemple ", { valeur: "a.example" }, "."],
    });
    expect(terme(["Site: a.example and b.example answer."])).toEqual({
      mot: "Site",
      sens: ["a.example and b.example answer."],
    });
    expect(() => terme(["Une phrase sans terme."])).toThrow();
  });
});
