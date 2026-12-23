// The daily collection's workflow guards (the code review of PR 6, findings 2, 3, 4 and 5): read as text, so that a
// later edit cannot drop one silently.
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(".github/workflows/collecte.yml", "utf8");
/** The text of one job, from its name to the next job's. */
const tache = (nom: string) => {
  const debut = workflow.indexOf(`\n  ${nom}:\n`);
  if (debut === -1) throw new Error(`tâche ${nom} absente`);
  const suite = workflow.slice(debut + 1).search(/\n {2}[a-z0-9-]+:\n/);
  return suite === -1 ? workflow.slice(debut) : workflow.slice(debut, debut + 1 + suite);
};
/** The three jobs that measure and build the day. */
const MESURE = ["mesurer-1", "mesurer-2", "assembler"] as const;

describe("the collection's workflow", () => {
  it("enables the scheduled workflows again from each run, with the least rights, never on a pull request", () => {
    // One shared script (scripts/controle/controle.mjs, its rule decisionEntretien: tests/controle.test.ts), from the
    // collection, the freshness check every 6 hours, and the daily and monthly checks; plain Node.js,
    // without npm ci, so the token never meets a package. The robot enables the workflows again itself: no e-mail.
    const verifier = (texte: string, tacheEntretien: string, avecAlerte = true) => {
      expect(tacheEntretien).toContain("run: node scripts/controle/controle.mjs entretien");
      expect(tacheEntretien).toMatch(
        /permissions:\n {6}actions: write(?: #[^\n]*)?\n {6}contents: read\n {6}issues: write(?: #[^\n]*)?\n/,
      );
      expect(tacheEntretien).not.toMatch(/run: npm ci/);
      if (avecAlerte) {
        expect(texte).toMatch(/needs: entretien\n {4}if: always\(\) && needs\.entretien\.outputs\.alerte == 'true'/);
      } else expect(texte).not.toContain("alerte.yml");
    };
    const entretien = tache("entretien");
    expect(entretien).toContain("if: github.event_name != 'pull_request'");
    // This job never turns the collection red.
    expect(entretien).toContain("continue-on-error: true");
    verifier(workflow, entretien);
    const fraicheur = readFileSync(".github/workflows/fraicheur.yml", "utf8");
    const debut = fraicheur.indexOf("\n  entretien:\n");
    expect(debut).toBeGreaterThan(0);
    // (the freshness check writes no e-mail any more: its job is the last of the file)
    verifier(fraicheur, fraicheur.slice(debut), false);
    for (const controle of ["controle-quotidien.yml", "controle-mensuel.yml"]) {
      expect(readFileSync(`.github/workflows/${controle}`, "utf8")).toMatch(
        /run: node scripts\/controle\/controle\.mjs (quotidien|mensuel)/,
      );
    }
    // A third chance for the day's collection, which does nothing once the day has started.
    expect(workflow).toContain('- cron: "17 15 * * *"');
  });

  it("ends a trial's first pass at its deadline, so that a degraded trial's three jobs still end in 100 minutes", () => {
    // Trap 67 (23/11/2026, 07:07): two emergency pauses at one domain a second took a trial past its job's limit; the
    // domains already open at the deadline may still take up to 20 minutes on a harder day (the third review of PR 25,
    // the reviews of B.8). A day's half counts its limits from its job's start, and its job keeps 30 minutes past them;
    // a trial's half counts them from the start of its measurement (the first half's downloads never eat its first
    // pass), and its job keeps room for the downloads; a trial's jobs add up to 100 minutes (pipeline/creneau.ts).
    expect(tache("mesurer-1")).toContain("timeout-minutes: ${{ github.event_name == 'pull_request' && 45 || 180 }}");
    expect(tache("mesurer-2")).toContain("timeout-minutes: ${{ github.event_name == 'pull_request' && 45 || 180 }}");
    expect(tache("assembler")).toContain("timeout-minutes: ${{ github.event_name == 'pull_request' && 10 || 30 }}");
    for (const nom of ["mesurer-1", "mesurer-2"]) {
      const texte = tache(nom);
      expect(texte).toContain('--essai --limite "$LIMITE_ESSAI" --delai-reprise-minutes 1 --echeance-minutes 10');
      expect(texte).toContain("--fin-controles-minutes 20)");
      expect(texte).toContain("--fin-controles-minutes 150)");
      // The job's start, noted at its first step: a day's limits count from there, the wait and the preparation included.
      expect(texte.indexOf('echo "DEBUT_TACHE=')).toBeGreaterThan(-1);
      expect(texte.indexOf('echo "DEBUT_TACHE=')).toBeLessThan(texte.indexOf("actions/checkout"));
      expect(texte).toContain('--debut-tache "$DEBUT_TACHE"');
    }
    const collecter = readFileSync("pipeline/cli/collecter.ts", "utf8");
    expect(collecter).toContain("...(o.essai ? { finPremierePasse: minutesDe(echeanceMinutes) } : {}),");
    expect(collecter).toContain('const debutJob = debutDeLaTache(o["debut-tache"], new Date());');
    expect(collecter).toContain("const origine = o.essai ? Date.now() : debutJob.getTime();");
  });

  it("measures the list in two halves, one job after the other, then builds the day from both", () => {
    const [premiere, seconde, assemblage] = MESURE.map(tache);
    expect(premiere).toContain("args=(--tranche 1 ");
    expect(seconde).toContain("args=(--tranche 2 ");
    expect(assemblage).toContain("args=(--assembler ");
    // Never two measurements at once: the second half after the first, never after an emergency stop.
    expect(seconde).toContain("needs: [jour, mesurer-1]");
    // After a first half that ended well (always() lets it run after a first half skipped for a kept one: below).
    expect(seconde).toContain("needs.mesurer-1.outputs.arret == 'false'");
    expect(assemblage).toContain("needs: [jour, mesurer-1, mesurer-2]");
    expect(assemblage).toContain("needs.mesurer-1.outputs.arret == 'true'");
    // What a half hands on (the sources, downloaded once a day; the day's context; its measurement) goes through the
    // Actions cache under the run's own key, read back after saving, never through an artifact, which any GitHub
    // account may download (the reviews of B.8: RIS's dumps, the RIPE's files, the DILA's zip, the CDNs' lists are
    // never republished; a half's file names the busiest servers by their address, and third parties' zones).
    for (const texte of [premiere, seconde]) expect(texte).not.toContain("actions/upload-artifact@");
    expect(assemblage).not.toContain("name: tranche-");
    const premiereCle = "key: collecte-tranche-1-${{ needs.jour.outputs.date }}-${{ github.run_id }}";
    // The second half and the assembly read the first half under this run's key, or under the key of an earlier start
    // of the day whose first half was kept (`reprise1`): the first half is never measured twice.
    const premiereCleReprise =
      "key: collecte-tranche-1-${{ needs.jour.outputs.date }}-${{ needs.jour.outputs.reprise1 != '' && needs.jour.outputs.reprise1 || github.run_id }}";
    const secondeCle = "key: collecte-tranche-2-${{ needs.jour.outputs.date }}-${{ github.run_id }}";
    const relecture = "--key \"$CLE\" --json key --jq 'map(select(.key == env.CLE)) | length'";
    expect(premiere).toContain(premiereCle);
    expect(premiere).toContain(relecture);
    expect(seconde).toContain(premiereCleReprise);
    expect(seconde).toContain(secondeCle);
    expect(seconde).toContain(relecture);
    expect(assemblage).toContain(premiereCleReprise);
    expect(assemblage).toContain(secondeCle);
    for (const texte of [seconde, assemblage]) expect(texte).toContain("fail-on-cache-miss: true");
    expect(seconde).not.toContain("--veille");
    expect(seconde).not.toContain("--iptoasn");
    expect(assemblage).not.toContain("--conteneur");
    expect(assemblage).not.toContain("docker run");
    // The witnesses are asked in each half (each half's resolver is checked on its own; the second review of B.8), and
    // a re-run of the assembly never compares the day with itself.
    const collecter = readFileSync("pipeline/cli/collecter.ts", "utf8");
    expect(collecter).toContain("const nomsTemoins = ref.temoins.temoins.map((t) => t.nom);");
    expect(collecter).toContain("const verdictsParTranche = tranchesDuJour.map((t) => {");
    expect(collecter).toContain("if (veilleObs !== null && !(veilleObs.date < date)) {");
    // Yesterday is read with today's rules: IPtoASN, the table of the networks, the lists that the relays publish.
    expect(collecter).toContain("contexteDe(o.veille, ref, true, copieIptoasn, tableAsDuJour, contexteBrut.plages),");
    // The publication and the alarm follow the assembly.
    expect(tache("publier")).toContain("needs: [jour, assembler]");
    expect(tache("publier")).toContain("needs.assembler.outputs.publiable == 'true'");
    expect(tache("alerter")).toContain("needs: [jour, mesurer-1, mesurer-2, relancer, assembler, publier]");
    for (const nom of MESURE) expect(tache("alerter")).toContain(`needs.${nom}.result == 'failure'`);
    expect(workflow).not.toContain("needs.mesurer.");
  });

  it("publishes a day whose first half was kept: a skip upstream reaches every job after it, unless a status function says otherwise", () => {
    // With the first half kept (the resumption), « mesurer-1 » is skipped. The assembly runs anyway (always()), but a job
    // after it, with a plain condition, is skipped with the chain: the day, all guards green, was never published
    // (22/12/2026). Each job of the chain after the assembly names a status function and the exact results it needs.
    const publier = tache("publier");
    expect(publier).toContain("if: \"!cancelled() && needs.jour.result == 'success'");
    expect(publier).toContain("needs.assembler.result == 'success' && needs.assembler.outputs.publiable == 'true'");
    expect(tache("debloquer")).toContain("if: \"!cancelled() && needs.publier.result == 'success'\"");
    expect(tache("attester")).toContain("if: \"!cancelled() && needs.publier.result == 'success' && (");
    // No job after the measurement keeps a plain « if » (without always() or !cancelled()) while an ancestor of it can be
    // skipped: the ones that start from the assembly or from the publication.
    const apres = ["publier", "attester", "debloquer", "second-avis", "alerter"];
    for (const nom of apres) {
      const texte = tache(nom);
      const condition = /\n {4}if: (?:>-\n(?: {6}[^\n]*\n?)+|[^\n]*)/.exec(texte)?.[0] ?? "";
      expect(condition, nom).toMatch(/always\(\)|!cancelled\(\)/);
    }
  });

  it("publishes again the day another run assembled, after checking that run and its report, and never attests it", () => {
    // The input « republier »: a day whose guards were all green but whose publication was skipped (22/12/2026) is
    // published from the artifact of the run that assembled it, without measuring anything.
    const texte = workflow;
    expect(texte).toMatch(/\n {6}republier:\n {8}description: [^\n]+\n {8}type: string\n {8}default: ""\n/);
    // It never reaches a script as text: a number in the environment, checked to be digits, then read through GitHub's API.
    for (const bloc of texte.split("\n      - ")) {
      if (bloc.includes("run: |")) expect(bloc.slice(bloc.indexOf("run: |"))).not.toContain("${{ inputs.republier }}");
    }
    // The day is « done » (nothing is measured), and the publication takes it.
    const jour = tache("jour");
    expect(jour).toContain("REPUBLIER: ${{ github.event_name == 'workflow_dispatch' && inputs.republier || '' }}");
    expect(jour).toContain('|| [ -n "$REPUBLIER" ]; }; then echo "faite=true"');
    const publier = tache("publier");
    expect(publier).toContain("(github.event_name == 'workflow_dispatch' && inputs.republier != '')");
    expect(publier).toContain("actions: read");
    expect(publier).toContain("NUMERO: ${{ inputs.republier }}");
    expect(publier).toContain("case \"$NUMERO\" in '' | *[!0-9]*)");
    // The path of a run may carry the ref it ran on (« path@ref »): only the path is compared.
    expect(publier).toContain('(.path | split("@")[0])');
    expect(publier).toContain('".github/workflows/collecte.yml main schedule completed success"');
    expect(publier).toContain('".github/workflows/collecte.yml main workflow_dispatch completed success"');
    expect(publier).toContain("run-id: ${{ inputs.republier }}");
    expect(publier).toContain("github-token: ${{ github.token }}");
    // The other run's report is read again: publishable, and of the same day as the state.
    expect(publier).toContain("jq -r '.publiable' collecte/rapport.json");
    expect(publier).toContain("jq -r '.date' collecte/sortie/etat.json");
    // The message of the commit names the day of the state, not the day of the run.
    expect(publier).toContain('git commit -q -m "donnees : collecte du $du_jour"');
    expect(publier).not.toContain("DATE:");
    // A republication has a group of its own: it never replaces the day's next start waiting in « quotidienne » (it
    // writes « donnees » one at a time anyway: the group of the publication).
    expect(texte).toContain(
      "(github.event_name == 'workflow_dispatch' && inputs.republier != '' && 'republication' || 'quotidienne')",
    );
    // A day built by another run is never attested as built by this one.
    expect(tache("attester")).toContain("(github.event_name != 'workflow_dispatch' || inputs.republier == '')");
    // Only the republication reads another run: the ordinary download has no run number.
    expect(publier.match(/run-id:/g)).toHaveLength(1);
    expect(texte.match(/inputs\.republier/g)?.length).toBeGreaterThan(5);
  });

  it("never reads an error of GitHub's API as « today is not done » (the day would be measured twice)", () => {
    const jour = tache("jour");
    expect(jour).toContain('grep -q "HTTP 404"');
    expect(jour).not.toMatch(/\|\| true\)/);
    expect(jour).not.toMatch(/\|\| echo 0/);
    // A failed check of the day opens the issue too.
    expect(tache("alerter")).toContain("needs.jour.result == 'failure'");
  });

  it("keeps the failures' diagnosis in the run's artifact only: never in « donnees » nor in the release", () => {
    // The artifact takes it beside « sortie » (pipeline/diagnostic.ts writes it in the work folder).
    expect(tache("assembler")).toContain("travail/diagnostic.json");
    // The publication copies « sortie » only, and the release archives what was copied.
    const publier = tache("publier");
    expect(publier).toContain("cp -a ../collecte/sortie/. ./");
    // No .git folder of the artifact reaches the checkout that writes the data branch.
    expect(publier.indexOf("find ../collecte/sortie -name .git -prune -exec rm -rf {} +")).toBeGreaterThan(-1);
    expect(publier.indexOf("find ../collecte/sortie -name .git -prune -exec rm -rf {} +")).toBeLessThan(
      publier.indexOf("cp -a ../collecte/sortie/. ./"),
    );
    expect(publier).not.toContain("diagnostic");
  });

  it("gives the day's Release the words of the state it carries, never a red publication (I.3, the reviews of the opening)", () => {
    const publier = tache("publier");
    // The status comes from the published etat.json, never from PORTE at the time of the Release.
    expect(publier).toContain(`statut="$(jq -r '.statut // empty' etat.json)"`);
    expect(publier).not.toMatch(/\$PORTE/);
    // Each edit of the Release only warns when it fails: the day is published already.
    const edits = publier.match(/gh release edit donnees-courant[^\n]*\n[^\n]*/g) ?? [];
    expect(edits).toHaveLength(2);
    for (const e of edits) expect(e).toMatch(/\|\|\n\s+echo "::warning::/);
    // The workflow reads PORTE as an environment variable only, for the data's state and the downloads' agent.
    expect(workflow).toContain("  PORTE: ${{ vars.PORTE }}");
    expect(workflow.match(/\$\{\{ vars\.PORTE \}\}/g)).toHaveLength(1);
  });

  it("measures the day the check named, never the clock's", () => {
    for (const nom of MESURE) {
      expect(tache(nom)).toContain("DATE: ${{ needs.jour.outputs.date }}");
      expect(tache(nom)).toContain('--date "$DATE"');
    }
  });

  it("never publishes an older day, nor another content for the published day", () => {
    const publier = tache("publier");
    const controle = publier.indexOf('[[ "$du_jour" < "$publie" ]]');
    expect(controle).toBeGreaterThan(-1);
    expect(controle).toBeLessThan(publier.indexOf("cp -a ../collecte/sortie/. ./"));
    // The same day: only an identical content passes (a re-run), after the comparison of the files.
    const memeJour = publier.indexOf('[ "$du_jour" = "$publie" ]');
    expect(memeJour).toBeGreaterThan(publier.indexOf("if git diff --cached --quiet; then"));
    expect(memeJour).toBeLessThan(publier.indexOf("git commit -q"));
  });

  it("reads « no data branch yet » from exit code 2 only, in the jobs that read the published state", () => {
    for (const nom of ["mesurer-1", "assembler", "publier"]) {
      const texte = tache(nom);
      expect(texte).toContain("git ls-remote --exit-code --heads origin donnees");
      expect(texte).toMatch(/2\)|-eq 2/);
      expect(texte).toContain("exit 1");
    }
  });

  it("asks no server anything for a pull request that changes no package the collection runs on", () => {
    const jour = tache("jour");
    // Read from the merge of the pull request alone (two commits), before the decision, without installing anything.
    const lecture = jour.indexOf('run: node scripts/fusion/essai-utile.mjs >> "$GITHUB_OUTPUT"');
    expect(lecture).toBeGreaterThan(jour.indexOf("fetch-depth: 2"));
    expect(jour.indexOf("fetch-depth: 2")).toBeGreaterThan(jour.indexOf("persist-credentials: false"));
    expect(lecture).toBeLessThan(jour.indexOf("- id: publie"));
    expect(jour).toContain("ESSAI_UTILE: ${{ steps.utile.outputs.utile }}");
    expect(jour).not.toContain("npm ci");
    expect(jour.match(/if: github\.event_name == 'pull_request'\n/g)).toHaveLength(2);
    // Every job of a trial that asks a server reads this answer, the one of the second opinion included.
    for (const nom of ["mesurer-1", "mesurer-2", "second-avis-essai"])
      expect(/^ {4}if: .+$/m.exec(tache(nom))?.[0], nom).toContain("needs.jour.outputs.faite != 'true'");
  });

  it("never lets a trial take the place of a day's measurement, nor measure during or around one", () => {
    // Both halves wait in the same queue, and both check the slot: a trial's second half may have waited in it (the
    // review of B.8: another trial's first half measured meanwhile).
    for (const nom of ["mesurer-1", "mesurer-2"]) {
      const mesurer = tache(nom);
      // The jobs that wait keep their turn: by default GitHub keeps one and cancels the others.
      expect(mesurer).toContain(
        "group: collecte-mesure-${{ github.event_name == 'pull_request' && 'essai' || 'jour' }}\n      cancel-in-progress: false\n      queue: max\n",
      );
      const creneau = mesurer.indexOf("npx tsx pipeline/cli/creneau-essai.ts");
      expect(creneau).toBeGreaterThan(-1);
      expect(creneau).toBeLessThan(mesurer.indexOf("docker run -d --name knot"));
      expect(mesurer.slice(mesurer.lastIndexOf("- if:", creneau), creneau)).toContain(
        "github.event_name == 'pull_request'",
      );
      // A trial is capped.
      expect(mesurer).toContain("timeout-minutes: ${{ github.event_name == 'pull_request' && 45 || 180 }}");
    }
    // The day's collection waits for a trial that measures.
    const mesurer = tache("mesurer-1");
    const attente = mesurer.indexOf("--event pull_request");
    expect(attente).toBeGreaterThan(-1);
    expect(attente).toBeLessThan(mesurer.indexOf("docker run -d --name knot"));
    // A day's second half is never re-run after midnight: two days would mix (the review of B.8).
    const seconde = tache("mesurer-2");
    const horloge = seconde.indexOf('if [ "$(date -u +%F)" != "$DATE" ]; then');
    expect(horloge).toBeGreaterThan(-1);
    expect(horloge).toBeLessThan(seconde.indexOf("docker run -d --name knot"));
  });

  it("unlocks one of our locked issues for each word, then locks it again and checks the lock (G.9)", () => {
    let mots = 0;
    for (const fichier of readdirSync(".github/workflows").filter((f) => f.endsWith(".yml"))) {
      const texte = readFileSync(`.github/workflows/${fichier}`, "utf8");
      const lignes = texte
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l !== "" && !l.startsWith("#"));
      lignes.forEach((l, i) => {
        if (!/^gh issue (comment|close) "\$n"/.test(l)) return;
        mots += 1;
        expect(lignes[i - 1], `${fichier} : ${l}`).toMatch(
          /^gh issue unlock "\$n" --repo "\$REPO" > \/dev\/null 2>&1 \|\| true$/,
        );
        // Locked again before the step ends, by the function that checks the lock.
        const suite = lignes.slice(i + 1);
        const fin = suite.findIndex((x) => x.startsWith("- "));
        const etape = fin === -1 ? suite : suite.slice(0, fin);
        expect(
          etape.some((x) => /^verrouiller "\$n"(?: \|\| true)?$/.test(x)),
          `${fichier} : ${l}`,
        ).toBe(true);
      });
      // Every lock goes through « verrouiller », which reads the issue back: a lock that fails twice is said, in red.
      expect(
        lignes.filter((l) => l.startsWith("gh issue lock ") && !l.startsWith('gh issue lock "$1"')),
        fichier,
      ).toEqual([]);
      if (texte.includes("gh issue lock")) {
        expect(texte, fichier).toContain(
          'if [ "$(gh api "repos/$REPO/issues/$1" --jq .locked 2> /dev/null)" = true ]; then return 0; fi',
        );
      }
      // A new issue is locked as soon as it is opened: « verrouiller » of its number within the lines that follow its
      // creation (a count of every lock of the file stayed green without it: the fresh review of PR 5).
      lignes.forEach((l, i) => {
        if (!l.startsWith("adresse=$(gh issue create")) return;
        const ensuite = lignes.slice(i + 1, i + 6);
        expect(
          ensuite.some((s) => /^verrouiller "\$n"(?: \|\| true)?$/.test(s)),
          `${fichier} : ${l}`,
        ).toBe(true);
      });
    }
    expect(mots).toBe(8); // the freshness check: two more since the day's-delay job; the rotation's failure job: one
  });

  it("has shell blocks that bash can read (a stray quote would fail a day's run)", () => {
    const bash = spawnSync("bash", ["--version"], { encoding: "utf8" });
    if (bash.error !== undefined || bash.status !== 0) return; // no bash here: the CI's runner has one
    for (const fichier of readdirSync(".github/workflows").filter((f) => f.endsWith(".yml"))) {
      const lignes = readFileSync(`.github/workflows/${fichier}`, "utf8").split("\n");
      for (let i = 0; i < lignes.length; i += 1) {
        const ouverture = /^(\s*)(?:- )?run: \|\s*$/.exec(lignes[i] ?? "");
        if (ouverture === null) continue;
        const retrait = (ouverture[1] ?? "").length;
        const bloc: string[] = [];
        for (let j = i + 1; j < lignes.length; j += 1) {
          const ligne = lignes[j] ?? "";
          if (ligne.trim() !== "" && ligne.search(/\S/) <= retrait) break;
          bloc.push(ligne);
        }
        const verdict = spawnSync("bash", ["-n"], { input: bloc.join("\n"), encoding: "utf8" });
        expect(verdict.status, `${fichier}, ligne ${i + 1} : ${verdict.stderr}`).toBe(0);
      }
    }
    // One bash per block: slow to start on Windows, beyond the default 5 s when the whole suite runs at once.
  }, 30_000);

  it("gives the resolver views Knot Resolver 6.5.1 accepts, over the collection's own address (the review of 96f0218)", () => {
    const config = readFileSync("pipeline/knot/config.yaml", "utf8");
    // The resolver listens where the collection asks.
    expect(config).toContain("interface: 127.0.0.1@5300");
    for (const nom of ["mesurer-1", "mesurer-2"]) expect(tache(nom)).toContain("attendre-resolveur.ts 127.0.0.1:5300");
    // The « views » section, to the next top-level key (comment lines left out); each view opens with « - » at two
    // spaces, its keys at four.
    const lignes = config.split("\n").filter((l) => !/^\s*#/.test(l));
    const debut = lignes.indexOf("views:");
    expect(debut).toBeGreaterThan(-1);
    const fin = lignes.findIndex((l, i) => i > debut && /^\S/.test(l));
    const section = lignes.slice(debut + 1, fin === -1 ? undefined : fin).join("\n");
    const vues = section
      .split(/^ {2}- /m)
      .slice(1)
      .map((v) => `    ${v}`);
    expect(vues.length).toBeGreaterThan(0);
    // An IPv4 subnet holds the address; any other (IPv6) never does.
    const dans = (sousReseau: string, adresse: string) => {
      const [reseau = "", longueur = "32"] = sousReseau.trim().split("/");
      if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(reseau)) return false;
      const entier = (ip: string) => ip.split(".").reduce((n, octet) => n * 256 + Number(octet), 0);
      const masque = 2 ** 32 - 2 ** (32 - Number(longueur));
      return (entier(reseau) & masque) >>> 0 === (entier(adresse) & masque) >>> 0;
    };
    expect([dans("::1/128", "127.0.0.1"), dans("127.0.0.0/8", "127.0.0.1"), dans("10.0.0.0/8", "127.0.0.1")]).toEqual([
      false,
      true,
      false,
    ]);
    for (const vue of vues) {
      const cles = [...vue.matchAll(/^ {4}([a-z-]+):/gm)].map((m) => m[1]);
      // Exactly one of « answer » and « tags »: 6.5.1 refuses the whole configuration otherwise; and the answer lets
      // the questions through (« refused » would refuse them all).
      expect(
        cles.filter((c) => c === "answer" || c === "tags"),
        vue,
      ).toHaveLength(1);
      expect(vue, vue).toMatch(/^ {4}answer: allow$/m);
      const sousReseaux = /^ {4}subnets: \[(.*)\]$/m.exec(vue)?.[1]?.split(",") ?? [];
      expect(
        sousReseaux.some((s) => dans(s, "127.0.0.1")),
        vue,
      ).toBe(true);
    }
    // The measured names are asked whole (method 0.2.4).
    expect(vues.some((v) => /^ {4}options:\n {6}minimize: false$/m.test(v))).toBe(true);
  });

  it("measures a day at most three times: the mark « measurement started » is saved and read back before the collection", () => {
    // In the first half's job, before its first question; the second half and the assembly run only after it.
    const mesurer = tache("mesurer-1");
    // The assembly asks nothing: it may be re-run. The second half has its own mark, this run's: a re-run of it refuses.
    expect(tache("assembler")).not.toContain("collecte-commencee");
    const seconde = tache("mesurer-2");
    const marque = seconde.indexOf(
      "key: collecte-commencee-${{ needs.jour.outputs.date }}-moitie2-${{ github.run_id }}",
    );
    expect(seconde.indexOf('--key "collecte-commencee-$DATE-moitie2-$EXECUTION"')).toBeGreaterThan(-1);
    expect(seconde.indexOf('--key "collecte-commencee-$DATE-moitie2-$EXECUTION"')).toBeLessThan(marque);
    expect(seconde).toContain("EXECUTION: ${{ github.run_id }}");
    expect(marque).toBeLessThan(seconde.indexOf('--ref refs/heads/main --key "$CLE"'));
    expect(seconde.indexOf('--ref refs/heads/main --key "$CLE"')).toBeLessThan(seconde.indexOf("- id: collecte"));
    expect(seconde).toMatch(/permissions:\n {6}contents: read\n {6}actions: read/);
    const debut = mesurer.indexOf("# A day is measured at most three times");
    const collecte = mesurer.indexOf("- id: collecte");
    expect(debut).toBeGreaterThan(-1);
    const temoin = mesurer.slice(debut, collecte);
    // Three steps, none for a trial, in this order: refuse (a day already started, a re-run after midnight, a
    // measurement that could not end before midnight), save, read back.
    expect(temoin.match(/- if: env\.ESSAI != 'true'/g)).toHaveLength(3);
    const refus = temoin.indexOf('if [ "$(date -u +%F)" != "$DATE" ]; then');
    const enregistrement = temoin.indexOf(
      "key: collecte-commencee-${{ needs.jour.outputs.date }}-${{ github.run_id }}",
    );
    const relecture = temoin.indexOf(
      "--ref refs/heads/main --key \"$CLE\" --json key --jq 'map(select(.key == env.CLE)) | length'",
    );
    expect([refus, enregistrement, relecture].every((i) => i > -1)).toBe(true);
    expect(refus < enregistrement && enregistrement < relecture).toBe(true);
    expect(temoin).toContain('if [ "$(date -u +%H%M)" -ge 1830 ]; then');
    // The starts of the day, without the second halves' marks: three at most, and never within 150 minutes (9 000 s)
    // of the last one.
    expect(temoin).toContain('--ref refs/heads/main --key "collecte-commencee-$DATE-"');
    expect(temoin).toContain('contains("-moitie2-") | not');
    expect(temoin).toContain('if [ "$commencees" -ge 3 ]; then');
    expect(temoin).toContain("-lt 9000 ]");
    // A re-run of the same run's jobs (the same run number) is refused: the mark's key exists and is never renewed.
    expect(temoin).toContain('propre=$(CLE="collecte-commencee-$DATE-$GITHUB_RUN_ID" gh cache list');
    expect(temoin).toContain('if [ "$propre" != "0" ]; then');
    // The age is computed alone, so that a date that cannot be read fails the step instead of opening the door.
    expect(temoin).toContain('age=$(( $(date -u +%s) - $(date -u -d "$derniere" +%s) ))');
    // Each refusal ends the step in red, the last one too (an « exit 0 » there would measure without a mark).
    expect(temoin).toMatch(/une relance après minuit\)\." \| tee -a "\$GITHUB_STEP_SUMMARY" >&2\n\s*exit 1/);
    expect(temoin).toMatch(
      /croiser celle du lendemain ; rien n'est mesuré\." \| tee -a "\$GITHUB_STEP_SUMMARY" >&2\n\s*exit 1/,
    );
    expect(temoin).toMatch(/trois départs par jour au plus\)\." \| tee -a "\$GITHUB_STEP_SUMMARY" >&2\n\s*exit 1/);
    expect(temoin).toMatch(
      /jamais deux mesures de suite sans attendre\)\." \| tee -a "\$GITHUB_STEP_SUMMARY" >&2\n\s*exit 1/,
    );
    expect(temoin).toMatch(/\} \| tee -a "\$GITHUB_STEP_SUMMARY" >&2\n\s*exit 1/);
    // Never an error swallowed in these steps, but the read-back, which reads an error as « not yet » and refuses at
    // the end (the wait above swallows them on purpose: a pattern easy to copy).
    expect(temoin).not.toMatch(/\|\| true|2> \/dev\/null/);
    expect(temoin.match(/\|\| trouvee=""/g)).toHaveLength(1);
    // The « jour » job reads the same marks with the same rule: a published day, a measurement kept for tomorrow, three
    // starts, or a start less than 150 minutes ago, make the day « done » (nothing is measured); an earlier start that
    // published nothing does not (the runs of 09:47 and 15:17 measure again).
    const jour = tache("jour");
    expect(jour).toContain('--ref refs/heads/main --key "collecte-commencee-$DATE-"');
    expect(jour).toContain('contains("-moitie2-") | not');
    expect(jour).toContain('if [ "${commencees:-0}" -ge 3 ]; then nouvelle=false; fi');
    expect(jour).toContain('if [ "$age" -lt 9000 ]; then nouvelle=false; fi');
    expect(jour).toContain('if [ "${propre:-0}" != "0" ]; then nouvelle=false; fi');
    expect(jour).toContain('[ "$publie" = "$DATE" ] || [ "${gardees:-0}" -gt 0 ] || [ "$nouvelle" != "true" ]');
  });

  it("probes each machine before its first question, and starts nothing on a degraded path (B.3, the probe)", () => {
    for (const nom of ["mesurer-1", "mesurer-2"]) {
      const t = tache(nom);
      // The probe, after the resolver is up and before any mark or question; its verdict is the job's output.
      const sonde = t.indexOf("- id: sonde");
      expect(sonde, nom).toBeGreaterThan(t.indexOf("attendre-resolveur"));
      expect(t).toContain("npx tsx pipeline/cli/sonder.ts");
      expect(t).toContain("sonde: ${{ steps.sonde.outputs.sonde }}");
      // Code 2 is « degraded », any other failure « no verdict »: a probe that breaks never stops the collection.
      expect(t).toContain('2) echo "sonde=degradee" >> "$GITHUB_OUTPUT" ;;');
      expect(t).toContain('*) echo "sonde=sans-verdict" >> "$GITHUB_OUTPUT" ;;');
      // A trial on a degraded machine ends in red: it measured nothing.
      expect(t).toContain('if [ "$code" = "2" ] && [ "$ESSAI" = "true" ]; then');
      // On a degraded path, no mark « started » is written, and the measurement does not run.
      const collecte = t.indexOf("- id: collecte");
      expect(t.slice(collecte, collecte + 120)).toContain("if: steps.sonde.outputs.sonde != 'degradee'");
      const marques = t.match(/- if: env.ESSAI != 'true' && steps.sonde.outputs.sonde != 'degradee'/g) ?? [];
      expect(marques.length, nom).toBeGreaterThanOrEqual(3);
      expect(t.indexOf("- if: env.ESSAI != 'true' && steps.sonde.outputs.sonde != 'degradee'")).toBeGreaterThan(sonde);
    }
    // The assembly never starts after a degraded half (nothing was measured there).
    const assemblage = tache("assembler");
    expect(assemblage).toContain("needs.mesurer-1.outputs.sonde != 'degradee'");
    expect(assemblage).toContain("needs.mesurer-2.outputs.sonde != 'degradee'");
    // The probe is the collection's own code at its own gentle pace.
    const sonde = readFileSync("pipeline/sonde.ts", "utf8");
    expect(sonde).toContain("export const SEUIL_SONDE = 0.12;");
    expect(sonde).toContain("reprises: 0,");
  });

  it("resumes a day at its second half: the first half kept by an earlier start is never measured again (B.3)", () => {
    const jour = tache("jour");
    // The mark « complete » of a first half that ended well, and the half itself, still there (the cache may drop it).
    expect(jour).toContain('--key "collecte-tranche-1-complete-$DATE-"');
    expect(jour).toContain('if [ "$presente" = "1" ]; then reprise1="$numero"; fi');
    expect(jour).toContain("reprise1: ${{ steps.publie.outputs.reprise1 }}");
    // Only the first half measured by the same commit of « main » is kept (the list, the rules and the second half come
    // from the new start's commit).
    expect(jour).toContain('contains("-" + env.SHA + "-")');
    expect(jour).toContain("SHA: ${{ github.sha }}");
    // Only the second half is then left: its own starts decide (three at most, 40 minutes apart, none after 18:30): the
    // clock starts again three hours after a run began, the mark of a second half is laid about 130 minutes into it.
    expect(jour).toContain('--key "collecte-commencee-$DATE-moitie2-"');
    // 40 minutes, not an hour: the clock's restart 180 minutes into a run, the mark of a second half laid about 133 minutes
    // into it, must never be refused (the review of 04/12/2026).
    expect(jour).toContain('if [ "$age2" -lt 2400 ]; then nouvelle=false; fi');
    expect(jour).toContain('if [ "${commencees2:-0}" -ge 3 ]; then nouvelle=false; fi');
    expect(jour).toContain('if [ "$(date -u +%H%M)" -ge 1830 ]; then nouvelle=false; fi');
    // A trial never resumes.
    expect(jour).toMatch(/reprise1=""\n\s+if \[ "\$ESSAI" != "true" \]; then\n(\s+#.*\n)*\s+cle=/);
    // The first half's job is skipped for a kept half; the second half then runs after it (a status function, never
    // always(): a first half that failed after its measurement keeps its outputs and must not start the second half).
    expect(tache("mesurer-1")).toContain("if: needs.jour.outputs.faite != 'true' && needs.jour.outputs.reprise1 == ''");
    const seconde = tache("mesurer-2");
    expect(seconde).toContain(
      "if: \"!cancelled() && needs.jour.result == 'success' && needs.jour.outputs.faite != 'true'",
    );
    expect(seconde).not.toMatch(/\n    if: always\(\)/);
    expect(seconde).toContain("(needs.mesurer-1.result == 'success' && needs.mesurer-1.outputs.arret == 'false')");
    expect(seconde).toContain("needs.mesurer-1.result == 'skipped' && needs.jour.outputs.reprise1 != ''");
    // The first half's mark « complete » is saved only for a half that ended well (no emergency stop), after its
    // measurement was kept and read back.
    const premiere = tache("mesurer-1");
    expect(premiere).toContain(
      "key: collecte-tranche-1-complete-${{ needs.jour.outputs.date }}-${{ github.sha }}-${{ github.run_id }}",
    );
    expect(premiere.indexOf("tranche-1-complete")).toBeGreaterThan(
      premiere.indexOf("n'a pas pu être gardée pour la suite"),
    );
    expect(premiere).toContain("if: env.ESSAI != 'true' && steps.collecte.outputs.arret == 'false'");
  });

  it("starts the collection again, on another machine, after a probe that found the path degraded (B.3)", () => {
    const relance = tache("relancer");
    // Only after a degraded verdict of either half, never for a trial.
    expect(relance).toContain("needs: [jour, mesurer-1, mesurer-2]");
    expect(relance).toContain(
      "needs.mesurer-1.outputs.sonde == 'degradee' || needs.mesurer-2.outputs.sonde == 'degradee'",
    );
    expect(relance).toContain("github.event_name != 'pull_request'");
    // Never for a manual trial either: `env.ESSAI` does not exist in a job's condition, the input does.
    expect(relance).toContain("!(github.event_name == 'workflow_dispatch' && inputs.essai != 'aucun')");
    // The runs of the day are counted from today, and giving up is said out loud (the job « alerter »).
    expect(relance).toContain('--created ">=$JOUR"');
    expect(relance).toContain("abandon: ${{ steps.relance.outputs.abandon }}");
    expect(relance.match(/abandon=true/g)).toHaveLength(2);
    expect(tache("alerter")).toContain("needs.relancer.outputs.abandon == 'true'");
    // The one right it holds: to start this workflow again, with its own token; nothing else, no secret.
    expect(relance).toContain("permissions:\n      actions: write");
    expect(relance).not.toMatch(/contents: write|issues: write|secrets\./);
    // Five minutes later, never after 18:00 UTC, at most eight runs a day, from « main ».
    expect(relance).toContain("sleep 300");
    expect(relance).toContain('if [ "$(date -u +%H%M)" -ge 1800 ]; then');
    expect(relance).toContain('if [ "$faites" -ge 8 ]; then');
    expect(relance).toContain('gh workflow run collecte.yml --repo "$REPO" --ref main');
    // No untrusted value in the script: the day and the repository come through the environment.
    expect(relance).toContain("JOUR: ${{ needs.jour.outputs.date }}");
    expect(relance.slice(relance.indexOf("run: |"))).not.toContain("${{");
  });

  it("tells the owner when the relaunch itself fails (the review of 04/12/2026): no silent red run", () => {
    expect(tache("alerter")).toContain("needs.relancer.result == 'failure'");
  });

  it("opens the issue and sends the e-mail only when no start of the day remains possible (point 12, 04/12/2026)", () => {
    const alerte = tache("alerter");
    // The rule is the clock's, in one place (horloge/horaires.mjs), read by a plain Node.js script: no npm ci, no secret.
    expect(alerte).toContain("node scripts/controle/depart-possible.mjs");
    expect(alerte).not.toMatch(/run: npm ci/);
    expect(readFileSync("scripts/controle/depart-possible.mjs", "utf8")).toContain("departRestePossible");
    // Its rights: the issue, the day's marks and runs (read), the checkout of the rule; nothing else.
    expect(alerte).toMatch(
      /permissions:\n {6}issues: write[^\n]*\n {6}actions: read[^\n]*\n {6}contents: read[^\n]*\n/,
    );
    // A step that fails gives no answer, and the alert goes: the step may fail without stopping the job.
    const depart = alerte.slice(alerte.indexOf("- id: depart"));
    // Never asked when the job « jour » failed (the clock starts nothing while the published day is unknown: the alert
    // always goes) nor for a trial (its alert follows no day).
    expect(depart.slice(0, depart.indexOf("continue-on-error"))).toContain(
      "if: needs.jour.result != 'failure' && env.ESSAI != 'true'",
    );
    // The day's four kinds of marks are listed by their own prefix (past days' caches share « collecte- »).
    for (const genre of [
      "collecte-veille",
      "collecte-commencee",
      "collecte-tranche-1-complete",
      "collecte-tranche-1",
    ]) {
      expect(depart).toContain(genre);
    }
    expect(depart).toContain('--key "$genre-$DATE-"');
    expect(depart).not.toContain("--key collecte- ");
    // The failure of the check of the day keeps its neutral sentence: the real reason is in the prefix « DEPART ».
    expect(alerte).toContain("Le départ suivant du jour (09:47, puis 15:17) réessaie");
    const ligneJour = alerte.split("\n").find((l) => l.includes('"$JOUR" = "failure"')) ?? "";
    expect(ligneJour).toContain("Le départ suivant du jour");
    expect(ligneJour).not.toContain("ne reste possible");
    expect(depart.slice(0, depart.indexOf("\n      - if:"))).toContain("continue-on-error: true");
    // While a start remains: nothing opened or sent, the run only says so in its own summary, and still ends in red.
    const reste = alerte.slice(alerte.indexOf("- if: steps.depart.outputs.possible == 'true'"));
    expect(reste.slice(0, reste.indexOf("\n      - if:", 10))).toContain("exit 1");
    expect(reste.slice(0, reste.indexOf("\n      - if:", 10))).toContain('tee -a "$GITHUB_STEP_SUMMARY"');
    // The issue (and so its e-mail, which follows the issue's number) only when none remains or the rule gave no answer.
    expect(alerte).toMatch(
      /- name: Ouvrir ou commenter l'issue « Collecte bloquée »\n {8}if: steps\.depart\.outputs\.possible != 'true'/,
    );
    expect(alerte).toContain("- if: steps.depart.outputs.possible != 'true'\n        uses: actions/download-artifact");
    expect(workflow).toMatch(
      /alerte:\n {4}needs: alerter\n {4}if: always\(\) && needs\.alerter\.outputs\.nouvelle != ''/,
    );
    // No expression in the scripts: the rule's sentence reaches the shell through the environment.
    for (const [nom, script] of [
      ["depart", depart.slice(depart.indexOf("run: |"), depart.indexOf("\n      - if:"))],
      ["issue", alerte.slice(alerte.indexOf("id: issue"))],
    ] as const) {
      expect(script.slice(script.indexOf("run: |")), nom).not.toContain("${{");
    }
  });

  it("keeps the second opinion behind the publication: after it, never on a trial, never a reason for a red day (chantier 6, C.2)", () => {
    const passe = tache("second-avis");
    // It starts when the day is published, and its failure is not the run's.
    expect(passe).toMatch(/needs: \[jour, publier\]/);
    expect(passe).toContain("continue-on-error: true");
    expect(passe).toContain("needs.publier.result == 'success'");
    expect(passe).toContain("github.event_name != 'pull_request'");
    expect(passe).toContain("!(github.event_name == 'workflow_dispatch' && inputs.essai != 'aucun')");
    // Read-only rights, no write to a branch, and the token on the steps that list the caches only.
    expect(passe).toMatch(/permissions:\n {6}contents: read\n {6}actions: read/);
    expect(passe).not.toMatch(/contents: write|issues: write|actions: write/);
    expect(passe).not.toMatch(/^ {4}env:\n {6}GH_TOKEN/m);
    // A late publication leaves it for the next day, a publication re-run after midnight too (the pass is for today's day
    // only), and it ends by 13:30 UTC when it starts before 12:30 (the replay of 13:43 is not skipped) and by 23:00 UTC
    // otherwise: this run keeps the replay, the trials and the clock waiting. A hard stop sits ten minutes after its own.
    expect(passe).toContain('if [ "$heure" -ge 1830 ]');
    expect(passe).toContain('if [ "$jour" != "$(date -u +%F)" ]');
    expect(passe).toContain('if [ "$debut" -lt 750 ]; then fin=810; else fin=1380; fi');
    expect(passe).toContain('if [ "$minutes" -gt 300 ]; then minutes=300; fi');
    expect(passe).toContain('timeout "$((MINUTES + 10))m" npx tsx pipeline/cli/second-avis.ts');
    expect(passe).toContain('--duree-minutes "$MINUTES"');
    // The published pace is the command's default and its ceiling: the workflow never passes another.
    expect(passe).not.toContain("--debit");
    // The token reaches the step that lists the caches and the read-back, never the one that runs the command or the plan.
    const pas = (nom: string) => passe.split(/\n {6}- /).find((p) => p.includes(nom)) ?? "";
    expect(pas("id: deja")).toContain("GH_TOKEN");
    expect(pas("id: plan")).not.toContain("GH_TOKEN");
    expect(pas("id: passe")).not.toContain("GH_TOKEN");
    // No other job waits for it: it can delay nothing of the day.
    for (const [nom, texte] of Object.entries({
      jour: tache("jour"),
      "mesurer-1": tache("mesurer-1"),
      "mesurer-2": tache("mesurer-2"),
      assembler: tache("assembler"),
      publier: tache("publier"),
      attester: tache("attester"),
      alerter: tache("alerter"),
      relancer: tache("relancer"),
    })) {
      expect(texte, nom).not.toMatch(/needs:[^\n]*second-avis/);
    }
    // Its file is kept under « main », read back, and restored by the next assembly, outside a trial.
    expect(passe).toContain("key: collecte-second-avis-${{ steps.passe.outputs.date }}-${{ github.run_id }}");
    const assemblage = tache("assembler");
    expect(assemblage).toContain("key: collecte-second-avis-${{ needs.jour.outputs.date }}");
    expect(assemblage).toContain("restore-keys: collecte-second-avis-");
    expect(assemblage).toContain("if [ -d second-avis ]; then args+=(--second-avis second-avis); fi");
    // The trial of a pull request asks 200 names and saves nothing.
    const essai = tache("second-avis-essai");
    expect(essai).toContain("if: github.event_name == 'pull_request'");
    expect(essai).toContain("creneau-essai.ts");
    expect(essai).not.toContain("cache/save");
  });
});
