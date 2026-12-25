// The planned merge's workflow, read as text so that a later edit cannot widen it silently: it starts after the
// freshness check or by hand (never on a pull request, never on its own schedule); the job that reads holds no right to
// write; each job that writes holds one right and runs fixed commands on numbers and hashes it checks first; no action
// that is not pinned; never the title or the text of a pull request.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  dansLaFenetreDeFusion,
  DEBUT_DE_LA_FENETRE_MINUTES,
  decider,
  FIN_DE_LA_FENETRE_MINUTES,
  type Plan,
  type PrAExaminer,
} from "../scripts/fusion/regles.mjs";
import { CHEMINS_DE_LA_COLLECTE, ecrireSorties } from "../scripts/fusion/tour.mjs";

/** Is there a bash here? The CI's runner has one. */
const bashDisponible = (): boolean => {
  const bash = spawnSync("bash", ["--version"], { encoding: "utf8" });
  return bash.error === undefined && bash.status === 0;
};
/** Is there a jq here? The CI's runner has one, and the jobs of the workflow read the plan with it. */
const jqDisponible = (): boolean => {
  const jq = spawnSync("jq", ["--version"], { encoding: "utf8" });
  return jq.error === undefined && jq.status === 0;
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
    for (const sortie of ["fusionner", "relancer", "fermer", "desarmer"]) {
      expect(lire).toContain(`${sortie}: \${{ steps.tour.outputs.${sortie} }}`);
    }
  });

  it("gives each job that writes the rights its commands need, and a start only when the plan has something for it", () => {
    expect(droits("fusionner")).toEqual(["contents: write", "pull-requests: write"]);
    expect(droits("relancer")).toEqual(["actions: write"]);
    expect(droits("fermer")).toEqual(["pull-requests: write"]);
    // The documentation does not say which right turning the automatic merge off needs; turning it on needed these two.
    expect(droits("desarmer")).toEqual(["contents: write", "pull-requests: write"]);
    for (const [nom, liste] of [
      ["fusionner", "fusionner"],
      ["relancer", "relancer"],
      ["fermer", "fermer"],
      ["desarmer", "desarmer"],
    ] as const) {
      expect(travail(nom)).toContain("needs: lire");
      expect(travail(nom)).toContain(`if: needs.lire.result == 'success' && needs.lire.outputs.${liste} != '[]'`);
      expect(travail(nom)).not.toMatch(/uses: |npm ci|npm install|npx /);
    }
    // Two jobs hold the right to write the repository's contents (the one that merges, the one that turns a merge off),
    // two hold the right on the runs (a trial or a check run again, a deployment started); the job that reads holds none.
    expect((workflow.match(/contents: write/g) ?? []).length).toBe(2);
    expect((workflow.match(/actions: write/g) ?? []).length).toBe(2);
  });

  it("starts the deployment once a security update is merged, and only then: the rest leaves with the day's production", () => {
    const deployer = travail("deployer");
    expect(deployer).toContain("needs: fusionner\n");
    expect(deployer).toContain("if: needs.fusionner.outputs.securite == 'true'\n");
    expect(droits("deployer")).toEqual(["actions: write"]);
    // One fixed command, on main; without the input « rattrapage », the deployment is never skipped (deploiement.yml).
    expect(deployer.match(/\bgh /g)).toHaveLength(1);
    // Three tries, a minute apart; a refusal of GitHub three times turns the job red and says what follows.
    const bloc = (/ {6}- run: \|\n((?: {10}[^\n]*\n)+)/.exec(`${deployer}\n`)?.[1] ?? "").replace(/^ {10}/gm, "");
    const lancer = (refus: number) =>
      spawnSync(
        "bash",
        [
          "--noprofile",
          "--norc",
          "-eo",
          "pipefail",
          "-c",
          `n=0; sleep() { echo "pause $1"; }; gh() { n=$((n + 1)); echo "essai $n"; [ "$n" -gt ${refus} ]; }\n${bloc}`,
        ],
        { encoding: "utf8", env: { PATH: process.env.PATH ?? "", NODE_ENV: "test", REPO: "exemple/depot" } },
      );
    if (spawnSync("bash", ["--version"]).status === 0) {
      expect(lancer(0).stdout).toBe("essai 1\n");
      expect(lancer(2)).toMatchObject({ status: 0, stdout: "essai 1\npause 60\nessai 2\npause 60\nessai 3\n" });
      const refuse = lancer(3);
      expect(refuse.status).toBe(1);
      expect(refuse.stdout).toContain("::error::Le déploiement de la mise à jour de sécurité n'a pas pu être lancé");
    }
    expect(deployer).toContain('gh workflow run deploiement.yml --repo "$REPO" --ref main;');
    expect(deployer).not.toContain("rattrapage");
    expect(deployer).not.toMatch(/uses: |npm |npx |LISTE/);
    // Said by the job that merges, after the merge itself.
    const fusionner = travail("fusionner");
    expect(fusionner).toContain("securite: ${{ steps.fusion.outputs.securite }}");
    expect(fusionner.indexOf('echo "securite=true" >> "$GITHUB_OUTPUT"')).toBeGreaterThan(
      fusionner.indexOf("--squash"),
    );
  });

  it("merges in squash, the head that was read only, with a fixed subject and message, after checking what it was handed", () => {
    const fusionner = travail("fusionner");
    // Two commands: the automatic merge of GitHub turned off first, then the squash.
    expect(fusionner.match(/gh pr merge/g)).toHaveLength(2);
    expect(fusionner).toContain(
      'gh pr merge "$numero" --repo "$REPO" --squash --match-head-commit "$sha" --subject "$SUJET" --body "$MESSAGE"',
    );
    expect(fusionner).toContain('gh pr merge "$numero" --repo "$REPO" --disable-auto || true');
    // Turned off before the merge, so that one armed by hand or before cannot merge a head that moved, and nothing in the
    // squash comes from the pull request: its title and its text are words of third parties.
    expect(fusionner.indexOf("--disable-auto")).toBeLessThan(fusionner.indexOf("--squash"));
    expect(fusionner).toMatch(/SUJET: "chore\(deps\): [^"$]+"\n/);
    expect(fusionner).toContain(
      '[[ "$numero" =~ ^[0-9]+$ && "$sha" =~ ^[0-9a-f]{40}$ && "$collecte" =~ ^(true|false)$ && "$securite" =~ ^(true|false)$ ]]',
    );
    expect(fusionner).toMatch(/MESSAGE: "Dependabot: [^"$]+"\n/);
    expect(fusionner).not.toMatch(/--auto\b|--admin|--delete-branch|--title|--fill/);
    // What a command receives comes from the environment, never from an expression written into it.
    expect(workflow).not.toMatch(/run: [^\n]*\$\{\{/);
    const commandes = [...workflow.matchAll(/^ +(?:- )?run: \|\n((?: {10,}[^\n]*\n?)+)/gm)].map((m) => m[1] ?? "");
    expect(commandes).toHaveLength(5); // the five jobs that write
    for (const bloc of commandes) expect(bloc, bloc).not.toContain("${{");
  });

  it("reads the hour again in the job that merges, with the window's own numbers", () => {
    const fusionner = travail("fusionner");
    expect(fusionner).toContain('if [ "$collecte" = true ] || [ "$securite" != true ]; then');
    expect(fusionner).toContain("minutes=$((10#$(date -u +%H) * 60 + 10#$(date -u +%M)))");
    expect(fusionner).toContain(
      `if [ "$minutes" -ge ${FIN_DE_LA_FENETRE_MINUTES} ] && [ "$minutes" -lt ${DEBUT_DE_LA_FENETRE_MINUTES} ]; then`,
    );
    // The hour is read before the merge, and the merge is not made when it is wrong.
    expect(fusionner.indexOf("date -u +%H")).toBeLessThan(fusionner.indexOf("gh pr merge"));
  });

  it("turns the automatic merge off with a single command, on numbers it checks, and says when it could not", () => {
    const desarmer = travail("desarmer");
    expect(desarmer.match(/gh pr merge/g)).toHaveLength(1);
    expect(desarmer).toContain('gh pr merge "$numero" --repo "$REPO" --disable-auto');
    expect(desarmer).toContain('[[ "$numero" =~ ^[0-9]+$ ]]');
    expect(desarmer).toContain("jq -r '.[]' <<< \"$LISTE\"");
    // A merge that could not be turned off is an error and ends the job in red: it is never a warning.
    expect(desarmer).toContain("::error::La fusion automatique de la PR n° $numero n'a pas pu être retirée.");
    expect(desarmer).toContain('exit "$echec"');
    expect(desarmer).not.toMatch(/--squash|--match-head-commit|--body|--admin|::warning::/);
    // A pull request merged or closed since the plan (by GitHub itself, say) is a notice, never a red job: its state is
    // read before the command and again when the command fails.
    expect(desarmer).toContain('gh pr view "$1" --repo "$REPO" --json state --jq .state');
    expect(desarmer).toContain('[ "$etat" != MERGED ] && [ "$etat" != CLOSED ]');
    expect(desarmer.match(/ouverte "\$numero"/g)).toHaveLength(2);
    expect(desarmer.match(/::notice::/g)).toHaveLength(2);
  });

  it("holds no other command that writes than the ones that are named", () => {
    const commandes = [...workflow.matchAll(/^ +(?:- )?run: \|\n((?: {10,}[^\n]*\n?)+)/gm)]
      .map((m) => m[1] ?? "")
      .join("\n");
    const gh = [...commandes.matchAll(/(?<![\w:/-])gh (\S+)(?: (\S+))?/g)].map((m) => `${m[1]} ${m[2] ?? ""}`.trim());
    // « pr view » only reads the state of a pull request.
    expect([...new Set(gh)].sort()).toEqual([
      "api --method",
      "pr close",
      "pr merge",
      "pr view",
      "run rerun",
      "workflow run",
    ]);
    // « gh pr merge »: three commands only, the disarming and the squash of the job that merges, and the disarming of the
    // job that does only that; no « git », no « curl », no « api » but the delete.
    expect(commandes.match(/gh pr merge/g)).toHaveLength(3);
    expect(commandes.match(/gh pr merge [^\n]*--disable-auto/g)).toHaveLength(2);
    expect(commandes.match(/gh pr merge [^\n]*--squash/g)).toHaveLength(1);
    expect(commandes.match(/gh pr view/g)).toHaveLength(1);
    expect(commandes).not.toMatch(/\bgit |\bcurl |\bwget |\bnpm |\bnode /);
    expect(commandes.match(/gh api --method DELETE/g)).toHaveLength(1);
    expect(commandes.match(/gh api/g)).toHaveLength(1);
  });

  it("runs again with a fixed set of commands, deleting the artifact of a trial that is made whole again", () => {
    const relancer = travail("relancer");
    expect(relancer.match(/gh run rerun/g)).toHaveLength(2);
    expect(relancer).toContain('gh run rerun "$id" --repo "$REPO" --failed');
    expect(relancer).toContain('gh run rerun "$id" --repo "$REPO" ||');
    expect(relancer).toContain('gh api --method DELETE "repos/$REPO/actions/artifacts/$artefact"');
    expect(relancer).toContain('"$id" =~ ^[0-9]+$');
    expect(relancer).toContain('"$mode" == echecs || "$mode" == tout');
    expect(relancer).toContain('"$artefact" == "-" || "$artefact" =~ ^[0-9]+$');
  });

  it("closes with a fixed word and deletes nothing else", () => {
    const fermer = travail("fermer");
    expect(fermer.match(/gh pr close/g)).toHaveLength(1);
    expect(fermer).toContain('gh pr close "$numero" --repo "$REPO" --comment "$MOT"');
    expect(fermer).toContain('[[ "$numero" =~ ^[0-9]+$ ]]');
    expect(fermer).toMatch(/MOT: "Fermée par le robot : [^"$]+"\n/);
    expect(fermer).not.toContain("--delete-branch");
    expect(fermer).not.toMatch(/gh (api|issue|release|workflow|cache|secret|variable)\b/);
  });

  it("has shell blocks that bash can read", () => {
    if (!bashDisponible()) return; // no bash here: the CI's runner has one
    for (const m of texte.matchAll(/^ +(?:- )?run: \|\n((?: {10,}[^\n]*\n?)+)/gm)) {
      const verdict = spawnSync("bash", ["-n"], { input: m[1] ?? "", encoding: "utf8" });
      expect(verdict.status, verdict.stderr).toBe(0);
    }
  }, 30_000);

  /**
   * The block of a job, with a made-up « gh » that writes its arguments down. With `jqReel` false, the plan is the lines
   * given and the job's « jq » is replaced by a here-string (no jq needed); with it true, the job's own « jq » reads the
   * JSON that is given (as the workflow hands it, in LISTE).
   */
  const lanceur = (jqReel: boolean) => {
    const dossier = mkdtempSync(path.join(tmpdir(), "fusion-bash-"));
    const journal = path.join(dossier, "journal.txt");
    const sortie = path.join(dossier, "sortie.txt");
    const lance = (
      nom: string,
      lignes: string[] | string,
      heure = "13:00",
      // « pr view » says each of these states in turn (the last one for ever); « pr merge » fails when `echecDeFusion`.
      {
        etats = "OPEN",
        echecDeFusion = false,
        echecDeDesarmement = false,
      }: { etats?: string; echecDeFusion?: boolean; echecDeDesarmement?: boolean } = {},
    ) => {
      const bloc = (/ {6}- (?:id: \w+\n {8})?run: \|\n((?: {10,}[^\n]*\n?)+)/.exec(travail(nom))?.[1] ?? "").replace(
        /^ {10}/gm,
        "",
      );
      expect(bloc, nom).toContain("done < <(jq ");
      const script = [
        `gh() {`,
        `  printf '%s\\n' "gh $*" >> "$JOURNAL"`,
        `  case "$*" in`,
        `    "pr view"*)`,
        `      local lus=0 liste=($ETATS) i`,
        `      while IFS= read -r l; do case "$l" in "gh pr view"*) lus=$((lus + 1)) ;; esac; done < "$JOURNAL"`,
        `      if [ "\${#liste[@]}" -gt 0 ]; then`,
        `        i=$((lus - 1)); [ "$i" -lt "\${#liste[@]}" ] || i=$((\${#liste[@]} - 1))`,
        `        printf '%s\\n' "\${liste[$i]}"`,
        `      fi ;;`,
        // The disarming may fail on its own (it does, when nothing was armed): ECHEC_DESARMEMENT.
        `    "pr merge"*--disable-auto*) [ -z "$ECHEC_DESARMEMENT$ECHEC_DE_FUSION" ] || return 1 ;;`,
        `    "pr merge"*) [ -z "$ECHEC_DE_FUSION" ] || return 1 ;;`,
        `  esac`,
        `}`,
        // The hour of the test: « date -u +%H » and « date -u +%M », nothing else is read of the clock.
        `date() { case "$*" in *%H*) echo "\${HEURE%%:*}" ;; *%M*) echo "\${HEURE##*:}" ;; *) return 1 ;; esac; }`,
        // The jq of Windows ends its lines with a carriage return; the runner's (Linux) does not. The filter is the job's own.
        ...(jqReel ? [`jq() { command jq "$@" | tr -d '\\r'; }`] : []),
        jqReel ? bloc : bloc.replace(/done < <\(jq [^\n]*\)/, 'done <<< "$LIGNES"'),
      ].join("\n");
      writeFileSync(journal, "");
      writeFileSync(sortie, "");
      const lu = spawnSync("bash", ["-e", "-c", script], {
        encoding: "utf8",
        env: {
          PATH: process.env.PATH ?? "",
          NODE_ENV: "test",
          REPO: "exemple/depot",
          SUJET: "s",
          MESSAGE: "m",
          MOT: "mot",
          JOURNAL: journal,
          GITHUB_OUTPUT: sortie,
          HEURE: heure,
          LIGNES: typeof lignes === "string" ? "" : lignes.join("\n"),
          LISTE: typeof lignes === "string" ? lignes : "",
          ETATS: etats,
          ECHEC_DE_FUSION: echecDeFusion ? "1" : "",
          ECHEC_DESARMEMENT: echecDeDesarmement ? "1" : "",
        },
      });
      return { statut: lu.status, appels: readFileSync(journal, "utf8").split("\n").filter(Boolean) };
    };
    /** What the last job that ran wrote to its outputs. */
    lance.sortie = () => readFileSync(sortie, "utf8");
    return lance;
  };

  it("runs only its fixed commands, on a line that is a number and a hash, and stops in red on any other", () => {
    if (!bashDisponible()) return;
    const bon = "a".repeat(40);
    const lance = lanceur(false);
    // The automatic merge of GitHub is turned off first (its failure, when nothing was armed, stops nothing), then the
    // exact head that was read is merged with the fixed subject and body.
    const desarme163 = "gh pr merge 163 --repo exemple/depot --disable-auto";
    const fusion163 = `gh pr merge 163 --repo exemple/depot --squash --match-head-commit ${bon} --subject s --body m`;
    expect(lance("fusionner", [`163 ${bon} true false`])).toEqual({ statut: 0, appels: [desarme163, fusion163] });
    expect(lance.sortie()).toBe("");
    // A security update that is merged asks for the deployment; one that could not be merged asks for nothing.
    expect(lance("fusionner", [`163 ${bon} true true`])).toEqual({ statut: 0, appels: [desarme163, fusion163] });
    expect(lance.sortie()).toBe("securite=true\n");
    expect(lance("fusionner", [`163 ${bon} true true`], "13:00", { echecDeFusion: true })).toEqual({
      statut: 0,
      appels: [desarme163, fusion163],
    });
    expect(lance.sortie()).toBe("");
    expect(lance("fusionner", [`163 ${bon} true false`], "13:00", { echecDeDesarmement: true })).toEqual({
      statut: 0,
      appels: [desarme163, fusion163],
    });
    // A merge that fails is a warning, never a red job: the next turn tries again; the automatic merge stays off.
    expect(lance("fusionner", [`163 ${bon} true false`], "13:00", { echecDeFusion: true })).toEqual({
      statut: 0,
      appels: [desarme163, fusion163],
    });
    for (const mauvaise of [
      `163 abc true false`,
      `163 ${bon}; echo x true false`,
      `1x ${bon} true false`,
      `$(echo 1) ${bon} true false`,
      "163",
      `163 ${bon}`,
      `163 ${bon} true`,
      `163 ${bon} oui false`,
      `163 ${bon} true oui`,
      `163 ${bon} true null`,
      `163 ${bon} true false; id`,
    ]) {
      expect(lance("fusionner", [mauvaise]), mauvaise).toEqual({ statut: 1, appels: [] });
    }
    // A merge is made in the window only, read again when the job runs, at the very minute.
    const merge = [desarme163, fusion163];
    for (const heure of ["00:00", "01:29", "12:00", "12:41", "18:41", "23:59"]) {
      expect(dansLaFenetreDeFusion(new Date(`2026-12-19T${heure}:00Z`)), heure).toBe(true);
      expect(lance("fusionner", [`163 ${bon} true false`], heure), heure).toEqual({ statut: 0, appels: merge });
    }
    for (const heure of ["01:30", "02:00", "03:17", "06:41", "09:47", "11:59"]) {
      expect(dansLaFenetreDeFusion(new Date(`2026-12-19T${heure}:00Z`)), heure).toBe(false);
      expect(lance("fusionner", [`163 ${bon} true true`], heure), heure).toEqual({ statut: 1, appels: [] });
      // The same for an update that touches nothing of the collection; only a security update of that kind leaves at any hour.
      expect(lance("fusionner", [`163 ${bon} false false`], heure), heure).toEqual({ statut: 1, appels: [] });
      expect(lance("fusionner", [`163 ${bon} false true`], heure), heure).toEqual({ statut: 0, appels: merge });
    }
    const vue = (n: number) => `gh pr view ${n} --repo exemple/depot --json state --jq .state`;
    const desarme = (n: number) => `gh pr merge ${n} --repo exemple/depot --disable-auto`;
    expect(lance("desarmer", ["163", "170"])).toEqual({
      statut: 0,
      appels: [vue(163), desarme(163), vue(170), desarme(170)],
    });
    for (const mauvaise of ["163;id", "x", "1 2", "163 true"]) {
      expect(lance("desarmer", [mauvaise]), mauvaise).toEqual({ statut: 1, appels: [] });
    }
    // Merged or closed since the plan: nothing to turn off, and the job stays green.
    for (const etat of ["MERGED", "CLOSED"]) {
      expect(lance("desarmer", ["163"], "13:00", { etats: etat }), etat).toEqual({ statut: 0, appels: [vue(163)] });
    }
    // The command fails: red when the pull request is still open; green when it was merged or closed meanwhile.
    expect(lance("desarmer", ["163", "170"], "13:00", { echecDeFusion: true })).toEqual({
      statut: 1,
      appels: [vue(163), desarme(163), vue(163), vue(170), desarme(170), vue(170)],
    });
    expect(lance("desarmer", ["163"], "13:00", { etats: "OPEN MERGED", echecDeFusion: true })).toEqual({
      statut: 0,
      appels: [vue(163), desarme(163), vue(163)],
    });
    // A state that cannot be read is taken as open: the command is tried.
    expect(lance("desarmer", ["163"], "13:00", { etats: "" })).toEqual({
      statut: 0,
      appels: [vue(163), desarme(163)],
    });
    expect(lance("relancer", ["77 echecs -", "78 tout 900", "79 echecs 901"])).toEqual({
      statut: 0,
      appels: [
        "gh run rerun 77 --repo exemple/depot --failed",
        "gh api --method DELETE repos/exemple/depot/actions/artifacts/900",
        "gh run rerun 78 --repo exemple/depot",
        "gh api --method DELETE repos/exemple/depot/actions/artifacts/901",
        "gh run rerun 79 --repo exemple/depot --failed",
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

  it("reads with its own jq what the rules really plan, as the job that reads writes it", ({ skip }) => {
    // The test above puts a here-string in the place of each job's « jq » and so reads nothing of the filters: this one
    // keeps them, and hands them the very lines that `ecrireSorties` writes for the plan that `decider` makes. It is
    // never a silent pass: without bash or jq it is skipped with its reason, and on the CI (which has both) it fails.
    const manque = !bashDisponible() ? "bash" : !jqDisponible() ? "jq" : null;
    if (manque !== null) {
      if (process.env["CI"] !== undefined && process.env["CI"] !== "") {
        throw new Error(`${manque} manque sur le poste de la CI : les filtres de jq ne sont pas lus`);
      }
      skip(`${manque} est absent de ce poste : les filtres de jq du workflow ne sont pas lus ici`);
      return;
    }
    const sha = (c: string) => c.repeat(40);
    const pr = (extra: Partial<PrAExaminer> = {}): PrAExaminer => ({
      numero: 163,
      sha: sha("a"),
      creee: "2026-12-12T05:00:00Z",
      ecosysteme: "npm",
      fusionAuto: false,
      mergeable: true,
      maj: { ok: true, genre: "mineure", collecte: true },
      controles: { verts: true, rouges: [], attente: [], vertDepuis: "2026-12-19T08:00:00.000Z" },
      relancesControles: [],
      essai: { etat: "vert", id: 77, tentative: 1, artefact: 900 },
      ...extra,
    });
    const plan = (prs: PrAExaminer[]): Plan =>
      decider({
        maintenant: new Date("2026-12-19T13:00:00Z"),
        jourPublie: "2026-12-19",
        collectesEnCours: 0,
        essais: { enCours: 0, derniereFin: null },
        derniereFusion: { lue: true, le: null },
        prs,
      });
    /** The four lists of a plan, as the job that reads hands them to the jobs that follow (one line of JSON each). */
    const sorties = (p: Plan): Record<"fusionner" | "relancer" | "fermer" | "desarmer", string> => {
      const fichier = path.join(mkdtempSync(path.join(tmpdir(), "fusion-sorties-")), "sortie.txt");
      writeFileSync(fichier, "");
      const bruit = vi.spyOn(console, "log").mockImplementation(() => undefined);
      try {
        ecrireSorties(p, { sortie: fichier, resume: "" });
      } finally {
        bruit.mockRestore();
      }
      const lignes = readFileSync(fichier, "utf8").split("\n").filter(Boolean);
      const lues = Object.fromEntries(lignes.map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
      return lues as Record<"fusionner" | "relancer" | "fermer" | "desarmer", string>;
    };
    const lance = lanceur(true);
    const vue = (n: number) => `gh pr view ${n} --repo exemple/depot --json state --jq .state`;

    // A turn that merges one, turns another's automatic merge off and closes an old one.
    const fusion = plan([
      pr(),
      pr({ numero: 170, creee: "2026-12-14T05:00:00Z", sha: sha("c"), fusionAuto: true }),
      pr({ numero: 99, creee: "2026-10-01T05:00:00Z", ecosysteme: "actions", maj: null, essai: null }),
    ]);
    const s1 = sorties(fusion);
    expect(JSON.parse(s1.fusionner)).toEqual([{ numero: 163, sha: sha("a"), collecte: true, securite: false }]);
    expect(lance("fusionner", s1.fusionner)).toEqual({
      statut: 0,
      appels: [
        "gh pr merge 163 --repo exemple/depot --disable-auto",
        `gh pr merge 163 --repo exemple/depot --squash --match-head-commit ${sha("a")} --subject s --body m`,
      ],
    });
    expect(JSON.parse(s1.desarmer)).toEqual([170]);
    expect(lance("desarmer", s1.desarmer)).toEqual({
      statut: 0,
      appels: [vue(170), "gh pr merge 170 --repo exemple/depot --disable-auto"],
    });
    expect(JSON.parse(s1.fermer)).toEqual([{ numero: 99, jours: 79 }]);
    expect(lance("fermer", s1.fermer)).toEqual({
      statut: 0,
      appels: ["gh pr close 99 --repo exemple/depot --comment mot"],
    });
    // The merge of what touches nothing of the collection carries « false »: kept to the window too, but for a security
    // update.
    const simple = sorties(plan([pr({ maj: { ok: true, genre: "corrective", collecte: false }, essai: null })]));
    expect(lance("fusionner", simple.fusionner).appels[1]).toContain(`--match-head-commit ${sha("a")}`);
    expect(lance.sortie()).toBe("");
    expect(lance("fusionner", simple.fusionner, "03:00")).toEqual({ statut: 1, appels: [] });
    expect(lance("fusionner", s1.fusionner, "03:00")).toEqual({ statut: 1, appels: [] });
    // The merge of a security update carries « true », and asks for the deployment.
    const urgente = sorties(
      plan([pr({ maj: { ok: true, genre: "corrective", collecte: false }, essai: null, securite: true })]),
    );
    expect(lance("fusionner", urgente.fusionner, "03:00").statut).toBe(0);
    expect(lance.sortie()).toBe("securite=true\n");

    // A turn that runs a trial again: the artifact of an attempt that failed is deleted first, a missing one is « - ».
    const essai = (e: PrAExaminer["essai"]) => sorties(plan([pr({ essai: e })]));
    const echoue = essai({ etat: "echec", id: 77, tentative: 1, artefact: 900 });
    expect(JSON.parse(echoue.relancer)).toEqual([{ id: 77, mode: "echecs", artefact: 900 }]);
    expect(lance("relancer", echoue.relancer)).toEqual({
      statut: 0,
      appels: [
        "gh api --method DELETE repos/exemple/depot/actions/artifacts/900",
        "gh run rerun 77 --repo exemple/depot --failed",
      ],
    });
    const sansArtefact = essai({ etat: "echec", id: 77, tentative: 1 });
    expect(JSON.parse(sansArtefact.relancer)).toEqual([{ id: 77, mode: "echecs", artefact: null }]);
    expect(lance("relancer", sansArtefact.relancer)).toEqual({
      statut: 0,
      appels: ["gh run rerun 77 --repo exemple/depot --failed"],
    });
    const entier = essai({ etat: "partiel", id: 78, tentative: 2, artefact: 901 });
    expect(lance("relancer", entier.relancer)).toEqual({
      statut: 0,
      appels: [
        "gh api --method DELETE repos/exemple/depot/actions/artifacts/901",
        "gh run rerun 78 --repo exemple/depot",
      ],
    });
    // An empty list (the jobs do not even start) does nothing, and a list that is not the plan's shape stops in red.
    for (const nom of ["fusionner", "relancer", "fermer", "desarmer"]) {
      expect(lance(nom, "[]"), nom).toEqual({ statut: 0, appels: [] });
    }
    expect(lance("fusionner", '[{"numero":"163; id","sha":"x","collecte":true}]')).toEqual({ statut: 1, appels: [] });
  }, 30_000);

  it("is the only path of the merge: no other workflow merges a pull request or turns GitHub's automatic merge on", () => {
    // GitHub merges the moment the checks are green, from the names a pull request announces: no trial, any hour. The
    // workflow that used to turn it on is gone, and nothing else may take its place.
    expect(existsSync(".github/workflows/fusion-dependabot.yml")).toBe(false);
    for (const fichier of readdirSync(".github/workflows")) {
      if (fichier === "fusion-planifiee.yml") continue;
      const sansCommentaires = readFileSync(`.github/workflows/${fichier}`, "utf8")
        .split("\n")
        .filter((ligne) => !ligne.trimStart().startsWith("#"))
        .join("\n");
      expect(sansCommentaires, fichier).not.toMatch(/gh pr merge|--auto\b|enablePullRequestAutoMerge|auto_merge/);
    }
  });

  it("holds a trial of the collection for exactly the paths that the merge rules call the collection's", () => {
    // A path of the collection that no trial watches could never get the proof the rules ask for; a path watched by
    // the trial and unknown to the rules would start trials that prove nothing.
    const collecte = readFileSync(".github/workflows/collecte.yml", "utf8");
    const bloc = /^ {2}pull_request:\n {4}paths:\n((?: {6}(?:- .*|#.*)\n)+)/m.exec(collecte);
    expect(bloc).not.toBeNull();
    const surveilles = (bloc?.[1] ?? "")
      .split("\n")
      .filter((ligne) => ligne.trimStart().startsWith("- "))
      .map((ligne) => ligne.trim().slice(2).replace(/^"|"$/g, ""));
    const attendus = CHEMINS_DE_LA_COLLECTE.map((chemin) =>
      chemin === "pipeline" || chemin === "referentiels" ? `${chemin}/**` : chemin,
    );
    expect([...surveilles].sort()).toEqual([...attendus].sort());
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

  /** The groups of the npm block, in the order that the file gives them: name, patterns, update types. */
  const groupes = () => {
    const npm = bloc("npm");
    const debut = npm.indexOf("\n    groups:\n");
    expect(debut).toBeGreaterThan(-1);
    const texteDesGroupes = npm.slice(debut + "\n    groups:\n".length);
    return [...texteDesGroupes.matchAll(/^ {6}([a-z-]+):\n((?: {8}[^\n]+\n?)+)/gm)].map((m) => ({
      nom: m[1] ?? "",
      appliqueA: /applies-to: ([a-z-]+)/.exec(m[2] ?? "")?.[1],
      motifs: [...(/patterns: \[([^\]]*)\]/.exec(m[2] ?? "")?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((x) => x[1] ?? ""),
      types: [...(/update-types: \[([^\]]*)\]/.exec(m[2] ?? "")?.[1] ?? "").matchAll(/"([^"]+)"/g)].map(
        (x) => x[1] ?? "",
      ),
    }));
  };
  const LA_COLLECTE = [
    "dns-packet",
    "@leichtgewicht/ip-codec",
    "hyparquet",
    "tsx",
    "esbuild",
    "fsevents",
    "@esbuild/*",
  ];

  it("keeps the collection's packages in groups of their own, first, so that their trial never holds back the others", () => {
    const lus = groupes();
    expect(lus.map((g) => g.nom)).toEqual(["collecte-correctifs", "collecte", "correctifs", "npm"]);
    // A dependency goes to the first group that it matches: the order is what makes the split.
    expect(lus[0]?.motifs).toEqual(LA_COLLECTE);
    expect(lus[1]?.motifs).toEqual(LA_COLLECTE);
    expect(lus[2]?.motifs).toEqual(["*"]);
    expect(lus[3]?.motifs).toEqual(["*"]);
    // The names tell them to a reader of the list of pull requests (the planned merge reads the lock file, never a name).
    expect(lus[0]?.nom.startsWith("collecte-")).toBe(true);
    expect(lus[1]?.nom.startsWith("collecte")).toBe(true);
  });

  it("keeps the patches apart from the minors: a minor version that is refused never holds back the patches", () => {
    const lus = groupes();
    expect(lus.map((g) => g.types)).toEqual([["patch"], ["minor"], ["patch"], ["minor"]]);
    for (const g of lus) expect(g.appliqueA, g.nom).toBe("version-updates");
    // Never a major version in a group, and four groups at most make four pull requests, under the limit of five.
    expect(bloc("npm")).not.toMatch(/"major"/);
    expect(lus).toHaveLength(4);
    expect(bloc("npm")).toMatch(/open-pull-requests-limit: 5\n/);
    // The group names are Dependabot's: they start and end with a letter.
    for (const g of lus) expect(g.nom, g.nom).toMatch(/^[a-z](?:[a-z-]*[a-z])?$/);
  });

  it("proposes the updates of GitHub Actions once a month, in one group: they stay open and are closed after 60 days", () => {
    const actions = bloc("github-actions");
    expect(actions).toContain("interval: monthly");
    expect(actions).toContain("actions:");
    expect(depot).toContain("fusion-planifiee.yml");
  });
});
