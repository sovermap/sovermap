// The checks' script itself (scripts/controle/controle.mjs), run in a child process against a made-up GitHub: its
// fetch is replaced by a module preloaded with --import, which answers from a scenario and writes down every call. No
// network, no real token. The fresh review of chantier 3 asked for it: the mode « entretien » once fell into the
// deployment's branch.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { moisArchive, WORKFLOWS_PLANIFIES } from "../scripts/controle/regles.mjs";

const DOSSIER = mkdtempSync(path.join(tmpdir(), "controle-script-"));
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

// Like GitHub, it refuses a comment on a locked issue, even from an app with « issues: write » (community discussion
// 25230; the second fresh review): our issues are locked, so the script must unlock them for its word.
const FAUX_GITHUB = `
import { appendFileSync, readFileSync } from "node:fs";
const scenario = JSON.parse(readFileSync(process.env.SCENARIO, "utf8"));
const verrous = new Map((scenario.issues ?? []).map((i) => [i.number, i.locked === true]));
// A scenario may set the clock (« horloge »): the deadlines of echeances.json are real, so a case that needs a quiet
// month must not depend on the day the tests run.
if (scenario.horloge) {
  const fixe = Date.parse(scenario.horloge);
  const Vraie = Date;
  globalThis.Date = class extends Vraie {
    constructor(...args) {
      super(...(args.length === 0 ? [fixe] : args));
    }
    static now() {
      return fixe;
    }
  };
}
const reponse = (status, corps) =>
  new Response(corps === null ? null : JSON.stringify(corps), { status, headers: { "content-type": "application/json" } });
const introuvable = () => reponse(404, { message: "Not Found" });
globalThis.fetch = async (adresse, init = {}) => {
  const u = new URL(String(adresse));
  const chemin = u.pathname.replace(/^\\//, "");
  const methode = init.method ?? "GET";
  appendFileSync(process.env.APPELS, JSON.stringify({ hote: u.hostname, methode, chemin, corps: init.body ? JSON.parse(init.body) : null }) + "\\n");
  // Outside GitHub's API: the production's security.txt, when the scenario has one; nothing else (the npm registry).
  if (u.hostname !== "api.github.com") {
    if (chemin === ".well-known/security.txt" && scenario.securityTxt) return new Response(scenario.securityTxt, { status: 200 });
    return introuvable();
  }
  const numero = Number(/^repos\\/exemple\\/depot\\/issues\\/(\\d+)/.exec(chemin)?.[1] ?? 0);
  if (methode === "GET" && chemin === "repos/exemple/depot/issues") {
    if (scenario.panne) return reponse(502, { message: "Bad Gateway" });
    const createur = u.searchParams.get("creator");
    const issues = (scenario.issues ?? [])
      .filter((i) => createur === null || i.user.login === createur)
      .map((i) => ({ ...i, locked: verrous.get(i.number) === true }));
    return reponse(200, u.searchParams.get("page") === "1" ? issues : []);
  }
  if (methode === "GET" && /^repos\\/exemple\\/depot\\/actions\\/workflows\\/[^/]+$/.test(chemin)) {
    const etat = (scenario.workflows ?? {})[chemin.split("/").pop()];
    return etat === undefined ? introuvable() : reponse(200, { state: etat });
  }
  if (methode === "GET" && chemin.endsWith("/comments")) return reponse(200, scenario.commentaires ?? []);
  if (methode === "GET" && chemin === "repos/exemple/depot/pulls") return reponse(200, scenario.prs ?? []);
  if (methode === "GET" && chemin.endsWith("/check-runs")) return reponse(200, { check_runs: scenario.controles ?? [] });
  if (methode === "GET" && chemin === "repos/exemple/depot") return reponse(200, { size: scenario.taille ?? 1024 });
  if (methode === "GET" && chemin === "repos/exemple/depot/actions/runs") {
    // Like GitHub: the branch and the conclusion asked for filter the runs, and total_count counts them.
    const runs = (scenario.executions ?? []).filter(
      (r) =>
        (u.searchParams.get("branch") === null || r.head_branch === u.searchParams.get("branch")) &&
        (u.searchParams.get("status") === null ||
          (u.searchParams.get("status") === "completed" ? r.conclusion != null : r.conclusion === u.searchParams.get("status"))),
    );
    // A hundred a page, like the API (the script reads up to ten pages).
    const page = Number(u.searchParams.get("page") ?? 1);
    return reponse(200, { total_count: runs.length, workflow_runs: runs.slice((page - 1) * 100, page * 100) });
  }
  if (methode === "GET" && chemin === "repos/exemple/depot/actions/workflows/controle-mensuel.yml/runs") {
    return reponse(200, { workflow_runs: scenario.mensuels ?? [] });
  }
  if (methode === "GET" && chemin === "repos/exemple/depot/actions/workflows/deploiement.yml/runs") {
    return reponse(200, { workflow_runs: scenario.deploiements ?? [] });
  }
  if (methode === "GET" && chemin.startsWith("repos/exemple/depot/releases/tags/")) {
    return (scenario.releases ?? []).includes(chemin.split("/").pop()) ? reponse(200, {}) : introuvable();
  }
  if (methode === "GET" && chemin === "repos/exemple/depot/contents/etat.json" && scenario.etat) {
    return reponse(200, { content: Buffer.from(JSON.stringify(scenario.etat)).toString("base64") });
  }
  if (methode === "GET" && chemin === "repos/exemple/depot/actions/cache/usage") {
    return reponse(200, { active_caches_size_in_bytes: scenario.cache ?? 1000000000, active_caches_count: 12 });
  }
  if (methode === "GET" && chemin === "repos/exemple/depot/contents/package.json") {
    const dependencies = scenario.dependances ?? { next: "16.5.0", react: "19.3.1", "react-dom": "19.3.1" };
    return reponse(200, { content: Buffer.from(JSON.stringify({ dependencies })).toString("base64") });
  }
  if (methode === "GET" && chemin === "advisories") {
    appendFileSync(process.env.APPELS, JSON.stringify({ hote: u.hostname, methode, chemin: "advisories?" + u.searchParams.get("affects"), corps: null }) + "\\n");
    return reponse(200, scenario.avis ?? []);
  }
  if (chemin.endsWith("/lock") && (methode === "PUT" || methode === "DELETE")) {
    if (methode === "PUT" && scenario.verrouRefuse) return reponse(500, { message: "Server Error" });
    verrous.set(numero, methode === "PUT");
    return reponse(204, null);
  }
  if (methode === "PUT") return reponse(204, null);
  if (methode === "POST" && chemin.endsWith("/comments")) {
    if (verrous.get(numero) === true) return reponse(403, { message: "Unable to create comment because issue is locked." });
    return reponse(201, {});
  }
  if (methode === "POST" && chemin === "repos/exemple/depot/issues") {
    verrous.set(41, false);
    return reponse(201, { number: 41 });
  }
  if (methode === "POST" || methode === "PATCH") return reponse(200, {});
  return introuvable();
};
`;
const MODULE = path.join(DOSSIER, "faux-github.mjs");
writeFileSync(MODULE, FAUX_GITHUB);

