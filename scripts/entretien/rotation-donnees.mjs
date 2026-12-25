// Rotation of the « donnees » branch (docs/rotation-donnees.md). The branch holds one commit a day and
// grows by several megabytes a day. Removing files never makes a Git repository lighter: only a rewritten history does.
// This tool archives the whole history of the branch (a Git bundle, kept as an asset of a Release), checks the archive by
// getting it back from where it was kept, and only then replaces the branch by one root commit that keeps the day's tree
// untouched, plus a short ARCHIVE.md that names the archive.
//
// By default a dry run (--essai): it reads, builds the bundle in its working folder, checks it, and says what it would do.
// Writing needs --ecrire AND ROTATION_CONFIRMEE=oui AND a target given by --depot. The public repository of the project is
// refused here whatever its spelling, with one exception: the workflow « Rotation » of that repository, run from « main »
// (scripts/entretien/rotation-ci.mjs, which passes depotReelAutorise; ecritureReelleVoulue reads GitHub's own facts of the
// run). Every git command goes through execFile with an array of arguments, never a shell.
// Secrets: none is read or shown; a credential inside an address is masked in every message.
//
// A run, step by step, each of them safe to redo:
//   (a) the bundle of « donnees », its SHA-256, its manifest, and the root commit the branch will restart from (the root is
//       reproducible: same tree, same message, same date, so a second run makes the very same commit);
//   (b) the bundle and the manifest go to the store (a local folder in the trials; the Release in the real run);
//   (c) they are fetched back and checked: size, SHA-256, `git bundle verify`, then a fetch into an empty repository, whose
//       head, tree and number of commits must be the manifest's;
//   (d) only then, and only if the branch has not moved and no collection runs or starts: ONE atomic push that moves the
//       branch to the root (guarded by a lease on the head that was archived) and the tags that pin the old history;
//   (e) the remote is read back: head, tree identical but for ARCHIVE.md, every checksum of etat.json right (what the site
//       checks when it reads), and, on request, the size once packed.
// Usage (from the repository's root):
//   node scripts/entretien/rotation-donnees.mjs --depot <repository> [--magasin <folder>] [--essai | --ecrire]
//        [--travail <folder>] [--taille-depot-ko <n>] [--seuil-octets <n>] [--forcer] [--mesurer] [--archiver-seulement]
//   ROTATION_CONFIRMEE=oui ROTATION_COLLECTE_EN_COURS=non (both only for --ecrire)
// Exit code: 0 done or nothing to do, 1 refused or failed.
import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { creneauEssaiLibre } from "../../pipeline/creneau.ts";

export const BRANCHE = "donnees";
/** A rotation is due when GitHub's size of the repository reaches this (the daily check reads the same figure). */
export const SEUIL_OCTETS = 400_000_000;
/** Two rotations never come closer than this: GitHub may be slow to give the space back, and the size would still be high. */
export const ECART_MIN_JOURS = 14;
/** The bot of the Actions, as the collection writes its commits (collecte.yml). */
const IDENTITE = { nom: "github-actions[bot]", courriel: "41898282+github-actions[bot]@users.noreply.github.com" };
const REF_RACINE = "refs/rotation/racine";
const MOTIF_SHA = /^[0-9a-f]{40}$/;
const MOTIF_NOM_DE_FICHIER = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** A refusal, said in French and never followed by any change. */
export class RotationRefusee extends Error {
  name = "RotationRefusee";
}
/** Something went wrong that a human must see (a refused push, an archive that does not check): never a quiet « not now ». */
export class RotationEchouee extends Error {
  name = "RotationEchouee";
}
/** The archive does not hold what its manifest says: the branch is never rewritten after this. */
export class ArchiveInvalide extends Error {
  name = "ArchiveInvalide";
}

/** Masks what looks like a credential in an address or a token, in anything that is shown. */
export function masquer(texte) {
  return String(texte)
    .replace(/(\w+:\/\/)[^\s/@]+@/g, "$1***@")
    .replace(/\b(gh[pousr]_|github_pat_)[A-Za-z0-9_]+/g, "$1***");
}

/**
 * Does this address designate the public repository of the project, whatever its spelling (https, ssh, scp-like, with or
 * without « .git » or a final slash, any case)? The last two segments of the path are compared.
 */
export function estDepotDuProjet(depot) {
  let texte = String(depot).trim();
  try {
    texte = decodeURIComponent(texte);
  } catch {
    // Left as it is: a malformed escape is compared as written.
  }
  const segments = texte
    .replace(/\\/g, "/")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "")
    .replace(/\.git$/i, "")
    .replace(/\/+$/, "")
    .split(/[/:]/)
    .filter((s) => s !== "");
  return (
    segments.length >= 2 &&
    segments.at(-1)?.toLowerCase() === "sovermap" &&
    segments.at(-2)?.toLowerCase() === "sovermap"
  );
}

