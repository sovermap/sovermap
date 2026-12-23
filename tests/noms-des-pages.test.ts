// One name per page, in each language: the menu's, the breadcrumb's, the heading's, the start of the tab's and the site
// map's are the same words (lib/i18n/navigateur-coque.ts). A page that changes its name changes it everywhere.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { donneesOuvertes as donneesEn } from "@/lib/i18n/en-donnees";
import { PAGES_DE_TEXTE as TEXTES_EN } from "@/lib/i18n/en-textes";
import { donneesOuvertes as donneesFr } from "@/lib/i18n/fr-donnees";
import { PAGES_DE_TEXTE as TEXTES_FR } from "@/lib/i18n/fr-textes";
import { chemin, cheminFrancais, LANGUES, type Langue } from "@/lib/i18n/langue";
import { NOMS_COURTS } from "@/lib/i18n/navigateur-coque";
import { famillesDeMenu, liensDuPied } from "@/lib/navigation";
import type { Segment } from "@/lib/textes";

const TEXTES = { fr: TEXTES_FR, en: TEXTES_EN } as const;
const lisible = (s: string) => s.replaceAll(/[\u00a0\u202f]/g, " ");

/** The pages of data: the section of the dictionary that holds their words, and their component. */
const PAGES = {
  "/ministeres": { section: "ministeres", composant: "Ministeres" },
  "/societes": { section: "societes", composant: "Societes" },
  "/territoires": { section: "territoires", composant: "Territoires" },
  "/demarches": { section: "demarches", composant: "Demarches" },
  "/journal": { section: "journal", composant: "Journal" },
  "/donnees": { section: "donnees", composant: "Donnees" },
  "/qualite": { section: "qualite", composant: "Qualite" },
} as const;

/** The name that the menu or the footer gives to each address. */
const nomsDuMenu = (langue: Langue) =>
  new Map(
    [...famillesDeMenu(langue).flatMap((f) => f.liens), ...liensDuPied(langue)].map((l) => [l.vers, l.texte] as const),
  );

/** The links of a text page, with their words. */
const liensDe = (langue: Langue, adresse: string) => {
  const page = TEXTES[langue].find((p) => cheminFrancais(p.chemin) === adresse);
  const segments = (page?.sections ?? []).flatMap((s) =>
    s.blocs.flatMap((b) => ("liste" in b ? b.liste.flat() : b.paragraphe)),
  );
  return segments.flatMap((s: Segment) => (typeof s === "object" && "lien" in s ? [s] : []));
};

describe.each(LANGUES)("the name of a page (%s)", (langue) => {
  const d = dictionnaire(langue);
  const menu = nomsDuMenu(langue);

  it("is, for a page of data, the menu's: its heading, its breadcrumb, the start of its tab", () => {
    for (const [adresse, { section, composant }] of Object.entries(PAGES)) {
      const nom = menu.get(chemin(langue, adresse));
      expect(nom, adresse).toBeDefined();
      const titre = section === "donnees" ? { fr: donneesFr, en: donneesEn }[langue].titre : d[section].titre;
      expect(titre, adresse).toBe(nom);
      expect(d.coque.navigation[section], adresse).toBe(nom);
      expect(
        d.meta.titresDePages[adresse]?.startsWith(nom ?? "?"),
        `${adresse} : ${d.meta.titresDePages[adresse]}`,
      ).toBe(true);
      const code = readFileSync(`components/pages/${composant}.tsx`, "utf8");
      expect(code, composant).toContain("<TitrePage>{t.titre}</TitrePage>");
      expect(code.includes(`navigation.${section}, chemin: chemin(langue, "${adresse}")`), composant).toBe(true);
    }
  });

  it("is, for a text page, the menu's or the footer's: its heading, and the start of its tab", () => {
    const pages = TEXTES[langue];
    expect(pages.map((p) => cheminFrancais(p.chemin)).sort()).toEqual(Object.keys(NOMS_COURTS[langue]).sort());
    for (const page of pages) {
      expect(menu.get(page.chemin), page.chemin).toBe(page.titre);
      const onglet = d.meta.titresDePages[cheminFrancais(page.chemin)];
      if (onglet !== undefined) expect(onglet.startsWith(page.titre), `${page.chemin} : ${onglet}`).toBe(true);
    }
  });

  it("is the site map's, which lists every page of the menu and of the footer but itself", () => {
    const plan = new Map(liensDe(langue, "/plan-du-site").map((l) => [l.vers, lisible(l.lien)] as const));
    for (const [adresse, nom] of menu) {
      if (adresse === chemin(langue, "/plan-du-site")) continue;
      expect(plan.get(adresse), adresse).toBe(lisible(nom));
    }
    expect(plan.get(chemin(langue, "/"))).toBe(d.coque.navigation.accueil);
    expect(plan.get(chemin(langue, "/ministeres/comparer"))).toBe(lisible(d.ministeres.comparer.titre));
  });

  it("is said by the text pages that lead to it by its name alone", () => {
    // A link may be a phrase of its sentence; one that is a name is the page's name: never an older one.
    const anciens =
      langue === "fr"
        ? ["Qualité", "Sociétés", "Démarches", "Journal", "Données", "Questions fréquentes", "Questions", "Sources"]
        : [
            "Quality",
            "Companies",
            "Procedures",
            "Journal",
            "Data",
            "Frequently asked questions",
            "Questions",
            "Sources",
          ];
    for (const p of TEXTES[langue])
      for (const l of liensDe(langue, cheminFrancais(p.chemin)))
        expect(anciens, `${p.chemin} → ${l.vers}`).not.toContain(lisible(l.lien));
  });
});
