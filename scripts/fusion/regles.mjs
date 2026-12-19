// The rules of the planned merge of Dependabot (.github/workflows/fusion-planifiee.yml), pure: no network, no file, no
// clock (each function takes « maintenant »). scripts/fusion/tour.mjs gathers the facts and hands them to `decider`;
// tests/fusion-planifiee.test.ts checks every rule.
// Plain JavaScript without any dependency, run without `npm ci` (the workflow's token never meets a package). The one
// import from outside is pipeline/creneau.ts, which Node reads as it is (it only holds erasable types): the slot of a
// trial is the collection's own rule, never copied here.
import { PAQUETS_DE_LA_COLLECTE } from "../controle/regles.mjs";
import { creneauEssaiLibre } from "../../pipeline/creneau.ts";

/** The checks that main's rules require (ci.yml: « check », « e2e-public »; mots-interdits.yml: « mots-interdits »). */
export const CONTROLES_EXIGES = ["check", "e2e-public", "mots-interdits"];
/** The identifier of GitHub Actions among the apps: a check run of another app never counts. */
export const ID_APPLICATION_ACTIONS = 15368;
/** The workflows of those checks, by their own names (to run again a check that failed once). */
export const WORKFLOWS_DES_CONTROLES = ["CI", "Mots interdits"];
/** The jobs of a collection's trial that must end well (collecte.yml): the whole measurement, both halves, the assembly. */
export const TRAVAUX_DE_L_ESSAI = ["jour", "mesurer-1", "mesurer-2", "assembler"];
/**
 * The guards of a trial that its sample may turn red without any fault of the code (the witness names are drawn in the
 * sample or not): every other guard must be green. The names are those of pipeline/cli/collecter.ts.
 */
export const GARDES_SANS_OBJET_A_L_ESSAI = ["témoins concordants"];
/**
 * Every guard of the collection's report (pipeline/garde.ts and pipeline/cli/collecter.ts, `gardes`): a report that lacks
 * one is no proof. tests/fusion-planifiee.test.ts reads the names from those files.
 */
export const GARDES_DE_L_ESSAI = [
  "collecte menée à son terme",
  "témoins concordants",
  "échecs non confirmés sous 2 %",
  "pannes confirmées sous 8 %",
  "pannes confirmées à moins de 2 points de la veille",
  "disjoncteur sous 2 %",
  "fiches réduites sous 0,1 %",
  "schémas valides",
  "fichiers ouverts conformes à leur schéma",
  "historique des chiffres relu",
  "aucune donnée personnelle",
];
/** The report of a good trial that cannot be downloaded is read again at each turn, and read as red after this long. */
export const LECTURE_ILLISIBLE_HEURES_MAX = 18;
/** The sentence of a trial that stopped at its deadline, in its summary (pipeline/cli/collecter.ts): not a full proof. */
export const PHRASE_ESSAI_PARTIEL = "**Essai partiel**";
/** A trial is run at most this many times for one version of a pull request (the first attempt included). */
export const TENTATIVES_MAX = 4;
/** Two trials are an hour apart at least, from the end of the first (the collection's politeness to the servers). */
export const PAUSE_ENTRE_ESSAIS_MINUTES = 60;
/** A pull request of Dependabot open this long is closed: GitHub pauses Dependabot after 90 days of an untouched one. */
export const FERMETURE_JOURS = 60;
/** An update that touches nothing of the collection is merged once its checks have been green for this long. */
export const ATTENTE_AVANT_RATTRAPAGE_HEURES = 2;
/**
 * When a merge that touches the collection may be made: from 12:00 UTC to 01:30 UTC, never from 02:00 to 12:00. Those
 * are the hours of the collection and of its trials; a merge moves main under them. An update that touches nothing of the
 * collection is merged at any hour.
 */
export const DEBUT_DE_LA_FENETRE_MINUTES = 12 * 60;
export const FIN_DE_LA_FENETRE_MINUTES = 90;

const JOUR_MS = 86_400_000;
const HEURE_MS = 3_600_000;
const MINUTE_MS = 60_000;

