// The production's workflow, read as text so that a later edit cannot drop a guard silently:
// the CLI of Vercel never speaks in the public log, the token meets no package but the CLI's two checked files, and
// one production leaves a day: a merge waits for it.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { TITRES } from "../scripts/controle/regles.mjs";

const workflow = readFileSync(".github/workflows/deploiement.yml", "utf8");
/** The text of one job, from its name to the next job's. */
const tache = (nom: string) => {
  const debut = workflow.indexOf(`\n  ${nom}:\n`);
  if (debut === -1) throw new Error(`tâche ${nom} absente`);
  const suite = workflow.slice(debut + 1).search(/\n {2}[a-z0-9-]+:\n/);
  return suite === -1 ? workflow.slice(debut) : workflow.slice(debut, debut + 1 + suite);
};

describe("the production's workflow", () => {
  it("follows the day's publication, or a start by hand, never a merge; one deployment at a time, never cancelled midway", () => {
    expect(workflow).toMatch(/^on:\n {2}schedule:\n/m);
    expect(workflow).not.toMatch(/^ {2}(?:push|pull_request|pull_request_target):/m);
    expect(workflow).toContain("  workflow_dispatch:\n");
    expect(workflow).toMatch(/^permissions: \{\}$/m);
    expect(workflow).toMatch(/concurrency:\n {2}group: deploiement-production\n {2}cancel-in-progress: false\n/);
    // A run waits its turn, never replaced by a later one.
    expect(workflow).toMatch(/\n {2}queue: max\n/);
  });

  it("reads the served version through the redirects, without any right (a redirect read as « no version » would deploy every day)", () => {
    const decider = tache("decider");
    // Only the right to read the runs, to count the day's failures (the cap below); no secret.
    expect(decider).toMatch(/permissions:\n {6}actions: read(?: #[^\n]*)?\n/);
    expect(decider).toContain('curl -fsSL --max-redirs 3 --max-time 30 "$ORIGINE/"');
    expect(decider).not.toMatch(/secrets\./);
    // An unread version (Vercel's Checkpoint) never deploys blindly each day.
    expect(decider).toMatch(
      /if \[ -z "\$servi" \]; then\n(?:\s+#.*\n)*\s+echo "::warning::[^\n]*\n\s+echo "deployer=false"/,
    );
  });

  it("tries again by itself, three failed runs a day at most, but never caps a start by hand", () => {
    const decider = tache("decider");
    expect(decider).toContain("GH_TOKEN: ${{ github.token }}");
    expect(decider).toContain('-f status=failure -f created=">=$jour"');
    expect(decider).toContain('[ "$echecs" -ge 3 ]');
    // After the start by hand (never capped), before the read of the served page.
    const cap = decider.indexOf('[ "$echecs" -ge 3 ]');
    const aLaMain = decider.indexOf('[ "$EVENEMENT" = "workflow_dispatch" ] && [ "$RATTRAPAGE" != "true" ]');
    expect(aLaMain).toBeGreaterThan(-1);
    expect(aLaMain).toBeLessThan(cap);
    expect(cap).toBeLessThan(decider.indexOf("page=$(curl -fsSL"));
    // A count that cannot be read caps nothing, and a capped day says so.
    expect(decider).toContain("|| echecs=0");
    expect(decider.slice(cap)).toMatch(/deployer=false" >> "\$GITHUB_OUTPUT"\n\s+exit 0/);
  });

  it("writes no e-mail: the issue of a failed deployment is the alert", () => {
    expect(workflow).not.toContain("alerte.yml");
    expect(tache("signaler")).not.toMatch(/outputs:/);
  });

  // Most pages are prepared at build from the day's publication.
  it("follows each publication, builds from that very commit of « donnees », and checks that the pages come from it", () => {
    expect(workflow).toMatch(
      /workflow_run:[^\n]*\n {4}workflows: \[Collecte, Fraîcheur\]\n {4}types: \[completed\]\n {4}branches: \[main\]/,
    );
    const decider = tache("decider");
    expect(decider).toContain("github.event.workflow_run.conclusion == 'success'");
    // A trial run of a pull request (a collection started by a pull request) never leads to a deployment.
    expect(decider).toContain("github.event.workflow_run.event != 'pull_request'");
    expect(decider).toContain('git ls-remote "https://github.com/$DEPOT" refs/heads/donnees');
    expect(decider).toContain("revision: ${{ steps.decision.outputs.revision }}");
    expect(tache("deployer")).toContain('--build-env "SOVERMAP_DONNEES_REVISION=$REVISION"');
    expect(tache("sonder")).toContain('--donnees "$REVISION"');
  });

  it("names the workflows it follows as they name themselves", () => {
    for (const [fichier, nom] of [
      ["collecte.yml", "Collecte"],
      ["fraicheur.yml", "Fraîcheur"],
    ] as const) {
      expect(readFileSync(`.github/workflows/${fichier}`, "utf8")).toMatch(new RegExp(`^name: ${nom}$`, "m"));
    }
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

  it("keeps the CLI of Vercel out of the public log, and its token away from every other package's code", () => {
    const deployer = tache("deployer");
    expect(deployer).toContain("environment: production");
    expect(deployer).toContain('VERCEL_TELEMETRY_DISABLED: "1"');
    // The job that holds the token runs no npm and no package launcher, and builds nothing: the CLI is two exact files
    // checked by their digests, in a step that holds no secret. Read without its comments, so that
    // a call kept in a comment proves nothing.
    const sansCommentaires = (texte: string) =>
      texte
        .split("\n")
        .filter((l) => !l.trim().startsWith("#"))
        .join("\n");
    const code = sansCommentaires(deployer);
    expect(code).not.toMatch(
      /\bnpx\b|\bnpm\b|\b(?:pnpm|yarn|bunx|bun|deno)\b|cache: npm|vercel build|--prebuilt|continue-on-error/,
    );
    // The launcher's own switch: it fails rather than download a binary beside the token.
    expect(code).toContain('__VERCEL_NATIVE_DOWNLOAD: "0"\n');
    // No secret in the workflow's own environment, before its jobs, in any spelling (secrets.X or secrets['X']).
    expect(sansCommentaires(workflow.slice(0, workflow.indexOf("\njobs:\n")))).not.toMatch(/\bsecrets\b/);
    const installation = code.slice(
      code.indexOf("- name: CLI de Vercel, vérifiée par ses empreintes"),
      code.indexOf("- run: rm -rf .git"),
    );
    expect(installation).toContain('run: bash scripts/deploiement/cli-vercel.sh "$RUNNER_TEMP/cli-vercel"\n');
    expect(installation).not.toMatch(/\bsecrets\b/);
    // No .git (the CLI would send the robot's commit and author), then the CLI's two steps.
    const sansGit = code.indexOf("- run: rm -rf .git");
    const tirer = code.indexOf("- name: Vercel pull, sans rien afficher");
    const deployerEtape = code.indexOf("- name: Vercel deploy, construit par Vercel");
    expect(sansGit).toBeGreaterThan(0);
    expect(tirer).toBeGreaterThan(sansGit);
    expect(deployerEtape).toBeGreaterThan(tirer);
    // No secret before the CLI's steps but the masks, which no command receives.
    expect(code.slice(0, code.indexOf("- name: Masques"))).not.toMatch(/\bsecrets\b/);
    const etapes = { pull: code.slice(tirer, deployerEtape), deploy: code.slice(deployerEtape) };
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

  it("makes room before a deployment, and never lets that stop the deployment", () => {
    const liberer = tache("liberer");
    expect(liberer).toContain("needs: decider");
    expect(liberer).toContain("if: needs.decider.outputs.deployer == 'true'");
    expect(liberer).toContain("environment: production");
    expect(liberer).toContain("continue-on-error: true");
    expect(liberer).toMatch(/run: node scripts\/deploiement\/nettoyer\.mjs\n/);
    expect(liberer).toMatch(/permissions:\n {6}contents: read\n/);
    expect(liberer.match(/secrets\./g)).toHaveLength(3);
    // The deployment waits for it but never depends on its success: a status function, and the decision alone counts.
    const deployer = tache("deployer");
    expect(deployer).toContain("needs: [decider, liberer]");
    expect(deployer).toContain(
      "if: \"!cancelled() && needs.decider.result == 'success' && needs.decider.outputs.deployer == 'true'\"",
    );
  });

  it("deletes the old deployments after a deployment that succeeded, with the token in a step that runs no package", () => {
    const nettoyer = tache("nettoyer");
    // Only after a real deployment, in the production's environment (main only), with the least right.
    expect(nettoyer).toContain("needs: [deployer, sonder]");
    expect(nettoyer).toContain("if: \"!cancelled() && needs.deployer.result == 'success'\"");
    // A production refused by the outside check deletes nothing: the last good one is still there.
    expect(nettoyer).toContain("name: Les anciens déploiements\n        if: needs.sonder.result == 'success'");
    expect(nettoyer).toContain("environment: production");
    expect(nettoyer).toMatch(/permissions:\n {6}contents: read\n/);
    expect(nettoyer).toContain("run: node scripts/deploiement/nettoyer.mjs");
    // Never a reason to turn the run red: the cap of automatic tries counts the failed runs.
    expect(nettoyer).toContain("continue-on-error: true");
    // No npm, no package launcher: the token meets the project's own scripts, which import nothing from npm.
    const code = nettoyer
      .split("\n")
      .filter((l) => !l.trim().startsWith("#"))
      .join("\n");
    expect(code).not.toMatch(/\bnpx\b|\bnpm\b|\b(?:pnpm|yarn|bunx|bun|deno)\b|cache: npm/);
    for (const fichier of [
      "scripts/deploiement/nettoyer.mjs",
      "scripts/deploiement/poids.mjs",
      "scripts/poids-deploiement.ts",
      "scripts/lib/vercel-cli.mjs",
    ]) {
      const importes = [...readFileSync(fichier, "utf8").matchAll(/^import [^"]*from "([^"]+)"/gm)].map(
        (m) => m[1] ?? "",
      );
      for (const source of importes) expect(source, fichier).toMatch(/^(node:|\.\.?\/)/);
    }
    // The secrets are named in its two steps only, never printed.
    expect(code.match(/secrets\./g)).toHaveLength(6);
    // A failure of the cleaning is not a failure of the deployment: the alert reads the deployer and the probe only.
    expect(tache("signaler")).not.toContain("nettoyer");
  });

  it("reads what the build weighs where the token is, and holds it against the budget where it is not", () => {
    const nettoyer = tache("nettoyer");
    // Neither the cleaning nor the reading turns the run red.
    expect(nettoyer.match(/continue-on-error: true/g)).toHaveLength(2);
    expect(nettoyer).toContain("run: node scripts/deploiement/poids.mjs");
    expect(nettoyer).toContain("poids: ${{ steps.poids.outputs.poids }}");
    const poids = tache("poids");
    expect(poids).toContain("needs: [deployer, nettoyer]");
    expect(poids).toContain(
      "if: \"!cancelled() && needs.deployer.result == 'success' && needs.deployer.outputs.porte == 'ouverte'\"",
    );
    expect(poids).toMatch(/permissions:\n {6}contents: read\n {6}issues: write [^\n]*\n/);
    expect(poids).toContain("- continue-on-error: true");
    expect(poids).toContain("run: node scripts/controle/controle.mjs poids");
    expect(poids).not.toMatch(/secrets\.|environment:|- run: npm/);
    // The failure of a deployment is told whatever its weight does.
    expect(tache("signaler")).not.toMatch(/poids/);
  });

  // The decision itself, run by bash as the runner does, with made-up answers for « git », « curl » and « gh ».
  const BASH = spawnSync("bash", ["--version"], { encoding: "utf8" });
  const TETE = "a1b2c3d4e5".padEnd(40, "0");
  const DONNEES = "1".repeat(40);
  type Faits = {
    evenement?: "schedule" | "workflow_run" | "workflow_dispatch";
    rattrapage?: boolean;
    /** The commit of « main » that the pages serve; null: the page does not say it. */
    servi?: string | null;
    /** The commit of « donnees » that they come from; null: the door is closed, the page shows no day. */
    donnees?: string | null;
    age?: number;
    retardDit?: boolean;
    /** The files of « donnees » that changed since the pages served; null: the comparison cannot be read. */
    fichiers?: readonly string[] | null;
    echecs?: number;
    issue?: boolean;
  };
  const decision = (faits: Faits): { deployer: string; dit: string } => {
    const {
      evenement = "workflow_run",
      rattrapage = false,
      servi = TETE.slice(0, 7),
      donnees = DONNEES,
      age = 3600,
      retardDit = false,
      fichiers = null,
      echecs = 0,
      issue = false,
    } = faits;
    const bloc = (/ {8}run: \|\n((?: {10}[^\n]*\n|\n)+)/.exec(tache("decider"))?.[1] ?? "").replace(/^ {10}/gm, "");
    expect(bloc).toContain("GITHUB_OUTPUT");
    const collecte = new Date(Date.now() - age * 1000).toISOString();
    const page = [
      servi === null ? "" : `<meta name="sovermap-version" content="${servi}"/>`,
      donnees === null ? "" : `<p data-collecte="${collecte}" data-donnees="${donnees}">`,
      retardDit ? '<p class="fraicheur-retard">' : "",
    ].join("");
    const sortie = path.join(mkdtempSync(path.join(tmpdir(), "decision-")), "sortie.txt");
    writeFileSync(sortie, "");
    const script = [
      "sleep() { :; }",
      `git() { printf '%s\\trefs/heads/donnees\\n' "$FAUX_DONNEES"; }`,
      `curl() { printf '%s' "$FAUX_PAGE"; }`,
      "gh() {",
      '  case "$*" in',
      `    *"/runs "*) printf '%s\\n' "$FAUX_ECHECS" ;;`,
      `    *"/compare/"*) [ "$FAUX_FICHIERS" != illisible ] || return 1; printf '%s' "$FAUX_FICHIERS" ;;`,
      `    *"/issues "*) printf '%s\\n' "$FAUX_ISSUE" ;;`,
      "    *) return 1 ;;",
      "  esac",
      "}",
      bloc,
    ].join("\n");
    const lu = spawnSync("bash", ["--noprofile", "--norc", "-eo", "pipefail", "-c", script], {
      encoding: "utf8",
      env: {
        PATH: process.env.PATH ?? "",
        NODE_ENV: "test",
        GITHUB_OUTPUT: sortie,
        GH_TOKEN: "x",
        DEPOT: "exemple/depot",
        ORIGINE: "https://exemple.invalid",
        TETE,
        EVENEMENT: evenement,
        RATTRAPAGE: String(rattrapage),
        DECLENCHEUR: evenement === "workflow_run" ? "Collecte" : "",
        FAUX_DONNEES: "2".repeat(40),
        FAUX_PAGE: page,
        FAUX_ECHECS: String(echecs),
        FAUX_FICHIERS: fichiers === null ? "illisible" : fichiers.map((f) => `${f}\n`).join(""),
        FAUX_ISSUE: issue ? "1" : "0",
      },
    });
    expect(lu.status, lu.stderr).toBe(0);
    const ecrit = readFileSync(sortie, "utf8");
    expect(ecrit).toContain(`revision=${"2".repeat(40)}\n`);
    return { deployer: /deployer=(\w+)/.exec(ecrit)?.[1] ?? "", dit: lu.stdout };
  };
  const essaiReel = BASH.error === undefined && BASH.status === 0 ? it : it.skip;
  const A_JOUR = "2".repeat(40);
  const JOUR = ["etat.json", "index/domaines.json"];
  // What other workflows write in « donnees » after the collection.
  const REJEU = "rejeu/historique-rejoue.json";
  const ANNUAIRE = ["territoires/annuaire/copie.json", "territoires/annuaire/guichets.jsonl"];
  const RELECTURE = "relecture/sources.json";

  essaiReel(
    "deploys the day's publication, with whatever main holds by then",
    () => {
      expect(decision({ fichiers: JOUR })).toMatchObject({ deployer: "true" });
      expect(decision({ fichiers: JOUR, servi: "0000000" })).toMatchObject({ deployer: "true" });
      // Any doubt on what changed is a publication.
      expect(decision({ fichiers: null })).toMatchObject({ deployer: "true" });
      expect(decision({ fichiers: [] })).toMatchObject({ deployer: "true" });
      expect(decision({ fichiers: ["?"] })).toMatchObject({ deployer: "true" });
      expect(decision({ fichiers: [REJEU, "etat.json"] })).toMatchObject({ deployer: "true" });
      expect(decision({ fichiers: ["territoires/annuaire.json"] })).toMatchObject({ deployer: "true" });
      expect(decision({ donnees: A_JOUR })).toMatchObject({ deployer: "false" });
    },
    60_000,
  );

  essaiReel(
    "deploys nothing for a merge, the replay, the directory's copy or the re-reading alone: they leave with the day's production",
    () => {
      for (const evenement of ["schedule", "workflow_run"] as const) {
        const fusion = decision({ evenement, donnees: A_JOUR, servi: "0000000" });
        expect(fusion.deployer).toBe("false");
        expect(fusion.dit).toContain("part avec la mise en production du jour");
        for (const fichiers of [[REJEU], ANNUAIRE, [RELECTURE], [REJEU, RELECTURE, ...ANNUAIRE]]) {
          expect(decision({ evenement, fichiers }).deployer).toBe("false");
          expect(decision({ evenement, fichiers, servi: "0000000" }).deployer).toBe("false");
        }
      }
      // The clock's start is a scheduled one: it catches up, it does not force.
      expect(
        decision({ evenement: "workflow_dispatch", rattrapage: true, donnees: A_JOUR, servi: "0000000" }).deployer,
      ).toBe("false");
    },
    60_000,
  );

  essaiReel(
    "deploys at once when started by hand (a security update, a repair), whatever the day",
    () => {
      expect(decision({ evenement: "workflow_dispatch", donnees: A_JOUR, echecs: 9 }).deployer).toBe("true");
    },
    60_000,
  );

  essaiReel(
    "tries main again after a deployment that failed, three failures a day at most",
    () => {
      const enRetard = { evenement: "schedule", donnees: A_JOUR, servi: "0000000", issue: true } as const;
      expect(decision(enRetard).deployer).toBe("true");
      expect(decision({ ...enRetard, echecs: 2 }).deployer).toBe("true");
      expect(decision({ ...enRetard, echecs: 3 }).deployer).toBe("false");
      // The production serves main already (its probe was red): nothing new to try.
      expect(decision({ ...enRetard, servi: TETE.slice(0, 7) }).deployer).toBe("false");
    },
    60_000,
  );

  essaiReel(
    "says late data once, and stays still in front of a page it cannot read",
    () => {
      const vieux = { donnees: A_JOUR, age: 37 * 3600 };
      expect(decision(vieux).deployer).toBe("true");
      expect(decision({ ...vieux, retardDit: true }).deployer).toBe("false");
      expect(decision({ ...vieux, age: 35 * 3600 }).deployer).toBe("false");
      const illisible = decision({ servi: null, fichiers: JOUR });
      expect(illisible.deployer).toBe("false");
      expect(illisible.dit).toContain("::warning::La version servie ne se lit pas");
    },
    60_000,
  );

  essaiReel(
    "behind a closed door, deploys main without waiting for a production of the day that will not come",
    () => {
      const fermee = { donnees: null, fichiers: JOUR } as const;
      expect(decision({ ...fermee, servi: "0000000" })).toMatchObject({ deployer: "true" });
      expect(decision({ ...fermee, servi: "0000000", echecs: 3 }).deployer).toBe("false");
      // New data alone show nothing behind a closed door.
      expect(decision(fermee).deployer).toBe("false");
    },
    60_000,
  );

  // The two filters that the decision gives to `gh api --jq`, run by the real jq when the machine has one.
  const JQ = spawnSync("jq", ["--version"], { encoding: "utf8" });
  (JQ.error === undefined && JQ.status === 0 ? it : it.skip)("reads GitHub's answers with filters that say so", () => {
    const decider = tache("decider");
    const filtre = (motif: RegExp) => motif.exec(decider)?.[1] ?? "";
    const passer = (programme: string, entree: unknown) =>
      spawnSync("jq", ["-r", programme], { encoding: "utf8", input: JSON.stringify(entree) }).stdout.replaceAll(
        "\r\n",
        "\n",
      );
    const fichiers = filtre(/--jq '(if \.behind_by[^']+)'/);
    const comparer = (behind_by: number, noms: string[]) =>
      passer(fichiers, { behind_by, files: noms.map((filename) => ({ filename })) });
    expect(comparer(0, [REJEU, "etat.json"])).toBe(`${REJEU}\netat.json\n`);
    expect(comparer(0, [])).toBe("");
    expect(comparer(1, [REJEU])).toBe("?\n");
    expect(
      comparer(
        0,
        Array.from({ length: 300 }, (_, i) => `rejeu/${i}`),
      ),
    ).toBe("?\n");
    const issues = filtre(/--jq '(\[\.\[\] \| select\(\.title[^']+)'/);
    expect(passer(issues, [{ title: TITRES.deploiement }, { title: "Autre" }])).toBe("1\n");
    expect(passer(issues, [{ title: `${TITRES.deploiement} depuis plus d'une semaine` }])).toBe("0\n");
  });

  it("reads what it decides from with the least rights, and puts nothing of an event in a command", () => {
    const decider = tache("decider");
    expect(decider).toMatch(
      /permissions:\n {6}actions: read[^\n]*\n {6}contents: read[^\n]*\n {6}issues: read[^\n]*\n {4}outputs:/,
    );
    // Only the files that the other workflows write, on a descendant of the served data, in less than a page of files.
    expect(decider).toContain("compare/$donnees...$revision");
    expect(decider).toContain(".behind_by == 0 and (.files | length) < 300");
    expect(decider).toContain("'^(rejeu|relecture|territoires/annuaire)/'");
    expect(readFileSync(".github/workflows/rejeu.yml", "utf8")).toContain(`git add -- ${REJEU} rejeu/base\n`);
    expect(readFileSync(".github/workflows/annuaire.yml", "utf8")).toContain("git add --all -- territoires/annuaire\n");
    expect(readFileSync(".github/workflows/relecture.yml", "utf8")).toContain(`git add -- ${RELECTURE}\n`);
    // The issue is read by the title that the deployment gives it, opened by the Actions' own account.
    expect(decider).toContain(`select(.title == "${TITRES.deploiement}")`);
    expect(decider).toContain('-f creator="github-actions[bot]"');
    expect(decider).not.toMatch(/\$\{\{ *github\.event\.(?!workflow_run\.(?:name|conclusion|event))/);
  });

  it("is checked each day with the code it was built from: main may hold a merge that waits for the day's production", () => {
    const quotidien = readFileSync(".github/workflows/controle-quotidien.yml", "utf8");
    const production = quotidien.slice(
      quotidien.indexOf("\n  production:\n"),
      quotidien.indexOf("\n  production-issue:\n"),
    );
    // Main's last commits, then the served one; its own packages after it.
    const etapes = [
      "git fetch --quiet --no-tags --depth=100 origin main || true\n",
      'git checkout --quiet --detach "$servi^{commit}"\n',
      "uses: actions/setup-node@",
      "- run: npm ci\n",
      '--commit "${SERVI:-illisible}"',
    ].map((texte) => production.indexOf(texte));
    expect(etapes.every((place) => place > 0)).toBe(true);
    expect([...etapes].sort((a, b) => a - b)).toEqual(etapes);
    expect(production).not.toMatch(/secrets\.|GH_TOKEN|github\.token|fetch-depth/);
  });

  essaiReel(
    "takes the served commit when it is one of main's, and main's own code otherwise, saying so",
    () => {
      const quotidien = readFileSync(".github/workflows/controle-quotidien.yml", "utf8");
      const bloc = (/id: version\n {8}run: \|\n((?: {10}[^\n]*\n)+)/.exec(quotidien)?.[1] ?? "").replace(
        /^ {10}/gm,
        "",
      );
      expect(bloc).toContain("git merge-base --is-ancestor");
      const dossier = mkdtempSync(path.join(tmpdir(), "version-servie-"));
      const git = (ou: string, ...args: string[]) => {
        const r = spawnSync(
          "git",
          [
            "-c",
            "user.name=essai",
            "-c",
            `user.email=${["essai", "exemple.invalid"].join("@")}`,
            "-c",
            "commit.gpgsign=false",
            ...args,
          ],
          { cwd: ou, encoding: "utf8" },
        );
        expect(r.status, r.stderr).toBe(0);
        return r.stdout.trim();
      };
      const origine = path.join(dossier, "origine");
      git(dossier, "init", "--quiet", "--initial-branch=main", origine);
      const commit = (texte: string) => {
        writeFileSync(path.join(origine, "version.txt"), texte);
        git(origine, "add", "version.txt");
        git(origine, "commit", "--quiet", "--no-verify", "-m", texte);
        return git(origine, "rev-parse", "HEAD");
      };
      const ancien = commit("servie");
      commit("fusion en attente");
      git(origine, "checkout", "--quiet", "-b", "ailleurs", ancien);
      const ailleurs = commit("jamais sur main");
      git(origine, "checkout", "--quiet", "main");
      const lire = (page: string) => {
        // As actions/checkout leaves it: main's head alone.
        const ici = mkdtempSync(path.join(dossier, "copie-"));
        git(dossier, "clone", "--quiet", "--depth=1", "--branch=main", `file://${origine.replaceAll("\\", "/")}`, ici);
        const sortie = path.join(dossier, "sortie.txt");
        writeFileSync(sortie, "");
        const r = spawnSync(
          "bash",
          ["--noprofile", "--norc", "-eo", "pipefail", "-c", `curl() { printf '%s' "$FAUX_PAGE"; }\n${bloc}`],
          {
            cwd: ici,
            encoding: "utf8",
            env: { ...process.env, ORIGINE: "https://exemple.invalid", FAUX_PAGE: page, GITHUB_OUTPUT: sortie },
          },
        );
        expect(r.status, r.stderr).toBe(0);
        return {
          code: readFileSync(path.join(ici, "version.txt"), "utf8"),
          dit: r.stdout,
          sortie: readFileSync(sortie, "utf8"),
        };
      };
      const page = (sha: string) => `<meta name="sovermap-version" content="${sha.slice(0, 7)}"/>`;
      expect(lire(page(ancien))).toEqual({ code: "servie", dit: "", sortie: `servi=${ancien.slice(0, 7)}\n` });
      for (const autre of [page(ailleurs), "", '<meta name="sovermap-version" content="--force"/>']) {
        const lu = lire(autre);
        expect(lu.code).toBe("fusion en attente");
        expect(lu.dit).toContain("::warning::La version servie (");
      }
    },
    60_000,
  );

  it("checks the production at its own domain, and every other address as a permanent redirect to it", () => {
    expect(tache("decider")).toContain("ORIGINE: https://sovermap.com\n");
    expect(tache("deployer")).toContain("NEXT_PUBLIC_SITE_URL: https://sovermap.com\n");
    const sonder = tache("sonder");
    expect(sonder).toContain("ORIGINE: https://sovermap.com\n");
    const autres = /AUTRES_ADRESSES: (.+)\n/.exec(sonder)?.[1]?.split(" ") ?? [];
    expect(autres).toEqual([
      "https://www.sovermap.com",
      "http://sovermap.com",
      "http://www.sovermap.com",
      "https://sovermap.vercel.app",
    ]);
    expect(sonder).toContain('for autre in $AUTRES_ADRESSES; do options+=(--alias "$autre"); done');
    expect(workflow).not.toMatch(/(ORIGINE|NEXT_PUBLIC_SITE_URL): https:\/\/sovermap\.vercel\.app/);
  });

  it("checks the production in a job of its own, with npm but without any secret", () => {
    const sonder = tache("sonder");
    expect(sonder).toContain("needs: [decider, deployer]");
    expect(sonder).toContain("- run: npm ci");
    expect(sonder).toContain(
      'npm run probe:prod -- --url "$ORIGINE" --commit "$GITHUB_SHA" --donnees "$REVISION" --wait 900',
    );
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

describe("the CLI of Vercel's install script", () => {
  const script = readFileSync("scripts/deploiement/cli-vercel.sh", "utf8");
  const code = script
    .split("\n")
    .filter((l) => !l.trim().startsWith("#"))
    .join("\n");

  it("takes two exact files of the npm registry, checks their pinned digests before unpacking them, runs no npm", () => {
    // Its code, line for line (the version and the digests aside): a file left unchecked, a download beside the two, an
    // unpacking before the check or a check that tolerates a malformed line would each change a line.
    // An update changes only the three values.
    const lignes = code
      .split("\n")
      .filter((l) => l.trim() !== "")
      .map((l) =>
        l
          .replace(/^VERSION=\d+\.\d+\.\d+$/, "VERSION=<version>")
          .replace(/^(EMPREINTE_(?:LANCEUR|BINAIRE))=[0-9a-f]{128}$/, "$1=<empreinte>"),
      );
    expect(lignes).toEqual([
      "set -euo pipefail",
      "VERSION=<version>",
      "EMPREINTE_LANCEUR=<empreinte>",
      "EMPREINTE_BINAIRE=<empreinte>",
      `dossier="\${1:?le dossier de la CLI est attendu}"`,
      `modules="$dossier/node_modules"`,
      `mkdir -p "$modules/vercel" "$modules/@vercel/vc-native-linux-x64"`,
      `curl -fsSL --retry 2 --max-time 600 -o "$dossier/lanceur.tgz" "https://registry.npmjs.org/vercel/-/vercel-$VERSION.tgz"`,
      `curl -fsSL --retry 2 --max-time 600 -o "$dossier/binaire.tgz" \\`,
      `  "https://registry.npmjs.org/@vercel/vc-native-linux-x64/-/vc-native-linux-x64-$VERSION.tgz"`,
      `printf '%s  %s\\n' "$EMPREINTE_LANCEUR" "$dossier/lanceur.tgz" "$EMPREINTE_BINAIRE" "$dossier/binaire.tgz" | sha512sum -c --strict --quiet`,
      `tar -xzf "$dossier/lanceur.tgz" -C "$modules/vercel" --strip-components=1`,
      `tar -xzf "$dossier/binaire.tgz" -C "$modules/@vercel/vc-native-linux-x64" --strip-components=1`,
      `rm -f "$dossier/lanceur.tgz" "$dossier/binaire.tgz"`,
      `test -x "$modules/@vercel/vc-native-linux-x64/bin/vercel"`,
      `echo "CLI de Vercel $VERSION : le lanceur et le binaire, vérifiés par leurs empreintes."`,
    ]);
  });

  it("is run by the CI as by the deployment, the launcher's download off, its cache left empty", () => {
    const ci = readFileSync(".github/workflows/ci.yml", "utf8");
    const etape = ci.slice(ci.indexOf("- name: CLI de Vercel, comme au déploiement"));
    expect(etape).toContain('__VERCEL_NATIVE_DOWNLOAD: "0"\n');
    expect(etape).toContain('bash scripts/deploiement/cli-vercel.sh "$RUNNER_TEMP/cli-vercel"\n');
    expect(etape).toContain('node "$RUNNER_TEMP/cli-vercel/node_modules/vercel/dist/vc.js" --version\n');
    expect(etape).toContain('test ! -e "${XDG_CACHE_HOME:-$HOME/.cache}/com.vercel.cli/native"\n');
  });

  it("finds no configuration that the CLI would compile and run beside the token, at the root", () => {
    // The CLI 68 runs a vercel.ts, .mts, .js, .mjs or .cjs of the project's root: only
    // vercel.json, which is read, never run.
    for (const fichier of ["vercel.ts", "vercel.mts", "vercel.cts", "vercel.js", "vercel.mjs", "vercel.cjs"]) {
      expect(existsSync(fichier), fichier).toBe(false);
    }
  });
});
