// Tests of the pages computed on demand and of their shared cache (D.4): nothing behind a closed door; behind an open
// door, kept by Vercel's CDN only, until the deployment that follows the next publication. The routing that sends the
// addresses of the views to them is lib/vues.ts.
import { existsSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  A_LA_DEMANDE,
  CACHE_A_LA_DEMANDE,
  enTetesDeCache,
  FICHES_A_LA_DEMANDE,
  FICHES_PREPAREES,
  FICHIERS_GARDES,
  TOUTES_LES_FICHES,
} from "@/lib/cache";
import { SITES_CHERCHES } from "@/lib/donnees/sites-cherches";
import { LANGUES } from "@/lib/i18n/langue";
import {
  estPreparee,
  PREPAREES_EN_PARTIE,
  redirectionsInternes,
  reecrituresDeVues,
  reecrituresPreparees,
  SUFFIXE_PREPARE,
  VUES,
} from "@/lib/vues";

/** The rules of the pages, without those of the fixed files. */
const reglesDesPages = () => enTetesDeCache({ SITE_PUBLIC: "open" }).filter((r) => !(r.source in FICHIERS_GARDES));

describe("the fixed files a browser keeps", () => {
  it("are kept a week for the icons, a day for the globe's map and the share images, and only those", () => {
    const regles = enTetesDeCache({ SITE_PUBLIC: "open" }).filter((r) => r.source in FICHIERS_GARDES);
    expect(regles).toHaveLength(Object.keys(FICHIERS_GARDES).length);
    for (const { source, headers } of regles) {
      expect(headers, source).toEqual([{ key: "Cache-Control", value: FICHIERS_GARDES[source] }]);
      expect(FICHIERS_GARDES[source], source).toMatch(
        source.includes("icon") ? /^public, max-age=604800$/ : /^public, max-age=86400, stale-while-revalidate=604800$/,
      );
      expect(existsSync(`public${source.replace("/:image*", "")}`), source).toBe(true);
    }
  });
});

describe("the shared cache of the pages computed on demand (D.4)", () => {
  it("adds nothing behind a closed door", () => {
    expect(enTetesDeCache({})).toEqual([]);
    expect(enTetesDeCache({ SITE_PUBLIC: "closed" })).toEqual([]);
  });

  it("keeps each of them, in both languages, until the next publication, through Vercel's CDN header only", () => {
    const regles = reglesDesPages();
    // The pages computed on demand by their address; then, for a prepared page, only the addresses whose query carries the
    // key of a view.
    const entieres = A_LA_DEMANDE;
    const attendues = [
      ...entieres,
      ...VUES.filter((v) => !FICHES_A_LA_DEMANDE.includes(v.publique)).flatMap((v) => v.cles.map(() => v.publique)),
      ...entieres.map((s) => `/en${s}`),
      ...VUES.filter((v) => !FICHES_A_LA_DEMANDE.includes(v.publique)).flatMap((v) =>
        v.cles.map(() => `/en${v.publique}`),
      ),
    ];
    expect(regles.map((r) => r.source).sort()).toEqual(attendues.sort());
    for (const regle of regles) {
      expect(regle.headers).toEqual([{ key: "Vercel-CDN-Cache-Control", value: CACHE_A_LA_DEMANDE }]);
    }
    // A day at most: should a deployment after a publication fail, no page keeps the day before longer than that.
    expect(CACHE_A_LA_DEMANDE).toBe("max-age=86400, stale-while-revalidate=3600");
  });

  it("keeps a company, a région or a département's address only when its query carries the key of a view: those prepared at build have no rule", () => {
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
    // The Expert view is a page of its own for the domains prepared at build only: any other domain answers it itself, so
    // that the router keeps the scroll of a page that goes to another view of the same route.
    const vueExpert = reecritures.filter((x) => x.has[0]?.key === "mode");
    expect(vueExpert.map((x) => x.destination)).toEqual([
      "/vues/radiographie/:domaine",
      "/en/vues/radiographie/:domaine",
    ]);
    // For the same domains as their prepared page, language by language.
    expect(vueExpert.map((x) => x.source)).toEqual(reecrituresPreparees({ SITE_PUBLIC: "open" }).map((x) => x.source));
    expect(reecritures.map((x) => x.source)).not.toContain("/radiographie/:domaine");
    expect(reecritures).toContainEqual({
      source: "/en/societes/:cle",
      destination: "/en/vues/societes/:cle",
      has: [{ type: "query", key: "page" }],
    });
    expect(reecritures.length).toBe(VUES.reduce((n, v) => n + v.cles.length, 0) * 2);
    for (const r of reecritures) expect(r.has).toHaveLength(1);
  });

  it("names a record page as the public address of each view", () => {
    for (const v of VUES) expect(TOUTES_LES_FICHES).toContain(v.publique);
    for (const v of VUES) expect(A_LA_DEMANDE).toContain(v.vue);
  });

  it("keeps the communes, the groups of communes and the Radiographies on demand, and no record page both prepared and on demand", () => {
    expect(A_LA_DEMANDE).toEqual(
      expect.arrayContaining(["/communes/:cle", "/groupements/:cle", "/radiographie/:domaine"]),
    );
    for (const fiche of FICHES_PREPAREES) expect(A_LA_DEMANDE).not.toContain(fiche);
    expect(FICHES_PREPAREES.filter((f) => FICHES_A_LA_DEMANDE.includes(f))).toEqual([]);
    expect(TOUTES_LES_FICHES).toHaveLength(FICHES_PREPAREES.length + FICHES_A_LA_DEMANDE.length);
  });
});

