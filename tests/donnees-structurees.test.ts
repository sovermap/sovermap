// The structured data of the site (schema.org, for the engines' rich results; chantier 6, F.8): each kind is read back as JSON
// and held to what Google asks of it (https://developers.google.com/search/docs/appearance/structured-data) and to what
// schema.org defines: no missing required property, absolute addresses, no « < » in the script's text.
import { describe, expect, it } from "vitest";
import { jsonLdFilAriane } from "@/components/coque/FilAriane";
import { questionsFrequentes as questionsEn } from "@/lib/i18n/en-textes";
import { questionsFrequentes as questionsFr } from "@/lib/i18n/fr-textes";
import { jsonLdDataset, jsonLdQuestions, jsonLdSite } from "@/lib/referencement";
import { questionsEnTexte } from "@/lib/textes";

const ORIGINE = "https://sovermap.com";
const lire = (texte: string): Record<string, unknown> => JSON.parse(texte) as Record<string, unknown>;
const absolue = (adresse: unknown) => typeof adresse === "string" && /^https:\/\/[^\s]+$/.test(adresse);

describe("the structured data of the home page (WebSite, Organization)", () => {
  const donnees = lire(jsonLdSite(ORIGINE));
  const graphe = donnees["@graph"] as Record<string, unknown>[];
  const site = graphe.find((n) => n["@type"] === "WebSite");
  const organisation = graphe.find((n) => n["@type"] === "Organization");

  it("has a WebSite with its name and its address, and an Organization with its name, its address and a logo", () => {
    expect(donnees["@context"]).toBe("https://schema.org");
    expect(site?.["name"]).toBeTruthy();
    expect(site?.["url"]).toBe(`${ORIGINE}/`);
    expect(organisation?.["name"]).toBeTruthy();
    expect(organisation?.["url"]).toBe(`${ORIGINE}/`);
    expect(absolue(organisation?.["logo"])).toBe(true);
  });

  it("links the site to its organisation by an identifier that exists", () => {
    expect((site?.["publisher"] as Record<string, unknown>)["@id"]).toBe(organisation?.["@id"]);
  });
});

describe("the structured data of the open data page (Dataset)", () => {
  const fichiers = [
    { fichier: "domaines.csv", adresse: `${ORIGINE}/donnees/domaines.csv` },
    { fichier: "etat.json", adresse: `${ORIGINE}/donnees/etat.json` },
    { fichier: "lisez-moi.txt", adresse: `${ORIGINE}/donnees/lisez-moi.txt` },
  ];
  for (const langue of ["fr", "en"] as const) {
    it(`${langue}: has what a dataset needs to be listed (a name, a description of 50 to 5000 characters, a licence, a distribution)`, () => {
      const d = lire(jsonLdDataset(ORIGINE, "2026-12-11T04:40:00.000Z", fichiers, langue));
      expect(d["@type"]).toBe("Dataset");
      expect(String(d["name"]).length).toBeGreaterThan(5);
      const description = String(d["description"]);
      expect(description.length).toBeGreaterThanOrEqual(50);
      expect(description.length).toBeLessThanOrEqual(5000);
      expect(absolue(d["license"])).toBe(true);
      expect(absolue(d["url"])).toBe(true);
      const distribution = d["distribution"] as Record<string, unknown>[];
      expect(distribution.length).toBe(2);
      for (const f of distribution) {
        expect(f["@type"]).toBe("DataDownload");
        expect(absolue(f["contentUrl"])).toBe(true);
        expect(f["encodingFormat"]).toMatch(/^(text\/csv|application\/json)$/);
      }
      expect(d["dateModified"]).toMatch(/^\d{4}-\d{2}-\d{2}/);
    });
  }
});

describe("the structured data of a page with a breadcrumb (BreadcrumbList)", () => {
  it("numbers its items from 1, names each, and gives each an absolute address", () => {
    const d = lire(
      jsonLdFilAriane(
        [
          { nom: "Accueil", chemin: "/" },
          { nom: "Les ministères", chemin: "/ministeres" },
          { nom: "Ministère de l’Exemple", chemin: "/ministeres/ministere-de-l-exemple" },
        ],
        ORIGINE,
      ),
    );
    expect(d["@type"]).toBe("BreadcrumbList");
    const items = d["itemListElement"] as Record<string, unknown>[];
    expect(items.map((i) => i["position"])).toEqual([1, 2, 3]);
    for (const i of items) {
      expect(i["@type"]).toBe("ListItem");
      expect(String(i["name"]).length).toBeGreaterThan(0);
      expect(absolue(i["item"])).toBe(true);
    }
  });

  it("never lets a name close its script", () => {
    const texte = jsonLdFilAriane([{ nom: "</script><b>", chemin: "/x" }], ORIGINE);
    expect(texte).not.toContain("<");
    expect(lire(texte)["itemListElement"]).toBeTruthy();
  });
});

describe("the structured data of the questions page (FAQPage)", () => {
  const chiffre = () => "42";
  for (const [langue, page, guillemets] of [
    ["fr", questionsFr, ["« ", " »"] as const],
    ["en", questionsEn, ["“", "”"] as const],
  ] as const) {
    it(`${langue}: every question of the page has its answer, in plain text and in the words of the page`, () => {
      const questions = questionsEnTexte(page, chiffre, guillemets);
      // The page holds one section per question, plus the list of the questions and the glossary.
      expect(questions.length).toBe(page.sections.length - 2);
      expect(questions.length).toBeGreaterThanOrEqual(5);
      for (const q of questions) {
        expect(q.question.trim(), q.question).not.toBe("");
        expect(q.reponse.trim().length, q.question).toBeGreaterThan(20);
        // No figure left to fill in, no object printed, no link markup.
        expect(q.reponse, q.question).not.toMatch(/\[object|undefined|\{|\}|<|>/);
      }
      const d = lire(jsonLdQuestions(questions));
      expect(d["@type"]).toBe("FAQPage");
      const entites = d["mainEntity"] as Record<string, unknown>[];
      expect(entites.length).toBe(questions.length);
      // The first question is the definition: « What is Sovermap? » (chantier 8, B.4).
      expect(String(entites[0]?.["name"]), langue).toMatch(langue === "fr" ? /Qu’est-ce que Sovermap/ : /What is Sovermap/);
      for (const e of entites) {
        expect(e["@type"]).toBe("Question");
        const reponse = e["acceptedAnswer"] as Record<string, unknown>;
        expect(reponse["@type"]).toBe("Answer");
        expect(String(reponse["text"]).length).toBeGreaterThan(20);
      }
    });
  }
});
