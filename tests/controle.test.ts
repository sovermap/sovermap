import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DUREE_SECURITY_TXT_JOURS } from "../lib/securite-txt";
import {
  alertesDependabot,
  alertesEcheances,
  alertesSecurite,
  BASES_CODEQL,
  basesCodeqlASupprimer,
  cachesNpmASupprimer,
  cachesAVider,
  cachesDeCollecteASupprimer,
  CACHES_JETABLES,
  certificatAlerte,
  decisionEntretien,
  DEPENDABOT_FERMER_JOURS,
  DEPLOIEMENT_BLOQUE_JOURS,
  deploiementBloque,
  dependabotAFermer,
  deploiementDe,
  deploiementTropAncien,
  DUREE_SECURITY_TXT_JOURS as DUREE_CONTROLE,
  echeanceDuTitulaire,
  essaiReporte,
  ETAPE_DU_CRENEAU,
  expirationRdap,
  finDuJetonVercel,
  gigaoctets,
  JETON_VERCEL_COURRIEL_JOURS,
  JETON_VERCEL_ID,
  JETON_VERCEL_ISSUE_JOURS,
  LIMITE_CACHE_OCTETS,
  niveauDomaine,
  niveauQuota,
  majeuresEnAttente,
  moisArchive,
  PAQUETS_DE_LA_COLLECTE,
  paquetsSurveilles,
  pauseVercel,
  SEUIL_CACHE_OCTETS,
  TITRES,
  WORKFLOWS_PLANIFIES,
  workflowsEnEchec,
  workflowsFragiles,
} from "../scripts/controle/regles.mjs";
import { MOTS_HORS_MESSAGE } from "./mots-hors-messages";

// The rules of the daily and monthly checks: which pull request of Dependabot needs someone and which one is
// closed, which deadline is near, the month's archive, the domain's expiry, the caches the robot may delete.
const maintenant = new Date("2026-12-02T20:23:00Z");
const pr = (numero: number, titre: string, branche: string, creee: string, echecs = 0) => ({
  numero,
  titre,
  branche,
  creee,
  echecs,
});

