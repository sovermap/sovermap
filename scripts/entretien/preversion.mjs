// A preview of a branch, made as the production's workflow makes its deployment, without --prod (a preview before
// each merge that touches the door, the routing, next.config.ts, vercel.json, the headers or the icons). In a copy of
// the commit (git archive, no .git) in the system's temporary folder, with the PC's verified CLI
// (scripts/entretien/cli-vercel-pc.sh): « vercel pull --environment=preview » (its door is read; a closed preview is
// refused if it is open or unreadable), « rm -rf .vercel », then « vercel deploy » with the commit and the site's
// address (« ouverte »: this preview alone gets the open door and indexing; it stays behind Vercel Authentication).
// One preview at a time (a lock, taken over from a stopped run). The CLI's output goes to a log, the preview's
// address to a file, both in <temporary folder>/sovermap-preversion and never shown: the address names the team.
// Prints exit codes, the deployment's id and checks only; an error, by its code only (never a path). From the
// repository's root, with the project's token in .env.local (never shown), with a long time limit (a build takes
// minutes; a run stopped midway leaves its lock, taken over by the next one):
//   node --env-file=.env.local scripts/entretien/preversion.mjs <branch or commit> [fermee|ouverte]
// The CLI is looked for in SOVERMAP_CLI_VERCEL (its vc.js), else in %LOCALAPPDATA%\sovermap\cli-vercel. Then: the
// door's list in Edge (npm run porte:navigateur -- --arriere-plan), and the preview deleted once checked
// (scripts/entretien/supprimer-deploiement.mjs). At most 15 deployments a day (UTC), previews included, 2 of them kept for an emergency.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  adresseDeLaSortie,
  argumentsPreversion,
  cheminCli,
  cliNonVerifiee,
  environnementCli,
  INSTALLER_CLI,
  PROJET,
  porteDesVariables,
  prendreVerrou,
} from "../lib/vercel-cli.mjs";

const refuse = (message, code = 2) => {
  console.log(`preversion : ${message}`);
  process.exit(code);
};