/**
 * Is this run the workflow « Rotation » of the project, started by its schedule or by hand, from « main », on GitHub's own
 * runners? These are facts GitHub sets for the run itself (a step cannot set them for a later one), compared to the
 * exact values; the one case in which the public repository of the project may be written.
 */
export function ecritureReelleVoulue(env) {
  return (
    env["GITHUB_ACTIONS"] === "true" &&
    env["GITHUB_REPOSITORY"] === "sovermap/sovermap" &&
    env["GITHUB_REF"] === "refs/heads/main" &&
    env["GITHUB_WORKFLOW_REF"] === "sovermap/sovermap/.github/workflows/rotation.yml@refs/heads/main" &&
    (env["GITHUB_EVENT_NAME"] === "schedule" || env["GITHUB_EVENT_NAME"] === "workflow_dispatch")
  );
}

/** Is a rotation due? GitHub's size of the repository is in kilobytes. */
export function rotationNecessaire({ tailleDepotKo, seuilOctets = SEUIL_OCTETS }) {
  return typeof tailleDepotKo === "number" && Number.isFinite(tailleDepotKo) && tailleDepotKo * 1024 >= seuilOctets;
}

/** The name of the archive of a day; a second archive of the same day carries the first characters of its head. */
export const nomArchive = (jour, tete) => `donnees-archive-${jour}${tete === undefined ? "" : `-${tete.slice(0, 7)}`}`;

/** What ARCHIVE.md says: short sentences, the facts a reader needs to find and check the archive. */
export function texteArchive(manifeste) {
  return [
    "# Archive de l'historique",
    "",
    `Cette branche repart d'un seul commit, le ${manifeste.jour}.`,
    "",
    `L'historique d'avant (${manifeste.commits} commits) est gardé tel quel dans la Release \`${manifeste.nom}\` du dépôt.`,
    "Elle contient deux fichiers : le paquet Git de l'historique (`.bundle`) et son manifeste (`.json`).",
    "",
    "Pour lire l'ancien historique :",
    "",
    "```",
    `git clone ${manifeste.nom}.bundle historique`,
    "```",
    "",
    `Dernier commit archivé : \`${manifeste.tete}\``,
    "",
    `Empreinte SHA-256 du paquet : \`${manifeste.sha256}\``,
    "",
    "Les fichiers de ce commit sont ceux du dernier jour archivé, sans aucun changement.",
    "",
  ].join("\n");
}

// --- git ---------------------------------------------------------------------------------------------------------

function envGit(extra = {}) {
  return { ...process.env, GIT_TERMINAL_PROMPT: "0", LC_ALL: "C", ...extra };
}

class ErreurGit extends Error {
  name = "ErreurGit";
}

/** Runs git with an array of arguments; the error says the command's name and code, never an address or a token. */
function git(cwd, args, { env = {}, entree } = {}) {
  return new Promise((resolve, reject) => {
    const enfant = execFile(
      "git",
      args,
      { cwd, env: envGit(env), maxBuffer: 1 << 30, encoding: "utf8" },
      (erreur, sortie, erreurs) => {
        if (erreur === null) {
          resolve(sortie);
          return;
        }
        const ligne = masquer(
          String(erreurs)
            .split("\n")
            .find((l) => l.trim() !== "") ?? "",
        ).slice(0, 200);
        reject(
          new ErreurGit(`git ${args[0]} a échoué (code ${erreur.code ?? "?"})${ligne === "" ? "" : ` : ${ligne}`}`),
        );
      },
    );
    if (entree !== undefined) {
      enfant.stdin?.on("error", () => {});
      enfant.stdin?.end(entree);
    }
  });
}

const sha1Sortie = async (cwd, args, options) => (await git(cwd, args, options)).trim();

/** Reads many files of a commit at once (git cat-file --batch): a Map of path to bytes, or null for an absent one. */
function lireBlobs(cwd, ref, chemins) {
  return new Promise((resolve, reject) => {
    const enfant = spawn("git", ["cat-file", "--batch"], { cwd, env: envGit(), stdio: ["pipe", "pipe", "ignore"] });
    const morceaux = [];
    enfant.stdout.on("data", (m) => morceaux.push(m));
    enfant.on("error", () => reject(new ErreurGit("git cat-file n'a pas pu démarrer")));
    enfant.on("close", (code) => {
      if (code !== 0) {
        reject(new ErreurGit(`git cat-file a échoué (code ${code})`));
        return;
      }
      const tampon = Buffer.concat(morceaux);
      const lus = new Map();
      let position = 0;
      for (const chemin of chemins) {
        const fin = tampon.indexOf(0x0a, position);
        if (fin < 0) {
          reject(new ErreurGit("git cat-file : réponse tronquée"));
          return;
        }
        const entete = tampon.toString("utf8", position, fin).split(" ");
        if (entete[1] === "missing") {
          lus.set(chemin, null);
          position = fin + 1;
          continue;
        }
        const taille = Number(entete[2]);
        lus.set(chemin, tampon.subarray(fin + 1, fin + 1 + taille));
        position = fin + 1 + taille + 1;
      }
      resolve(lus);
    });
    enfant.stdin.end(chemins.map((c) => `${ref}:${c}\n`).join(""));
  });
}

