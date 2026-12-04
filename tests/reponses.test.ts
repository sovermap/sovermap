// Tests of the pages of answers (chantier 4, G.2): the questions and « Citer Sovermap » name the day's figures by key
// (never by hand), the figures are read from the day's files by the functions of lib/donnees/ and written in the page's
// language, each question has its anchor, and the two languages follow each other.
import { describe, expect, it } from "vitest";
import type { Chiffres } from "@/lib/donnees/atlas";
import type { Ministere } from "@/lib/donnees/ministeres";
import { type DonneesOuvertes } from "@/lib/donnees/ouvertes";
import type { IndexSocietes, SocieteIndex } from "@/lib/donnees/radiographie";
import { FICHIER_DE, fichiersDe, reponsesDe } from "@/lib/donnees/reponses";
import * as en from "@/lib/i18n/en-textes";
import * as fr from "@/lib/i18n/fr-textes";
import { ADRESSES_PORTE } from "@/lib/porte";
import { CLES_DONNEES, donneesDe, liensDe, type PageDeTexte, type Segment } from "@/lib/textes";

const chiffres: Chiffres = {
  chiffreTitre: { auMoinsPourcent: 10.7, domaines: 1435, probablePourcent: 6.3, nonDeterminePourcent: 22 },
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
  pays: new Map([["US", { domaines: 14648, domainesEtat: 408 }]]),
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
      nonDetermine: `22,0${NBSP}%`,
      ministeres: "2",
      exploitants: "3",
      etatsUnis: "408",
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
  });

  it("are missing, as a whole, when a file a figure needs does not read: the page is then an error", () => {
    expect(reponsesDe("fr", { ...jour, chiffres: null }, ["auMoins"])).toBeNull();
    expect(reponsesDe("fr", { ...jour, ministeres: null }, ["ministeres"])).toBeNull();
    expect(reponsesDe("fr", { ...jour, exploitants: null }, ["exploitants"])).toBeNull();
    expect(reponsesDe("fr", { ...jour, pays: null }, ["etatsUnis"])).toBeNull();
    expect(reponsesDe("fr", { ...jour, ouvertes: { ...ouvertes, citer: null } }, ["reference"])).toBeNull();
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
      expect(tout, nom).not.toMatch(/\d[\d\s  .,]*(?:%|\s*(?:domaines|domains|ministères|ministries|sociétés))/i);
    }
  });

  it("give each question its anchor, listed first, each link of the list leading to it", () => {
    for (const page of [fr.questionsFrequentes, en.questionsFrequentes]) {
      const [liste, ...questions] = page.sections;
      expect(liste?.ancre).toBe("questions");
      const ancres = questions.map((s) => s.ancre);
      expect(new Set(ancres).size).toBe(ancres.length);
      expect(ancres.every((a) => typeof a === "string" && /^[a-z0-9-]+$/.test(a))).toBe(true);
      const bloc = liste?.blocs[0];
      expect(bloc !== undefined && "liste" in bloc ? bloc.liste.length : 0).toBe(questions.length);
      const dedans = liensDe(page).filter((l) => l.startsWith(`${page.chemin}#`));
      expect(dedans.map((l) => l.split("#")[1])).toEqual(ancres);
      // Every question is a question, and a section has its own words.
      for (const q of questions) expect(q.titre, page.chemin).toMatch(/\?$/);
    }
  });

  it("answer each question in a few sentences, with a link to the page that proves it", () => {
    for (const page of [fr.questionsFrequentes, en.questionsFrequentes]) {
      for (const section of page.sections.slice(1)) {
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

  it("carry the AI's line for the questions, which inform the public on the administration, and not for « Citer »", () => {
    expect(fr.questionsFrequentes.ia).toBe(true);
    expect(en.questionsFrequentes.ia).toBe(true);
    expect(fr.citer.ia).toBe(false);
    expect(en.citer.ia).toBe(false);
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
});
