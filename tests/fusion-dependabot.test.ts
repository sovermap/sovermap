// The first workflow of Dependabot, read as text so that a later edit cannot widen it silently: it only reads what
// Dependabot updates, with a token that cannot write. It no longer turns GitHub's automatic merge on (that merge comes
// the moment the checks are green, with no trial and at any hour, from the names a pull request announces and not from
// its lock file): .github/workflows/fusion-planifiee.yml merges, and its own test pins it. Never a major version, never
// an update of GitHub Actions; the action that reads the update never holds the right to write (the fresh review of PR 26).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const texte = readFileSync(".github/workflows/fusion-dependabot.yml", "utf8");
/** The workflow without its comments (they name what it must never use, to say why). */
const workflow = texte
  .split("\n")
  .filter((ligne) => !ligne.trimStart().startsWith("#"))
  .map((ligne) => ligne.replace(/ # .*$/, ""))
  .join("\n");
/** A job's lines, from its name to the next job (or the end). */
const travail = (nom: string): string => {
  const debut = workflow.indexOf(`\n  ${nom}:\n`);
  const suite = workflow.slice(debut + 1).search(/\n {2}[a-z]+:\n/);
  return suite < 0 ? workflow.slice(debut) : workflow.slice(debut, debut + 1 + suite);
};

describe("the first workflow of Dependabot", () => {
  it("runs on a pull request, without any right to write", () => {
    expect(workflow).toMatch(/^on:\n {2}pull_request:\n/m);
    expect(workflow).not.toMatch(/pull_request_target|workflow_run|schedule:|actions\/checkout/);
    expect(workflow).toMatch(/^permissions: \{\}$/m);
    expect(workflow).not.toMatch(/: write/);
    expect(workflow.match(/pull-requests: read/g)).toHaveLength(1);
  });

  it("reads the update with a token that cannot write, by an action pinned by the full hash of its commit", () => {
    const lire = travail("lire");
    // The whole condition, word for word: an « && » turned into « || » would let anyone's pull request through.
    expect(lire).toContain(
      [
        "    if: >-",
        "      github.event.pull_request.user.login == 'dependabot[bot]' &&",
        "      github.repository == 'sovermap/sovermap' &&",
        "      github.event.pull_request.base.ref == 'main'",
      ].join("\n"),
    );
    expect(lire).toContain("pull-requests: read");
    expect(lire).toMatch(/uses: dependabot\/fetch-metadata@[0-9a-f]{40}\n/);
    // With its version in a comment, as every pinned action (.claude/rules/securite.md).
    expect(texte).toMatch(/uses: dependabot\/fetch-metadata@[0-9a-f]{40} # v\d+\.\d+\.\d+\n/);
    expect(lire).not.toMatch(/: write/);
    expect(workflow).not.toContain("github.actor");
  });

  it("turns no automatic merge on and merges nothing: the reading is all there is, and the other workflow merges", () => {
    // One job only: the one that reads. The job that turned the merge on is gone, with its two rights to write.
    const jobs = workflow.slice(workflow.indexOf("\njobs:\n") + "\njobs:\n".length);
    expect([...jobs.matchAll(/^ {2}([a-z]+):\n/gm)].map((m) => m[1])).toEqual(["lire"]);
    expect(workflow).not.toMatch(/gh pr|--auto|\bmerge\b|semver-major/);
    expect(texte).toContain(".github/workflows/fusion-planifiee.yml");
    // Nothing of the pull request's text runs in a command.
    expect(workflow).not.toMatch(/run: [^\n]*\$\{\{/);
  });

  it("reads the names of what the collection runs on from those that Dependabot gives, and never runs the pull request", () => {
    const lire = travail("lire");
    // The names reach a script through the environment only, split and trimmed, compared exactly; an empty list is « yes ».
    expect(lire).toContain("NOMS: ${{ steps.metadonnees.outputs.dependency-names }}");
    expect(lire.slice(lire.indexOf("run: |"))).not.toContain("${{");
    expect(lire).toContain('[ -n "$NOMS" ] || touche=true');
    expect(lire).toContain('nom="${nom//[[:space:]]/}"');
    // What pipeline/ imports besides Node's own modules, and what runs it: each makes an update wait for the day's trial.
    expect(lire).toContain(
      'case "$nom" in dns-packet | @leichtgewicht/ip-codec | hyparquet | tsx | esbuild | fsevents | @esbuild/*) touche=true ;; esac',
    );
    expect(lire).toContain("collecte: ${{ steps.collecte.outputs.touche }}");
  });

  it("is the file the daily check looks for", () => {
    expect(readFileSync("scripts/controle/controle.mjs", "utf8")).toContain(".github/workflows/fusion-dependabot.yml");
  });
});