const sha256 = (octets) => createHash("sha256").update(octets).digest("hex");

function sha256Fichier(fichier) {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    createReadStream(fichier)
      .on("data", (m) => hash.update(m))
      .on("error", reject)
      .on("end", () => resolve(hash.digest("hex")));
  });
}

// --- the store of Release assets -----------------------------------------------------------------------------------

/**
 * A store of Release assets: `existe(nom)`, `deposer(nom, fichier)` (replaces a file of that name), `recuperer(nom,
 * destination)` (fails if absent). The trials use a folder; the real run uses the Release « donnees-archive-AAAA-MM-JJ » (docs/rotation-donnees.md, § 4).
 */
export function magasinLocal(dossier) {
  const chemin = (nom) => {
    if (!MOTIF_NOM_DE_FICHIER.test(nom)) throw new RotationRefusee("le nom d'un fichier du magasin n'est pas valide");
    return path.join(dossier, nom);
  };
  return {
    async existe(nom) {
      return stat(chemin(nom)).then(
        () => true,
        () => false,
      );
    },
    async deposer(nom, fichier) {
      await mkdir(dossier, { recursive: true });
      await copyFile(fichier, chemin(nom));
    },
    async recuperer(nom, destination) {
      await copyFile(chemin(nom), destination);
    },
  };
}

// --- the checks ----------------------------------------------------------------------------------------------------

/**
 * The archive holds what the manifest says: size and SHA-256 of the file, `git bundle verify`, then a fetch into an empty
 * repository whose head, tree and number of commits are the manifest's. Throws ArchiveInvalide otherwise.
 */
export async function verifierArchive({ copie, fichier, manifeste, travail }) {
  const { size } = await stat(fichier);
  if (size !== manifeste.octets) throw new ArchiveInvalide("la taille du paquet n'est pas celle du manifeste");
  if ((await sha256Fichier(fichier)) !== manifeste.sha256) {
    throw new ArchiveInvalide("l'empreinte du paquet n'est pas celle du manifeste");
  }
  try {
    await git(copie, ["bundle", "verify", fichier]);
  } catch {
    throw new ArchiveInvalide("git ne reconnaît pas le paquet comme valide");
  }
  const vide = path.join(travail, "verification.git");
  await rm(vide, { recursive: true, force: true });
  try {
    await git(travail, ["init", "--bare", "-q", vide]);
    try {
      await git(vide, ["fetch", "-q", "--no-tags", fichier, `refs/heads/${BRANCHE}:refs/heads/${BRANCHE}`]);
    } catch {
      throw new ArchiveInvalide("le paquet ne se lit pas jusqu'au bout");
    }
    const tete = await sha1Sortie(vide, ["rev-parse", `refs/heads/${BRANCHE}`]);
    const arbre = await sha1Sortie(vide, ["rev-parse", `refs/heads/${BRANCHE}^{tree}`]);
    const commits = Number(await sha1Sortie(vide, ["rev-list", "--count", `refs/heads/${BRANCHE}`]));
    if (tete !== manifeste.tete || arbre !== manifeste.arbre || commits !== manifeste.commits) {
      throw new ArchiveInvalide("la tête, l'arbre ou le nombre de commits du paquet ne sont pas ceux du manifeste");
    }
  } finally {
    await rm(vide, { recursive: true, force: true });
  }
}

/** The manifest, checked at the border: only the fields this tool wrote, of the right kind. */
export function lireManifeste(texte) {
  let m;
  try {
    m = JSON.parse(texte);
  } catch {
    throw new ArchiveInvalide("le manifeste ne se lit pas");
  }
  const sha = (v) => typeof v === "string" && MOTIF_SHA.test(v);
  const entier = (v) => Number.isInteger(v) && v >= 0;
  if (
    typeof m !== "object" ||
    m === null ||
    m.version !== 1 ||
    typeof m.nom !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(String(m.jour)) ||
    !sha(m.tete) ||
    !sha(m.arbre) ||
    !sha(m.racine) ||
    !entier(m.commits) ||
    !entier(m.octets) ||
    typeof m.sha256 !== "string" ||
    !/^[0-9a-f]{64}$/.test(m.sha256) ||
    !Array.isArray(m.etiquettes) ||
    !m.etiquettes.every((e) => typeof e === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(e))
  ) {
    throw new ArchiveInvalide("le manifeste n'a pas la forme attendue");
  }
  return m;
}

// --- the root commit -----------------------------------------------------------------------------------------------

/**
 * The commit the branch restarts from, written into the repository without touching any working folder: the head's tree
 * with ARCHIVE.md put (or replaced) at its root. Same inputs, same commit: it carries the head's own date.
 */
