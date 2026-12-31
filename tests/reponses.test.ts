// Tests of the pages of answers: the questions and « Citer Sovermap » name by key the day's figures and the first
// sentences of other pages (never by hand), which are read from the day's files by the functions of lib/donnees/ and
// written in the page's language; each question has its anchor, and the two languages follow each other.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Chiffres } from "@/lib/donnees/atlas";
import type { DomaineServi, Ministere } from "@/lib/donnees/ministeres";
import { type DonneesOuvertes } from "@/lib/donnees/ouvertes";
import type { IndexSocietes, SocieteIndex } from "@/lib/donnees/radiographie";
import { FICHIERS_DE, fichiersDe, type LuDuJour, reponsesDe, SITE_DES_IMPOTS } from "@/lib/donnees/reponses";
import * as en from "@/lib/i18n/en-textes";
import * as fr from "@/lib/i18n/fr-textes";
import { Segments } from "@/components/texte/PageTexte";
import { ADRESSES_PORTE } from "@/lib/porte";
import { ecartsReponses, PAGES_DE_REPONSES } from "../scripts/lib/reponses-controle";
import { CLES_DONNEES, donneesDe, liensDe, type PageDeTexte, PHRASES_DU_JOUR, type Segment } from "@/lib/textes";
import { sansAttaches } from "./rendu-serveur";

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
const societe = (nom: string, pays: string, domaines: number): SocieteIndex => ({
  nom,
  pays,
  mere: null,
  paysMere: null,
  paysRetenu: pays,
  categorie: pays === "FR" ? "France" : "hors d'Europe",
  maillons: [],
  controle: null,
  mereCherchee: null,
  domaines,
});
const exploitants: IndexSocietes = new Map([
  ["alpha", societe("Alpha SAS", "FR", 40000)],
  ["beta", societe("Beta SA", "FR", 12000)],
  ["gamma", societe("Gamma Inc.", "US", 14648)],
]);
const ouvertes: DonneesOuvertes = {
  date: "2026-12-04",
  methode: "0.3.3",
  citer: "Sovermap, état publié du 2026-12-04, https://sovermap.com/donnees, Licence Ouverte 2.0.",
  sources: [],
};
/** The State's sites: 30 of Alpha, 12 of Beta, 4 of Gamma, one whose operator is not known, two that do not answer. */
const sitesDeLEtat: DomaineServi[] = [
  ...(
    [
      ["alpha", 30],
      ["beta", 12],
      ["gamma", 4],
      [null, 1],
    ] as const
  ).flatMap(([cle, n]) =>
    Array.from({ length: n }, (_, i) => ({
      domaine: `${cle ?? "inconnu"}-${i}.gouv.example`,
      societe: cle,
      categorie: cle === null ? ("non déterminé" as const) : ("France" as const),
      ...(cle === null ? { motif: "exploitant-inconnu" as const } : {}),
    })),
  ),
  ...[0, 1].map((i) => ({
    domaine: `muet-${i}.gouv.example`,
    societe: null,
    categorie: "non déterminé" as const,
    motif: "ne-repond-pas" as const,
  })),
];
/** The ministries' sites: two of Alpha, one of Gamma. */
const sites: DomaineServi[] = (["alpha", "alpha", "gamma"] as const).map((cle, i) => ({
  domaine: `site-${i}.gouv.example`,
  societe: cle,
  categorie: cle === "alpha" ? "France" : "hors d'Europe",
}));
const jour: LuDuJour = {
  date: "2026-12-04",
  ouvertes,
  chiffres,
  ministeres,
  exploitants,
  sites,
  sitesDeLEtat,
  impots: "non publié",
  collectivites: { total: 200, horsUE: 25, france: 150, ueHorsFrance: 15, nonDetermine: 8, neRepondPas: 2 },
};
/** A sentence with plain spaces. */
const lisible = (phrase: string | undefined) => (phrase ?? "").replaceAll(/[\u00a0\u202f]/g, " ");

