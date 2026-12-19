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
/** The sentence of a trial that stopped at its deadline, in its summary (pipeline/cli/collecter.ts): not a full proof. */
export const PHRASE_ESSAI_PARTIEL = "**Essai partiel**";
/** A trial is run at most this many times for one version of a pull request (the first attempt included). */
export const TENTATIVES_MAX = 4;
/** Two trials are an hour apart at least, from the end of the first (the collection's politeness to the servers). */
export const PAUSE_ENTRE_ESSAIS_MINUTES = 60;
/** A pull request of Dependabot open this long is closed: GitHub pauses Dependabot after 90 days of an untouched one. */
export const FERMETURE_JOURS = 60;
/** An update that needs no trial, whose checks are green but whose automatic merge is off, waits this long, then is merged. */
export const ATTENTE_AVANT_RATTRAPAGE_HEURES = 2;
/** What a merge that touches the collection may do: from 12:00 UTC to 01:30 UTC, never from 02:00 to 12:00 (the rule 0.5). */
const DEBUT_DE_LA_FENETRE_MINUTES = 12 * 60;
const FIN_DE_LA_FENETRE_MINUTES = 90;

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
 * version that is no release, a step backwards, no step at all: never merged alone).
 */
export function genreDeMiseAJour(avant, apres) {
  const a = lireVersion(avant);
  const b = lireVersion(apres);
  if (a === null || b === null) return "inconnu";
  if (b.majeure !== a.majeure) return b.majeure > a.majeure ? "majeure" : "inconnu";
  if (b.mineure !== a.mineure) return b.mineure > a.mineure ? "mineure" : "inconnu";
  if (b.corrective !== a.corrective) return b.corrective > a.corrective ? "corrective" : "inconnu";
  return "inconnu";
}

/**
 * The packages that a pull request changes in the lock file: `avant` and `apres` are the lock files as parsed (their
 * « packages »). One line per package whose version or integrity differs, or that is added or removed.
 */
export function changementsDuVerrou(avant, apres) {
  const a = avant?.packages ?? {};
  const b = apres?.packages ?? {};
  const lignes = [];
  for (const cle of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (cle === "") continue;
    const nom = nomDuPaquet(cle);
    if (nom === null) continue;
    const x = a[cle];
    const y = b[cle];
    if (x !== undefined && y !== undefined && x.version === y.version && x.integrity === y.integrity) continue;
    lignes.push({
      cle,
      nom,
      avant: x?.version ?? null,
      apres: y?.version ?? null,
      resolu: y?.resolved ?? null,
      nomLu: typeof y?.name === "string" ? y.name : typeof x?.name === "string" ? x.name : null,
      embarque: y?.inBundle === true,
      scriptAvant: x?.hasInstallScript === true,
      scriptApres: y?.hasInstallScript === true,
    });
  }
  return lignes;
}

/** A manifest without its two lists of dependencies, as one text whose keys are in order. */
function reste(manifeste) {
  const copie = { ...manifeste };
  delete copie.dependencies;
  delete copie.devDependencies;
  const trier = (valeur) =>
    Array.isArray(valeur)
      ? valeur.map(trier)
      : valeur !== null && typeof valeur === "object"
        ? Object.fromEntries(
            Object.keys(valeur)
              .sort()
              .map((k) => [k, trier(valeur[k])]),
          )
        : valeur;
  return JSON.stringify(trier(copie));
}

/**
 * Does package.json change the versions of its dependencies and nothing else (no script, no setting, no dependency
 * added or removed, every new version an exact one)? `avant`, `apres`: the manifests as parsed.
 */