describe("the checks' rules (scripts/controle/regles.mjs)", () => {
  it("lists every workflow of the repository that starts by itself (at a time, or after another one), and only them", () => {
    const planifies = readdirSync(".github/workflows")
      .filter((f) => /^\s*(schedule|workflow_run):/m.test(readFileSync(`.github/workflows/${f}`, "utf8")))
      .sort();
    expect([...WORKFLOWS_PLANIFIES].sort()).toEqual(planifies);
  });

  it("enables an active workflow again, says one GitHub disabled, and leaves one disabled by hand", () => {
    expect(decisionEntretien("active", "collecte.yml", "")).toBe("enable");
    expect(decisionEntretien("disabled_inactivity", "collecte.yml", "")).toBe("reactiver");
    expect(decisionEntretien("disabled_manually", "collecte.yml", "")).toBe("laisser");
    // A trial disables a workflow on purpose, then proves it is enabled again.
    expect(decisionEntretien("disabled_manually", "copies.yml", "copies.yml")).toBe("reactiver");
    expect(decisionEntretien("disabled_manually", "collecte.yml", "copies.yml")).toBe("laisser");
    expect(decisionEntretien("unknown", "collecte.yml", "")).toBe("illisible");
  });

  it("says which pull request of Dependabot waits for a reason that lasts, and why", () => {
    const alertes = alertesDependabot(
      [
        pr(1, "Bump the npm group with 3 updates", "dependabot/npm_and_yarn/npm-1a2b", "2026-12-01T06:00:00Z"),
        pr(2, "Bump next from 16.4.6 to 17.0.0", "dependabot/npm_and_yarn/next-17.0.0", "2026-12-01T06:00:00Z"),
        pr(3, "Bump the actions group with 2 updates", "dependabot/github_actions/actions-9f", "2026-12-01T06:00:00Z"),
        pr(4, "Bump vitest from 5.1.2 to 5.2.0", "dependabot/npm_and_yarn/vitest-5.2.0", "2026-12-01T06:00:00Z"),
        pr(5, "Bump eslint from 10.16.0 to 10.17.0", "dependabot/npm_and_yarn/eslint", "2026-11-10T06:00:00Z", 1),
      ],
      maintenant,
    );
    // Neither a pull request that the planned merge has not taken yet (1, 4) nor its automatic merge is a reason.
    expect(alertes.map((a) => a.numero)).toEqual([2, 3, 5]);
    expect(alertes[0]?.raisons).toEqual(["une version majeure : elle reste ouverte, le site continue"]);
    expect(alertes[1]?.raisons).toEqual([
      "une mise à jour des actions de GitHub : elle reste ouverte, rien n'est cassé et c'est sans danger ; le robot n'a pas le droit de toucher aux workflows",
    ]);
    expect(alertes[2]?.raisons).toEqual(["1 contrôle(s) en échec", "ouverte depuis plus de 14 jours"]);
  });

  it("takes a pull request of the collection as any other: it waits for its trial and is no alert by itself", () => {
    const collecte = pr(
      7,
      "chore(deps): bump tsx from 4.23.15 to 4.24.0",
      "dependabot/npm_and_yarn/tsx-4.24.0",
      "2026-12-02T10:00:00Z",
    );
    expect(alertesDependabot([collecte], maintenant)).toEqual([]);
    // After 14 days the merge has not taken it, whatever it touches: that is said, with its age as the only reason.
    const vieille = alertesDependabot([{ ...collecte, creee: "2026-11-10T10:00:00Z" }], maintenant);
    expect(vieille.map((a) => a.raisons)).toEqual([["ouverte depuis plus de 14 jours"]]);
  });

  it("says of an update of the actions that it is harmless, and never raises the alarm of its age", () => {
    const [alerte, ...autres] = alertesDependabot(
      [pr(9, "Bump the actions group with 2 updates", "dependabot/github_actions/actions-9f", "2026-09-01T06:00:00Z")],
      maintenant,
    );
    expect(autres).toEqual([]);
    expect(alerte?.raisons).toHaveLength(1);
    expect(alerte?.raisons[0]).toContain("elle reste ouverte, rien n'est cassé");
    expect(alerte?.raisons.join(" ")).not.toContain("14 jours");
    // With a check in failure, it is still said.
    const rouge = alertesDependabot(
      [pr(9, "Bump the actions group", "dependabot/github_actions/actions-9f", "2026-12-01T06:00:00Z", 2)],
      maintenant,
    );
    expect(rouge[0]?.raisons[0]).toBe("2 contrôle(s) en échec");
  });

  it("tells a trial postponed for its slot from a failed job: only the step of the slot, alone in red", () => {
    const creneau = {
      name: `${ETAPE_DU_CRENEAU} --repo "$GITHUB_REPOSITORY" --workflow collecte.yml`,
      conclusion: "failure",
    };
    expect(essaiReporte([{ name: "Set up job", conclusion: "success" }, creneau])).toBe(true);
    expect(essaiReporte([creneau, { name: "Run npm ci", conclusion: "skipped" }])).toBe(true);
    // A failure elsewhere, or beside the slot's, is a failure.
    expect(essaiReporte([{ name: "Run npm ci", conclusion: "failure" }])).toBe(false);
    expect(essaiReporte([creneau, { name: "Run npm ci", conclusion: "failure" }])).toBe(false);
    expect(essaiReporte([{ name: "Set up job", conclusion: "success" }])).toBe(false);
    expect(essaiReporte([])).toBe(false);
    // Nothing to read, nothing to say: a failure.
    expect(essaiReporte(undefined)).toBe(false);
    expect(essaiReporte(null)).toBe(false);
    expect(essaiReporte("failure")).toBe(false);
    expect(essaiReporte([null, { conclusion: "failure" }])).toBe(false);
    // A step that is called like it but is not at the start of the name is no slot.
    expect(essaiReporte([{ name: `Echo ${ETAPE_DU_CRENEAU}`, conclusion: "failure" }])).toBe(false);
  });

  it("warns, at the monthly check before it, 30 days before a token and 90 before Node.js's end", () => {
    // The check runs once a month: a warning time that begins before the next check is said now (31 days more).
    const echeances = [
      { genre: "jeton", nom: "a", fin: "2026-12-30" }, // 27 days left
      { genre: "jeton", nom: "b", fin: "2027-01-10" }, // 38: its 30 days begin before the next check
      { genre: "jeton", nom: "k", fin: "2027-02-02" }, // 61: the last check before its 30 days
      { genre: "jeton", nom: "l", fin: "2027-02-03" }, // 62: the next check says it
      { genre: "node", nom: "d", fin: "2027-02-25" }, // 84
      { genre: "node", nom: "e", fin: "2027-03-15" }, // 102
      { genre: "node", nom: "j", fin: "2027-04-04" }, // 122: not yet
      { genre: "jeton", nom: "f", fin: null },
      { genre: "jeton", nom: "g", fin: "2026-11-30" }, // passed 3 days ago
    ];
    expect(alertesEcheances(echeances, maintenant).map((e) => [e.nom, e.jours])).toEqual([
      ["g", -3],
      ["a", 27],
      ["b", 38],
      ["k", 61],
      ["d", 84],
      ["e", 102],
    ]);
  });

  it("says a passed deadline for one more month at most, so that it never rings for ever", () => {
    const echeances = [
      { genre: "jeton", nom: "tout juste passée", fin: "2026-11-30" }, // -3
      { genre: "jeton", nom: "passée il y a 31 jours", fin: "2026-11-02" }, // -31: the last check that says it
      { genre: "jeton", nom: "passée il y a 32 jours", fin: "2026-11-01" }, // -32: dropped
      { genre: "node", nom: "passée depuis longtemps", fin: "2026-01-01" },
    ];
    expect(alertesEcheances(echeances, maintenant).map((e) => [e.nom, e.jours])).toEqual([
      ["passée il y a 31 jours", -31],
      ["tout juste passée", -3],
    ]);
  });

  it("follows the real deadlines of the project, each dated, and only those a person must still meet", () => {
    const fichier = JSON.parse(readFileSync("scripts/controle/echeances.json", "utf8")) as {
      echeances: { genre: string; nom: string; fin: string | null; note?: string }[];
    };
    for (const e of fichier.echeances) {
      expect(["jeton", "node"]).toContain(e.genre);
      expect(e.fin).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      // Each says, in its note, what happens once its date has passed.
      expect(e.note ?? "").not.toBe("");
    }
    // Only the token that deploys the site (its date can be replaced by the Actions variable VERCEL_JETON_FIN: a
    // team-scoped token cannot be asked when it ends) and the end of Node.js. The domain is read daily from the
    // registry, a source copy keeps its age on the site, and a token used from a PC only is no part of what runs.
    expect(fichier.echeances.map((e) => [e.genre, e.fin])).toEqual([
      ["jeton", "2027-11-27"],
      ["node", "2029-04-30"],
    ]);
    expect(fichier.echeances.filter((e) => (e as { id?: string }).id === JETON_VERCEL_ID)).toHaveLength(1);
    expect(fichier.echeances.map((e) => (e as { id?: string }).id)).toEqual([JETON_VERCEL_ID, undefined]);
    // Its note says what passing the date breaks, and where the date can be changed, in plain words.
    const jeton = fichier.echeances[0];
    expect(jeton?.note).toMatch(/plus aucun déploiement/);
    expect(jeton?.note).toContain("VERCEL_JETON_FIN");
    expect(JSON.stringify(fichier)).not.toMatch(MOTS_HORS_MESSAGE);
    expect(fichier.echeances.every((e) => !/rien à faire/i.test(e.note ?? ""))).toBe(true);
  });

  it("gives the token that deploys the site a window of its own: an issue from 60 days, a deadline in the list", () => {
    expect([JETON_VERCEL_ID, JETON_VERCEL_ISSUE_JOURS, JETON_VERCEL_COURRIEL_JOURS]).toEqual(["jeton-vercel", 60, 45]);
    const jetonA = (fin: string) => ({ id: JETON_VERCEL_ID, genre: "jeton", nom: "t", fin });
    // 2026-12-02 + 60 days = 2027-01-31: the last day inside the window; 61 days, not yet.
    expect(alertesEcheances([jetonA("2027-01-31T20:23:00Z")], maintenant).map((e) => e.jours)).toEqual([60]);
    expect(alertesEcheances([jetonA("2027-02-01T20:23:00Z")], maintenant)).toEqual([]);
    // Passed for a month at most, as every deadline.
    expect(alertesEcheances([jetonA("2026-11-29T20:23:00Z")], maintenant).map((e) => e.jours)).toEqual([-3]);
    // Another token of the list keeps the common window (30 days, plus the month between two checks).
    expect(alertesEcheances([{ genre: "jeton", nom: "x", fin: "2027-02-03T20:23:00Z" }], maintenant)).toEqual([]);
  });

  it("writes an e-mail for that token only from 45 days before its end, and never for a deadline of another kind", () => {
    const e = (jours: number | undefined) => ({
      id: JETON_VERCEL_ID,
      genre: "jeton",
      nom: "t",
      ...(jours === undefined ? {} : { jours }),
    });
    expect(echeanceDuTitulaire(e(60))).toBe(false);
    expect(echeanceDuTitulaire(e(46))).toBe(false);
    expect(echeanceDuTitulaire(e(45))).toBe(true);
    expect(echeanceDuTitulaire(e(10))).toBe(true);
    expect(echeanceDuTitulaire(e(-3))).toBe(true);
    // Without its remaining days the rule says nothing: never an e-mail by default.
    expect(echeanceDuTitulaire(e(undefined))).toBe(false);
    // The date of security.txt is renewed by every deployment: an issue at the most.
    expect(echeanceDuTitulaire({ genre: "securite-txt", jours: 3 })).toBe(false);
  });

  it("takes the end of that token from the Actions variable when it says one: none, a date, or the file's", () => {
    const fichier = "2027-11-27";
    // Absent or empty: the file's date.
    for (const vide of [undefined, "", "   "]) {
      expect(finDuJetonVercel(vide, fichier)).toEqual({ fin: fichier, source: "fichier" });
    }
    // « aucune »: a token with no end, nothing to follow (spaces around are not a word).
    expect(finDuJetonVercel("aucune", fichier)).toEqual({ fin: null, source: "aucune" });
    expect(finDuJetonVercel("  aucune\n", fichier)).toEqual({ fin: null, source: "aucune" });
    // A real date replaces the file's.
    expect(finDuJetonVercel("2028-03-01", fichier)).toEqual({ fin: "2028-03-01", source: "variable" });
    expect(finDuJetonVercel(" 2029-02-28 ", fichier)).toEqual({ fin: "2029-02-28", source: "variable" });
    // Anything else keeps the file's date, and is said unreadable (never a guess).
    for (const faux of [
      "bientôt",
      "Aucune",
      "none",
      "2028-13-01",
      "2027-02-30",
      "28/11/2027",
      "2027-11-27T00:00:00Z",
      "2027-1-5",
      "0",
    ]) {
      expect(finDuJetonVercel(faux, fichier), faux).toEqual({ fin: fichier, source: "illisible" });
    }
    // A file with no date keeps none.
    expect(finDuJetonVercel("", null)).toEqual({ fin: null, source: "fichier" });
  });

  it("warns 20 days before a certificate ends, and when the last deployment is 25 days old", () => {
    expect(certificatAlerte("2026-12-21T00:00:00Z", maintenant)).toBe(true);
    expect(certificatAlerte("2027-01-30T00:00:00Z", maintenant)).toBe(false);
    // security.txt expires 360 days after its build.
    expect(deploiementTropAncien("2027-11-24T20:00:00Z", maintenant)).toBe(false);
    expect(deploiementTropAncien("2027-10-30T20:00:00Z", maintenant)).toBe(true);
  });

  it("reads security.txt's length of life from the same number as the site, and dates its deployment from it", () => {
    // The script runs without npm and cannot import lib/securite-txt.ts: the two numbers stay equal here.
    expect(DUREE_CONTROLE).toBe(DUREE_SECURITY_TXT_JOURS);
    expect(deploiementDe("2027-11-24T10:00:00Z")).toBe("2026-11-29T10:00:00.000Z");
  });

  it("looks for the archive of the month before", () => {
    expect(moisArchive(new Date("2026-12-02T20:23:00Z"))).toBe("2026-11");
    expect(moisArchive(new Date("2027-01-02T20:23:00Z"))).toBe("2026-12");
  });

  it("finds the major versions waiting", () => {
    expect(
      majeuresEnAttente(
        { typescript: "6.0.3", next: "16.4.6", vitest: "5.1.2" },
        { typescript: "7.0.2", next: "16.5.0" },
      ),
    ).toEqual([{ nom: "typescript", actuelle: "6.0.3", derniere: "7.0.2" }]);
  });

  it("closes the pull requests of Dependabot open for 80 days, so that it never pauses its updates at 90", () => {
    // GitHub's page « Dependabot updates stopped » (read on 19/12/2026): a pull request open for more than 90 days with
    // no action of a user in 90 days pauses the updates; the daily check acts at 80.
    const prs = [
      pr(1, "Bump next from 16.5.2 to 17.0.0", "dependabot/npm_and_yarn/next-17.0.0", "2026-09-30T06:00:00Z"), // 63 days
      pr(2, "Bump typescript from 6.0.3 to 7.0.2", "dependabot/npm_and_yarn/typescript-7.0.2", "2026-09-13T06:00:00Z"), // 80
      pr(3, "Bump x from 1.0.0 to 2.0.0", "dependabot/npm_and_yarn/x-2.0.0", "2026-08-01T06:00:00Z"), // 123
      pr(4, "Bump y from 1.0.0 to 1.0.1", "dependabot/npm_and_yarn/y-1.0.1", "2026-12-01T06:00:00Z"),
    ];
    expect(DEPENDABOT_FERMER_JOURS).toBe(80);
    expect(dependabotAFermer(prs, maintenant)).toEqual([2, 3]);
    expect(dependabotAFermer([], maintenant)).toEqual([]);
  });
});

