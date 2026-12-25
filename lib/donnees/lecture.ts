// The site reads Sovermap's data: by the server only, from the published branch
// « donnees » on raw.githubusercontent.com, never from the browser. Two caches, and both keep only what was read well:
// - Next's data cache (`unstable_cache`: on Vercel, shared by the functions and kept across deployments): etat.json is
//   read from GitHub at most every five minutes, every other file once per checksum, and the state of each day is kept under
//   its date; when a read fails, the last state read well keeps being served (Next keeps a stale entry when its
//   revalidation fails);
// - a copy in the function's memory in front of it, so that a page does not read the shared cache for etat.json and the
//   folders' checksums at every request (the free plan's quotas, plan § 11).
// Every file is checked against its checksum (etat.json gives those of the folders' sommes.json and of the top-level
// files, a folder's sommes.json those of its fragments): a file that does not match is never kept. A file of the day
// that cannot be read gives way to its version of the day before, from the caches only, with that day; a file the day's
// state no longer publishes is never served from the day before (the guarantee holds per file, not per name: when the
// day's state cannot be read down to the file, the day before is served as it was, with its date). Every failed read (a
// 429, a 5xx, a network error, a file that does not match) is
// written to the server's logs; after it, GitHub is left alone for a minute (all of it after a 429, a 5xx or a network
// error; that file only otherwise). Behind the closed production door, nothing is read at all (lib/porte.ts).
// While the pages are prepared, the build reads the published tree it downloaded once (scripts/donnees/telecharger.ts),
// each file checked against its checksum all the same; when that download did not succeed, GitHub, file by file.
import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { unstable_cache } from "next/cache";
import paquet from "@/package.json";
import { jsonStable } from "@/pipeline/publication";
import { agentUtilisateur } from "@/pipeline/sources";
import { ORGANISATION } from "@/lib/donnees/ouvertes";
import { enConstruction, sitePublic } from "@/lib/site";

type Env = Readonly<Record<string, string | undefined>>;

/** What a page gets: the data and the day of the collection it comes from (the Quality page says it), or nothing. */
export type Lecture<T> =
  | { statut: "ok"; donnees: T; date: string }
  | { statut: "porte fermée" }
  /** Not published in the day's state (a page answers « not found »). */
  | { statut: "absent" }
  /** Published, but nothing could be read (a page is never cached with it). */
  | { statut: "indisponible" };

/** etat.json, checked at the border: its day, its status, and the checksums of the files it publishes. */
export type EtatPublie = {
  date: string;
  statut: string;
  /** Days published in a row, this one included (1 after a gap): from 2, the day before is the previous published. */
  jours: number;
  /** Path of a published file (a folder's sommes.json, an aggregate, an index, the journal) → its SHA-256. */
  sommes: Readonly<Record<string, string>>;
  /** The whole file, for the pages that show more of it (the Quality page). */
  brut: Record<string, unknown>;
};

/**
 * Next's data cache, or a stand-in in the tests: keeps what `f` returns, never what it throws, under `cle` and the
 * arguments; after `revalidate` seconds, the entry is served once more while it is read again, and kept if that fails.
 */
export type Memoriser = <A extends string[], T>(
  f: (...args: A) => Promise<T>,
  cle: string[],
  options: { revalidate: number | false },
) => (...args: A) => Promise<T>;

export type Dependances = {
  fetch: typeof fetch;
  /** Milliseconds since 1970. */
  maintenant: () => number;
  env: Env;
  /** The server's logs. */
  journal: (ligne: string) => void;
  memoriser: Memoriser;
  /** Files kept in memory at most (the least recently used one leaves first). */
  fichiersEnMemoire?: number;
  /** The commit of « donnees » the build read, part of the shared cache key of what is read again after a while. */
  revision?: string;
  /**
   * While the pages are prepared: data that cannot be read stops the build, so that the pages of the day before stay
   * (a page that says the data cannot be read is never frozen).
   */
  exiger?: boolean;
};