async function creerRacine({ copie, tete, manifeste }) {
  const brut = await git(copie, ["ls-tree", "-z", tete]);
  const lignes = brut.split("\0").filter((l) => l !== "" && !l.endsWith("\tARCHIVE.md"));
  const blob = await sha1Sortie(copie, ["hash-object", "-w", "--no-filters", "--stdin"], {
    entree: texteArchive(manifeste),
  });
  lignes.push(`100644 blob ${blob}\tARCHIVE.md`);
  const arbre = await sha1Sortie(copie, ["mktree", "-z"], { entree: `${lignes.join("\0")}\0` });
  const date = await sha1Sortie(copie, ["show", "-s", "--format=%cI", tete]);
  const racine = await sha1Sortie(
    copie,
    ["commit-tree", arbre, "-m", `donnees : rotation, l'historique d'avant est dans la Release ${manifeste.nom}`],
    {
      env: {
        GIT_AUTHOR_NAME: IDENTITE.nom,
        GIT_AUTHOR_EMAIL: IDENTITE.courriel,
        GIT_AUTHOR_DATE: date,
        GIT_COMMITTER_NAME: IDENTITE.nom,
        GIT_COMMITTER_EMAIL: IDENTITE.courriel,
        GIT_COMMITTER_DATE: date,
      },
    },
  );
  await git(copie, ["update-ref", REF_RACINE, racine]);
  return racine;
}

/** The tags that pin the old history: those whose commit is part of the branch. Annotated tags count by their commit. */
async function etiquettesEpinglees(copie, tete) {
  const noms = (await git(copie, ["for-each-ref", "--format=%(refname:strip=2)", "refs/tags"]))
    .split("\n")
    .filter((n) => n !== "");
  const epinglees = [];
  for (const nom of noms) {
    const commit = await sha1Sortie(copie, ["rev-parse", `refs/tags/${nom}^{commit}`]).catch(() => "");
    if (commit === "") continue;
    const dedans = await git(copie, ["merge-base", "--is-ancestor", commit, tete]).then(
      () => true,
      () => false,
    );
    if (dedans) epinglees.push(nom);
  }
  return epinglees.sort();
}

/**
 * What the site reads, checked on a commit: etat.json is valid, and every file it names has the checksum it gives (the
 * site refuses a file that does not match). Returns the number of files checked; throws ArchiveInvalide otherwise.
 */
export async function verifierLectureDuSite(depot, commit) {
  const etat = (await lireBlobs(depot, commit, ["etat.json"])).get("etat.json");
  if (etat === null || etat === undefined) throw new ArchiveInvalide("etat.json manque dans le commit");
  let sommes;
  try {
    sommes = JSON.parse(etat.toString("utf8")).sommes;
  } catch {
    throw new ArchiveInvalide("etat.json ne se lit pas");
  }
  if (typeof sommes !== "object" || sommes === null || Array.isArray(sommes)) {
    throw new ArchiveInvalide("etat.json ne donne aucune somme de contrôle");
  }
  const chemins = Object.keys(sommes);
  const fichiers = await lireBlobs(depot, commit, chemins);
  for (const chemin of chemins) {
    const contenu = fichiers.get(chemin);
    if (contenu === null || contenu === undefined) throw new ArchiveInvalide(`un fichier du jour manque : ${chemin}`);
    if (sha256(contenu) !== sommes[chemin])
      throw new ArchiveInvalide(`la somme d'un fichier du jour est fausse : ${chemin}`);
  }
  return chemins.length;
}

/** Size once packed, in bytes: what a fresh clone would weigh (what GitHub keeps is its own business, see the document). */
async function tailleEmpaquetee(depotVide) {
  await git(depotVide, ["gc", "--prune=now", "--aggressive", "-q"]);
  const lignes = await git(depotVide, ["count-objects", "-v"]);
  const valeur = (cle) => Number(new RegExp(`^${cle}: (\\d+)$`, "m").exec(lignes)?.[1] ?? 0);
  return (valeur("size") + valeur("size-pack")) * 1024;
}

// --- the rotation --------------------------------------------------------------------------------------------------

/**
 * @param {object} options
 *   depot        address or path of the repository to rotate (required, no default)
 *   ecrire       true to write; false (default) is a dry run
 *   magasin      the store of Release assets (required to write)
 *   travail      a working folder (default: a temporary one, removed at the end)
 *   forcer       skip « is a rotation due » and the minimum gap between two rotations
 *   tailleDepotKo, seuilOctets   GitHub's size of the repository (kilobytes) and the trigger
 *   plancherBrancheOctets        what the branch itself must weigh for a rotation to gain anything (half the trigger)
 *   mesurer      measure the size once packed (slow)
 *   archiverSeulement   stop after (c): the archive is made and checked, the branch is not touched (the rewrite comes later,
 *                       in a run that finds the archive in the store and keeps it)
 *   depotReelAutorise   only the workflow « Rotation » passes it; it lifts the refusal of the project's own repository
 *                       when, besides, ecritureReelleVoulue(env) holds
 * @param {object} deps  env, collecteEnCours() (async, true while a collection runs or waits), maintenant(), journal(line)
 */