type Appel = { hote: string; methode: string; chemin: string; corps: Record<string, unknown> | null };
let n = 0;

/** Runs the script in a mode against a scenario: its exit code, its calls, and what it wrote for the e-mail. */
function lancer(mode: string, scenario: Record<string, unknown>, env: Record<string, string> = {}) {
  n += 1;
  const fichier = (nom: string) => path.join(DOSSIER, `${n}-${nom}`);
  writeFileSync(fichier("scenario.json"), JSON.stringify(scenario));
  writeFileSync(fichier("appels.jsonl"), "");
  writeFileSync(fichier("sortie.txt"), "");
  const r = spawnSync(
    process.execPath,
    ["--import", pathToFileURL(MODULE).href, "scripts/controle/controle.mjs", mode],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        GH_TOKEN: "jeton-d-essai",
        REPO: "exemple/depot",
        RUN: "7",
        WORKFLOW: "Fraîcheur",
        SCENARIO: fichier("scenario.json"),
        APPELS: fichier("appels.jsonl"),
        GITHUB_OUTPUT: fichier("sortie.txt"),
        GITHUB_STEP_SUMMARY: path.join(DOSSIER, `${n}-resume.md`),
        ...env,
      },
    },
  );
  const appels = readFileSync(fichier("appels.jsonl"), "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Appel);
  return { code: r.status, appels, sortie: readFileSync(fichier("sortie.txt"), "utf8"), erreurs: r.stderr };
}

/** Every scheduled workflow of the repository, active. */
const ACTIFS = Object.fromEntries(WORKFLOWS_PLANIFIES.map((f) => [f, "active"]));
const issue = (numero: number, titre: string, login: string, locked = false) => ({
  number: numero,
  title: titre,
  user: { login },
  comments: 0,
  locked,
});
/** The calls made to one issue, in their order, as « METHOD path-end ». */
const suite = (r: ReturnType<typeof lancer>, numero: number) =>
  r.appels
    .filter((a) => a.chemin.startsWith(`repos/exemple/depot/issues/${numero}`) && a.methode !== "GET")
    .map((a) => `${a.methode} ${a.chemin.replace(`repos/exemple/depot/issues/${numero}`, "") || "/"}`);

// A day when no deadline of echeances.json is near: with the real clock, a deadline coming near opens an issue, so a
// bulletin rightly goes (from 08/12/2026, with the IPtoASN copy, one case turned red and two others proved nothing).
const CALME = "2026-12-03T12:00:00Z";
const JOUR_CALME = Date.parse(CALME);

