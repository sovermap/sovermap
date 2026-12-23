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

  it("fails, in red, when an e-mail that only the owner can answer has no secret to go with: never silent", () => {
    const envoyer = tache(lire("alerte.yml"), "envoyer");
    const debut = envoyer.indexOf('if [ -z "$JETON" ]');
    const branche = envoyer.slice(debut, envoyer.indexOf("\n          fi\n", debut));
    expect(branche).toContain("::error::");
    expect(branche).toContain("exit 1");
    expect(branche).not.toContain("exit 0");
    expect(branche).not.toContain("::notice::");
  });

  it("is called with the flag by the daily and the monthly checks and the rotation only; the collection's own calls send nothing", () => {
    const appelle = (f: string) => /^\s*uses: \S+\/\.github\/workflows\/alerte\.yml\s*$/m.test(lire(f));
    const appelants = fichiers.filter((f) => f !== "alerte.yml" && appelle(f));
    expect(appelants).toEqual(["collecte.yml", "controle-mensuel.yml", "controle-quotidien.yml", "rotation.yml"]);
    // The rotation sends it only when its Monday reading of the key and the rights failed.
    expect(
      lire("rotation.yml").match(/exige_une_main: \$\{\{ needs\.verifier\.result == 'failure' \}\}/g),
    ).toHaveLength(1);
    expect(lire("rotation.yml")).not.toContain("exige_une_main: true");
    expect(lire("collecte.yml")).not.toContain("exige_une_main");
    expect(lire("controle-quotidien.yml").match(/exige_une_main: true/g)).toHaveLength(1);
    expect(lire("controle-mensuel.yml").match(/exige_une_main: true/g)).toHaveLength(1);
    // The freshness check, the copies and the deployment write no e-mail.
    for (const f of ["fraicheur.yml", "copies.yml", "deploiement.yml"]) {
      expect(appelle(f), f).toBe(false);
    }
  });

  it("holds no number of a work package in the comments of the clock, the checks and the alert workflows", () => {
    const fichiersCodes = [
      ...["alerte", "controle-mensuel", "controle-quotidien", "copies", "deploiement", "fraicheur"].map(
        (f) => `${dossier}/${f}.yml`,
      ),
      "horloge/worker.mjs",
      "horloge/horaires.mjs",
      "scripts/controle/controle.mjs",
      "scripts/controle/regles.mjs",
    ];
    for (const f of fichiersCodes) expect(readFileSync(f, "utf8"), f).not.toMatch(/chantier \d/i);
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

describe("the monthly check (.github/workflows/controle-mensuel.yml)", () => {
  const mensuel = lire("controle-mensuel.yml");

  it("writes an e-mail, for what only the owner can do, through a job that calls the alert", () => {
    const controles = tache(mensuel, "controles");
    for (const sortie of ["alerte", "objet", "corps"]) {
      expect(controles).toContain(sortie + ": ${{ steps.controle.outputs." + sortie + " }}");
    }
    const alerte = tache(mensuel, "alerte-mensuelle");
    expect(alerte).toContain("needs: controles");
    expect(alerte).toContain("if: always() && needs.controles.outputs.alerte == 'true'");
    expect(alerte).toMatch(/permissions: \{\}/);
    expect(alerte).toContain("objet: ${{ needs.controles.outputs.objet }}");
    expect(alerte).toContain("corps: ${{ needs.controles.outputs.corps }}");
    expect(alerte).toContain("exige_une_main: true");
    // Its three secrets, passed by name: the alert reads nothing else.
    for (const secret of ["CLOUDFLARE_EMAIL_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "ALERTE_DESTINATION"]) {
      expect(alerte).toContain(secret + ": ${{ secrets." + secret + " }}");
    }
  });

  it("takes the deploy token's end from a plain variable of the Actions, for the monthly step only, never from a secret", () => {
    const controles = tache(mensuel, "controles");
    const etape = controles.slice(controles.indexOf("- id: controle"));
    expect(etape).toMatch(/\n {10}VERCEL_JETON_FIN: \$\{\{ vars\.VERCEL_JETON_FIN \}\}\n/);
    expect(mensuel.match(/VERCEL_JETON_FIN: /g)).toHaveLength(1);
    // A variable, not a secret: it is read by the check and written nowhere else.
    expect(mensuel).not.toMatch(/secrets\.VERCEL|VERCEL_JETON_FIN: \$\{\{ secrets/);
    expect(tache(mensuel, "alerte-mensuelle")).not.toContain("VERCEL");
    // The header says what the variable holds and how it is set.
    expect(mensuel).toContain("poser-secret.mjs vercel --fin");
    expect(lire("controle-quotidien.yml")).not.toContain("VERCEL_JETON_FIN");
  });

  it("holds no secret of Vercel's and no protected environment in any check: a team-scoped token cannot be asked", () => {
    for (const nom of ["controle-mensuel.yml", "controle-quotidien.yml"]) {
      const fichier = lire(nom);
      expect(fichier, nom).not.toMatch(/VERCEL_TOKEN|secrets\.VERCEL|\n\s+environment:/);
    }
  });

  it("keeps the deploy token in its list of deadlines, with its date and its id: the variable only replaces the date", () => {
    const liste = JSON.parse(readFileSync("scripts/controle/echeances.json", "utf8")) as {
      echeances: { id?: string; genre: string; fin: string | null }[];
    };
    const jeton = liste.echeances.filter((e) => e.id === "jeton-vercel");
    expect(jeton).toHaveLength(1);
    expect(jeton[0]).toMatchObject({ genre: "jeton", fin: "2027-11-27" });
    expect(mensuel).toContain("the token that deploys the site");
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

  it("reads the key pages after the probe, never beside it, in the one job that may act", () => {
    const issue = tache(quotidien, "production-issue");
    expect(issue).toContain("needs: [production, pages-hier]");
    const etapes = ["production", "pages"].map((mode) => issue.indexOf(`node scripts/controle/controle.mjs ${mode}\n`));
    expect(etapes[0]).toBeGreaterThan(0);
    expect(etapes[1]).toBeGreaterThan(etapes[0] ?? 0);
    expect(issue).toContain("SUIVI_DES_PAGES: ${{ needs.pages-hier.outputs.suivi }}");
    // It may start a deployment: the right is this job's alone. No package runs beside the token, and no archive that a
    // job with packages may have written is opened there (a cache).
    expect(issue).toMatch(/permissions:\n\s+contents: read\n\s+actions: write [^\n]*\n\s+issues: write/);
    expect(issue).not.toMatch(/- run: npm ci|actions\/cache/);
  });

  it("keeps the memory of the key pages in two jobs without any right, which run nothing of the repository", () => {
    const [hier, demain] = [tache(quotidien, "pages-hier"), tache(quotidien, "pages-demain")];
    for (const t of [hier, demain]) {
      expect(t).toContain("    permissions: {}\n");
      expect(t).not.toMatch(/checkout|node |npm|secrets\.|github\.token/);
      // The last memory written is the one read, whatever run wrote it; a cache is never written over.
      expect(t).toContain("key: pages-cles-${{ github.run_id }}-${{ github.run_attempt }}\n");
    }
    expect(hier).toContain("uses: actions/cache/restore@");
    expect(hier).toContain("restore-keys: pages-cles-\n");
    expect(demain).toContain("uses: actions/cache/save@");
    expect(demain).toContain("if: always() && needs.production-issue.outputs.suivi != ''");
    // The text goes through the environment, never into the command itself.
    expect(demain).toContain("run: printf '%s\\n' \"$SUIVI\" > pages-cles.json");
  });
});
