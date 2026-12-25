// The weekly re-reading's workflow guards, read as text so that a later edit cannot drop one silently: it reads without any
// right to write, « donnees » is written from the code of « main » only, in the group of its other writers and never while a
// collection runs, and nothing is published when too many of the State's sites would change at once.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHEMIN_RELECTURE } from "@/pipeline/relecture";

const workflow = readFileSync(".github/workflows/relecture.yml", "utf8");
/** The text of one job, from its name to the next job's. */
const tache = (nom: string) => {
  const debut = workflow.indexOf(`\n  ${nom}:\n`);
  if (debut === -1) throw new Error(`tâche ${nom} absente`);
  const suite = workflow.slice(debut + 1).search(/\n {2}[a-z]+:\n/);
  return suite === -1 ? workflow.slice(debut) : workflow.slice(debut, debut + 1 + suite);
};

describe("the re-reading's workflow", () => {
  it("runs once a week and by hand, never for a pull request, one at a time", () => {
    const entete = workflow.split("\njobs:")[0] ?? "";
    expect(entete).toContain('- cron: "37 14 * * 3"');
    expect(entete).not.toMatch(/^\s*pull_request/m);
    expect(workflow).toMatch(/^permissions:\n {2}contents: read$/m);
    expect(workflow).toMatch(/^concurrency:\n {2}group: relecture\n {2}cancel-in-progress: false$/m);
  });

  it("reads the registers with no right to write, and no token left in a checkout", () => {
    const relire = tache("relire");
    expect(relire).toMatch(/permissions:\n {6}contents: read\n/);
    expect(relire).not.toMatch(/: write/);
    expect(relire.match(/uses: actions\/checkout@/g)).toHaveLength(2);
    expect(relire.match(/persist-credentials: false/g)).toHaveLength(2);
    expect(relire).toContain("scripts/relecture/relire.ts --donnees donnees-branche --sortie sortie");
  });

  it("never takes the place of a publication that waits: every writer of « donnees » queues", () => {
    const ecrivains = readdirSync(".github/workflows")
      .map((f) => readFileSync(`.github/workflows/${f}`, "utf8"))
      .filter((t) => t.includes("group: donnees-ecriture"));
    expect(ecrivains.length).toBeGreaterThanOrEqual(5);
    for (const t of ecrivains) {
      const groupes = t.match(/group: donnees-ecriture\n/g) ?? [];
      const files = t.match(/group: donnees-ecriture\n {6}cancel-in-progress: false\n {6}queue: max\n/g) ?? [];
      expect(files).toHaveLength(groupes.length);
    }
  });

  it("writes « donnees » from « main » only, when the script allows it, away from any collection", () => {
    const publier = tache("publier");
    expect(publier).toContain("if: needs.relire.outputs.publier == 'true' && github.ref == 'refs/heads/main'");
    expect(publier).toMatch(/concurrency:\n {6}group: donnees-ecriture\n {6}cancel-in-progress: false\n {6}queue: max/);
    expect(publier).toContain("gh run list --workflow collecte.yml");
    expect(publier).toContain(`git add -- ${CHEMIN_RELECTURE}\n`);
    // Never an older reading over a newer one, and never by force.
    expect(publier).toContain('if [[ "$date" < "$publiee" ]]; then');
    expect(publier).toMatch(/git push -q origin donnees\n/);
    expect(publier).not.toMatch(/upload-artifact|npm |npx /);
  });

  it("writes one issue, locked, from « main » only, with the report alone", () => {
    const signaler = tache("signaler");
    expect(signaler).toContain("if: needs.relire.outputs.signaler == 'true' && github.ref == 'refs/heads/main'");
    expect(signaler).toMatch(/permissions:\n {6}issues: write/);
    expect(signaler).not.toMatch(/actions\/checkout|npm |npx |contents: write/);
    expect(signaler).toContain('titre="Relecture des sources : à regarder"');
    expect(signaler).toContain('verrouiller "$n"');
  });

  it("is kept by the collection, which replaces every other folder of the day", () => {
    const collecte = readFileSync(".github/workflows/collecte.yml", "utf8");
    expect(collecte).toContain("! -name territoires ! -name rejeu ! -name relecture -exec rm -rf {} +");
  });
});