describe("the checks' script (scripts/controle/controle.mjs)", () => {
  it("« entretien » enables the workflows again, and opens no issue at all when all is well", () => {
    const r = lancer("entretien", { workflows: ACTIFS });
    expect(r.code, r.erreurs).toBe(0);
    expect(r.appels.filter((a) => a.methode === "PUT" && a.chemin.endsWith("/enable"))).toHaveLength(
      WORKFLOWS_PLANIFIES.length,
    );
    expect(r.appels.filter((a) => a.methode === "POST")).toEqual([]);
    expect(r.sortie).toContain("alerte=false");
  });

  it("« entretien » says a workflow GitHub disabled, in a locked issue, with an e-mail", () => {
    const r = lancer("entretien", { workflows: { ...ACTIFS, "copies.yml": "disabled_inactivity" } });
    const creee = r.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(creee?.corps?.["title"]).toBe("Workflow planifié désactivé");
    expect(String(creee?.corps?.["body"])).toContain("Exécution n° 7 (Actions › Fraîcheur).");
    expect(r.appels.some((a) => a.methode === "PUT" && a.chemin === "repos/exemple/depot/issues/41/lock")).toBe(true);
    expect(r.sortie).toContain("alerte=true");
  });

  it("« deploiement » says what failed: Vercel, or probe:prod on the new production", () => {
    const avant = lancer("deploiement", {}, { RESULTAT: "failure", DEPLOYE: "" });
    const apres = lancer("deploiement", {}, { RESULTAT: "failure", DEPLOYE: "true" });
    const texte = (r: ReturnType<typeof lancer>) =>
      String(r.appels.find((a) => a.chemin === "repos/exemple/depot/issues" && a.methode === "POST")?.corps?.["body"]);
    expect(texte(avant)).toContain("la production sert encore le déploiement précédent");
    expect(texte(apres)).toContain("probe:prod la trouve en écart");
    expect(texte(apres)).not.toContain("sert encore le déploiement précédent");
  });

  it("« deploiement » closes its own issue on a success, never a visitor's of the same title", () => {
    const r = lancer(
      "deploiement",
      {
        issues: [issue(5, "Déploiement en échec", "visiteur"), issue(9, "Déploiement en échec", "github-actions[bot]")],
      },
      { RESULTAT: "success", SONDE: "vert" },
    );
    expect(r.appels.filter((a) => a.methode === "PATCH").map((a) => a.chemin)).toEqual([
      "repos/exemple/depot/issues/9",
    ]);
  });

  it("« deploiement » unseen (Vercel's Checkpoint) closes nothing, says so in its own issue, and words the failure's", () => {
    const r = lancer(
      "deploiement",
      { issues: [issue(9, "Déploiement en échec", "github-actions[bot]")] },
      { RESULTAT: "success", DEPLOYE: "true", SONDE: "non-concluant" },
    );
    expect(r.code, r.erreurs).toBe(0);
    // The failure's issue stays open, with a fixed word: the next failure, said as the last one was, is new again.
    expect(suite(r, 9)).toEqual(["POST /comments", "PUT /lock"]);
    const mot = r.appels.find((a) => a.chemin === "repos/exemple/depot/issues/9/comments" && a.methode === "POST");
    expect(String(mot?.corps?.["body"])).toContain("n'a pas pu voir la production");
    const creee = r.appels.find((a) => a.chemin === "repos/exemple/depot/issues" && a.methode === "POST");
    expect(creee?.corps?.["title"]).toBe("Production : contrôle non concluant");
    expect(String(creee?.corps?.["body"])).toContain("Security Checkpoint");
    expect(r.sortie).toContain("alerte=true");
  });

  it("« deploiement » failing again after an unseen success sends its e-mail again (the second review of PR 5)", () => {
    const r = lancer(
      "deploiement",
      {
        issues: [issue(9, "Déploiement en échec", "github-actions[bot]")],
        commentaires: [
          {
            user: { login: "github-actions[bot]" },
            body: "Un déploiement suivant a été fait, mais probe:prod n'a pas pu voir la production : cette issue reste ouverte jusqu'à un contrôle qui la voit.",
          },
        ],
      },
      { RESULTAT: "failure", DEPLOYE: "" },
    );
    expect(suite(r, 9)).toEqual(["POST /comments", "PUT /lock"]);
    expect(r.sortie).toContain("alerte=true");
  });

  it("« deploiement » whose probe said nothing (a broken wiring) is unseen, never green", () => {
    const r = lancer(
      "deploiement",
      { issues: [issue(9, "Déploiement en échec", "github-actions[bot]")] },
      { RESULTAT: "success", DEPLOYE: "true" },
    );
    expect(r.appels.some((a) => a.methode === "PATCH")).toBe(false);
  });

  it("« deploiement » interrupted (its time limit) opens its issue, and the next seen success closes both", () => {
    const coupe = lancer("deploiement", {}, { RESULTAT: "cancelled", DEPLOYE: "" });
    const titre = (r: ReturnType<typeof lancer>) =>
      r.appels.find((a) => a.chemin === "repos/exemple/depot/issues" && a.methode === "POST")?.corps?.["title"];
    expect(titre(coupe)).toBe("Déploiement en échec");
    const vu = lancer(
      "deploiement",
      {
        issues: [
          issue(9, "Déploiement en échec", "github-actions[bot]"),
          issue(10, "Production : contrôle non concluant", "github-actions[bot]"),
        ],
      },
      { RESULTAT: "success", DEPLOYE: "true", SONDE: "vert" },
    );
    expect(vu.appels.filter((a) => a.methode === "PATCH").map((a) => a.chemin)).toEqual([
      "repos/exemple/depot/issues/9",
      "repos/exemple/depot/issues/10",
    ]);
  });

  it("« production » that never ran says the production is unchecked, in red, under its own title, never « rouge »", () => {
    const r = lancer("production", {}, { CODE: "illisible" });
    expect(r.code).toBe(1);
    const creee = r.appels.find((a) => a.methode === "POST");
    expect(creee?.corps?.["title"]).toBe("Production : contrôle impossible");
    expect(String(creee?.corps?.["body"])).toContain("n'a pas pu tourner");
    expect(String(creee?.corps?.["body"])).not.toContain("probe:prod est rouge");
    expect(r.sortie).toContain("objet=Production : contrôle impossible");
  });

  it("a check that cannot finish (GitHub's API down) still sends its e-mail, and ends in red", () => {
    const r = lancer("production", { panne: true }, { CODE: "1", LIGNES: "probe:prod : /qualite répond 200, pas 404" });
    expect(r.code).toBe(1);
    expect(r.sortie).toContain("alerte=true");
    expect(r.sortie).toContain("objet=Un contrôle n'a pas pu se faire jusqu'au bout");
  });

  it("« production » on the Checkpoint opens « contrôle non concluant », and a green probe closes it", () => {
    const defi = lancer("production", {}, { CODE: "3" });
    expect(defi.code, defi.erreurs).toBe(0);
    expect(defi.appels.find((a) => a.methode === "POST")?.corps?.["title"]).toBe("Production : contrôle non concluant");
    const vert = lancer(
      "production",
      { issues: [issue(10, "Production : contrôle non concluant", "github-actions[bot]")] },
      { CODE: "0" },
    );
    expect(vert.appels.filter((a) => a.methode === "PATCH").map((a) => a.chemin)).toEqual([
      "repos/exemple/depot/issues/10",
    ]);
  });

  it("« production » opens its issue when probe:prod is red, ends in red, and keeps only the probe's own lines", () => {
    const r = lancer("production", {}, { CODE: "1", LIGNES: "probe:prod : /qualite répond 200, pas 404\nautre chose" });
    expect(r.code).toBe(1);
    const corps = String(r.appels.find((a) => a.methode === "POST")?.corps?.["body"]);
    expect(corps).toContain("- /qualite répond 200, pas 404");
    expect(corps).not.toContain("autre chose");
  });

  it("unlocks one of our locked issues for its word, then locks it again, and closes it", () => {
    const r = lancer(
      "deploiement",
      { issues: [issue(9, "Déploiement en échec", "github-actions[bot]", true)] },
      { RESULTAT: "success", SONDE: "vert" },
    );
    expect(r.code, r.erreurs).toBe(0);
    expect(suite(r, 9)).toEqual(["DELETE /lock", "POST /comments", "PUT /lock", "PATCH /"]);
  });

  it("tries a lost lock once more, then ends in red: the issue would stay open to anyone's words (G.9)", () => {
    const r = lancer(
      "deploiement",
      { issues: [issue(9, "Déploiement en échec", "github-actions[bot]", true)], verrouRefuse: true },
      { RESULTAT: "success", SONDE: "vert" },
    );
    expect(r.code).toBe(1);
    expect(suite(r, 9)).toEqual(["DELETE /lock", "POST /comments", "PUT /lock", "PUT /lock", "PATCH /"]);
  });

  it("comments a locked issue still open with a new problem, and sends its e-mail", () => {
    const r = lancer(
      "production",
      { issues: [issue(9, "Production : probe:prod rouge", "github-actions[bot]", true)] },
      { CODE: "1", LIGNES: "probe:prod : /qualite répond 200, pas 404" },
    );
    expect(r.code).toBe(1);
    expect(suite(r, 9)).toEqual(["DELETE /lock", "POST /comments", "PUT /lock"]);
    expect(r.sortie).toContain("alerte=true");
  });

  it("« quotidien », when all is well: the workflows enabled again, no issue, no e-mail", () => {
    const r = lancer("quotidien", { workflows: ACTIFS });
    expect(r.code, r.erreurs).toBe(0);
    expect(r.appels.filter((a) => a.methode === "PUT" && a.chemin.endsWith("/enable"))).toHaveLength(
      WORKFLOWS_PLANIFIES.length,
    );
    expect(r.appels.filter((a) => a.methode === "POST")).toEqual([]);
    // No domain yet (DOMAINES empty): no certificate is read.
    expect(r.sortie).toContain("alerte=false");
  });

  it("« quotidien » reads the exact versions of Next.js and React, the Actions cache and the size, and stays silent when all is well", () => {
    const r = lancer("quotidien", { workflows: ACTIFS });
    expect(r.appels.some((a) => a.chemin === "advisories?next@16.5.0,react@19.3.1,react-dom@19.3.1")).toBe(true);
    expect(r.appels.some((a) => a.chemin === "repos/exemple/depot/actions/cache/usage")).toBe(true);
    expect(r.sortie).toContain("alerte=false");
  });

  it("« quotidien » opens an issue, with an e-mail, when an advisory touches Next.js (B.6)", () => {
    const avis = [
      {
        ghsa_id: "GHSA-aaaa-bbbb-cccc",
        severity: "high",
        summary: "Denial of service in a route handler",
        withdrawn_at: null,
        vulnerabilities: [{ first_patched_version: "16.5.9" }],
      },
    ];
    const r = lancer("quotidien", { workflows: ACTIFS, avis });
    const creee = r.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(creee?.corps?.["title"]).toBe("Next.js ou React : une alerte de sécurité");
    expect(String(creee?.corps?.["body"])).toContain("GHSA-aaaa-bbbb-cccc (high) : Denial of service in a route handler ; versions qui corrigent : 16.5.9");
    expect(r.sortie).toContain("alerte=true");
    // A withdrawn advisory says nothing.
    const retire = lancer("quotidien", { workflows: ACTIFS, avis: [{ ...avis[0], withdrawn_at: "2026-12-01T00:00:00Z" }] });
    expect(retire.appels.filter((a) => a.methode === "POST")).toEqual([]);
  });

  it("« quotidien » warns at 7 GB of the Actions cache, and ends in red when the versions cannot be read (B.3)", () => {
    const plein = lancer("quotidien", { workflows: ACTIFS, cache: 7_500_000_000 });
    const creee = plein.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(creee?.corps?.["title"]).toBe("Cache des Actions : il se remplit");
    expect(String(creee?.corps?.["body"])).toContain("dépassé le seuil de 7,0 Go (sa limite chez GitHub : 10,0 Go)");
    // Over 70 %: the e-mail carries the phrase to say in the work session (docs/quotas.md).
    expect(plein.sortie).toContain("alerte=true");
    expect(plein.sortie).toContain("applique l'urgence du quota");
    // No live figure in the sentence: a figure that moves would make each daily comment « new », an e-mail a day.
    expect(String(creee?.corps?.["body"])).not.toContain("7,5");
    const sous = lancer("quotidien", { workflows: ACTIFS, cache: 4_900_000_000 });
    expect(sous.appels.filter((a) => a.methode === "POST")).toEqual([]);
    const illisible = lancer("quotidien", { workflows: ACTIFS, dependances: { next: "latest" } });
    expect(illisible.code).toBe(1);
    expect(illisible.sortie).toContain("alerte=true");
  });

  it("« quotidien » puts a line in an issue over half of a quota, without an e-mail, and mails over 70 % (docs/quotas.md)", () => {
    // The cache: 6.9 GB of 10 GB is over half and under 70 %: the issue opens, silently.
    const moitie = lancer("quotidien", { workflows: ACTIFS, cache: 6_900_000_000 });
    const ouverte = moitie.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(ouverte?.corps?.["title"]).toBe("Cache des Actions : il se remplit");
    expect(String(ouverte?.corps?.["body"])).toContain("dépassé la moitié");
    expect(moitie.sortie).toContain("alerte=false");
    // The repository: 600 MB of the 1 GB mark is over half, 800 MB is over 70 %.
    const depotMoitie = lancer("quotidien", { workflows: ACTIFS, taille: 585_938 });
    const d1 = depotMoitie.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(d1?.corps?.["title"]).toBe("La branche donnees grossit");
    expect(depotMoitie.sortie).toContain("alerte=false");
    const depotPlein = lancer("quotidien", { workflows: ACTIFS, taille: 781_250 });
    expect(depotPlein.sortie).toContain("alerte=true");
    expect(depotPlein.sortie).toContain("applique l'urgence du quota");
    // Under half: nothing.
    const calme = lancer("quotidien", { workflows: ACTIFS, taille: 400_000 });
    expect(calme.appels.filter((a) => a.methode === "POST")).toEqual([]);
  });

  it("« quotidien » says a pull request of Dependabot whose CI is red, in a new issue, with an e-mail", () => {
    const pr = {
      number: 12,
      title: "chore(deps-dev): bump vitest from 5.1.2 to 5.1.3",
      user: { login: "dependabot[bot]" },
      head: { sha: "a".repeat(40), ref: "dependabot/npm_and_yarn/vitest-5.1.3" },
      created_at: new Date().toISOString(),
      auto_merge: null,
    };
    const r = lancer("quotidien", { workflows: ACTIFS, prs: [pr], controles: [{ conclusion: "failure" }] });
    const creee = r.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(creee?.corps?.["title"]).toBe("Dependabot : une mise à jour attend");
    expect(String(creee?.corps?.["body"])).toContain("1 contrôle(s) en échec");
    expect(r.sortie).toContain("alerte=true");
  });

  it("« quotidien » mails when a silent line of an issue reaches 70 %, and closes the issue under half (docs/quotas.md)", () => {
    // The issue of the repository was opened silently at 50 %; the repository now holds 800 MB: the alert is new.
    const monte = lancer("quotidien", {
      workflows: ACTIFS,
      taille: 781_250,
      issues: [issue(13, "La branche donnees grossit", "github-actions[bot]")],
    });
    expect(monte.sortie).toContain("alerte=true");
    expect(monte.sortie).toContain("applique l'urgence du quota");
    expect(suite(monte, 13).length).toBeGreaterThan(0);
    // The repository went back under half: the issue is closed, with a word.
    const baisse = lancer("quotidien", {
      workflows: ACTIFS,
      taille: 400_000,
      issues: [issue(13, "La branche donnees grossit", "github-actions[bot]")],
    });
    expect(baisse.appels.some((a) => a.methode === "PATCH" && a.chemin.endsWith("/issues/13"))).toBe(true);
    expect(baisse.sortie).toContain("alerte=false");
  });

  it("« quotidien » fails on a size it cannot read, and never closes the issue on a « NaN »", () => {
    const illisible = lancer("quotidien", {
      workflows: ACTIFS,
      // The scenario goes through JSON (a NaN would become 1 MB): a word stands for a size that cannot be read.
      taille: "illisible" as unknown as number,
      issues: [issue(13, "La branche donnees grossit", "github-actions[bot]")],
    });
    expect(illisible.appels.some((a) => a.methode === "PATCH" && a.chemin.endsWith("/issues/13"))).toBe(false);
  });

  it("« mensuel » reminds, every month, to say « fais le point des quotas » (Vercel's usage is read by hand)", () => {
    const expires = new Date(Date.now() + 355 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const r = lancer("mensuel", {
      workflows: ACTIFS,
      securityTxt: `Preferred-Languages: fr, en\nExpires: ${expires}\n`,
      releases: [`donnees-${moisArchive(new Date())}`],
      etat: { collecte: { fin: "2026-11-28T16:06:00Z" } },
    });
    expect(r.code, r.erreurs).toBe(0);
    expect(r.sortie).toContain("fais le point des quotas");
    expect(r.sortie).toContain("alerte=true");
  });

  it("« mensuel » always writes its bulletin: « Sovermap va bien » when nothing waits", () => {
    const expires = new Date(Date.now() + 355 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const r = lancer("mensuel", {
      workflows: ACTIFS,
      securityTxt: `Preferred-Languages: fr, en\nExpires: ${expires}\n`,
      releases: [`donnees-${moisArchive(new Date())}`],
      etat: { collecte: { fin: "2026-11-28T16:06:00Z" } },
    });
    expect(r.code, r.erreurs).toBe(0);
    expect(r.sortie).toContain("alerte=true");
    // Today's deadlines may or may not be near (echeances.json, the real clock): the bulletin is written either way.
    expect(r.sortie).toMatch(/objet=(Sovermap va bien|\d+ points? à regarder)/);
    expect(r.sortie).toContain("Dernière collecte : 28/11/2026.");
    // The npm registry is asked, never written to; no deployment is started: security.txt, built with +360 days, says
    // the last one is 5 days old.
    expect(r.appels.filter((a) => a.hote !== "api.github.com").every((a) => a.methode === "GET")).toBe(true);
    expect(r.appels.some((a) => a.chemin.endsWith("/dispatches"))).toBe(false);
  });

  it("« mensuel » sends no second bulletin in a month (C.3): the checks run, the e-mail does not go", () => {
    const expires = new Date(JOUR_CALME + 355 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const r = lancer("mensuel", {
      horloge: CALME,
      workflows: ACTIFS,
      securityTxt: `Preferred-Languages: fr, en\nExpires: ${expires}\n`,
      releases: [`donnees-${moisArchive(new Date(JOUR_CALME))}`],
      etat: { collecte: { fin: "2026-11-28T16:06:00Z" } },
      // A run of the monthly check that ended well a second ago, this month: its bulletin went.
      mensuels: [{ id: 1, created_at: new Date(JOUR_CALME - 1000).toISOString() }],
    });
    expect(r.code, r.erreurs).toBe(0);
    expect(r.appels.filter((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues")).toEqual([]);
    expect(r.sortie).toContain("alerte=false");
    expect(r.sortie).not.toContain("objet=Sovermap");
  });

  it("« mensuel » still writes a second bulletin of the month when a point no issue carries exists (the review)", () => {
    const expires = new Date(JOUR_CALME + 355 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const r = lancer("mensuel", {
      horloge: CALME,
      workflows: ACTIFS,
      securityTxt: `Preferred-Languages: fr, en\nExpires: ${expires}\n`,
      releases: [`donnees-${moisArchive(new Date(JOUR_CALME))}`],
      etat: { collecte: { fin: "2026-11-28T16:06:00Z" } },
      mensuels: [{ id: 1, created_at: new Date(JOUR_CALME - 1000).toISOString() }],
      // A workflow of main whose last run is red: a point no issue carries.
      executions: [
        { workflow_id: 2, name: "CI", event: "push", head_branch: "main", head_repository: { full_name: "exemple/depot" }, conclusion: "failure", created_at: "2026-12-02T10:00:00Z" },
      ],
    });
    expect(r.code, r.erreurs).toBe(0);
    expect(r.sortie).toContain("alerte=true");
    // No deadline issue: what sends this bulletin is only what the case is about.
    expect(r.appels.filter((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues")).toEqual([]);
    expect(r.sortie).toContain("1 workflow(s) dont la dernière exécution est en échec (« CI »)");
  });

  it("« mensuel » counts this run's own earlier bulletin out: a run is never its own « second » (GITHUB_RUN_ID)", () => {
    const expires = new Date(JOUR_CALME + 355 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const r = lancer(
      "mensuel",
      {
        horloge: CALME,
        workflows: ACTIFS,
        securityTxt: `Preferred-Languages: fr, en\nExpires: ${expires}\n`,
        releases: [`donnees-${moisArchive(new Date(JOUR_CALME))}`],
        etat: { collecte: { fin: "2026-11-28T16:06:00Z" } },
        mensuels: [{ id: 77, created_at: new Date(JOUR_CALME - 1000).toISOString() }],
      },
      { GITHUB_RUN_ID: "77" },
    );
    expect(r.code, r.erreurs).toBe(0);
    expect(r.sortie).toContain("alerte=true");
    // No deadline issue: what sends this bulletin is only what the case is about.
    expect(r.appels.filter((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues")).toEqual([]);
  });

  it("« mensuel » reads past the first page of runs, ignores a fork's and a run of unknown origin, and says a cut list", () => {
    const expires = new Date(Date.now() + 355 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const depot = { full_name: "exemple/depot" };
    const vert = (i: number) => ({ workflow_id: 1000 + i, name: `W${i}`, event: "push", head_branch: "main", head_repository: depot, conclusion: "success", created_at: "2026-12-01T10:00:00Z" });
    // 150 green runs of 150 workflows, then, on the SECOND page, a workflow whose last run is red; a fork's run and a run
    // without origin both « repair » it later, and must repair nothing.
    const executions = [
      ...Array.from({ length: 100 }, (_, i) => vert(i)),
      { workflow_id: 2, name: "CI", event: "push", head_branch: "main", head_repository: depot, conclusion: "timed_out", created_at: "2026-12-02T10:00:00Z" },
      { workflow_id: 2, name: "CI", event: "pull_request_target", head_branch: "main", head_repository: { full_name: "autre/depot" }, conclusion: "success", created_at: "2026-12-05T10:00:00Z" },
      { workflow_id: 2, name: "CI", event: "dynamic", head_branch: "main", conclusion: "success", created_at: "2026-12-06T10:00:00Z" },
    ];
    const r = lancer("mensuel", {
      workflows: ACTIFS,
      securityTxt: `Preferred-Languages: fr, en\nExpires: ${expires}\n`,
      releases: [`donnees-${moisArchive(new Date())}`],
      etat: { collecte: { fin: "2026-11-28T16:06:00Z" } },
      executions,
    });
    expect(r.code, r.erreurs).toBe(0);
    expect(r.sortie).toContain("1 workflow(s) dont la dernière exécution est en échec (« CI »)");
    expect(r.sortie).not.toContain("1 000 exécutions");
    // A tenth page that is full: the list is cut, and a point says it.
    const mille = Array.from({ length: 1000 }, (_, i) => vert(i));
    const coupee = lancer("mensuel", {
      workflows: ACTIFS,
      securityTxt: `Preferred-Languages: fr, en\nExpires: ${expires}\n`,
      releases: [`donnees-${moisArchive(new Date())}`],
      etat: { collecte: { fin: "2026-11-28T16:06:00Z" } },
      executions: mille,
    });
    expect(coupee.code, coupee.erreurs).toBe(0);
    expect(coupee.sortie).toContain("plus de 1 000 exécutions depuis un mois");
  });

  it("« mensuel » starts a deployment after 25 days, closes an archive's issue once it exists, counts the red runs", () => {
    // security.txt expires in 330 days: it was built 30 days ago (+360), more than the 25 days allowed.
    const expires = new Date(Date.now() + 330 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const r = lancer("mensuel", {
      workflows: ACTIFS,
      securityTxt: `Expires: ${expires}\n`,
      releases: [`donnees-${moisArchive(new Date())}`],
      issues: [
        issue(12, "Archive du mois absente", "github-actions[bot]"),
        issue(13, "La branche donnees grossit", "github-actions[bot]"),
        issue(14, "Un essai du robot", "sovermap[bot]"),
      ],
      executions: [
        // « Collecte » failed, then was repaired by a later run: no point. « CI » timed out and was never repaired.
        { workflow_id: 1, name: "Collecte", event: "schedule", head_branch: "main", head_repository: { full_name: "exemple/depot" }, conclusion: "failure", created_at: "2026-12-03T02:16:00Z" },
        { workflow_id: 1, name: "Collecte", event: "schedule", head_branch: "main", head_repository: { full_name: "exemple/depot" }, conclusion: "success", created_at: "2026-12-04T04:17:00Z" },
        { workflow_id: 2, name: "CI", event: "push", head_branch: "main", head_repository: { full_name: "exemple/depot" }, conclusion: "timed_out", created_at: "2026-12-02T10:00:00Z" },
        // A fork's pull request from a branch it named « main » (a green run of the same workflow, later): it repairs nothing.
        { workflow_id: 2, name: "CI", event: "pull_request", head_branch: "main", head_repository: { full_name: "autre/depot" }, conclusion: "success", created_at: "2026-12-05T10:00:00Z" },
        { workflow_id: 3, name: "Essai", event: "pull_request", head_branch: "feat/essai", head_repository: { full_name: "exemple/depot" }, conclusion: "failure", created_at: "2026-12-04T10:00:00Z" },
      ],
      etat: { collecte: { fin: "2026-11-28T16:06:00Z" } },
    });
    expect(r.code, r.erreurs).toBe(0);
    expect(
      r.appels.some((a) => a.methode === "POST" && a.chemin.endsWith("/actions/workflows/deploiement.yml/dispatches")),
    ).toBe(true);
    expect(suite(r, 12)).toContain("PATCH /");
    // The repository is under 800 MB: its issue closes on its own.
    expect(suite(r, 13)).toContain("PATCH /");
    // The workflows of main whose last run ended in red (C.3): « CI » only; « Collecte » was repaired, and a pull
    // request's trial is never counted.
    expect(r.sortie).toContain("1 workflow(s) dont la dernière exécution est en échec (« CI »)");
    expect(r.sortie).not.toContain("Collecte");
    expect(r.sortie).not.toContain("Essai");
    // The robot's own issue is no visitor's.
    expect(r.sortie).not.toContain("ouverte(s) par des visiteurs");
  });

  it("« mensuel » keeps an archive's issue open while a month it names still misses its archive", () => {
    const expires = new Date(Date.now() + 355 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const r = lancer("mensuel", {
      workflows: ACTIFS,
      securityTxt: `Expires: ${expires}\n`,
      releases: [`donnees-${moisArchive(new Date())}`],
      issues: [
        {
          ...issue(12, "Archive du mois absente", "github-actions[bot]"),
          // An older month than the one the check looks for today (moisArchive): its archive still misses.
          body: "L'archive du mois 2025-01 (Release « donnees-2025-01 ») n'existe pas.",
        },
      ],
      etat: { collecte: { fin: "2026-11-28T16:06:00Z" } },
    });
    expect(r.code, r.erreurs).toBe(0);
    expect(suite(r, 12)).not.toContain("PATCH /");
  });

  it("« mensuel » never starts a second deployment while one runs (a late start, with the clock)", () => {
    const expires = new Date(Date.now() + 330 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const r = lancer("mensuel", {
      workflows: ACTIFS,
      securityTxt: `Expires: ${expires}\n`,
      releases: [`donnees-${moisArchive(new Date())}`],
      deploiements: [{ status: "in_progress", conclusion: null }],
      etat: { collecte: { fin: "2026-11-28T16:06:00Z" } },
    });
    expect(r.code, r.erreurs).toBe(0);
    expect(r.appels.some((a) => a.methode === "GET" && a.chemin.endsWith("/deploiement.yml/runs"))).toBe(true);
    expect(r.appels.some((a) => a.chemin.endsWith("/deploiement.yml/dispatches"))).toBe(false);
  });

  it("an issue of the same title opened by a visitor never silences an alert", () => {
    const r = lancer("production", { issues: [issue(5, "Production : probe:prod rouge", "visiteur")] }, { CODE: "1" });
    expect(r.appels.filter((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues")).toHaveLength(1);
    expect(r.appels.some((a) => a.chemin.startsWith("repos/exemple/depot/issues/5"))).toBe(false);
    expect(r.sortie).toContain("alerte=true");
  });
});
