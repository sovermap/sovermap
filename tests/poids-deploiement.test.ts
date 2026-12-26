// What a deployment weighs: the build says it in its log (scripts/poids-deploiement.ts), the deployment reads it back
// (scripts/deploiement/poids.mjs). The issue it may open is in tests/controle-script.test.ts.
import { spawnSync } from "node:child_process";
import { linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { lirePoidsDeLaProduction } from "../scripts/deploiement/poids.mjs";
import {
  CODE,
  familleDe,
  LIGNE,
  lirePoids,
  peser,
  POIDS_ATTEINT,
  POIDS_MAX,
  poidsDuJournal,
  SEULES,
} from "../scripts/poids-deploiement";

const DOSSIER = mkdtempSync(path.join(tmpdir(), "poids-"));
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

/** A small build, each file with its size: the home in both languages, a ministry with its pieces, a profile, the scripts. */
const construire = (nom: string, fichiers: readonly (readonly [string, number])[]) => {
  const dossier = path.join(DOSSIER, nom, ".next");
  for (const [fichier, octets] of fichiers) {
    const chemin = path.join(dossier, fichier);
    mkdirSync(path.dirname(chemin), { recursive: true });
    writeFileSync(chemin, "x".repeat(octets));
  }
  return dossier;
};
/** As Next.js leaves it on a computer. */
const ici = construire("ici", [
  ["server/app/index.html", 100],
  ["server/app/index.rsc", 40],
  ["server/app/index.segments/_full.segment.rsc", 10],
  ["server/app/en.html", 100],
  ["server/app/en/ministeres/culture.html", 60],
  ["server/app/en/ministeres/culture.meta", 5],
  ["server/app/en/ministeres/culture.segments/en/ministeres.segment.rsc", 7],
  ["server/app/preparees/radiographie/impots.gouv.fr.html", 50],
  ["server/app/(fr)/ministeres/[id]/page.js", 3],
  ["static/chunks/a.js", 20],
]);
/** The same pages, as Vercel's adapter gathers them in « output »; what Next.js wrote elsewhere does not count twice. */
const chezVercel = construire("vercel", [
  ["output/config.json", 999],
  ["output/functions/index.prerender-fallback.html", 100],
  ["output/functions/index.prerender-config.json", 6],
  ["output/functions/index.rsc.prerender-fallback.rsc", 40],
  ["output/functions/index.segments/_full.segment.rsc.prerender-fallback.rsc", 10],
  ["output/functions/en.prerender-fallback.html", 100],
  ["output/functions/en/ministeres/culture.prerender-fallback.html", 60],
  ["output/functions/en/ministeres/culture.segments/en/ministeres.segment.rsc.prerender-config.json", 7],
  ["output/functions/preparees/radiographie/impots.gouv.fr.prerender-fallback.html", 50],
  ["output/functions/plans/pages.xml.prerender-fallback.body", 9],
  ["output/functions/radiographie/[domaine].func/index.js", 3],
  ["output/static/_next/static/chunks/a.js", 20],
  ["output/static/icon.svg", 1],
  ["static/chunks/a.js", 20],
  ["server/app/index.html", 100],
]);

const lancer = (dossier: string) =>
  spawnSync(process.execPath, ["scripts/poids-deploiement.ts", dossier], { encoding: "utf8" });

describe("the weight of a deployment", () => {
  it("gives each file to the family of its page, in either language, here and at Vercel", () => {
    for (const [chemin, famille] of [
      ["index.html", SEULES],
      ["en.rsc", SEULES],
      ["en/methode.segments/en/methode/__PAGE__.segment.rsc", SEULES],
      ["ministeres.html", SEULES],
      ["ministeres.prerender-fallback.html", SEULES],
      ["robots.txt.prerender-config.json", SEULES],
      ["ministeres/culture.html", "ministeres"],
      ["ministeres/culture.rsc.prerender-fallback.rsc", "ministeres"],
      ["en/ministeres/culture.segments/_tree.segment.rsc", "ministeres"],
      ["en/ministeres/culture.segments/_tree.segment.rsc.prerender-config.json", "ministeres"],
      ["ministeres/comparer/a/b.html", "ministeres"],
      ["preparees/radiographie/impots.gouv.fr.html", "radiographie"],
      ["en/preparees/radiographie/impots.gouv.fr.segments/_full.segment.rsc", "radiographie"],
      ["preparees/radiographie/impots.gouv.fr.prerender-config.json", "radiographie"],
      ["plans/pages.xml.body", "plans"],
      ["plans/pages.xml.prerender-fallback.body", "plans"],
      ["(fr)/ministeres/[id]/page.js", CODE],
      ["(fr)/ministeres/[id]/page/build-manifest.json", CODE],
      ["radiographie/[domaine].func/.vc-config.json", CODE],
    ] as const) {
      expect(familleDe(chemin), chemin).toBe(famille);
      expect(familleDe(chemin.replaceAll("/", "\\")), chemin).toBe(famille);
    }
  });

  it("adds everything up: the bytes, the files, the pages", () => {
    expect(peser(ici)).toEqual({
      octets: 395,
      fichiers: 10,
      pages: 4,
      familles: {
        [SEULES]: { pages: 2, octets: 250 },
        ministeres: { pages: 1, octets: 72 },
        radiographie: { pages: 1, octets: 50 },
        [CODE]: { pages: 0, octets: 23 },
      },
    });
  });

  it("weighs at Vercel what its adapter gathered, and nothing twice", () => {
    expect(peser(chezVercel)).toEqual({
      octets: 406,
      fichiers: 12,
      pages: 4,
      familles: {
        [SEULES]: { pages: 2, octets: 256 },
        ministeres: { pages: 1, octets: 67 },
        radiographie: { pages: 1, octets: 50 },
        plans: { pages: 0, octets: 9 },
        [CODE]: { pages: 0, octets: 24 },
      },
    });
  });

  it("does not follow a link: Vercel names one function many times, and keeps it once", (essai) => {
    const lie = construire("lie", [
      ["output/functions/pays/[cle].func/index.js", 30],
      ["output/functions/pays/france.prerender-fallback.html", 5],
      ["output/static/a.js", 1],
    ]);
    const fonctions = path.join(lie, "output", "functions", "pays");
    try {
      symlinkSync(path.join(fonctions, "[cle].func"), path.join(fonctions, "france.func"), "junction");
    } catch {
      // A computer that lets nobody make a link.
      essai.skip();
    }
    linkSync(path.join(fonctions, "france.prerender-fallback.html"), path.join(DOSSIER, "copie.html"));
    expect(peser(lie)).toMatchObject({ octets: 36, fichiers: 3, pages: 1 });
  });

  it("says it in one line of the log, that is read back, and never fails a build", () => {
    const r = lancer(ici);
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout.trim().split("\n")).toHaveLength(1);
    const journal = ["▲ Next.js", "poids : une autre ligne", ...r.stdout.trim().split("\n"), "Build Completed"];
    expect(poidsDuJournal(journal)).toEqual(peser(ici));
    const absente = lancer(path.join(DOSSIER, "absente"));
    expect(absente.status).toBe(0);
    expect(absente.stdout).toContain("n'a pas pu être pesé");
    expect(poidsDuJournal(absente.stdout.split("\n"))).toBeNull();
    // Vercel would put its pages elsewhere: no page is counted, and that is no weight.
    const vide = construire("vide", [
      ["server/app/page.js", 3],
      ["static/chunks/a.js", 20],
    ]);
    expect(poidsDuJournal(lancer(vide).stdout.trim().split("\n"))).toBeNull();
  });

  it("reads back only what it wrote", () => {
    const juste = { octets: 10, fichiers: 2, pages: 1, familles: { "pages seules": { pages: 1, octets: 10 } } };
    expect(lirePoids(JSON.stringify(juste))).toEqual(juste);
    for (const faux of [
      "",
      "<html>",
      "null",
      JSON.stringify({ ...juste, octets: 0 }),
      JSON.stringify({ ...juste, pages: "1" }),
      JSON.stringify({ ...juste, familles: null }),
    ])
      expect(lirePoids(faux), faux).toBeNull();
    // A name of a family goes into an issue: nothing but a plain name does.
    const familles = { ...juste.familles, "<b>x</b>": { pages: 1, octets: 1 }, "@quelqu-un": { pages: 1, octets: 1 } };
    expect(lirePoids(JSON.stringify({ ...juste, familles }))).toEqual(juste);
  });

  it("is weighed by Vercel after its build, by nothing else, under a budget of ten per cent more", () => {
    const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as { buildCommand?: string };
    expect(vercel.buildCommand).toBe("npm run build && node scripts/poids-deploiement.ts");
    expect(readFileSync("package.json", "utf8")).not.toContain("poids-deploiement");
    expect(POIDS_MAX / POIDS_ATTEINT).toBeCloseTo(1.1, 6);
    // Three productions kept: a gigabyte and a half at most, half of one each, of the ten that every project of the team
    // shares (docs/quotas.md).
    expect(3 * POIDS_MAX).toBeLessThan(1_500_000_000);
  });
});

