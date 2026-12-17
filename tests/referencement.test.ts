// Tests of the foundations of indexing (D.7): the robots rule, the sitemaps, the site's structured data, the domains'
// index and the canonical page of a company's list. Made-up values, no network.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lireIndexDomaines } from "@/lib/donnees/domaines";
import { CHEMINS_HORS_INDEX, enTetesHorsIndex } from "@/lib/hors-index";
import { numeroDePage } from "@/lib/donnees/societes";
import { PAGES_DE_TEXTE as PAGES_DE_TEXTE_EN } from "@/lib/i18n/en-textes";
import { en } from "@/lib/i18n/en";
import { llms as llmsEn } from "@/lib/i18n/en-donnees";
import { fr } from "@/lib/i18n/fr";
import { llms } from "@/lib/i18n/fr-donnees";
import { mentionsLegales, PAGES_DE_TEXTE } from "@/lib/i18n/fr-textes";
import {
  ADRESSES_PAR_PLAN,
  metadonneesDuSite,
  indexDesPlans,
  jsonLdSite,
  metadonneesTexte,
  PLAN_VIDE,
  plan,
  robotsDe,
} from "@/lib/referencement";

describe("the robots rule of a page (D.7)", () => {
  it("closes every page until the door and indexing are open, then follows the indexing policy", () => {
    const ferme = {};
    const porteSeule = { SITE_PUBLIC: "open", SITE_INDEXING: "closed" };
    const ouvert = { SITE_PUBLIC: "open", SITE_INDEXING: "open" };
    expect(robotsDe(true, ferme)).toEqual({ index: false, follow: false });
    expect(robotsDe(true, { SITE_INDEXING: "open" })).toEqual({ index: false, follow: false });
    expect(robotsDe(true, porteSeule)).toEqual({ index: false, follow: false });
    expect(robotsDe(true, ouvert)).toEqual({ index: true, follow: true });
    expect(robotsDe(false, ouvert)).toEqual({ index: false, follow: true });
  });
});

describe("the sitemaps (D.7)", () => {
  it("says nothing while closed: an empty sitemap, as the door expects", () => {
    expect(PLAN_VIDE).toContain("<urlset");
    expect(PLAN_VIDE).not.toMatch(/<url>|<sitemap>/);
  });

  it("lists its two sitemaps by their absolute addresses", () => {
    const index = indexDesPlans("https://sovermap.com");
    expect([...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])).toEqual([
      "https://sovermap.com/plans/pages.xml",
      "https://sovermap.com/plans/radiographies.xml",
    ]);
  });

  it("writes each page's absolute address, escaped, with its date only when it is one", () => {
    const xml = plan("https://sovermap.com", [
      { chemin: "/radiographie/a.gouv.fr", date: "2026-11-21" },
      { chemin: "/societes/x?page=2&y=1" },
      { chemin: "/radiographie/b.gouv.fr", date: "hier" },
    ]);
    expect(xml).toContain(
      "<url><loc>https://sovermap.com/radiographie/a.gouv.fr</loc><lastmod>2026-11-21</lastmod></url>",
    );
    expect(xml).toContain("<loc>https://sovermap.com/societes/x?page=2&amp;y=1</loc>");
    expect(xml).toContain("<url><loc>https://sovermap.com/radiographie/b.gouv.fr</loc></url>");
  });

  it("never lists more than 50,000 addresses in one sitemap", () => {
    const adresses = Array.from({ length: ADRESSES_PAR_PLAN + 1 }, (_, i) => ({ chemin: `/radiographie/d${i}.fr` }));
    expect(plan("https://sovermap.com", adresses).match(/<url>/g)?.length).toBe(ADRESSES_PAR_PLAN);
    expect(plan("https://sovermap.com", adresses, true).match(/<url>/g)?.length).toBe(ADRESSES_PAR_PLAN);
  });

  it("lists each page in both languages, each with the alternates of both, the French one by default (plan K)", () => {
    const xml = plan("https://sovermap.com", [{ chemin: "/", date: "2026-11-21" }, { chemin: "/ministeres" }], true);
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])).toEqual([
      "https://sovermap.com/",
      "https://sovermap.com/en",
      "https://sovermap.com/ministeres",
      "https://sovermap.com/en/ministeres",
    ]);
    const alternatives =
      '<xhtml:link rel="alternate" hreflang="fr" href="https://sovermap.com/ministeres"/>' +
      '<xhtml:link rel="alternate" hreflang="en" href="https://sovermap.com/en/ministeres"/>' +
      '<xhtml:link rel="alternate" hreflang="x-default" href="https://sovermap.com/ministeres"/>';
    expect(xml).toContain(`<url><loc>https://sovermap.com/ministeres</loc>${alternatives}</url>`);
    expect(xml).toContain(`<url><loc>https://sovermap.com/en/ministeres</loc>${alternatives}</url>`);
    expect(xml).toContain("<url><loc>https://sovermap.com/en</loc><lastmod>2026-11-21</lastmod>");
  });
});