// A failure explained and repaired no longer rings for a month, and none is ever hidden.
const execution = (workflow: number, nom: string, conclusion: string | null, creee: string) => ({
  workflow_id: workflow,
  name: nom,
  conclusion,
  created_at: creee,
});

describe("the red runs of the month", () => {
  it("counts a workflow whose latest run with a verdict is red, and only it", () => {
    const runs = [
      execution(1, "Collecte", "failure", "2026-12-03T02:16:00Z"),
      execution(1, "Collecte", "success", "2026-12-03T17:16:00Z"),
      execution(2, "CI", "success", "2026-12-01T10:00:00Z"),
      execution(2, "CI", "failure", "2026-12-02T10:00:00Z"),
      execution(3, "Archives", "failure", "2026-12-01T15:58:00Z"),
      execution(3, "Archives", "cancelled", "2026-12-02T08:00:00Z"),
    ];
    // « Collecte » was repaired by the later run; « CI » is red; « Archives »: the later run was cancelled (no verdict),
    // so its red run still stands.
    expect(workflowsEnEchec(runs).map((r) => r.nom)).toEqual(["Archives", "CI"]);
  });

  it("reads the latest run by its date, not by its place in the list", () => {
    const runs = [
      execution(1, "Collecte", "success", "2026-12-03T17:16:00Z"),
      execution(1, "Collecte", "failure", "2026-12-03T02:16:00Z"),
    ];
    expect(workflowsEnEchec(runs)).toEqual([]);
  });

  it("counts every way a run ends in red, and ignores the runs without a verdict", () => {
    const runs = [
      execution(1, "A", "timed_out", "2026-12-01T00:00:00Z"),
      execution(2, "B", "startup_failure", "2026-12-01T00:00:00Z"),
      execution(3, "C", null, "2026-12-01T00:00:00Z"),
      execution(4, "D", "skipped", "2026-12-01T00:00:00Z"),
    ];
    expect(workflowsEnEchec(runs).map((r) => r.nom)).toEqual(["A", "B"]);
  });

  it("tells the workflows that fail again and again, repaired each time", () => {
    const runs = [
      ...["01", "03", "05"].map((j) => execution(1, "Collecte", "failure", `2026-12-${j}T02:00:00Z`)),
      ...["02", "04", "06"].map((j) => execution(1, "Collecte", "success", `2026-12-${j}T02:00:00Z`)),
      execution(2, "CI", "failure", "2026-12-02T10:00:00Z"),
      execution(2, "CI", "failure", "2026-12-03T10:00:00Z"),
    ];
    // « Collecte » is green at its last run; « CI » is red at its last run (it counts there, not as « fragile »).
    expect(workflowsEnEchec(runs).map((r) => r.nom)).toEqual(["CI"]);
    expect(workflowsFragiles(runs)).toEqual([{ nom: "Collecte", echecs: 3 }]);
    expect(workflowsFragiles(runs, 2).map((f) => f.nom)).toEqual(["Collecte", "CI"]);
  });
});

