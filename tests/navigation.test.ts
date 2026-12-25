// The menu, the footer and the addresses of the merged pages: every page stays reachable, nothing is
// named by its path, and an old address leads to the section that took its place.
import { describe, expect, it } from "vitest";
import { ANCIENNES_ADRESSES, redirections } from "@/lib/anciennes-adresses";
import { PAGES_DE_TEXTE as TEXTES_FR } from "@/lib/i18n/fr-textes";
import { PAGES_DE_TEXTE as TEXTES_EN } from "@/lib/i18n/en-textes";
import { cheminFrancais, type Langue } from "@/lib/i18n/langue";
import { FAMILLES, famillesDeMenu, liensDuPied, PIED, placeDansLeMenu } from "@/lib/navigation";

const LANGUES: readonly Langue[] = ["fr", "en"];

describe("the menu and the footer", () => {
  it("has three families, each page named in words, in both languages", () => {
    for (const langue of LANGUES) {
      const familles = famillesDeMenu(langue);
      expect(familles.map((f) => f.cle)).toEqual(["explorer", "comprendre", "donnees"]);
      for (const f of familles) {
        expect(f.nom.length, f.cle).toBeGreaterThan(2);
        for (const l of f.liens) expect(l.texte, `${langue} ${l.vers}`).not.toMatch(/^\//);
      }
      for (const l of liensDuPied(langue)) expect(l.texte, `${langue} ${l.vers}`).not.toMatch(/^\//);
    }
  });

  it("keeps every text page reachable from the menu or the footer", () => {
    const portes = new Set([...FAMILLES.flatMap((f) => f.pages), ...PIED]);
    for (const pages of [TEXTES_FR, TEXTES_EN]) {
      for (const p of pages) expect(portes.has(cheminFrancais(p.chemin)), p.chemin).toBe(true);
    }
  });

  it("says where each page stands: itself, the list it belongs to, or its family alone", () => {
    for (const f of FAMILLES)
      for (const page of f.pages) expect(placeDansLeMenu(page)).toEqual({ famille: f.cle, page });
    for (const [adresse, page] of [
      ["/ministeres/ministere-de-la-justice", "/ministeres"],
      ["/ministeres/comparer", "/ministeres"],
      ["/societes/ovh-sas", "/societes"],
      ["/pays/etats-unis", "/societes"],
      ["/regions/53-bretagne", "/territoires"],
      ["/departements/25-doubs", "/territoires"],
      ["/communes/35238-rennes", "/territoires"],
      ["/groupements/243500139", "/territoires"],
    ])
      expect(placeDansLeMenu(adresse), adresse).toEqual({ famille: "explorer", page });
    expect(placeDansLeMenu("/journal/2026-12-24")).toEqual({ famille: "donnees", page: "/journal" });
    // The record of a site comes from every list of the family.
    expect(placeDansLeMenu("/radiographie/service.example")).toEqual({ famille: "explorer" });
    for (const adresse of ["/", ...PIED, undefined]) expect(placeDansLeMenu(adresse), String(adresse)).toEqual({});
  });

  it("lists a page once", () => {
    const tous = [...FAMILLES.flatMap((f) => f.pages), ...PIED];
    expect(new Set(tous).size).toBe(tous.length);
  });

  it("has no glossary page and no credits page any more: they are sections of two others", () => {
    for (const pages of [TEXTES_FR, TEXTES_EN]) {
      const chemins = pages.map((p) => cheminFrancais(p.chemin));
      expect(chemins).not.toContain("/glossaire");
      expect(chemins).not.toContain("/credits");
    }
    const sections = (pages: typeof TEXTES_FR, chemin: string) =>
      pages.find((p) => cheminFrancais(p.chemin) === chemin)?.sections.map((s) => s.ancre) ?? [];
    for (const pages of [TEXTES_FR, TEXTES_EN]) {
      expect(sections(pages, "/questions-frequentes")).toContain("glossaire");
      expect(sections(pages, "/sources")).toContain("credits");
    }
  });

  it("leave the attributions to the page of the open data, to which the page of the sources leads", () => {
    for (const pages of [TEXTES_FR, TEXTES_EN]) {
      const sources = pages.find((p) => cheminFrancais(p.chemin) === "/sources");
      // One line of sources: no title of a section that the contents would not name.
      expect(sources?.sources).toHaveLength(1);
      expect(JSON.stringify(sources?.sections)).toContain("/donnees#sources-du-jour");
    }
  });
});

describe("the merged pages' old addresses", () => {
  it("answer nothing behind a closed door, so that no redirect tells a page ever existed", () => {
    expect(redirections({})).toEqual([]);
    expect(redirections({ SITE_PUBLIC: "closed" })).toEqual([]);
  });

  it("are permanent redirects (301) in both languages to the section that took their place", () => {
    expect(redirections({ SITE_PUBLIC: "open" }).filter((r) => r.statusCode === 301)).toEqual([
      { source: "/glossaire", destination: "/questions-frequentes#glossaire", statusCode: 301 },
      { source: "/credits", destination: "/sources#credits", statusCode: 301 },
      { source: "/en/glossaire", destination: "/en/questions-frequentes#glossaire", statusCode: 301 },
      { source: "/en/credits", destination: "/en/sources#credits", statusCode: 301 },
    ]);
  });

  it("send the old « Comparer » address with its query to the page of its pair, by a 307, in both languages", () => {
    const comparer = redirections({ SITE_PUBLIC: "open" }).filter((r) => r.statusCode === 307);
    expect(comparer).toEqual([
      {
        source: "/ministeres/comparer",
        has: [
          { type: "query", key: "a", value: "(?<a>[a-z0-9-]{1,100})" },
          { type: "query", key: "b", value: "(?<b>[a-z0-9-]{1,100})" },
        ],
        destination: "/ministeres/comparer/aller?a=:a&b=:b",
        statusCode: 307,
      },
      {
        source: "/ministeres/comparer",
        has: [{ type: "query", key: "a", value: "(?<a>[a-z0-9-]{1,100})" }],
        missing: [{ type: "query", key: "b" }],
        destination: "/ministeres/comparer/aller?a=:a",
        statusCode: 307,
      },
      {
        source: "/en/ministeres/comparer",
        has: [
          { type: "query", key: "a", value: "(?<a>[a-z0-9-]{1,100})" },
          { type: "query", key: "b", value: "(?<b>[a-z0-9-]{1,100})" },
        ],
        destination: "/en/ministeres/comparer/aller?a=:a&b=:b",
        statusCode: 307,
      },
      {
        source: "/en/ministeres/comparer",
        has: [{ type: "query", key: "a", value: "(?<a>[a-z0-9-]{1,100})" }],
        missing: [{ type: "query", key: "b" }],
        destination: "/en/ministeres/comparer/aller?a=:a",
        statusCode: 307,
      },
    ]);
  });

  it("lead to a section that exists", () => {
    for (const a of ANCIENNES_ADRESSES) {
      const [page, ancre] = a.vers.split("#");
      for (const pages of [TEXTES_FR, TEXTES_EN]) {
        const p = pages.find((x) => cheminFrancais(x.chemin) === page);
        expect(
          p?.sections.some((s) => s.ancre === ancre),
          a.vers,
        ).toBe(true);
      }
    }
  });
});
