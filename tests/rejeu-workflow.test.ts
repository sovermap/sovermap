// The replay's workflow guards, read as text so that a later edit cannot drop one silently:
// « donnees » is written from the code of « main » only, never while a collection runs or waits, in its own group (it never
// takes the place of a collection waiting in the collection's group), and the collection keeps the folder it writes.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(".github/workflows/rejeu.yml", "utf8");
/** The text of one job, from its name to the next job's. */
const tache = (nom: string) => {
  const debut = workflow.indexOf(`\n  ${nom}:\n`);
  if (debut === -1) throw new Error(`tâche ${nom} absente`);
  const suite = workflow.slice(debut + 1).search(/\n {2}[a-z]+:\n/);
  return suite === -1 ? workflow.slice(debut) : workflow.slice(debut, debut + 1 + suite);
};
const collecte = readFileSync(".github/workflows/collecte.yml", "utf8");

describe("the replay's workflow", () => {
  it("does nothing from another branch than « main »: it would write the real « donnees »", () => {
    expect(tache("fenetre")).toContain("github.ref == 'refs/heads/main'");
    expect(tache("publier")).toContain("github.ref == 'refs/heads/main'");
    // Started by the clock and by hand only: never by a pull request.
    expect(workflow.split("\njobs:")[0]).not.toMatch(/^\s*pull_request/m);
    expect(tache("publier")).toContain("contents: write");
    for (const nom of ["fenetre", "rejouer"]) expect(tache(nom)).not.toContain("contents: write");
  });

  it("has its own group, and writes « donnees » in the group of the other writers", () => {
    expect(workflow).toMatch(/^concurrency:\n {2}group: rejeu\n {2}cancel-in-progress: false$/m);
    expect(workflow).not.toContain("group: collecte-quotidienne");
    expect(tache("publier")).toMatch(
      /concurrency:\n {6}group: donnees-ecriture\n {6}cancel-in-progress: false\n {6}queue: max/,
    );
  });

  it("stays out of the collection's way, when it starts and again before it writes", () => {
    for (const nom of ["fenetre", "publier"]) {
      const t = tache(nom);
      expect(t, nom).toContain("gh run list --workflow collecte.yml");
      expect(t, nom).toContain('.event != "pull_request"');
      expect(t, nom).toContain("actions: read");
    }
    // From 12:00 UTC to midnight only, whatever starts it: the clock starts the collection at 00:00 UTC.
    expect(tache("fenetre")).toContain('if [ "$h" -lt 12 ]; then');
    expect(tache("fenetre")).not.toContain("-ge 2");
  });

  it("keeps the token only in the job that writes, which uploads no artifact; the replay job keeps none", () => {
    expect(tache("publier")).not.toContain("upload-artifact");
    expect(tache("rejouer")).not.toContain("persist-credentials: true");
    expect(tache("rejouer").match(/persist-credentials: false/g)).toHaveLength(2);
    expect(workflow).toMatch(/^ {4}timeout-minutes: 330 /m);
  });

  it("reads and writes back the compact base of the days, beside the figures, and nothing else", () => {
    expect(tache("rejouer")).toContain("--base donnees-branche/rejeu/base --sortie-base rejeu-sortie/base");
    expect(tache("publier")).toContain("git add -- rejeu/historique-rejoue.json rejeu/base\n");
    expect(workflow.match(/git add/g)).toHaveLength(1);
  });

  it("is kept by the collection: its publication replaces everything but the journal and the other workflows' folders", () => {
    expect(collecte).toContain("! -name journal ! -name territoires ! -name rejeu ! -name relecture -exec rm -rf {} +");
  });
});
