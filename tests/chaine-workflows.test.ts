// The supply chain of the workflows, read as text so that a later edit cannot drop a guard silently:
// every action pinned by the full hash of its commit, no checkout that keeps a token but the two that write « donnees »,
// zizmor in the CI, the Scorecard workflow in the shape the OpenSSF's API accepts, and the attestation of the day's
// open files in a job of its own.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const DOSSIER = ".github/workflows";
const WORKFLOWS = readdirSync(DOSSIER)
  .filter((f) => f.endsWith(".yml"))
  .map((f) => ({ fichier: f, texte: readFileSync(`${DOSSIER}/${f}`, "utf8") }));
const lire = (fichier: string) => readFileSync(`${DOSSIER}/${fichier}`, "utf8");

/** The text of one job of a workflow, from its name to the next job's. */
const tache = (texte: string, nom: string) => {
  const debut = texte.indexOf(`\n  ${nom}:\n`);
  if (debut === -1) throw new Error(`tâche ${nom} absente`);
  const suite = texte.slice(debut + 1).search(/\n {2}[a-z0-9-]+:\n/);
  return suite === -1 ? texte.slice(debut) : texte.slice(debut, debut + 1 + suite);
};

/** Each step that uses actions/checkout, with the lines of its « with: » block. */
const extractions = (texte: string) => {
  const lignes = texte.split("\n");
  const pas: { ligne: number; bloc: string }[] = [];
  lignes.forEach((l, i) => {
    if (!/^\s*- uses: actions\/checkout@/.test(l)) return;
    const retrait = l.indexOf("-");
    let fin = i + 1;
    while (fin < lignes.length && (lignes[fin]?.trim() === "" || (lignes[fin]?.search(/\S/) ?? 0) > retrait)) fin += 1;
    pas.push({ ligne: i + 1, bloc: lignes.slice(i, fin).join("\n") });
  });
  return pas;
};

describe("the supply chain of the workflows", () => {
  it("pins every action to the full hash of its commit, its version beside it; calls its own workflows by « $/ »", () => {
    let vus = 0;
    for (const { fichier, texte } of WORKFLOWS) {
      for (const uses of texte.match(/^\s*(?:- )?uses: [^\n]+/gm) ?? []) {
        vus += 1;
        const valeur = uses.replace(/^\s*(?:- )?uses: /, "");
        // GitHub's self-repository syntax (30/07/2026): the same commit as the caller, never the workspace's files.
        if (valeur.startsWith("$/")) {
          expect(valeur, fichier).toMatch(/^\$\/\.github\/workflows\/[a-z-]+\.yml$/);
          continue;
        }
        expect(valeur, `${fichier} : ${valeur}`).toMatch(/^[a-z0-9-]+\/[a-z0-9-]+(?:\/[a-z0-9-]+)?@[0-9a-f]{40} # v\d/);
      }
      expect(texte, fichier).not.toMatch(/uses: \.\//);
    }
    expect(vus).toBeGreaterThan(50);
  });

  it("keeps no token in any checkout, but the four that write « donnees », each with its reason", () => {
    const gardes: string[] = [];
    for (const { fichier, texte } of WORKFLOWS) {
      for (const { ligne, bloc } of extractions(texte)) {
        if (bloc.includes("persist-credentials: false")) continue;
        expect(bloc, `${fichier}:${ligne}`).toMatch(
          /# zizmor: ignore\[artipacked\] the token is kept to push « donnees »/,
        );
        gardes.push(fichier);
      }
    }
    expect(gardes.sort()).toEqual(["annuaire.yml", "collecte.yml", "rejeu.yml", "relecture.yml"]);
    // Those four jobs upload no artifact: the token in .git/config never leaves the runner.
    expect(tache(lire("collecte.yml"), "publier")).not.toContain("upload-artifact");
    expect(tache(lire("annuaire.yml"), "publier")).not.toContain("upload-artifact");
    expect(tache(lire("rejeu.yml"), "publier")).not.toContain("upload-artifact");
    expect(tache(lire("relecture.yml"), "publier")).not.toContain("upload-artifact");
  });

  it("runs zizmor in the CI's check job: a fixed version checked by its hash, offline, red on a high finding", () => {
    const check = tache(lire("ci.yml"), "check");
    expect(check).toMatch(/ZIZMOR: zizmor==\d+\.\d+\.\d+ --hash=sha256:[0-9a-f]{64}\n/);
    expect(check).toContain("--require-hashes --only-binary=:all:");
    expect(check).toMatch(/zizmor" --offline --no-progress --min-severity high --format github \.\n/);
    // No token reaches it, and it runs before any package is installed.
    expect(check).not.toMatch(/GH_TOKEN|GITHUB_TOKEN|secrets\./);
    expect(check.indexOf("name: zizmor")).toBeLessThan(check.indexOf("run: npm ci"));
  });

  it("gives Scorecard the shape the OpenSSF's API accepts, and only the right to sign its results", () => {
    const texte = lire("scorecard.yml");
    expect(texte).toMatch(/^permissions: \{\}$/m);
    expect(texte).not.toMatch(/^(env|defaults):/m);
    const analyse = tache(texte, "analyse");
    expect(analyse).toMatch(/permissions:\n {6}id-token: write # [^\n]+\n {4}steps:/);
    expect(analyse).not.toMatch(/^ {4}(env|defaults|container|services):/m);
    expect(analyse).toContain("if: github.event.repository.default_branch == github.ref_name");
    const etapes = analyse.match(/- uses: [^@\n]+/g) ?? [];
    expect(etapes).toEqual(["- uses: actions/checkout", "- uses: ossf/scorecard-action"]);
    expect(analyse).toContain("persist-credentials: false");
    expect(analyse).toContain("publish_results: true");
    // Never into code scanning (SECURITY.md): no SARIF upload, no « security-events » right.
    expect(texte).not.toMatch(/upload-sarif|security-events/);
  });

  it("attests the day's open files in a job of its own, which can only sign and keep the attestation", () => {
    const attester = tache(lire("collecte.yml"), "attester");
    expect(attester).toMatch(
      /needs: publier\n(?: {4}#[^\n]*\n)* {4}if: "!cancelled\(\) && needs\.publier\.result == 'success'[^\n]*\n/,
    );
    expect(attester).toMatch(
      /permissions:\n {6}id-token: write # [^\n]+\n {6}attestations: write # [^\n]+\n {4}steps:/,
    );
    expect(attester).toContain("subject-path: collecte/ouvertes/*");
    expect(attester.match(/- uses: [^@\n]+/g)).toEqual(["- uses: actions/download-artifact", "- uses: actions/attest"]);
    // No checkout, no token of its own in the environment, nothing written to « donnees ».
    expect(attester).not.toMatch(/checkout|GH_TOKEN|git push|contents: write/);
    // The OIDC token is asked for nowhere else in the collection.
    expect(lire("collecte.yml").match(/id-token: write/g)).toHaveLength(1);
  });
});
