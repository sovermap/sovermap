import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DUREE_SECURITY_TXT_JOURS } from "../lib/securite-txt";
import {
  alertesDependabot,
  alertesEcheances,
  alertesSecurite,
  bulletin,
  bulletinDejaEnvoye,
  certificatAlerte,
  decisionEntretien,
  deploiementDe,
  deploiementTropAncien,
  DUREE_SECURITY_TXT_JOURS as DUREE_CONTROLE,
  geste,
  gigaoctets,
  GESTE_QUOTA,
  LIMITE_CACHE_OCTETS,
  niveauQuota,
  majeuresEnAttente,
  moisArchive,
  PAQUETS_DE_LA_COLLECTE,
  paquetsSurveilles,
  prochaineEcheance,
  SEUIL_CACHE_OCTETS,
  TITRES,
  touchePipeline,
  WORKFLOWS_PLANIFIES,
  workflowsEnEchec,
  workflowsFragiles,
} from "../scripts/controle/regles.mjs";

// The rules of the daily and monthly checks (E.7, A.5): which pull request of Dependabot needs someone, which deadline
// is near, the month's archive, the bulletin that is always sent.
const maintenant = new Date("2026-12-02T20:23:00Z");
const pr = (numero: number, titre: string, branche: string, creee: string, fusionAuto = false, echecs = 0) => ({
  numero,
  titre,
  branche,
  creee,
  fusionAuto,
  echecs,
});

