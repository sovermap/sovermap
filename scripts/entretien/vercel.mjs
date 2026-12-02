// The verified CLI of Vercel, for the commands of docs/urgence.md (the fresh review of PR 19: « npx vercel » would
// download the latest CLI, without any fingerprint, and run it with the owner's session). From the repository's root:
//   node --env-file=.env.local scripts/entretien/vercel.mjs <the CLI's arguments…>
//   node --env-file=.env.local scripts/entretien/vercel.mjs --ouverture env update SITE_PUBLIC --environment production --value open --yes
// It runs only the CLI that scripts/entretien/cli-vercel-pc.sh installed and verified (cheminCli, cliNonVerifiee), never
// a download (environnementCli), on the project « sovermap » alone (.vercel/project.json), and only the shapes of the
// emergencies' commands (argumentsRefuses; the fresh review of PR 22). The project's token goes in the CLI's own
// environment (VERCEL_TOKEN, which the CLI reads), never on its command line, where a « -- » would turn it into a plain
// word and the list of processes would show it. « --ouverture », first, is the tool's own: the door may then be set to
// « open », after the owner's « ouvre » only. Its output is the CLI's own, on this screen only: never copied into a file.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { argumentsRefuses, cheminCli, cliNonVerifiee, environnementCli, INSTALLER_CLI } from "../lib/vercel-cli.mjs";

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
if (projet?.projectName !== "sovermap") refuse("le dossier courant n'est pas lié au projet sovermap");
const vc = cheminCli();
if (vc === null) refuse("SOVERMAP_CLI_VERCEL doit être un chemin absolu");
const cli = cliNonVerifiee(vc);
if (cli !== null) refuse(`${cli} ; d'abord : ${INSTALLER_CLI}`);
const jeton = process.env.VERCEL_TOKEN ?? "";
if (jeton === "") refuse("VERCEL_TOKEN absent (node --env-file=.env.local …)", 1);
const r = spawnSync(process.execPath, [vc, ...args], {
  stdio: "inherit",
  env: { ...environnementCli(process.env), VERCEL_TOKEN: jeton },
});
process.exit(r.status ?? 1);
