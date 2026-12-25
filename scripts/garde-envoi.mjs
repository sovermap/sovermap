// The local guard of every push, called by the Git hook « pre-push » with its arguments (the remote's name
// and address) and its standard input (one line per reference: local ref, local sha, remote ref, remote sha). It refuses:
//   - a branch proto/*, sent or aimed at;
//   - an address that carries a credential; any address of the organization that is not exactly
//     « https://github.com/sovermap/… » (another case, a port or SSH would push under a person's account);
//   - a push to the organization unless the robot's credential helper is set exactly (an empty helper first, so that the
//     personal account's credential manager never answers, then the robot's script);
//   - in the WHOLE history that the pushed commit reaches, whatever the remote-tracking references say: a forbidden
//     commit (its hash in the list), an author or committer who is neither the robot nor one of GitHub's
//     robots, and, toward the organization, more than one root;
//   - in the commits the target remote does not have: a forbidden word or a forbidden hash in a message; in the lines they add
//     (except on « donnees », whose contents are proven when the history is rebuilt and checked by the collection), a
//     forbidden word, a forbidden hash, a personal path or an e-mail address that is not allowed; and, toward the
//     organization, a file or a folder that the root of the repository does not expect, whatever branch is checked out.
// It reads the local list of forbidden words (`.prive/`, at the root of the main working tree), and prints numbers only.
// No dependency.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  adressesNonPermises,
  argsFichiersPoses,
  argsPatch,
  CHEMIN_PERSONNEL,
  chercher,
  compiler,
  estCommitAncien,
  estDonneePublique,
  horsDeLaRacine,
  identitePermise,
  lignesAjouteesParFichier,
  lireListe,
  listeLisible,
  sansSignatureDependabot,
} from "./lib/mots-interdits.mjs";

const [, , nomDistant = "", adresse = ""] = process.argv;
const AIDE_ROBOT = '!bash "$USERPROFILE/.config/sovermap-app/git-credential-sovermap.sh"';
const ORGANISATION = "https://github.com/sovermap/";
const ZERO = /^0+$/;
// Git's object replacements would show this guard a history that the push does not send.
process.env["GIT_NO_REPLACE_OBJECTS"] = "1";

/** @param {string[]} args */
const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 1024 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
/** @param {string[]} args */
const essai = (...args) => {
  try {
    return git(...args);
  } catch {
    return null;
  }
};
/** @param {string} raison */
const refuse = (raison) => {
  console.error(`garde-envoi : refusé, ${raison}.`);
  process.exit(1);
};

// Configuration given on Git's command line (-c, --config-env) reaches the hook through these variables: it could put
// back the personal account's credential manager after the robot's helper.
if (process.env["GIT_CONFIG_PARAMETERS"] || process.env["GIT_CONFIG_COUNT"]) {
  refuse("une configuration de git passée en ligne de commande (-c, --config-env)");
}
// A whitelist of addresses: the organization, exactly, or a local path (a test). Anything else (another host, another
// case, a port, a percent-encoding, SSH or one of its aliases) is refused: it could be answered by a person's account.
const locale =
  /^file:\/\//i.test(adresse) ||
  (!/^[a-z][a-z0-9+.-]*:\/\//i.test(adresse) &&
    !/^[^\s/\\]+@[^\s:]+:/.test(adresse) &&
    !/^[A-Za-z0-9._-]{2,}:/.test(adresse));
const versOrganisation = adresse.startsWith(ORGANISATION);
if (!locale && !versOrganisation)
  refuse("seules l'adresse « https://github.com/sovermap/… », exactement, et un chemin local sont permis");
if (versOrganisation && /%|\/\.\.?\/|@/.test(adresse.slice(ORGANISATION.length)))
  refuse("une adresse de l'organisation déguisée");
const commun = essai("rev-parse", "--path-format=absolute", "--git-common-dir")?.trim() ?? "";
if (
  (essai("for-each-ref", "refs/replace/") ?? "").trim() !== "" ||
  (commun !== "" && existsSync(path.join(commun, "info", "grafts")))
) {
  refuse("des remplacements d'objets de git (refs/replace, info/grafts) tromperaient ce contrôle");
}
if (versOrganisation) {
  const aides = (essai("config", "--get-all", "credential.https://github.com/sovermap.helper") ?? "").split(/\r?\n/);
  if (aides[0] !== "" || aides[1] !== AIDE_ROBOT || aides.filter((a) => a !== "").length !== 1) {
    refuse("l'aide aux identifiants du robot n'est pas posée exactement ; rien ne part vers l'organisation");
  }
}

const dossier = path.join(commun === "" ? process.cwd() : path.dirname(commun), ".prive");
const [fichierMots = "", fichierEmpreintes = ""] = ["mots-interdits.txt", "empreintes-ancien-depot.txt"].map((nom) =>
  path.join(dossier, nom),
);
if (!existsSync(fichierMots) || !existsSync(fichierEmpreintes)) refuse("la liste locale (.prive/) manque");
const texteListe = `${readFileSync(fichierMots, "utf8")}\n${readFileSync(fichierEmpreintes, "utf8")}`;
if (!listeLisible(texteListe)) refuse("la liste locale est mal encodée (UTF-8 attendu)");
const liste = lireListe(texteListe);
if (liste.mots.length === 0) refuse("la liste locale des mots interdits est vide");
if (liste.empreintes.length === 0) refuse("la liste locale n'a aucune empreinte interdite");
const compilee = compiler(liste);
/** @param {{ mots: number[], empreintes: number }} r */
const touche = (r) => r.mots.length > 0 || r.empreintes > 0;

