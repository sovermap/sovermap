// The production's workflow (MEGA C3, B.5 and E.7), read as text so that a later edit cannot drop a guard silently:
// the CLI of Vercel never speaks in the public log, the token meets no package but the CLI's own locked tree, and the
// daily run deploys only when the production serves another commit than main's.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(".github/workflows/deploiement.yml", "utf8");
/** The text of one job, from its name to the next job's. */
const tache = (nom: string) => {
  const debut = workflow.indexOf(`\n  ${nom}:\n`);
  if (debut === -1) throw new Error(`tâche ${nom} absente`);
  const suite = workflow.slice(debut + 1).search(/\n {2}[a-z0-9-]+:\n/);
  return suite === -1 ? workflow.slice(debut) : workflow.slice(debut, debut + 1 + suite);
};

describe("the production's workflow", () => {
  it("deploys from main, every day if needed, or by hand; one deployment at a time, never cancelled midway", () => {
    expect(workflow).toMatch(/^on:\n {2}push:\n {4}branches: \[main\]\n {2}schedule:\n/m);
    expect(workflow).toContain("  workflow_dispatch:\n");
    expect(workflow).toMatch(/^permissions: \{\}$/m);
    expect(workflow).toMatch(/concurrency:\n {2}group: deploiement-production\n {2}cancel-in-progress: false\n/);
  });

  it("reads the served version through the redirects, without any right (a redirect read as « no version » would deploy every day)", () => {
    const decider = tache("decider");
    expect(decider).toMatch(/permissions: \{\}\n/);
    expect(decider).toContain('curl -fsSL --max-redirs 3 --max-time 30 "$ORIGINE/"');
    expect(decider).not.toMatch(/secrets\.|GH_TOKEN|github\.token/);
    // An unread version (Vercel's Checkpoint) never deploys blindly each day (the fresh review of PR 5).
    expect(decider).toMatch(
      /elif \[ -z "\$servi" \]; then\n(?:\s+#.*\n)*\s+echo "::warning::[^\n]*\n\s+echo "deployer=false"/,
    );
  });

  it("says a probe unseen (code 3) as such: it closes nothing, and an interrupted run is said too", () => {
    // The three links of the probe's outcome: the step writes it, its job gives it out, the issue's job reads it (a
    // missing link would read as « unseen », never as green: scripts/controle/controle.mjs).
    expect(workflow).toContain('echo "sonde=non-concluant" >> "$GITHUB_OUTPUT"');
    expect(workflow).toContain('then echo "sonde=vert" >> "$GITHUB_OUTPUT"; fi');
    expect(workflow).toMatch(/- name: La production vue de l'extérieur\n\s+id: sonde\n/);
    expect(workflow).toContain("sonde: ${{ steps.sonde.outputs.sonde }}");
    expect(workflow).toContain("SONDE: ${{ needs.");
    expect(workflow).toContain("needs.deployer.result == 'cancelled'");
  });

  it("keeps the CLI of Vercel out of the public log, and its token away from every other package's code (G.9)", () => {
    const deployer = tache("deployer");
    expect(deployer).toContain("environment: production");
    expect(deployer).toContain('VERCEL_TELEMETRY_DISABLED: "1"');
    // The job that holds the token runs no npm and no package launcher, and builds nothing: the CLI is two exact files
    // checked by their digests, in a step that holds no secret (the two reviews of PR 8).
    const sansCommentaires = deployer
      .split("\n")
      .filter((l) => !l.trim().startsWith("#"))
      .join("\n");
    expect(sansCommentaires).not.toMatch(/\bnpx\b|\bnpm\b|\b(?:pnpm|yarn|bunx)\b|cache: npm|vercel build|--prebuilt/);
    // No secret in the workflow's own environment, before its jobs.
    expect(workflow.slice(0, workflow.indexOf("\njobs:\n"))).not.toContain("secrets.");
    const installation = deployer.slice(
      deployer.indexOf("- name: CLI de Vercel, vérifiée par ses empreintes"),
      deployer.indexOf("- run: rm -rf .git"),
    );
    expect(installation).toContain('run: bash scripts/deploiement/cli-vercel.sh "$RUNNER_TEMP/cli-vercel"\n');
    expect(installation).not.toContain("secrets.");
    // No .git (the CLI would send the robot's commit and author), then the CLI's two steps.
    const sansGit = deployer.indexOf("- run: rm -rf .git");
    const tirer = deployer.indexOf("- name: Vercel pull, sans rien afficher");
    const deployerEtape = deployer.indexOf("- name: Vercel deploy, construit par Vercel");
    expect(sansGit).toBeGreaterThan(0);
    expect(tirer).toBeGreaterThan(sansGit);
    expect(deployerEtape).toBeGreaterThan(tirer);
    // No secret before the CLI's steps but the masks, which no command receives.
    expect(deployer.slice(0, deployer.indexOf("- name: Masques"))).not.toContain("secrets.");
    const etapes = { pull: deployer.slice(tirer, deployerEtape), deploy: deployer.slice(deployerEtape) };
    for (const [nom, etape] of Object.entries(etapes)) {
      // The checked CLI by its path, the token as its option only, its variable out of the CLI's environment.
      expect(etape, nom).toContain(
        'env -u JETON_VERCEL node "$RUNNER_TEMP/cli-vercel/node_modules/vercel/dist/vc.js" ',
      );
      expect(etape, nom).toContain(' > "$journal" 2>&1');
      expect(etape, nom).toContain('rm -f "$journal"');
      expect(etape, nom).not.toMatch(/cat "\$journal"|--debug|tee /);
    }
    expect(etapes.pull).toContain('pull --yes --environment=production --token "$JETON_VERCEL"');
    // The pulled variables leave the machine before anything is sent.
    expect(etapes.pull).toContain("rm -rf .vercel");
    // The build reads its commit and the site's address from the two variables given to Vercel's build.
    expect(etapes.deploy).toContain(
      'deploy --prod --yes --token "$JETON_VERCEL" --build-env "GITHUB_SHA=$GITHUB_SHA" --build-env "NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL"',
    );
  });

  it("checks the production in a job of its own, with npm but without any secret", () => {
    const sonder = tache("sonder");
    expect(sonder).toContain("needs: deployer");
    expect(sonder).toContain("- run: npm ci");
    expect(sonder).toContain('npm run probe:prod -- --url "$ORIGINE" --commit "$GITHUB_SHA" --wait 900');
    expect(sonder).not.toMatch(/secrets\.|GH_TOKEN|github\.token|environment:/);
    const signaler = tache("signaler");
    expect(signaler).toContain("needs: [deployer, sonder]");
    expect(signaler).toContain(
      "RESULTAT: ${{ (needs.deployer.result == 'cancelled' || needs.sonder.result == 'cancelled') && 'cancelled' || (needs.deployer.result == 'success' && needs.sonder.result == 'success') && 'success' || 'failure' }}",
    );
    // The probe's own outcome (green, or unseen behind Vercel's Checkpoint) comes from the probe's job.
    expect(sonder).toContain("sonde: ${{ steps.sonde.outputs.sonde }}");
    expect(signaler).toContain("SONDE: ${{ needs.sonder.outputs.sonde }}");
  });
});

describe("the CLI of Vercel's install script (the two reviews of PR 8)", () => {
  const script = readFileSync("scripts/deploiement/cli-vercel.sh", "utf8");
  const code = script
    .split("\n")
    .filter((l) => !l.trim().startsWith("#"))
    .join("\n");

  it("takes two exact files of the npm registry, checks their pinned digests before unpacking them, runs no npm", () => {
    expect(code).toContain("set -euo pipefail");
    expect(code).toMatch(/^VERSION=\d+\.\d+\.\d+$/m);
    expect(code).toMatch(/^EMPREINTE_LANCEUR=[0-9a-f]{128}$/m);
    expect(code).toMatch(/^EMPREINTE_BINAIRE=[0-9a-f]{128}$/m);
    const adresses = [...code.matchAll(/https:\/\/[^\s"]+/g)].map((m) => m[0]);
    expect(adresses).toEqual([
      "https://registry.npmjs.org/vercel/-/vercel-$VERSION.tgz",
      "https://registry.npmjs.org/@vercel/vc-native-linux-x64/-/vc-native-linux-x64-$VERSION.tgz",
    ]);
    expect(code).toContain("| sha512sum -c --quiet");
    expect(code.indexOf("sha512sum -c")).toBeLessThan(code.indexOf("tar -xzf"));
    // The binary is where the launcher looks first: it never downloads another one.
    expect(code).toContain('test -x "$modules/@vercel/vc-native-linux-x64/bin/vercel"');
    expect(code).not.toMatch(/\bnpx?\b|\bpnpm\b|\byarn\b/);
  });

  it("is run by the CI as by the deployment, then asked its version", () => {
    const ci = readFileSync(".github/workflows/ci.yml", "utf8");
    expect(ci).toContain('bash scripts/deploiement/cli-vercel.sh "$RUNNER_TEMP/cli-vercel"');
    expect(ci).toContain('node "$RUNNER_TEMP/cli-vercel/node_modules/vercel/dist/vc.js" --version');
  });
});
