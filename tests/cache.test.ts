// Tests of the data pages' shared cache (D.4): nothing behind a closed door; behind an open door, ten minutes for a
// record and five minutes for an aggregated page, on Vercel's CDN only, so that a new day reaches every page soon.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CACHE_AGREGAT, CACHE_FICHE, enTetesDeCache } from "@/lib/cache";
import { PAGES_DE_TEXTE as PAGES_ANGLAISES } from "@/lib/i18n/en-textes";
import { PAGES_DE_TEXTE } from "@/lib/i18n/fr-textes";

const valeurDe = (regles: ReturnType<typeof enTetesDeCache>, source: string) =>
  regles.find((r) => r.source === source)?.headers;

describe("the data pages' shared cache (D.4)", () => {
  it("adds nothing behind a closed door", () => {
    expect(enTetesDeCache({})).toEqual([]);
    expect(enTetesDeCache({ SITE_PUBLIC: "closed" })).toEqual([]);
  });

  it("keeps a record ten minutes and an aggregated page five minutes, through Vercel's CDN header only", () => {
    const regles = enTetesDeCache({ SITE_PUBLIC: "open" });
    expect(valeurDe(regles, "/radiographie/:domaine")).toEqual([
      { key: "Vercel-CDN-Cache-Control", value: CACHE_FICHE },
    ]);
    expect(valeurDe(regles, "/journal/:date(\\d{4}-\\d{2}-\\d{2})")).toEqual([
      { key: "Vercel-CDN-Cache-Control", value: CACHE_FICHE },
    ]);
    for (const source of ["/", "/societes/:cle", "/ministeres/:slug", "/pays/:slug", "/qualite"]) {
      expect(valeurDe(regles, source)).toEqual([{ key: "Vercel-CDN-Cache-Control", value: CACHE_AGREGAT }]);
    }
    expect(regles.flatMap((r) => r.headers.map((h) => h.key))).not.toContain("Cache-Control");
    expect(CACHE_FICHE).toBe("max-age=600, stale-while-revalidate=600");
    expect(CACHE_AGREGAT).toBe("max-age=300, stale-while-revalidate=300");
  });

  // The owner's report of 04/12/2026: three minutes after the publication, the French home page still said « Dernière
  // collecte : 02/12/2026 ». Every page carries that date (Coque): the whole life of a page in the CDN, fresh then
  // stale, is bounded, and the state it is rendered from is at most five minutes old (tests/donnees-lecture.test.ts).
  it("never keeps a page, fresh then stale, longer than twenty minutes: every page carries the date of the last collection", () => {
    const duree = (valeur: string) =>
      [...valeur.matchAll(/(?:max-age|stale-while-revalidate)=(\d+)/g)].reduce((somme, m) => somme + Number(m[1]), 0);
    expect(duree(CACHE_AGREGAT)).toBeLessThanOrEqual(600);
    expect(duree(CACHE_FICHE)).toBeLessThanOrEqual(1200);
    const regles = enTetesDeCache({ SITE_PUBLIC: "open" });
    expect(regles.length).toBeGreaterThan(40);
    for (const regle of regles) {
      for (const entete of regle.headers) expect(duree(entete.value), regle.source).toBeLessThanOrEqual(1200);
    }
  });

  it("gives every page of app/ a rule, and leaves every route its own Cache-Control (the review of PR 22)", () => {
    const regles = enTetesDeCache({ SITE_PUBLIC: "open" });
    // A rule's source without its parameters' constraints (« /journal/:date(…) » reads « /journal/:date »).
    const sources = regles.map((r) => r.source.replace(/\(.*?\)(?=\/|$)/g, ""));
    const fichiers = readdirSync("app", { recursive: true, encoding: "utf8" }).map((f) => f.split(path.sep).join("/"));
    // A route group « (fr) » adds no segment to the address.
    const adresse = (fichier: string) =>
      `/${fichier
        .split("/")
        .slice(0, -1)
        .filter((s) => !/^\(.*\)$/.test(s))
        .join("/")}`.replace(/\[(\w+)\]/g, ":$1");
    const pages = fichiers.filter((f) => /(^|\/)page\.tsx$/.test(f)).map(adresse);
    expect(pages.length).toBeGreaterThan(25);
    for (const page of pages) expect(sources, page).toContain(page === "" ? "/" : page);
    // Each route answers with its own Cache-Control (« no-store » when it fails), or is a file made at build time; a rule
    // would override it, a failure included.
    const routes = fichiers.filter((f) => /(^|\/)route\.ts$/.test(f));
    expect(routes.length).toBeGreaterThan(3);
    for (const route of routes) {
      // A route of each language may answer through a module of lib/donnees/ (the search's index, the feed: plan K).
      const propre = readFileSync(path.join("app", route), "utf8");
      const modules = [...propre.matchAll(/from "@\/lib\/donnees\/([\w-]+)"/g)].map((m) =>
        readFileSync(path.join("lib", "donnees", `${m[1] ?? ""}.ts`), "utf8"),
      );
      const code = [propre, ...modules].join("\n");
      expect(/"Cache-Control"/.test(code) || /dynamic = "force-static"/.test(code), route).toBe(true);
      expect(sources, route).not.toContain(adresse(route));
    }
    // The journal's days by their date only: its feed is not a day.
    const jour = regles.find((r) => r.source.startsWith("/journal/:date"))?.source ?? "";
    const contrainte = new RegExp(`^${/\((.*)\)$/.exec(jour)?.[1] ?? ""}$`);
    expect(contrainte.test("2026-11-24")).toBe(true);
    expect(contrainte.test("flux.xml")).toBe(false);
  });

  it("keeps every text page like an aggregated page too: they carry the date of the last collection (the review of PR 22)", () => {
    const regles = enTetesDeCache({ SITE_PUBLIC: "open" });
    for (const page of [...PAGES_DE_TEXTE, ...PAGES_ANGLAISES]) {
      expect(valeurDe(regles, page.chemin), page.chemin).toEqual([
        { key: "Vercel-CDN-Cache-Control", value: CACHE_AGREGAT },
      ]);
    }
  });

  it("keeps each English page as its French one (plan K)", () => {
    const regles = enTetesDeCache({ SITE_PUBLIC: "open" });
    expect(valeurDe(regles, "/en/radiographie/:domaine")).toEqual([
      { key: "Vercel-CDN-Cache-Control", value: CACHE_FICHE },
    ]);
    expect(valeurDe(regles, "/en/journal/:date(\\d{4}-\\d{2}-\\d{2})")).toEqual([
      { key: "Vercel-CDN-Cache-Control", value: CACHE_FICHE },
    ]);
    for (const source of ["/en", "/en/societes/:cle", "/en/ministeres/:slug", "/en/pays/:slug", "/en/qualite"]) {
      expect(valeurDe(regles, source), source).toEqual([{ key: "Vercel-CDN-Cache-Control", value: CACHE_AGREGAT }]);
    }
    expect(regles.filter((r) => r.source.startsWith("/en")).length * 2).toBe(regles.length);
  });
});