export async function rotation(options, deps = {}) {
  const {
    depot,
    ecrire = false,
    magasin,
    forcer = false,
    tailleDepotKo,
    seuilOctets = SEUIL_OCTETS,
    plancherBrancheOctets = seuilOctets / 2,
    mesurer = false,
    archiverSeulement = false,
    depotReelAutorise = false,
  } = options;
  const env = deps.env ?? process.env;
  const maintenant = deps.maintenant ?? (() => new Date());
  const rapport = { statut: "essai", lignes: [] };
  const dire = (ligne) => {
    rapport.lignes.push(ligne);
    deps.journal?.(ligne);
  };

  // 1. Refusals, before any command: nothing has been read or written yet.
  if (typeof depot !== "string" || depot.trim() === "") {
    throw new RotationRefusee("--depot est obligatoire : aucun dépôt n'est choisi par défaut");
  }
  // An address that Git could read as an option, or as a remote helper (« ext::… »), is never handed to Git.
  if (/^\s*-/.test(depot) || /^\s*[A-Za-z0-9+.-]+::/.test(depot)) {
    throw new RotationRefusee("l'adresse du dépôt n'a pas la forme d'un dépôt (ni option, ni protocole d'aide)");
  }
  if (ecrire) {
    if (estDepotDuProjet(depot) && !(depotReelAutorise === true && ecritureReelleVoulue(env))) {
      throw new RotationRefusee(
        "le dépôt public du projet est refusé : il ne s'écrit que par le workflow Rotation, depuis main",
      );
    }
    if (env["ROTATION_CONFIRMEE"] !== "oui") {
      throw new RotationRefusee("écrire demande ROTATION_CONFIRMEE=oui dans l'environnement");
    }
    if (magasin === undefined) throw new RotationRefusee("écrire demande un magasin pour l'archive");
    if (typeof deps.collecteEnCours !== "function") {
      throw new RotationRefusee("sans savoir si une collecte tourne, rien n'est écrit");
    }
  }
  const collecte = async () => (typeof deps.collecteEnCours === "function" ? deps.collecteEnCours() : null);
  const refuserSiCollecte = async () => {
    const enCours = await collecte();
    if (enCours === true) throw new RotationRefusee("une collecte tourne ou attend : rien n'est écrit");
    if (!creneauEssaiLibre(maintenant(), 0)) {
      throw new RotationRefusee(
        "on est dans l'heure d'une collecte (00:00, 03:17, 09:47, 15:17 UTC) : rien n'est écrit",
      );
    }
  };
  if (ecrire) await refuserSiCollecte();
  else {
    const enCours = await collecte();
    dire(
      enCours === true || !creneauEssaiLibre(maintenant(), 0)
        ? "à noter : une collecte tourne ou va partir ; l'écriture serait refusée maintenant"
        : "aucune collecte en vue",
    );
  }

  const proprietaire = options.travail === undefined;
  const travail = options.travail ?? (await mkdtemp(path.join(tmpdir(), "rotation-")));
  await mkdir(travail, { recursive: true });
  try {
    // 2. The copy: the whole history of the branch, and the tags that point into it.
    const copie = path.join(travail, "copie.git");
    await rm(copie, { recursive: true, force: true });
    await git(travail, [
      "clone",
      "-q",
      "--bare",
      "--no-local",
      "--single-branch",
      "--branch",
      BRANCHE,
      "--",
      depot,
      copie,
    ]);
    const tete = await sha1Sortie(copie, ["rev-parse", `refs/heads/${BRANCHE}`]);
    const arbre = await sha1Sortie(copie, ["rev-parse", `refs/heads/${BRANCHE}^{tree}`]);
    const commits = Number(await sha1Sortie(copie, ["rev-list", "--count", `refs/heads/${BRANCHE}`]));
    const etat = JSON.parse((await lireBlobs(copie, tete, ["etat.json"])).get("etat.json")?.toString("utf8") ?? "null");
    const jour = typeof etat?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(etat.date) ? etat.date : null;
    if (jour === null) throw new RotationRefusee("etat.json du dernier commit ne donne pas de jour : rien n'est fait");
    const octetsAvant = Number(
      (await git(copie, ["rev-list", "--objects", "--disk-usage", `refs/heads/${BRANCHE}`])).trim(),
    );
    Object.assign(rapport, { jour, tete, commits, octetsAvant });
    dire(`la branche ${BRANCHE} : ${commits} commits, jour ${jour}, ${Math.round(octetsAvant / 1e6)} Mo atteignables`);

    // 3. Is there anything to do, and is it time?
    if (commits <= 1) {
      rapport.statut = "rien";
      dire("rien à archiver : la branche n'a qu'un seul commit");
      return rapport;
    }
    if (!forcer) {
      if (tailleDepotKo === undefined) {
        if (ecrire)
          throw new RotationRefusee(
            "la taille du dépôt n'est pas donnée (--taille-depot-ko) : rien n'est écrit sans elle",
          );
        dire("la taille du dépôt n'est pas donnée : on ne sait pas si une rotation est due");
      } else if (!rotationNecessaire({ tailleDepotKo, seuilOctets })) {
        rapport.statut = "inutile";
        dire(
          `rotation inutile : le dépôt pèse ${Math.round((tailleDepotKo * 1024) / 1e6)} Mo, sous le seuil de ${Math.round(seuilOctets / 1e6)} Mo`,
        );
        return rapport;
      }
      // GitHub may keep the old objects for a while: once the branch itself is small, a rotation would gain nothing.
      if (tailleDepotKo !== undefined && octetsAvant < plancherBrancheOctets) {
        rapport.statut = "inutile";
        dire(
          `rotation inutile : la branche ne pèse que ${Math.round(octetsAvant / 1e6)} Mo ; GitHub n'a pas encore rendu la place des anciens objets`,
        );
        return rapport;
      }
      const racines = (await git(copie, ["rev-list", "--max-parents=0", `refs/heads/${BRANCHE}`]))
        .split("\n")
        .filter(Boolean);
      for (const premiere of racines) {
        const noms = await git(copie, ["ls-tree", "--name-only", premiere]);
        if (!noms.split("\n").includes("ARCHIVE.md")) continue;
        const date = await sha1Sortie(copie, ["show", "-s", "--format=%cI", premiere]);
        const ecart = Math.floor((maintenant().getTime() - Date.parse(date)) / 86_400_000);
        if (ecart < ECART_MIN_JOURS) {
          throw new RotationRefusee(
            `la dernière rotation date de ${ecart} jour(s) : pas avant ${ECART_MIN_JOURS} jours (--forcer pour passer outre)`,
          );
        }
      }
    }

    // 4. (a) The bundle, its manifest and the root commit. The name of an archive is the day of its head; when an archive of
    // that day already exists, the plain name is kept only if it is the archive of this very head (a run that is redone).
    // Anything else, and any error while reading it, takes the name that carries the head as well: an archive that exists
    // for another head may be the only copy of an older history, and is never replaced.
    const nomSimple = nomArchive(jour);
    let nom = nomSimple;
    if (ecrire && (await magasin.existe(`${nomSimple}.json`))) {
      nom = nomArchive(jour, tete);
      try {
        const ancien = path.join(travail, "nom");
        await mkdir(ancien, { recursive: true });
        await magasin.recuperer(`${nomSimple}.json`, path.join(ancien, "existant.json"));
        const deja = lireManifeste(await readFile(path.join(ancien, "existant.json"), "utf8"));
        if (deja.tete === tete && deja.nom === nomSimple) nom = nomSimple;
      } catch {
        // unreadable for any reason: the name that carries the head
      }
    }
    const fichierPaquet = path.join(travail, `${nom}.bundle`);
    const fichierManifeste = path.join(travail, `${nom}.json`);
    await rm(fichierPaquet, { force: true });
    const etiquettes = await etiquettesEpinglees(copie, tete);
    await git(copie, [
      "bundle",
      "create",
      "-q",
      fichierPaquet,
      `refs/heads/${BRANCHE}`,
      ...etiquettes.map((e) => `refs/tags/${e}`),
    ]);
    const octets = (await stat(fichierPaquet)).size;
    const empreinte = await sha256Fichier(fichierPaquet);
    const manifeste = {
      version: 1,
      nom,
      jour,
      tete,
      arbre,
      commits,
      octets,
      sha256: empreinte,
      racine: "",
      etiquettes,
    };
    manifeste.racine = await creerRacine({ copie, tete, manifeste });
    await writeFile(fichierManifeste, `${JSON.stringify(manifeste, null, 2)}\n`, "utf8");
    Object.assign(rapport, { nom, racine: manifeste.racine, etiquettes, octetsPaquet: octets });
    dire(
      `(a) paquet fait : ${nom}.bundle, ${Math.round(octets / 1e6)} Mo, ${commits} commits ; la branche repartira de ${manifeste.racine.slice(0, 10)}`,
    );
    if (etiquettes.length > 0) dire(`    étiquettes à déplacer vers la racine : ${etiquettes.join(", ")}`);

    // A dry run checks the bundle where it is, and stops: nothing is deposited, nothing is pushed.
    if (!ecrire) {
      await verifierArchive({ copie, fichier: fichierPaquet, manifeste, travail });
      dire("    le paquet est vérifié (taille, empreinte, git bundle verify, relecture complète)");
      if (mesurer) {
        const mesure = path.join(travail, "mesure.git");
        await rm(mesure, { recursive: true, force: true });
        await git(travail, ["init", "--bare", "-q", mesure]);
        await git(mesure, ["fetch", "-q", "--no-tags", copie, `${REF_RACINE}:refs/heads/${BRANCHE}`]);
        rapport.octetsApres = await tailleEmpaquetee(mesure);
        dire(`    taille attendue après, une fois empaquetée : ${Math.round(rapport.octetsApres / 1e6)} Mo`);
      }
      dire("essai à blanc : (b) il déposerait le paquet et son manifeste, (c) les reprendrait et les vérifierait,");
      dire(
        "    (d) il pousserait une seule fois la branche et les étiquettes vers la racine, (e) relirait le dépôt. Rien n'a été écrit.",
      );
      return rapport;
    }

    // 5. (b) To the store. An archive of this name that is already there is the archive of this very head (the name was chosen
    // so): it is kept when it is the same one and checks out, and replaced by this one when it is not (the same history, a
    // run that was cut). One that is for another head, or that cannot be read, is never replaced: the run stops.
    let reutilise = false;
    if ((await magasin.existe(`${nom}.json`)) && (await magasin.existe(`${nom}.bundle`))) {
      const ancien = path.join(travail, "ancien");
      await mkdir(ancien, { recursive: true });
      let deja;
      try {
        await magasin.recuperer(`${nom}.json`, path.join(ancien, `${nom}.json`));
        await magasin.recuperer(`${nom}.bundle`, path.join(ancien, `${nom}.bundle`));
        deja = lireManifeste(await readFile(path.join(ancien, `${nom}.json`), "utf8"));
      } catch {
        throw new RotationEchouee(
          "une archive de ce nom est au magasin mais ne se relit pas : elle n'est pas remplacée",
        );
      }
      if (deja.tete !== tete) {
        throw new RotationEchouee(
          "une archive de ce nom est au magasin pour une autre tête : elle n'est pas remplacée",
        );
      }
      if (deja.racine === manifeste.racine) {
        try {
          await verifierArchive({ copie, fichier: path.join(ancien, `${nom}.bundle`), manifeste: deja, travail });
          Object.assign(manifeste, { octets: deja.octets, sha256: deja.sha256 });
          reutilise = true;
        } catch {
          reutilise = false;
        }
      }
    }
    if (reutilise) {
      dire("(b) l'archive de ce jour est déjà au magasin, entière : elle est gardée");
    } else {
      await magasin.deposer(`${nom}.bundle`, fichierPaquet);
      await magasin.deposer(`${nom}.json`, fichierManifeste);
      dire("(b) paquet et manifeste déposés au magasin");
    }

    // 6. (c) Back from the store, and checked: from here on only what came back counts.
    const retour = path.join(travail, "retour");
    await rm(retour, { recursive: true, force: true });
    await mkdir(retour, { recursive: true });
    await magasin.recuperer(`${nom}.json`, path.join(retour, `${nom}.json`));
    await magasin.recuperer(`${nom}.bundle`, path.join(retour, `${nom}.bundle`));
    const repris = lireManifeste(await readFile(path.join(retour, `${nom}.json`), "utf8"));
    if (repris.tete !== tete || repris.racine !== manifeste.racine || repris.nom !== nom) {
      throw new ArchiveInvalide("le manifeste repris n'est pas celui de cette rotation");
    }
    await verifierArchive({ copie, fichier: path.join(retour, `${nom}.bundle`), manifeste: repris, travail });
    dire(
      "(c) l'archive reprise du magasin est vérifiée : empreinte, taille, git bundle verify, tête, arbre et commits identiques",
    );

    if (archiverSeulement) {
      rapport.statut = "archivee";
      dire("l'archive est prête et vérifiée ; la branche n'a pas été touchée");
      return rapport;
    }

    // 7. (d) The one write. The branch must be where we archived it, and no collection may run or start.
    await refuserSiCollecte();
    const distante = (await git(copie, ["ls-remote", "--", depot, `refs/heads/${BRANCHE}`])).split("\t")[0]?.trim();
    if (distante !== tete) {
      throw new RotationRefusee(
        "la branche a bougé depuis l'archive (une publication est arrivée) : rien n'est écrit, il faut recommencer",
      );
    }
    const poussee = [
      "push",
      "-q",
      "--atomic",
      `--force-with-lease=refs/heads/${BRANCHE}:${tete}`,
      "--",
      depot,
      `${REF_RACINE}:refs/heads/${BRANCHE}`,
      ...etiquettes.map((e) => `+${REF_RACINE}:refs/tags/${e}`),
    ];
    try {
      await git(copie, poussee);
    } catch (erreur) {
      // A push cut after the server applied it is not a refusal: the branch is read before saying that nothing changed.
      const apresErreur = await git(copie, ["ls-remote", "--", depot, `refs/heads/${BRANCHE}`]).then(
        (s) => s.split("\t")[0]?.trim(),
        () => undefined,
      );
      if (apresErreur !== manifeste.racine) {
        throw new RotationEchouee(`le dépôt a refusé la poussée, rien n'a changé : ${masquer(erreur.message)}`);
      }
    }
    dire(
      `(d) la branche ${BRANCHE} repart de ${manifeste.racine.slice(0, 10)} (un seul commit)${etiquettes.length > 0 ? `, ${etiquettes.length} étiquette(s) déplacée(s)` : ""}`,
    );
    rapport.statut = "faite";

    // 8. (e) The remote, read back.
    const apres = path.join(travail, "apres.git");
    await rm(apres, { recursive: true, force: true });
    await git(travail, ["init", "--bare", "-q", apres]);
    await git(apres, ["fetch", "-q", "--no-tags", "--", depot, `refs/heads/${BRANCHE}:refs/heads/${BRANCHE}`]);
    const teteApres = await sha1Sortie(apres, ["rev-parse", `refs/heads/${BRANCHE}`]);
    const commitsApres = Number(await sha1Sortie(apres, ["rev-list", "--count", `refs/heads/${BRANCHE}`]));
    if (teteApres !== manifeste.racine || commitsApres !== 1) {
      throw new ArchiveInvalide("après la poussée, la branche n'est pas la racine attendue : à regarder tout de suite");
    }
    const differences = (await git(copie, ["diff-tree", "-r", "--name-status", tete, manifeste.racine]))
      .split("\n")
      .filter(Boolean);
    if (differences.length !== 1 || !/^[AM]\tARCHIVE\.md$/.test(differences[0] ?? "")) {
      throw new ArchiveInvalide(
        "l'arbre après la rotation diffère de celui du dernier jour, hors ARCHIVE.md : à regarder tout de suite",
      );
    }
    const verifies = await verifierLectureDuSite(apres, teteApres);
    dire(
      `(e) le dépôt relu : un commit, arbre du jour inchangé hors ARCHIVE.md, ${verifies} sommes de etat.json justes`,
    );
    for (const e of etiquettes) {
      const sortie = (await git(copie, ["ls-remote", "--", depot, `refs/tags/${e}`])).split("\t")[0]?.trim();
      if (sortie !== manifeste.racine)
        throw new ArchiveInvalide(`l'étiquette ${e} n'est pas sur la racine : à regarder tout de suite`);
    }
    if (mesurer) {
      rapport.octetsApres = await tailleEmpaquetee(apres);
      dire(
        `    taille de la branche une fois empaquetée : ${Math.round(rapport.octetsApres / 1e6)} Mo (avant : ${Math.round(octetsAvant / 1e6)} Mo)`,
      );
    }
    dire("la suite est hors de ce script : un déploiement du site, puis probe:prod, puis une ligne au journal");
    return rapport;
  } finally {
    if (proprietaire) await rm(travail, { recursive: true, force: true });
  }
}

