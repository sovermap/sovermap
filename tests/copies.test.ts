// The monthly check of the pinned copies: what is pinned is read from the
// repository's own files, what is newer from each source's answer (made-up answers here: no network in the tests).
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  etiquetteRecente,
  etiquettesDe,
  imageEpinglee,
  millesimeEpingle,
  millesimeRecent,
  versionPsl,
} from "../scripts/lib/copies";

const DIGEST = (c: string) => `sha256:${c.repeat(64)}`;

describe("the pinned copies", () => {
  it("reads the pinned image, the Public Suffix List's version and the COG's vintage from the repository", () => {
    const image = imageEpinglee(readFileSync(".github/workflows/collecte.yml", "utf8"));
    expect(image?.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(image?.etiquette).toMatch(/^v6[.][0-9]+[.][0-9]+-[0-9]{8}$/);
    const copie = readdirSync("referentiels/psl").find((f) => f.endsWith(".dat")) ?? "";
    expect(versionPsl(readFileSync(`referentiels/psl/${copie}`, "utf8"))).toMatch(/^[0-9]{4}-[0-9]{2}-[0-9]{2}_/);
    const pays = JSON.parse(readFileSync("referentiels/pays.json", "utf8")) as { sources: Record<string, unknown> };
    expect(millesimeEpingle(pays.sources)).toBeGreaterThanOrEqual(2026);
  });

  it("takes the latest weekly build of the pinned major version, never another major or an undated tag", () => {
    const etiquettes = etiquettesDe({
      results: [
        { name: "latest", digest: DIGEST("a") },
        { name: "latest6", digest: DIGEST("a") },
        { name: "v6.5.1", digest: DIGEST("a") },
        { name: "v6.5.1-20261110", digest: DIGEST("b") },
        { name: "v6.5.1-20261124", digest: DIGEST("c") },
        { name: "v6.6.0-20261124", digest: DIGEST("d") },
        { name: "v5.7.9-20261201", digest: DIGEST("e") },
        { name: "v6.5.2-20261201" },
        { name: 7, digest: DIGEST("f") },
      ],
    });
    expect(etiquettes.map((e) => e.nom)).not.toContain("v6.5.2-20261201");
    expect(etiquetteRecente(etiquettes, "v6.5.1-20261117")).toEqual({ nom: "v6.6.0-20261124", digest: DIGEST("d") });
    expect(etiquetteRecente(etiquettes, "pas une étiquette")).toBeNull();
    expect(etiquettesDe({ results: "non" })).toEqual([]);
  });

  it("reads a list's version line and the latest vintage among the COG's resources", () => {
    expect(versionPsl("// ===BEGIN ICANN DOMAINS===\n// VERSION: 2026-12-01_08-30-20_UTC\n// COMMIT: x\n")).toBe(
      "2026-12-01_08-30-20_UTC",
    );
    expect(versionPsl("// VERSION: demain")).toBeNull();
    expect(
      millesimeRecent({
        resources: [
          { title: "Millésime 2026 : Pays et territoires étrangers au 01/01/2026" },
          { title: "Millésime 2027 : Pays et territoires étrangers au 01/01/2027" },
          { title: "Communes" },
        ],
      }),
    ).toBe(2027);
    expect(millesimeRecent({ resources: "non" })).toBeNull();
    expect(millesimeEpingle({ "natural-earth-admin-0": 41 })).toBeNull();
  });

  it("runs once a month or by hand, never on a pull request, with the least rights", () => {
    const workflow = readFileSync(".github/workflows/copies.yml", "utf8");
    expect(workflow).toContain('- cron: "23 6 3 * *"');
    expect(workflow).toContain("workflow_dispatch:");
    expect(workflow).not.toMatch(/^\s*(pull_request|push):/m);
    expect(workflow).toMatch(/^permissions:\n {2}contents: read\n/m);
    expect(workflow).toMatch(/\n {2}verifier:\n(?: {4}[^\n]*\n)*? {4}permissions:\n {6}contents: read\n {4}outputs:/);
    expect(workflow).toMatch(/\n {2}signaler:\n(?: {4}[^\n]*\n)*? {4}permissions:\n {6}issues: write(?: #[^\n]*)?\n/);
    expect(workflow).toContain("npx tsx scripts/copies-epinglees.ts > rapport.md");
    expect(workflow).toContain('titre="Copie épinglée à renouveler"');
  });

  it("gives the token to a job of its own, with neither npm nor the repository: the script never meets it (G.9)", () => {
    const workflow = readFileSync(".github/workflows/copies.yml", "utf8");
    const tache = (nom: string) => {
      const debut = workflow.indexOf(`\n  ${nom}:\n`);
      const suite = workflow.slice(debut + 1).search(/\n {2}[a-z-]+:\n/);
      return suite === -1 ? workflow.slice(debut) : workflow.slice(debut, debut + 1 + suite);
    };
    const signaler = tache("signaler");
    expect(signaler).toContain("GH_TOKEN: ${{ github.token }}");
    expect(signaler).toContain("gh issue");
    expect(signaler).not.toMatch(/npm|npx|tsx|actions\/checkout/);
    expect(tache("verifier")).not.toMatch(/GH_TOKEN|github\.token|issues: write/);
    expect(workflow.match(/GH_TOKEN/g)).toHaveLength(1);
    // The lock is checked, and one that fails turns the job red (the fresh audit of the whole site, G.9).
    expect(signaler).toContain('if [ "$(gh api "repos/$REPO/issues/$1" --jq .locked 2> /dev/null)" = true ]');
    expect(signaler).toMatch(/\n {10}fi\n {10}verrouiller "\$n"\n/);
    // The issue is the alert: no e-mail goes from here.
    expect(workflow).not.toContain("alerte.yml");
  });

  it("opens the issue when a copy is to renew even if another could not be read, and is green only when all were read", () => {
    const script = readFileSync("scripts/copies-epinglees.ts", "utf8");
    expect(script).toContain("process.exitCode = aRenouveler.length > 0 ? 3 : erreurs.length > 0 ? 1 : 0;");
    const workflow = readFileSync(".github/workflows/copies.yml", "utf8");
    expect(workflow).toContain(
      'if grep -q "^Lectures impossibles" rapport.md; then illisible=true; else illisible=false; fi',
    );
    expect(workflow).toContain('if [ "$CODE" = "0" ]; then exit 0; fi');
    expect(workflow).toContain('if [ "$CODE" = "3" ] && [ "$ILLISIBLE" = "false" ]; then exit 0; fi');
    // Any other exit (1, a killed process, a lost issue) is red.
    expect(workflow).toContain('if [ "$CODE" = "3" ] && [ "$SIGNALEMENT" != "success" ]; then');
    expect(workflow).toMatch(/then exit 0; fi\n[^\n]*\n {10}exit 1\n/);
  });
});