describe("the security and size thresholds of the daily check", () => {
  it("watches Next.js and React at the exact versions of package.json, and leaves out one it cannot read", () => {
    expect(paquetsSurveilles({ next: "16.5.0", react: "19.3.1", "react-dom": "19.3.1", autre: "1.0.0" })).toEqual([
      "next@16.5.0",
      "react@19.3.1",
      "react-dom@19.3.1",
    ]);
    expect(paquetsSurveilles({ next: "^16.5.0", react: "latest", "react-dom": "~19.3.1" })).toEqual([
      "next@16.5.0",
      "react-dom@19.3.1",
    ]);
    expect(paquetsSurveilles({})).toEqual([]);
    expect(paquetsSurveilles(undefined)).toEqual([]);
  });

  it("turns each advisory that is not withdrawn into one line, with its fix; withdrawn or malformed ones say nothing", () => {
    const lignes = alertesSecurite([
      {
        ghsa_id: "GHSA-aaaa-bbbb-cccc",
        severity: "high",
        summary: "Denial of service\nin a route   handler",
        withdrawn_at: null,
        vulnerabilities: [
          { first_patched_version: "16.5.9" },
          { first_patched_version: "16.5.9" },
          { first_patched_version: null },
        ],
      },
      { ghsa_id: "GHSA-dddd-eeee-ffff", severity: "low", summary: "x", withdrawn_at: "2026-12-01T00:00:00Z" },
      { summary: "no id" },
      null,
    ]);
    expect(lignes).toEqual([
      "GHSA-aaaa-bbbb-cccc (high) : Denial of service in a route handler ; versions qui corrigent : 16.5.9",
    ]);
    expect(alertesSecurite([{ ghsa_id: "GHSA-1", summary: "s" }])).toEqual(["GHSA-1 (gravité inconnue) : s"]);
    expect(alertesSecurite({ message: "Not Found" })).toEqual([]);
    expect(alertesSecurite([{ ghsa_id: "GHSA-2", summary: "y".repeat(500) }])[0]?.length).toBeLessThan(160);
  });

  it("deletes only npm's caches, the least recently read first, and only as many as bring the cache under half", () => {
    const go = 1_000_000_000;
    const cache = (id: number, cle: string, taille: number, lu: string) => ({
      id,
      key: cle,
      size_in_bytes: taille,
      last_accessed_at: lu,
    });
    const liste = [
      cache(1, "node-cache-Linux-x64-npm-aaa", 2 * go, "2026-12-10T00:00:00Z"),
      cache(2, "collecte-temoin-2026-12-18", 3 * go, "2026-12-01T00:00:00Z"), // never: the collection's marker
      cache(3, "node-cache-Linux-x64-npm-bbb", 2 * go, "2026-11-20T00:00:00Z"),
      cache(4, "knot-resolver-1.2.3", go, "2026-11-01T00:00:00Z"), // never: the resolver's image
      cache(5, "node-cache-Linux-x64-npm-ccc", 2 * go, "2026-12-15T00:00:00Z"),
      cache(6, "node-cache-Linux-x64-npm-ddd", go, "2026-12-18T00:00:00Z"),
    ];
    // 10 GB used of 10: the oldest read first (3, then 1, then 5) until under 5 GB: 10 - 2 - 2 - 2 = 4.
    expect(CACHES_JETABLES).toEqual(["node-cache-"]);
    expect(cachesAVider(liste, 10 * go, 10 * go)).toEqual({ ids: [3, 1, 5], octets: 6 * go });
    // Already under half after the first one: it stops there.
    expect(cachesAVider(liste, 5.5 * go, 10 * go)).toEqual({ ids: [3], octets: 2 * go });
    // Under half: nothing.
    expect(cachesAVider(liste, 4 * go, 10 * go)).toEqual({ ids: [], octets: 0 });
    // Nothing disposable: nothing deleted, never a marker.
    expect(cachesAVider([liste[1], liste[3]] as never, 9 * go, 10 * go)).toEqual({ ids: [], octets: 0 });
    // A malformed entry is left out.
    expect(
      cachesAVider(
        [{ id: "x", key: "node-cache-a", size_in_bytes: go }, { key: "node-cache-b" }, null] as never,
        9 * go,
        10 * go,
      ),
    ).toEqual({ ids: [], octets: 0 });
  });

  it("deletes the caches of npm's packages that no run has read for two days, and nothing else", () => {
    const cache = (id: number, lu: string, cle = `node-cache-Linux-x64-npm-${id}`) => ({
      id,
      key: cle,
      size_in_bytes: 148_000_000 + id,
      last_accessed_at: lu,
    });
    const liste = [
      cache(1, "2026-12-31T04:00:00Z"), // main's, read today
      cache(2, "2026-12-29T12:00:01Z"), // just under two days
      cache(3, "2026-12-29T11:59:59Z"),
      cache(4, "2026-12-20T00:00:00Z", "collecte-tranche-1-2026-12-20-9"), // never: a half of the collection
      cache(5, "2026-12-20T00:00:00Z", "knot-resolver-image"), // never: the resolver's image
      cache(6, "pas une date"), // never: its last read is not known
    ];
    expect(cachesNpmASupprimer(liste, Date.parse("2026-12-31T12:00:00Z"))).toEqual([{ id: 3, octets: 148_000_003 }]);
    expect(cachesNpmASupprimer([null, {}] as never, Date.now())).toEqual([]);
  });

  it("deletes CodeQL's databases but the two latest made, and nothing else", () => {
    const base = (id: number, creee: string, cle = `${BASES_CODEQL}2-c801-javascript-2.27.7-${id}`) => ({
      id,
      key: cle,
      size_in_bytes: 130_000_000 + id,
      created_at: creee,
    });
    const liste = [
      base(1, "2026-12-23T18:33:04Z"),
      base(2, "2026-12-24T16:18:42Z"),
      base(3, "2026-12-23T20:18:52Z"),
      base(4, "2026-12-24T01:05:50Z"),
      base(5, "2026-12-01T00:00:00Z", "collecte-tranche-1-2026-12-01-9"), // never: a half of the collection
      base(6, "pas une date"), // never: its age is not known
    ];
    expect(basesCodeqlASupprimer(liste)).toEqual([
      { id: 3, octets: 130_000_003 },
      { id: 1, octets: 130_000_001 },
    ]);
    expect(basesCodeqlASupprimer(liste.slice(0, 2))).toEqual([]);
    expect(basesCodeqlASupprimer([null, { id: "x" }, {}] as never)).toEqual([]);
  });

  it("deletes the collection's caches of the days before the last three, never the two latest days of a kind", () => {
    const MAINTENANT = Date.parse("2026-12-26T19:53:00Z");
    const c = (id: number, key: string, ref = "refs/heads/main") => ({ id, key, ref, size_in_bytes: 1000 + id });
    const liste = [
      c(1, "collecte-veille-2026-12-26-11"),
      c(2, "collecte-veille-2026-12-23-11"),
      c(3, "collecte-veille-2026-12-22-11"),
      c(4, "collecte-tranche-1-2026-12-22-11"),
      c(5, "collecte-tranche-1-complete-2026-12-22-abc-11"),
      c(6, "collecte-tranche-1-2026-12-26-11"),
      c(7, "collecte-tranche-1-2026-12-25-11"),
      c(8, "collecte-commencee-2026-12-20-moitie2-11"),
      // The only two days of their kind: kept, however old.
      c(9, "collecte-second-avis-2026-12-10-11"),
      c(10, "collecte-second-avis-2026-12-09-11"),
      // A trial's, never among the latest days.
      c(11, "collecte-tranche-2-2026-12-18-11", "refs/pull/173/merge"),
      // A trial of the last seven days may still be run again.
      c(14, "collecte-tranche-2-2026-12-19-11", "refs/pull/174/merge"),
      c(12, "collecte-autre-2026-12-01-11"),
      c(13, "node-cache-Linux-x64-npm-1"),
    ];
    expect(cachesDeCollecteASupprimer(liste, MAINTENANT)).toEqual([
      { id: 3, octets: 1003 },
      { id: 4, octets: 1004 },
      { id: 11, octets: 1011 },
    ]);
    expect(cachesDeCollecteASupprimer([null, {}, { key: "collecte-veille-2026-12-01-1" }], MAINTENANT)).toEqual([]);
  });

  it("reads a quota's level: under half, over half, over 70 % (docs/quotas.md)", () => {
    expect(niveauQuota(499_999_999, 1_000_000_000)).toBe("ok");
    expect(niveauQuota(500_000_000, 1_000_000_000)).toBe("moitie");
    expect(niveauQuota(699_999_999, 1_000_000_000)).toBe("moitie");
    expect(niveauQuota(700_000_000, 1_000_000_000)).toBe("alerte");
    expect(niveauQuota(SEUIL_CACHE_OCTETS, LIMITE_CACHE_OCTETS)).toBe("alerte");
    // Never an alarm on what cannot be read.
    expect(niveauQuota(Number.NaN, 1_000_000_000)).toBe("ok");
    expect(niveauQuota(5, 0)).toBe("ok");
  });

  it("warns at 7 GB of the 10 GB of the Actions cache, with the figures in French", () => {
    expect(SEUIL_CACHE_OCTETS).toBe(7_000_000_000);
    expect(LIMITE_CACHE_OCTETS).toBe(10_000_000_000);
    expect(gigaoctets(3_183_382_137)).toBe("3,2 Go");
    expect(gigaoctets(SEUIL_CACHE_OCTETS)).toBe("7,0 Go");
  });

  it("gives the two new kinds of issue their own title, one issue each, known to the robots", () => {
    expect(TITRES.cache).toBe("Cache des Actions : il se remplit");
    expect(TITRES.securite).toBe("Next.js ou React : une alerte de sécurité");
    expect(TITRES.domaine).toBe("Domaine : l'échéance approche");
    expect(TITRES.pause).toBe("Production : Vercel a mis le projet en pause");
    expect(TITRES.source).toBe("Source de la collecte : une copie trop vieille");
    expect(TITRES.mois).toBe("Contrôle mensuel : points ouverts");
    expect(TITRES.deploiementGele).toBe("Déploiement en échec depuis plus d'une semaine");
    expect(new Set(Object.values(TITRES)).size).toBe(Object.values(TITRES).length);
    const script = readFileSync("scripts/controle/controle.mjs", "utf8");
    const debut = script.indexOf('case "quotidien":');
    const quotidien = script.slice(debut, script.indexOf("break;", debut));
    for (const ligne of [
      'await controle("domaine", domaine);',
      'await controle("production en pause", pause);',
      'await controle("déploiement bloqué", deploiementGele);',
      'await controle("taille", tailleDuDepot);',
      'await controle("cache", cacheDesActions);',
      'await controle("sécurité de Next.js et de React", securite);',
    ]) {
      expect(quotidien).toContain(ligne);
    }
  });
});