describe("the routing of the Radiographies prepared at build (lib/vues.ts)", () => {
  it("sends nothing anywhere behind a closed door", () => {
    expect(reecrituresPreparees({})).toEqual([]);
    expect(reecrituresPreparees({ SITE_PUBLIC: "closed" })).toEqual([]);
  });

  it("sends to their prepared page the domains the build prepares, and no other: « .gouv.fr », and in French the other sites people look for", () => {
    const reecritures = reecrituresPreparees({ SITE_PUBLIC: "open" });
    expect(reecritures.map((r) => r.destination)).toEqual([
      "/preparees/radiographie/:domaine",
      "/en/preparees/radiographie/:domaine",
    ]);
    const autres = SITES_CHERCHES.filter((d) => !d.endsWith(SUFFIXE_PREPARE));
    expect(autres.length).toBeGreaterThan(100);
    const essais = [
      ...SITES_CHERCHES,
      "a.b.gouv.fr",
      "inconnu.gouv.fr",
      "gouv.fr",
      "mairie.example",
      "xgouv.fr",
      "impots.gouv.fr.example",
      // A listed name with another before it, after it, or with another character for its dot.
      ...autres.slice(0, 20).flatMap((d) => [`www.${d}`, `${d}.example`, d.replaceAll(".", "x")]),
    ];
    for (const [i, langue] of LANGUES.entries()) {
      const source = reecritures[i]?.source ?? "";
      const debut = `${langue === "en" ? "/en" : ""}/radiographie/:domaine(`;
      expect(source.startsWith(debut), langue).toBe(true);
      // Next.js and Vercel anchor a rewrite's pattern at both ends, and refuse a source past 4,096 characters.
      const motif = new RegExp(`^(?:${source.slice(debut.length, -1)})$`);
      for (const d of essais) expect(motif.test(d), `${langue} : ${d}`).toBe(estPreparee(langue, d));
      expect(source.length, langue).toBeLessThan(4096);
    }
    expect(estPreparee("fr", "impots.gouv.fr") && estPreparee("en", "impots.gouv.fr")).toBe(true);
    expect(autres.every((d) => estPreparee("fr", d) && !estPreparee("en", d))).toBe(true);
    expect(["gouv.fr", "mairie.example", "xgouv.fr"].some((d) => estPreparee("fr", d))).toBe(false);
  });

  it("holds a view's key above the routing to the prepared page: an address with a key goes to its view first", () => {
    const vues = reecrituresDeVues({ SITE_PUBLIC: "open" });
    const toutes = [...vues, ...reecrituresPreparees({ SITE_PUBLIC: "open" })];
    expect(toutes.findIndex((r) => r.destination.startsWith("/vues/"))).toBeLessThan(
      toutes.findIndex((r) => r.destination.startsWith("/preparees/")),
    );
  });
});

describe("the internal addresses are no second public address (lib/vues.ts, next.config.ts)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("redirects nothing behind a closed door: every address answers the same 404", () => {
    expect(redirectionsInternes({})).toEqual([]);
    expect(redirectionsInternes({ SITE_PUBLIC: "closed" })).toEqual([]);
  });

  it("redirects each internal address, in both languages, permanently, to the public address of its page", () => {
    const redirections = redirectionsInternes({ SITE_PUBLIC: "open" });
    expect(redirections).toEqual(
      expect.arrayContaining([
        { source: "/preparees/radiographie/:domaine", destination: "/radiographie/:domaine", statusCode: 308 },
        { source: "/en/preparees/radiographie/:domaine", destination: "/en/radiographie/:domaine", statusCode: 308 },
        { source: "/vues/radiographie/:domaine", destination: "/radiographie/:domaine", statusCode: 308 },
        { source: "/vues/societes/:cle", destination: "/societes/:cle", statusCode: 308 },
        { source: "/en/vues/societes/:cle", destination: "/en/societes/:cle", statusCode: 308 },
      ]),
    );
    expect(redirections).toHaveLength((VUES.length + PREPAREES_EN_PARTIE.length) * 2);
  });

  it("covers every address a rewrite leads to, and no public address: the redirect never answers a public page", () => {
    const rewrites = [...reecrituresDeVues({ SITE_PUBLIC: "open" }), ...reecrituresPreparees({ SITE_PUBLIC: "open" })];
    const sources = redirectionsInternes({ SITE_PUBLIC: "open" }).map((x) => x.source);
    // Each destination of a rewrite is the source of a redirect: no internal address stays reachable.
    for (const { destination } of rewrites) expect(sources, destination).toContain(destination);
    // No redirect starts at an address a rewrite takes from (a public one): the public address would be sent in a circle.
    const publiques = rewrites.map((x) => x.source.replace(/\(.*\)/, ""));
    for (const source of sources) expect(publiques, source).not.toContain(source);
    for (const { destination } of redirectionsInternes({ SITE_PUBLIC: "open" })) {
      expect(destination).not.toMatch(/^(?:\/en)?\/(?:vues|preparees)\//);
    }
  });

  it("is what next.config.ts says: the redirects after the merged pages', and the rewrites unchanged, only behind an open door", async () => {
    const config = (await import("../next.config")).default;
    vi.stubEnv("SITE_PUBLIC", "closed");
    expect((await config.redirects?.()) ?? []).toEqual([]);
    vi.stubEnv("SITE_PUBLIC", "open");
    const redirections = (await config.redirects?.()) ?? [];
    const internes = redirectionsInternes({ SITE_PUBLIC: "open" });
    expect(redirections.slice(-internes.length)).toEqual(internes);
    const { beforeFiles } = (await config.rewrites?.()) as { beforeFiles: { source: string; destination: string }[] };
    expect(beforeFiles.map((x) => x.destination)).toEqual(
      expect.arrayContaining(["/preparees/radiographie/:domaine", "/en/vues/societes/:cle"]),
    );
  });
});