const minutesDuJour = (maintenant) => maintenant.getUTCHours() * 60 + maintenant.getUTCMinutes();
const instant = (texte) => (typeof texte === "string" && texte !== "" ? Date.parse(texte) : 0);

/** May a merge that touches the collection be made now? From 12:00 UTC to 01:30 UTC. */
export function dansLaFenetreDeFusion(maintenant) {
  const minutes = minutesDuJour(maintenant);
  return minutes >= DEBUT_DE_LA_FENETRE_MINUTES || minutes < FIN_DE_LA_FENETRE_MINUTES;
}

/**
 * The day whose publication must be there for a merge now: today's from 12:00 UTC; yesterday's from midnight to 01:30
 * (the next collection starts at 03:17: the day just ended is the last one measured).
 */
export function jourAttendu(maintenant) {
  const decale = minutesDuJour(maintenant) < DEBUT_DE_LA_FENETRE_MINUTES ? JOUR_MS : 0;
  return new Date(maintenant.getTime() - decale).toISOString().slice(0, 10);
}

/** The name of a package from its key in the lock file (« node_modules/a/node_modules/@b/c » gives « @b/c »). */
export function nomDuPaquet(cle) {
  const marque = "node_modules/";
  const place = String(cle).lastIndexOf(marque);
  return place < 0 ? null : String(cle).slice(place + marque.length);
}

/**
 * The name of a package from the address of its archive on npm's registry
 * (« https://registry.npmjs.org/@b/c/-/c-1.0.0.tgz » gives « @b/c »); null for any other address.
 */
export function nomDansLAdresse(adresse) {
  const m = /^https:\/\/registry\.npmjs\.org\/((?:@[^/]+\/)?[^/]+)\/-\/[^/]+\.tgz$/.exec(String(adresse));
  return m === null ? null : (m[1] ?? null);
}

/** Is it one of the packages the collection runs on (the list of scripts/controle/regles.mjs, « @esbuild/* » included)? */
export function estPaquetDeLaCollecte(nom) {
  return PAQUETS_DE_LA_COLLECTE.some((motif) =>
    motif.endsWith("/*") ? nom.startsWith(motif.slice(0, -1)) : nom === motif,
  );
}

/** The three numbers of a release version (« 1.2.3 »); null for anything else, a pre-release included. */
function lireVersion(texte) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(texte));
  return m === null ? null : { majeure: Number(m[1]), mineure: Number(m[2]), corrective: Number(m[3]) };
}

/**
 * What kind of step goes from one version to the next: « corrective », « mineure », « majeure », or « inconnu » (a
 * version that is no release, a step backwards, no step at all: never merged alone). Below version 1 a new minor
 * version is a breaking one (0.28 to 0.29, as for esbuild): it counts as « majeure ».
 */
export function genreDeMiseAJour(avant, apres) {
  const a = lireVersion(avant);
  const b = lireVersion(apres);
  if (a === null || b === null) return "inconnu";
  if (b.majeure !== a.majeure) return b.majeure > a.majeure ? "majeure" : "inconnu";
  if (b.mineure !== a.mineure) {
    if (b.mineure < a.mineure) return "inconnu";
    return a.majeure === 0 ? "majeure" : "mineure";
  }
  if (b.corrective !== a.corrective) return b.corrective > a.corrective ? "corrective" : "inconnu";
  return "inconnu";
}

const estUnObjet = (valeur) => valeur !== null && typeof valeur === "object" && !Array.isArray(valeur);

/** A value as one text whose keys are in order: two values are equal when their texts are. */
function trier(valeur) {
  if (Array.isArray(valeur)) return valeur.map(trier);
  if (estUnObjet(valeur)) {
    return Object.fromEntries(
      Object.keys(valeur)
        .sort()
        .map((k) => [k, trier(valeur[k])]),
    );
  }
  return valeur;
}
const texte = (valeur) => JSON.stringify(trier(valeur));

/** The address that every archive of the lock file must start with. */
const REGISTRE_DE_NPM = "https://registry.npmjs.org/";
/**
 * The key of a package in the lock file: « node_modules/a », « node_modules/a/node_modules/@b/c », nothing else. Each part
 * of the name starts with a letter, a digit or an underscore (« node_modules/.. » is a way out of the folder, not a package).
 */
