// The checks' script itself (scripts/controle/controle.mjs), run in a child process against a made-up GitHub: its
// fetch is replaced by a module preloaded with --import, which answers from a scenario and writes down every call. No
// network, no real token. It guards a past fault: the mode « entretien » once fell into the
// deployment's branch.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { PAGES_CLES, PLANS } from "../scripts/controle/pages-cles";
import { moisArchive, WORKFLOWS_PLANIFIES } from "../scripts/controle/regles.mjs";
import { MINISTERES_CONNUS } from "@/lib/donnees/ministeres-connus";
import { POIDS_MAX } from "../scripts/poids-deploiement";
import { MOTS_HORS_MESSAGE, PHRASES_HORS_FICHIER } from "./mots-hors-messages";

const DOSSIER = mkdtempSync(path.join(tmpdir(), "controle-script-"));
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

// Like GitHub, it refuses a comment on a locked issue, even from an app with « issues: write » (community discussion
// 25230): our issues are locked, so the script must unlock them for its word.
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
// The answers of the registry, one after the other (the last one repeats): { statut, corps }, { statut, texte } for an
// answer that is no JSON, or { delai: true } for a read that hits its time limit.
const suites = { rdap: [...(scenario.rdapReponses ?? [])], security: [...(scenario.securityReponses ?? [])] };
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
  appendFileSync(process.env.APPELS, JSON.stringify({ hote: u.hostname, methode, chemin, corps: init.body ? JSON.parse(init.body) : null, signal: init.signal !== undefined }) + "\\n");
  // Outside GitHub's API: the production's security.txt, the production's answer and the registry's, when the scenario
  // has them; nothing else (the npm registry).
  if (u.hostname !== "api.github.com") {
    const page = u.hostname === "sovermap.com" ? scenario.site?.[u.pathname] : undefined;
    if (page?.muette) throw new TypeError("fetch failed");
    if (page) return new Response(page.texte ?? "", { status: page.statut ?? 200, headers: page.entetes ?? {} });
    if (chemin === ".well-known/security.txt" && suites.security.length > 0) return repondre("security");
    if (chemin === ".well-known/security.txt" && scenario.securityTxt) return new Response(scenario.securityTxt, { status: 200 });
    if (u.hostname === "rdap.verisign.com") {
      return suites.rdap.length > 0 ? repondre("rdap") : reponse(200, scenario.rdap ?? rdapCalme);
    }
    if (u.hostname === "sovermap.com" && chemin === "" && scenario.production) {
      const { statut, entetes = {}, texte = "" } = scenario.production;
      return new Response(texte, { status: statut, headers: entetes });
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
  // The job behind a check of Actions (its id is the check's id): its steps, or nothing when the scenario has none.
  if (methode === "GET" && /^repos\\/exemple\\/depot\\/actions\\/jobs\\/\\d+$/.test(chemin)) {
    const etapes = (scenario.travaux ?? {})[chemin.split("/").pop()];
    return etapes === undefined ? introuvable() : reponse(200, { steps: etapes });
  }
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
  const entretien = /^repos\\/exemple\\/depot\\/actions\\/workflows\\/(rejeu|relecture|annuaire)\\.yml\\/runs$/.exec(chemin);
  if (methode === "GET" && entretien) return reponse(200, { workflow_runs: scenario.entretiens?.[entretien[1]] ?? [] });
  if (methode === "GET" && chemin === "repos/exemple/depot/actions/workflows/deploiement.yml/runs") {
    return reponse(200, { workflow_runs: scenario.deploiements ?? [] });
  }
  if (methode === "GET" && chemin.startsWith("repos/exemple/depot/releases/tags/")) {
    return (scenario.releases ?? []).includes(chemin.split("/").pop()) ? reponse(200, {}) : introuvable();
  }
  if (methode === "GET" && chemin === "repos/exemple/depot/contents/etat.json" && scenario.etat) {
    return reponse(200, { content: Buffer.from(JSON.stringify(scenario.etat)).toString("base64") });
  }
  if (methode === "GET" && chemin === "repos/exemple/depot/contents/index/ministeres.json") {
    return reponse(200, { content: Buffer.from(JSON.stringify(scenario.ministeres ?? {})).toString("base64") });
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
    const dependencies = (scenario.dependancesDe ?? {})[u.searchParams.get("ref")] ??
      scenario.dependances ?? { next: "16.5.0", react: "19.3.1", "react-dom": "19.3.1" };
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
  if (methode === "POST" && chemin.endsWith("/dispatches")) return reponse(scenario.lancementRefuse ? 403 : 204, null);
  if (methode === "POST" && chemin === "repos/exemple/depot/issues") {
    if (scenario.issuesRefusees) return reponse(502, null);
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
};
let n = 0;

/** Runs the script in a mode against a scenario: its exit code, its calls, and what it wrote for the e-mail. */
/** The directory as the table knows it: nothing new, nothing gone. */
const ANNUAIRE = Object.fromEntries([...MINISTERES_CONNUS].map(([id, [nom]]) => [id, { nom, domaines: [] }]));

function lancer(mode: string, scenario: Record<string, unknown>, env: Record<string, string> = {}) {
  n += 1;
  const fichier = (nom: string) => path.join(DOSSIER, `${n}-${nom}`);
  writeFileSync(fichier("scenario.json"), JSON.stringify({ ministeres: ANNUAIRE, ...scenario }));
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
const issue = (numero: number, titre: string, login: string, locked = false, created_at?: string) => ({
  number: numero,
  title: titre,
  user: { login },
  comments: 0,
  locked,
  ...(created_at === undefined ? {} : { created_at }),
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

/** The last two labels of a host name, compared whole (never a suffix of the text). */
function domaineDe(hote: string): string {
  return hote.split(".").slice(-2).join(".");
}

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
    // Enabled again by the robot: nothing is left for the maintainer to do.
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
    // The words say facts: no number to look at, no gesture to copy.
    for (const t of [texte(avant), texte(apres)]) {
      expect(t).not.toMatch(MOTS_HORS_MESSAGE);
      expect(t).not.toMatch(/Edge|I\.4/i);
    }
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
    expect(String(creee?.corps?.["body"])).not.toMatch(MOTS_HORS_MESSAGE);
    expect(String(creee?.corps?.["body"])).not.toMatch(/Edge/i);
    expect(r.sortie).toContain("alerte=false");
  });

  it("« deploiement » failing again after an unseen success is a new comment of its issue, with no e-mail", () => {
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

  it("tries a lost lock once more, then ends in red: the issue would stay open to anyone's words", () => {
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

  it("« quotidien » reads the advisories of the versions that the production serves, not of main's (one production a day)", () => {
    // Main holds the fix, the production still serves the version before it.
    const servie = (sha: string) => ({ statut: 200, texte: `<meta name="sovermap-version" content="${sha}"/>` });
    const dependancesDe = {
      main: { next: "16.5.3", react: "19.3.1", "react-dom": "19.3.1" },
      abc1234: { next: "16.5.2", react: "19.3.1", "react-dom": "19.3.1" },
    };
    const lus = (r: ReturnType<typeof lancer>) =>
      r.appels.map((a) => a.chemin).filter((chemin) => chemin.startsWith("advisories?"));
    const ouverte = issue(33, "Next.js ou React : une alerte de sécurité", "github-actions[bot]");
    const r = lancer("quotidien", { workflows: ACTIFS, production: servie("abc1234"), dependancesDe });
    expect(lus(r)).toEqual(["advisories?next@16.5.2,react@19.3.1,react-dom@19.3.1"]);
    // The page is asked once, for the versions and for a pause of the project alike.
    expect(r.appels.filter((a) => a.hote === "sovermap.com" && a.chemin === "")).toHaveLength(1);
    // No advisory touches the versions served: the issue closes.
    const calme = lancer("quotidien", {
      workflows: ACTIFS,
      production: servie("abc1234"),
      dependancesDe,
      issues: [ouverte],
    });
    expect(suite(calme, 33)).toContain("PATCH /");
    // A page that does not say its version (a challenge): main's versions are read, and the issue stays as it is.
    const defi = lancer("quotidien", {
      workflows: ACTIFS,
      production: { statut: 403, entetes: { "x-vercel-mitigated": "challenge" } },
      dependancesDe,
      issues: [ouverte],
    });
    expect(lus(defi)).toEqual(["advisories?next@16.5.3,react@19.3.1,react-dom@19.3.1"]);
    expect(suite(defi, 33)).toEqual([]);
    expect(defi.resume).toContain("l'issue de sécurité reste comme elle est");
  });

  it("« quotidien » opens an issue, with no e-mail, when an advisory touches Next.js, and says Dependabot proposes the fix", () => {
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
    expect(String(creee?.corps?.["body"])).not.toMatch(MOTS_HORS_MESSAGE);
    expect(r.sortie).toContain("alerte=false");
    // A withdrawn advisory says nothing.
    const retire = lancer("quotidien", {
      workflows: ACTIFS,
      avis: [{ ...avis[0], withdrawn_at: "2026-12-01T00:00:00Z" }],
    });
    expect(retire.appels.filter((a) => a.methode === "POST")).toEqual([]);
  });

  it("« quotidien » deletes npm's caches over 7 GB of the Actions cache, never a marker of the collection, and says so", () => {
    const go = 1_000_000_000;
    // Read within two days: these two serve still, and go only because the cache is too full.
    const ilYA = (heures: number) => new Date(Date.now() - heures * 3_600_000).toISOString();
    const caches = [
      { id: 1, key: "node-cache-Linux-x64-npm-aaa", size_in_bytes: 2 * go, last_accessed_at: ilYA(1) },
      { id: 2, key: "collecte-temoin-2026-12-18", size_in_bytes: 3 * go, last_accessed_at: "2026-11-01T00:00:00Z" },
      { id: 3, key: "node-cache-Linux-x64-npm-bbb", size_in_bytes: 1 * go, last_accessed_at: ilYA(20) },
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
    expect(String(creee?.corps?.["body"])).not.toMatch(MOTS_HORS_MESSAGE);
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
    // One that no run has read for two days goes every day, whatever the total, without an issue.
    const vieux = { ...caches[0], id: 9, last_accessed_at: ilYA(49) };
    const menage = lancer("quotidien", { workflows: ACTIFS, cache: 1_800_000_000, caches: [...caches, vieux] });
    expect(menage.appels.filter((a) => a.methode === "DELETE").map((a) => a.chemin)).toEqual([
      "repos/exemple/depot/actions/caches/9",
    ]);
    expect(menage.appels.filter((a) => a.methode === "POST")).toEqual([]);
    const sous = lancer("quotidien", { workflows: ACTIFS, cache: 4_900_000_000 });
    expect(sous.appels.filter((a) => a.methode === "POST")).toEqual([]);
    expect(sous.appels.filter((a) => a.methode === "DELETE")).toEqual([]);
    // Versions that cannot be read: the run ends in red, with no e-mail.
    const illisible = lancer("quotidien", { workflows: ACTIFS, dependances: { next: "latest" } });
    expect(illisible.code).toBe(1);
    expect(illisible.sortie).toContain("alerte=false");
  });

  it("« quotidien » deletes every day CodeQL's old databases and the old days of the collection, and opens no issue if that is enough", () => {
    const base = (id: number, jour: number) => ({
      id,
      key: `codeql-overlay-base-database-2-javascript-${id}`,
      size_in_bytes: 140_000_000,
      created_at: `2026-12-${jour}T18:00:00Z`,
      last_accessed_at: "2026-12-24T00:00:00Z",
    });
    const caches = [base(11, 20), base(12, 24), base(13, 21), base(14, 23)];
    const supprimes = (r: { appels: { methode: string; chemin: string }[] }) =>
      r.appels.filter((a) => a.methode === "DELETE").map((a) => a.chemin.split("/").at(-1));
    // 5.2 GB: the two older ones go (0.28 GB), and the cache is back under half.
    const assez = lancer("quotidien", { workflows: ACTIFS, cache: 5_200_000_000, caches });
    expect(supprimes(assez)).toEqual(["13", "11"]);
    expect(assez.appels.filter((a) => a.methode === "POST")).toEqual([]);
    // 6 GB: they go too, and the issue still says the half.
    const reste = lancer("quotidien", { workflows: ACTIFS, cache: 6_000_000_000, caches });
    expect(supprimes(reste)).toEqual(["13", "11"]);
    expect(
      String(reste.appels.find((a) => a.methode === "POST" && a.chemin.endsWith("/issues"))?.corps?.["body"]),
    ).toContain("dépassé la moitié");
    // Under half too, with the days of the collection long past; the two latest of a kind stay.
    const veille = (id: number, jour: string) => ({
      ...base(id, 24),
      key: `collecte-veille-${jour}-1`,
      ref: "refs/heads/main",
    });
    const jours = [veille(21, "2020-01-01"), veille(22, "2020-01-02"), veille(23, "2020-01-03")];
    const calme = lancer("quotidien", { workflows: ACTIFS, cache: 4_400_000_000, caches: [...caches, ...jours] });
    expect(supprimes(calme)).toEqual(["13", "11", "21"]);
    expect(calme.appels.filter((a) => a.methode === "POST")).toEqual([]);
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
    expect(String(d2?.corps?.["body"])).not.toMatch(MOTS_HORS_MESSAGE);
    expect(depotPlein.sortie).toContain("alerte=false");
    // Under half: nothing.
    const calme = lancer("quotidien", { workflows: ACTIFS, taille: 400_000 });
    expect(calme.appels.filter((a) => a.methode === "POST")).toEqual([]);
  });

  it("« quotidien » says a source of the collection that has not read for a month, and closes the issue when it reads", () => {
    const source = (id: string, etat: string, nonLueDepuisJours: number | null) => ({
      id,
      etat,
      nonLueDepuisJours,
      ageJours: 400,
    });
    const saines = [
      source("rir-afrinic", "de la veille", 29),
      source("plages-oracle", "de la semaine", 64),
      source("iptoasn", "relevé manuel", 90),
    ];
    const titre = "Source de la collecte : une copie trop vieille";
    const rouge = lancer("quotidien", {
      workflows: ACTIFS,
      etat: { sources: [...saines, source("ris-ipv4", "de la veille", 30), source("dila", "en échec", null)] },
    });
    expect(rouge.code).toBe(0);
    const ouverte = rouge.appels.find((a) => a.methode === "POST" && a.corps?.["title"] === titre);
    expect(ouverte?.corps?.["body"]).toContain("- ris-ipv4 : non lue depuis plus d'un mois\n- dila : aucune copie\n");
    expect(ouverte?.corps?.["body"]).not.toMatch(/afrinic|oracle|iptoasn/);
    const verte = lancer("quotidien", {
      workflows: ACTIFS,
      etat: { sources: saines },
      issues: [issue(9, titre, "github-actions[bot]", true)],
    });
    expect(suite(verte, 9)).toContain("PATCH /");
  });

  it("« quotidien » says a maintenance workflow whose last run failed, and closes the issue once one ends well", () => {
    const run = (id: number, name: string, conclusion: string, jour: string, depot = "exemple/depot") => ({
      workflow_id: id,
      name,
      conclusion,
      created_at: `${jour}T13:43:00Z`,
      head_repository: { full_name: depot },
    });
    const titre = "Un entretien automatique a échoué";
    const bon = run(1, "Rejeu", "success", "2026-12-20");
    const rate = run(1, "Rejeu", "failure", "2026-12-21");
    const rouge = lancer("quotidien", {
      workflows: ACTIFS,
      // A run of a fork's branch named « main » repairs nothing.
      entretiens: { rejeu: [run(1, "Rejeu", "success", "2026-12-22", "autre/depot"), rate, bon] },
    });
    expect(rouge.code).toBe(0);
    const ouverte = rouge.appels.find((a) => a.methode === "POST" && a.corps?.["title"] === titre);
    expect(ouverte?.corps?.["body"]).toContain("- « Rejeu », le 21/12/2026\n");
    expect(rouge.sortie).toContain("alerte=false");
    const verte = lancer("quotidien", {
      workflows: ACTIFS,
      entretiens: { rejeu: [run(1, "Rejeu", "success", "2026-12-22"), rate] },
      issues: [issue(9, titre, "github-actions[bot]", true)],
    });
    expect(suite(verte, 9)).toContain("PATCH /");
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

  it("« quotidien » does not count a trial postponed for its slot as a failure, and counts any other red job", () => {
    const pr = {
      number: 13,
      title: "chore(deps): bump tsx from 4.23.15 to 4.24.0",
      user: { login: "dependabot[bot]" },
      head: { sha: "c".repeat(40), ref: "dependabot/npm_and_yarn/tsx-4.24.0" },
      created_at: new Date().toISOString(),
      auto_merge: null,
    };
    const creneau = {
      name: 'Run en_cours=$(gh run list --repo "$GITHUB_REPOSITORY" --workflow collecte.yml --limit 50',
      conclusion: "failure",
    };
    const actions = (id: number) => ({ id, conclusion: "failure", app: { slug: "github-actions" } });
    const issueOuverte = (r: ReturnType<typeof lancer>) =>
      r.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    // Postponed: the trial is run again later by the merge workflow. A pull request of the collection is no alert alone.
    const reporte = lancer("quotidien", {
      workflows: ACTIFS,
      prs: [pr],
      controles: [actions(501)],
      travaux: { "501": [{ name: "Set up job", conclusion: "success" }, creneau] },
    });
    expect(reporte.code, reporte.erreurs).toBe(0);
    expect(issueOuverte(reporte)).toBeUndefined();
    expect(reporte.appels.some((a) => a.chemin === "repos/exemple/depot/actions/jobs/501")).toBe(true);
    // Another step in red, or the job that cannot be read, or a check that is not an Actions job: a failure.
    const autreEtape = lancer("quotidien", {
      workflows: ACTIFS,
      prs: [pr],
      controles: [actions(502)],
      travaux: { "502": [{ name: "Run npm ci", conclusion: "failure" }] },
    });
    expect(String(issueOuverte(autreEtape)?.corps?.["body"])).toContain("1 contrôle(s) en échec");
    const illisible = lancer("quotidien", { workflows: ACTIFS, prs: [pr], controles: [actions(503)] });
    expect(String(issueOuverte(illisible)?.corps?.["body"])).toContain("1 contrôle(s) en échec");
    const mixte = lancer("quotidien", {
      workflows: ACTIFS,
      prs: [pr],
      controles: [
        actions(504),
        { id: 505, conclusion: "failure", app: { slug: "github-advanced-security" } },
        actions(506),
      ],
      travaux: { "504": [creneau], "506": [creneau] },
    });
    expect(String(issueOuverte(mixte)?.corps?.["body"])).toContain("1 contrôle(s) en échec");
  });

  it("« quotidien » says an update of the actions waits and is harmless, and opens no issue for a young update of npm", () => {
    const ancienne = {
      number: 14,
      title: "chore(deps): bump the actions group with 2 updates",
      user: { login: "dependabot[bot]" },
      head: { sha: "d".repeat(40), ref: "dependabot/github_actions/actions-9f" },
      created_at: new Date(Date.now() - 40 * 86_400_000).toISOString(),
      auto_merge: null,
    };
    const r = lancer("quotidien", { workflows: ACTIFS, prs: [ancienne] });
    const creee = r.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(String(creee?.corps?.["body"])).toContain("elle reste ouverte, rien n'est cassé");
    expect(String(creee?.corps?.["body"])).not.toContain("14 jours");
    expect(r.sortie).toContain("alerte=false");
    // Armed or not, a young update of npm waits for the planned merge: no issue.
    const jeune = {
      ...ancienne,
      number: 15,
      title: "chore(deps): bump vitest from 5.1.2 to 5.1.3",
      head: { sha: "e".repeat(40), ref: "dependabot/npm_and_yarn/vitest-5.1.3" },
      created_at: new Date().toISOString(),
      auto_merge: { merge_method: "squash" },
    };
    const calme = lancer("quotidien", { workflows: ACTIFS, prs: [jeune] });
    expect(calme.appels.filter((a) => a.methode === "POST")).toEqual([]);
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
    // 15 days: the renewal and its retries have failed, and only the maintainer can pay: the e-mail goes, in plain words.
    const tard = lancer("quotidien", { workflows: ACTIFS, rdap: rdap(15) });
    expect(tard.sortie).toContain("alerte=true");
    expect(tard.sortie).toContain("objet=Domaine : l'échéance approche");
    expect(tard.sortie).toContain("son renouvellement automatique n'a pas eu lieu");
    expect(tard.sortie).toContain("tableau de bord de Cloudflare");
    expect(tard.sortie).not.toMatch(MOTS_HORS_MESSAGE);
    // Renewed: the issue of the domain closes.
    const renouvele = lancer("quotidien", {
      workflows: ACTIFS,
      rdap: rdap(380),
      issues: [issue(30, "Domaine : l'échéance approche", "github-actions[bot]")],
    });
    expect(suite(renouvele, 30)).toContain("PATCH /");
  });

  it("« quotidien » writes to the maintainer when the production answers 503 DEPLOYMENT_PAUSED, and closes the issue when it answers", () => {
    const pause = lancer("quotidien", {
      workflows: ACTIFS,
      production: { statut: 503, entetes: { "x-vercel-error": "DEPLOYMENT_PAUSED" } },
    });
    const creee = pause.appels.find((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    expect(creee?.corps?.["title"]).toBe("Production : Vercel a mis le projet en pause");
    expect(String(creee?.corps?.["body"])).toContain("Resume Project");
    expect(pause.sortie).toContain("alerte=true");
    expect(pause.sortie).not.toMatch(MOTS_HORS_MESSAGE);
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
    // A ministry with a new name, one that is gone, in the published data: a point each, never an e-mail.
    const { "0c78ef90-614a-4fcb-b7af-449f6c66f6b6": transports, ...sansTransports } = ANNUAIRE;
    expect(transports?.nom).toBe("Ministère des Transports");
    const renomme = lancer("mensuel", {
      ...base,
      ministeres: {
        ...sansTransports,
        "da1d6275-6710-485d-a249-282cac69dfe7": { nom: "Ministère de la Culture et du Patrimoine", domaines: [] },
      },
    });
    expect(renomme.code, renomme.erreurs).toBe(0);
    const dit = String(
      renomme.appels.find((a) => a.methode === "POST" && a.chemin.endsWith("/issues"))?.corps?.["body"],
    );
    expect(dit).toContain("nouveaux ou renommés : « Ministère de la Culture et du Patrimoine »");
    expect(dit).toContain("ne sont plus dans l'annuaire : « Ministère des Transports »");
    expect(renomme.sortie).toContain("alerte=false");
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
    // The workflows of main whose last run ended in red: « CI » only; « Collecte » was repaired, and a pull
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

  it("gives a time limit to every read of the outside: the registry, the production, security.txt, npm", () => {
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
      expect(dehors.length).toBeGreaterThanOrEqual(2);
      expect(dehors.every((a) => a.signal)).toBe(true);
    }
    // Vercel is never asked: the deploy token's end is a date written down, not a reading.
    for (const r of [quotidien, mensuel]) expect(r.appels.some((a) => domaineDe(a.hote) === "vercel.com")).toBe(false);
    expect(quotidien.appels.some((a) => a.hote === "sovermap.com")).toBe(true);
    expect(mensuel.appels.some((a) => a.hote === "registry.npmjs.org")).toBe(true);
  });

  it("tries security.txt once more after a 5xx, like the registry, and the production's page never (its 503 is the pause)", () => {
    const bonne = { statut: 200, texte: "Expires: 2027-11-01T00:00:00Z\n" };
    const r = lancer("mensuel", {
      horloge: CALME,
      workflows: ACTIFS,
      securityReponses: [{ statut: 503 }, bonne],
    });
    expect(r.code, r.erreurs).toBe(0);
    expect(r.appels.filter((a) => a.chemin === ".well-known/security.txt")).toHaveLength(2);
    expect(r.resume).not.toMatch(/ : illisible \(/);
    // Twice a 503: the run ends in red, after two reads, with no e-mail.
    const deux = lancer("mensuel", { horloge: CALME, workflows: ACTIFS, securityReponses: [{ statut: 503 }] });
    expect(deux.code).toBe(1);
    expect(deux.appels.filter((a) => a.chemin === ".well-known/security.txt")).toHaveLength(2);
    expect(deux.sortie).toContain("alerte=false");
    // The production's page is read once, whatever it answers: a 503 « DEPLOYMENT_PAUSED » is the signal itself.
    const pause = lancer("quotidien", {
      workflows: ACTIFS,
      production: { statut: 503, entetes: { "x-vercel-error": "DEPLOYMENT_PAUSED" } },
    });
    expect(pause.appels.filter((a) => a.hote === "sovermap.com")).toHaveLength(1);
  }, 60_000);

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

  describe("a deployment that has failed for a week: the one e-mail of the deployment", () => {
    const TITRE = "Déploiement en échec depuis plus d'une semaine";
    const il_y_a = (horloge: string, jours: number) => new Date(Date.parse(horloge) - jours * 86_400_000).toISOString();
    const echec = (horloge: string, jours: number) =>
      issue(9, "Déploiement en échec", "github-actions[bot]", false, il_y_a(horloge, jours));

    it("opens its issue with an e-mail on the day the failure is a week old, and says what only the account holder can mend", () => {
      const r = lancer("quotidien", { horloge: MARDI, workflows: ACTIFS, issues: [echec(MARDI, 7)] });
      expect(r.code, r.erreurs).toBe(0);
      const corps = corpsOuvert(r, TITRE);
      expect(corps).toContain("Le site reste sur sa dernière bonne version");
      expect(corps).toContain("ses données vieillissent");
      expect(corps).toContain("jeton de déploiement");
      expect(corps).toContain("pause");
      // The words say no number that changes from one day to the next.
      expect(corps.split("\n\n")[0]).not.toMatch(/\d/);
      expect(r.sortie).toContain("alerte=true");
      expect(r.sortie).toContain(`objet=${TITRE}`);
      // The failure's own issue is left as it is: no comment, no closing.
      expect(suite(r, 9)).toEqual([]);
    });

    it("says nothing while the failure is under a week old, or when there is none", () => {
      const jeune = lancer("quotidien", { horloge: MARDI, workflows: ACTIFS, issues: [echec(MARDI, 6)] });
      expect(corpsOuvert(jeune, TITRE)).toBe("");
      expect(jeune.sortie).toContain("alerte=false");
      const aucune = lancer("quotidien", { horloge: MARDI, workflows: ACTIFS });
      expect(corpsOuvert(aucune, TITRE)).toBe("");
      expect(aucune.sortie).toContain("alerte=false");
      // An issue of the same title opened by a visitor is no failure of ours.
      const visiteur = lancer("quotidien", {
        horloge: MARDI,
        workflows: ACTIFS,
        issues: [issue(5, "Déploiement en échec", "visiteur", false, il_y_a(MARDI, 30))],
      });
      expect(corpsOuvert(visiteur, TITRE)).toBe("");
      expect(visiteur.sortie).toContain("alerte=false");
    });

    it("says it again each Monday while the failure lasts, and only then", () => {
      const premiere = lancer("quotidien", { horloge: MARDI, workflows: ACTIFS, issues: [echec(MARDI, 8)] });
      const longue = {
        ...issue(32, TITRE, "github-actions[bot]"),
        body: corpsOuvert(premiere, TITRE),
      };
      const issues = (horloge: string) => [echec(horloge, 9), longue];
      const mardi = lancer("quotidien", { horloge: MARDI, workflows: ACTIFS, issues: issues(MARDI) });
      expect(suite(mardi, 32)).toContain("POST /comments");
      expect(mardi.sortie).toContain("alerte=false");
      const lundi = lancer("quotidien", { horloge: LUNDI, workflows: ACTIFS, issues: issues(LUNDI) });
      expect(suite(lundi, 32)).toContain("POST /comments");
      expect(lundi.sortie).toContain("alerte=true");
      expect(lundi.stdout).toContain("rappel du lundi");
    });

    it("closes its issue as soon as the failure's own issue is closed (the next deployment succeeded)", () => {
      const longue = { ...issue(32, TITRE, "github-actions[bot]"), body: "x" };
      const r = lancer("quotidien", { horloge: MARDI, workflows: ACTIFS, issues: [longue] });
      expect(suite(r, 32)).toContain("PATCH /");
      expect(r.sortie).toContain("alerte=false");
    });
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

  describe("the token that deploys the site: a date written down, or the Actions variable VERCEL_JETON_FIN", () => {
    // A team-scoped token cannot be asked when it ends (Vercel answers 404 and 400 to the user's endpoints): its end is
    // the date of echeances.json (2027-11-27), unless the variable of the Actions says otherwise.
    const MOIS = (horloge: string) => Date.parse(horloge);
    /** A monthly run on a given day, every other check quiet. */
    const mensuelLe = (horloge: string, env: Record<string, string> = {}, extra: Record<string, unknown> = {}) =>
      lancer(
        "mensuel",
        {
          horloge,
          workflows: ACTIFS,
          securityTxt: `Preferred-Languages: fr, en\nExpires: ${new Date(MOIS(horloge) + 355 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z")}\n`,
          releases: [`donnees-${moisArchive(new Date(MOIS(horloge)))}`],
          etat: { collecte: { fin: new Date(MOIS(horloge) - 4 * 86_400_000).toISOString() } },
          ...extra,
        },
        env,
      );
    const issues = (r: ReturnType<typeof lancer>) =>
      r.appels.filter((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues");
    const J90 = "2027-08-29T00:00:00Z"; // 90 days before 2027-11-27
    const J61 = "2027-09-27T00:00:00Z";
    const J60 = "2027-09-28T00:00:00Z";
    const J56 = "2027-10-02T00:00:00Z"; // the 2nd of the month, 56 days before: the issue
    const J46 = "2027-10-12T00:00:00Z";
    const J45 = "2027-10-13T00:00:00Z";
    const J25 = "2027-11-02T00:00:00Z"; // the 2nd of the next month, 25 days before: the e-mail
    const PASSE = "2027-12-02T00:00:00Z"; // 5 days after
    const OUBLIE = "2028-01-06T00:00:00Z"; // 40 days after

    it("never asks Vercel for it, in any check, and needs no secret of Vercel's: no call, no token, no environment", () => {
      const code =
        readFileSync("scripts/controle/controle.mjs", "utf8") + readFileSync("scripts/controle/regles.mjs", "utf8");
      expect(code).not.toMatch(/api\.vercel\.com|process\.env\.VERCEL_TOKEN/);
      for (const mode of ["quotidien", "mensuel"] as const) {
        const r = mode === "mensuel" ? mensuelLe(J25) : lancer("quotidien", { workflows: ACTIFS, horloge: J25 });
        expect(r.code, r.erreurs).toBe(0);
        expect(
          r.appels.some((a) => domaineDe(a.hote) === "vercel.com"),
          mode,
        ).toBe(false);
      }
      // The daily check says nothing of the token, whatever the day: its end is the monthly check's matter.
      const quotidien = lancer("quotidien", { workflows: ACTIFS, horloge: J25 });
      expect(issues(quotidien)).toEqual([]);
      expect(quotidien.sortie).toContain("alerte=false");
    });

    it("takes the file's date with no variable: nothing before 60 days, an issue from 60, an e-mail from 45", () => {
      for (const jour of [J90, J61]) {
        const r = mensuelLe(jour);
        expect(r.code, r.erreurs).toBe(0);
        expect(issues(r), jour).toEqual([]);
        expect(r.sortie, jour).toContain("alerte=false");
        expect(r.resume, jour).toContain("échéances : 3 suivies, 0 proche(s)");
      }
      // 60 days: in the issue of the deadlines, no e-mail yet; the same at 56 and at 46 days.
      for (const [jour, jours] of [
        [J60, 60],
        [J56, 56],
        [J46, 46],
      ] as const) {
        const r = mensuelLe(jour);
        expect(r.code, r.erreurs).toBe(0);
        const corps = corpsOuvert(r, "Échéance proche");
        expect(corps, jour).toContain("le jeton Vercel du déploiement (VERCEL_TOKEN) : le 27/11/2027");
        expect(corps, jour).toContain(`dans ${jours} jours`);
        expect(r.sortie, jour).toContain("alerte=false");
      }
      // 45 days and fewer: the e-mail goes with it, in plain words and with the gesture that mends it.
      for (const [jour, jours] of [
        [J45, 45],
        [J25, 25],
      ] as const) {
        const r = mensuelLe(jour);
        expect(r.code, r.erreurs).toBe(0);
        expect(corpsOuvert(r, "Échéance proche"), jour).toContain(`dans ${jours} jours`);
        expect(r.sortie, jour).toContain("alerte=true");
        expect(r.sortie, jour).toContain("objet=Échéance proche");
        expect(r.sortie, jour).toContain(
          "sans un jeton neuf dans les secrets de l'environnement production, plus aucun déploiement",
        );
        expect(r.sortie, jour).not.toMatch(MOTS_HORS_MESSAGE);
      }
      // Passed: said as passed, with the e-mail (the date went by), then dropped after a month.
      const passe = mensuelLe(PASSE);
      expect(corpsOuvert(passe, "Échéance proche")).toContain("(passée)");
      expect(passe.sortie).toContain("alerte=true");
      const oublie = mensuelLe(OUBLIE);
      expect(issues(oublie)).toEqual([]);
      expect(oublie.sortie).toContain("alerte=false");
    });

    it("says it by e-mail once for the same words, and again when the words change (the next monthly check)", () => {
      const premiere = mensuelLe(J25);
      const ouverte = {
        ...issue(40, "Échéance proche", "github-actions[bot]"),
        body: corpsOuvert(premiere, "Échéance proche"),
      };
      // The same day twice: a comment, no second e-mail.
      const encore = mensuelLe(J25, {}, { issues: [ouverte] });
      expect(suite(encore, 40)).toContain("POST /comments");
      expect(encore.sortie).toContain("alerte=false");
      // A month later (the date has passed): other words, a new e-mail.
      const apres = mensuelLe(PASSE, {}, { issues: [ouverte] });
      expect(apres.sortie).toContain("alerte=true");
      // An issue opened at 56 days (no e-mail), the check at 25 days says the e-mail all the same.
      const tot = mensuelLe(J56);
      const ouvertTot = {
        ...issue(41, "Échéance proche", "github-actions[bot]"),
        body: corpsOuvert(tot, "Échéance proche"),
      };
      expect(mensuelLe(J25, {}, { issues: [ouvertTot] }).sortie).toContain("alerte=true");
    });

    it("skips the token when the variable says « aucune » (a token with no end): no line in the list, nothing said", () => {
      for (const jour of [J56, J25, PASSE]) {
        const r = mensuelLe(jour, { VERCEL_JETON_FIN: "aucune" });
        expect(r.code, r.erreurs).toBe(0);
        expect(issues(r), jour).toEqual([]);
        expect(r.sortie, jour).toContain("alerte=false");
        expect(r.resume, jour).toContain("échéances : 2 suivies, 0 proche(s)");
        expect(r.resume, jour).toContain("VERCEL_JETON_FIN : le jeton du déploiement n'a pas de date de fin");
      }
      // The issue of the deadlines, open for it, closes.
      const ouverte = issue(42, "Échéance proche", "github-actions[bot]");
      const ferme = mensuelLe(J25, { VERCEL_JETON_FIN: "aucune" }, { issues: [ouverte] });
      expect(suite(ferme, 42)).toContain("PATCH /");
    });

    it("takes the date of the variable when it holds one, in place of the file's", () => {
      // A date far away: nothing is said, the file's date (25 days) does not count.
      const loin = mensuelLe(J25, { VERCEL_JETON_FIN: "2028-03-01" });
      expect(loin.code, loin.erreurs).toBe(0);
      expect(issues(loin)).toEqual([]);
      expect(loin.sortie).toContain("alerte=false");
      expect(loin.resume).toContain("échéances : 3 suivies, 0 proche(s)");
      expect(loin.resume).toContain("VERCEL_JETON_FIN : la date de fin du jeton du déploiement vient de la variable");
      // A date near: said with that date, never the file's.
      const pres = mensuelLe(J56, { VERCEL_JETON_FIN: "2027-11-10" });
      const corps = corpsOuvert(pres, "Échéance proche");
      expect(corps).toContain("le jeton Vercel du déploiement (VERCEL_TOKEN) : le 10/11/2027 (dans 39 jours)");
      expect(corps).not.toContain("27/11/2027");
      expect(pres.sortie).toContain("alerte=true");
      // The window is the same, counted from the variable's date: 60 days make an issue, 61 nothing.
      expect(issues(mensuelLe("2027-09-11T00:00:00Z", { VERCEL_JETON_FIN: "2027-11-10" }))).toHaveLength(1);
      expect(issues(mensuelLe("2027-09-10T00:00:00Z", { VERCEL_JETON_FIN: "2027-11-10" }))).toEqual([]);
    });

    it("keeps the file's date when the variable is absent or empty, and says nothing of it", () => {
      for (const env of [{}, { VERCEL_JETON_FIN: "" }, { VERCEL_JETON_FIN: "   " }]) {
        const r = mensuelLe(J25, env);
        expect(r.code, r.erreurs).toBe(0);
        expect(corpsOuvert(r, "Échéance proche")).toContain("(dans 25 jours)");
        expect(r.sortie).toContain("alerte=true");
        expect(r.resume).not.toContain("VERCEL_JETON_FIN");
      }
    });

    it("keeps the file's date and says so when the variable is unreadable, without ever copying its value", () => {
      for (const valeur of [
        "ne-pas-recopier-7",
        "Aucune",
        "2027-13-40",
        "2027-02-30",
        "27/11/2027",
        "2028-01-01T00:00:00Z",
      ]) {
        const r = mensuelLe(J25, { VERCEL_JETON_FIN: valeur });
        expect(r.code, valeur).toBe(0);
        expect(r.resume, valeur).toContain("VERCEL_JETON_FIN : valeur illisible, la date du fichier est gardée");
        // The file's date still warns: an unreadable variable never silences the token.
        expect(corpsOuvert(r, "Échéance proche"), valeur).toContain("(dans 25 jours)");
        expect(r.sortie, valeur).toContain("alerte=true");
      }
      // The value is a plain variable, but it is never written back: no line, no issue, no e-mail carries it.
      const secret = mensuelLe(J25, { VERCEL_JETON_FIN: "ne-pas-recopier-7" });
      expect(JSON.stringify(secret)).not.toContain("ne-pas-recopier-7");
    });
  });

  describe("« pages »: the twenty key pages", () => {
    type Page = { statut?: number; entetes?: Record<string, string>; texte?: string; muette?: true };
    const ORIGINE = "https://sovermap.com";
    const page = (adresse: string, robots = ""): Page => ({
      texte: `<head>${robots}<link rel="canonical" href="${ORIGINE}${adresse}"/></head>`,
    });
    /** The site as an engine finds it, everything open, but for what a case changes. */
    const site = (change: Record<string, Page> = {}): Record<string, Page> => ({
      "/robots.txt": { texte: "User-agent: *\nAllow: /\n" },
      [PLANS[0]]: { texte: PAGES_CLES.map((a) => `<url><loc>${ORIGINE}${a}</loc></url>`).join("") },
      [PLANS[1]]: { texte: "<urlset></urlset>" },
      ...Object.fromEntries(PAGES_CLES.map((a) => [a, page(a)])),
      ...change,
    });
    const FERMEE = { "/methode": page("/methode", '<meta name="robots" content="noindex"/>') };
    const PAGES = "Pages clés fermées aux moteurs de recherche";
    /** The check of one day; `hier`: what the check before it left, as the workflow carries it from one to the next. */
    const veille = (hier: string, jour: string, scenario: Record<string, unknown>, env = {}) =>
      lancer(
        "pages",
        { horloge: `${jour}T20:00:00Z`, site: site(), ...scenario },
        { PORTE: "ouverte-indexee", SUIVI_DES_PAGES: hier, PAUSE_ENTRE_PAGES_MS: "0", ...env },
      );
    /** What a check leaves to the next one: one line, or nothing when the day does not count. */
    const laisse = (r: ReturnType<typeof lancer>) => /^suivi=(.*)$/m.exec(r.sortie)?.[1] ?? "";
    const lancements = (r: ReturnType<typeof lancer>) => r.appels.filter((a) => a.chemin.endsWith("/dispatches"));
    const ouvertes = (r: ReturnType<typeof lancer>) =>
      r.appels.filter((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues").map((a) => a.corps);

    it("reads each page once, and says nothing to anyone when all are open", () => {
      const r = veille("", "2026-12-24", {});
      expect(r.code, r.erreurs).toBe(0);
      expect(r.resume).toContain("pages clés : 20 ouvertes, 0 fermée(s), 0 sans réponse claire");
      expect(r.appels.filter((a) => a.hote === "sovermap.com").map((a) => `/${a.chemin}`)).toEqual([
        "/robots.txt",
        ...PLANS,
        ...PAGES_CLES,
      ]);
      expect(r.appels.filter((a) => a.methode !== "GET")).toEqual([]);
    });

    it("waits for a second day, deploys once, then says it in an issue, and forgets once the page is open", () => {
      const premier = veille("", "2026-12-24", { site: site(FERMEE) });
      expect(premier.resume).toContain("- /methode se dit hors des index");
      expect(premier.appels.filter((a) => a.methode !== "GET")).toEqual([]);

      const deuxieme = veille(laisse(premier), "2026-12-25", { site: site(FERMEE) });
      expect(lancements(deuxieme).map((a) => [a.chemin, a.corps])).toEqual([
        ["repos/exemple/depot/actions/workflows/deploiement.yml/dispatches", { ref: "main" }],
      ]);
      expect(ouvertes(deuxieme)).toEqual([]);

      const troisieme = veille(laisse(deuxieme), "2026-12-26", { site: site(FERMEE) });
      expect(lancements(troisieme)).toEqual([]);
      expect(ouvertes(troisieme)).toEqual([{ title: PAGES, body: expect.stringContaining("- /methode") }]);
      // The robot repaired what it could: nothing is asked of the maintainer by e-mail.
      expect(troisieme.sortie).toContain("alerte=false");

      const rouverte = veille(laisse(troisieme), "2026-12-27", { issues: [issue(12, PAGES, "github-actions[bot]")] });
      expect(suite(rouverte, 12)).toContain("PATCH /");
      expect(JSON.parse(laisse(rouverte))).toEqual({ jour: "2026-12-27", fermees: {}, relance: null });
    });

    it("says at once a new deployment that the robot could not start", () => {
      const hier = laisse(veille("", "2026-12-24", { site: site(FERMEE) }));
      const r = veille(hier, "2026-12-25", { site: site(FERMEE), lancementRefuse: true });
      expect(ouvertes(r)).toEqual([{ title: PAGES, body: expect.stringContaining("n'a pas pu relancer") }]);
      expect(JSON.parse(laisse(r))).toMatchObject({ fermees: { "/methode": 2 }, relance: null });
    });

    it("keeps the day's memory even when GitHub refuses the issue", () => {
      const relancee = JSON.stringify({ jour: "2026-12-25", fermees: { "/methode": 2 }, relance: "2026-12-25" });
      const r = veille(relancee, "2026-12-26", { site: site(FERMEE), issuesRefusees: true });
      expect(r.code).toBe(1);
      expect(JSON.parse(laisse(r))).toEqual({ jour: "2026-12-26", fermees: { "/methode": 3 }, relance: "2026-12-25" });
    });

    it("deploys nothing for a paused project, whose own check says it", () => {
      const pause: Page = { statut: 503, entetes: { "x-vercel-error": "DEPLOYMENT_PAUSED" }, texte: "paused" };
      const partout = Object.fromEntries(["/robots.txt", ...PLANS, ...PAGES_CLES].map((a) => [a, pause]));
      const hier = JSON.stringify({ jour: "2026-12-24", fermees: { "/methode": 1 }, relance: null });
      const r = veille(hier, "2026-12-25", { site: partout });
      expect(r.code, r.erreurs).toBe(0);
      expect(r.resume).toContain("ce jour ne compte pas");
      expect(r.appels.filter((a) => a.methode !== "GET")).toEqual([]);
      expect(laisse(r)).toBe("");
    });

    it("says a refusal of the firewall in an issue, without a new deployment", () => {
      const refus: Page = { statut: 403, entetes: { "x-vercel-mitigated": "deny" }, texte: "Forbidden" };
      const hier = JSON.stringify({ jour: "2026-12-24", fermees: { "/methode": 1 }, relance: null });
      const r = veille(hier, "2026-12-25", { site: site({ "/methode": refus }) });
      expect(lancements(r)).toEqual([]);
      expect(ouvertes(r)).toEqual([
        { title: PAGES, body: expect.stringContaining("un nouveau déploiement n'y changerait rien") },
      ]);
    });

    it("does not take a check of Vercel's firewall for a closed page", () => {
      const defi: Page = { statut: 403, entetes: { "x-vercel-mitigated": "challenge" }, texte: "Security Checkpoint" };
      const tout = veille("", "2026-12-24", { site: site({ "/robots.txt": defi }) });
      expect(tout.code, tout.erreurs).toBe(0);
      expect(tout.resume).toContain("ce jour ne compte pas");
      expect(laisse(tout)).toBe("");
      // One page alone behind it: nothing is said of it, and an open issue stays open.
      const une = veille("", "2026-12-24", {
        site: site({ "/methode": defi }),
        issues: [issue(12, PAGES, "github-actions[bot]")],
      });
      expect(une.resume).toContain("19 ouvertes, 0 fermée(s), 1 sans réponse claire (Vercel a répondu à leur place)");
      expect(suite(une, 12)).toEqual([]);
    });

    it("asks twice a page that does not answer, and reads robots.txt as an engine does when it is not there", () => {
      const muette = veille("", "2026-12-24", { site: site({ "/methode": { muette: true } }) });
      expect(muette.appels.filter((a) => a.chemin === "methode")).toHaveLength(2);
      expect(muette.resume).toContain("- /methode ne répond pas");
      const sans = veille("", "2026-12-24", { site: site({ "/robots.txt": { statut: 404 } }) });
      expect(sans.resume).toContain("20 ouvertes");
      const cassee = veille("", "2026-12-24", { site: site({ "/robots.txt": { statut: 500 } }) });
      expect(cassee.resume).toContain("0 ouvertes, 20 fermée(s)");
    });

    it("reads nothing behind a closed door", () => {
      for (const PORTE of ["fermee", "ouverte"]) {
        const r = veille("", "2026-12-24", {}, { PORTE });
        expect(r.code, r.erreurs).toBe(0);
        expect(r.appels).toEqual([]);
      }
    });
  });

  describe("« poids »: what the deployment weighs", () => {
    const POIDS = "Le poids du déploiement";
    const dit = (octets: number) =>
      JSON.stringify({
        octets,
        fichiers: 24_630,
        pages: 4767,
        familles: { radiographie: { pages: 2703, octets: 147_300_000 }, code: { pages: 0, octets: 3_800_000 } },
      });
    const peser = (env: Record<string, string>, issues: unknown[] = []) => lancer("poids", { issues }, env);
    const ouvertes = (r: ReturnType<typeof lancer>) =>
      r.appels.filter((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues").map((a) => a.corps);

    it("opens an issue past the budget, and closes it under", () => {
      const lourd = peser({ POIDS_LU: "true", POIDS: dit(POIDS_MAX + 1) });
      expect(lourd.code, lourd.erreurs).toBe(0);
      expect(ouvertes(lourd)).toEqual([
        { title: POIDS, body: expect.stringContaining("radiographie (147 Mo), code (4 Mo)") },
      ]);
      // A budget holds nothing back and asks nothing of the maintainer.
      expect(lourd.sortie).toContain("alerte=false");
      const juste = peser({ POIDS_LU: "true", POIDS: dit(POIDS_MAX) }, [issue(13, POIDS, "github-actions[bot]")]);
      expect(juste.resume).toContain("4767 pages, 24630 fichiers");
      expect(suite(juste, 13)).toContain("PATCH /");
    });

    it("says a build that no longer gives its weight, and is silent about a log that Vercel did not give", () => {
      for (const illisible of ["", "{}", dit(0)]) {
        const muet = peser({ POIDS_LU: "true", POIDS: illisible });
        expect(muet.code, muet.erreurs).toBe(0);
        expect(ouvertes(muet)).toEqual([{ title: POIDS, body: expect.stringContaining("ne dit plus son poids") }]);
      }
      for (const POIDS_LU of ["false", ""]) {
        const absent = peser({ POIDS_LU, POIDS: "" });
        expect(absent.code, absent.erreurs).toBe(0);
        expect(absent.appels).toEqual([]);
        expect(absent.resume).toContain("ne s'est pas lu");
      }
    });
  });

  it("writes no e-mail in any mode but for what the maintainer alone can do, and no internal phrase", () => {
    const code =
      readFileSync("scripts/controle/controle.mjs", "utf8") + readFileSync("scripts/controle/regles.mjs", "utf8");
    expect(code).not.toMatch(PHRASES_HORS_FICHIER);
    // Each call of the e-mail is a choice made on one line: the domain, the pause, a deployment that has failed for a
    // week, and the deadlines of the maintainer's (the token that deploys the site, from 45 days before its end).
    expect([...readFileSync("scripts/controle/controle.mjs", "utf8").matchAll(/courriel: /g)]).toHaveLength(4);
  });
});