describe("a deployment that keeps failing", () => {
  const ouverte = (jours: number) => new Date(maintenant.getTime() - jours * 86_400_000).toISOString();

  it("is a week of failures, to the second: seven days exactly says it, six days and a bit does not", () => {
    expect(DEPLOIEMENT_BLOQUE_JOURS).toBe(7);
    expect(deploiementBloque(ouverte(7), maintenant)).toBe(true);
    expect(deploiementBloque(ouverte(20), maintenant)).toBe(true);
    expect(deploiementBloque(ouverte(6.99), maintenant)).toBe(false);
    expect(deploiementBloque(ouverte(0), maintenant)).toBe(false);
  });

  it("says nothing of an issue without a readable opening date", () => {
    expect(deploiementBloque(undefined, maintenant)).toBe(false);
    expect(deploiementBloque(null, maintenant)).toBe(false);
    expect(deploiementBloque("", maintenant)).toBe(false);
    expect(deploiementBloque("pas une date", maintenant)).toBe(false);
  });
});

describe("the domain's expiry and a project paused by Vercel", () => {
  // The registry's public answer for sovermap.com, read on 19/12/2026 (RDAP, RFC 9083), cut to its events.
  const reponse = {
    events: [
      { eventAction: "registration", eventDate: "2026-11-18T15:10:52Z" },
      { eventAction: "expiration", eventDate: "2027-11-18T15:10:52Z" },
      { eventAction: "last changed", eventDate: "2026-11-26T08:40:25Z" },
    ],
  };

  it("reads the expiry date from the event « expiration », and nothing else from a malformed answer", () => {
    expect(expirationRdap(reponse)).toBe("2027-11-18T15:10:52.000Z");
    expect(expirationRdap({ events: [{ eventAction: "registration", eventDate: "2026-11-18T15:10:52Z" }] })).toBeNull();
    expect(expirationRdap({ events: [{ eventAction: "expiration", eventDate: "demain" }] })).toBeNull();
    expect(expirationRdap({ events: "x" })).toBeNull();
    expect(expirationRdap({})).toBeNull();
    expect(expirationRdap(null)).toBeNull();
  });

  it("says nothing for a year, an issue from 45 days before the end, an e-mail under 21 days, a second under 7", () => {
    const fin = "2027-11-18T15:10:52Z";
    const avant = (jours: number) => new Date(Date.parse(fin) - jours * 86_400_000);
    expect(niveauDomaine(fin, maintenant)).toBe("ok");
    expect(niveauDomaine(fin, avant(60))).toBe("ok");
    expect(niveauDomaine(fin, avant(46))).toBe("ok");
    // The registrar's automatic renewal begins about 30 days before: an issue only, no e-mail, in the normal course.
    expect(niveauDomaine(fin, avant(44))).toBe("proche");
    expect(niveauDomaine(fin, avant(30))).toBe("proche");
    expect(niveauDomaine(fin, avant(22))).toBe("proche");
    // Its retries have failed: only the maintainer can pay.
    expect(niveauDomaine(fin, avant(20))).toBe("courriel");
    expect(niveauDomaine(fin, avant(8))).toBe("courriel");
    expect(niveauDomaine(fin, avant(6))).toBe("dernier");
    expect(niveauDomaine(fin, avant(-1))).toBe("dernier");
    // Once renewed, the registry gives a date a year later: back to nothing.
    expect(niveauDomaine("2028-11-18T15:10:52Z", avant(5))).toBe("ok");
  });

  it("marks a deadline only the account's holder can meet: a token to make again", () => {
    const e = (genre: string, note?: string) => ({
      genre,
      nom: "x",
      fin: "2027-11-27",
      ...(note === undefined ? {} : { note }),
    });
    expect(echeanceDuTitulaire(e("jeton", "créé le 28/11/2026 pour un an"))).toBe(true);
    expect(echeanceDuTitulaire(e("jeton"))).toBe(true);
    // A token left to run out, and the end of Node.js (a piece of work): an issue, nobody to call.
    expect(echeanceDuTitulaire(e("jeton", "rien à faire : le laisser s'éteindre"))).toBe(false);
    expect(echeanceDuTitulaire(e("node"))).toBe(false);
  });

  it("calls a project paused only the 503 with the header « DEPLOYMENT_PAUSED »", () => {
    expect(pauseVercel(503, "DEPLOYMENT_PAUSED")).toBe(true);
    expect(pauseVercel(503, " DEPLOYMENT_PAUSED ")).toBe(true);
    // Any other 503, a challenge (403), a redirect or a 200 is not a pause.
    expect(pauseVercel(503, null)).toBe(false);
    expect(pauseVercel(503, "FUNCTION_INVOCATION_TIMEOUT")).toBe(false);
    expect(pauseVercel(403, "DEPLOYMENT_PAUSED")).toBe(false);
    expect(pauseVercel(200, "DEPLOYMENT_PAUSED")).toBe(false);
    expect(pauseVercel(503, undefined)).toBe(false);
  });
});

