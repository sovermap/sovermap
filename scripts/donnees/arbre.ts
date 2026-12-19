// The published tree of the branch « donnees », read once for a whole build instead of file by file. The build gets it in ONE
// request (the branch's archive, at the commit the build was started for), writes the data files into a folder, and
// checks each of them against the checksums the day's state publishes (etat.json: the folders' sommes.json and the
// top-level files; each folder's sommes.json: its fragments). The site's reader then reads that folder while the pages
// are prepared (lib/donnees/lecture.ts); at runtime it reads GitHub as before.
// What the checks are worth: the integrity of the data rests on TLS and on the pinned commit of a public repository. The
// checksums only catch a corrupted or truncated archive: etat.json and the checksums it lists come from the same
// archive, so they prove nothing against someone who could change the archive itself. When the download or a check
// fails, the build reads each file by its address, which is a heavy build (about 6,000 reads of GitHub), not the build
// the site had before its pages were prepared.
// No dependency: Node runs this file as it is (scripts/donnees/telecharger.ts), and the tests import it. Pure, but for
// the files it writes.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

/**
 * What the reader accepts as a data path (lib/donnees/lecture.ts, MOTIF_CHEMIN): lower case, folders, « .json ». No
 * folder is « . » or « .. »: a path never climbs out of its folder, whatever the platform makes of it.
 */
export const MOTIF_CHEMIN_DONNEES = /^[a-z0-9_-]+(?:\/(?!\.\.?(?:\/|$))[a-z0-9_.-]+)*\.json$/;
const MOTIF_SOMME = /^[0-9a-f]{64}$/;
const MOTIF_FRAGMENT = /^((?:noms|domaines)\/[0-9a-f]{2})\/sommes\.json$/;

/** The reader refuses a file past this size (lib/donnees/lecture.ts, TAILLE_MAX): none is written past it. */
export const TAILLE_MAX_FICHIER = 2 * 1024 * 1024;
/** What the archive may weigh once unpacked: the published tree is 150 MB today; past 1 GiB something is wrong. */
export const TAILLE_MAX_ARBRE = 1024 * 1024 * 1024;

/** The name of the marker the folder carries once it is complete and checked: the reader uses no folder without it. */
export const MARQUE = "pret.json";

export type Marque = {
  version: 1;
  /** What was asked: the commit of the build (40 hexadecimal digits), or « donnees » (the branch). */
  ref: string;
  /** The commit the archive says it holds, when it says so. */
  commit: string | null;
  /** The day of the state (etat.json). */
  date: string;
  fichiers: number;
};

type Entree = { chemin: string; contenu: Buffer };

/** The text of a field of a tar header, up to its first NUL. */
function champ(entete: Buffer, debut: number, fin: number): string {
  const brut = entete.subarray(debut, fin);
  const nul = brut.indexOf(0);
  return brut.subarray(0, nul < 0 ? brut.length : nul).toString("utf8");
}

/** A number written in octal in a tar header (or, for a very large size, in base 256). */
function octal(entete: Buffer, debut: number, fin: number): number {
  const premier = entete[debut] ?? 0;
  if ((premier & 0x80) !== 0) {
    let n = 0;
    for (let i = debut + 1; i < fin; i += 1) n = n * 256 + (entete[i] ?? 0);
    return n;
  }
  const texte = champ(entete, debut, fin).trim();
  return texte === "" ? 0 : Number.parseInt(texte, 8);
}

/** The `key=value` records of a pax header (« <length> <key>=<value>\n »). */
function recordsPax(contenu: Buffer): Map<string, string> {
  const records = new Map<string, string>();
  let i = 0;
  while (i < contenu.length) {
    const espace = contenu.indexOf(0x20, i);
    if (espace < 0) break;
    const longueur = Number.parseInt(contenu.subarray(i, espace).toString("ascii"), 10);
    if (!Number.isSafeInteger(longueur) || longueur <= espace - i + 1 || i + longueur > contenu.length) break;
    const ligne = contenu.subarray(espace + 1, i + longueur - 1).toString("utf8");
    const egal = ligne.indexOf("=");
    if (egal > 0) records.set(ligne.slice(0, egal), ligne.slice(egal + 1));
    i += longueur;
  }
  return records;
}

/**
 * The regular files of a tar archive (already unzipped), with the commit its global header names. Directories, links,
 * devices and every other kind are skipped: an archive only brings files here.
 */
export function lireTar(tar: Buffer): { entrees: Entree[]; commit: string | null } {
  const entrees: Entree[] = [];
  let commit: string | null = null;
  let cheminPax: string | null = null;
  let i = 0;
  while (i + 512 <= tar.length) {
    const entete = tar.subarray(i, i + 512);
    if (entete.every((o) => o === 0)) break;
    const taille = octal(entete, 124, 136);
    const genre = String.fromCharCode(entete[156] ?? 0x30);
    if (!Number.isSafeInteger(taille) || taille < 0) throw new Error("archive illisible : taille d'une entrée");
    const debut = i + 512;
    const fin = debut + taille;
    if (fin > tar.length) throw new Error("archive tronquée");
    const contenu = tar.subarray(debut, fin);
    i = debut + Math.ceil(taille / 512) * 512;
    if (genre === "g") {
      const sha = recordsPax(contenu).get("comment");
      if (sha !== undefined && /^[0-9a-f]{40}$/.test(sha)) commit = sha;
      continue;
    }
    if (genre === "L") {
      // A long name of the GNU kind: the next entry's name is this entry's content.
      cheminPax = champ(contenu, 0, contenu.length);
      continue;
    }
    if (genre === "x") {
      cheminPax = recordsPax(contenu).get("path") ?? null;
      continue;
    }
    const prefixe = champ(entete, 345, 500);
    const nom = cheminPax ?? `${prefixe === "" ? "" : `${prefixe}/`}${champ(entete, 0, 100)}`;
    cheminPax = null;
    if (genre === "0" || genre === "\0") entrees.push({ chemin: nom, contenu });
  }
  return { entrees, commit };
}