/**
 * etat.json is read from GitHub at most every five minutes (a new day must reach the pages soon: lib/cache.ts;
 * raw.githubusercontent.com keeps a file five minutes itself). A deployment built from one commit of « donnees » reads that commit, which never
 * changes: its copy is never read again (estFigee), or each page made at a visit would be made anew every five minutes.
 */
export const DUREE_ETAT_S = 300;
/** After a failed read, GitHub is left alone for a minute; so is the shared cache, when its etat.json is old. */
export const ATTENTE_MS = 60_000;
export const FICHIERS_EN_MEMOIRE = 2000;
const DELAI_LECTURE_MS = 8000;
// A passing fault of the path to GitHub lasts seconds, sometimes a minute: five tries, 2, 4, 6 and 8 seconds apart.
const ESSAIS_DE_CONSTRUCTION = 5;
const ATTENTE_DE_CONSTRUCTION_MS = 2000;
const TAILLE_MAX = 2 * 1024 * 1024;
/** The files published apart from the day's state (they carry their own checksum), and how long a copy is kept: six hours. */
const FICHIERS_A_PART: ReadonlySet<string> = new Set(["rejeu/historique-rejoue.json"]);
const DUREE_FICHIER_A_PART_S = 6 * 3600;
const ANCIENS_EN_MEMOIRE = 3;

const MOTIF_COMPTE = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
const MOTIF_CHEMIN = /^[a-z0-9_-]+(?:\/[a-z0-9_.-]+)*\.json$/;
const MOTIF_SOMME = /^[0-9a-f]{64}$/;
const MOTIF_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MOTIF_FRAGMENT = /^((?:noms|domaines)\/[0-9a-f]{2})\/([0-9a-f]{2}(?:\.\d+)?\.json)$/;

/**
 * The account that publishes the data: the project's organization, unless the configuration names another
 * one (SOVERMAP_GITHUB_OWNER: the tests' made-up account, never a person's).
 */
export function compteDonnees(env: Env): string {
  const configure = env["SOVERMAP_GITHUB_OWNER"]?.trim() ?? "";
  return configure === "" ? ORGANISATION : configure;
}

/** Is the revision a whole commit? What is read at it never changes. */
const estFigee = (revision: string) => /^[0-9a-f]{40}$/.test(revision);

/** The address of a published file, or null when the account (configuration) or the path is not as expected. */
export function adresseDonnees(chemin: string, env: Env, revision = ""): string | null {
  const compte = compteDonnees(env);
  if (!MOTIF_COMPTE.test(compte) || !MOTIF_CHEMIN.test(chemin) || chemin.includes("..")) return null;
  // The very commit of the publication a deployment was built from (lib/site.ts), in the prepared pages and in those
  // rendered on demand alike: it never changes, so a copy of GitHub is never half old and half new right after a
  // publication, and every page of a deployment shows the same day. Without it, the branch.
  const ref = estFigee(revision) ? revision : "donnees";
  return `https://raw.githubusercontent.com/${compte}/sovermap/${ref}/${chemin}`;
}

const sha256 = (texte: string) => createHash("sha256").update(texte, "utf8").digest("hex");
const propre = (table: unknown, cle: string): unknown =>
  typeof table === "object" && table !== null && Object.hasOwn(table, cle)
    ? (table as Record<string, unknown>)[cle]
    : undefined;
/** The calendar day before a date (YYYY-MM-DD, UTC). */
const veilleDe = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** etat.json checked field by field; a checksum that is not one, or a path that is not a data path, is left out. */
export function lireEtatPublie(valeur: unknown): EtatPublie | null {
  if (typeof valeur !== "object" || valeur === null || Array.isArray(valeur)) return null;
  const brut = valeur as Record<string, unknown>;
  const date = propre(brut, "date");
  const statut = propre(brut, "statut");
  const sommes = propre(brut, "sommes");
  const jours = propre(brut, "jours");
  if (typeof date !== "string" || !MOTIF_DATE.test(date) || typeof statut !== "string") return null;
  // A real day: « 2026-02-30 » would be read as the 2nd of March.
  const jour = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(jour) || new Date(jour).toISOString().slice(0, 10) !== date) return null;
  if (typeof sommes !== "object" || sommes === null || Array.isArray(sommes)) return null;
  const propres: Record<string, string> = Object.create(null) as Record<string, string>;
  for (const [chemin, somme] of Object.entries(sommes)) {
    if (MOTIF_CHEMIN.test(chemin) && typeof somme === "string" && MOTIF_SOMME.test(somme)) propres[chemin] = somme;
  }
  return {
    date,
    statut,
    jours: typeof jours === "number" && Number.isInteger(jours) && jours >= 1 ? jours : 1,
    sommes: propres,
    brut,
  };
}

