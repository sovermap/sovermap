// npm run scan:prive : refuses anything personal in what goes to GitHub.
// Fails when a tracked file, or a commit absent from origin/main (the lines it adds, its message, its author and
// committer) holds a personal path, the Windows user name, an e-mail address that is not allowed, a forbidden word or a
// forbidden hash, or is signed by anyone but the robot or one of GitHub's robots. The list lives in the
// folder `.prive/` at the root of the main working tree (ignored by Git, shared by the worktrees); in the CI, the job
// « mots-interdits » reads it from its secret. Runs in `npm run check`, in the CI and in the local pre-push hook. It
// never prints a private value.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  argsPatch,
  compiler,
  estCommitAncien,
  estDonneePublique,
  lignesAjouteesParFichier,
  lireListe,
  listeLisible,
  texteDe,
} from "./lib/mots-interdits.mjs";
import {
  type Finding,
  type ScanContext,
  argsFichiersPoses,
  etatListe,
  horsDeLaRacine,
  scanCommitMessage,
  scanIdentity,
  scanRenvoisInternes,
  scanText,
} from "./lib/private-scan";

const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 512 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });

function tryGit(...args: string[]): string | null {
  try {
    return git(...args);
  } catch {
    return null;
  }
}

// The list is read from the main working tree, whose `.git` is the common directory of every worktree.
const commun = tryGit("rev-parse", "--path-format=absolute", "--git-common-dir")?.trim();
const dossier = path.join(commun === undefined || commun === "" ? process.cwd() : path.dirname(commun), ".prive");
const fichiersListe = ["mots-interdits.txt", "empreintes-ancien-depot.txt"].map((nom) => path.join(dossier, nom));
const texteListe = existsSync(fichiersListe[0] ?? "")
  ? fichiersListe.map((f) => (existsSync(f) ? readFileSync(f, "utf8") : "")).join("\n")
  : null;
if (texteListe !== null && !listeLisible(texteListe)) {
  console.error(
    "scan:prive : ÉCHEC, la liste locale des mots interdits est mal encodée (UTF-8 attendu) : contrôle fermé.",
  );
  process.exit(1);
}
const listeLue = texteListe === null ? null : lireListe(texteListe);

function context(): ScanContext {
  return {
    windowsUser: process.platform === "win32" ? os.userInfo().username : null,
    liste: listeLue === null ? null : compiler(listeLue),
  };
}

function scanTrackedFiles(ctx: ScanContext): Finding[] {
  const files = git("ls-files", "-z")
    .split("\0")
    .filter((file) => file !== "");
  const findings: Finding[] = [];
  for (const file of files) {
    if (horsDeLaRacine(file)) findings.push({ where: file, kind: "fichier que la racine du dépôt n'attend pas" });
    if (!existsSync(file)) continue;
    // UTF-16 (Windows PowerShell 5.1) is read too; a binary file is not.
    const texte = texteDe(readFileSync(file));
    if (texte === null) continue;
    findings.push(...scanText(texte, file, ctx, { donnees: estDonneePublique(file) }));
    findings.push(...scanRenvoisInternes(texte, file));
  }
  return findings;
}

/** No forbidden commit in HEAD's history, whatever origin/main says. */
function scanOldHistory(ctx: ScanContext): Finding[] {
  if (ctx.liste === null) return [];
  const liste = ctx.liste;
  const anciens = (tryGit("rev-list", "HEAD") ?? "")
    .split("\n")
    .filter((sha) => sha !== "" && estCommitAncien(sha, liste)).length;
  return anciens === 0 ? [] : [{ where: "HEAD", kind: `${anciens} commit(s) interdit(s) dans l'historique` }];
}

function scanUnpublishedCommits(ctx: ScanContext): { findings: Finding[]; count: number } {
  const base = tryGit("rev-parse", "--verify", "--quiet", "origin/main") === null ? [] : ["^origin/main"];
  const shas = (tryGit("rev-list", "HEAD", ...base) ?? "").split("\n").filter((sha) => sha !== "");
  const findings: Finding[] = [];
  for (const sha of shas) {
    const short = sha.slice(0, 7);
    const [authorName = "", authorEmail = "", committerName = "", committerEmail = "", ...message] = git(
      "show",
      "-s",
      "--format=%an%x00%ae%x00%cn%x00%ce%x00%B",
      sha,
    ).split("\0");
    findings.push(...scanIdentity({ authorName, authorEmail, committerName, committerEmail }, `commit ${short}`));
    findings.push(...scanCommitMessage(message.join("\0"), `commit ${short} (message)`, ctx));
    for (const fichier of git(...argsFichiersPoses(sha))
      .split("\0")
      .filter(horsDeLaRacine))
      if (fichier !== "")
        findings.push({ where: `commit ${short} (${fichier})`, kind: "fichier que la racine du dépôt n'attend pas" });
    for (const [fichier, ajoutees] of lignesAjouteesParFichier(git(...argsPatch(sha)))) {
      findings.push(
        ...scanText(ajoutees, `commit ${short} (${fichier}, lignes ajoutées)`, ctx, {
          donnees: estDonneePublique(fichier),
        }),
      );
    }
  }
  return { findings, count: shas.length };
}

const ctx = context();
const etat = etatListe(
  listeLue === null ? null : { mots: listeLue.mots.length, empreintes: listeLue.empreintes.length },
  process.env["GITHUB_ACTIONS"] === "true",
);
if (!etat.ok) {
  console.error(`scan:prive : ÉCHEC, ${etat.texte} ; rien ne part tant qu'elle manque.`);
  process.exit(1);
}
const fileFindings = scanTrackedFiles(ctx);
const commits = scanUnpublishedCommits(ctx);
const findings = [...scanOldHistory(ctx), ...fileFindings, ...commits.findings];

const checks = [
  "chemins personnels",
  ctx.windowsUser === null ? "nom d'utilisateur Windows : sauté (hors Windows)" : "nom d'utilisateur Windows",
  etat.texte,
  "adresses e-mail",
  "clés privées et jetons",
  "renvois aux consignes internes",
  "identité des commits (le robot ou un robot de GitHub)",
];

if (findings.length > 0) {
  for (const finding of findings) console.error(`scan:prive : ${finding.where} : ${finding.kind}`);
  console.error(`\nscan:prive : ÉCHEC, ${findings.length} élément(s) à retirer avant tout envoi.`);
  process.exit(1);
}
console.log(`scan:prive : OK (${commits.count} commit(s) non publié(s) relu(s) ; contrôles : ${checks.join(", ")}).`);