/** The data path of an archive entry (its first folder is the archive's own name), or null for what is not a data file. */
export function cheminDeDonnees(nom: string): string | null {
  const segments = nom.split("/");
  segments.shift();
  const chemin = segments.join("/");
  if (!MOTIF_CHEMIN_DONNEES.test(chemin) || segments.some((s) => s === "." || s === ".." || s === "")) return null;
  return chemin;
}

const sha256 = (contenu: Buffer | string) => createHash("sha256").update(contenu).digest("hex");

/**
 * Writes the data files of a gzipped tar archive into `dossier` (emptied first), the marker last: a folder without it
 * is never read. Throws when the archive is not one, is too large, or holds no state.
 */
export function extraireArchive(archive: Buffer, dossier: string, ref: string): Marque {
  let tar: Buffer;
  try {
    tar = gunzipSync(archive, { maxOutputLength: TAILLE_MAX_ARBRE });
  } catch (erreur) {
    throw new Error(`archive illisible : ${erreur instanceof Error ? erreur.message : "erreur"}`, { cause: erreur });
  }
  const { entrees, commit } = lireTar(tar);
  rmSync(dossier, { recursive: true, force: true });
  mkdirSync(dossier, { recursive: true });
  const racine = path.resolve(dossier);
  const dossiersFaits = new Set<string>();
  let fichiers = 0;
  for (const { chemin: nom, contenu } of entrees) {
    const chemin = cheminDeDonnees(nom);
    if (chemin === null || contenu.length > TAILLE_MAX_FICHIER) continue;
    const cible = path.resolve(racine, chemin);
    if (!cible.startsWith(`${racine}${path.sep}`)) throw new Error("archive refusée : un chemin sort du dossier");
    const parent = path.dirname(cible);
    if (!dossiersFaits.has(parent)) {
      mkdirSync(parent, { recursive: true });
      dossiersFaits.add(parent);
    }
    writeFileSync(cible, contenu);
    fichiers += 1;
  }
  const date = dateDeEtat(dossier);
  const marque: Marque = { version: 1, ref, commit, date, fichiers };
  verifierArbre(dossier);
  writeFileSync(path.join(dossier, MARQUE), `${JSON.stringify(marque)}\n`);
  return marque;
}

/** The day of etat.json, or an error when the folder holds no state. */
function dateDeEtat(dossier: string): string {
  let etat: unknown;
  try {
    etat = JSON.parse(readFileSync(path.join(dossier, "etat.json"), "utf8"));
  } catch {
    throw new Error("archive sans état publié (etat.json)");
  }
  const date = typeof etat === "object" && etat !== null ? (etat as Record<string, unknown>)["date"] : undefined;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("etat.json sans date");
  return date;
}

/**
 * Checks the folder against the published checksums: every file etat.json lists (the folders' sommes.json, the
 * aggregates, the indexes, the journal) and every fragment each sommes.json lists, by its SHA-256. Throws at the first
 * file that is missing or different: the folder is then never used.
 */
export function verifierArbre(dossier: string): number {
  const lire = (chemin: string) => readFileSync(path.join(dossier, chemin));
  const etat = JSON.parse(lire("etat.json").toString("utf8")) as { sommes?: unknown };
  const sommes = etat.sommes;
  if (typeof sommes !== "object" || sommes === null || Array.isArray(sommes)) throw new Error("etat.json sans sommes");
  let verifies = 0;
  for (const [chemin, somme] of Object.entries(sommes as Record<string, unknown>)) {
    if (!MOTIF_CHEMIN_DONNEES.test(chemin) || typeof somme !== "string" || !MOTIF_SOMME.test(somme)) {
      throw new Error("etat.json : une somme n'est pas valide");
    }
    let contenu: Buffer;
    try {
      contenu = lire(chemin);
    } catch {
      throw new Error(`fichier absent de l'archive : ${chemin}`);
    }
    if (sha256(contenu) !== somme) throw new Error(`somme différente : ${chemin}`);
    verifies += 1;
    const dossierDeFragments = MOTIF_FRAGMENT.exec(chemin)?.[1];
    if (dossierDeFragments === undefined) continue;
    const liste = JSON.parse(contenu.toString("utf8")) as Record<string, unknown>;
    for (const [nom, sommeFragment] of Object.entries(liste)) {
      const fragment = `${dossierDeFragments}/${nom}`;
      if (
        !MOTIF_CHEMIN_DONNEES.test(fragment) ||
        typeof sommeFragment !== "string" ||
        !MOTIF_SOMME.test(sommeFragment)
      ) {
        throw new Error(`${chemin} : une somme n'est pas valide`);
      }
      let texte: Buffer;
      try {
        texte = lire(fragment);
      } catch {
        throw new Error(`fichier absent de l'archive : ${fragment}`);
      }
      if (sha256(texte) !== sommeFragment) throw new Error(`somme différente : ${fragment}`);
      verifies += 1;
    }
  }
  return verifies;
}

/** The number of files of a folder, for the log (not the marker). */
export function compterFichiers(dossier: string): number {
  return readdirSync(dossier, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;
}
