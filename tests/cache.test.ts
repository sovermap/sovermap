// Tests of the views computed on demand and of their shared cache (D.4): nothing behind a closed door; behind an open
// door, kept by Vercel's CDN only, until the deployment that follows the next publication. The routing that sends their
// addresses to them is lib/vues.ts.
import { describe, expect, it } from "vitest";
import { A_LA_DEMANDE, CACHE_A_LA_DEMANDE, enTetesDeCache, FICHES_PREPAREES } from "@/lib/cache";
import { reecrituresDeVues, VUES } from "@/lib/vues";

describe("the shared cache of the views computed on demand (D.4)", () => {
  it("adds nothing behind a closed door", () => {
    expect(enTetesDeCache({})).toEqual([]);
    expect(enTetesDeCache({ SITE_PUBLIC: "closed" })).toEqual([]);
  });

  it("keeps each of them, in both languages, until the next publication, through Vercel's CDN header only", () => {
    const regles = enTetesDeCache({ SITE_PUBLIC: "open" });
    const attendues = [
      ...A_LA_DEMANDE,
      ...VUES.flatMap((v) => v.cles.map(() => v.publique)),
      ...A_LA_DEMANDE.map((s) => `/en${s}`),
      ...VUES.flatMap((v) => v.cles.map(() => `/en${v.publique}`)),
    ];
    expect(regles.map((r) => r.source).sort()).toEqual(attendues.sort());
    for (const regle of regles) {
      expect(regle.headers).toEqual([{ key: "Vercel-CDN-Cache-Control", value: CACHE_A_LA_DEMANDE }]);
    }
    // A day at most: should a deployment after a publication fail, no page keeps the day before longer than that.
    expect(CACHE_A_LA_DEMANDE).toBe("max-age=86400, stale-while-revalidate=3600");
  });

  it("keeps a record page's address only when its query carries the key of a view: the page prepared at build has no rule", () => {
    const regles = enTetesDeCache({ SITE_PUBLIC: "open" });
    for (const fiche of FICHES_PREPAREES) {
      const siennes = regles.filter((r) => r.source === fiche || r.source === `/en${fiche}`);
      const vue = VUES.find((v) => v.publique === fiche);
      // Each rule of a record page that has views holds a condition on one key of the view; the others have none.
      expect(siennes.length, fiche).toBe(vue === undefined ? 0 : vue.cles.length * 2);
      for (const regle of siennes) expect(regle.has, fiche).toHaveLength(1);
    }
  });
});

describe("the routing of the views (lib/vues.ts)", () => {
  it("sends nothing anywhere behind a closed door: the door's own rewrite answers", () => {
    expect(reecrituresDeVues({})).toEqual([]);
    expect(reecrituresDeVues({ SITE_PUBLIC: "closed" })).toEqual([]);
  });

  it("rewrites an address to its view only when its query carries one of the view's keys, in both languages", () => {
    const reecritures = reecrituresDeVues({ SITE_PUBLIC: "open" });
    expect(reecritures).toContainEqual({
      source: "/radiographie/:domaine",
      destination: "/vues/radiographie/:domaine",
      has: [{ type: "query", key: "mode" }],
    });
    expect(reecritures).toContainEqual({
      source: "/en/societes/:cle",
      destination: "/en/vues/societes/:cle",
      has: [{ type: "query", key: "page" }],
    });
    expect(reecritures.length).toBe(VUES.reduce((n, v) => n + v.cles.length, 0) * 2);
    for (const r of reecritures) expect(r.has).toHaveLength(1);
  });

  it("names a record page prepared at build as the public address of each view", () => {
    for (const v of VUES) expect(FICHES_PREPAREES).toContain(v.publique);
    for (const source of A_LA_DEMANDE) expect(source.startsWith("/vues/")).toBe(true);
  });
});