describe("the checks' rules (scripts/controle/regles.mjs)", () => {
  it("lists every scheduled workflow of the repository, and only them", () => {
    const planifies = readdirSync(".github/workflows")
      .filter((f) => /^\s*schedule:/m.test(readFileSync(`.github/workflows/${f}`, "utf8")))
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

  it("says which pull request of Dependabot waits, and why", () => {
    const alertes = alertesDependabot(
      [
        pr(1, "Bump the npm group with 3 updates", "dependabot/npm_and_yarn/npm-1a2b", "2026-12-01T06:00:00Z", true),
        pr(2, "Bump next from 16.4.6 to 17.0.0", "dependabot/npm_and_yarn/next-17.0.0", "2026-12-01T06:00:00Z", true),
        pr(3, "Bump the actions group with 2 updates", "dependabot/github_actions/actions-9f", "2026-12-01T06:00:00Z"),
        pr(4, "Bump vitest from 5.1.2 to 5.2.0", "dependabot/npm_and_yarn/vitest-5.2.0", "2026-12-01T06:00:00Z", false),
        pr(5, "Bump eslint from 10.16.0 to 10.17.0", "dependabot/npm_and_yarn/eslint", "2026-11-10T06:00:00Z", true, 1),
      ],
      maintenant,
      true,
    );
    expect(alertes.map((a) => a.numero)).toEqual([2, 3, 4, 5]);
    expect(alertes[0]?.raisons).toEqual(["une version majeure"]);
    expect(alertes[1]?.raisons[0]).toContain("actions de GitHub");
    expect(alertes[2]?.raisons).toEqual(["sa fusion automatique est éteinte"]);
    expect(alertes[3]?.raisons).toEqual(["1 contrôle(s) en échec", "ouverte depuis plus de 14 jours"]);
  });

  it("does not ask for an automatic merge before its workflow exists (it comes at the end of the chantier)", () => {
    const alertes = alertesDependabot(
      [pr(4, "Bump vitest from 5.1.2 to 5.2.0", "dependabot/npm_and_yarn/vitest-5.2.0", "2026-12-01T06:00:00Z")],
      maintenant,
      false,
    );
    expect(alertes).toEqual([]);
  });

  it("warns, at the monthly check before it, 30 days before a token, 60 before the domain, 90 before Node.js's end", () => {
    // The check runs once a month: a warning time that begins before the next check is said now (31 days more).
    const echeances = [
      { genre: "jeton", nom: "a", fin: "2026-12-30" }, // 27 days left
      { genre: "jeton", nom: "b", fin: "2027-01-10" }, // 38: its 30 days begin before the next check
      { genre: "jeton", nom: "k", fin: "2027-02-02" }, // 61: the last check before its 30 days
      { genre: "jeton", nom: "l", fin: "2027-02-03" }, // 62: the next check says it
      { genre: "domaine", nom: "c", fin: "2027-01-25" }, // 53
      { genre: "domaine", nom: "i", fin: "2027-03-05" }, // 92: not yet
      { genre: "node", nom: "d", fin: "2027-02-25" }, // 84
      { genre: "node", nom: "e", fin: "2027-03-15" }, // 102
      { genre: "node", nom: "j", fin: "2027-04-04" }, // 122: not yet
      { genre: "jeton", nom: "f", fin: null },
      { genre: "jeton", nom: "g", fin: "2026-11-30" }, // passed
    ];
    expect(alertesEcheances(echeances, maintenant).map((e) => [e.nom, e.jours])).toEqual([
      ["g", -3],
      ["a", 27],
      ["b", 38],
      ["c", 53],
      ["k", 61],
      ["d", 84],
      ["e", 102],
    ]);
    expect(prochaineEcheance(echeances, maintenant)?.nom).toBe("a");
  });

  it("follows the real deadlines of the project, each dated", () => {
    const fichier = JSON.parse(readFileSync("scripts/controle/echeances.json", "utf8")) as {
      echeances: { genre: string; nom: string; fin: string | null }[];
    };
    for (const e of fichier.echeances) {
      expect(["jeton", "domaine", "node", "source", "vie-privee"]).toContain(e.genre);
      if (e.fin !== null) expect(e.fin).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(fichier.echeances.some((e) => e.genre === "node" && e.fin === "2029-04-30")).toBe(true);
    // The clock's token and the copy of IPtoASN read by hand (L, 02/12/2026).
    expect(fichier.echeances.some((e) => e.genre === "jeton" && e.fin === "2027-03-01")).toBe(true);
    expect(fichier.echeances.some((e) => e.genre === "source" && e.fin === "2027-02-08")).toBe(true);
    // The yearly erasure the privacy page promises (chantier 7, J.4).
    expect(fichier.echeances.some((e) => e.genre === "vie-privee" && e.fin === "2027-11-02")).toBe(true);
  });

  it("warns of a source read by hand 30 days before, like a token", () => {
    const echeances = [
      { genre: "source", nom: "s", fin: "2027-01-31" }, // 59: its 30 days begin before the next check
      { genre: "source", nom: "t", fin: "2027-02-04" }, // 63: not yet
    ];
    expect(alertesEcheances(echeances, maintenant).map((e) => [e.nom, e.jours])).toEqual([["s", 59]]);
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

  it("writes a bulletin every month, short when all is well, with the gesture when something waits", () => {
    const bien = bulletin({
      derniereCollecte: "2026-12-02T16:00:00Z",
      dernierDeploiement: "2026-11-30T20:00:00Z",
      prochaine: { genre: "jeton", nom: "le jeton Cloudflare du DNS", fin: "2027-02-26" },
      points: [],
    });
    expect(bien.objet).toBe("Sovermap va bien");
    expect(bien.corps).toContain("Dernière collecte : 02/12/2026. Dernier déploiement : 30/11/2026.");
    expect(bien.corps).toContain("prochaine échéance : le jeton Cloudflare du DNS, le 26/02/2027");
    const mal = bulletin({
      derniereCollecte: null,
      dernierDeploiement: null,
      prochaine: null,
      points: [`x : ${geste(7)}`],
    });
    expect(mal.objet).toBe("1 point à regarder");
    expect(mal.corps).toContain("Dans ta session de travail du dépôt, écris : regarde l'issue n° 7.");
    expect(mal.corps).toContain("Dernière collecte : aucune publiée.");
  });
});

// C.3 of chantier 4: a failure explained and repaired no longer rings for a month, and none is ever hidden.
const execution = (workflow: number, nom: string, conclusion: string | null, creee: string) => ({
  workflow_id: workflow,
  name: nom,
  conclusion,
  created_at: creee,
});

describe("the red runs of the month (C.3)", () => {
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

  it("sends one bulletin a month: the second run of a month, whoever started it, says nothing", () => {
    const decembre = new Date("2026-12-03T20:37:00Z");
    // The start by the clock on 02/12 (21:15 UTC) ended well; the late run of GitHub, the next day, must not repeat it.
    expect(bulletinDejaEnvoye([{ created_at: "2026-12-02T21:15:09Z" }], decembre)).toBe(true);
    // The last month's bulletin never silences this month's, and a run that began after this one does not either.
    expect(bulletinDejaEnvoye([{ created_at: "2026-11-02T20:23:00Z" }], decembre)).toBe(false);
    expect(bulletinDejaEnvoye([{ created_at: "2026-12-03T21:00:00Z" }], decembre)).toBe(false);
    expect(bulletinDejaEnvoye([], decembre)).toBe(false);
  });
});

describe("the security and size thresholds of the daily check (chantier 6, B.3 and B.6)", () => {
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

  it("keeps « Sovermap va bien » with the monthly reminder, never counted as a point to look at", () => {
    const rappel = "les quotas : écris : fais le point des quotas.";
    const base = { derniereCollecte: "2026-12-01T05:00:00Z", dernierDeploiement: "2026-12-01T06:00:00Z", prochaine: null };
    const bien = bulletin({ ...base, points: [], rappels: [rappel] });
    expect(bien.objet).toBe("Sovermap va bien");
    expect(bien.corps).toContain("Rien à faire.");
    expect(bien.corps).toContain(rappel);
    const un = bulletin({ ...base, points: ["un point"], rappels: [rappel] });
    expect(un.objet).toBe("1 point à regarder");
    expect(un.corps).toContain(rappel);
    expect(bulletin({ ...base, points: [] }).corps).not.toContain("Chaque mois");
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
    expect(GESTE_QUOTA).toContain("applique l'urgence du quota");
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
    expect(new Set(Object.values(TITRES)).size).toBe(Object.values(TITRES).length);
    const script = readFileSync("scripts/controle/controle.mjs", "utf8");
    const debut = script.indexOf('case "quotidien":');
    const quotidien = script.slice(debut, script.indexOf("break;", debut));
    for (const ligne of [
      'await controle("taille", tailleDuDepot);',
      'await controle("cache", cacheDesActions);',
      'await controle("sécurité de Next.js et de React", securite);',
    ]) {
      expect(quotidien).toContain(ligne);
    }
  });
});

describe("what the collection runs on (chantier 6, B.6)", () => {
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
    // The same list is in the workflow's step and in Dependabot's group.
    const flux = readFileSync(".github/workflows/fusion-dependabot.yml", "utf8");
    const groupe = readFileSync(".github/dependabot.yml", "utf8");
    for (const p of PAQUETS_DE_LA_COLLECTE) {
      expect(flux, p).toContain(p);
      expect(groupe, p).toContain(`"${p}"`);
    }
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

  it("tells a Dependabot branch for those packages from another, and says why the merge waits", () => {
    expect(touchePipeline("dependabot/npm_and_yarn/tsx-4.24.0")).toBe(true);
    expect(touchePipeline("dependabot/npm_and_yarn/esbuild-0.28.3")).toBe(true);
    expect(touchePipeline("dependabot/npm_and_yarn/@esbuild/linux-x64-0.28.3")).toBe(true);
    expect(touchePipeline("dependabot/npm_and_yarn/collecte-1a2b3c")).toBe(true);
    expect(touchePipeline("dependabot/npm_and_yarn/tsx-extra-1.0.0")).toBe(true); // a prefix: the careful reading
    expect(touchePipeline("dependabot/npm_and_yarn/npm-9f8e7d")).toBe(false);
    expect(touchePipeline("dependabot/npm_and_yarn/next-16.5.1")).toBe(false);
    const attente = alertesDependabot(
      [
        pr(
          7,
          "chore(deps): bump tsx from 4.23.15 to 4.24.0",
          "dependabot/npm_and_yarn/tsx-4.24.0",
          "2026-12-02T10:00:00Z",
        ),
      ],
      maintenant,
      true,
    );
    expect(attente[0]?.raisons.join(" ")).toContain("essai réel (règle 0.5)");
    const autre = alertesDependabot(
      [pr(8, "chore(deps): bump x from 1.0.0 to 1.0.1", "dependabot/npm_and_yarn/x-1.0.1", "2026-12-02T10:00:00Z")],
      maintenant,
      true,
    );
    expect(autre[0]?.raisons.join(" ")).toContain("sa fusion automatique est éteinte");
  });
});