/** etat.json as read from GitHub, and when (the age of a shared copy decides whether it is read again). */
type EtatLu = { brut: unknown; luA: number };
/** A version of a file: read, absent from that state (never served from another day), or unreadable. */
type Version = { valeur: unknown; date: string } | "absent" | "illisible";

export class LecteurDonnees {
  #etat: { etat: EtatPublie; luA: number } | null = null;
  /** The states of the days before, kept in memory when the day changes (the latest few). */
  readonly #anciens = new Map<string, EtatPublie>();
  /** Days the shared cache did not have, and until when they are not asked again. */
  readonly #veillesAbsentes = new Map<string, number>();
  #essaiSuivant = 0;
  #etatEnCours: Promise<void> | null = null;
  /** No read from GitHub before this time (after a 429, a 5xx, a network error, a missing configuration). */
  #pause = 0;
  readonly #pausesChemin = new Map<string, number>();
  /** Files read well, by path and checksum (the least recently used one leaves first). */
  readonly #fichiers = new Map<string, unknown>();
  readonly #fichiersEnCours = new Map<string, Promise<unknown>>();
  readonly #deps: Dependances;
  readonly #etatPartage: () => Promise<EtatLu>;
  readonly #etatDuJourPartage: (date: string) => Promise<unknown>;
  readonly #fichierPartage: (chemin: string, somme: string) => Promise<unknown>;
  readonly #fichierAPartPartage: (chemin: string) => Promise<unknown>;

  /** How long a copy of etat.json is fresh (ms): for ever at a commit. */
  readonly #dureeEtatMs: number;