describe("the site's structured data (D.7, H.3)", () => {
  it("gives the site's name and home page, and Sovermap as an organization, as JSON that no « < » can close", () => {
    const texte = jsonLdSite("https://sovermap.com");
    expect(texte).not.toContain("<");
    expect(JSON.parse(texte)).toEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebSite",
          name: "Sovermap",
          alternateName: ["Sovermap — Qui héberge l’État ?", "Sovermap — Who hosts the French State?"],
          description: fr.site.description,
          inLanguage: ["fr", "en"],
          url: "https://sovermap.com/",
          publisher: { "@id": "https://sovermap.com/#organisation" },
        },
        {
          "@type": "Organization",
          "@id": "https://sovermap.com/#organisation",
          name: "Sovermap",
          description: fr.site.definition,
          url: "https://sovermap.com/",
          logo: "https://sovermap.com/apple-touch-icon.png",
          sameAs: ["https://github.com/sovermap", "https://github.com/sovermap/sovermap"],
        },
      ],
    });
  });

  it("says the same in English on the English pages: the description and the definition", () => {
    const graphe = (JSON.parse(jsonLdSite("https://sovermap.com", "en")) as { "@graph": Record<string, unknown>[] })["@graph"];
    expect(graphe[0]?.["description"]).toBe(en.site.description);
    expect(graphe[1]?.["description"]).toBe(en.site.definition);
  });

  it("names no person: the publisher is named on the legal notices only (the owner's point 05)", () => {
    expect(jsonLdSite("https://sovermap.com")).not.toMatch(/Person|author|founder|employee/);
  });
});

describe("the legal notices, out of the indexes (the owner's point 05)", () => {
  it("are « noindex, follow » once indexing opens, and the other text pages keep the site's rule", () => {
    const ancien = process.env["SITE_INDEXING"];
    const ancienne = process.env["SITE_PUBLIC"];
    process.env["SITE_INDEXING"] = "open";
    process.env["SITE_PUBLIC"] = "open";
    try {
      expect(metadonneesTexte(mentionsLegales).robots).toEqual({ index: false, follow: true });
      for (const p of PAGES_DE_TEXTE.filter((page) => page.horsIndex !== true)) {
        expect(metadonneesTexte(p).robots).toBeUndefined();
      }
    } finally {
      if (ancien === undefined) delete process.env["SITE_INDEXING"];
      else process.env["SITE_INDEXING"] = ancien;
      if (ancienne === undefined) delete process.env["SITE_PUBLIC"];
      else process.env["SITE_PUBLIC"] = ancienne;
    }
  });

  it("are the only pages kept out, in both languages, and the header's list says the same (plan K)", () => {
    const horsIndex = [...PAGES_DE_TEXTE, ...PAGES_DE_TEXTE_EN]
      .filter((p) => p.horsIndex === true)
      .map((p) => p.chemin);
    expect(horsIndex).toEqual(["/mentions-legales", "/en/mentions-legales"]);
    expect([...CHEMINS_HORS_INDEX]).toEqual(horsIndex);
  });

  it("get their « noindex, follow » header once indexing opens, after the site's own headers (the fresh review of PR 16)", async () => {
    expect(enTetesHorsIndex(false)).toEqual([]);
    expect(enTetesHorsIndex(true)).toEqual([
      { source: "/mentions-legales", headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] },
      { source: "/en/mentions-legales", headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] },
    ]);
    const anciens = { indexation: process.env["SITE_INDEXING"], porte: process.env["SITE_PUBLIC"] };
    process.env["SITE_INDEXING"] = "open";
    process.env["SITE_PUBLIC"] = "open";
    try {
      const regles = (await (await import("../next.config")).default.headers?.()) ?? [];
      const i = regles.findIndex((r) => r.source === "/mentions-legales");
      expect(i).toBeGreaterThan(regles.findIndex((r) => r.source === "/:path*"));
      expect(regles[i]?.headers).toEqual([{ key: "X-Robots-Tag", value: "noindex, follow" }]);
    } finally {
      if (anciens.indexation === undefined) delete process.env["SITE_INDEXING"];
      else process.env["SITE_INDEXING"] = anciens.indexation;
      if (anciens.porte === undefined) delete process.env["SITE_PUBLIC"];
      else process.env["SITE_PUBLIC"] = anciens.porte;
    }
  });
});

