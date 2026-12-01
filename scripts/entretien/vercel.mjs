// The verified CLI of Vercel, for the commands of docs/urgence.md (the fresh review of PR 19: « npx vercel » would
// download the latest CLI, without any fingerprint, and run it with the owner's session). From the repository's root:
//   node --env-file=.env.local scripts/entretien/vercel.mjs <the CLI's arguments…>
// It runs only the CLI that scripts/entretien/cli-vercel-pc.sh installed and verified (cheminCli, cliNonVerifiee), never
// a download (environnementCli), with the project's token as its option (VERCEL_TOKEN, never shown), and only the
// commands of the emergencies (argumentsRefuses: never a deployment to production, a deletion, nor anything that writes
// .env.local). Its output is the CLI's own, on this screen only: never copied into a file of the project.
import { spawnSync } from "node:child_process";
import { argumentsRefuses, cheminCli, cliNonVerifiee, environnementCli, INSTALLER_CLI } from "../lib/vercel-cli.mjs";

const refuse = (message, code = 2) => {
  console.log(`vercel : ${message}`);
  process.exit(code);
};

const args = process.argv.slice(2);
const interdit = argumentsRefuses(args);
if (interdit !== null) refuse(interdit);
const vc = cheminCli();
if (vc === null) refuse("SOVERMAP_CLI_VERCEL doit être un chemin absolu");
const cli = cliNonVerifiee(vc);
if (cli !== null) refuse(`${cli} ; d'abord : ${INSTALLER_CLI}`);
const jeton = process.env.VERCEL_TOKEN ?? "";
if (jeton === "") refuse("VERCEL_TOKEN absent (node --env-file=.env.local …)", 1);
const r = spawnSync(process.execPath, [vc, ...args, "--token", jeton], {
  stdio: "inherit",
  env: environnementCli(process.env),
});
process.exit(r.status ?? 1);
