// Tests of the pages rendered on demand and of their shared cache (D.4; chantier 7, B.1): nothing behind a closed door;
// behind an open door, kept by Vercel's CDN only, until the deployment that follows the next publication.
import { describe, expect, it } from "vitest";
import { A_LA_DEMANDE, CACHE_A_LA_DEMANDE, enTetesDeCache } from "@/lib/cache";

describe("the shared cache of the pages rendered on demand (D.4)", () => {
  it("adds nothing behind a closed door", () => {
    expect(enTetesDeCache({})).toEqual([]);
    expect(enTetesDeCache({ SITE_PUBLIC: "closed" })).toEqual([]);
  });

  it("keeps each of them, in both languages, until the next publication, through Vercel's CDN header only", () => {
    const regles = enTetesDeCache({ SITE_PUBLIC: "open" });
    expect(regles.map((r) => r.source)).toEqual([...A_LA_DEMANDE, ...A_LA_DEMANDE.map((s) => `/en${s}`)]);
    for (const regle of regles) {
      expect(regle.headers).toEqual([{ key: "Vercel-CDN-Cache-Control", value: CACHE_A_LA_DEMANDE }]);
    }
    // A day at most: should a deployment after a publication fail, no page keeps the day before longer than that.
    expect(CACHE_A_LA_DEMANDE).toBe("max-age=86400, stale-while-revalidate=3600");
  });
});