describe("what the collection runs on", () => {
  it("names, from the lock file, every package the collection's runtime needs (dns-packet, hyparquet, tsx and what they load)", () => {
    const lock = (
      JSON.parse(readFileSync("package-lock.json", "utf8")) as {
        packages: Record<
          string,
          { dependencies?: Record<string, string>; optionalDependencies?: Record<string, string> }
        >;
      }
    ).packages;
    const parNom = new Map(
      Object.entries(lock)
        .filter(([k]) => k !== "")
        .map(([k, v]) => [k.replace(/^.*node_modules\//, ""), v]),
    );
    const vus = new Set<string>();
    const visiter = (nom: string): void => {
      const v = parNom.get(nom);
      if (v === undefined || vus.has(nom)) return;
      vus.add(nom);
      for (const d of Object.keys({ ...v.dependencies, ...v.optionalDependencies })) visiter(d);
    };
    for (const racine of ["dns-packet", "hyparquet", "tsx"]) visiter(racine);
    const couvert = (nom: string) =>
      PAQUETS_DE_LA_COLLECTE.some((p) => (p.endsWith("/*") ? nom.startsWith(p.slice(0, -1)) : nom === p));
    expect([...vus].filter((n) => !couvert(n))).toEqual([]);
    // The same list is in Dependabot's groups.
    const groupe = readFileSync(".github/dependabot.yml", "utf8");
    for (const p of PAQUETS_DE_LA_COLLECTE) expect(groupe, p).toContain(`"${p}"`);
    // And what pipeline/ imports besides Node's own modules is on it (a new import must be added to the list).
    const importes = new Set<string>();
    const lire = (dossier: string): void => {
      for (const e of readdirSync(dossier, { withFileTypes: true })) {
        const chemin = `${dossier}/${e.name}`;
        if (e.isDirectory()) lire(chemin);
        else if (e.name.endsWith(".ts") && !e.name.endsWith(".test.ts"))
          for (const m of readFileSync(chemin, "utf8").matchAll(/from "((?:@[^/"]+\/)?[^./"][^/"]*)(?:\/[^"]*)?"/g))
            importes.add(m[1] as string);
      }
    };
    lire("pipeline");
    expect([...importes].filter((n) => !n.startsWith("node:") && !couvert(n))).toEqual([]);
  });

  it("names, as GitHub does, the step of a trial that waits for its slot, in each of the three jobs that run one", () => {
    const lignes = readFileSync(".github/workflows/collecte.yml", "utf8").split("\n");
    const appels = lignes.flatMap((l, i) => (l.includes("npx tsx pipeline/cli/creneau-essai.ts") ? [i] : []));
    expect(appels).toHaveLength(3);
    for (const i of appels) {
      // « Run » and the first line of the script: the name GitHub gives a step that has none.
      expect(`Run ${lignes[i - 1]?.trim()}`.startsWith(ETAPE_DU_CRENEAU), `line ${i}`).toBe(true);
    }
  });
});
