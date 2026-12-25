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
 * A merge waits until the latest merge of a pull request of Dependabot is this old: one production a day, and one update
 * in it. A merge date that cannot be read is no proof: no merge. A security update does not wait for it.
 */
export const PAUSE_ENTRE_FUSIONS_HEURES = 24;
/**
 * An update of the collection with a green trial holds the other merges for this long after the end of that trial at
 * most: an older trial missed its window and is stale by now (it is not run again), so it holds nothing back. Longer than
 * the pause between two merges, a turn (six hours) and the closed hours below: the update that the pause makes wait goes
 * first when the pause ends.
 */
export const ESSAI_RETENU_HEURES = 48;
/**
 * When a merge may be made: from 12:00 UTC to 01:30 UTC, never in the hours of the collection and of its trials, since a
 * merge moves main under them. Only a security update that touches nothing of the collection is merged at any hour.
 */
export const DEBUT_DE_LA_FENETRE_MINUTES = 12 * 60;
export const FIN_DE_LA_FENETRE_MINUTES = 90;

const JOUR_MS = 86_400_000;
const HEURE_MS = 3_600_000;
const MINUTE_MS = 60_000;

const minutesDuJour = (maintenant) => maintenant.getUTCHours() * 60 + maintenant.getUTCMinutes();
const instant = (texte) => (typeof texte === "string" && texte !== "" ? Date.parse(texte) : 0);

/** May a merge be made now? From 12:00 UTC to 01:30 UTC. */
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

/** The login of the bot that writes the updates: every commit of one of its pull requests is its own. */
export const AUTEUR_DES_MISES_A_JOUR = "dependabot[bot]";
/** The committer of the bot's commits: GitHub's web service, which signs them (a commit made by hand has another one). */
export const VALIDEUR_DES_COMMITS = "web-flow";

/**
 * Whether the commits of a pull request are all the bot's own, and signed: `null` when they are, else the sentence of the
 * refusal. `commits`: the list that GitHub gives for the pull request (`GET /pulls/{n}/commits`, at most 250);
 * `sha`: the head that was read. Each commit must have the bot as its author (the account's login and type, never a name
 * or an address written in the commit), GitHub's own web service as its committer (`web-flow`: the author alone can be
 * written by anyone, a hand's commit that wears the bot's address is linked to the bot's account all the same), and a
 * signature that GitHub verified with the reason « valid » (`verified` says only that the committer's signature holds, the
 * pusher's own key included); a field that is missing refuses, and so does a list that is empty, that does not end at the
 * head that was read, or that may have been cut short (a hand's commit pushed on a branch of the bot is the way a trapped
 * file would enter, with the bot's name on the pull request).
 */
export function refusDesCommits(commits, sha) {
  if (!Array.isArray(commits) || commits.length === 0) return "les commits de la PR ne se lisent pas";
  if (commits.length >= 250 || commits[commits.length - 1]?.sha !== sha) {
    return "les commits de la PR ne se lisent pas jusqu'au dernier";
  }
  for (const c of commits) {
    if (c?.author?.login !== AUTEUR_DES_MISES_A_JOUR || c.author.type !== "Bot") {
      return "un commit de la PR n'est pas de Dependabot";
    }
    if (c.committer?.login !== VALIDEUR_DES_COMMITS) return "un commit de la PR n'est pas validé par GitHub";
    if (c.commit?.verification?.verified !== true || c.commit.verification.reason !== "valid") {
      return "un commit de la PR n'est pas signé et vérifié par GitHub";
    }
  }
  return null;
}

/** The three numbers of a release version (« 1.2.3 »), without a leading zero; null for anything else, a pre-release included. */
function lireVersion(texte) {
  const m = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(String(texte));
  return m === null ? null : { majeure: Number(m[1]), mineure: Number(m[2]), corrective: Number(m[3]) };
}

/**
 * What kind of step goes from one version to the next: « corrective », « mineure », « majeure », or « inconnu » (a
 * version that is no release, a step backwards, no step at all: never merged alone). Below version 1 a new minor
 * version is a breaking one (0.28 to 0.29, as for esbuild): it counts as « majeure » when `zeroEstMajeur` is true (the
 * default: every package of the runtime, a dependency named by package.json, a package of the collection). Only a package
 * that is development-only in the lock file (`dev` on its entries, before and after) and that nothing names follows plain
 * semver, and a new minor version of it is « mineure ».
 */