describe("the weight read back, by Vercel's API", () => {
  const PRODUCTION = { name: "sovermap", targets: { production: { id: "dpl_exemple" } } };
  const dit = { octets: 10, fichiers: 2, pages: 1, familles: { "pages seules": { pages: 1, octets: 10 } } };
  const ligne = { type: "stdout", text: `${LIGNE}${JSON.stringify(dit)}\n` };
  /** Vercel's answers, one list for each address; the last one is given again and again. */
  const vercel = (projets: unknown[], journaux: unknown[]) => {
    const demandes: string[] = [];
    const suite = (reponses: unknown[]) => (reponses.length > 1 ? reponses.shift() : reponses[0]);
    const appel = async (chemin: string, requete = "") => {
      demandes.push(`${chemin}${requete === "" ? "" : `?${requete}`}`);
      const j = suite(chemin.startsWith("/v9/") ? projets : journaux);
      return j === null ? { code: 500, j } : { code: 200, j };
    };
    return { appel, demandes };
  };
  const lire = (v: ReturnType<typeof vercel>) => lirePoidsDeLaProduction(v.appel, "prj_exemple", 0);

  it("is the line of the current production's build, whole log asked once", async () => {
    const v = vercel([PRODUCTION], [[{ type: "stdout", text: "Compiled" }, ligne, { type: "stdout", text: "Done" }]]);
    expect(await lire(v)).toEqual({ lu: true, poids: dit });
    expect(v.demandes).toEqual([
      "/v9/projects/prj_exemple",
      "/v3/deployments/dpl_exemple/events?builds=1&direction=forward&limit=-1",
    ]);
    // The API's other form of an event.
    expect(await lire(vercel([PRODUCTION], [[{ type: "stdout", payload: ligne }]]))).toEqual({ lu: true, poids: dit });
  });

  it("waits for a log that comes late, three readings at most", async () => {
    const tard = vercel([PRODUCTION], [null, [], [ligne]]);
    expect(await lire(tard)).toEqual({ lu: true, poids: dit });
    expect(tard.demandes).toHaveLength(6);
  });

  it("tells a log that says nothing from a log that was not given", async () => {
    expect(await lire(vercel([PRODUCTION], [[{ type: "stdout", text: "Compiled" }]]))).toEqual({
      lu: true,
      poids: null,
    });
    expect(await lire(vercel([PRODUCTION], [null]))).toEqual({ lu: false, poids: null });
    // Never another project's, nor a project without a production.
    for (const projet of [null, { ...PRODUCTION, name: "autre" }, { name: "sovermap" }]) {
      const v = vercel([projet], [[ligne]]);
      expect(await lire(v)).toEqual({ lu: false, poids: null });
      expect(v.demandes.every((d) => d.startsWith("/v9/"))).toBe(true);
    }
  });
});
