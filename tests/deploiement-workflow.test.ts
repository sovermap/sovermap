// The production's workflow (MEGA C3, B.5 and E.7), read as text so that a later edit cannot drop a guard silently:
// the CLI of Vercel never speaks in the public log, the token never meets a package, and the daily run deploys only
// when the production serves another commit than main's.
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

  it("keeps the CLI of Vercel out of the public log, and its token away from the packages", () => {
    const deployer = tache("deployer");
    expect(deployer).toContain("environment: production");
    expect(deployer).toContain('VERCEL_TELEMETRY_DISABLED: "1"');
    // npm ci, then no .git (the CLI would send the robot's commit and author), then the CLI.
    const ci = deployer.indexOf("- run: npm ci");
    const sansGit = deployer.indexOf("- run: rm -rf .git");
    const cli = deployer.indexOf("name: Vercel, sans rien afficher");
    expect(ci).toBeGreaterThan(0);
    expect(sansGit).toBeGreaterThan(ci);
    expect(cli).toBeGreaterThan(sansGit);
    // No secret before the CLI's step but the masks, which no command receives.
    expect(deployer.slice(0, deployer.indexOf("- name: Masques"))).not.toContain("secrets.");
    const etape = deployer.slice(cli);
    expect(etape).toMatch(/VERCEL_CLI: vercel@\d+\.\d+\.\d+\n/);
    expect(etape).toContain(
      'env -u JETON_VERCEL npx --yes "$VERCEL_CLI" "${args[@]}" --token "$JETON_VERCEL" >> "$journal" 2>&1',
    );
    expect(etape).toContain('rm -f "$journal"');
    expect(etape).not.toMatch(/cat "\$journal"|--debug|tee /);
  });
});