async function principal() {
  const [reference, mode = "fermee"] = process.argv.slice(2);
  if (!reference || !["fermee", "ouverte"].includes(mode)) refuse("<branche ou commit> [fermee|ouverte] attendus");
  // Resolved once, from the repository's root: the CLI later runs inside the copy, never on a file of the commit
  // (cheminCli: SOVERMAP_CLI_VERCEL, or %LOCALAPPDATA%\sovermap\cli-vercel; an absolute path only).
  const vc = cheminCli();
  if (vc === null) refuse("SOVERMAP_CLI_VERCEL doit être un chemin absolu");
  const cli = cliNonVerifiee(vc);
  if (cli !== null) refuse(`${cli} ; d'abord : ${INSTALLER_CLI}`);
  const jeton = process.env.VERCEL_TOKEN ?? "";
  if (jeton === "") refuse("VERCEL_TOKEN absent", 1);
  const projet = JSON.parse(readFileSync(".vercel/project.json", "utf8"));
  if (typeof projet.orgId !== "string" || typeof projet.projectId !== "string")
    refuse(".vercel/project.json incomplet", 1);
  const sha = spawnSync("git", ["rev-parse", "--verify", `${reference}^{commit}`], { encoding: "utf8" }).stdout.trim();
  if (!/^[0-9a-f]{40}$/.test(sha)) refuse("branche ou commit introuvable");

  // The project the link names must be sovermap, read from Vercel itself (never only from .vercel/project.json).
  const api = (chemin) =>
    fetch(`https://api.vercel.com${chemin}?teamId=${encodeURIComponent(projet.orgId)}`, {
      headers: { Authorization: `Bearer ${jeton}` },
    });
  const lu = await api(`/v9/projects/${encodeURIComponent(projet.projectId)}`);
  const nom = lu.status === 200 ? (await lu.json()).name : null;
  console.log(`projet lié : HTTP ${lu.status} ; sovermap : ${nom === PROJET}`);
  if (nom !== PROJET) refuse("le projet lié n'est pas sovermap", 1);

  // One preview at a time: two would share the copy, the log and the address.
  const ici = path.join(tmpdir(), "sovermap-preversion");
  mkdirSync(ici, { recursive: true });
  const verrou = path.join(ici, "verrou");
  if (!prendreVerrou(verrou, process.pid)) {
    refuse(
      "une préversion est déjà en cours (son verrou : <dossier temporaire>/sovermap-preversion/verrou, repris après 2 h)",
    );
  }
  const copie = path.join(ici, `copie-${sha.slice(0, 9)}`);
  // The copy (and the pulled variables in it) and the lock never stay behind: an error, an exit, Ctrl+C.
  // The lock first; each removal on its own, its failure said by its code only (an antivirus can hold a file a moment).
  const effacer = (chemin, options) => {
    try {
      rmSync(chemin, { force: true, maxRetries: 3, ...options });
    } catch (e) {
      console.log(`preversion : nettoyage incomplet (${e?.code ?? "erreur"})`);
    }
  };
  process.on("exit", () => {
    effacer(verrou);
    effacer(copie, { recursive: true });
  });
  process.on("SIGINT", () => process.exit(130));
  const journal = path.join(ici, "journal.log");
  const fichierAdresse = path.join(ici, "adresse.txt");
  rmSync(copie, { recursive: true, force: true });
  mkdirSync(copie, { recursive: true });
  writeFileSync(journal, "");
  rmSync(fichierAdresse, { force: true });
  const archive = spawnSync("git", ["archive", "--format=tar", "-o", `${copie}.tar`, sha]);
  // Relative names, from the temporary folder: GNU tar (Git Bash) reads « C:… » as a remote host.
  const nomCopie = path.basename(copie);
  const deballe =
    archive.status === 0 ? spawnSync("tar", ["-xf", `${nomCopie}.tar`, "-C", nomCopie], { cwd: ici }) : archive;
  rmSync(`${copie}.tar`, { force: true });
  console.log(`copie de ${sha.slice(0, 9)} : code ${deballe.status}`);
  if (deballe.status !== 0) process.exit(1);

  const env = { ...environnementCli(process.env), VERCEL_ORG_ID: projet.orgId, VERCEL_PROJECT_ID: projet.projectId };
  const lancer = (args) => {
    const r = spawnSync(process.execPath, [vc, ...args], { cwd: copie, env, encoding: "utf8", maxBuffer: 1 << 28 });
    writeFileSync(journal, `${r.stdout ?? ""}\n${r.stderr ?? ""}\n`, { flag: "a" });
    return r;
  };

  const tirer = lancer(["pull", "--yes", "--environment=preview", "--token", jeton]);
  console.log(`vercel pull : code ${tirer.status}`);
  if (tirer.status !== 0) process.exit(1);
  // The Preview environment's own door, read as the workflow reads the production's: a closed preview stays closed.
  const variables = path.join(copie, ".vercel", ".env.preview.local");
  if (!existsSync(variables)) refuse("les variables de Preview n'ont pas été tirées (.vercel/.env.preview.local)", 1);
  const porte = porteDesVariables(readFileSync(variables, "utf8"));
  rmSync(path.join(copie, ".vercel"), { recursive: true, force: true });
  console.log(`variables de Preview : porte ${porte.public}, indexation ${porte.indexation}`);
  if (mode === "fermee" && (porte.public !== "fermee" || porte.indexation !== "fermee")) {
    refuse("la Preview ouvre la porte, ou ne la dit pas : préversion fermée impossible", 1);
  }

  // The publication the pages are prepared from, as in production (empty if it cannot be read: the branch then).
  const tete = spawnSync("git", ["ls-remote", "origin", "refs/heads/donnees"], { encoding: "utf8" }).stdout ?? "";
  const revision = tete.split("\t")[0] ?? "";
  console.log(`publication lue : ${/^[0-9a-f]{40}$/.test(revision) ? revision.slice(0, 9) : "inconnue"}`);
  const deployer = lancer(argumentsPreversion(jeton, sha, mode, revision));
  console.log(`porte de cette préversion : ${mode}`);
  console.log(`vercel deploy : code ${deployer.status}`);
  const adresse = adresseDeLaSortie(`${deployer.stdout ?? ""}\n${deployer.stderr ?? ""}`);
  if (deployer.status !== 0 || adresse === null) process.exit(1);
  writeFileSync(fichierAdresse, `${adresse}\n`);
  // The connection opened before the build may have closed while it ran: a read that fails is made once more, on a new one.
  const lireDeploiement = () => api(`/v13/deployments/${encodeURIComponent(new URL(adresse).host)}`);
  const r = await lireDeploiement().catch(lireDeploiement);
  const j = r.status === 200 ? await r.json() : null;
  const preversion = j !== null && j.projectId === projet.projectId && (j.target ?? null) === null;
  console.log(
    `déploiement : HTTP ${r.status} ; ${j?.id ?? "?"} ; cible ${j === null ? "?" : (j.target ?? "preview")} ; état ${j?.readyState ?? "?"} ; projet sovermap : ${j?.projectId === projet.projectId}`,
  );
  console.log(
    "son adresse : dans <dossier temporaire>/sovermap-preversion/adresse.txt (jamais affichée ni copiée : elle nomme l'équipe)",
  );
  process.exit(preversion ? 0 : 1);
}

// An error by its code only: its message or its stack could show a user's folder.
principal().catch((e) => {
  console.log(`preversion : erreur (${e?.code ?? e?.name ?? "inconnue"})`);
  process.exit(1);
});
