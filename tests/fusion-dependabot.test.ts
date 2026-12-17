// The automatic merge of Dependabot (A.5; the owner's answer to point 10, Q4 B), read as text so that a later edit
// cannot widen it silently: it only turns GitHub's automatic merge on, in squash and with a fixed message, for npm's
// patch and minor versions opened by Dependabot in this repository; never a major version, never an update of GitHub
// Actions; the action that reads the update never holds the right to write (the fresh review of PR 26).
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

describe("the automatic merge of Dependabot", () => {
  it("runs on a pull request, without any right but in its jobs", () => {
    expect(workflow).toMatch(/^on:\n {2}pull_request:\n/m);
    expect(workflow).not.toMatch(/pull_request_target|workflow_run|schedule:|actions\/checkout/);
    expect(workflow).toMatch(/^permissions: \{\}$/m);
    expect(workflow.match(/contents: write/g)).toHaveLength(1);
    expect(workflow.match(/pull-requests: write/g)).toHaveLength(1);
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

  it("only turns the automatic merge on, in squash, for npm's patch and minor versions, with a fixed message", () => {
    const activer = travail("activer");
    expect(activer).toContain("needs: lire");
    // The whole condition, word for word: an « && » turned into « || » would merge a major version of npm alone.
    expect(activer).toContain(
      [
        "    if: >-",
        "      needs.lire.outputs.ecosysteme == 'npm_and_yarn' &&",
        "      (needs.lire.outputs.genre == 'version-update:semver-patch' ||",
        "      needs.lire.outputs.genre == 'version-update:semver-minor')",
      ].join("\n"),
    );
    expect(workflow).not.toContain("semver-major");
    expect(activer).not.toContain("uses:");
    // One command only, the one with the fixed message.
    expect(workflow.match(/gh pr merge/g)).toHaveLength(1);
    expect(activer).toContain('run: gh pr merge --auto --squash --body "$MESSAGE" "$PR"');
    // The pull request's address goes through a variable, never into the command itself; the message is fixed.
    expect(activer).toContain("PR: ${{ github.event.pull_request.html_url }}");
    expect(activer).toMatch(/MESSAGE: "Dependabot: [^"$]+"\n/);
    expect(workflow).not.toMatch(/run: [^\n]*\$\{\{/);
  });

  it("leaves to the maintainer an update of what the collection runs on (rule 0.5), by the names Dependabot gives", () => {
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
    expect(travail("activer")).toContain("needs.lire.outputs.collecte == 'false'");
  });

  it("is the file the daily check looks for", () => {
    expect(readFileSync("scripts/controle/controle.mjs", "utf8")).toContain(".github/workflows/fusion-dependabot.yml");
  });
});
