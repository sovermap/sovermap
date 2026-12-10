// Tests of the pages of answers (chantier 4, G.2): the questions and « Citer Sovermap » name the day's figures by key
// (never by hand), the figures are read from the day's files by the functions of lib/donnees/ and written in the page's
// language, each question has its anchor, and the two languages follow each other.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Chiffres } from "@/lib/donnees/atlas";
import type { Ministere } from "@/lib/donnees/ministeres";
import { type DonneesOuvertes } from "@/lib/donnees/ouvertes";
import type { IndexSocietes, SocieteIndex } from "@/lib/donnees/radiographie";
import { FICHIER_DE, fichiersDe, reponsesDe } from "@/lib/donnees/reponses";
import * as en from "@/lib/i18n/en-textes";
import * as fr from "@/lib/i18n/fr-textes";
import { Segments } from "@/components/texte/PageTexte";
import { ADRESSES_PORTE } from "@/lib/porte";
import { ecartsReponses, PAGES_DE_REPONSES } from "../scripts/lib/reponses-controle";
import { CLES_DONNEES, donneesDe, liensDe, type PageDeTexte, type Segment } from "@/lib/textes";

const chiffres: Chiffres = {
  chiffreTitre: {
    auMoinsPourcent: 10.7,
    domaines: 1435,
    probablePourcent: 6.3,
    nonDeterminePourcent: 22,
    mereNonTrouveePourcent: 3,
  },
  sousChiffreGouvFr: null,
  serveursDeNoms: null,
  messagerie: null,
};
const ministeres: Ministere[] = [
  { id: "00000000-0000-4000-8000-000000000001", nom: "Ministère A", slug: "ministere-a", domaines: [] },
  { id: "00000000-0000-4000-8000-000000000002", nom: "Ministère B", slug: "ministere-b", domaines: [] },
];
const societe = (): SocieteIndex => ({
  nom: "Société",
  pays: "FR",
  mere: null,
  paysMere: null,
  paysRetenu: null,
  categorie: "non déterminé",
  maillons: [],
  controle: null,
  mereCherchee: null,
  domaines: 1,
});
const exploitants: IndexSocietes = new Map([
  ["a", societe()],
  ["b", societe()],
  ["c", societe()],
]);
const ouvertes: DonneesOuvertes = {
  date: "2026-12-04",
  methode: "0.3.3",
  citer: "Sovermap, état publié du 2026-12-04, https://sovermap.com/donnees, Licence Ouverte 2.0.",
  sources: [],
};
const jour = {
  date: "2026-12-04",
  ouvertes,
  chiffres,
  ministeres,
  exploitants,
  pays: new Map([
    ["US", { domaines: 14648, domainesEtat: 408 }],
    ["FR", { domaines: 52000, domainesEtat: 1204 }],
  ]),
};

describe("the figures of the day (lib/donnees/reponses.ts)", () => {
  it("are text in the page's language, with the formats of that language", () => {
    const toutes = [...CLES_DONNEES];
    const NBSP = String.fromCharCode(0x202f);
    expect(reponsesDe("fr", jour, toutes)).toEqual({
      jour: "04/12/2026",
      reference: ouvertes.citer,
      domaines: `1${NBSP}435`,
      auMoins: `10,7${NBSP}%`,
      probable: `6,3${NBSP}%`,
      // Apart, as on the home page: never added to « maison mère non trouvée » (C.2 of chantier 5).
      nonDetermine: `22,0${NBSP}%`,
      mereNonTrouvee: `3,0${NBSP}%`,
      ministeres: "2",
      exploitants: "3",
      etatsUnis: "408",
      france: `1${NBSP}204`,
    });
    expect(reponsesDe("en", jour, toutes)).toMatchObject({
      domaines: "1,435",
      auMoins: "10.7%",
      nonDetermine: "22.0%",
    });
    // « 4 December 2026 », never cut: its spaces are no-break spaces.
    expect(reponsesDe("en", jour, ["jour"])).toEqual({ jour: "4 December 2026" });
  });

  it("count the United States' domains of the « État » perimeter as the country's page does, 0 when it has none", () => {
    expect(reponsesDe("fr", { ...jour, pays: new Map() }, ["etatsUnis"])).toEqual({ etatsUnis: "0" });
    expect(reponsesDe("fr", { ...jour, pays: new Map() }, ["france"])).toEqual({ france: "0" });
  });

  it("are missing, as a whole, when a file a figure needs does not read: the page is then an error", () => {
    expect(reponsesDe("fr", { ...jour, chiffres: null }, ["auMoins"])).toBeNull();
    expect(reponsesDe("fr", { ...jour, ministeres: null }, ["ministeres"])).toBeNull();
    expect(reponsesDe("fr", { ...jour, exploitants: null }, ["exploitants"])).toBeNull();
    expect(reponsesDe("fr", { ...jour, pays: null }, ["etatsUnis"])).toBeNull();
    // A state that is not published gives no reference: the page says so, in its language, never an error.
    const sans = { ...jour, ouvertes: { ...ouvertes, citer: null } };
    expect(reponsesDe("fr", sans, ["reference"])).toEqual({
      reference: "La référence à écrire paraît quand l’état du jour est publié.",
    });
    expect(reponsesDe("en", sans, ["reference"])).toEqual({
      reference: "The reference to write appears once the day’s state is published.",
    });
    // A figure the page does not name is not needed.
    expect(reponsesDe("fr", { date: "2026-12-04", ouvertes }, ["jour"])).toEqual({ jour: "04/12/2026" });
  });

  it("name the one file each comes from, and a page reads only the files it names", () => {
    expect(Object.keys(FICHIER_DE).sort()).toEqual([...CLES_DONNEES].sort());
    expect(fichiersDe([])).toEqual([]);
    expect(fichiersDe(["jour", "reference"])).toEqual([]);
    expect(fichiersDe(["auMoins", "probable", "domaines", "ministeres"])).toEqual([
      "agregats/chiffres.json",
      "index/ministeres.json",
    ]);
  });
});

