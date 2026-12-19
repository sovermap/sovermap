// The alert and the daily check, read as text so that a later edit cannot drop a guard silently: the
// alert fails when Cloudflare delivers nothing and never shows the address; the probe of the production runs without
// any token, and an unchecked production is said (the fresh review of PR 5).
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const lire = (nom: string) => readFileSync(`.github/workflows/${nom}`, "utf8");
/** The text of one job, from its name to the next job's. */
const tache = (workflow: string, nom: string) => {
  const debut = workflow.indexOf(`\n  ${nom}:\n`);
  if (debut === -1) throw new Error(`tâche ${nom} absente`);
  const suite = workflow.slice(debut + 1).search(/\n {2}[a-z0-9-]+:\n/);
  return suite === -1 ? workflow.slice(debut) : workflow.slice(debut, debut + 1 + suite);
};

describe("the alert (.github/workflows/alerte.yml)", () => {
  const alerte = lire("alerte.yml");

  it("has no right at all, and shows neither the address nor Cloudflare's answer", () => {
    expect(alerte).toMatch(/^permissions: \{\}$/m);
    expect(tache(alerte, "envoyer")).toContain("permissions: {}");
    expect(alerte).not.toMatch(/echo "?\$DESTINATION|cat reponse\.json|cat message\.json|set -x/);
    expect(alerte).toContain("rm -f message.json reponse.json");
  });

  it("fails on an HTTP error, and on an HTTP 200 whose address was refused or blocked", () => {
    expect(alerte).toContain('if [ "$code" != "200" ]; then echo "::error::');
    expect(alerte).toContain("((.result.permanent_bounces // []) + (.result.suppressed_recipients // [])) | length");
    expect(alerte).toContain('if [ "$refus" != "0" ]; then echo "::error::');
  });
});

describe("who may write an e-mail", () => {
  const dossier = ".github/workflows";
  const fichiers = readdirSync(dossier).filter((f) => f.endsWith(".yml"));

  it("sends nothing unless the caller says that only the owner can act, before it reads a secret", () => {
    const alerte = lire("alerte.yml");
    expect(alerte).toMatch(
      /exige_une_main:\n {8}description: [^\n]*\n {8}type: boolean\n {8}required: false\n {8}default: false\n/,
    );
    const envoyer = tache(alerte, "envoyer");
    const porte = envoyer.indexOf('if [ "$EXIGE" != "true" ]; then');
    expect(porte).toBeGreaterThan(-1);
    expect(porte).toBeLessThan(envoyer.indexOf('if [ -z "$JETON" ]'));
    expect(envoyer).toContain("EXIGE: ${{ inputs.exige_une_main }}");
  });

  it("is called with the flag by the daily check only; the collection's own calls send nothing", () => {
    const appelants = fichiers.filter((f) => lire(f).includes("alerte.yml") && f !== "alerte.yml");
    expect(appelants).toEqual(["collecte.yml", "controle-quotidien.yml"]);
    expect(lire("collecte.yml")).not.toContain("exige_une_main");
    expect(lire("controle-quotidien.yml").match(/exige_une_main: true/g)).toHaveLength(1);
    // The monthly check, the freshness check, the copies and the deployment write no e-mail.
    for (const f of ["controle-mensuel.yml", "fraicheur.yml", "copies.yml", "deploiement.yml"]) {
      expect(lire(f), f).not.toContain("alerte.yml");
    }
  });

  it("holds no phrase for a work session in the clock, the checks and the workflows but the collection's", () => {
    const fichiersCodes = [
      ...fichiers.filter((f) => f !== "collecte.yml").map((f) => `${dossier}/${f}`),
      "horloge/worker.mjs",
      "horloge/horaires.mjs",
      "scripts/controle/controle.mjs",
      "scripts/controle/regles.mjs",
    ];
    for (const f of fichiersCodes) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(
        /session de travail|dans ta session|regarde l['’]issue|applique l['’]urgence|fais le point des quotas|écris : /i,
      );
    }
  });
});

describe("the daily check (.github/workflows/controle-quotidien.yml)", () => {
  const quotidien = lire("controle-quotidien.yml");

  it("runs probe:prod, which needs npm, in a job without any token", () => {
    const production = tache(quotidien, "production");
    expect(production).toContain("- run: npm ci");
    expect(production).toMatch(/permissions:\n\s+contents: read\n/);
    expect(production).not.toMatch(/GH_TOKEN|github\.token|secrets\.|issues: write/);
  });

  it("says an unchecked production: its issue job runs even when the probe could not, with « illisible »", () => {
    const issue = tache(quotidien, "production-issue");
    expect(issue).toContain("if: always() && needs.production.result != 'skipped'");
    expect(issue).toContain("CODE: ${{ needs.production.outputs.code || 'illisible' }}");
  });
});