describe("the answers of the day (lib/donnees/reponses.ts)", () => {
  it("are text in the page's language, with the formats of that language", () => {
    const FINE = String.fromCharCode(0x202f);
    const chiffresDuJour = CLES_DONNEES.filter((c) => !PHRASES_DU_JOUR.has(c));
    expect(reponsesDe("fr", jour, chiffresDuJour)).toEqual({
      jour: "4\u00a0décembre\u00a02026",
      reference: ouvertes.citer,
      domaines: `1${FINE}435`,
      auMoins: `10,7${FINE}%`,
      probable: `6,3${FINE}%`,
      // Apart, as on the home page: never added to « maison mère non trouvée ».
      nonDetermine: `22,0${FINE}%`,
      mereNonTrouvee: `3,0${FINE}%`,
      // What the four parts leave of a hundred: 100 - 10.7 - 6.3 - 22 - 3.
      dansLUnion: `58,0${FINE}%`,
      ministeres: "2",
    });
    expect(reponsesDe("en", jour, chiffresDuJour)).toMatchObject({
      domaines: "1,435",
      auMoins: "10.7%",
      nonDetermine: "22.0%",
    });
    // « 4 December 2026 », never cut: its spaces are no-break spaces.
    expect(reponsesDe("en", jour, ["jour"])).toEqual({ jour: "4\u00a0December\u00a02026" });
  });

  it("hold whole sentences, those that the pages of the site, the ministries, the countries and the territories say", () => {
    const francais = reponsesDe("fr", jour, [...PHRASES_DU_JOUR]);
    expect(lisible(francais?.sitesDesMinisteres)).toBe(
      "L’annuaire de l’État rattache trois sites mesurés à un ministère ou à un service. Alpha SAS en sert deux, plus que tout autre exploitant. Le siège retenu est en France pour deux sites et hors de l’Union européenne pour un.",
    );
    // Out of the State's sites that answer, as the headline figure counts them: 30 + 12 + 4 + 1.
    expect(lisible(francais?.paysEtatsUnis)).toBe(
      "4 des 47 sites de l’État qui répondent ont un exploitant dont le siège retenu est aux États-Unis. Cet exploitant est Gamma Inc.",
    );
    expect(lisible(francais?.paysFrance)).toBe(
      "42 des 47 sites de l’État qui répondent ont un exploitant dont le siège retenu est en France. Ces exploitants sont Alpha SAS (30 sites) et Beta SA (12).",
    );
    expect(lisible(francais?.collectivites)).toBe(
      "En France, 200 sites de collectivités sont mesurés. Le siège retenu est en France pour 150 sites, dans le reste de l’Union européenne pour 15 et hors de l’Union pour 25 (12,5 %). Pour huit autres, ce siège n’est pas connu : les mesures et les sources ne suffisent pas à le dire. Les deux autres ne répondent pas : le DNS, l’annuaire d’Internet, ne leur donne aucune adresse.",
    );
    const anglais = reponsesDe("en", jour, [...PHRASES_DU_JOUR]);
    expect(lisible(anglais?.sitesDesMinisteres)).toMatch(
      /^The state’s directory links three measured sites to a ministry or a government office\. Alpha SAS serves two of them, more than any other operator\. /,
    );
    expect(lisible(anglais?.paysEtatsUnis)).toMatch(
      /^4 of the 47 French government sites that answer use an operator whose reference headquarters is in the United States\. /,
    );
    expect(lisible(anglais?.collectivites)).toMatch(
      /^In France, 200 local authority sites are measured\. .+ and outside the EU for 25 \(12\.5%\)\. /,
    );
  });

  it("say the host of the tax site as its own page does, and that a day has no record of it, never a guess", () => {
    const societeVue = { cle: "alpha", nom: "Alpha SAS", pays: "FR", paysRetenu: "FR", mere: "sommet" as const };
    const site = {
      domaine: SITE_DES_IMPOTS,
      nomWeb: `www.${SITE_DES_IMPOTS}`,
      web: {
        etat: "ok",
        exploitants: [
          {
            role: "hébergé par",
            societe: { ...societeVue, nature: null },
            preuve: "reseau",
            niveau: "confirmé",
            niveauSociete: "confirmé",
          },
        ],
        horsUE: false,
        controle: { resolveur: "Quad9", accord: true },
        categorie: "France",
        niveau: "confirmé",
        cdn: [],
        raison: null,
      },
    } as unknown as Exclude<LuDuJour["impots"], "non publié" | null | undefined>;
    expect(lisible(reponsesDe("fr", { ...jour, impots: site }, ["impots"])?.impots)).toMatch(
      /^impots\.gouv\.fr est hébergé par Alpha SAS, dont le siège est en France\. /,
    );
    expect(lisible(reponsesDe("en", { ...jour, impots: site }, ["impots"])?.impots)).toMatch(
      /^impots\.gouv\.fr is hosted by Alpha SAS, headquartered in France\. /,
    );
    for (const langue of ["fr", "en"] as const) {
      const phrase = reponsesDe(langue, jour, ["impots"])?.impots ?? "";
      expect(phrase).toContain(SITE_DES_IMPOTS);
      expect(phrase, langue).not.toMatch(/héberg|hosted/);
    }
  });

  it("stay sentences when the day counts nothing: a country without a domain, no local authority's site yet", () => {
    const ici = sitesDeLEtat.filter((s) => s.societe === "alpha");
    const vide = reponsesDe("fr", { ...jour, sitesDeLEtat: ici, collectivites: "aucune" }, [...PHRASES_DU_JOUR]);
    expect(vide?.paysFrance).toMatch(/\.$/);
    expect(lisible(vide?.paysEtatsUnis)).toBe(
      "Aucun des 30 sites de l’État qui répondent n’a un exploitant dont le siège retenu est aux États-Unis.",
    );
    expect(vide?.collectivites).toMatch(/^Aucun site n’est encore rattaché à une collectivité/);
  });

  it("are missing, as a whole, when a file one of them needs does not read: the page is then an error", () => {
    const sansFichier: [Partial<LuDuJour>, Parameters<typeof reponsesDe>[2]][] = [
      [{ chiffres: null }, ["auMoins"]],
      [{ ministeres: null }, ["ministeres"]],
      [{ sites: null }, ["sitesDesMinisteres"]],
      [{ exploitants: null }, ["sitesDesMinisteres"]],
      [{ exploitants: null }, ["paysEtatsUnis"]],
      [{ sitesDeLEtat: null }, ["paysFrance"]],
      [{ impots: null }, ["impots"]],
      [{ collectivites: null }, ["collectivites"]],
    ];
    for (const [manque, cles] of sansFichier)
      expect(reponsesDe("fr", { ...jour, ...manque }, ["jour", ...cles]), cles[0]).toBeNull();
    // A state that is not published gives no reference: the page says so, in its language, never an error.
    const sans = { ...jour, ouvertes: { ...ouvertes, citer: null } };
    expect(reponsesDe("fr", sans, ["reference"])).toEqual({
      reference: "La référence à écrire paraît quand l’état du jour est publié.",
    });
    expect(reponsesDe("en", sans, ["reference"])).toEqual({
      reference: "The reference to copy appears once the day’s data is published.",
    });
    // A figure the page does not name is not needed.
    expect(reponsesDe("fr", { date: "2026-12-04", ouvertes }, ["jour"])).toEqual({
      jour: "4\u00a0décembre\u00a02026",
    });
  });

  it("name the files each comes from, and a page reads only the files it names, once each", () => {
    expect(Object.keys(FICHIERS_DE).sort()).toEqual([...CLES_DONNEES].sort());
    expect(fichiersDe([])).toEqual([]);
    expect(fichiersDe(["jour", "reference"])).toEqual([]);
    expect(fichiersDe(["auMoins", "probable", "domaines", "ministeres", "sitesDesMinisteres"])).toEqual([
      "agregats/chiffres.json",
      "index/ministeres.json",
      "index/exploitants.json",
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

describe("the pages of answers", () => {
  it("name only figures that exist, and the same ones in both languages", () => {
    for (const [nom, page] of PAGES) {
      for (const cle of donneesDe(page)) expect(CLES_DONNEES, `${nom} : ${cle}`).toContain(cle);
    }
    expect(donneesDe(en.questionsFrequentes)).toEqual(donneesDe(fr.questionsFrequentes));
    expect(donneesDe(en.citer)).toEqual(donneesDe(fr.citer));
    // Between them, the two pages name every key: none is kept that no page says.
    const nommees = new Set([...donneesDe(fr.questionsFrequentes), ...donneesDe(fr.citer)]);
    expect([...nommees].sort()).toEqual([...CLES_DONNEES].sort());
  });

  it("never write a figure of the day by hand: a percentage or a count of domains, companies or ministries", () => {
    for (const [nom, page] of PAGES) {
      const tout = [page.titre, page.description, page.chapo, ...phrases(page)].join("\n");
      expect(tout, nom).not.toMatch(
        /\d[\d\s\u00a0\u202f.,]*(?:%|\s*(?:domaines|domains|ministères|ministries|sociétés|companies|bodies|organismes|organisations))/i,
      );
    }
  });

  it("give each question its anchor, the same ones in both languages; the glossary closes the page", () => {
    for (const page of [fr.questionsFrequentes, en.questionsFrequentes]) {
      expect(page.sections.at(-1)?.ancre).toBe("glossaire");
      const questions = page.sections.slice(0, -1);
      const ancres = questions.map((s) => s.ancre);
      expect(new Set(ancres).size).toBe(ancres.length);
      expect(ancres.every((a) => typeof a === "string" && /^[a-z0-9-]+$/.test(a))).toBe(true);
      expect(ancres).toEqual(fr.questionsFrequentes.sections.slice(0, -1).map((s) => s.ancre));
      // Every question is a question.
      for (const q of questions) expect(q.titre, page.chemin).toMatch(/\?$/);
    }
  });

  it("start with what people ask, and answer it in the first words with the day's data", () => {
    for (const page of [fr.questionsFrequentes, en.questionsFrequentes]) {
      const debuts = page.sections.slice(0, 5).map((s) => {
        const [bloc] = s.blocs;
        const [segment] = bloc !== undefined && "paragraphe" in bloc ? bloc.paragraphe : [];
        return segment !== undefined && typeof segment !== "string" && "donnee" in segment ? segment.donnee : segment;
      });
      expect(debuts, page.chemin).toEqual([
        "impots",
        "sitesDesMinisteres",
        "paysEtatsUnis",
        page === fr.questionsFrequentes ? "Au moins " : "At least ",
        "paysFrance",
      ]);
    }
  });

  it("are written in short sentences: none over thirty words", () => {
    for (const [nom, page] of PAGES.slice(0, 2)) {
      const longues = page.sections
        .slice(0, -1)
        .flatMap((s) =>
          s.blocs.flatMap((b) => ("paragraphe" in b ? [texte(b.paragraphe)] : b.liste.map((e) => texte(e)))),
        )
        .flatMap((p) => p.split(/(?<=[.?!])\s+(?=[A-ZÉÀ{])/))
        .filter((p) => p.split(/\s+/).filter((m) => /[\p{L}\d]/u.test(m)).length > 30);
      // The law itself is said in two sentences, word for word as a lawyer would check them (docs/juridique.md, § 1.11).
      expect(longues, nom).toEqual([]);
    }
  });

  it("answer each question in a few sentences, with a link to the page that proves it", () => {
    for (const page of [fr.questionsFrequentes, en.questionsFrequentes]) {
      for (const section of page.sections.slice(0, -1)) {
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

  it("say that an operator is a company or a public body, never a company alone", () => {
    expect(phrases(fr.questionsFrequentes).join("\n")).toContain(
      "Un exploitant est la société, ou l’organisme public, qui tient le réseau où mène l’adresse du site.",
    );
    expect(phrases(en.questionsFrequentes).join("\n")).toContain("An operator is the company, or the public body,");
    // The advice on how to write a citation names both too.
    expect(phrases(fr.citer).join("\n")).toContain("une société ou un organisme dont le siège");
    expect(phrases(en.citer).join("\n")).toContain("a company or a body headquartered in");
  });

  it("keep their descriptions at about 155 characters, and say the truth about the English profiles", () => {
    for (const page of [fr.questionsFrequentes, en.questionsFrequentes, fr.citer, en.citer]) {
      expect(page.description.length, page.chemin).toBeGreaterThanOrEqual(110);
      expect(page.description.length, page.chemin).toBeLessThanOrEqual(160);
    }
    // In English, the profile exists for the « État » scope only (components/pages/Radiographie.tsx): the answers say so.
    const anglaises = phrases(en.questionsFrequentes).join("\n");
    expect(anglaises).toContain("in English for French government sites, in French only for the others");
    expect(anglaises).toContain("The profile of each site, in French, says which operator serves it");
  });

  it("link no site to a qualified service, which the DNS does not show, and say what « probable » means too", () => {
    const francais = phrases(fr.questionsFrequentes).join("\n").replaceAll("\u00a0", " ");
    const anglais = phrases(en.questionsFrequentes).join("\n");
    // A qualification is about a named service, never a company (docs/juridique.md).
    expect(francais).toContain("Elle porte sur un service désigné, jamais sur toute une société.");
    expect(francais).toContain("Le DNS ne montre pas quelle offre un site utilise");
    expect(anglais).toContain("The DNS does not show which service a site uses");
    expect(francais).toContain("Il est « probable » quand une seule le donne.");
    expect(anglais).toMatch(/“probable” when only one (?:does|gives it)/);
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

  it("have each a real address in the door's list, in both languages: probe:prod and the e2e tests ask them", () => {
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
    expect(sansAttaches(rendu("en", reference))).toBe(`<span class="reference" lang="fr">${reference}</span>`);
    expect(sansAttaches(rendu("fr", reference))).toBe(`<span class="reference">${reference}</span>`);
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
