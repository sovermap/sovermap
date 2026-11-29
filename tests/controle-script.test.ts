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

const DOSSIER = mkdtempSync(path.join(tmpdir(), "controle-script-"));
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

const FAUX_GITHUB = `
import { appendFileSync, readFileSync } from "node:fs";
const scenario = JSON.parse(readFileSync(process.env.SCENARIO, "utf8"));
const reponse = (status, corps) =>
  new Response(corps === null ? null : JSON.stringify(corps), { status, headers: { "content-type": "application/json" } });
globalThis.fetch = async (adresse, init = {}) => {
  const u = new URL(String(adresse));
  const chemin = u.pathname.replace(/^\\//, "");
  const methode = init.method ?? "GET";
  appendFileSync(process.env.APPELS, JSON.stringify({ methode, chemin, corps: init.body ? JSON.parse(init.body) : null }) + "\\n");
  if (methode === "GET" && chemin === "repos/exemple/depot/issues") {
    const createur = u.searchParams.get("creator");
    const issues = (scenario.issues ?? []).filter((i) => createur === null || i.user.login === createur);
    return reponse(200, u.searchParams.get("page") === "1" ? issues : []);
  }
  if (methode === "GET" && /^repos\\/exemple\\/depot\\/actions\\/workflows\\/[^/]+$/.test(chemin)) {
    const etat = (scenario.workflows ?? {})[chemin.split("/").pop()];
    return etat === undefined ? reponse(404, { message: "Not Found" }) : reponse(200, { state: etat });
  }
  if (methode === "GET" && chemin.endsWith("/comments")) return reponse(200, scenario.commentaires ?? []);
  if (methode === "GET" && chemin === "repos/exemple/depot/pulls") return reponse(200, scenario.prs ?? []);
  if (methode === "PUT") return reponse(204, null);
  if (methode === "POST" && chemin === "repos/exemple/depot/issues") return reponse(201, { number: 41 });
  if (methode === "POST" || methode === "PATCH") return reponse(200, {});
  return reponse(404, { message: "Not Found" });
};
`;
const MODULE = path.join(DOSSIER, "faux-github.mjs");
writeFileSync(MODULE, FAUX_GITHUB);

type Appel = { methode: string; chemin: string; corps: Record<string, unknown> | null };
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

const ACTIFS = Object.fromEntries(
  [
    "collecte.yml",
    "fraicheur.yml",
    "archives.yml",
    "copies.yml",
    "annuaire.yml",
    "deploiement.yml",
    "controle-quotidien.yml",
    "controle-mensuel.yml",
  ].map((f) => [f, "active"]),
);
const issue = (numero: number, titre: string, login: string) => ({
  number: numero,
  title: titre,
  user: { login },
  comments: 0,
});

describe("the checks' script (scripts/controle/controle.mjs)", () => {
  it("« entretien » enables the workflows again, and opens no issue at all when all is well", () => {
    const r = lancer("entretien", { workflows: ACTIFS });
    expect(r.code, r.erreurs).toBe(0);
    expect(r.appels.filter((a) => a.methode === "PUT" && a.chemin.endsWith("/enable"))).toHaveLength(8);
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
      { RESULTAT: "success" },
    );
    expect(r.appels.filter((a) => a.methode === "PATCH").map((a) => a.chemin)).toEqual([
      "repos/exemple/depot/issues/9",
    ]);
  });

  it("« production » opens its issue when probe:prod is red, ends in red, and keeps only the probe's own lines", () => {
    const r = lancer("production", {}, { CODE: "1", LIGNES: "probe:prod : /qualite répond 200, pas 404\nautre chose" });
    expect(r.code).toBe(1);
    const corps = String(r.appels.find((a) => a.methode === "POST")?.corps?.["body"]);
    expect(corps).toContain("- /qualite répond 200, pas 404");
    expect(corps).not.toContain("autre chose");
  });

  it("an issue of the same title opened by a visitor never silences an alert", () => {
    const r = lancer("production", { issues: [issue(5, "Production : probe:prod rouge", "visiteur")] }, { CODE: "1" });
    expect(r.appels.filter((a) => a.methode === "POST" && a.chemin === "repos/exemple/depot/issues")).toHaveLength(1);
    expect(r.appels.some((a) => a.chemin.startsWith("repos/exemple/depot/issues/5"))).toBe(false);
    expect(r.sortie).toContain("alerte=true");
  });
});