  constructor(deps: Dependances) {
    this.#deps = deps;
    const figee = estFigee(deps.revision ?? "");
    this.#dureeEtatMs = figee ? Number.POSITIVE_INFINITY : DUREE_ETAT_S * 1000;
    // The keys name the account by a fingerprint (what is read depends on it; Next may print a key in the logs) and a
    // version, changed when what is kept changes: an entry kept by an older deployment is never misread.
    const compte = sha256(compteDonnees(deps.env)).slice(0, 16);
    // What is read again after a while carries the build's revision in its key too: a new build never starts from the
    // copy that the build before kept.
    const construite = deps.revision ?? "";
    this.#etatPartage = deps.memoriser(() => this.#lireEtat(), ["sovermap-donnees", "etat", "3", construite, compte], {
      revalidate: figee ? false : DUREE_ETAT_S,
    });
    this.#etatDuJourPartage = deps.memoriser(
      (date: string) => this.#etatEnMemoire(date),
      ["sovermap-donnees", "etat-du-jour", "3", compte],
      { revalidate: false },
    );
    this.#fichierPartage = deps.memoriser(
      (chemin: string, somme: string) => this.#lireFichier(chemin, somme),
      ["sovermap-donnees", "fichier", "3", compte],
      { revalidate: false },
    );
    this.#fichierAPartPartage = deps.memoriser(
      (chemin: string) => this.#lireFichierAPart(chemin),
      ["sovermap-donnees", "a-part", "1", construite, compte],
      {
        revalidate: figee ? false : DUREE_FICHIER_A_PART_S,
      },
    );
  }

  /** A failed read, written to the server's logs (a path and a code: nothing personal). */
  #echec(chemin: string, raison: string): Error {
    this.#deps.journal(`donnees : lecture en échec (${chemin} : ${raison})`);
    return new Error(`lecture en échec : ${chemin}`, { cause: raison });
  }

  /** Nothing could be read: a page says it; while the pages are prepared, the build stops. */
  #indisponible(quoi: string): { statut: "indisponible" } {
    if (this.#deps.exiger === true) throw new Error(`données indisponibles à la construction : ${quoi}`);
    return { statut: "indisponible" };
  }

  /** A pause on this path only: the file was there but wrong (unreadable, another checksum, missing). */
  #pauserChemin(chemin: string, maintenant: number) {
    if (this.#pausesChemin.size >= 1000) {
      for (const [cle, fin] of this.#pausesChemin) if (fin <= maintenant) this.#pausesChemin.delete(cle);
    }
    this.#pausesChemin.set(chemin, maintenant + ATTENTE_MS);
  }

  /** While the pages are prepared, a read that fails is tried four times more: a passing fault would stop the whole build. */
  async #lire(chemin: string): Promise<string> {
    if (this.#deps.exiger !== true) return this.#lireUneFois(chemin);
    for (let essai = 1; ; essai++) {
      try {
        return await this.#lireUneFois(chemin);
      } catch (erreur) {
        // Never past a rate limit: a 429 stops the build at once.
        if (essai === ESSAIS_DE_CONSTRUCTION || (erreur instanceof Error && erreur.cause === "HTTP 429")) throw erreur;
        await new Promise((fini) => setTimeout(fini, essai * ATTENTE_DE_CONSTRUCTION_MS));
        this.#pause = 0;
        this.#pausesChemin.delete(chemin);
      }
    }
  }

  async #lireUneFois(chemin: string): Promise<string> {
    const maintenant = this.#deps.maintenant();
    // Within a pause, nothing is asked (the failure that started it was logged).
    if (maintenant < this.#pause || maintenant < (this.#pausesChemin.get(chemin) ?? 0)) {
      throw new Error(`en pause : ${chemin}`);
    }
    const adresse = adresseDonnees(chemin, this.#deps.env, this.#deps.revision);
    if (adresse === null) {
      this.#pause = maintenant + ATTENTE_MS;
      throw this.#echec(chemin, "configuration");
    }
    let raison: string;
    try {
      const reponse = await this.#deps.fetch(adresse, {
        redirect: "error",
        // The site reads its data only behind an open door (lib/porte.ts): its agent names the method page, which then
        // answers (pipeline/sources.ts; the workflows' own downloads follow the variable PORTE instead).
        headers: {
          "User-Agent": agentUtilisateur(paquet.version, { PORTE: "ouverte" }),
          // While the pages are prepared, Next keeps each answer of a fetch on disk, and the next build of the platform
          // would find it: a key of its own keeps every read of a build a new one.
          ...(this.#deps.exiger === true ? { "X-Sovermap-Lecture": randomUUID() } : {}),
        },
        signal: AbortSignal.timeout(DELAI_LECTURE_MS),
      });
      if (reponse.ok) {
        const texte = await reponse.text();
        if (texte.length <= TAILLE_MAX) return texte;
        this.#pauserChemin(chemin, maintenant);
        throw this.#echec(chemin, "fichier trop grand");
      }
      raison = `HTTP ${reponse.status}`;
      if (reponse.status === 429 || reponse.status >= 500) this.#pause = maintenant + ATTENTE_MS;
      else this.#pauserChemin(chemin, maintenant);
    } catch (erreur) {
      if (erreur instanceof Error && erreur.message.startsWith("lecture en échec")) throw erreur;
      raison = erreur instanceof Error ? erreur.name : "erreur";
      this.#pause = maintenant + ATTENTE_MS;
    }
    throw this.#echec(chemin, raison);
  }

  async #lireEtat(): Promise<EtatLu> {
    const texte = await this.#lire("etat.json");
    let brut: unknown = null;
    try {
      brut = JSON.parse(texte);
    } catch {
      brut = null;
    }
    if (lireEtatPublie(brut) === null) {
      this.#pauserChemin("etat.json", this.#deps.maintenant());
      throw this.#echec("etat.json", "fichier illisible");
    }
    return { brut, luA: this.#deps.maintenant() };
  }

  /**
   * The state of a day, for the shared cache: given only by a function that serves that very day, from its memory
   * (never read again from GitHub); for any other day, nothing (the shared cache has it, or nobody does).
   */
  async #etatEnMemoire(date: string): Promise<unknown> {
    const memoire = this.#etat;
    if (memoire === null || memoire.etat.date !== date) throw new Error(`pas en cache : ${date}`);
    return memoire.etat.brut;
  }

  /** Is this version of a file part of the state this function serves? Only those are read from GitHub. */
  #duJour(chemin: string, somme: string): boolean {
    const etat = this.#etat?.etat;
    if (etat === undefined) return false;
    if (propre(etat.sommes, chemin) === somme) return true;
    const fragment = MOTIF_FRAGMENT.exec(chemin);
    if (fragment === null) return false;
    const [, dossier = "", nom = ""] = fragment;
    const sommeDossier = propre(etat.sommes, `${dossier}/sommes.json`);
    if (typeof sommeDossier !== "string") return false;
    return propre(this.#fichiers.get(`${dossier}/sommes.json\n${sommeDossier}`), nom) === somme;
  }

  /**
   * A file published apart from the day's state, read again every few hours: it is not in the state's checksums (another
   * workflow writes it, after the collection), so it carries its own: `somme`, the SHA-256 of the rest of the file, written
   * in canonical form (jsonStable). A file whose sum is not right is never served.
   */
  async #lireFichierAPart(chemin: string): Promise<unknown> {
    const texte = await this.#lire(chemin);
    let valeur: unknown;
    try {
      valeur = JSON.parse(texte);
    } catch {
      this.#pauserChemin(chemin, this.#deps.maintenant());
      throw this.#echec(chemin, "fichier illisible");
    }
    const { somme, ...reste } =
      typeof valeur === "object" && valeur !== null && !Array.isArray(valeur)
        ? (valeur as Record<string, unknown>)
        : { somme: null };
    if (typeof somme !== "string" || !MOTIF_SOMME.test(somme) || sha256(jsonStable(reste)) !== somme) {
      this.#pauserChemin(chemin, this.#deps.maintenant());
      throw this.#echec(chemin, "somme différente");
    }
    return reste;
  }

  async #lireFichier(chemin: string, somme: string): Promise<unknown> {
    // A version of another day is in the shared cache, or nowhere: GitHub only has today's.
    if (!this.#duJour(chemin, somme)) throw new Error(`pas en cache : ${chemin}`);
    let texte = await this.#lire(chemin);
    // While the pages are prepared, a file that does not match is read twice more before the build stops: one copy in
    // transit did not match once (14/12/2026), and the next read did.
    for (let essai = 0; this.#deps.exiger === true && essai < 2 && sha256(texte) !== somme; essai++) {
      texte = await this.#lire(chemin);
    }
    const maintenant = this.#deps.maintenant();
    if (sha256(texte) !== somme) {
      this.#pauserChemin(chemin, maintenant);
      throw this.#echec(chemin, "somme différente");
    }
    try {
      return JSON.parse(texte) as unknown;
    } catch {
      this.#pauserChemin(chemin, maintenant);
      throw this.#echec(chemin, "fichier illisible");
    }
  }

  /** Takes a state from the shared cache; never goes back to an older day (a stale copy of raw.githubusercontent.com). */
  #retenir(lu: EtatLu): boolean {
    const etat = lireEtatPublie(lu.brut);
    if (etat === null || typeof lu.luA !== "number") return false;
    const memoire = this.#etat;
    if (memoire !== null && etat.date < memoire.etat.date) {
      this.#etat = { ...memoire, luA: Math.max(memoire.luA, lu.luA) };
      return false;
    }
    if (memoire !== null && etat.date === memoire.etat.date && lu.luA < memoire.luA) return false;
    if (memoire !== null && memoire.etat.date < etat.date) this.#garderAncien(memoire.etat);
    this.#etat = { etat, luA: lu.luA };
    return memoire === null || memoire.etat.date !== etat.date;
  }

  /** Keeps the state of a day before in memory (the latest few), so that it is not asked again. */
  #garderAncien(etat: EtatPublie) {
    this.#anciens.set(etat.date, etat);
    for (const date of [...this.#anciens.keys()].sort().slice(0, -ANCIENS_EN_MEMOIRE)) this.#anciens.delete(date);
  }

  async #rafraichir(maintenant: number): Promise<void> {
    try {
      let lu = await this.#etatPartage();
      // A shared copy past its lifetime is served once more while Next reads it again: a page rendered now would carry
      // the day before's collection, and the CDN would keep it. So GitHub is read for this very request (a failure, logged
      // by the read, or a read in pause, which logged its own failure, leaves the stale copy, asked again a minute later).
      if (maintenant - lu.luA >= this.#dureeEtatMs) lu = await this.#lireEtat().catch(() => lu);
      // A new day for this function: its state is kept in the shared cache under its date, for the days after.
      if (this.#retenir(lu) && this.#etat !== null)
        await this.#etatDuJourPartage(this.#etat.etat.date).catch(() => null);
      // A copy still older than its lifetime: GitHub is failing; the shared cache is asked a minute later.
      if (maintenant - lu.luA >= this.#dureeEtatMs) this.#essaiSuivant = maintenant + ATTENTE_MS;
    } catch {
      // No shared copy, and GitHub failed (logged by the read): the copy in memory, if any.
      this.#essaiSuivant = maintenant + ATTENTE_MS;
    }
  }

  /** The published state, or the last one read well; read from GitHub at most every five minutes. */
  async etat(): Promise<Lecture<EtatPublie>> {
    if (!sitePublic(this.#deps.env)) return { statut: "porte fermée" };
    const maintenant = this.#deps.maintenant();
    const memoire = this.#etat;
    const frais = memoire !== null && maintenant - memoire.luA < this.#dureeEtatMs;
    if (!frais && maintenant >= this.#essaiSuivant) {
      // One read at a time: the requests that come meanwhile wait for it.
      this.#etatEnCours ??= this.#rafraichir(maintenant).finally(() => {
        this.#etatEnCours = null;
      });
      await this.#etatEnCours;
    }
    const copie = this.#etat;
    return copie === null
      ? this.#indisponible("etat.json")
      : { statut: "ok", donnees: copie.etat, date: copie.etat.date };
  }

  /** The state of the day before the one served: from memory, else from the shared cache; null if unknown. */
  async #veille(etat: EtatPublie): Promise<EtatPublie | null> {
    const anterieurs = [...this.#anciens.keys()].filter((date) => date < etat.date).sort();
    const date = etat.jours >= 2 ? veilleDe(etat.date) : anterieurs.at(-1);
    if (date === undefined) return null;
    const enMemoire = this.#anciens.get(date);
    if (enMemoire !== undefined) return enMemoire;
    // A day the shared cache did not have is not asked again for a minute.
    const maintenant = this.#deps.maintenant();
    if (maintenant < (this.#veillesAbsentes.get(date) ?? 0)) return null;
    try {
      const veille = lireEtatPublie(await this.#etatDuJourPartage(date));
      if (veille !== null && veille.date === date) {
        this.#garderAncien(veille);
        return veille;
      }
    } catch {
      // Not in the shared cache.
    }
    if (this.#veillesAbsentes.size >= 10) this.#veillesAbsentes.clear();
    this.#veillesAbsentes.set(date, maintenant + ATTENTE_MS);
    return null;
  }

  #garder(cle: string, valeur: unknown) {
    this.#fichiers.delete(cle);
    this.#fichiers.set(cle, valeur);
    if (this.#fichiers.size > (this.#deps.fichiersEnMemoire ?? FICHIERS_EN_MEMOIRE)) {
      const premier = this.#fichiers.keys().next();
      if (premier.done !== true) this.#fichiers.delete(premier.value);
    }
  }

  /** A file for this checksum, from memory, from a read under way, or from the shared cache; undefined if unreadable. */
  async #fichierLu(chemin: string, somme: string): Promise<unknown> {
    const cle = `${chemin}\n${somme}`;
    if (this.#fichiers.has(cle)) {
      const valeur = this.#fichiers.get(cle);
      this.#garder(cle, valeur);
      return valeur;
    }
    let enCours = this.#fichiersEnCours.get(cle);
    if (enCours === undefined) {
      enCours = this.#fichierPartage(chemin, somme)
        .then(
          (valeur) => {
            this.#garder(cle, valeur);
            return valeur;
          },
          () => undefined,
        )
        .finally(() => this.#fichiersEnCours.delete(cle));
      this.#fichiersEnCours.set(cle, enCours);
    }
    return enCours;
  }

  /** The checksum of a file in a state (from etat.json, or from its folder's sommes.json), or why there is none. */
  async #somme(chemin: string, etat: EtatPublie): Promise<string | "absent" | "illisible"> {
    const directe = propre(etat.sommes, chemin);
    if (typeof directe === "string") return directe;
    const fragment = MOTIF_FRAGMENT.exec(chemin);
    if (fragment === null) return "absent";
    const [, dossier = "", nom = ""] = fragment;
    const sommeDossier = propre(etat.sommes, `${dossier}/sommes.json`);
    if (typeof sommeDossier !== "string") return "absent";
    const table = await this.#fichierLu(`${dossier}/sommes.json`, sommeDossier);
    if (table === undefined) return "illisible";
    const somme = propre(table, nom);
    return typeof somme === "string" && MOTIF_SOMME.test(somme) ? somme : "absent";
  }

  async #version(chemin: string, etat: EtatPublie): Promise<Version> {
    const somme = await this.#somme(chemin, etat);
    if (somme === "absent" || somme === "illisible") return somme;
    const valeur = await this.#fichierLu(chemin, somme);
    return valeur === undefined ? "illisible" : { valeur, date: etat.date };
  }

  /**
   * A file published apart from the day's state (the replayed history): read every few hours, checked against its own
   * checksum, `ok` only when it is right; `indisponible` when it is not there yet, unreadable or wrong.
   */
  async fichierAPart(chemin: string): Promise<Lecture<unknown>> {
    if (!sitePublic(this.#deps.env)) return { statut: "porte fermée" };
    if (!FICHIERS_A_PART.has(chemin)) return { statut: "absent" };
    try {
      return { statut: "ok", donnees: await this.#fichierAPartPartage(chemin), date: "" };
    } catch (erreur) {
      // Not there yet, unreadable or wrong (logged by the read): the page goes on without it. While the pages are
      // prepared, only a file not published yet is left out: any other failure stops the build.
      if (this.#deps.exiger === true && !(erreur instanceof Error && erreur.cause === "HTTP 404"))
        return this.#indisponible(chemin);
      return { statut: "indisponible" };
    }
  }

  /**
   * A published file: an aggregate, an index, the journal, or a folder's fragment (noms/<aa>/<bb>.json, and its parts
   * <bb>.1.json…), checked against its checksum. If today's version cannot be read, yesterday's, from the caches only,
   * with its day; a file the day's state no longer publishes is never served from the day before.
   */
  async fichier(chemin: string): Promise<Lecture<unknown>> {
    if (!MOTIF_CHEMIN.test(chemin)) {
      return sitePublic(this.#deps.env) ? { statut: "absent" } : { statut: "porte fermée" };
    }
    const etat = await this.etat();
    if (etat.statut !== "ok") return etat;
    const aujourdhui = await this.#version(chemin, etat.donnees);
    if (aujourdhui === "absent") return { statut: "absent" };
    if (typeof aujourdhui === "object") return { statut: "ok", donnees: aujourdhui.valeur, date: aujourdhui.date };
    // Published today but unreadable: yesterday's version, if the caches have it. Never while the pages are prepared: a
    // page would keep the day before's for a whole day, and nothing would say it; the build stops, and is tried again.
    const veille = this.#deps.exiger === true ? null : await this.#veille(etat.donnees);
    const lu = veille === null ? "illisible" : await this.#version(chemin, veille);
    return typeof lu === "object" ? { statut: "ok", donnees: lu.valeur, date: lu.date } : this.#indisponible(chemin);
  }
}

/** The path of a published file in the address the reader builds: after the account, « sovermap » and the branch or commit. */
const MOTIF_ADRESSE_LOCALE = /^\/[^/]+\/sovermap\/(?:donnees|[0-9a-f]{40})\/(.+)$/;

/**
 * A fetch that reads a local folder of published data instead of GitHub: the end-to-end tests of the full site (the
 * folder written by scripts/donnees-essai.ts), and the pages prepared at build (the tree the build downloaded once,
 * below). Only the path after the branch or the commit in the address the reader builds, never a path that leaves the
 * folder; an absent file answers 404.
 */
export function fetchLocal(dossier: string): typeof fetch {
  const racine = path.resolve(dossier);
  return async (entree) => {
    const adresse = new URL(String(entree instanceof Request ? entree.url : entree));
    const chemin = MOTIF_ADRESSE_LOCALE.exec(decodeURIComponent(adresse.pathname))?.[1] ?? "";
    const fichier = path.resolve(racine, chemin);
    if (!MOTIF_CHEMIN.test(chemin) || !fichier.startsWith(`${racine}${path.sep}`))
      return new Response(null, { status: 404 });
    try {
      return new Response(await readFile(fichier, "utf8"), { status: 200 });
    } catch {
      return new Response(null, { status: 404 });
    }
  };
}

/** The folder the build step writes the published tree into: its name is the one of scripts/donnees/telecharger.ts. */
export const NOM_DOSSIER_CONSTRUCTION = "sovermap-donnees-construction";

/**
 * The folder of the published tree the build downloaded once (scripts/donnees/telecharger.ts), while the pages are
 * prepared and only when that step marked it complete and checked, and the very commit this build was started for (the
 * branch when none was). Anything else: undefined, and every file is read from GitHub by its address, as it was.
 */
export function dossierDeConstruction(env: Env, revision: string): string | undefined {
  if (!enConstruction(env)) return undefined;
  const voulu = env["SOVERMAP_DONNEES_CONSTRUCTION"]?.trim();
  const dossier =
    voulu === undefined || voulu === "" ? path.join(tmpdir(), NOM_DOSSIER_CONSTRUCTION) : path.resolve(voulu);
  try {
    const marque = JSON.parse(readFileSync(path.join(dossier, "pret.json"), "utf8")) as {
      version?: unknown;
      ref?: unknown;
    };
    const attendue = /^[0-9a-f]{40}$/.test(revision) ? revision : "donnees";
    return marque.version === 1 && marque.ref === attendue ? dossier : undefined;
  } catch {
    return undefined;
  }
}

// A local folder of data is never used on Vercel (VERCEL is always set there), whatever the variable says.
const DONNEES_LOCALES = process.env["VERCEL"]
  ? undefined
  : process.env["SOVERMAP_DONNEES_LOCALES"]?.trim() || undefined;
const ARBRE_DE_CONSTRUCTION = dossierDeConstruction(process.env, process.env.SOVERMAP_REVISION ?? "");

/** The server's reader: one per function instance, in front of Next's data cache. */
export const lecteur = new LecteurDonnees({
  fetch:
    DONNEES_LOCALES !== undefined
      ? fetchLocal(DONNEES_LOCALES)
      : ARBRE_DE_CONSTRUCTION !== undefined
        ? fetchLocal(ARBRE_DE_CONSTRUCTION)
        : (entree, init) => fetch(entree, init),
  maintenant: () => Date.now(),
  env: process.env,
  journal: (ligne) => console.warn(ligne),
  // While the pages are prepared, nothing from the shared cache: it outlives a deployment, and its lifetime would make
  // the prepared pages be made again at runtime.
  memoriser: enConstruction() ? (f) => f : (f, cle, options) => unstable_cache(f, cle, options),
  revision: process.env.SOVERMAP_REVISION ?? "",
  exiger: enConstruction(),
});