// The remote's own references, when the push names a configured remote; a push to a bare address knows none.
const distantConnu = nomDistant !== "" && essai("remote", "get-url", nomDistant) !== null;

const lignes = readFileSync(0, "utf8")
  .split(/\r?\n/)
  .filter((l) => l.trim() !== "");
let atteints = 0;
let nouveaux = 0;
let anciens = 0;
let identites = 0;
let messages = 0;
let ajouts = 0;
let inattendus = 0;
for (const ligne of lignes) {
  const [refLocale = "", shaLocal = "", refDistante = "", shaDistant = ""] = ligne.trim().split(/\s+/);
  if (/^refs\/heads\/proto\//.test(refLocale) || /^refs\/heads\/proto\//.test(refDistante)) {
    refuse("une branche proto/* reste sur ce PC");
  }
  if (ZERO.test(shaLocal)) continue; // a deletion: nothing is sent
  // What is sent: a commit, or an annotated tag (its tagger and its message are read too); nothing else.
  const sorte = essai("cat-file", "-t", shaLocal)?.trim() ?? "";
  if (sorte === "tag") {
    const etiquette = git("cat-file", "tag", shaLocal);
    const signataire = /^tagger (.*) <([^>]*)>/m.exec(etiquette);
    if (signataire === null || !identitePermise(signataire[1] ?? "", signataire[2] ?? "")) identites += 1;
    const texte = etiquette.slice(etiquette.indexOf("\n\n") + 2);
    if (touche(chercher(texte, compilee)) || CHEMIN_PERSONNEL.test(texte) || adressesNonPermises(texte).length > 0)
      messages += 1;
  } else if (sorte !== "commit") {
    refuse("un envoi qui ne vise ni un commit ni une étiquette annotée");
  }
  // The whole history the pushed commit reaches: its hashes and identities are cheap to read, and never skipped because
  // a remote-tracking reference (of a renamed remote, or another one) already knows them.
  const historique = (essai("log", "--format=%H%x00%P%x00%an%x00%ae%x00%cn%x00%ce", shaLocal) ?? "")
    .split("\n")
    .filter((l) => l !== "");
  let racines = 0;
  for (const entree of historique) {
    const [sha = "", parents = "", an = "", ae = "", cn = "", ce = ""] = entree.split("\0");
    atteints += 1;
    if (parents.trim() === "") racines += 1;
    if (estCommitAncien(sha, compilee)) anciens += 1;
    if (!identitePermise(an, ae) || !identitePermise(cn, ce)) identites += 1;
  }
  if (versOrganisation && racines > 1) refuse("un historique à plus d'une racine part vers l'organisation");
  // The commits the target remote does not have: their messages and the lines they add.
  const plage =
    !ZERO.test(shaDistant) && essai("cat-file", "-e", `${shaDistant}^{commit}`) !== null
      ? [shaLocal, `^${shaDistant}`]
      : distantConnu
        ? [shaLocal, "--not", `--remotes=${nomDistant}`]
        : [shaLocal];
  const shas = (essai("rev-list", ...plage) ?? "").split("\n").filter((s) => s !== "");
  const donnees = refDistante === "refs/heads/donnees" || refLocale === "refs/heads/donnees";
  for (const sha of shas) {
    nouveaux += 1;
    const message = sansSignatureDependabot(git("show", "-s", "--format=%B", sha));
    if (
      touche(chercher(message, compilee)) ||
      CHEMIN_PERSONNEL.test(message) ||
      adressesNonPermises(message).length > 0
    ) {
      messages += 1;
    }
    if (donnees) continue;
    if (
      versOrganisation &&
      git(...argsFichiersPoses(sha))
        .split("\0")
        .some((f) => f !== "" && horsDeLaRacine(f))
    )
      inattendus += 1;
    const fichiers = lignesAjouteesParFichier(git(...argsPatch(sha)));
    const sale = fichiers.some(
      ([f, ajoutees]) =>
        touche(chercher(ajoutees, compilee, { donnees: estDonneePublique(f) })) ||
        CHEMIN_PERSONNEL.test(ajoutees) ||
        adressesNonPermises(ajoutees).length > 0,
    );
    if (sale) ajouts += 1;
  }
}
const trouves = anciens + identites + messages + ajouts + inattendus;
if (trouves > 0) {
  refuse(
    `${atteints} commit(s) atteints, dont ${nouveaux} nouveau(x) : ${anciens} commit(s) interdit(s), ` +
      `${identites} identité(s) non permise(s), ${messages} message(s) et ${ajouts} commit(s) avec un mot interdit, ` +
      "une ancienne empreinte, un chemin personnel ou une adresse non permise, " +
      `${inattendus} commit(s) avec un fichier que la racine du dépôt n'attend pas`,
  );
}
console.log(
  `garde-envoi : ${atteints} commit(s) atteints, dont ${nouveaux} nouveau(x) ; commits interdits, identités, mots interdits : 0.`,
);