const PARTIE_DE_NOM = "[A-Za-z0-9_][\\w.~-]*";
const NOM_DE_PAQUET = `(?:@${PARTIE_DE_NOM}/)?${PARTIE_DE_NOM}`;
const CLE_DE_PAQUET = new RegExp(`^node_modules/${NOM_DE_PAQUET}(?:/node_modules/${NOM_DE_PAQUET})*$`);
/** What an entry may change without changing its version: where it is needed (the graph moved), never what it is. */
const DRAPEAUX_DU_GRAPHE = ["dev", "optional", "devOptional", "peer"];
const sansDrapeaux = (entree) =>
  Object.fromEntries(Object.entries(entree).filter(([cle]) => !DRAPEAUX_DU_GRAPHE.includes(cle)));

/** The name of the package of an entry: the real one when the key is an alias (« name »), else the key's. */
const nomReel = (cle, entree) => (typeof entree?.name === "string" ? entree.name : nomDuPaquet(cle));

/** The names of the packages that a lock file already holds, under any key (the entries of a plain shape only). */
function nomsDuVerrou(paquets) {
  const noms = new Set();
  for (const [cle, entree] of Object.entries(paquets)) {
    if (CLE_DE_PAQUET.test(cle) && estUnObjet(entree)) noms.add(nomReel(cle, entree));
  }
  return noms;
}

/**
 * What is wrong, if anything, with one changed entry of the lock file (`x`: before, `y`: after; undefined when absent;
 * `nomsAvant`: the names that the lock file held before): the first reason, or null. Anything that is not the plain shape
 * npm writes is refused, never skipped, and so is a package that the lock file did not hold under any key before: a patch
 * or a minor version that brings a package of a new name is how a trapped dependency enters.
 */
function anomalieDeLEntree(cle, x, y, nomsAvant) {
  if (!CLE_DE_PAQUET.test(cle)) return "une entrée du verrou n'est pas un paquet de node_modules";
  for (const entree of [x, y]) {
    if (entree === undefined) continue;
    if (!estUnObjet(entree)) return "une entrée du verrou n'a pas la forme attendue";
    if (typeof entree.version !== "string") return "une entrée du verrou n'a pas de version";
  }
  if (
    x !== undefined &&
    y !== undefined &&
    x.version === y.version &&
    texte(sansDrapeaux(x)) !== texte(sansDrapeaux(y))
  ) {
    return "un paquet change sans changer de version";
  }
  if (y === undefined) return null; // removed: nothing is fetched
  if ("link" in y) return "un paquet du verrou est un lien";
  if (y.name !== undefined && typeof y.name !== "string") return "une entrée du verrou n'a pas la forme attendue";
  if (y.inBundle !== undefined && y.inBundle !== true) return "une entrée du verrou n'a pas la forme attendue";
  if (y.inBundle === true) {
    // Inside another package's archive: it has no address and no hash of its own.
    if (y.resolved !== undefined || y.integrity !== undefined) return "un paquet embarqué porte une adresse";
  } else {
    if (typeof y.resolved !== "string" || !y.resolved.startsWith(REGISTRE_DE_NPM)) {
      return "un paquet ne vient pas du registre de npm";
    }
    if (typeof y.integrity !== "string" || !y.integrity.startsWith("sha512-"))
      return "un paquet n'a pas d'empreinte sha512";
    // The name that the lock file gives and the archive that it fetches must be one package (an alias says its real
    // name in « name »): a key that wears another package's name, or an archive of another package, is never merged.
    if (nomDansLAdresse(y.resolved) !== nomReel(cle, y)) {
      return "le nom d'un paquet ne correspond pas à son archive";
    }
  }
  // Added under this key: another copy of a package that the lock file held (a layout that moved) is plain; a package of
  // a name that it did not hold is not.
  if (x === undefined && !nomsAvant.has(nomReel(cle, y))) return "un paquet de plus entre dans le verrou";
  if (y.hasInstallScript === true && x?.hasInstallScript !== true)
    return "un paquet nouveau a un script d'installation";
  return null;
}

