// The CI's job « mots-interdits » (MEGA C3, B.1 point 3): the forbidden words and the old repository's hashes, read
// from the secret PRIVE_MOTS, are searched in the tree, in the new commits (their hash, author, committer, message) and
// in the pull request's title, text and branch. No dependency, no token: it prints numbers only, never a value nor a
// place (the log of a public repository is public). Without the secret (a pull request of a fork), it
// says so and passes. Run from the root of a working tree: node mots-interdits-ci.mjs
// Environment: PRIVE_MOTS, EVENEMENT (« pull_request » or « push »), BASE (the base commit of a pull request, or the
// previous head of a push; empty or zeros for a new branch, whose whole history is then read), TETE (the head), TITRE,
// TEXTE, BRANCHE.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import {
  chercher,
  compiler,
  estCommitAncien,
  estDonneePublique,
  identitePermise,
  lireListe,
  listeLisible,
  texteDe,
} from "./lib/mots-interdits.mjs";

const secret = process.env.PRIVE_MOTS ?? "";
if (secret.trim() === "") {
  // Skipping is only for a pull request (a fork's gets no secret; Dependabot's gets its own copy of it); a push to
  // « main » without the secret has checked nothing, and says so in red.
  if ((process.env.EVENEMENT ?? "") === "pull_request") {
    console.log("mots-interdits : sauté, sans secret (une PR d'une copie du dépôt) ; rien n'est vérifié ici.");
    process.exit(0);
  }
  console.log("mots-interdits : ÉCHEC, le secret PRIVE_MOTS manque : rien n'a été vérifié.");
  process.exit(1);
}
if (!listeLisible(secret)) {
  console.log("mots-interdits : ÉCHEC, la liste du secret est mal encodée (UTF-8 attendu).");
  process.exit(1);
}
const liste = lireListe(secret);
if (liste.mots.length === 0 || liste.empreintes.length === 0) {
  console.log("mots-interdits : ÉCHEC, la liste du secret n'a aucun mot ou aucune empreinte de l'ancien dépôt.");
  process.exit(1);
}
const compilee = compiler(liste);

// A pull request of Dependabot carries third parties' words (the release notes of the packages it updates, in its text and in
// its commit's message): compared with the list, where the verdict is public, they would let a maintainer learn which of
// his guesses is a word of the list. Its free texts (title, text, branch, commit messages) are not read; its files, its
// identities and its commit hashes are (the fresh security review of the PR 50); a commit of another author laid on its
// branch has its message read. Residual, said in SECURITY.md: the lock file's own words are third parties' too.
const deDependabot =
  (process.env.EVENEMENT ?? "") === "pull_request" && (process.env.AUTEUR ?? "") === "dependabot[bot]";

/** @param {string[]} args */
const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 1024 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
/** @param {{ mots: number[], empreintes: number }} r */
const touche = (r) => r.mots.length > 0 || r.empreintes > 0;

// The tree: every tracked text file (UTF-16 read too); the copies of public referentials are data (B.1, point 2).
const fichiers = git("ls-files", "-z")
  .split("\0")
  .filter((f) => f !== "");
let fichiersTouches = 0;
for (const fichier of fichiers) {
  let texte;
  try {
    texte = texteDe(readFileSync(fichier));
  } catch {
    continue;
  }
  if (texte === null) continue;
  if (touche(chercher(texte, compilee, { donnees: estDonneePublique(fichier) }))) fichiersTouches += 1;
}

// The new commits: those of the pull request or of the push; a new branch's whole history (never its head alone).
const tete = process.env.TETE ?? "HEAD";
const base = process.env.BASE ?? "";
const plage = /^[0-9a-f]{40}$/i.test(base) && !/^0+$/.test(base) ? [`${base}..${tete}`] : [tete];
const commits = git("rev-list", ...plage)
  .split("\n")
  .filter((s) => s !== "");
let commitsTouches = 0;
let identites = 0;
let anciens = 0;
for (const sha of commits) {
  if (estCommitAncien(sha, compilee)) anciens += 1;
  const [an = "", ae = "", cn = "", ce = "", ...message] = git(
    "show",
    "-s",
    "--format=%an%x00%ae%x00%cn%x00%ce%x00%B",
    sha,
  ).split("\0");
  if (!identitePermise(an, ae) || !identitePermise(cn, ce)) identites += 1;
  if (!(deDependabot && an === "dependabot[bot]") && touche(chercher(message.join("\n"), compilee))) commitsTouches += 1;
}

// The pull request's title, text and branch.
let textes = 0;
for (const nom of ["TITRE", "TEXTE", "BRANCHE"]) {
  if (!deDependabot && touche(chercher(process.env[nom] ?? "", compilee))) textes += 1;
}

const trouves = fichiersTouches + commitsTouches + identites + anciens + textes;
console.log(
  `mots-interdits : ${trouves === 0 ? "OK" : "ÉCHEC"} ; liste : ${liste.mots.length} mots, ${liste.empreintes.length} empreintes ; ` +
    `relus : ${fichiers.length} fichiers, ${commits.length} commit(s), ${deDependabot ? "ni le titre, ni le texte, ni la branche, ni les messages (PR de Dependabot : textes de tiers)" : "le titre, le texte et la branche"} ; ` +
    `trouvés : ${fichiersTouches} fichier(s), ${deDependabot ? "messages non relus" : `${commitsTouches} message(s) de commit`}, ${identites} identité(s) non permise(s), ` +
    `${anciens} commit(s) de l'ancien dépôt, ${deDependabot ? "textes non relus" : `${textes} texte(s) de la PR`}.`,
);
process.exit(trouves === 0 ? 0 : 1);