/** Every sentence of a page, as plain text with the figures' keys in braces. */
const texte = (segments: readonly Segment[]) =>
  segments
    .map((s) =>
      typeof s === "string"
        ? s
        : "valeur" in s
          ? s.valeur
          : "citation" in s
            ? s.citation
            : "donnee" in s
              ? `{${s.donnee}}`
              : s.lien,
    )
    .join("");
const phrases = (p: PageDeTexte): string[] =>
  p.sections.flatMap((s) =>
    s.blocs.flatMap((b) => ("paragraphe" in b ? [texte(b.paragraphe)] : b.liste.map((e) => texte(e)))),
  );

const PAGES: [string, PageDeTexte][] = [
  ["questions fréquentes", fr.questionsFrequentes],
  ["questions fréquentes (en)", en.questionsFrequentes],
  ["citer", fr.citer],
  ["citer (en)", en.citer],
];

describe("the pages of answers (chantier 4, G.2)", () => {
  it("name only figures that exist, and the same ones in both languages", () => {
    for (const [nom, page] of PAGES) {
      for (const cle of donneesDe(page)) expect(CLES_DONNEES, `${nom} : ${cle}`).toContain(cle);
    }
    expect(donneesDe(en.questionsFrequentes)).toEqual(donneesDe(fr.questionsFrequentes));
    expect(donneesDe(en.citer)).toEqual(donneesDe(fr.citer));
    expect(donneesDe(fr.questionsFrequentes).length).toBeGreaterThan(8);
  });

  it("never write a figure of the day by hand: a percentage or a count of domains, companies or ministries", () => {
    for (const [nom, page] of PAGES) {
      const tout = [page.titre, page.description, page.chapo, ...phrases(page)].join("\n");
      expect(tout, nom).not.toMatch(
        /\d[\d\s\u00a0\u202f.,]*(?:%|\s*(?:domaines|domains|ministères|ministries|sociétés|companies|bodies|organismes|organisations))/i,
      );
    }
  });

  it("give each question its anchor, listed first, each link of the list leading to it", () => {
    for (const page of [fr.questionsFrequentes, en.questionsFrequentes]) {
      const [liste, ...suite] = page.sections;
      // The glossary closes the page (chantier 5, F): a section of definitions, not a question.
      expect(suite.at(-1)?.ancre).toBe("glossaire");
      const questions = suite.slice(0, -1);
      expect(liste?.ancre).toBe("questions");
      const ancres = questions.map((s) => s.ancre);
      expect(new Set(ancres).size).toBe(ancres.length);
      expect(ancres.every((a) => typeof a === "string" && /^[a-z0-9-]+$/.test(a))).toBe(true);
      const bloc = liste?.blocs[0];
      expect(bloc !== undefined && "liste" in bloc ? bloc.liste.length : 0).toBe(questions.length);
      const dedans = liensDe(page).filter((l) => l.startsWith(`${page.chemin}#`) && !l.endsWith("#glossaire"));
      expect(dedans.map((l) => l.split("#")[1])).toEqual(ancres);
      // Every question is a question, and a section has its own words.
      for (const q of questions) expect(q.titre, page.chemin).toMatch(/\?$/);
    }
  });

  it("answer each question in a few sentences, with a link to the page that proves it", () => {
    for (const page of [fr.questionsFrequentes, en.questionsFrequentes]) {
      for (const section of page.sections.slice(1, -1)) {
        const mots = section.blocs
          .flatMap((b) => ("paragraphe" in b ? [texte(b.paragraphe)] : b.liste.map((e) => texte(e))))
          .join(" ")
          .split(/\s+/).length;
        expect(mots, `${page.chemin}#${section.ancre}`).toBeGreaterThan(12);
        expect(mots, `${page.chemin}#${section.ancre}`).toBeLessThan(160);
        const liens = liensDe({ ...page, sections: [section], sources: [] });
        expect(liens.length, `${page.chemin}#${section.ancre}`).toBeGreaterThan(0);
      }
    }
  });

  it("keep the site's vocabulary: no « conforme » said of a site, an organisation is never a company", () => {
    for (const [nom, page] of PAGES) {
      const tout = phrases(page).join("\n");
      // « conforme » only in the sentence that says Sovermap never writes it.
      for (const ligne of tout.split("\n").filter((l) => /conforme|compliant/i.test(l))) {
        expect(ligne, nom).toMatch(/jamais|never/i);
      }
      expect(tout, nom).not.toMatch(/organisme public[^.]*\bsociété\b/i);
    }
  });

  it("name a company or a public body, never a company alone, wherever the operators are meant", () => {
    for (const page of [fr.questionsFrequentes, en.questionsFrequentes]) {
      const titre = page.sections.map((x) => x.titre ?? "").find((t) => /sociétés|companies/.test(t)) ?? "";
      expect(titre, page.chemin).toMatch(/organismes|public bodies/);
    }
    // The advice on how to write a citation names both too.
    expect(phrases(fr.citer).join("\n")).toContain("une société ou un organisme dont le siège");
    expect(phrases(en.citer).join("\n")).toContain("a company or a body whose headquarters");
  });

  it("keep their descriptions at about 155 characters, and say the truth about the English X-rays", () => {
    for (const page of [fr.questionsFrequentes, en.questionsFrequentes, fr.citer, en.citer]) {
      expect(page.description.length, page.chemin).toBeGreaterThanOrEqual(110);
      expect(page.description.length, page.chemin).toBeLessThanOrEqual(160);
    }
    // In English, the X-ray exists for the « État » scope only (components/pages/Radiographie.tsx): the answer says so.
    const anglaise = phrases(en.questionsFrequentes).find((p) => p.startsWith("Each domain in the")) ?? "";
    expect(anglaise).toContain("in the ‘State’ scope has its X-ray in English (the others, in French only)");
  });

  it("say that the SecNumCloud layer today never links a qualification to a company, and that « probable » is written too", () => {
    expect(phrases(fr.questionsFrequentes).join("\n")).toContain("aujourd’hui, les données publiées ne relient pas");
    expect(phrases(en.questionsFrequentes).join("\n")).toContain("today the published data do not link");
    expect(phrases(fr.questionsFrequentes).join("\n").replaceAll("\u00a0", " ")).toContain(
      "« probable » quand une seule le dit",
    );
    expect(phrases(en.questionsFrequentes).join("\n")).toContain("“probable” when only one says so");
  });

  it("have their own address, title and description, in both languages, listed in the footer and the site map", () => {
    expect(fr.questionsFrequentes.chemin).toBe("/questions-frequentes");
    expect(en.questionsFrequentes.chemin).toBe("/en/questions-frequentes");
    expect(fr.citer.chemin).toBe("/citer");
    expect(en.citer.chemin).toBe("/en/citer");
    const titres = [...fr.PAGES_DE_TEXTE, ...en.PAGES_DE_TEXTE].map((p) => p.titre);
    expect(new Set(titres).size).toBe(titres.length);
    const descriptions = [...fr.PAGES_DE_TEXTE, ...en.PAGES_DE_TEXTE].map((p) => p.description);
    expect(new Set(descriptions).size).toBe(descriptions.length);
    for (const liste of [fr.PAGES_DE_TEXTE, en.PAGES_DE_TEXTE]) {
      expect(liste).toContain(liste.find((p) => p.chemin.endsWith("/questions-frequentes")));
      expect(liste.some((p) => p.chemin.endsWith("/citer"))).toBe(true);
    }
    // The site map names both.
    for (const plan of [fr.planDuSite, en.planDuSite]) {
      const liens = liensDe(plan);
      expect(liens.some((l) => l.endsWith("/questions-frequentes"))).toBe(true);
      expect(liens.some((l) => l.endsWith("/citer"))).toBe(true);
    }
  });

  it("name the reference to cite, and nothing of the publisher", () => {
    for (const page of [fr.citer, en.citer]) {
      expect(donneesDe(page)).toContain("reference");
      expect(phrases(page).join("\n")).not.toMatch(/@|\bcontact\b/i);
    }
  });

  it("have each a real address in the door's list, in both languages: probe:prod and the e2e tests ask them (brief A.6)", () => {
    const chemins = new Set(ADRESSES_PORTE.map((a) => a.chemin));
    for (const page of [fr.questionsFrequentes, en.questionsFrequentes, fr.citer, en.citer]) {
      expect(chemins, page.chemin).toContain(page.chemin);
    }
    // A page that reads data answers the door's 404 behind a closed door, in a navigation of Next.js too.
    const interne = ADRESSES_PORTE.filter((a) => a.chemin === "/questions-frequentes" && a.entetes !== undefined);
    expect(interne.map((a) => a.attendu)).toEqual(["introuvable"]);
  });

  it("are checked by probe:prod, each with its address, its language and its title as the pages have them", () => {
    expect(PAGES_DE_REPONSES.map((p) => [p.chemin, p.langue, p.titre])).toEqual(
      [fr.questionsFrequentes, fr.citer, en.questionsFrequentes, en.citer].map((p) => [
        p.chemin,
        p.chemin.startsWith("/en/") ? "en" : "fr",
        p.titre,
      ]),
    );
  });

  it("mark the reference to cite as French on an English page (WCAG 3.1.2), and only the reference of a published state", () => {
    const rendu = (langue: "fr" | "en", reference: string) =>
      renderToStaticMarkup(
        createElement(Segments, { segments: [{ donnee: "reference" }], donnees: { reference }, langue }),
      );
    const reference = ouvertes.citer ?? "";
    expect(rendu("en", reference)).toBe(`<span lang="fr">${reference}</span>`);
    expect(rendu("fr", reference)).toBe(reference);
    // A state not published gives a sentence, in the page's language: no mark.
    const sans =
      reponsesDe("en", { ...jour, ouvertes: { ...ouvertes, citer: null } }, ["reference"])?.["reference"] ?? "";
    expect(rendu("en", sans)).toBe(sans);
  });
});

