// The planned merge's workflow, read as text so that a later edit cannot widen it silently: it starts after the
// freshness check or by hand (never on a pull request, never on its own schedule); the job that reads holds no right to
// write; each job that writes holds one right and runs fixed commands on numbers and hashes it checks first; no action
// that is not pinned; never the title or the text of a pull request.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Is there a bash here? The CI's runner has one. */
const bashDisponible = (): boolean => {
  const bash = spawnSync("bash", ["--version"], { encoding: "utf8" });
  return bash.error === undefined && bash.status === 0;
};

const texte = readFileSync(".github/workflows/fusion-planifiee.yml", "utf8");
/** The workflow without its comments (they name what it must never use, to say why). */
const workflow = texte
  .split("\n")
  .filter((ligne) => !ligne.trimStart().startsWith("#"))
  .map((ligne) => ligne.replace(/ # .*$/, ""))
  .join("\n");
/** A job's lines, from its name to the next job (or the end). */
const travail = (nom: string): string => {
  const debut = workflow.indexOf(`\n  ${nom}:\n`);
  if (debut === -1) throw new Error(`tâche ${nom} absente`);
  const suite = workflow.slice(debut + 1).search(/\n {2}[a-z]+:\n/);
  return suite < 0 ? workflow.slice(debut) : workflow.slice(debut, debut + 1 + suite);
};
/** The rights a job asks for, as « scope: level » lines. */
const droits = (nom: string): string[] =>
  (/ {4}permissions:\n((?: {6}[a-z-]+: (?:read|write)\n)+)/.exec(`${travail(nom)}\n`)?.[1] ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

describe("the planned merge of Dependabot", () => {
  it("starts after the freshness check, or by hand: no schedule of its own, never on a pull request", () => {
    expect(workflow).toMatch(
      /^on:\n {2}workflow_run:\n {4}workflows: \[Fraîcheur\]\n {4}types: \[completed\]\n {4}branches: \[main\]\n {2}workflow_dispatch:\n/m,
    );
    // The scheduled workflows are all switched on again by the checks, and a new one would have to be on their list.
    expect(workflow).not.toMatch(/schedule:|pull_request|actions\/cache|upload-artifact|download-artifact/);
    // The freshness check is the workflow it follows, by its own name, and it is itself scheduled.
    const fraicheur = readFileSync(".github/workflows/fraicheur.yml", "utf8");
    expect(fraicheur).toMatch(/^name: Fraîcheur$/m);
    expect(fraicheur).toMatch(/^\s*schedule:/m);
    // Its trigger is the one exception that the repository's security analysis is told about, with its reason.
    expect(texte).toMatch(
      /workflow_run: # zizmor: ignore\[dangerous-triggers\] runs main only, checks out nothing of the triggering run/,
    );
  });

  it("holds no right at the top, runs one at a time, and only for this repository's main", () => {
    expect(workflow).toMatch(/^permissions: \{\}$/m);
    expect(workflow).toMatch(/^concurrency:\n {2}group: fusion-planifiee\n {2}cancel-in-progress: false\n/m);
    expect(travail("lire")).toContain(
      "if: github.repository == 'sovermap/sovermap' && github.ref == 'refs/heads/main'",
    );
    expect(workflow).not.toMatch(/github\.actor|secrets\./);
  });

  it("reads with a token that cannot write, main's own code, no package installed", () => {
    const lire = travail("lire");
    expect(droits("lire")).toEqual(["contents: read", "pull-requests: read", "actions: read", "checks: read"]);
    expect(lire).not.toMatch(/: write/);
    expect(lire).toMatch(/uses: actions\/checkout@[0-9a-f]{40}\n {8}with:\n {10}persist-credentials: false\n/);
    expect(lire).not.toMatch(/\bref:/);
    expect(lire).toContain("node-version-file: .nvmrc");
    expect(lire).toContain("run: node scripts/fusion/tour.mjs");
    expect(lire).not.toMatch(/npm (ci|install)|npx/);
    expect(lire).toContain("GH_TOKEN: ${{ github.token }}");
    for (const sortie of ["fusionner", "relancer", "fermer"]) {
      expect(lire).toContain(`${sortie}: \${{ steps.tour.outputs.${sortie} }}`);
    }
  });

  it("gives each job that writes one right, and a start only when the plan has something for it", () => {
    expect(droits("fusionner")).toEqual(["contents: write", "pull-requests: write"]);
    expect(droits("relancer")).toEqual(["actions: write"]);
    expect(droits("fermer")).toEqual(["pull-requests: write"]);
    for (const [nom, liste] of [
      ["fusionner", "fusionner"],
      ["relancer", "relancer"],
      ["fermer", "fermer"],
    ] as const) {
      expect(travail(nom)).toContain("needs: lire");
      expect(travail(nom)).toContain(`if: needs.lire.result == 'success' && needs.lire.outputs.${liste} != '[]'`);
      expect(travail(nom)).not.toMatch(/uses: |npm ci|npm install|npx /);
    }
    // Only the job that reads holds the right to read what the others have no use of.
    expect((workflow.match(/contents: write/g) ?? []).length).toBe(1);
    expect((workflow.match(/actions: write/g) ?? []).length).toBe(1);
  });

  it("merges in squash, the head that was read only, with a fixed message, after checking what it was handed", () => {
    const fusionner = travail("fusionner");
    expect(workflow.match(/gh pr merge/g)).toHaveLength(1);
    expect(fusionner).toContain(
      'gh pr merge "$numero" --repo "$REPO" --squash --match-head-commit "$sha" --body "$MESSAGE"',
    );
    expect(fusionner).toContain('[[ "$numero" =~ ^[0-9]+$ && "$sha" =~ ^[0-9a-f]{40}$ ]]');
    expect(fusionner).toMatch(/MESSAGE: "Dependabot: [^"$]+"\n/);
    expect(fusionner).not.toMatch(/--auto|--admin|--delete-branch/);
    // What a command receives comes from the environment, never from an expression written into it.
    expect(workflow).not.toMatch(/run: [^\n]*\$\{\{/);
    const commandes = [...workflow.matchAll(/^ +(?:- )?run: \|\n((?: {10,}[^\n]*\n?)+)/gm)].map((m) => m[1] ?? "");
    expect(commandes).toHaveLength(3); // the three jobs that write
    for (const bloc of commandes) expect(bloc, bloc).not.toContain("${{");
  });

  it("runs again with a fixed set of commands, deleting the artifact of a trial that is made whole again", () => {
    const relancer = travail("relancer");
    expect(workflow.match(/gh run rerun/g)).toHaveLength(2);
    expect(relancer).toContain('gh run rerun "$id" --repo "$REPO" --failed');
    expect(relancer).toContain('gh run rerun "$id" --repo "$REPO" ||');
    expect(relancer).toContain('gh api --method DELETE "repos/$REPO/actions/artifacts/$artefact"');
    expect(relancer).toContain('"$id" =~ ^[0-9]+$');
    expect(relancer).toContain('"$mode" == echecs || "$mode" == tout');
    expect(relancer).toContain('"$artefact" == "-" || "$artefact" =~ ^[0-9]+$');
  });

  it("closes with a fixed word and deletes nothing else", () => {
    const fermer = travail("fermer");
    expect(workflow.match(/gh pr close/g)).toHaveLength(1);
    expect(fermer).toContain('gh pr close "$numero" --repo "$REPO" --comment "$MOT"');
    expect(fermer).toContain('[[ "$numero" =~ ^[0-9]+$ ]]');
    expect(fermer).toMatch(/MOT: "Fermée par le robot : [^"$]+"\n/);
    expect(fermer).not.toContain("--delete-branch");
    expect(workflow).not.toMatch(
      /gh (api|issue|release|workflow|cache|secret|variable)\b(?! --method DELETE "repos\/\$REPO\/actions\/artifacts)/,
    );
  });

  it("has shell blocks that bash can read", () => {
    if (!bashDisponible()) return; // no bash here: the CI's runner has one
    for (const m of texte.matchAll(/^ +(?:- )?run: \|\n((?: {10,}[^\n]*\n?)+)/gm)) {
      const verdict = spawnSync("bash", ["-n"], { input: m[1] ?? "", encoding: "utf8" });
      expect(verdict.status, verdict.stderr).toBe(0);
    }
  }, 30_000);

  it("runs only its fixed commands, on a line that is a number and a hash, and stops in red on any other", () => {
    if (!bashDisponible()) return;
    const bon = "a".repeat(40);
    const dossier = mkdtempSync(path.join(tmpdir(), "fusion-bash-"));
    const journal = path.join(dossier, "journal.txt");
    // The block of a job, with a made-up « gh » that writes its arguments down, and the plan as its input.
    const lance = (nom: string, lignes: string[]) => {
      const bloc = (/ {6}- run: \|\n((?: {10,}[^\n]*\n?)+)/.exec(travail(nom))?.[1] ?? "").replace(/^ {10}/gm, "");
      expect(bloc, nom).toContain("done < <(jq ");
      const script = [
        `gh() { printf '%s\\n' "gh $*" >> "$JOURNAL"; }`,
        bloc.replace(/done < <\(jq [^\n]*\)\s*$/, 'done <<< "$LIGNES"'),
      ].join("\n");
      writeFileSync(journal, "");
      const lu = spawnSync("bash", ["-e", "-c", script], {
        encoding: "utf8",
        env: {
          PATH: process.env.PATH ?? "",
          NODE_ENV: "test",
          REPO: "exemple/depot",
          MESSAGE: "m",
          MOT: "mot",
          JOURNAL: journal,
          LIGNES: lignes.join("\n"),
        },
      });
      return { statut: lu.status, appels: readFileSync(journal, "utf8").split("\n").filter(Boolean) };
    };
    expect(lance("fusionner", [`163 ${bon}`])).toEqual({
      statut: 0,
      appels: [`gh pr merge 163 --repo exemple/depot --squash --match-head-commit ${bon} --body m`],
    });
    for (const mauvaise of ["163 abc", `163 ${bon}; echo x`, `1x ${bon}`, `$(echo 1) ${bon}`, "163"]) {
      expect(lance("fusionner", [mauvaise]), mauvaise).toEqual({ statut: 1, appels: [] });
    }
    expect(lance("relancer", ["77 echecs -", "78 tout 900"])).toEqual({
      statut: 0,
      appels: [
        "gh run rerun 77 --repo exemple/depot --failed",
        "gh api --method DELETE repos/exemple/depot/actions/artifacts/900",
        "gh run rerun 78 --repo exemple/depot",
      ],
    });
    for (const mauvaise of ["77 jamais -", "77 echecs 9;x", "x echecs -", "77 tout"]) {
      expect(lance("relancer", [mauvaise]), mauvaise).toEqual({ statut: 1, appels: [] });
    }
    expect(lance("fermer", ["99"])).toEqual({
      statut: 0,
      appels: ["gh pr close 99 --repo exemple/depot --comment mot"],
    });
    expect(lance("fermer", ["99;x"])).toEqual({ statut: 1, appels: [] });
  }, 30_000);

  it("is the second path of the automatic merge: the first leaves it what touches the collection", () => {
    const premiere = readFileSync(".github/workflows/fusion-dependabot.yml", "utf8");
    expect(premiere).toContain("needs.lire.outputs.collecte == 'false'");
    expect(premiere).toContain(".github/workflows/fusion-planifiee.yml");
    expect(texte).toContain("fusion-dependabot.yml");
  });
});

describe("what Dependabot is asked to propose", () => {
  const depot = readFileSync(".github/dependabot.yml", "utf8");
  const bloc = (ecosysteme: string): string => {
    const debut = depot.indexOf(`- package-ecosystem: ${ecosysteme}\n`);
    expect(debut).toBeGreaterThan(-1);
    const suite = depot.slice(debut + 1).search(/\n {2}- package-ecosystem:/);
    return suite < 0 ? depot.slice(debut) : depot.slice(debut, debut + 1 + suite);
  };

  it("waits seven days after a release for a version update (a security update never waits), minors and patches only", () => {
    const npm = bloc("npm");
    expect(npm).toMatch(/cooldown:\n {6}default-days: ([7-9]|\d\d+)\n/);
    expect(npm).toContain('update-types: ["version-update:semver-minor", "version-update:semver-patch"]');
    expect(npm).not.toContain("semver-major");
    expect(npm).toMatch(/interval: weekly/);
  });

  it("keeps the collection's packages in a group of their own, first, so that their trial never holds back the others", () => {
    const npm = bloc("npm");
    expect(npm.indexOf("collecte:")).toBeGreaterThan(-1);
    expect(npm.indexOf("collecte:")).toBeLessThan(npm.indexOf(" npm:"));
    for (const nom of [
      "dns-packet",
      "@leichtgewicht/ip-codec",
      "hyparquet",
      "tsx",
      "esbuild",
      "fsevents",
      "@esbuild/*",
    ]) {
      expect(npm).toContain(`"${nom}"`);
    }
  });

  it("proposes the updates of GitHub Actions once a month, in one group: they stay open and are closed after 60 days", () => {
    const actions = bloc("github-actions");
    expect(actions).toContain("interval: monthly");
    expect(actions).toContain("actions:");
    expect(depot).toContain("fusion-planifiee.yml");
  });
});
