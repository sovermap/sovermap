// Writes the secret PRIVE_MOTS of Dependabot (authorization 23, 03/12/2026) from the local list of forbidden words, by a
// pipe: the list is never printed, never put in an argument, never written elsewhere; this tool says « écrit » or the
// failure's code, and the number of lines it sent, never a word. Run by hand from the repository's root, in the main
// working tree (where the folder `.prive/` lives, ignored by Git):
//   node scripts/entretien/secret-dependabot.mjs
// A run started by Dependabot gets Dependabot's secrets only: with this one, the job « mots-interdits » reads its list on
// a pull request of Dependabot too, instead of passing without reading (.github/workflows/mots-interdits.yml). It goes
// through the robot's tool (« ghs », the application sovermap, whose right « Dependabot secrets » the owner gave).
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { listeLisible, lireListe } from "../lib/mots-interdits.mjs";

const DEPOT = "sovermap/sovermap";
const git = spawnSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" });
const commun = git.status === 0 ? git.stdout.trim() : "";
const dossier = path.join(commun === "" ? process.cwd() : path.dirname(commun), ".prive");
// The same two files, joined the same way, as « scan:prive » reads (scripts/scan-prive.ts).
const fichiers = ["mots-interdits.txt", "empreintes-ancien-depot.txt"].map((nom) => path.join(dossier, nom));
if (!existsSync(fichiers[0] ?? "")) {
  console.error("secret-dependabot : ÉCHEC, la liste locale est absente : rien n'est envoyé.");
  process.exit(1);
}
const texte = fichiers.map((f) => (existsSync(f) ? readFileSync(f, "utf8") : "")).join("\n");
if (!listeLisible(texte)) {
  console.error("secret-dependabot : ÉCHEC, la liste locale est mal encodée (UTF-8 attendu) : rien n'est envoyé.");
  process.exit(1);
}
const liste = lireListe(texte);
if (liste.mots.length === 0 || liste.empreintes.length === 0) {
  console.error("secret-dependabot : ÉCHEC, la liste locale n'a aucun mot ou aucune empreinte : rien n'est envoyé.");
  process.exit(1);
}

const ghs = path.join(homedir(), ".config", "sovermap-app", "ghs.sh");
const envoi = spawnSync("bash", [ghs, "secret", "set", "PRIVE_MOTS", "--app", "dependabot", "-R", DEPOT], {
  input: texte,
  encoding: "utf8",
});
// Nothing of the tool's output is printed: it could echo what it was given; the code is enough (or the reason the tool
// itself could not start: a missing bash or helper).
if (envoi.error !== undefined) {
  console.error(
    `secret-dependabot : ÉCHEC, l'outil n'a pas pu partir (${String(/** @type {{ code?: string }} */ (envoi.error).code ?? "erreur")}).`,
  );
  process.exit(1);
}
if (envoi.status !== 0) {
  console.error(
    `secret-dependabot : ÉCHEC, l'envoi a rendu le code ${String(envoi.status)} (rien de la sortie n'est montré).`,
  );
  process.exit(1);
}
console.log(
  `secret-dependabot : écrit (${String(liste.mots.length)} mots, ${String(liste.empreintes.length)} empreintes).`,
);
