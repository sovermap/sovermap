// What a deployment weighs (scripts/poids-deploiement.ts): the families, the file that the site serves, the budget.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  ADRESSE_DU_POIDS,
  CODE,
  familleDe,
  lirePoids,
  peser,
  POIDS_ATTEINT,
  POIDS_MAX,
  SEULES,
} from "../scripts/poids-deploiement";

const DOSSIER = mkdtempSync(path.join(tmpdir(), "poids-"));
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

/** A small build: the home in both languages, a ministry with its pieces, a prepared profile, the scripts. */
const construction = path.join(DOSSIER, ".next");
for (const [fichier, octets] of [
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
] as const) {
  const chemin = path.join(construction, fichier);
  mkdirSync(path.dirname(chemin), { recursive: true });
  writeFileSync(chemin, "x".repeat(octets));
}

const lancer = (porte: string) =>
  spawnSync(process.execPath, ["scripts/poids-deploiement.ts", construction], {
    encoding: "utf8",
    env: { ...process.env, SITE_PUBLIC: porte },
  });
const sortie = path.join(construction, "static", "poids.json");

describe("the weight of a deployment", () => {
  it("gives each file to the family of its page, in either language", () => {
    for (const [chemin, famille] of [
      ["index.html", SEULES],
      ["en.rsc", SEULES],
      ["en/methode.segments/en/methode/__PAGE__.segment.rsc", SEULES],
      ["ministeres.html", SEULES],
      ["ministeres/culture.html", "ministeres"],
      ["en/ministeres/culture.segments/_tree.segment.rsc", "ministeres"],
      ["ministeres/comparer/a/b.html", "ministeres"],
      ["preparees/radiographie/impots.gouv.fr.html", "radiographie"],
      ["en/preparees/radiographie/impots.gouv.fr.segments/_full.segment.rsc", "radiographie"],
      ["plans/pages.xml.body", "plans"],
      ["(fr)/ministeres/[id]/page.js", CODE],
      ["(fr)/ministeres/[id]/page/build-manifest.json", CODE],
    ] as const) {
      expect(familleDe(chemin), chemin).toBe(famille);
      expect(familleDe(chemin.replaceAll("/", "\\")), chemin).toBe(famille);
    }
  });

  it("adds everything up: the bytes, the files, the pages", () => {
    expect(peser(construction)).toEqual({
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

  it("writes nothing behind a closed door, and beside the site's scripts once it is open", () => {
    const fermee = lancer("fermee");
    expect(fermee.status, fermee.stderr).toBe(0);
    expect(existsSync(sortie)).toBe(false);
    const ouverte = lancer("open");
    expect(ouverte.status, ouverte.stderr).toBe(0);
    expect(ouverte.stdout).toContain("4 pages, 10 fichiers");
    expect(path.join(construction, ADRESSE_DU_POIDS.replace("/_next/", ""))).toBe(sortie);
    expect(lirePoids(readFileSync(sortie, "utf8"))).toMatchObject({ octets: 395, pages: 4, fichiers: 10 });
  });

  it("never fails a build", () => {
    const r = spawnSync(process.execPath, ["scripts/poids-deploiement.ts", path.join(DOSSIER, "absente")], {
      encoding: "utf8",
      env: { ...process.env, SITE_PUBLIC: "open" },
    });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("n'a pas pu être pesé");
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
    // Three productions kept: about a gigabyte.
    expect(3 * POIDS_MAX).toBeLessThan(1_100_000_000);
  });
});