describe("the domains' index (D.2, D.7)", () => {
  it("keeps the domains, their perimeter and the day of their last confirmed change, and leaves out what is not one", () => {
    expect(
      lireIndexDomaines({
        domaines: [
          ["a.gouv.fr", 1, "2026-11-21"],
          ["b.fr", 0],
          ["c.fr", 1, "demain"],
          ["D.FR", 1],
          ["e.fr", 2],
          "f.fr",
        ],
      }),
    ).toEqual([
      { domaine: "a.gouv.fr", etat: true, date: "2026-11-21" },
      { domaine: "b.fr", etat: false, date: null },
      { domaine: "c.fr", etat: true, date: null },
    ]);
    expect(lireIndexDomaines({ domaines: "tous" })).toBeNull();
    expect(lireIndexDomaines(null)).toBeNull();
  });
});

describe("the page of a company's list (D.7, canonical address)", () => {
  it("is the one asked when it exists, otherwise the first", () => {
    expect(numeroDePage(450, 2)).toBe(2);
    expect(numeroDePage(450, 3)).toBe(3);
    expect(numeroDePage(450, 4)).toBe(1);
    expect(numeroDePage(450, 0)).toBe(1);
    expect(numeroDePage(450, Number.NaN)).toBe(1);
    expect(numeroDePage(0, 1)).toBe(1);
  });
});

describe("the titles of the pages whose name alone says too little (chantier 5, I)", () => {
  const NBSP = String.fromCharCode(0xa0);

  it("are used for the tab, and only there: a page without one keeps its own title", async () => {
    const { titreDePage } = await import("@/lib/referencement");
    expect(titreDePage("/journal", "Le journal", "fr")).toBe(`Le journal${NBSP}: changements d’hébergement des sites`);
    expect(titreDePage("/journal", "The journal", "en")).toBe("The journal: changes in public sites’ hosting");
    expect(titreDePage("/qualite", "La qualité", "fr")).toBe("La qualité");
  });

  it("each say what the page holds, are different from one another, and stay short enough for a result", async () => {
    const { fr } = await import("@/lib/i18n/fr");
    const { en } = await import("@/lib/i18n/en");
    for (const d of [fr, en]) {
      const titres = Object.values(d.meta.titresDePages);
      expect(titres).toHaveLength(6);
      expect(new Set(titres).size).toBe(titres.length);
      // Under about 60 characters in a result (Google cuts by width), « · Sovermap » that follows each one included.
      for (const t of titres) expect(d.meta.titre(t).length, t).toBeLessThanOrEqual(60);
    }
    // French typography: a no-break space before « : » and « ? », never a plain one.
    for (const t of Object.values(fr.meta.titresDePages)) expect(t, t).not.toMatch(/ [:?]/);
  });
});

describe("the brand name leads where a search engine reads it (chantier 6, H.1)", () => {
  it("opens the home's title, its description and the summary of llms.txt, in both languages", () => {
    expect(fr.meta.accueil).toMatch(/^Sovermap — /);
    expect(en.meta.accueil).toMatch(/^Sovermap — /);
    expect(fr.site.description).toMatch(/^Sovermap /);
    expect(en.site.description).toMatch(/^Sovermap /);
    expect(llms.resume).toMatch(/^Sovermap est un instrument de mesure public/);
    expect(llmsEn.resume).toMatch(/^Sovermap is a public measuring instrument/);
  });

  it("says what Sovermap is in the same sentence on the About page, in llms.txt and in the README (chantier 8, B.4)", () => {
    const lire = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
    const aPropos = JSON.stringify(PAGES_DE_TEXTE.find((p) => p.chemin === "/a-propos"));
    const aProposEn = JSON.stringify(PAGES_DE_TEXTE_EN.find((p) => p.chemin === "/en/a-propos"));
    expect(llms.resume.startsWith(fr.site.definition)).toBe(true);
    expect(llmsEn.resume.startsWith(en.site.definition)).toBe(true);
    expect(aPropos).toContain(JSON.stringify(fr.site.definition).slice(1, -1));
    expect(aProposEn).toContain(JSON.stringify(en.site.definition).slice(1, -1));
    expect(lire("README.md").replaceAll("\u00a0", " ")).toContain(fr.site.definition.replaceAll("\u00a0", " "));
  });

  it("names the site as an application, and keeps the other pages' titles ending with the name", () => {
    for (const langue of ["fr", "en"] as const) {
      const meta = metadonneesDuSite(langue);
      expect(meta.applicationName).toBe("Sovermap");
      expect(meta.title).toMatchObject({ template: "%s · Sovermap" });
    }
  });
});