describe("the check of the pages of answers (scripts/lib/reponses-controle.ts)", () => {
  const [faq, , faqEn] = PAGES_DE_REPONSES;
  const page = (langue: string, titre: string, plus = "") =>
    `<html lang="${langue}"><head>${plus}</head><body><h1>${titre}</h1></body></html>`;

  it("finds nothing wrong with a page that answers in its language with its title and one H1", () => {
    if (faq === undefined || faqEn === undefined) throw new Error("pages");
    expect(ecartsReponses({ status: 200, texte: page("fr", faq.titre) }, faq, true)).toEqual([]);
    expect(ecartsReponses({ status: 200, texte: page("en", faqEn.titre) }, faqEn, true)).toEqual([]);
    // The title's no-break spaces may reach the page as entities.
    expect(ecartsReponses({ status: 200, texte: page("fr", faq.titre.replaceAll(" ", "&nbsp;")) }, faq, false)).toEqual(
      [],
    );
  });

  it("says what is wrong: a status, a language, a title, a second H1, a « noindex » once indexing is open", () => {
    if (faq === undefined) throw new Error("pages");
    expect(ecartsReponses({ status: 404, texte: "" }, faq, true)).toEqual(["/questions-frequentes répond 404"]);
    expect(ecartsReponses({ status: 200, texte: page("en", faq.titre) }, faq, true)).toEqual([
      "/questions-frequentes : pas en fr",
    ]);
    expect(ecartsReponses({ status: 200, texte: page("fr", "Autre") }, faq, true)).toEqual([
      "/questions-frequentes : son titre manque",
    ]);
    expect(ecartsReponses({ status: 200, texte: page("fr", faq.titre, "<h1>deux</h1>") }, faq, true)).toEqual([
      "/questions-frequentes : pas exactement un H1",
    ]);
    const ferme = '<meta name="robots" content="noindex, nofollow"/>';
    expect(ecartsReponses({ status: 200, texte: page("fr", faq.titre, ferme) }, faq, true)).toEqual([
      "/questions-frequentes : « noindex », alors que l'indexation est ouverte",
    ]);
    expect(ecartsReponses({ status: 200, texte: page("fr", faq.titre, ferme) }, faq, false)).toEqual([]);
  });
});