/**
 * The packages that a pull request changes in the lock file: `avant` and `apres` are the lock files as parsed (their
 * « packages »). One line for each entry that is not exactly the same before and after (every field counts, not the
 * version alone), added or removed ones included; `anomalie` says why a line is not a plain change (null when it is).
 */
export function changementsDuVerrou(avant, apres) {
  const a = estUnObjet(avant?.packages) ? avant.packages : {};
  const b = estUnObjet(apres?.packages) ? apres.packages : {};
  const lignes = [];
  const nomsAvant = nomsDuVerrou(a);
  for (const cle of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (cle === "") continue; // the root: read by `examinerMiseAJour`
    const x = a[cle];
    const y = b[cle];
    if (x !== undefined && y !== undefined && texte(x) === texte(y)) continue;
    const version = (entree) => (typeof entree?.version === "string" ? entree.version : null);
    lignes.push({
      cle,
      nom: CLE_DE_PAQUET.test(cle) ? nomDuPaquet(cle) : null,
      avant: version(x),
      apres: version(y),
      ajoute: x === undefined,
      supprime: y === undefined,
      resolu: typeof y?.resolved === "string" ? y.resolved : null,
      nomLu: typeof y?.name === "string" ? y.name : typeof x?.name === "string" ? x.name : null,
      embarque: y?.inBundle === true,
      scriptAvant: x?.hasInstallScript === true,
      scriptApres: y?.hasInstallScript === true,
      anomalie: anomalieDeLEntree(cle, x, y, nomsAvant),
    });
  }
  return lignes;
}

/** A manifest without its two lists of dependencies, as one text whose keys are in order. */
function reste(manifeste) {
  const copie = { ...manifeste };
  delete copie.dependencies;
  delete copie.devDependencies;
  return texte(copie);
}

/**
 * Does package.json change the versions of its dependencies and nothing else (no script, no setting, no dependency
 * added or removed, every new version an exact one)? `avant`, `apres`: the manifests as parsed.
 */
export function manifesteSeulementMisAJour(avant, apres) {
  if (!estUnObjet(avant) || !estUnObjet(apres) || reste(avant) !== reste(apres)) {
    return { ok: false, raison: "package.json change autre chose que des versions" };
  }
  for (const liste of ["dependencies", "devDependencies"]) {
    const a = avant[liste] ?? {};
    const b = apres[liste] ?? {};
    if (!estUnObjet(a) || !estUnObjet(b))
      return { ok: false, raison: "package.json change autre chose que des versions" };
    const noms = Object.keys(a);
    if (noms.length !== Object.keys(b).length || noms.some((nom) => !(nom in b))) {
      return { ok: false, raison: "package.json ajoute ou retire une dépendance" };
    }
    for (const nom of noms) {
      if (a[nom] !== b[nom] && lireVersion(b[nom]) === null) {
        return { ok: false, raison: "package.json donne une version qui n'est pas exacte" };
      }
    }
  }
  return { ok: true };
}

/**
 * What a pull request of Dependabot changes, read from its files and from the lock file before and after (never from
 * its title, its text or its commit message, which are words of third parties). `ok` only for a corrective or minor
 * update that touches package.json and package-lock.json alone, takes every package from npm's registry, adds no
 * install script and no package that has one. `collecte`: it changes a package the collection runs on.
 * `fichiers`: the names of the changed files; `manifeste`, `verrou`: { avant, apres } as parsed.
 */
