// The production's workflow, read as text so that a later edit cannot drop a guard silently:
// the CLI of Vercel never speaks in the public log, the token meets no package but the CLI's two checked files, and
// the daily run deploys only when the production serves another commit than main's.
import { existsSync, readdirSync, readFileSync } from "node:fs";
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
    expect(workflow).toMatch(/^on:\n {2}push:\n {4}branches: \[main\]\n(?: {4}[^\n]*\n| {6}[^\n]*\n)* {2}schedule:\n/m);
    expect(workflow).toContain("  workflow_dispatch:\n");
    expect(workflow).toMatch(/^permissions: \{\}$/m);
    expect(workflow).toMatch(/concurrency:\n {2}group: deploiement-production\n {2}cancel-in-progress: false\n/);
    // A run waits its turn, never replaced by a later one (the fresh review of PR 118).
    expect(workflow).toMatch(/\n {2}queue: max\n/);
  });

  it("reads the served version through the redirects, without any right (a redirect read as « no version » would deploy every day)", () => {
    const decider = tache("decider");
    // Only the right to read the runs, to count the day's failures (the cap below); no secret.
    expect(decider).toMatch(/permissions:\n {6}actions: read(?: #[^\n]*)?\n/);
    expect(decider).toContain('curl -fsSL --max-redirs 3 --max-time 30 "$ORIGINE/"');
    expect(decider).not.toMatch(/secrets\./);
    // An unread version (Vercel's Checkpoint) never deploys blindly each day (the fresh review of PR 5).
    expect(decider).toMatch(
      /if \[ -z "\$servi" \]; then\n(?:\s+#.*\n)*\s+echo "::warning::[^\n]*\n\s+echo "deployer=false"/,
    );
  });

  it("tries again by itself, three failed runs a day at most, but never caps a push or a start by hand", () => {
    const decider = tache("decider");
    expect(decider).toContain("GH_TOKEN: ${{ github.token }}");
    expect(decider).toContain('-f status=failure -f created=">=$jour"');
    expect(decider).toContain('[ "$echecs" -ge 3 ]');
    // After the push and the start by hand (never capped), before the read of the served page.
    const cap = decider.indexOf('[ "$echecs" -ge 3 ]');
    expect(decider.indexOf('[ "$EVENEMENT" = "push" ]')).toBeGreaterThan(-1);
    expect(decider.indexOf('[ "$EVENEMENT" = "push" ]')).toBeLessThan(cap);
    expect(cap).toBeLessThan(decider.indexOf("page=$(curl -fsSL"));
    // A count that cannot be read caps nothing, and a capped day says so.
    expect(decider).toContain("|| echecs=0");
    expect(decider.slice(cap)).toMatch(/deployer=false" >> "\$GITHUB_OUTPUT"\n\s+exit 0/);
  });

  it("writes no e-mail: the issue of a failed deployment is the alert", () => {
    expect(workflow).not.toContain("alerte.yml");
    expect(tache("signaler")).not.toMatch(/outputs:/);
  });

  // Chantier 7, B.1: most pages are prepared at build from the day's publication.
  it("follows each publication, builds from that very commit of « donnees », and checks that the pages come from it", () => {
    expect(workflow).toMatch(
      /workflow_run:[^\n]*\n {4}workflows: \[Collecte, Rejeu, Fraîcheur\]\n {4}types: \[completed\]\n {4}branches: \[main\]/,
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
      ["rejeu.yml", "Rejeu"],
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

  it("keeps the CLI of Vercel out of the public log, and its token away from every other package's code (G.9)", () => {
    const deployer = tache("deployer");
    expect(deployer).toContain("environment: production");
    expect(deployer).toContain('VERCEL_TELEMETRY_DISABLED: "1"');
    // The job that holds the token runs no npm and no package launcher, and builds nothing: the CLI is two exact files
    // checked by their digests, in a step that holds no secret (the reviews of PR 8). Read without its comments, so that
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
    expect(liberer).toContain("run: node scripts/deploiement/nettoyer.mjs --avant");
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
    expect(nettoyer).toContain("needs: deployer");
    expect(nettoyer).toContain("if: needs.deployer.result == 'success'");
    expect(nettoyer).toContain("environment: production");
    expect(nettoyer).toMatch(/permissions:\n {6}contents: read\n/);
    expect(nettoyer).toContain("run: node scripts/deploiement/nettoyer.mjs");
    // Never a reason to turn the run red: the cap of automatic tries counts the failed runs.
    expect(nettoyer).toContain("continue-on-error: true");
    // No npm, no package launcher: the token meets the project's own two scripts, which import nothing from npm.
    const code = nettoyer
      .split("\n")
      .filter((l) => !l.trim().startsWith("#"))
      .join("\n");
    expect(code).not.toMatch(/\bnpx\b|\bnpm\b|\b(?:pnpm|yarn|bunx|bun|deno)\b|cache: npm/);
    for (const fichier of ["scripts/deploiement/nettoyer.mjs", "scripts/lib/vercel-cli.mjs"]) {
      const importes = [...readFileSync(fichier, "utf8").matchAll(/^import [^"]*from "([^"]+)"/gm)].map(
        (m) => m[1] ?? "",
      );
      for (const source of importes) expect(source, fichier).toMatch(/^(node:|\.\.?\/)/);
    }
    // The secrets are named in this one step only, never printed.
    expect(code.match(/secrets\./g)).toHaveLength(3);
    // A failure of the cleaning is not a failure of the deployment: the alert reads the deployer and the probe only.
    expect(tache("signaler")).not.toContain("nettoyer");
  });

  it("deploys nothing for a replay of the history that changes nothing a visitor reads, and deploys at any doubt", () => {
    const decider = tache("decider");
    // The one script it runs comes from a sparse checkout of the folder of the deployment tools, without credentials.
    expect(decider).toMatch(
      /uses: actions\/checkout@[0-9a-f]{40} # v[\d.]+\n\s+with:\n\s+persist-credentials: false\n\s+sparse-checkout: scripts\/deploiement\n/,
    );
    expect(decider).toMatch(/permissions:\n {6}actions: read[^\n]*\n {6}contents: read[^\n]*\n/);
    expect(decider).toContain("compare/$donnees...$revision");
    // Only when that file alone changed, on a descendant of the served data, in less than a page of files.
    expect(decider).toContain(".behind_by == 0 and (.files | length) < 300");
    expect(decider).toContain('[ "$fichiers" = "rejeu/historique-rejoue.json" ]');
    // The day of the collection the pages serve goes with the two files: its replay is not read (a measured day wins).
    expect(decider).toContain(
      'node scripts/deploiement/rejeu-visible.mjs "$RUNNER_TEMP/rejeu-$donnees.json" "$RUNNER_TEMP/rejeu-$revision.json" "${collecte:0:10}"',
    );
    // The new data are skipped for that reason alone: the version of main and the late data still deploy.
    expect(decider).toMatch(/elif \[ "\$rejeu_seul" != "true" \] && \[ -n "\$collecte" \]/);
    expect(decider.indexOf('if [ "$servi" != "${TETE:0:7}" ]; then')).toBeLessThan(
      decider.indexOf('"$rejeu_seul" != "true"'),
    );
    expect(decider).toContain("Données en retard, et les pages ne le disent pas encore : déploiement.");
    // Nothing of the replay's fields reaches a command line as text: the files are read from the API into the runner's folder.
    expect(decider).not.toMatch(/\$\{\{ *github\.event\.(?!workflow_run\.(?:name|conclusion|event))/);
  });

  it("checks the production at its own domain, and every other address as a permanent redirect to it (C.2, C.6)", () => {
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

describe("the CLI of Vercel's install script (the two reviews of PR 8)", () => {
  const script = readFileSync("scripts/deploiement/cli-vercel.sh", "utf8");
  const code = script
    .split("\n")
    .filter((l) => !l.trim().startsWith("#"))
    .join("\n");

  it("takes two exact files of the npm registry, checks their pinned digests before unpacking them, runs no npm", () => {
    // Its code, line for line (the version and the digests aside): a file left unchecked, a download beside the two, an
    // unpacking before the check or a check that tolerates a malformed line would each change a line (the third review
    // of PR 8). An update changes only the three values.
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
    // The CLI 68 runs a vercel.ts, .mts, .js, .mjs or .cjs of the project's root (the third review of PR 8): only
    // vercel.json, which is read, never run.
    for (const fichier of ["vercel.ts", "vercel.mts", "vercel.cts", "vercel.js", "vercel.mjs", "vercel.cjs"]) {
      expect(existsSync(fichier), fichier).toBe(false);
    }
  });

  // GitHub reads the patterns of a push filter in order: a plain pattern puts a file in, a later « ! » takes it out, a later
  // plain one puts it back. This is the same reading, so that the list is tested as GitHub applies it.
  const motif = (modele: string) => {
    const source = modele
      .replace(/[.+^${}()|[\]\\]/g, "\\$&")
      .replace(/\*\*\//g, "\u0000")
      .replace(/\*\*/g, "\u0001")
      .replace(/\*/g, "[^/]*")
      .replace(/\u0000/g, "(?:.*/)?")
      .replace(/\u0001/g, ".*");
    return new RegExp(`^${source}$`);
  };
  const declenche = (modeles: string[], chemin: string) => {
    let dedans = false;
    for (const modele of modeles) {
      const exclusion = modele.startsWith("!");
      if (motif(exclusion ? modele.slice(1) : modele).test(chemin)) dedans = !exclusion;
    }
    return dedans;
  };
  const filtre = () => {
    const bloc = /\n {4}paths:\n((?: {6}- [^\n]+\n)+)/.exec(workflow);
    expect(bloc).not.toBeNull();
    return [...(bloc?.[1] ?? "").matchAll(/- "([^"\n]+)"/g)].map((m) => m[1] ?? "");
  };

  it("deploys at a merge for everything the build, the site or this workflow's own steps read, and for nothing else", () => {
    const modeles = filtre();
    expect(modeles[0]).toBe("**");
    // Read by the build, the running site, or a step of this workflow: they deploy.
    for (const chemin of [
      "app/page.tsx",
      "app/(fr)/regions/[cle]/page.tsx",
      "components/pages/Accueil.tsx",
      "lib/porte.ts",
      "public/logo.svg",
      "referentiels/societes.json",
      "pipeline/cli/collecter.ts",
      "scripts/lib/pilote-ecs.ts",
      "scripts/design/partage.ts",
      "scripts/vercel-ignore.ts",
      "scripts/controle/controle.mjs",
      "scripts/controle/regles.mjs",
      "scripts/deploiement/cli-vercel.sh",
      ".github/workflows/deploiement.yml",
      "next.config.ts",
      "vercel.json",
      "package.json",
      "package-lock.json",
      "tsconfig.json",
      "app/globals.css",
      "app/llms.txt/README.md",
      "horloge/horaires.mjs",
      "horloge/worker.mjs",
    ]) {
      expect(declenche(modeles, chemin), chemin).toBe(true);
    }
    // Read by nothing the site is made of: they wait for the next freshness check.
    for (const chemin of [
      ".github/workflows/alerte.yml",
      ".github/workflows/rotation.yml",
      ".github/workflows/collecte.yml",
      ".github/dependabot.yml",
      ".claude/rules/securite.md",
      "docs/robot.md",
      "specs/001-sovermap/plan.md",
      "tests/horloge.test.ts",
      "e2e/porte.spec.ts",
      "e2e-site/globe-lire.spec.ts",
      "scripts/entretien/rotation-ci.mjs",
      "scripts/fusion/regles.mjs",
      "scripts/fusion/tour.mjs",
      ".github/workflows/fusion-planifiee.yml",
      "README.md",
      "SECURITY.md",
    ]) {
      expect(declenche(modeles, chemin), chemin).toBe(false);
    }
  });

  it("takes out only whole folders and named files, never a wildcard on a kind of file, and imports nothing of them", () => {
    const modeles = filtre();
    const exclus = modeles.filter((m) => m.startsWith("!")).map((m) => m.slice(1));
    // Only « folder/** » or the root's « *.md » may be taken out: never « ** », « lib/*.ts », « **/*.json ».
    for (const exclu of exclus)
      expect(exclu, exclu).toMatch(/^(?:[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*\/\*\*|\*\.md)$/);
    // The only plain pattern after the first is this very workflow file: it calls no other workflow.
    expect(modeles.slice(1).filter((m) => !m.startsWith("!"))).toEqual([".github/workflows/deploiement.yml"]);
    // What the build reads is never taken out.
    const lus = [
      "app",
      "components",
      "lib",
      "public",
      "referentiels",
      "pipeline",
      "scripts/lib",
      "scripts/design",
      "scripts/controle",
      "scripts/deploiement",
    ];
    for (const lu of lus) {
      for (const exclu of exclus.filter((e) => e.endsWith("/**"))) {
        const dossier = exclu.slice(0, -3);
        expect(lu === dossier || lu.startsWith(`${dossier}/`), `${lu} est écarté par ${exclu}`).toBe(false);
      }
    }
    // And nothing the site is made of imports from a folder taken out.
    const dossiers = exclus.filter((e) => e.endsWith("/**")).map((e) => e.slice(0, -3));
    const fichiers: string[] = ["next.config.ts"];
    const parcourir = (dossier: string) => {
      for (const entree of readdirSync(dossier, { withFileTypes: true })) {
        const chemin = `${dossier}/${entree.name}`;
        if (entree.isDirectory()) parcourir(chemin);
        else if (/\.(?:ts|tsx|mts|mjs|js)$/.test(entree.name)) fichiers.push(chemin);
      }
    };
    for (const d of ["app", "components", "lib", "pipeline", "scripts/lib", "scripts/design", "scripts/controle"])
      parcourir(d);
    for (const fichier of fichiers) {
      const texte = readFileSync(fichier, "utf8");
      for (const d of dossiers) {
        const echappe = d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const modeleImport = new RegExp(`(?:from|import|require)\\s*\\(?\\s*["'](?:@/|(?:\\.\\./)+|\\./)?${echappe}/`);
        expect(modeleImport.test(texte), `${fichier} importe de ${d}`).toBe(false);
      }
    }
  });
});