// --- the command line ----------------------------------------------------------------------------------------------

async function principal() {
  const { values: o } = parseArgs({
    options: {
      depot: { type: "string" },
      magasin: { type: "string" },
      travail: { type: "string" },
      essai: { type: "boolean", default: false },
      ecrire: { type: "boolean", default: false },
      forcer: { type: "boolean", default: false },
      mesurer: { type: "boolean", default: false },
      "archiver-seulement": { type: "boolean", default: false },
      "taille-depot-ko": { type: "string" },
      "seuil-octets": { type: "string" },
    },
    strict: true,
    allowPositionals: false,
  });
  if (o.essai && o.ecrire) throw new RotationRefusee("--essai et --ecrire ensemble n'ont pas de sens");
  const nombre = (texte, nomOption) => {
    if (texte === undefined) return undefined;
    const n = Number(texte);
    if (!Number.isFinite(n) || n < 0) throw new RotationRefusee(`${nomOption} doit être un nombre`);
    return n;
  };
  const rapport = await rotation(
    {
      depot: o.depot,
      ecrire: o.ecrire,
      ...(o.magasin === undefined ? {} : { magasin: magasinLocal(path.resolve(o.magasin)) }),
      ...(o.travail === undefined ? {} : { travail: path.resolve(o.travail) }),
      forcer: o.forcer,
      mesurer: o.mesurer,
      archiverSeulement: o["archiver-seulement"],
      ...(o["taille-depot-ko"] === undefined
        ? {}
        : { tailleDepotKo: nombre(o["taille-depot-ko"], "--taille-depot-ko") }),
      ...(o["seuil-octets"] === undefined ? {} : { seuilOctets: nombre(o["seuil-octets"], "--seuil-octets") }),
    },
    {
      env: process.env,
      // Fail closed: only an explicit « non » says that no collection runs.
      collecteEnCours: async () => process.env["ROTATION_COLLECTE_EN_COURS"] !== "non",
      journal: (ligne) => console.log(ligne),
    },
  );
  return rapport.statut;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  principal().then(
    () => {
      process.exitCode = 0;
    },
    (erreur) => {
      console.error(`rotation : ${masquer(erreur instanceof Error ? erreur.message : "erreur")}`);
      process.exitCode = 1;
    },
  );
}
