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
// The answers of the registry and of Vercel, one after the other (the last one repeats): { statut, corps }, { statut,
// texte } for an answer that is no JSON, or { delai: true } for a read that hits its time limit.
const suites = { rdap: [...(scenario.rdapReponses ?? [])], vercel: [...(scenario.vercelReponses ?? [])] };
const repondre = (nom) => {
  const r = suites[nom].length > 1 ? suites[nom].shift() : suites[nom][0];
  if (r.delai) throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
  if (r.texte !== undefined) return new Response(r.texte, { status: r.statut });
  return reponse(r.statut, r.corps ?? null);
};
// A quiet registry by default: the domain ends in 300 days.
const rdapCalme = { events: [{ eventAction: "expiration", eventDate: new Date(Date.now() + 300 * 86400000).toISOString() }] };
globalThis.fetch = async (adresse, init = {}) => {
  const u = new URL(String(adresse));
  const chemin = u.pathname.replace(/^\\//, "");
  const methode = init.method ?? "GET";
  appendFileSync(process.env.APPELS, JSON.stringify({ hote: u.hostname, methode, chemin, corps: init.body ? JSON.parse(init.body) : null, signal: init.signal !== undefined, jeton: init.headers?.Authorization === "Bearer jeton-vercel-d-essai" }) + "\\n");
  // Outside GitHub's API: the production's security.txt, the production's answer and the registry's, when the scenario
  // has them; nothing else (the npm registry).
  if (u.hostname !== "api.github.com") {
    if (chemin === ".well-known/security.txt" && scenario.securityTxt) return new Response(scenario.securityTxt, { status: 200 });
    if (u.hostname === "rdap.verisign.com") {
      return suites.rdap.length > 0 ? repondre("rdap") : reponse(200, scenario.rdap ?? rdapCalme);
    }
    // Vercel's metadata of the token: without an end by default.
    if (u.hostname === "api.vercel.com") {
      return suites.vercel.length > 0 ? repondre("vercel") : reponse(200, scenario.vercel ?? { token: { id: "t", name: "deploiement" } });
    }
    if (u.hostname === "sovermap.com" && chemin === "" && scenario.production) {
      return new Response("", { status: scenario.production.statut, headers: scenario.production.entetes ?? {} });
    }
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
  if (methode === "GET" && chemin === "repos/exemple/depot/actions/caches") {
    if (scenario.cachesIllisibles) return reponse(500, { message: "Server Error" });
    return reponse(200, { total_count: (scenario.caches ?? []).length, actions_caches: scenario.caches ?? [] });
  }
  if (methode === "DELETE" && /^repos\\/exemple\\/depot\\/actions\\/caches\\/\\d+$/.test(chemin)) return reponse(204, null);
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

type Appel = {
  hote: string;
  methode: string;
  chemin: string;
  corps: Record<string, unknown> | null;
  signal: boolean;
  jeton: boolean;
};
let n = 0;
/** The token of Vercel the runs hold: it must appear nowhere (not in a line, an issue, an e-mail, a summary). */
const JETON_VERCEL = "jeton-vercel-d-essai";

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
        VERCEL_TOKEN: JETON_VERCEL,
        ...env,
      },
    },
  );
  const appels = readFileSync(fichier("appels.jsonl"), "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Appel);
  const resume = readFileSync(path.join(DOSSIER, `${n}-resume.md`), "utf8");
  return {
    code: r.status,
    appels,
    sortie: readFileSync(fichier("sortie.txt"), "utf8"),
    erreurs: r.stderr,
    stdout: r.stdout,
    resume,
  };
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
/** The body of the monthly issue « Contrôle mensuel : points ouverts », or an empty text when the run opened none. */
const pointsDuMois = (r: ReturnType<typeof lancer>) =>
  String(
    r.appels.find(
      (a) =>
        a.methode === "POST" &&
        a.chemin === "repos/exemple/depot/issues" &&
        a.corps?.["title"] === "Contrôle mensuel : points ouverts",
    )?.corps?.["body"] ?? "",
  );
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

  it("« entretien » enables again a workflow GitHub disabled, says so in a locked issue, and writes no e-mail", () => {
    const r = lancer("entretien", { workflows: { ...ACTIFS, "copies.yml": "disabled_inactivity" } });
    const creee = r.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(creee?.corps?.["title"]).toBe("Workflow planifié désactivé");
    expect(String(creee?.corps?.["body"])).toContain("Exécution n° 7 (Actions › Fraîcheur).");
    expect(r.appels.some((a) => a.methode === "PUT" && a.chemin === "repos/exemple/depot/issues/41/lock")).toBe(true);
    // Enabled again by the robot: nothing is left for the owner to do.
    expect(r.appels.some((a) => a.methode === "PUT" && a.chemin.endsWith("/workflows/copies.yml/enable"))).toBe(true);
    expect(r.sortie).toContain("alerte=false");
  });

  it("« deploiement » says what failed: Vercel, or probe:prod on the new production", () => {
    const avant = lancer("deploiement", {}, { RESULTAT: "failure", DEPLOYE: "" });
    const apres = lancer("deploiement", {}, { RESULTAT: "failure", DEPLOYE: "true" });
    const texte = (r: ReturnType<typeof lancer>) =>
      String(r.appels.find((a) => a.chemin === "repos/exemple/depot/issues" && a.methode === "POST")?.corps?.["body"]);
    expect(texte(avant)).toContain("la production sert encore le déploiement précédent");
    expect(texte(avant)).toContain("Le robot réessaie");
    expect(texte(apres)).toContain("probe:prod la trouve en écart");
    expect(texte(apres)).not.toContain("sert encore le déploiement précédent");
    // The words say facts: no session, no number to look at, no gesture to copy.
    for (const t of [texte(avant), texte(apres)]) expect(t).not.toMatch(/session|Edge|I\.4|regarde|écris/i);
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
    expect(String(creee?.corps?.["body"])).not.toMatch(/Edge|session|regarde|écris/i);
    expect(r.sortie).toContain("alerte=false");
  });

  it("« deploiement » failing again after an unseen success is a new comment of its issue, with no e-mail (the second review of PR 5)", () => {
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
    expect(r.sortie).toContain("alerte=false");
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
    expect(r.sortie).toContain("alerte=false");
  });

  it("a check that cannot finish (GitHub's API down) ends in red, with no e-mail: the next run does it again", () => {
    const r = lancer("production", { panne: true }, { CODE: "1", LIGNES: "probe:prod : /qualite répond 200, pas 404" });
    expect(r.code).toBe(1);
    expect(r.sortie).toContain("alerte=false");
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

  it("comments a locked issue still open with a new problem, and writes no e-mail", () => {
    const r = lancer(
      "production",
      { issues: [issue(9, "Production : probe:prod rouge", "github-actions[bot]", true)] },
      { CODE: "1", LIGNES: "probe:prod : /qualite répond 200, pas 404" },
    );
    expect(r.code).toBe(1);
    expect(suite(r, 9)).toEqual(["DELETE /lock", "POST /comments", "PUT /lock"]);
    expect(r.sortie).toContain("alerte=false");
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

  it("« quotidien » opens an issue, with no e-mail, when an advisory touches Next.js, and says Dependabot proposes the fix (B.6)", () => {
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
    expect(String(creee?.corps?.["body"])).toContain(
      "GHSA-aaaa-bbbb-cccc (high) : Denial of service in a route handler ; versions qui corrigent : 16.5.9",
    );
    expect(String(creee?.corps?.["body"])).toContain("Dependabot propose la version qui corrige");
    expect(String(creee?.corps?.["body"])).not.toMatch(/session|propriétaire|regarde/i);
    expect(r.sortie).toContain("alerte=false");
    // A withdrawn advisory says nothing.
    const retire = lancer("quotidien", {
      workflows: ACTIFS,
      avis: [{ ...avis[0], withdrawn_at: "2026-12-01T00:00:00Z" }],
    });
    expect(retire.appels.filter((a) => a.methode === "POST")).toEqual([]);
  });

  it("« quotidien » deletes npm's caches over 7 GB of the Actions cache, never a marker of the collection, and says so (B.3)", () => {
    const go = 1_000_000_000;
    const caches = [
      { id: 1, key: "node-cache-Linux-x64-npm-aaa", size_in_bytes: 2 * go, last_accessed_at: "2026-12-10T00:00:00Z" },
      { id: 2, key: "collecte-temoin-2026-12-18", size_in_bytes: 3 * go, last_accessed_at: "2026-11-01T00:00:00Z" },
      { id: 3, key: "node-cache-Linux-x64-npm-bbb", size_in_bytes: 1 * go, last_accessed_at: "2026-11-20T00:00:00Z" },
      { id: 4, key: "knot-resolver-1.2.3", size_in_bytes: 1 * go, last_accessed_at: "2026-11-01T00:00:00Z" },
    ];
    const plein = lancer("quotidien", { workflows: ACTIFS, cache: 7_500_000_000, caches });
    const creee = plein.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(creee?.corps?.["title"]).toBe("Cache des Actions : il se remplit");
    expect(String(creee?.corps?.["body"])).toContain("dépassé le seuil de 7,0 Go (sa limite chez GitHub : 10,0 Go)");
    // The robot deletes npm's caches, the least recently read first, until it is back under half: 7.5 - 1 - 2 = 4.5 GB.
    expect(plein.appels.filter((a) => a.methode === "DELETE").map((a) => a.chemin)).toEqual([
      "repos/exemple/depot/actions/caches/3",
      "repos/exemple/depot/actions/caches/1",
    ]);
    expect(String(creee?.corps?.["body"])).toContain("Le robot a supprimé 2 cache(s) de paquets npm");
    // No e-mail, no phrase to say: nobody can do more than the robot did.
    expect(plein.sortie).toContain("alerte=false");
    expect(String(creee?.corps?.["body"])).not.toMatch(/session|urgence du quota|regarde/i);
    // No live figure in the sentence: a figure that moves would make each daily comment « new ».
    expect(String(creee?.corps?.["body"])).not.toContain("7,5");
    // Nothing disposable: nothing deleted, and the issue says so.
    const rien = lancer("quotidien", { workflows: ACTIFS, cache: 7_500_000_000, caches: [caches[1], caches[3]] });
    expect(rien.appels.filter((a) => a.methode === "DELETE")).toEqual([]);
    expect(
      String(rien.appels.find((a) => a.methode === "POST" && a.chemin.endsWith("/issues"))?.corps?.["body"]),
    ).toContain("aucun cache de paquets npm à supprimer");
    // A list of caches that cannot be read: the issue opens all the same, and the check stays green.
    const muet = lancer("quotidien", { workflows: ACTIFS, cache: 7_500_000_000, cachesIllisibles: true });
    expect(muet.code, muet.erreurs).toBe(0);
    expect(
      String(muet.appels.find((a) => a.methode === "POST" && a.chemin.endsWith("/issues"))?.corps?.["body"]),
    ).toContain("n'a pas pu lire la liste des caches");
    const sous = lancer("quotidien", { workflows: ACTIFS, cache: 4_900_000_000 });
    expect(sous.appels.filter((a) => a.methode === "POST")).toEqual([]);
    expect(sous.appels.filter((a) => a.methode === "DELETE")).toEqual([]);
    // Versions that cannot be read: the run ends in red, with no e-mail.
    const illisible = lancer("quotidien", { workflows: ACTIFS, dependances: { next: "latest" } });
    expect(illisible.code).toBe(1);
    expect(illisible.sortie).toContain("alerte=false");
  });

  it("« quotidien » puts a line in an issue over half of a quota and over 70 %, and never writes an e-mail (docs/quotas.md)", () => {
    // The cache: 6.9 GB of 10 GB is over half and under 70 %: the issue opens, silently.
    const moitie = lancer("quotidien", { workflows: ACTIFS, cache: 6_900_000_000 });
    const ouverte = moitie.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(ouverte?.corps?.["title"]).toBe("Cache des Actions : il se remplit");
    expect(String(ouverte?.corps?.["body"])).toContain("dépassé la moitié");
    expect(moitie.appels.filter((a) => a.methode === "DELETE")).toEqual([]);
    expect(moitie.sortie).toContain("alerte=false");
    // The repository: 600 MB of the 1 GB mark is over half, 800 MB is over 70 %.
    const depotMoitie = lancer("quotidien", { workflows: ACTIFS, taille: 585_938 });
    const d1 = depotMoitie.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(d1?.corps?.["title"]).toBe("La branche donnees grossit");
    expect(depotMoitie.sortie).toContain("alerte=false");
    const depotPlein = lancer("quotidien", { workflows: ACTIFS, taille: 781_250 });
    // Over 70 %: the issue says the facts (GitHub's mark does not cut anything), and no e-mail goes.
    const d2 = depotPlein.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(d2?.corps?.["title"]).toBe("La branche donnees grossit");
    expect(String(d2?.corps?.["body"])).toContain("dépassé 70 %");
    expect(String(d2?.corps?.["body"])).not.toMatch(/session|urgence du quota|regarde/i);
    expect(depotPlein.sortie).toContain("alerte=false");
    // Under half: nothing.
    const calme = lancer("quotidien", { workflows: ACTIFS, taille: 400_000 });
    expect(calme.appels.filter((a) => a.methode === "POST")).toEqual([]);
  });

  it("« quotidien » says a pull request of Dependabot whose CI is red, in a new issue, with no e-mail", () => {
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
    expect(r.sortie).toContain("alerte=false");
    // Young: nothing is closed.
    expect(r.appels.some((a) => a.methode === "PATCH" && a.chemin === "repos/exemple/depot/pulls/12")).toBe(false);
  });

  it("« quotidien » closes the pull requests of Dependabot open for 80 days, with a word, and says so in its issue", () => {
    const ancienne = (numero: number, jours: number) => ({
      number: numero,
      title: `chore(deps): bump next from 16.5.2 to 17.0.0 (${numero})`,
      user: { login: "dependabot[bot]" },
      head: { sha: "b".repeat(40), ref: `dependabot/npm_and_yarn/next-${numero}` },
      created_at: new Date(Date.now() - jours * 86_400_000).toISOString(),
      auto_merge: null,
    });
    const r = lancer("quotidien", { workflows: ACTIFS, prs: [ancienne(20, 85), ancienne(21, 30)] });
    expect(r.code, r.erreurs).toBe(0);
    // The old one: a word, then closed; the young one stays open.
    const ferme = r.appels.filter((a) => a.methode === "PATCH" && a.chemin.startsWith("repos/exemple/depot/pulls/"));
    expect(ferme.map((a) => a.chemin)).toEqual(["repos/exemple/depot/pulls/20"]);
    expect(ferme[0]?.corps).toEqual({ state: "closed" });
    const mot = r.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues/20/comments");
    expect(String(mot?.corps?.["body"])).toContain("80 jours");
    const creee = r.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(String(creee?.corps?.["body"])).toContain("Le robot a fermé 1 mise(s) à jour");
    expect(String(creee?.corps?.["body"])).toContain("n° 20");
    expect(r.sortie).toContain("alerte=false");
  });

  it("« quotidien » reads the domain's expiry from the registry: nothing for a year, an issue at 45 days, an e-mail under 21", () => {
    const rdap = (jours: number) => ({
      events: [
        { eventAction: "registration", eventDate: "2026-11-18T15:10:52Z" },
        { eventAction: "expiration", eventDate: new Date(Date.now() + jours * 86_400_000).toISOString() },
      ],
    });
    const calme = lancer("quotidien", { workflows: ACTIFS, rdap: rdap(300) });
    expect(calme.appels.some((a) => a.hote === "rdap.verisign.com" && a.chemin === "com/v1/domain/sovermap.com")).toBe(
      true,
    );
    expect(calme.appels.filter((a) => a.methode === "POST")).toEqual([]);
    expect(calme.sortie).toContain("alerte=false");
    // 35 days: the registrar's automatic renewal is due; an issue, no e-mail.
    const proche = lancer("quotidien", { workflows: ACTIFS, rdap: rdap(35) });
    const issueProche = proche.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(issueProche?.corps?.["title"]).toBe("Domaine : l'échéance approche");
    expect(proche.sortie).toContain("alerte=false");
    // 15 days: the renewal and its retries have failed, and only the owner can pay: the e-mail goes, in plain words.
    const tard = lancer("quotidien", { workflows: ACTIFS, rdap: rdap(15) });
    expect(tard.sortie).toContain("alerte=true");
    expect(tard.sortie).toContain("objet=Domaine : l'échéance approche");
    expect(tard.sortie).toContain("son renouvellement automatique n'a pas eu lieu");
    expect(tard.sortie).toContain("tableau de bord de Cloudflare");
    expect(tard.sortie).not.toMatch(/session|Claude|regarde|écris|propriétaire/i);
    // Renewed: the issue of the domain closes.
    const renouvele = lancer("quotidien", {
      workflows: ACTIFS,
      rdap: rdap(380),
      issues: [issue(30, "Domaine : l'échéance approche", "github-actions[bot]")],
    });
    expect(suite(renouvele, 30)).toContain("PATCH /");
  });

  it("« quotidien » writes to the owner when the production answers 503 DEPLOYMENT_PAUSED, and closes the issue when it answers", () => {
    const pause = lancer("quotidien", {
      workflows: ACTIFS,
      production: { statut: 503, entetes: { "x-vercel-error": "DEPLOYMENT_PAUSED" } },
    });
    const creee = pause.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(creee?.corps?.["title"]).toBe("Production : Vercel a mis le projet en pause");
    expect(String(creee?.corps?.["body"])).toContain("Resume Project");
    expect(pause.sortie).toContain("alerte=true");
    expect(pause.sortie).not.toMatch(/session|Claude|regarde|écris|propriétaire/i);
    // A challenge or an ordinary 503 is not a pause.
    const defi = lancer("quotidien", {
      workflows: ACTIFS,
      production: { statut: 403, entetes: { "x-vercel-mitigated": "challenge" } },
    });
    expect(defi.appels.filter((a) => a.methode === "POST")).toEqual([]);
    // Answering again: the issue closes.
    const repris = lancer("quotidien", {
      workflows: ACTIFS,
      production: { statut: 200 },
      issues: [issue(31, "Production : Vercel a mis le projet en pause", "github-actions[bot]")],
    });
    expect(suite(repris, 31)).toContain("PATCH /");
    expect(repris.sortie).toContain("alerte=false");
  });

  it("« quotidien » comments the issue when the repository reaches 70 %, with no e-mail, and closes it under half (docs/quotas.md)", () => {
    // The issue of the repository was opened at 50 %; the repository now holds 800 MB: its line says it.
    const monte = lancer("quotidien", {
      workflows: ACTIFS,
      taille: 781_250,
      issues: [issue(13, "La branche donnees grossit", "github-actions[bot]")],
    });
    expect(monte.sortie).toContain("alerte=false");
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

  it("« mensuel » writes no e-mail and opens no issue of its own when nothing is left to say", () => {
    const expires = new Date(JOUR_CALME + 355 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const r = lancer("mensuel", {
      horloge: CALME,
      workflows: ACTIFS,
      securityTxt: `Preferred-Languages: fr, en\nExpires: ${expires}\n`,
      releases: [`donnees-${moisArchive(new Date(JOUR_CALME))}`],
      etat: { collecte: { fin: "2026-11-28T16:06:00Z" } },
    });
    expect(r.code, r.erreurs).toBe(0);
    expect(r.sortie).toContain("alerte=false");
    expect(r.sortie).not.toMatch(/Sovermap va bien|fais le point des quotas|bulletin/i);
    expect(r.appels.filter((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues")).toEqual([]);
    // The npm registry is asked, never written to; no deployment is started: security.txt, built with +360 days, says
    // the last one is 5 days old.
    expect(r.appels.filter((a) => a.hote !== "api.github.com").every((a) => a.methode === "GET")).toBe(true);
    expect(r.appels.some((a) => a.chemin.endsWith("/dispatches"))).toBe(false);
  });

  it("« mensuel » puts what no other issue carries in one issue, « Contrôle mensuel : points ouverts », and no e-mail", () => {
    const expires = new Date(JOUR_CALME + 355 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const base = {
      horloge: CALME,
      workflows: ACTIFS,
      securityTxt: `Preferred-Languages: fr, en\nExpires: ${expires}\n`,
      releases: [`donnees-${moisArchive(new Date(JOUR_CALME))}`],
      etat: { collecte: { fin: "2026-11-28T16:06:00Z" } },
    };
    const r = lancer("mensuel", {
      ...base,
      // A workflow of main whose last run is red: a point no other issue carries.
      executions: [
        {
          workflow_id: 2,
          name: "CI",
          event: "push",
          head_branch: "main",
          head_repository: { full_name: "exemple/depot" },
          conclusion: "failure",
          created_at: "2026-12-02T10:00:00Z",
        },
      ],
    });
    expect(r.code, r.erreurs).toBe(0);
    const creee = r.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(creee?.corps?.["title"]).toBe("Contrôle mensuel : points ouverts");
    expect(String(creee?.corps?.["body"])).toContain("1 workflow(s) dont la dernière exécution est en échec (« CI »)");
    expect(r.sortie).toContain("alerte=false");
    // Nothing left: the issue closes.
    const calme = lancer("mensuel", {
      ...base,
      issues: [issue(40, "Contrôle mensuel : points ouverts", "github-actions[bot]")],
    });
    expect(suite(calme, 40)).toContain("PATCH /");
    // A visitor's issue is counted, never quoted, and a visitor's issue of the same title closes nothing.
    const visiteur = lancer("mensuel", {
      ...base,
      issues: [issue(41, "Un signalement", "visiteur"), issue(42, "Contrôle mensuel : points ouverts", "visiteur")],
    });
    expect(
      String(visiteur.appels.find((a) => a.methode === "POST" && a.chemin.endsWith("/issues"))?.corps?.["body"]),
    ).toContain("2 issue(s) ouverte(s) par des visiteurs");
    expect(suite(visiteur, 42)).toEqual([]);
  });

  it("« mensuel » reads past the first page of runs, ignores a fork's and a run of unknown origin, and says a cut list", () => {
    const expires = new Date(Date.now() + 355 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const depot = { full_name: "exemple/depot" };
    const vert = (i: number) => ({
      workflow_id: 1000 + i,
      name: `W${i}`,
      event: "push",
      head_branch: "main",
      head_repository: depot,
      conclusion: "success",
      created_at: "2026-12-01T10:00:00Z",
    });
    // 150 green runs of 150 workflows, then, on the SECOND page, a workflow whose last run is red; a fork's run and a run
    // without origin both « repair » it later, and must repair nothing.
    const executions = [
      ...Array.from({ length: 100 }, (_, i) => vert(i)),
      {
        workflow_id: 2,
        name: "CI",
        event: "push",
        head_branch: "main",
        head_repository: depot,
        conclusion: "timed_out",
        created_at: "2026-12-02T10:00:00Z",
      },
      {
        workflow_id: 2,
        name: "CI",
        event: "pull_request_target",
        head_branch: "main",
        head_repository: { full_name: "autre/depot" },
        conclusion: "success",
        created_at: "2026-12-05T10:00:00Z",
      },
      {
        workflow_id: 2,
        name: "CI",
        event: "dynamic",
        head_branch: "main",
        conclusion: "success",
        created_at: "2026-12-06T10:00:00Z",
      },
    ];
    const r = lancer("mensuel", {
      workflows: ACTIFS,
      securityTxt: `Preferred-Languages: fr, en\nExpires: ${expires}\n`,
      releases: [`donnees-${moisArchive(new Date())}`],
      etat: { collecte: { fin: "2026-11-28T16:06:00Z" } },
      executions,
    });
    expect(r.code, r.erreurs).toBe(0);
    expect(pointsDuMois(r)).toContain("1 workflow(s) dont la dernière exécution est en échec (« CI »)");
    expect(pointsDuMois(r)).not.toContain("1 000 exécutions");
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
    expect(pointsDuMois(coupee)).toContain("plus de 1 000 exécutions depuis un mois");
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
        {
          workflow_id: 1,
          name: "Collecte",
          event: "schedule",
          head_branch: "main",
          head_repository: { full_name: "exemple/depot" },
          conclusion: "failure",
          created_at: "2026-12-03T02:16:00Z",
        },
        {
          workflow_id: 1,
          name: "Collecte",
          event: "schedule",
          head_branch: "main",
          head_repository: { full_name: "exemple/depot" },
          conclusion: "success",
          created_at: "2026-12-04T04:17:00Z",
        },
        {
          workflow_id: 2,
          name: "CI",
          event: "push",
          head_branch: "main",
          head_repository: { full_name: "exemple/depot" },
          conclusion: "timed_out",
          created_at: "2026-12-02T10:00:00Z",
        },
        // A fork's pull request from a branch it named « main » (a green run of the same workflow, later): it repairs nothing.
        {
          workflow_id: 2,
          name: "CI",
          event: "pull_request",
          head_branch: "main",
          head_repository: { full_name: "autre/depot" },
          conclusion: "success",
          created_at: "2026-12-05T10:00:00Z",
        },
        {
          workflow_id: 3,
          name: "Essai",
          event: "pull_request",
          head_branch: "feat/essai",
          head_repository: { full_name: "exemple/depot" },
          conclusion: "failure",
          created_at: "2026-12-04T10:00:00Z",
        },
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
    expect(pointsDuMois(r)).toContain("1 workflow(s) dont la dernière exécution est en échec (« CI »)");
    expect(pointsDuMois(r)).not.toContain("Collecte");
    expect(pointsDuMois(r)).not.toContain("Essai");
    // The robot's own issue is no visitor's.
    expect(pointsDuMois(r)).not.toContain("ouverte(s) par des visiteurs");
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

  it("an issue of the same title opened by a visitor never silences an issue of the robot", () => {
    const r = lancer("production", { issues: [issue(5, "Production : probe:prod rouge", "visiteur")] }, { CODE: "1" });
    expect(r.appels.filter((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues")).toHaveLength(1);
    expect(r.appels.some((a) => a.chemin.startsWith("repos/exemple/depot/issues/5"))).toBe(false);
  });

  // The domain's expiry, as the registry says it: `jours` days after the clock of the scenario.
  const LUNDI = "2026-12-21T12:00:00Z";
  const MARDI = "2026-12-22T12:00:00Z";
  const rdapDans = (horloge: string, jours: number) => ({
    events: [
      { eventAction: "expiration", eventDate: new Date(Date.parse(horloge) + jours * 86_400_000).toISOString() },
    ],
  });
  /** The body of the first issue a run opened with this title, or an empty text. */
  const corpsOuvert = (r: ReturnType<typeof lancer>, titre: string) =>
    String(
      r.appels.find(
        (a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues" && a.corps?.["title"] === titre,
      )?.corps?.["body"] ?? "",
    );

  it("reads the registry with a time limit and one more try: a 429 then an answer is a green run", () => {
    const r = lancer("quotidien", {
      workflows: ACTIFS,
      rdapReponses: [{ statut: 429 }, { statut: 200, corps: rdapDans(CALME, 300) }],
    });
    expect(r.code, r.erreurs).toBe(0);
    const lectures = r.appels.filter((a) => a.hote === "rdap.verisign.com");
    expect(lectures).toHaveLength(2);
    expect(lectures.every((a) => a.signal)).toBe(true);
    expect(r.appels.filter((a) => a.methode === "POST")).toEqual([]);
  });

  it("ends in red, with no issue and no e-mail, when the registry answers nothing usable: a 5xx twice, a hang, garbage, no date", () => {
    const cas: { nom: string; reponses: Record<string, unknown>[]; lectures: number }[] = [
      { nom: "5xx twice", reponses: [{ statut: 503 }, { statut: 502 }], lectures: 2 },
      { nom: "429 twice", reponses: [{ statut: 429 }], lectures: 2 },
      { nom: "a hang twice", reponses: [{ delai: true }], lectures: 2 },
      { nom: "garbage", reponses: [{ statut: 200, texte: "<html>pas du JSON</html>" }], lectures: 1 },
      { nom: "no end date", reponses: [{ statut: 200, corps: { events: [] } }], lectures: 1 },
      { nom: "not found", reponses: [{ statut: 404 }], lectures: 1 },
    ];
    for (const { nom, reponses, lectures } of cas) {
      const r = lancer("quotidien", { workflows: ACTIFS, rdapReponses: reponses });
      expect(r.code, nom).toBe(1);
      expect(
        r.appels.filter((a) => a.hote === "rdap.verisign.com"),
        nom,
      ).toHaveLength(lectures);
      expect(
        r.appels.filter((a) => a.methode === "POST"),
        nom,
      ).toEqual([]);
      expect(r.sortie, nom).toContain("alerte=false");
      expect(r.resume, nom).toMatch(/domaine : illisible \(/);
      // The answer's words never reach the run's lines.
      expect(r.resume + r.stdout, nom).not.toContain("pas du JSON");
    }
  }, 60_000);

  it("gives a time limit to every read of the outside: the registry, Vercel, the production, security.txt, npm", () => {
    const code = readFileSync("scripts/controle/controle.mjs", "utf8");
    expect(code).toContain("const DELAI_MS = 20_000;");
    expect(code).toContain("signal: AbortSignal.timeout(DELAI_MS)");
    // No other fetch than GitHub's API (its own function) and the one that carries the limit.
    expect([...code.matchAll(/\bfetch\(/g)]).toHaveLength(2);
    const quotidien = lancer("quotidien", { workflows: ACTIFS, production: { statut: 200 } });
    const mensuel = lancer("mensuel", {
      horloge: CALME,
      workflows: ACTIFS,
      securityTxt: "Expires: 2027-11-01T00:00:00Z\n",
    });
    for (const r of [quotidien, mensuel]) {
      const dehors = r.appels.filter((a) => a.hote !== "api.github.com");
      expect(dehors.length).toBeGreaterThan(2);
      expect(dehors.every((a) => a.signal)).toBe(true);
    }
    expect(quotidien.appels.some((a) => a.hote === "api.vercel.com")).toBe(true);
    expect(quotidien.appels.some((a) => a.hote === "sovermap.com")).toBe(true);
    expect(mensuel.appels.some((a) => a.hote === "registry.npmjs.org")).toBe(true);
  });

  it("says the domain's e-mail again each Monday while the renewal has not happened, never on another day", () => {
    const registre = { rdap: rdapDans(LUNDI, 15) };
    const premiere = lancer("quotidien", { horloge: MARDI, workflows: ACTIFS, ...registre });
    const corps = corpsOuvert(premiere, "Domaine : l'échéance approche");
    expect(premiere.sortie).toContain("alerte=true");
    const ouverte = { ...issue(30, "Domaine : l'échéance approche", "github-actions[bot]"), body: corps };
    // The issue says the same thing as the day before: Tuesday, a comment and no e-mail.
    const mardi = lancer("quotidien", { horloge: MARDI, workflows: ACTIFS, ...registre, issues: [ouverte] });
    expect(suite(mardi, 30)).toContain("POST /comments");
    expect(mardi.sortie).toContain("alerte=false");
    // Monday, the same words are sent again.
    const lundi = lancer("quotidien", { horloge: LUNDI, workflows: ACTIFS, ...registre, issues: [ouverte] });
    expect(lundi.sortie).toContain("alerte=true");
    expect(lundi.sortie).toContain("objet=Domaine : l'échéance approche");
    expect(lundi.stdout).toContain("rappel du lundi");
    // Thirty-five days left: an issue, never an e-mail, whatever the day.
    const normal = lancer("quotidien", { horloge: LUNDI, workflows: ACTIFS, rdap: rdapDans(LUNDI, 35) });
    expect(normal.sortie).toContain("alerte=false");
  });

  it("says a paused production again each Monday, and only then", () => {
    const pause = { production: { statut: 503, entetes: { "x-vercel-error": "DEPLOYMENT_PAUSED" } } };
    const premiere = lancer("quotidien", { horloge: MARDI, workflows: ACTIFS, ...pause });
    const ouverte = {
      ...issue(31, "Production : Vercel a mis le projet en pause", "github-actions[bot]"),
      body: corpsOuvert(premiere, "Production : Vercel a mis le projet en pause"),
    };
    expect(premiere.sortie).toContain("alerte=true");
    expect(lancer("quotidien", { horloge: MARDI, workflows: ACTIFS, ...pause, issues: [ouverte] }).sortie).toContain(
      "alerte=false",
    );
    expect(lancer("quotidien", { horloge: LUNDI, workflows: ACTIFS, ...pause, issues: [ouverte] }).sortie).toContain(
      "alerte=true",
    );
  });

  describe("the token that deploys the site, read live from Vercel", () => {
    const expireDans = (jours: number) => ({
      token: { id: "t", name: "deploiement", expiresAt: JOUR_CALME + jours * 86_400_000 },
    });
    const baseMensuel = (extra: Record<string, unknown> = {}) => ({
      horloge: CALME,
      workflows: ACTIFS,
      securityTxt: `Preferred-Languages: fr, en\nExpires: ${new Date(JOUR_CALME + 355 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z")}\n`,
      releases: [`donnees-${moisArchive(new Date(JOUR_CALME))}`],
      etat: { collecte: { fin: "2026-11-28T16:06:00Z" } },
      ...extra,
    });
    const tout = (r: ReturnType<typeof lancer>) => JSON.stringify(r);

    it("asks Vercel with the token only in a header, and says nothing of a token that has no end", () => {
      for (const mode of ["quotidien", "mensuel"] as const) {
        const r = lancer(mode, mode === "mensuel" ? baseMensuel() : { workflows: ACTIFS, horloge: CALME });
        expect(r.code, r.erreurs).toBe(0);
        const lectures = r.appels.filter((a) => a.hote === "api.vercel.com");
        expect(lectures.map((a) => [a.methode, a.chemin, a.jeton, a.signal])).toEqual([
          ["GET", "v5/user/tokens/current", true, true],
        ]);
        expect(r.appels.filter((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues")).toEqual([]);
        expect(r.sortie, mode).toContain("alerte=false");
        expect(r.resume, mode).toContain("jeton du déploiement : sans date de fin");
        // The token itself: in no line, no issue, no e-mail, no summary, no call's record.
        expect(tout(r), mode).not.toContain(JETON_VERCEL);
      }
    });

    it("monthly: an issue of the deadlines from 60 days before the end, an e-mail from 45 days", () => {
      const lointain = lancer("mensuel", baseMensuel({ vercel: expireDans(80) }));
      expect(lointain.code, lointain.erreurs).toBe(0);
      expect(lointain.appels.filter((a) => a.methode === "POST")).toEqual([]);
      const d55 = lancer("mensuel", baseMensuel({ vercel: expireDans(55) }));
      expect(corpsOuvert(d55, "Échéance proche")).toContain("le jeton Vercel du déploiement (secret VERCEL_TOKEN)");
      expect(d55.sortie).toContain("alerte=false");
      const d40 = lancer("mensuel", baseMensuel({ vercel: expireDans(40) }));
      expect(corpsOuvert(d40, "Échéance proche")).toContain("dans 40 jours");
      expect(d40.sortie).toContain("alerte=true");
      expect(d40.sortie).toContain("objet=Échéance proche");
      expect(d40.sortie).toContain("VERCEL_TOKEN");
      expect(d40.sortie).not.toMatch(/session|Claude|regarde|écris|propriétaire/i);
      // From 21 days, the daily check owns the Monday reminders: the monthly check opens no issue of its own for it.
      const d15 = lancer("mensuel", baseMensuel({ vercel: expireDans(15) }));
      expect(d15.sortie).toContain("alerte=true");
      expect(corpsOuvert(d15, "Jeton du déploiement : il ne passe plus ou touche à sa fin")).toBe("");
      // The static list no longer holds the token: nothing at 80 days, as the file says.
      expect(tout(d40)).not.toContain(JETON_VERCEL);
    });

    it("daily: nothing before 21 days; within three weeks, an issue and an e-mail, again each Monday only", () => {
      const d40 = lancer("quotidien", { workflows: ACTIFS, horloge: CALME, vercel: expireDans(40) });
      expect(d40.appels.filter((a) => a.methode === "POST")).toEqual([]);
      const proche = {
        workflows: ACTIFS,
        horloge: MARDI,
        vercel: { token: { expiresAt: Date.parse(MARDI) + 15 * 86_400_000 } },
      };
      const premiere = lancer("quotidien", proche);
      const titre = "Jeton du déploiement : il ne passe plus ou touche à sa fin";
      expect(corpsOuvert(premiere, titre)).toContain("dans moins de trois semaines");
      expect(corpsOuvert(premiere, titre)).toContain("VERCEL_TOKEN");
      expect(premiere.sortie).toContain("alerte=true");
      expect(premiere.sortie).toContain(`objet=${titre}`);
      const ouverte = { ...issue(32, titre, "github-actions[bot]"), body: corpsOuvert(premiere, titre) };
      expect(lancer("quotidien", { ...proche, issues: [ouverte] }).sortie).toContain("alerte=false");
      expect(lancer("quotidien", { ...proche, horloge: LUNDI, issues: [ouverte] }).sortie).toContain("alerte=true");
      // Passed already: said as passed, not as to come.
      const passe = lancer("quotidien", { workflows: ACTIFS, horloge: CALME, vercel: expireDans(-2) });
      expect(corpsOuvert(passe, titre)).toContain("a fini le");
      expect(passe.sortie).toContain("alerte=true");
    });

    it("a token Vercel refuses (401, 403, 410) is an issue and an e-mail, in both checks, and again on Mondays", () => {
      const titre = "Jeton du déploiement : il ne passe plus ou touche à sa fin";
      for (const statut of [401, 403, 410]) {
        for (const mode of ["quotidien", "mensuel"] as const) {
          const scenario = mode === "mensuel" ? baseMensuel() : { workflows: ACTIFS, horloge: MARDI };
          const r = lancer(mode, { ...scenario, vercelReponses: [{ statut }] });
          expect(r.code, `${statut} ${mode}`).toBe(0);
          expect(corpsOuvert(r, titre), `${statut} ${mode}`).toContain("Le jeton du déploiement ne passe plus");
          expect(r.sortie, `${statut} ${mode}`).toContain("alerte=true");
          expect(r.sortie).toContain("Seul le titulaire du compte Vercel peut créer un jeton neuf");
          expect(r.sortie).not.toMatch(/session|Claude|regarde|écris|propriétaire/i);
          expect(tout(r)).not.toContain(JETON_VERCEL);
        }
      }
      const premiere = lancer("quotidien", { workflows: ACTIFS, horloge: MARDI, vercelReponses: [{ statut: 401 }] });
      const ouverte = { ...issue(33, titre, "github-actions[bot]"), body: corpsOuvert(premiere, titre) };
      const suiv = (horloge: string) =>
        lancer("quotidien", { workflows: ACTIFS, horloge, vercelReponses: [{ statut: 401 }], issues: [ouverte] });
      expect(suiv(MARDI).sortie).toContain("alerte=false");
      expect(suiv(LUNDI).sortie).toContain("alerte=true");
    });

    it("closes its issue once the token passes again with an end far away, or none", () => {
      const titre = "Jeton du déploiement : il ne passe plus ou touche à sa fin";
      const ouverte = issue(34, titre, "github-actions[bot]");
      for (const vercel of [expireDans(300), { token: { id: "t" } }]) {
        const r = lancer("quotidien", { workflows: ACTIFS, horloge: CALME, vercel, issues: [ouverte] });
        expect(suite(r, 34)).toContain("PATCH /");
      }
      // The monthly check closes it too, but never one that the daily check owns (within three weeks).
      const mensuel = lancer("mensuel", baseMensuel({ vercel: expireDans(300), issues: [ouverte] }));
      expect(suite(mensuel, 34)).toContain("PATCH /");
      const urgent = lancer("mensuel", baseMensuel({ vercel: expireDans(10), issues: [ouverte] }));
      expect(suite(urgent, 34)).toEqual([]);
    });

    it("fails visibly, never silently: an outage twice, an unknown answer, an absent token; one more try on a 5xx", () => {
      // One more try: a 502, then an answer.
      const reessai = lancer("quotidien", {
        workflows: ACTIFS,
        horloge: CALME,
        vercelReponses: [{ statut: 502 }, { statut: 200, corps: { token: { id: "t" } } }],
      });
      expect(reessai.code, reessai.erreurs).toBe(0);
      expect(reessai.appels.filter((a) => a.hote === "api.vercel.com")).toHaveLength(2);
      const cas: { nom: string; reponses: Record<string, unknown>[]; lectures: number }[] = [
        { nom: "5xx twice", reponses: [{ statut: 502 }, { statut: 503 }], lectures: 2 },
        { nom: "429 twice", reponses: [{ statut: 429 }], lectures: 2 },
        { nom: "hang twice", reponses: [{ delai: true }], lectures: 2 },
        { nom: "not found", reponses: [{ statut: 404 }], lectures: 1 },
        { nom: "garbage", reponses: [{ statut: 200, texte: "pas du JSON" }], lectures: 1 },
      ];
      for (const { nom, reponses, lectures } of cas) {
        for (const mode of ["quotidien", "mensuel"] as const) {
          const scenario = mode === "mensuel" ? baseMensuel() : { workflows: ACTIFS, horloge: CALME };
          const r = lancer(mode, { ...scenario, vercelReponses: reponses });
          expect(r.code, `${nom} ${mode}`).toBe(1);
          expect(
            r.appels.filter((a) => a.hote === "api.vercel.com"),
            `${nom} ${mode}`,
          ).toHaveLength(lectures);
          expect(r.sortie, `${nom} ${mode}`).toContain("alerte=false");
          expect(r.resume, `${nom} ${mode}`).toMatch(/jeton du déploiement : illisible \(/);
          expect(tout(r), `${nom} ${mode}`).not.toContain(JETON_VERCEL);
        }
      }
      // The secret absent: the check says so, in red, and asks Vercel nothing.
      const absent = lancer("quotidien", { workflows: ACTIFS, horloge: CALME }, { VERCEL_TOKEN: "" });
      expect(absent.code).toBe(1);
      expect(absent.appels.some((a) => a.hote === "api.vercel.com")).toBe(false);
      expect(absent.resume).toContain("VERCEL_TOKEN absent");
    }, 120_000);
  });

  it("writes no e-mail in any mode but for what the owner alone can do, and no phrase for a work session", () => {
    const code =
      readFileSync("scripts/controle/controle.mjs", "utf8") + readFileSync("scripts/controle/regles.mjs", "utf8");
    expect(code).not.toMatch(
      /session de travail|dans ta session|regarde l'issue|applique l'urgence|fais le point des quotas/i,
    );
    // Each call of the e-mail is a choice made on one line: the domain, the pause, the token that deploys the site (refused,
    // and ending within three weeks), and the deadlines of the owner's.
    expect([...readFileSync("scripts/controle/controle.mjs", "utf8").matchAll(/courriel: /g)]).toHaveLength(5);
  });
});