export function genreDeMiseAJour(avant, apres, zeroEstMajeur = true) {
  const a = lireVersion(avant);
  const b = lireVersion(apres);
  if (a === null || b === null) return "inconnu";
  if (b.majeure !== a.majeure) return b.majeure > a.majeure ? "majeure" : "inconnu";
  if (b.mineure !== a.mineure) {
    if (b.mineure < a.mineure) return "inconnu";
    return a.majeure === 0 && zeroEstMajeur ? "majeure" : "mineure";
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

/**
 * Every field that an entry of this repository's lock file carries (read from package-lock.json: its packages, the root
 * left out), and « name » (tied to the entry's place by the rules below). A changed or a new entry that has any other field
 * is refused: npm reads more than it writes, and a field that is not known here is one that nothing has judged.
 */
export const CHAMPS_CONNUS = new Set([
  "bin",
  "bundleDependencies",
  "cpu",
  "dependencies",
  "dev",
  "devOptional",
  "engines",
  "funding",
  "hasInstallScript",
  "inBundle",
  "integrity",
  "libc",
  "license",
  "name",
  "optional",
  "optionalDependencies",
  "os",
  "peer",
  "peerDependencies",
  "peerDependenciesMeta",
  "resolved",
  "version",
  "workspaces",
]);
/** The lists of platforms of an entry: where it installs (npm reads an empty list as no limit and « !x » as a negation: no list is compared by what it means). */
const PLATEFORMES = ["os", "cpu", "libc"];

/** The name of the package of an entry: the real one when the key is an alias (« name »), else the key's. */
const nomReel = (cle, entree) => (typeof entree?.name === "string" ? entree.name : nomDuPaquet(cle));

/** The lists of an entry that name the packages it needs. */
const CHAMPS_DE_DEPENDANCES = ["dependencies", "optionalDependencies", "peerDependencies"];

/**
 * What an entry brings to the install: the names that it depends on in each of its three lists, the names of its commands
 * when `bin` is an object (any other form, a text, a list, null, is kept whole), the packages it carries inside its own
 * archive (sorted: the order of a list says nothing), the platforms it installs on (`os`, `cpu`, `libc`: null when the
 * entry names none), how its peer dependencies are marked (`peerDependenciesMeta`, each as a text) and where it is needed
 * (the flags of the graph).
 */
function liensDe(entree) {
  const noms = (valeur) => new Set(estUnObjet(valeur) ? Object.keys(valeur) : []);
  const trie = (valeur) => (Array.isArray(valeur) ? [...valeur].sort() : (valeur ?? null));
  return {
    dependances: Object.fromEntries(CHAMPS_DE_DEPENDANCES.map((champ) => [champ, noms(entree[champ])])),
    commandes: noms(entree.bin),
    commandeBrute: estUnObjet(entree.bin) || entree.bin === undefined ? "" : texte(entree.bin),
    embarques: texte([trie(entree.bundleDependencies), trie(entree.bundledDependencies)]),
    plateformes: Object.fromEntries(
      PLATEFORMES.map((champ) => [champ, Array.isArray(entree[champ]) ? new Set(entree[champ]) : null]),
    ),
    marques: Object.fromEntries(
      Object.entries(estUnObjet(entree.peerDependenciesMeta) ? entree.peerDependenciesMeta : {}).map(
        ([nom, valeur]) => [nom, texte(valeur)],
      ),
    ),
    drapeaux: DRAPEAUX_DU_GRAPHE.map((champ) => entree[champ] === true).join(),
  };
}

/**
 * Does `nouveau` bring nothing more to the install than `ancien` did? Every name of a list, and every name of a command
 * (when `bin` is an object), was there before (a name that goes away is no harm: a version that drops a dependency is
 * plain); the other forms of `bin` and the carried packages are the same. A path that a command points to is not read: only
 * the names are. Each list of platforms is identical, as a set (an order that moves is no change; a list that is absent is
 * not an empty one), the marks of the peer dependencies are the same for the names that are kept, and the flags (where the
 * entry is needed) are the same.
 */
function neAjouteRien(nouveau, ancien) {
  const contenu = (a, b) => [...a].every((nom) => b.has(nom));
  return (
    CHAMPS_DE_DEPENDANCES.every((champ) => contenu(nouveau.dependances[champ], ancien.dependances[champ])) &&
    contenu(nouveau.commandes, ancien.commandes) &&
    nouveau.commandeBrute === ancien.commandeBrute &&
    nouveau.embarques === ancien.embarques &&
    PLATEFORMES.every((champ) => {
      const a = nouveau.plateformes[champ];
      const b = ancien.plateformes[champ];
      return a === null || b === null ? a === b : contenu(a, b) && contenu(b, a);
    }) &&
    Object.entries(nouveau.marques).every(([nom, valeur]) => ancien.marques[nom] === valeur) &&
    nouveau.drapeaux === ancien.drapeaux
  );
}

const NOMBRE = "(?:0|[1-9]\\d*)";
const PARTIE_DE_VERSION = `(?:${NOMBRE}|[xX*])`;
const ETIQUETTE = "[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*";
const VERSION_PARTIELLE = `${PARTIE_DE_VERSION}(?:\\.${PARTIE_DE_VERSION}(?:\\.${PARTIE_DE_VERSION}(?:-${ETIQUETTE})?(?:\\+${ETIQUETTE})?)?)?`;
const COMPARATEUR = `(?:(?:\\^|~|>=|<=|>|<|=) ?)?${VERSION_PARTIELLE}`;
const ENSEMBLE_DE_COMPARATEURS = `(?:${VERSION_PARTIELLE} - ${VERSION_PARTIELLE}|${COMPARATEUR}(?: ${COMPARATEUR})*)`;
const INTERVALLE_SIMPLE = new RegExp(`^${ENSEMBLE_DE_COMPARATEURS}(?: \\|\\| ${ENSEMBLE_DE_COMPARATEURS})*$`);

/**
 * Is it a plain range of versions (« 1.2.3 », « ^1.2.3 », « ~1.2 », « >=1 <3 », « ^17 || ^18 », « 1.x », « * », « 1.0.0 -
 * 2.0.0 »)? Never an address, a path, a tag, an alias (« npm: ») or a workspace: those fetch something else than a version
 * of the registry.
 */
export function estUnIntervalleSimple(valeur) {
  return typeof valeur === "string" && valeur.length <= 120 && INTERVALLE_SIMPLE.test(valeur);
}

/** The place of a range in a package: the list and the name of the dependency (never the range itself). */
const placeDeLaPlage = (champ, dependance) => `${champ}\u0000${dependance}`;

/** An alias of npm (« npm:<name>@<range> »): the name that it fetches, and the range. */
const ALIAS_DE_NPM = new RegExp(`^npm:(${NOM_DE_PAQUET})@(.+)$`);

/**
 * Is it an alias of npm (« npm:typescript@>=7 ») for one of the packages that the place already aliased (`cibles`: the
 * names that the old ranges of that place fetched), with a plain range? Never another name, and never an address, a path or
 * a workspace.
 */
function estUnAliasConnu(plage, cibles) {
  const m = ALIAS_DE_NPM.exec(plage);
  return m !== null && cibles !== undefined && cibles.has(m[1]) && estUnIntervalleSimple(m[2]);
}

/**
 * The packages that a lock file already holds, under any key (the entries of a plain shape only): for each real name, its
 * `versions` (and for each version what the entries that have it bring to the install, `liensDe`) and the places where it
 * already writes a range that is no plain one (`horsRegle`: for each place, the packages that those ranges alias; a package
 * keeps the places it had and the packages it aliased there, and takes no new one).
 */
function versionsDuVerrou(paquets) {
  const noms = new Map();
  for (const [cle, entree] of Object.entries(paquets)) {
    if (!CLE_DE_PAQUET.test(cle) || !estUnObjet(entree)) continue;
    const nom = nomReel(cle, entree);
    const connu = noms.get(nom) ?? { versions: new Map(), horsRegle: new Map() };
    if (typeof entree.version === "string") {
      connu.versions.set(entree.version, [...(connu.versions.get(entree.version) ?? []), liensDe(entree)]);
    }
    for (const champ of CHAMPS_DE_DEPENDANCES) {
      if (!estUnObjet(entree[champ])) continue;
      for (const [dependance, plage] of Object.entries(entree[champ])) {
        if (estUnIntervalleSimple(plage)) continue;
        const place = placeDeLaPlage(champ, dependance);
        const cibles = connu.horsRegle.get(place) ?? new Set();
        const alias = typeof plage === "string" ? ALIAS_DE_NPM.exec(plage) : null;
        if (alias !== null) cibles.add(alias[1]);
        connu.horsRegle.set(place, cibles);
      }
    }
    noms.set(nom, connu);
  }
  return noms;
}

/** The sentence of a refusal for a version that jumps to another major one (the update is then a « majeure »). */
export const RAISON_MAJEURE = "une version majeure";

/**
 * The address of the archive of a package on npm's registry, as the registry writes it: « <name>/-/<last part of the
 * name>-<version>.tgz » (« @s/p » at 1.0.0 gives « https://registry.npmjs.org/@s/p/-/p-1.0.0.tgz »).
 */
export function adresseDeLArchive(nom, version) {
  return `${REGISTRE_DE_NPM}${nom}/-/${nom.slice(nom.lastIndexOf("/") + 1)}-${version}.tgz`;
}

/**
 * What is wrong, if anything, with one changed entry of the lock file (`x`: before, `y`: after; undefined when absent;
 * `avantParNom`: the packages that the lock file held before, by real name, with their versions and ranges): the first reason, or
 * null. Anything that is not the plain shape npm writes is refused, never skipped. So is an entry that is not tied to one
 * package: under the same key the real name must not change, and it must be the one of the key's place (an alias is
 * never taken); the archive must be exactly the one of that name at that version on npm's registry. A package that is
 * carried inside another one's archive (`inBundle`) is refused when it enters, as a new copy or as an entry that did not
 * have it (it has no address and no hash to pin it); one that already was is left as it is. And so is a package that the
 * lock file did not hold under any key before (a patch or a minor version that brings a package of a new name is how a
 * trapped dependency enters), or a new copy of one that it held at a version that jumps from all of its versions.
 * An entry may carry the fields of this repository's lock file and no other (`CHAMPS_CONNUS`); the booleans (`hasInstallScript`
 * and the flags of the graph) are real booleans, and any value that npm would read as true is a script. A new or a changed
 * version must add nothing to what it needs and runs: every name of its dependencies (in each of `dependencies`,
 * `optionalDependencies` and `peerDependencies`) and of its `bin` was in the version it replaces (for a new copy: in one
 * of the versions of that name from which it steps), so that a dependency that is dropped is plain and one that is added is
 * not; the path that a command points to may change only when `bin` is an object (any other form of it is compared whole);
 * its `bundleDependencies` are the same (in any order); its `os`, `cpu` and `libc` are identical as sets;
 * the marks of its peer dependencies (`peerDependenciesMeta`) are those of the names that it keeps, and its flags (`dev`,
 * `optional`, `devOptional`, `peer`) are the same. Every range that it writes is a plain one of the registry (never an address, a path, a tag, a workspace), or, in a place
 * (list and dependency name) where the package already wrote a range that is no plain one, an alias of npm
 * (« npm:<name>@<range> ») for one of the packages that this very place already aliased, with a plain range (the one peer
 * dependency of this repository's lock file that is an alias is written by its package itself: its text moves with its
 * releases, its place and its target stay).
 */
function anomalieDeLEntree(cle, x, y, avantParNom, strict) {
  if (!CLE_DE_PAQUET.test(cle)) return "une entrée du verrou n'est pas un paquet de node_modules";
  for (const entree of [x, y]) {
    if (entree === undefined) continue;
    if (!estUnObjet(entree)) return "une entrée du verrou n'a pas la forme attendue";
    if (typeof entree.version !== "string") return "une entrée du verrou n'a pas de version";
    if (entree.name !== undefined && typeof entree.name !== "string")
      return "une entrée du verrou n'a pas la forme attendue";
    // npm reads these as it pleases (« 1 », « "true" » and « {} » are a script, a flag): only a real boolean is read here.
    for (const champ of ["hasInstallScript", ...DRAPEAUX_DU_GRAPHE]) {
      if (entree[champ] !== undefined && typeof entree[champ] !== "boolean") {
        return "une entrée du verrou n'a pas la forme attendue";
      }
    }
    for (const champ of PLATEFORMES) {
      const liste = entree[champ];
      if (liste !== undefined && (!Array.isArray(liste) || liste.some((nom) => typeof nom !== "string"))) {
        return "une entrée du verrou n'a pas la forme attendue";
      }
    }
    const marques = entree.peerDependenciesMeta;
    if (marques !== undefined && (!estUnObjet(marques) || !Object.values(marques).every(estUnObjet))) {
      return "une entrée du verrou n'a pas la forme attendue";
    }
  }
  // The same key must keep the same package: a name that changes under a key, or a key that wears another name than its
  // place says, is how an archive of another package is fetched under a plain name.
  if (x !== undefined && y !== undefined && nomReel(cle, x) !== nomReel(cle, y)) {
    return "une entrée du verrou change de paquet sous la même clé";
  }
  if (y !== undefined && nomReel(cle, y) !== nomDuPaquet(cle)) {
    return "le nom réel d'une entrée du verrou n'est pas celui de sa place";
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
  if (Object.keys(y).some((champ) => !CHAMPS_CONNUS.has(champ))) return "une entrée du verrou a un champ inconnu";
  if (y.inBundle !== undefined && y.inBundle !== true) return "une entrée du verrou n'a pas la forme attendue";
  if (y.inBundle === true && x?.inBundle !== true) return "un paquet entre dans l'archive d'un autre paquet";
  if (y.inBundle === true) {
    // Inside another package's archive: it has no address and no hash of its own.
    if (y.resolved !== undefined || y.integrity !== undefined) return "un paquet embarqué porte une adresse";
  } else {
    if (typeof y.resolved !== "string" || !y.resolved.startsWith(REGISTRE_DE_NPM)) {
      return "un paquet ne vient pas du registre de npm";
    }
    if (typeof y.integrity !== "string" || !y.integrity.startsWith("sha512-"))
      return "un paquet n'a pas d'empreinte sha512";
    // The name that the lock file gives and the archive that it fetches must be one package, at the version that the entry
    // says: the address is exactly the registry's for that name and that version, never another version's or another
    // package's.
    if (nomDansLAdresse(y.resolved) !== nomReel(cle, y)) {
      return "le nom d'un paquet ne correspond pas à son archive";
    }
    if (y.resolved !== adresseDeLArchive(nomReel(cle, y), y.version)) {
      return "l'archive d'un paquet n'est pas celle de son nom et de sa version";
    }
  }
  // What it needs: every range that a new or a changed version writes is a plain one, or an alias of npm for a package that
  // the lock file holds, in a place (list and dependency name) where the package already wrote a range that is no plain one.
  if (x === undefined || x.version !== y.version) {
    const gardees = avantParNom.get(nomReel(cle, y))?.horsRegle ?? new Map();
    for (const champ of CHAMPS_DE_DEPENDANCES) {
      const liste = y[champ];
      if (liste === undefined) continue;
      if (!estUnObjet(liste) || Object.values(liste).some((valeur) => typeof valeur !== "string")) {
        return "les dépendances d'un paquet n'ont pas la forme attendue";
      }
      for (const [dependance, plage] of Object.entries(liste)) {
        if (!estUnIntervalleSimple(plage) && !estUnAliasConnu(plage, gardees.get(placeDeLaPlage(champ, dependance)))) {
          return "une dépendance d'un paquet n'est pas une version du registre";
        }
      }
    }
  }
  if (x === undefined) {
    // Added under this key: another copy of a package that the lock file held (a layout that moved) is plain, at a version
    // that it already had or that goes forward by a patch or a minor step from one of them, with what that one needs and
    // runs; a package of a name that it did not hold is not, and a copy that jumps to another major version is not either.
    const nom = nomReel(cle, y);
    const versions = avantParNom.get(nom)?.versions;
    if (versions === undefined) return "un paquet de plus entre dans le verrou";
    const rigide = strict(nom, y.dev === true);
    const origines = [...versions].filter(
      ([v]) => v === y.version || ["corrective", "mineure"].includes(genreDeMiseAJour(v, y.version, rigide)),
    );
    if (origines.length === 0) {
      const genres = [...versions.keys()].map((v) => genreDeMiseAJour(v, y.version, rigide));
      return genres.includes("majeure") ? RAISON_MAJEURE : "une version qui n'est pas une version simple";
    }
    if (!origines.some(([, liens]) => liens.some((ancien) => neAjouteRien(liensDe(y), ancien)))) {
      return "un paquet ajoute une dépendance ou une commande, ou change les paquets qu'il embarque";
    }
  } else if (x.version !== y.version && !neAjouteRien(liensDe(y), liensDe(x))) {
    return "un paquet ajoute une dépendance ou une commande, ou change les paquets qu'il embarque";
  }
  if (Boolean(y.hasInstallScript) && !x?.hasInstallScript) return "un paquet nouveau a un script d'installation";
  return null;
}

/**
 * The packages that a pull request changes in the lock file: `avant` and `apres` are the lock files as parsed (their
 * « packages »). One line for each entry that is not exactly the same before and after (every field counts, not the
 * version alone), added or removed ones included; `anomalie` says why a line is not a plain change (null when it is).
 * `nomReel`: the name of the package the entry holds (the key's, or the one the entry gives); `devSeul`: the entry is a
 * development-only one, before and after (the `dev` flag of the lock file).
 * `strict(nom, devSeul)`: is a new minor version below version 1 of that package a major one (see `genreDeMiseAJour`)?
 * Every package is judged so unless the caller says otherwise.
 */
export function changementsDuVerrou(avant, apres, strict = () => true) {
  const a = estUnObjet(avant?.packages) ? avant.packages : {};
  const b = estUnObjet(apres?.packages) ? apres.packages : {};
  const lignes = [];
  const avantParNom = versionsDuVerrou(a);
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
      nomReel: CLE_DE_PAQUET.test(cle) ? nomReel(cle, y ?? x) : null,
      devSeul: y?.dev === true && (x === undefined || x.dev === true),
      embarque: y?.inBundle === true,
      scriptAvant: Boolean(x?.hasInstallScript),
      scriptApres: Boolean(y?.hasInstallScript),
      anomalie: anomalieDeLEntree(cle, x, y, avantParNom, strict),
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
 * update that touches package.json and package-lock.json alone and whose every changed entry of the lock file is a plain
 * one (`anomalieDeLEntree`): a package of the registry, at the address of its name and version, with no new install
 * script, no package carried inside another's archive, no package of a new name, no dependency or command that the
 * version it replaces did not have (dropping one is plain), the same carried packages, the same platforms, the
 * same flags, no field that the lock file of this repository does not carry, and every range a plain one (or the alias of
 * npm that the package already wrote in that place, for the same package). `collecte`: it changes a package the collection
 * runs on.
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
  // A new minor version below version 1 is a breaking one, except for a package that only a development tool needs (`dev`
  // in the lock file, before and after) and that neither package.json nor the collection names: it follows semver. Any
  // package of the runtime, the optional ones too, stays strict.
  const directes = new Set(
    ["avant", "apres"].flatMap((cote) =>
      ["dependencies", "devDependencies"].flatMap((liste) => Object.keys(manifeste?.[cote]?.[liste] ?? {})),
    ),
  );
  const strict = (nom, devSeul) => directes.has(nom) || estPaquetDeLaCollecte(nom) || devSeul !== true;
  const lignes = changementsDuVerrou(verrou.avant, verrou.apres, strict);
  if (lignes.length === 0 || !lignes.some((l) => l.avant !== l.apres)) {
    return { ok: false, raison: "package-lock.json ne change aucun paquet" };
  }
  // Every changed entry must be a plain one, wherever it is in the file: one that is not makes the whole update refused.
  const anormale = lignes.find((l) => l.anomalie !== null);
  if (anormale !== undefined) {
    return anormale.anomalie === RAISON_MAJEURE
      ? { ok: false, raison: RAISON_MAJEURE, genre: "majeure" }
      : { ok: false, raison: anormale.anomalie };
  }
  let genre = "corrective";
  for (const l of lignes) {
    if (l.avant === null || l.apres === null || l.avant === l.apres) continue;
    const g = genreDeMiseAJour(l.avant, l.apres, strict(l.nomReel ?? l.nom ?? "", l.devSeul));
    if (g === "majeure") return { ok: false, raison: RAISON_MAJEURE, genre: "majeure" };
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

/** The two files of the packages. */
const FICHIERS_DES_PAQUETS = ["package.json", "package-lock.json"];
/** What else the workflow of the collection watches (collecte.yml, `paths`), and what its code runs with. */
const CHEMINS_DE_LA_COLLECTE_SEULE =
  /^(?:pipeline\/|referentiels\/|\.github\/workflows\/collecte\.yml$|(?:\.nvmrc|\.npmrc|tsconfig\.json)$)/;

/**
 * Does a pull request ask for a trial of the collection? Yes when it changes the collection itself; for the two files of
 * the packages alone, only when they change a package that the collection runs on, or more than lists of dependencies (a
 * script, a setting, an override, the format of the lock file). The planned merge asks for a trial of the first kind of
 * update only (`examinerMiseAJour`, `collecte`), and what it asks for is always asked for here. What cannot be read asks
 * for one: a trial too many, never one too few. `fichiers`, `manifeste`, `verrou`: as for `examinerMiseAJour`.
 */
export function demandeUnEssai({ fichiers, manifeste, verrou }) {
  if (!Array.isArray(fichiers) || !fichiers.some((f) => FICHIERS_DES_PAQUETS.includes(f))) return true;
  if (fichiers.some((f) => CHEMINS_DE_LA_COLLECTE_SEULE.test(f))) return true;
  if (![manifeste?.avant, manifeste?.apres].every(estUnObjet)) return true;
  if (![verrou?.avant?.packages, verrou?.apres?.packages].every(estUnObjet)) return true;
  if (reste(manifeste.avant) !== reste(manifeste.apres)) return true;
  if (texte({ ...verrou.avant, packages: undefined }) !== texte({ ...verrou.apres, packages: undefined })) return true;
  return changementsDuVerrou(verrou.avant, verrou.apres).some((l) =>
    [l.nom, l.nomLu, l.nomReel, nomDansLAdresse(l.resolu)].some((nom) => nom !== null && estPaquetDeLaCollecte(nom)),
  );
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
 * « absent », « perime » (older than the last change of what the collection runs on), « en-cours », « vert », « echec » (a job failed: run again what failed), « expire », « partiel »,
 * « illisible » (the run is good, its report could not be downloaded: only the reading is tried again at the next
 * turn, no trial is run again for it), « rouge » (the run must be made again whole, the artifact deleted first when
 * there is one). `run`: the run, or null; `jobs`: its jobs of the latest attempt; `artefact`: the artifact « collecte »
 * of the run, or null; `lecture`: what the artifact holds, { rapport, resume }, or null when it could not be
 * downloaded; `maintenant`: the moment of the turn (a report unreadable for too long is read as red).
 * The artifact is on the state of a run that failed too: a run made again, whole or only what failed, uploads it once
 * more, and its name would refuse a second upload.
 */
export function etatDeLEssai({ run, jobs, artefact, lecture, maintenant, changementDeLaCollecte }) {
  if (run === null || run === undefined) return { etat: "absent" };
  const base = { id: run.id, tentative: run.run_attempt ?? 1 };
  // A trial proves what it ran on: main as it was when the trial began (its merge commit is fixed then, and a run made
  // again keeps it). A commit of main that touched what the collection runs on since then (`changementDeLaCollecte`: the
  // date of the latest, ISO; null when none ever did) makes it older than the main that a merge would change: it proves
  // nothing about it, whatever it says, and it is not run again (a new run would be made on the same old merge). A date
  // that is missing or cannot be read is no proof either. Only a new commit of the bot, which a rebase brings, makes a
  // trial that is current.
  const faitLe = instant(run.created_at);
  const changement =
    changementDeLaCollecte === undefined
      ? Number.NaN
      : changementDeLaCollecte === null
        ? 0
        : instant(changementDeLaCollecte);
  if (!(faitLe > changement)) return { ...base, etat: "perime" };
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
  return { ...avec, etat: "vert", fin: typeof run.updated_at === "string" ? run.updated_at : null };
}

/** Whole days from `creee` to `maintenant`; null when the date is missing or unreadable (nothing is closed on it). */
const joursDepuis = (creee, maintenant) =>
  instant(creee) === 0 || Number.isNaN(instant(creee))
    ? null
    : Math.floor((maintenant.getTime() - instant(creee)) / JOUR_MS);

/**
 * Does an update fix an advisory? `avant`, `apres`: the advisories of GitHub's database (`advisories?ecosystem=npm&affects=…`)
 * that touch the versions that the update replaces, and those that it brings. It does when one advisory that is not withdrawn
 * touched the old versions and touches none of the new ones. Read from structured data, never from the text of the pull
 * request.
 */
export function corrigeUnAvis(avant, apres) {
  const identifiants = (liste) =>
    new Set(
      (Array.isArray(liste) ? liste : [])
        .filter(
          (a) =>
            typeof a?.ghsa_id === "string" &&
            /^GHSA(-[2-9cfghjmpqrvwx]{4}){3}$/.test(a.ghsa_id) &&
            (a.withdrawn_at === null || a.withdrawn_at === undefined),
        )
        .map((a) => a.ghsa_id),
    );
  const encore = identifiants(apres);
  return [...identifiants(avant)].some((id) => !encore.has(id));
}

/**
 * The plan of a turn: what to merge (one pull request at most), what to run again, what to close. `donnees`:
 * - `maintenant`, `jourPublie` (the date of the published day, or null), `collectesEnCours` (the day's collections
 *   running or waiting, trials left out);
 * - `essais`: { enCours: the trials running or waiting, derniereFin: the end of the latest one (ISO), or null };
 * - `derniereFusion`: { lue: was the list of the closed pull requests read, le: when the latest pull request of
 *   Dependabot was merged (ISO), or null when none was in the page that was read }; missing or not read: nothing is merged;
 * - `lues` (how many pull requests were read: { ouvertes, dependabot }) and `avertissements` (what could not be read) are
 *   passed to the summary as they come;
 * - `prs`: for each open pull request of Dependabot into main, from this repository: { numero, sha, creee,
 *   ecosysteme (« npm », « actions » or « autre »), fusionAuto, mergeable (true, false or null), maj (examinerMiseAJour,
 *   or null), securite (it fixes an advisory), controles (etatDesControles), relancesControles (ids), essai (etatDeLEssai,
 *   or null) }.
 * Returns { fusionner: [{ numero, sha, collecte, securite }] (`collecte`: it touches the collection, or is not known not
 * to, so its trial is asked for; every merge waits for the window, a security update that touches nothing of the collection aside; `securite`: its merge starts the deployment), relancer: [{ id, mode: « echecs » | « tout », artefact }], fermer: [{ numero, jours }], desarmer: [numero]
 * (every pull request whose GitHub automatic merge is on, except the one that this turn merges itself), notes: [text] }. Each `notes` line is public: numbers and states only, never a title or a text.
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

  // A merge moves the lock file under every other pull request, and a trial is made on one lock file: while an update of
  // what the collection runs on holds a trial that is running, or green for less than two days, and is otherwise ready, the
  // updates that touch nothing of it are not merged first (they would make that trial older than main, and it would be
  // made again). Never a security update (it waits for nobody). A green trial that ended long ago, or whose end is not
  // known, holds nothing: it missed its window and is stale, or proves nothing.
  const essaiRetenu = (essai) => {
    if (essai?.etat === "en-cours") return true;
    if (essai?.etat !== "vert") return false;
    const fin = instant(essai.fin);
    return fin > 0 && maintenant.getTime() - fin < ESSAI_RETENU_HEURES * HEURE_MS;
  };
  const collecteEnAttente = ordre.some((p) => {
    const age = joursDepuis(p.creee, maintenant);
    return (
      p.ecosysteme === "npm" &&
      !(age !== null && age >= FERMETURE_JOURS) &&
      p.maj?.ok === true &&
      p.maj.collecte !== false &&
      p.controles.rouges.length === 0 &&
      p.controles.verts &&
      p.mergeable !== false &&
      essaiRetenu(p.essai)
    );
  });
  // The latest merge of Dependabot, a day ago at least (one production a day): one that cannot be read, or whose date is no
  // date, holds every merge. A security update waits for neither.
  const derniere = donnees.derniereFusion;
  const dateDeLaDerniere = derniere?.le === null || derniere?.le === undefined ? null : instant(derniere.le);
  const attenteDeFusion =
    derniere?.lue !== true || (dateDeLaDerniere !== null && !(dateDeLaDerniere > 0))
      ? "la date de la dernière fusion de Dependabot ne se lit pas : aucune fusion"
      : dateDeLaDerniere !== null && maintenant.getTime() - dateDeLaDerniere < PAUSE_ENTRE_FUSIONS_HEURES * HEURE_MS
        ? `la dernière fusion de Dependabot date de moins de ${PAUSE_ENTRE_FUSIONS_HEURES} heures : la fusion attend (une mise en production par jour)`
        : null;
  // Have the checks of a pull request been green for two hours? (A security update waits as long as the others. An end
  // date that cannot be read is no proof of that long.)
  const verteDepuisDeuxHeures = (p) => {
    const verts = instant(p.controles.vertDepuis);
    return verts > 0 && maintenant.getTime() - verts >= ATTENTE_AVANT_RATTRAPAGE_HEURES * HEURE_MS;
  };

  for (const pr of ordre) {
    // GitHub's automatic merge merges as soon as the checks are green, with no trial and at any hour, from the names a
    // pull request announces and not from its lock file: nothing arms it any more, and every pull request that has it on
    // (armed before, or by hand) is disarmed, whatever the plan thinks of it, unless this turn merges it itself (below,
    // once the merges of the turn are known). The merge made here, tied to the exact head that was read, is the only way
    // to main. Reading nothing of the pull request, or failing to, changes nothing of that.
    if (pr.fusionAuto === true) aDesarmer.push(pr);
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
    if (pr.maj.collecte === false) {
      // Nothing of the collection (only a report that says so, never one that does not say): merged here, in the window of
      // every merge (a security update takes no wait), once its checks have been green for two hours, and once nothing that
      // touches the collection holds a trial that this merge would make older than main.
      if (!verteDepuisDeuxHeures(pr))
        note(
          pr,
          "contrôles verts depuis moins de deux heures ou date de fin illisible : la fusion attend le tour suivant",
        );
      else if (!fenetre && pr.securite !== true)
        note(pr, "contrôles verts ; la fusion attend 12:00 UTC (jamais de 01:30 à 12:00)");
      else if (collecteEnAttente && pr.securite !== true)
        note(
          pr,
          "une mise à jour de ce que la collecte utilise a un essai en cours, ou vert depuis moins de deux jours : cette fusion attend qu'elle soit passée",
        );
      else if (attenteDeFusion !== null && pr.securite !== true) note(pr, attenteDeFusion);
      else if (plan.fusionner.length === 0) {
        plan.fusionner.push({ numero: pr.numero, sha: pr.sha, collecte: false, securite: pr.securite === true });
        note(pr, "contrôles verts depuis plus de deux heures : fusionnée");
      }
      continue;
    }
    // It touches what the collection runs on: a real trial of this exact version, then the window and the day.
    const essai = pr.essai ?? { etat: "absent" };
    if (essai.etat === "vert") {
      if (!fenetre) note(pr, "essai vert ; la fusion attend 12:00 UTC (jamais de 01:30 à 12:00)");
      else if (!publie) note(pr, `essai vert ; la fusion attend la publication du ${attendu}`);
      else if (collectesEnCours > 0) note(pr, "essai vert ; une collecte du jour tourne ou attend");
      else if (!verteDepuisDeuxHeures(pr))
        note(
          pr,
          "essai vert ; contrôles verts depuis moins de deux heures ou date de fin illisible : la fusion attend le tour suivant",
        );
      else if (attenteDeFusion !== null && pr.securite !== true) note(pr, `essai vert ; ${attenteDeFusion}`);
      else if (plan.fusionner.length === 0) {
        plan.fusionner.push({ numero: pr.numero, sha: pr.sha, collecte: true, securite: pr.securite === true });
        note(pr, "essai vert et contrôles verts : fusionnée");
      } else note(pr, "essai vert ; une autre fusion passe avant, au prochain tour");
      continue;
    }
    if (essai.etat === "absent") {
      note(pr, "aucun essai de la collecte pour cette version");
    } else if (essai.etat === "en-cours") {
      note(pr, "essai en cours");
    } else if (essai.etat === "perime") {
      note(
        pr,
        "l'essai est plus ancien que le dernier changement de ce que la collecte utilise sur main : il ne prouve plus rien, et le refaire ne change rien ; un nouveau commit de Dependabot en apporte un à jour, sinon la PR est fermée à 60 jours",
      );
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
