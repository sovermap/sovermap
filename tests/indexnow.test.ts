// IndexNow: the rules of the submissions (scripts/indexnow/regles.mjs), the script itself against a
// made-up site and a made-up IndexNow (its fetch replaced by a module preloaded with --import), and the workflow's guards.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { CLE_INDEXNOW } from "../lib/indexnow";
import { ADRESSE_DU_PROJET } from "../pipeline/sources";
import { indexDesPlans, plan } from "../lib/referencement";
import { aEnvoyer, corps, issue, lots, pagesDe, plansDe, veille } from "../scripts/indexnow/regles.mjs";

const SITE = "https://sovermap.com";

describe("the rules of IndexNow", () => {
  it("reads the sitemaps the site writes, and only the site's addresses", () => {
    expect(plansDe(indexDesPlans(SITE))).toEqual([`${SITE}/plans/pages.xml`, `${SITE}/plans/radiographies.xml`]);
    const xml = plan(SITE, [
      { chemin: "/", date: "2026-12-02" },
      { chemin: "/ministeres/comparer?a=x&b=y", langues: ["fr"] },
      { chemin: "/radiographie/impots.gouv.fr", date: "2026-11-21", langues: ["fr"] },
    ]);
    expect(pagesDe(xml)).toEqual([
      { adresse: `${SITE}/`, jour: "2026-12-02" },
      { adresse: `${SITE}/en`, jour: "2026-12-02" },
      { adresse: `${SITE}/ministeres/comparer?a=x&b=y`, jour: null },
      { adresse: `${SITE}/radiographie/impots.gouv.fr`, jour: "2026-11-21" },
    ]);
    expect(pagesDe(xml.replaceAll(SITE, "https://exemple.test"))).toEqual([]);
    expect(plansDe(indexDesPlans("https://sovermap.com.exemple.test"))).toEqual([]);
  });

  it("sends the pages changed since yesterday, or every page at the opening, each once", () => {
    const pages = [
      { adresse: "a", jour: "2026-12-02" },
      { adresse: "b", jour: "2026-12-01" },
      { adresse: "c", jour: "2026-11-30" },
      { adresse: "d", jour: null },
      { adresse: "a", jour: "2026-12-02" },
    ];
    expect(veille(new Date("2026-12-02T23:47:00Z"))).toBe("2026-12-01");
    expect(aEnvoyer(pages, "2026-12-01", false)).toEqual(["a", "b"]);
    expect(aEnvoyer(pages, "2026-12-01", true)).toEqual(["a", "b", "c", "d"]);
  });

  it("cuts at 10,000 addresses a submission, with the key and its file", () => {
    const n = lots(Array.from({ length: 20_001 }, (_, i) => String(i)));
    expect(n.map((l) => l.length)).toEqual([10_000, 10_000, 1]);
    expect(corps(["https://sovermap.com/"], CLE_INDEXNOW)).toEqual({
      host: "sovermap.com",
      key: CLE_INDEXNOW,
      keyLocation: `https://sovermap.com/${CLE_INDEXNOW}.txt`,
      urlList: ["https://sovermap.com/"],
    });
    expect([200, 202, 429, 403, 422, 400].map(issue)).toEqual([
      "envoyé",
      "envoyé",
      "plus tard",
      "échec",
      "échec",
      "échec",
    ]);
  });
});

const DOSSIER = mkdtempSync(path.join(tmpdir(), "indexnow-"));
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));
const FAUX = `
import { appendFileSync, readFileSync } from "node:fs";
const scenario = JSON.parse(readFileSync(process.env.SCENARIO, "utf8"));
globalThis.fetch = async (adresse, init = {}) => {
  const u = String(adresse);
  appendFileSync(process.env.APPELS, JSON.stringify({ u, t: Date.now(), methode: init.method ?? "GET", corps: init.body ? JSON.parse(init.body) : null }) + "\\n");
  if (u in scenario.pages) return new Response(scenario.pages[u], { status: 200 });
  if (u === "https://api.indexnow.org/indexnow") return new Response(null, { status: scenario.reponse ?? 200 });
  return new Response(null, { status: 404 });
};
`;
const MODULE = path.join(DOSSIER, "faux.mjs");
writeFileSync(MODULE, FAUX);
let n = 0;
function lancer(pages: Record<string, string>, env: Record<string, string> = {}, reponse = 200) {
  n += 1;
  const scenario = path.join(DOSSIER, `${n}.json`);
  const appels = path.join(DOSSIER, `${n}.jsonl`);
  writeFileSync(scenario, JSON.stringify({ pages, reponse }));
  writeFileSync(appels, "");
  const r = spawnSync(process.execPath, ["--import", pathToFileURL(MODULE).href, "scripts/indexnow/envoyer.mjs"], {
    encoding: "utf8",
    env: { ...process.env, SCENARIO: scenario, APPELS: appels, ...env },
  });
  const liste = readFileSync(appels, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { u: string; t: number; methode: string; corps: { urlList: string[] } | null });
  return { code: r.status, sortie: r.stdout, appels: liste };
}
const aujourdhui = new Date().toISOString().slice(0, 10);

