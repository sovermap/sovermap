// A preview of a branch, made as the production's workflow makes its deployment, without --prod (the owner's rule of
// 20/11/2026: a preview before each merge that touches the door, the routing, next.config.ts, vercel.json, the
// headers or the icons). In a copy of the commit (git archive, no .git) in the system's temporary folder, with the PC's
// CLI (scripts/entretien/cli-vercel-pc.sh): « vercel pull --environment=preview », « rm -rf .vercel », then « vercel
// deploy --build-env GITHUB_SHA=… --build-env NEXT_PUBLIC_SITE_URL=… ». « ouverte »: this preview alone gets the open
// door and indexing, at build and at run time (never the production's variables; it stays behind Vercel
// Authentication). The CLI's output goes to a log, the preview's address to a file, both in the temporary folder and
// never shown: the address names the team. Prints exit codes and the deployment's id only.
// From the repository's root, with the project's token in .env.local (never shown):
//   node --env-file=.env.local scripts/entretien/preversion.mjs <branch or commit> [fermee|ouverte]
// The CLI is looked for in SOVERMAP_CLI_VERCEL (its vc.js), else in <temporary folder>/sovermap-cli-vercel.
// Then: the door's list in Edge (npm run porte:navigateur -- --arriere-plan), and the preview deleted once checked
// (scripts/entretien/supprimer-deploiement.mjs). At most 10 deployments a day (UTC), previews included.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const [reference, mode = "fermee"] = process.argv.slice(2);
if (!reference || !["fermee", "ouverte"].includes(mode)) {
  console.log("preversion : <branche ou commit> [fermee|ouverte] attendus");
  process.exit(2);
}
const vc =
  process.env.SOVERMAP_CLI_VERCEL ??
  path.join(tmpdir(), "sovermap-cli-vercel", "node_modules", "vercel", "dist", "vc.js");
if (!existsSync(vc)) {
  console.log("preversion : CLI de Vercel absente ; d'abord : bash scripts/entretien/cli-vercel-pc.sh <dossier>");
  process.exit(2);
}
const jeton = process.env.VERCEL_TOKEN ?? "";
if (jeton === "") {
  console.log("preversion : VERCEL_TOKEN absent");
  process.exit(1);
}
const git = (...args) => spawnSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28 });
const sha = git("rev-parse", "--verify", `${reference}^{commit}`).stdout.trim();
if (!/^[0-9a-f]{40}$/.test(sha)) {
  console.log("preversion : branche ou commit introuvable");
  process.exit(2);
}

const ici = path.join(tmpdir(), "sovermap-preversion");
const copie = path.join(ici, `copie-${sha.slice(0, 9)}`);
const journal = path.join(ici, "journal.log");
const fichierAdresse = path.join(ici, "adresse.txt");
rmSync(copie, { recursive: true, force: true });
mkdirSync(copie, { recursive: true });
// The copy never stays behind, whatever happens next.
process.on("exit", () => rmSync(copie, { recursive: true, force: true }));
writeFileSync(journal, "");
rmSync(fichierAdresse, { force: true });
const archive = git("archive", "--format=tar", "-o", `${copie}.tar`, sha);
// Relative names, from the temporary folder: GNU tar (Git Bash) reads « C:… » as a remote host.
const nom = path.basename(copie);
const deballe = archive.status === 0 ? spawnSync("tar", ["-xf", `${nom}.tar`, "-C", nom], { cwd: ici }) : archive;
rmSync(`${copie}.tar`, { force: true });
console.log(`copie de ${sha.slice(0, 9)} : code ${deballe.status}`);
if (deballe.status !== 0) process.exit(1);

// The door: only this preview's variables, and only for « ouverte ».
const porte =
  mode === "ouverte" ? ["SITE_PUBLIC=open", "SITE_INDEXING=open"].flatMap((v) => ["--build-env", v, "--env", v]) : [];
const projet = JSON.parse(readFileSync(".vercel/project.json", "utf8"));
const env = {
  ...process.env,
  VERCEL_ORG_ID: projet.orgId,
  VERCEL_PROJECT_ID: projet.projectId,
  VERCEL_TELEMETRY_DISABLED: "1",
};
// As in the workflow: the token only as the CLI's option, never in its environment.
delete env.VERCEL_TOKEN;
const lancer = (args) => {
  const r = spawnSync(process.execPath, [vc, ...args], { cwd: copie, env, encoding: "utf8", maxBuffer: 1 << 28 });
  writeFileSync(journal, `${r.stdout ?? ""}\n${r.stderr ?? ""}\n`, { flag: "a" });
  return r;
};

const tirer = lancer(["pull", "--yes", "--environment=preview", "--token", jeton]);
console.log(`vercel pull : code ${tirer.status}`);
if (tirer.status !== 0) process.exit(1);
rmSync(path.join(copie, ".vercel"), { recursive: true, force: true });
const deployer = lancer([
  "deploy",
  "--yes",
  "--token",
  jeton,
  "--build-env",
  `GITHUB_SHA=${sha}`,
  "--build-env",
  "NEXT_PUBLIC_SITE_URL=https://sovermap.com",
  ...porte,
]);
rmSync(copie, { recursive: true, force: true });
console.log(`porte de cette préversion : ${mode}`);
console.log(`vercel deploy : code ${deployer.status}`);
const sortie = `${deployer.stdout ?? ""}\n${deployer.stderr ?? ""}`;
const adresse = (sortie.match(/https:\/\/[a-z0-9-]+\.vercel\.app/g) ?? []).find(
  (a) => a !== "https://sovermap.vercel.app",
);
if (deployer.status !== 0 || adresse === undefined) process.exit(1);
writeFileSync(fichierAdresse, `${adresse}\n`);
const r = await fetch(
  `https://api.vercel.com/v13/deployments/${new URL(adresse).host}?teamId=${encodeURIComponent(projet.orgId)}`,
  { headers: { Authorization: `Bearer ${jeton}` } },
);
const j = r.status === 200 ? await r.json() : null;
console.log(
  `déploiement : HTTP ${r.status} ; ${j?.id ?? "?"} ; cible ${j?.target ?? "preview"} ; état ${j?.readyState ?? "?"} ; projet sovermap : ${j?.projectId === projet.projectId}`,
);
console.log(`son adresse : dans ${fichierAdresse} (jamais affichée ni copiée : elle nomme l'équipe)`);