export function examinerMiseAJour({ fichiers, manifeste, verrou }) {
  if (!Array.isArray(fichiers) || fichiers.length === 0) return { ok: false, raison: "aucun fichier lu" };
  if (fichiers.some((f) => f !== "package.json" && f !== "package-lock.json")) {
    return { ok: false, raison: "elle change d'autres fichiers que package.json et package-lock.json" };
  }
  if (!estUnObjet(verrou?.avant?.packages) || !estUnObjet(verrou?.apres?.packages)) {
    return { ok: false, raison: "package-lock.json ne se lit pas" };
  }
  if (verrou.avant.lockfileVersion !== verrou.apres.lockfileVersion) {
    return { ok: false, raison: "le format de package-lock.json change" };
  }
  // Nothing of the lock file but its packages may change (its name, its version, its « requires »).
  if (texte({ ...verrou.avant, packages: undefined }) !== texte({ ...verrou.apres, packages: undefined })) {
    return { ok: false, raison: "package-lock.json change autre chose que des paquets" };
  }
  const manifestes = manifesteSeulementMisAJour(manifeste?.avant, manifeste?.apres);
  if (!manifestes.ok) return manifestes;
  // Its root entry repeats the manifest: the versions of the dependencies may change there, nothing else.
  const racineAvant = verrou.avant.packages[""] ?? {};
  const racineApres = verrou.apres.packages[""] ?? {};
  if (!estUnObjet(racineAvant) || !estUnObjet(racineApres) || reste(racineAvant) !== reste(racineApres)) {
    return { ok: false, raison: "l'entrée racine de package-lock.json change autre chose que des versions" };
  }
  const lignes = changementsDuVerrou(verrou.avant, verrou.apres);
  if (lignes.length === 0 || !lignes.some((l) => l.avant !== l.apres)) {
    return { ok: false, raison: "package-lock.json ne change aucun paquet" };
  }
  // Every changed entry must be a plain one, wherever it is in the file: one that is not makes the whole update refused.
  const anormale = lignes.find((l) => l.anomalie !== null);
  if (anormale !== undefined) return { ok: false, raison: anormale.anomalie };
  let genre = "corrective";
  for (const l of lignes) {
    if (l.avant === null || l.apres === null || l.avant === l.apres) continue;
    const g = genreDeMiseAJour(l.avant, l.apres);
    if (g === "majeure") return { ok: false, raison: "une version majeure", genre: "majeure" };
    if (g === "inconnu") return { ok: false, raison: "une version qui n'est pas une version simple" };
    if (g === "mineure") genre = "mineure";
  }
  return {
    ok: true,
    genre,
    collecte: lignes.some(
      (l) => estPaquetDeLaCollecte(l.nom ?? "") || (l.nomLu !== null && estPaquetDeLaCollecte(l.nomLu)),
    ),
  };
}

/**
 * The state of the checks that main requires, for one commit: `controles` are its check runs. A check run of another
 * app, or of another name, never counts; of several runs of the same name (a re-run), the latest counts.
 * `verts`: all of them ended well, at `vertDepuis` (the latest end; null when one end has no readable date: it is then
 * not known how long they have been green, and nothing waits on it as if it were long).
 */
export function etatDesControles(controles) {
  const rouges = [];
  const attente = [];
  let vertDepuis = 0;
  let dateInconnue = false;
  for (const nom of CONTROLES_EXIGES) {
    const dernier = controles
      .filter((c) => c.name === nom && c.app?.id === ID_APPLICATION_ACTIONS)
      .sort((x, y) => instant(y.started_at) - instant(x.started_at) || y.id - x.id)[0];
    if (dernier === undefined || dernier.status !== "completed") {
      attente.push(nom);
    } else if (dernier.conclusion !== "success") {
      rouges.push(nom);
    } else {
      const fin = instant(dernier.completed_at);
      if (fin > 0) vertDepuis = Math.max(vertDepuis, fin);
      else dateInconnue = true; // missing or unreadable (NaN, 0)
    }
  }
  const verts = rouges.length === 0 && attente.length === 0;
  return {
    verts,
    rouges,
    attente,
    vertDepuis: verts && !dateInconnue && vertDepuis > 0 ? new Date(vertDepuis).toISOString() : null,
  };
}

/**
 * The runs of the required checks to run again, once: those of this commit that failed, were cut or timed out at their
 * first attempt (a slow runner, a flaky browser). A second failure is a real one and waits for the next version.
 * `executions`: the workflow runs of the commit.
 */
export function relancesDeControles(executions, sha) {
  return executions
    .filter(
      (r) =>
        r.head_sha === sha &&
        r.event === "pull_request" &&
        WORKFLOWS_DES_CONTROLES.includes(r.name) &&
        ["failure", "timed_out", "cancelled"].includes(r.conclusion) &&
        r.run_attempt === 1,
    )
    .map((r) => r.id);
}