// Each run waits a second between two requests to the same host: a few seconds per run.
describe("the IndexNow script", { timeout: 60_000 }, () => {
  it("sends nothing while the sitemap is empty (the site closed to indexing)", () => {
    const vide = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n`;
    const r = lancer({ [`${SITE}/sitemap.xml`]: vide });
    expect(r.code).toBe(0);
    expect(r.sortie).toContain("rien à envoyer");
    expect(r.appels.filter((a) => a.methode === "POST")).toEqual([]);
  });

  it("sends today's changed pages, then every page with « tout »", () => {
    const pages = {
      [`${SITE}/sitemap.xml`]: indexDesPlans(SITE),
      [`${SITE}/plans/pages.xml`]: plan(SITE, [
        { chemin: "/", date: aujourdhui, langues: ["fr"] },
        { chemin: "/methode", langues: ["fr"] },
      ]),
      [`${SITE}/plans/radiographies.xml`]: plan(SITE, [
        { chemin: "/radiographie/impots.gouv.fr", date: "2026-11-21", langues: ["fr"] },
      ]),
    };
    const jour = lancer(pages);
    expect(jour.code).toBe(0);
    expect(jour.appels.filter((a) => a.methode === "POST").map((a) => a.corps?.urlList)).toEqual([[`${SITE}/`]]);
    const tout = lancer(pages, { TOUT: "true" });
    expect(tout.appels.filter((a) => a.methode === "POST").flatMap((a) => a.corps?.urlList ?? [])).toHaveLength(3);
    // A refusal of IndexNow turns the run red.
    expect(lancer(pages, {}, 403).code).toBe(1);
    // So does a « wait » (429): the batches left are not sent, and the run says so.
    const attendre = lancer(pages, { TOUT: "true" }, 429);
    expect(attendre.code).toBe(1);
    expect(attendre.sortie).toContain("à relancer plus tard");
    // At least a second between two requests to the site (CLAUDE.md): the site's requests, by their origin.
    const site = jour.appels.filter((a) => new URL(a.u).origin === SITE).map((a) => a.t);
    expect(site).toHaveLength(3);
    // Read on the fake's wall clock, at a millisecond: the script waits a full second on its monotonic clock.
    for (let i = 1; i < site.length; i += 1) expect((site[i] ?? 0) - (site[i - 1] ?? 0)).toBeGreaterThanOrEqual(999);
  });

  it("names the project's address in its user agent, as the collection does (it changes at the opening)", () => {
    expect(readFileSync("scripts/indexnow/envoyer.mjs", "utf8")).toContain(`(+${ADRESSE_DU_PROJET})`);
  });
});

describe("the IndexNow workflow", () => {
  const texte = readFileSync(".github/workflows/indexnow.yml", "utf8");
  it("runs every evening or by hand, with no right but reading, no secret, no package", () => {
    expect(texte).toMatch(/schedule:\n {4}- cron: "47 23 \* \* \*"/);
    expect(texte).toMatch(/^permissions: \{\}$/m);
    expect(texte).toMatch(/permissions:\n {6}contents: read\n/);
    expect(texte).not.toMatch(/secrets\.|GH_TOKEN|github\.token|npm ci/);
    expect(texte).toContain("persist-credentials: false");
    expect(texte).toContain("run: node scripts/indexnow/envoyer.mjs");
  });
});
