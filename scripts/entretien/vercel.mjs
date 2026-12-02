// The verified CLI of Vercel, for the commands of docs/urgence.md (the fresh review of PR 19: « npx vercel » would
// download the latest CLI, without any fingerprint, and run it with the owner's session). From the repository's root:
//   node --env-file=.env.local scripts/entretien/vercel.mjs <the CLI's arguments…>
//   node --env-file=.env.local scripts/entretien/vercel.mjs --ouverture env update SITE_PUBLIC --environment production --value open --yes
// It runs only the CLI that scripts/entretien/cli-vercel-pc.sh installed and verified (cheminCli, cliNonVerifiee), never
// a download, and only the shapes of the emergencies' commands (argumentsRefuses; the fresh reviews of PR 22). Before
// the CLI, Vercel itself says that the linked project is sovermap and, for « rollback » and « promote », that the
// deployment is a production one of that project (cibleRefusee: the CLI acts on the deployment's own project, which may
// be another of the team). The CLI gets that project by VERCEL_ORG_ID and VERCEL_PROJECT_ID, which it reads before
// .vercel/project.json, and the project's token in its own environment (VERCEL_TOKEN), never on its command line, where
// a « -- » would turn it into a plain word and the list of processes would show it; none of the other secrets of
// .env.local (environnementCli). « --ouverture », first, is the tool's own: the door may then be set to « open », after
// the owner's « ouvre » only. Its output is the CLI's own, on this screen only: never copied into a file.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  argumentsRefuses,
  cheminCli,
  cibleRefusee,
  cliNonVerifiee,
  environnementCli,
  INSTALLER_CLI,
  PROJET,
} from "../lib/vercel-cli.mjs";

const refuse = (message, code = 2) => {
  console.log(`vercel : ${message}`);
  process.exit(code);
};

const brut = process.argv.slice(2);
const ouverture = brut[0] === "--ouverture";
const args = ouverture ? brut.slice(1) : brut;
const interdit = argumentsRefuses(args, { ouverture });
if (interdit !== null) refuse(interdit);
let projet = null;
try {
  projet = JSON.parse(readFileSync(".vercel/project.json", "utf8"));
} catch {
  refuse("lancer depuis la racine du dépôt, lié au projet sovermap (.vercel/project.json)");
}
const projectId = String(projet?.projectId ?? "");
const orgId = String(projet?.orgId ?? "");
if (projet?.projectName !== PROJET || !/^prj_[A-Za-z0-9]+$/.test(projectId) || !/^team_[A-Za-z0-9]+$/.test(orgId)) {
  refuse("le dossier courant n'est pas lié au projet sovermap");
}
const vc = cheminCli();
if (vc === null) refuse("SOVERMAP_CLI_VERCEL doit être un chemin absolu");
const cli = cliNonVerifiee(vc);
if (cli !== null) refuse(`${cli} ; d'abord : ${INSTALLER_CLI}`);
const jeton = process.env.VERCEL_TOKEN ?? "";
if (jeton === "") refuse("VERCEL_TOKEN absent (node --env-file=.env.local …)", 1);
// Without --api, the CLI reads the API's address in its own configuration (config.api of com.vercel.cli): one there
// would send the token elsewhere (the fourth fresh review of PR 22). Its keys only are read, never a value shown.
const configuration = path.join(process.env.APPDATA ?? "", "com.vercel.cli", "Data", "config.json");
if (existsSync(configuration)) {
  let cles = [];
  try {
    cles = Object.keys(JSON.parse(readFileSync(configuration, "utf8")) ?? {});
  } catch {
    refuse("la configuration de la CLI ne se lit pas");
  }
  if (cles.includes("api")) refuse("la configuration de la CLI donne une autre adresse à son API (config.api)");
}

/** One read of Vercel's API, for this team: its status and its JSON (never shown). */
async function lire(chemin) {
  try {
    const r = await fetch(`https://api.vercel.com${chemin}?teamId=${encodeURIComponent(orgId)}`, {
      headers: { Authorization: `Bearer ${jeton}` },
    });
    return { code: r.status, j: await r.json().catch(() => null) };
  } catch {
    return { code: 0, j: null };
  }
}
const lie = await lire(`/v9/projects/${encodeURIComponent(projectId)}`);
if (lie.j?.name !== PROJET) refuse(`le projet lié n'est pas sovermap, d'après Vercel (HTTP ${lie.code})`);
if (args[0] === "rollback" || args[0] === "promote") {
  const vu = await lire(`/v13/deployments/${encodeURIComponent(args[1] ?? "")}`);
  const refus = cibleRefusee(vu.code === 200 ? vu.j : null, projectId);
  if (refus !== null) refuse(`${args[0]} refusé : ${refus} (HTTP ${vu.code})`);
}

const env = {
  ...environnementCli(process.env),
  VERCEL_TOKEN: jeton,
  VERCEL_ORG_ID: orgId,
  VERCEL_PROJECT_ID: projectId,
};
// Never the standard input: « env update » reads it before « --value », so a value piped in would open the door without
// « --ouverture » (the third fresh review of PR 22). No emergency's command reads it.
const r = spawnSync(process.execPath, [vc, ...args], { stdio: ["ignore", "inherit", "inherit"], env });
process.exit(r.status ?? 1);