/**
 * The trial of the collection for the exact commit of a pull request (collecte.yml on a `pull_request` event), as one of
 * « absent », « en-cours », « vert », « echec » (a job failed: run again what failed), « expire », « partiel »,
 * « illisible » (the run is good, its report could not be downloaded: only the reading is tried again at the next
 * turn, no trial is run again for it), « rouge » (the run must be made again whole, the artifact deleted first when
 * there is one). `run`: the run, or null; `jobs`: its jobs of the latest attempt; `artefact`: the artifact « collecte »
 * of the run, or null; `lecture`: what the artifact holds, { rapport, resume }, or null when it could not be
 * downloaded; `maintenant`: the moment of the turn (a report unreadable for too long is read as red).
 * The artifact is on the state of a run that failed too: a run made again, whole or only what failed, uploads it once
 * more, and its name would refuse a second upload.
 */
export function etatDeLEssai({ run, jobs, artefact, lecture, maintenant }) {
  if (run === null || run === undefined) return { etat: "absent" };
  const base = { id: run.id, tentative: run.run_attempt ?? 1 };
  const vivant = artefact !== null && artefact !== undefined && !artefact.expired ? artefact.id : null;
  if (run.status !== "completed") return { ...base, etat: "en-cours" };
  if (run.conclusion !== "success") return { ...base, etat: "echec", artefact: vivant };
  const reussis = new Set((jobs ?? []).filter((j) => j.conclusion === "success").map((j) => j.name));
  if (!TRAVAUX_DE_L_ESSAI.every((nom) => reussis.has(nom))) {
    // A run that ended well without measuring (a job skipped): never a proof.
    return { ...base, etat: "partiel", artefact: vivant };
  }
  if (vivant === null) return { ...base, etat: "expire" };
  const avec = { ...base, artefact: vivant };
  if (lecture === null || lecture === undefined) {
    // The download failed (GitHub, the network): the trial itself is not at fault, so it is not run again for that. The
    // reading is tried at each turn; after LECTURE_ILLISIBLE_HEURES_MAX hours it is read as red (a report that never
    // comes is no proof) and the trial is made again.
    const fin = instant(run.updated_at);
    const heures = maintenant instanceof Date && fin !== 0 ? (maintenant.getTime() - fin) / HEURE_MS : 0;
    if (heures < LECTURE_ILLISIBLE_HEURES_MAX) return { ...avec, etat: "illisible" };
    return { ...avec, etat: "rouge", raison: "le rapport de l'essai ne se lit pas depuis longtemps" };
  }
  const rapport = lecture.rapport;
  if (!Array.isArray(rapport?.gardes) || rapport.gardes.length === 0 || typeof lecture.resume !== "string") {
    return { ...avec, etat: "rouge", raison: "le rapport de l'essai ne se lit pas" };
  }
  // Every guard that the collection has must be in the report and green, but those that the sample may turn red.
  const presentes = new Set(rapport.gardes.map((g) => g?.nom));
  const attendues = GARDES_DE_L_ESSAI.filter((nom) => !GARDES_SANS_OBJET_A_L_ESSAI.includes(nom));
  if (attendues.some((nom) => !presentes.has(nom))) {
    return { ...avec, etat: "rouge", raison: "un garde-fou attendu manque au rapport de l'essai" };
  }
  const rouges = rapport.gardes.filter((g) => g?.ok !== true && !GARDES_SANS_OBJET_A_L_ESSAI.includes(g?.nom));
  if (rouges.length > 0) return { ...avec, etat: "rouge", raison: "un garde-fou de l'essai est rouge" };
  if (lecture.resume.includes(PHRASE_ESSAI_PARTIEL)) return { ...avec, etat: "partiel" };
  return { ...avec, etat: "vert" };
}

/** Whole days from `creee` to `maintenant`; null when the date is missing or unreadable (nothing is closed on it). */
const joursDepuis = (creee, maintenant) =>
  instant(creee) === 0 || Number.isNaN(instant(creee))
    ? null
    : Math.floor((maintenant.getTime() - instant(creee)) / JOUR_MS);