export function manifesteSeulementMisAJour(avant, apres) {
  if (reste(avant) !== reste(apres)) return { ok: false, raison: "package.json change autre chose que des versions" };
  for (const liste of ["dependencies", "devDependencies"]) {
    const a = avant[liste] ?? {};
    const b = apres[liste] ?? {};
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
  if (verrou.avant?.lockfileVersion !== verrou.apres?.lockfileVersion) {
    return { ok: false, raison: "le format de package-lock.json change" };
  }
  const manifestes = manifesteSeulementMisAJour(manifeste.avant, manifeste.apres);
  if (!manifestes.ok) return manifestes;
  const lignes = changementsDuVerrou(verrou.avant, verrou.apres);
  if (lignes.length === 0) return { ok: false, raison: "package-lock.json ne change aucun paquet" };
  let genre = "corrective";
  for (const l of lignes) {
    if (l.apres !== null) {
      if (!l.embarque && !(typeof l.resolu === "string" && l.resolu.startsWith("https://registry.npmjs.org/"))) {
        return { ok: false, raison: "un paquet ne vient pas du registre de npm" };
      }
      // The name that the lock file gives and the archive that it fetches must be one package (an alias says its real
      // name in « name »): a key that wears another package's name, or an archive of another package, is never merged.
      if (!l.embarque && nomDansLAdresse(l.resolu) !== (l.nomLu ?? l.nom)) {
        return { ok: false, raison: "le nom d'un paquet ne correspond pas à son archive" };
      }
      if (l.scriptApres && !l.scriptAvant) return { ok: false, raison: "un paquet nouveau a un script d'installation" };
    }
    if (l.avant === null || l.apres === null) continue;
    const g = genreDeMiseAJour(l.avant, l.apres);
    if (g === "majeure") return { ok: false, raison: "une version majeure", genre: "majeure" };
    if (g === "inconnu") return { ok: false, raison: "une version qui n'est pas une version simple" };
    if (g === "mineure") genre = "mineure";
  }
  return {
    ok: true,
    genre,
    collecte: lignes.some((l) => estPaquetDeLaCollecte(l.nom) || (l.nomLu !== null && estPaquetDeLaCollecte(l.nomLu))),
  };
}

/**
 * The state of the checks that main requires, for one commit: `controles` are its check runs. A check run of another
 * app, or of another name, never counts; of several runs of the same name (a re-run), the latest counts.
 * `verts`: all of them ended well, at `vertDepuis` (the latest end).
 */
export function etatDesControles(controles) {
  const rouges = [];
  const attente = [];
  let vertDepuis = 0;
  for (const nom of CONTROLES_EXIGES) {
    const dernier = controles
      .filter((c) => c.name === nom && c.app?.id === ID_APPLICATION_ACTIONS)
      .sort((x, y) => instant(y.started_at) - instant(x.started_at) || y.id - x.id)[0];
    if (dernier === undefined || dernier.status !== "completed") {
      attente.push(nom);
    } else if (dernier.conclusion !== "success") {
      rouges.push(nom);
    } else {
      vertDepuis = Math.max(vertDepuis, instant(dernier.completed_at));
    }
  }
  const verts = rouges.length === 0 && attente.length === 0;
  return { verts, rouges, attente, vertDepuis: verts && vertDepuis > 0 ? new Date(vertDepuis).toISOString() : null };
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
 * « rouge » (the run must be made again whole, the artifact deleted first when there is one). `run`: the run, or null;
 * `jobs`: its jobs of the latest attempt; `artefact`: the artifact « collecte » of the run, or null; `lecture`: what the
 * artifact holds, { rapport, resume }, or null when it could not be read.
 */
export function etatDeLEssai({ run, jobs, artefact, lecture }) {
  if (run === null || run === undefined) return { etat: "absent" };
  const base = { id: run.id, tentative: run.run_attempt ?? 1 };
  if (run.status !== "completed") return { ...base, etat: "en-cours" };
  if (run.conclusion !== "success") return { ...base, etat: "echec" };
  const reussis = new Set((jobs ?? []).filter((j) => j.conclusion === "success").map((j) => j.name));
  if (!TRAVAUX_DE_L_ESSAI.every((nom) => reussis.has(nom))) {
    // A run that ended well without measuring (a job skipped): never a proof.
    return { ...base, etat: "partiel", artefact: artefact === null || artefact?.expired ? null : artefact.id };
  }
  if (artefact === null || artefact === undefined || artefact.expired) return { ...base, etat: "expire" };
  const avec = { ...base, artefact: artefact.id };
  const rapport = lecture?.rapport;
  if (!Array.isArray(rapport?.gardes) || rapport.gardes.length === 0 || typeof lecture?.resume !== "string") {
    return { ...avec, etat: "rouge", raison: "le rapport de l'essai ne se lit pas" };
  }
  const rouges = rapport.gardes.filter((g) => g?.ok !== true && !GARDES_SANS_OBJET_A_L_ESSAI.includes(g?.nom));
  if (rouges.length > 0) return { ...avec, etat: "rouge", raison: "un garde-fou de l'essai est rouge" };
  if (lecture.resume.includes(PHRASE_ESSAI_PARTIEL)) return { ...avec, etat: "partiel" };
  return { ...avec, etat: "vert" };
}

/** Whole days from `creee` to `maintenant`. */
const joursDepuis = (creee, maintenant) => Math.floor((maintenant.getTime() - instant(creee)) / JOUR_MS);

/**
 * The plan of a turn: what to merge (one pull request at most), what to run again, what to close. `donnees`:
 * - `maintenant`, `jourPublie` (the date of the published day, or null), `collectesEnCours` (the day's collections
 *   running or waiting, trials left out);
 * - `essais`: { enCours: the trials running or waiting, derniereFin: the end of the latest one (ISO), or null };
 * - `prs`: for each open pull request of Dependabot into main, from this repository: { numero, sha, creee,
 *   ecosysteme (« npm », « actions » or « autre »), fusionAuto, mergeable (true, false or null), maj (examinerMiseAJour,
 *   or null), controles (etatDesControles), relancesControles (ids), essai (etatDeLEssai, or null) }.
 * Returns { fusionner: [{ numero, sha }], relancer: [{ id, mode: « echecs » | « tout », artefact }], fermer: [{ numero,
 * jours }], notes: [text] }. Each `notes` line is public: numbers and states only, never a title or a text.
 */
export function decider(donnees) {
  const { maintenant, jourPublie, collectesEnCours, essais, prs } = donnees;
  const plan = { fusionner: [], relancer: [], fermer: [], notes: [] };
  const note = (pr, texte) => plan.notes.push(`n° ${pr.numero} : ${texte}`);
  const fenetre = dansLaFenetreDeFusion(maintenant);
  const publie = jourPublie !== null && jourPublie >= jourAttendu(maintenant);
  const attendu = jourAttendu(maintenant);
  const pauseFinie =
    essais.derniereFin === null ||
    maintenant.getTime() - instant(essais.derniereFin) >= PAUSE_ENTRE_ESSAIS_MINUTES * MINUTE_MS;
  const essaiPossible = creneauEssaiLibre(maintenant, collectesEnCours) && essais.enCours === 0 && pauseFinie;
  let aRelancer = null;
  const ordre = [...prs].sort((x, y) => instant(x.creee) - instant(y.creee) || x.numero - y.numero);

  for (const pr of ordre) {
    const age = joursDepuis(pr.creee, maintenant);
    if (age >= FERMETURE_JOURS) {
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
    if (pr.maj.collecte !== true) {
      // Nothing of the collection: GitHub's automatic merge does it when the checks are green. One that stays unarmed
      // for hours (the workflow that arms it failed) is merged here.
      const verts = instant(pr.controles.vertDepuis);
      if (pr.fusionAuto) note(pr, "contrôles verts, la fusion automatique de GitHub la fait");
      else if (maintenant.getTime() - verts < ATTENTE_AVANT_RATTRAPAGE_HEURES * HEURE_MS)
        note(pr, "contrôles verts, la fusion automatique va la faire");
      else if (plan.fusionner.length === 0) {
        plan.fusionner.push({ numero: pr.numero, sha: pr.sha });
        note(pr, "contrôles verts sans fusion automatique : fusionnée");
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
        plan.fusionner.push({ numero: pr.numero, sha: pr.sha });
        note(pr, "essai vert et contrôles verts : fusionnée");
      } else note(pr, "essai vert ; une autre fusion passe avant, au prochain tour");
      continue;
    }
    if (essai.etat === "absent") {
      note(pr, "aucun essai de la collecte pour cette version");
    } else if (essai.etat === "en-cours") {
      note(pr, "essai en cours");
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

  // One trial at a time, never when a merge is planned (the merge moves main: a trial begun now would be made on the
  // old one and the pull requests that follow get rebased).
  if (aRelancer !== null) {
    const { pr, essai } = aRelancer;
    if (plan.fusionner.length > 0) {
      note(pr, `essai à refaire (${essai.etat}) : après la fusion de ce tour, au prochain`);
    } else if (essai.etat === "echec") {
      plan.relancer.push({ id: essai.id, mode: "echecs", artefact: null });
      note(pr, `essai relancé (tentative ${essai.tentative + 1}) : ce qui a échoué`);
    } else {
      plan.relancer.push({ id: essai.id, mode: "tout", artefact: essai.artefact ?? null });
      note(pr, `essai refait en entier (${essai.etat}, tentative ${essai.tentative + 1})`);
    }
  }
  return plan;
}