/**
 * The plan of a turn: what to merge (one pull request at most), what to run again, what to close. `donnees`:
 * - `maintenant`, `jourPublie` (the date of the published day, or null), `collectesEnCours` (the day's collections
 *   running or waiting, trials left out);
 * - `essais`: { enCours: the trials running or waiting, derniereFin: the end of the latest one (ISO), or null };
 * - `lues` (how many pull requests were read: { ouvertes, dependabot }) and `avertissements` (what could not be read) are
 *   passed to the summary as they come;
 * - `prs`: for each open pull request of Dependabot into main, from this repository: { numero, sha, creee,
 *   ecosysteme (« npm », « actions » or « autre »), fusionAuto, mergeable (true, false or null), maj (examinerMiseAJour,
 *   or null), controles (etatDesControles), relancesControles (ids), essai (etatDeLEssai, or null) }.
 * Returns { fusionner: [{ numero, sha, collecte }] (`collecte`: it touches the collection, so its merge is made only in the
 * window), relancer: [{ id, mode: « echecs » | « tout », artefact }], fermer: [{ numero, jours }], desarmer: [numero]
 * (an update whose GitHub automatic merge is on while this plan refuses or holds it; never one that this turn merges),
 * notes: [text] }. Each `notes` line is public: numbers and states only, never a title or a text.
 */
export function decider(donnees) {
  const { maintenant, jourPublie, collectesEnCours, essais, prs } = donnees;
  const plan = { fusionner: [], relancer: [], fermer: [], desarmer: [], notes: [...(donnees.avertissements ?? [])] };
  const note = (pr, texte) => plan.notes.push(`n° ${pr.numero} : ${texte}`);
  const fenetre = dansLaFenetreDeFusion(maintenant);
  const publie = jourPublie !== null && jourPublie >= jourAttendu(maintenant);
  const attendu = jourAttendu(maintenant);
  const pauseFinie =
    essais.derniereFin === null ||
    maintenant.getTime() - instant(essais.derniereFin) >= PAUSE_ENTRE_ESSAIS_MINUTES * MINUTE_MS;
  const essaiPossible = creneauEssaiLibre(maintenant, collectesEnCours) && essais.enCours === 0 && pauseFinie;
  let aRelancer = null;
  const aDesarmer = [];
  const ordre = [...prs].sort((x, y) => instant(x.creee) - instant(y.creee) || x.numero - y.numero);

  for (const pr of ordre) {
    const age = joursDepuis(pr.creee, maintenant);
    if (age === null) note(pr, "date de création illisible : rien n'est fermé");
    if (age !== null && age >= FERMETURE_JOURS) {
      plan.fermer.push({ numero: pr.numero, jours: age });
      note(pr, `ouverte depuis ${age} jours : fermée (GitHub met Dependabot en pause après 90 jours)`);
      continue;
    }
    if (pr.ecosysteme !== "npm") {
      note(pr, "mise à jour des actions de GitHub ou autre : jamais fusionnée seule");
      continue;
    }
    // GitHub's automatic merge, on for a pull request that was armed before (nothing arms one any more), merges as soon
    // as the checks are green, with no trial and at any hour: one that this plan holds for a trial and the window, or
    // refuses, is disarmed (below, once the merges of the turn are known). A reading that failed is not a refusal: nothing
    // is changed on it.
    const refusee = pr.maj?.ok === false && pr.maj.raison !== "illisible";
    if (pr.fusionAuto && (refusee || (pr.maj?.ok === true && pr.maj.collecte === true))) aDesarmer.push(pr);
    if (pr.maj === null || pr.maj === undefined || pr.maj.ok !== true) {
      note(pr, `jamais fusionnée seule (${pr.maj?.raison ?? "non examinée"})`);
      continue;
    }
    if (pr.controles.rouges.length > 0) {
      for (const id of pr.relancesControles) plan.relancer.push({ id, mode: "echecs", artefact: null });
      note(
        pr,
        `un contrôle exigé est en échec (${pr.controles.rouges.join(", ")}) : ${
          pr.relancesControles.length > 0
            ? "relancé une fois"
            : "déjà relancé, la prochaine version de Dependabot le reprendra"
        }`,
      );
      continue;
    }
    if (!pr.controles.verts) {
      note(pr, `contrôles exigés en cours ou absents (${pr.controles.attente.join(", ")})`);
      continue;
    }
    if (pr.mergeable === false) {
      note(pr, "elle ne se fusionne pas telle quelle (conflit) : Dependabot la reprend");
      continue;
    }
    if (pr.maj.collecte !== true) {
      // Nothing of the collection: merged here, any hour, once its checks have been green for two hours. An end date that
      // cannot be read is no proof of that long: it waits. One that GitHub's automatic merge has (armed before) is left to it.
      const verts = instant(pr.controles.vertDepuis);
      if (pr.fusionAuto) note(pr, "contrôles verts, la fusion automatique de GitHub la fait");
      else if (!(verts > 0) || maintenant.getTime() - verts < ATTENTE_AVANT_RATTRAPAGE_HEURES * HEURE_MS)
        note(
          pr,
          "contrôles verts depuis moins de deux heures ou date de fin illisible : la fusion attend le tour suivant",
        );
      else if (plan.fusionner.length === 0) {
        plan.fusionner.push({ numero: pr.numero, sha: pr.sha, collecte: false });
        note(pr, "contrôles verts depuis plus de deux heures : fusionnée");
      }
      continue;
    }
    // It touches what the collection runs on: a real trial of this exact version, then the window and the day.
    const essai = pr.essai ?? { etat: "absent" };
    if (essai.etat === "vert") {
      if (!fenetre) note(pr, "essai vert ; la fusion attend 12:00 UTC (jamais de 02:00 à 12:00)");
      else if (!publie) note(pr, `essai vert ; la fusion attend la publication du ${attendu}`);
      else if (collectesEnCours > 0) note(pr, "essai vert ; une collecte du jour tourne ou attend");
      else if (plan.fusionner.length === 0) {
        plan.fusionner.push({ numero: pr.numero, sha: pr.sha, collecte: true });
        note(pr, "essai vert et contrôles verts : fusionnée");
      } else note(pr, "essai vert ; une autre fusion passe avant, au prochain tour");
      continue;
    }
    if (essai.etat === "absent") {
      note(pr, "aucun essai de la collecte pour cette version");
    } else if (essai.etat === "en-cours") {
      note(pr, "essai en cours");
    } else if (essai.etat === "illisible") {
      note(pr, "le rapport de l'essai ne s'est pas téléchargé : nouvelle lecture au prochain tour, aucun essai refait");
    } else if (essai.tentative >= TENTATIVES_MAX) {
      note(pr, `essai abandonné après ${essai.tentative} tentatives (${essai.etat})`);
    } else if (!essaiPossible) {
      note(pr, `essai à refaire (${essai.etat}) : pas de créneau pour l'instant`);
    } else if (aRelancer === null) {
      aRelancer = { pr, essai };
    } else {
      note(pr, `essai à refaire (${essai.etat}) : un autre essai passe avant, au prochain tour`);
    }
  }

  // The automatic merge is turned off for each pull request that is held back, never for the one that this turn merges
  // itself: the two jobs run side by side, and one of them would find the pull request already merged.
  const fusionnees = new Set(plan.fusionner.map((f) => f.numero));
  for (const pr of aDesarmer) {
    if (fusionnees.has(pr.numero)) continue;
    plan.desarmer.push(pr.numero);
    note(pr, "la fusion automatique de GitHub est retirée : ce n'est pas à elle de la fusionner");
  }

  // One trial at a time, never when a merge is planned (the merge moves main: a trial begun now would be made on the
  // old one and the pull requests that follow get rebased).
  if (aRelancer !== null) {
    const { pr, essai } = aRelancer;
    if (plan.fusionner.length > 0) {
      note(pr, `essai à refaire (${essai.etat}) : après la fusion de ce tour, au prochain`);
    } else if (essai.etat === "echec") {
      plan.relancer.push({ id: essai.id, mode: "echecs", artefact: essai.artefact ?? null });
      note(pr, `essai relancé (tentative ${essai.tentative + 1}) : ce qui a échoué`);
    } else {
      plan.relancer.push({ id: essai.id, mode: "tout", artefact: essai.artefact ?? null });
      note(pr, `essai refait en entier (${essai.etat}, tentative ${essai.tentative + 1})`);
    }
  }
  plan.lues = donnees.lues ?? null;
  return plan;
}
