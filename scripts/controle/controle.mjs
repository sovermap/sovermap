// The daily and monthly checks:
//   node scripts/controle/controle.mjs quotidien   the scheduled workflows enabled again, Dependabot's pull requests (the
//                                                    ones open for too long are closed), the certificates and the expiry
//                                                    of the domain, a production paused by Vercel, a deployment that has
//                                                    failed for a week, the size of the repository, the Actions cache
//                                                    (emptied each day of CodeQL's old databases and of the
//                                                    collection's old days, of npm's caches over 70 %), the security advisories of Next.js
//                                                    and React;
//   node scripts/controle/controle.mjs mensuel     the scheduled workflows enabled again, the deadlines (the token that
//                                                    deploys the site among them, its end written down), security.txt (and
//                                                    a deployment when the last one is too old), the major versions
//                                                    waiting, the size of the repository, the month's archive, the runs in
//                                                    red; what is left goes in one issue;
//   node scripts/controle/controle.mjs entretien   the scheduled workflows enabled again, alone (each collection, and
//                                                    the freshness check every 6 hours);
//   node scripts/controle/controle.mjs production  the outcome of a run of probe:prod (CODE, its exit code, and
//                                                    LIGNES, its lines): red opens TITRES.production, green closes it;
//   node scripts/controle/controle.mjs pages       the twenty key pages, read as a search engine reads them (closed two
//                                                    days in a row, the site is deployed again, once; closed still, an
//                                                    issue);
//   node scripts/controle/controle.mjs deploiement  the deployment's outcome (RESULTAT): a failure opens its issue, a success closes it;
//   node scripts/controle/controle.mjs poids       what the deployment weighs (POIDS, read in its build's log; POIDS_LU,
//                                                    whether that log was read): past the budget, an issue.
// Each problem opens an issue of a fixed title (scripts/controle/regles.mjs), or comments the one already open; an issue
// whose problem is gone is closed. What the robot can repair, it repairs, and the issue says what it did. An e-mail goes
// only for what the maintainer alone can do (the domain's renewal that failed, a project paused by Vercel, a deployment that
// has failed for a week, a token to make again): this script writes its subject and body to GITHUB_OUTPUT, and the workflow calls the alert workflow
// (.github/workflows/alerte.yml). An issue is commented every day while its problem lasts, but its e-mail goes once,
// then again each Monday: a condition that lasts is never forgotten, and never sent every day. A service that does not
// answer (a time limit of 20 seconds, one more try) ends the run in red: nothing stays silent.
// Plain Node.js, without any dependency and without `npm ci`: GITHUB_TOKEN never meets a package. It prints counts and
// titles, never an answer's body. The production's answers come from our own site only.
// Environment: GH_TOKEN, REPO (owner/name), ORIGINE (the production's origin), DOMAINES (hosts whose certificates are
// read), ESSAI_REACTIVATION (a workflow file: disabled on purpose, then enabled again, to prove the enabling), RUN,
// VERCEL_JETON_FIN (the Actions variable, plain text: `aucune` or a date AAAA-MM-JJ, to replace the end of the token that
// deploys the site written in echeances.json; the monthly check only), and for « pages » only: PORTE (the door's state),
// SUIVI_DES_PAGES (the key pages found closed at the last check, a line of JSON; today's go out as the step's output
// « suivi ») and PAUSE_ENTRE_PAGES_MS (one second by default; the tests alone set it).
import { appendFileSync, readFileSync } from "node:fs";
import tls from "node:tls";
import {
  alertesDependabot,
  alertesEcheances,
  alertesSecurite,
  BASES_CODEQL,
  basesCodeqlASupprimer,
  cachesDeCollecteASupprimer,
  cachesNpmASupprimer,
  cachesAVider,
  CADENCE_MENSUELLE_JOURS,
  certificatAlerte,
  dateFr,
  decisionEntretien,
  dependabotAFermer,
  echeanceDuTitulaire,
  essaiReporte,
  deploiementBloque,
  DEPLOIEMENT_BLOQUE_JOURS,
  ENTRETIENS_SANS_ALERTE,
  deploiementTropAncien,
  expirationRdap,
  gigaoctets,
  finDuJetonVercel,
  JETON_VERCEL_ID,
  LIMITE_CACHE_OCTETS,
  LIMITE_DEPOT_OCTETS,
  niveauDomaine,
  niveauQuota,
  majeuresEnAttente,
  moisArchive,
  PAQUETS_SECURITE,
  paquetsSurveilles,
  pauseVercel,
  SEUIL_CACHE_OCTETS,
  sourcesPerdues,
  TITRES,
  versionServie,
  WORKFLOWS_PLANIFIES,
  workflowsEnEchec,
  workflowsFragiles,
} from "./regles.mjs";

const MODE = process.argv[2];
const JETON = process.env.GH_TOKEN ?? "";
const DEPOT = process.env.REPO ?? "";
const ORIGINE = (process.env.ORIGINE ?? "https://sovermap.com").replace(/\/$/, "");
// None until the domain is served by Vercel (the variable DOMAINES_CERTIFICATS): no certificate to read.
const DOMAINES = (process.env.DOMAINES ?? "").split(/\s+/).filter(Boolean);
const ESSAI = (process.env.ESSAI_REACTIVATION ?? "").trim();
const RUN = process.env.RUN ?? "?";
/** The workflow of the run, by its name (run numbers belong to each workflow): « Collecte », « Fraîcheur »… */
const WORKFLOW = (process.env.WORKFLOW ?? "").trim() || "Contrôle";
const maintenant = new Date();
/** The agent of the checks that read a public service of the outside (never the sites measured). */
const AGENT = `Sovermap-bot/${JSON.parse(readFileSync("package.json", "utf8")).version} (+https://sovermap.com/methode)`;
/** The registry's public answer for the domain (RDAP, no account). */
const RDAP_DOMAINE = "https://rdap.verisign.com/com/v1/domain/sovermap.com";
/** The time limit of each read of a service of the outside, and the wait before its second try. */
const DELAI_MS = 20_000;
const PAUSE_ESSAI_MS = 1000;
/** Monday (UTC): the day a condition that lasts is said again by e-mail. */
const LUNDI = maintenant.getUTCDay() === 1;

if (!["quotidien", "mensuel", "entretien", "production", "pages", "deploiement", "poids"].includes(MODE ?? "")) {
  throw new Error("mode attendu : quotidien, mensuel, entretien, production, pages, deploiement ou poids");
}
if (JETON === "" || !/^[\w.-]+\/[\w.-]+$/.test(DEPOT)) throw new Error("GH_TOKEN et REPO sont exigés");
if (ESSAI !== "" && !WORKFLOWS_PLANIFIES.includes(ESSAI)) throw new Error("ESSAI_REACTIVATION : un workflow planifié");

class ErreurApi extends Error {
  constructor(statut, chemin) {
    super(`HTTP ${statut} sur ${chemin.split("?")[0]}`);
    this.statut = statut;
  }
}

/** One call to GitHub's REST API; the answer's JSON, null for « 204 No Content ». */
async function api(chemin, { methode = "GET", corps } = {}) {
  const reponse = await fetch(`https://api.github.com/${chemin}`, {
    method: methode,
    headers: {
      Authorization: `Bearer ${JETON}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "sovermap-controle",
      ...(corps === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
  if (!reponse.ok) throw new ErreurApi(reponse.status, chemin);
  const texte = await reponse.text();
  return texte === "" ? null : JSON.parse(texte);
}

/**
 * One read of a service of the outside, with a time limit: a hang never holds the run until its own limit. With
 * `reprise`, a network error, a time limit, a 429 or a 5xx is tried once more after a pause; the last failure is thrown
 * (its message, never an answer's body), so that the check ends in red. Any other answer is returned to the caller.
 */
async function lire(adresse, init = {}, { reprise = false } = {}) {
  let echec = new Error("aucune réponse");
  for (let essai = 1; essai <= (reprise ? 2 : 1); essai += 1) {
    try {
      const reponse = await fetch(adresse, { ...init, signal: AbortSignal.timeout(DELAI_MS) });
      if (!reprise || (reponse.status !== 429 && reponse.status < 500)) return reponse;
      echec = new Error(`HTTP ${reponse.status}`);
    } catch (erreur) {
      echec = new Error(
        erreur instanceof Error && erreur.name === "TimeoutError" ? "délai dépassé" : "service injoignable",
      );
    }
    if (essai === 1 && reprise) await new Promise((fin) => setTimeout(fin, PAUSE_ESSAI_MS));
  }
  throw echec;
}

const resume = [];
const nouvelles = [];
const note = (ligne) => {
  resume.push(ligne);
  console.log(ligne);
};

/** The identity of GITHUB_TOKEN: every issue of our workflows is opened by it, never by a visitor. */
const NOS_WORKFLOWS = "github-actions[bot]";
/** The robot's own issues (its trials, closed after them): never counted as a visitor's. */
const ROBOT = "sovermap[bot]";

/** Every page of a list of the API (100 a page, 20 pages at most). */
async function toutesLesPages(chemin) {
  const tout = [];
  for (let page = 1; page <= 20; page += 1) {
    const lot = await api(`${chemin}${chemin.includes("?") ? "&" : "?"}per_page=100&page=${page}`);
    tout.push(...lot);
    if (lot.length < 100) break;
  }
  return tout;
}

/** The open issues of the repository (never a pull request), every page of them. */
async function issuesOuvertes() {
  return (await toutesLesPages(`repos/${DEPOT}/issues?state=open`)).filter((i) => i.pull_request === undefined);
}

/**
 * The open issue of this exact title opened by our workflows, or null. Anyone may open an issue: one of the same title
 * by a visitor never silences an alert, and is never commented nor closed here (the automated security review).
 */
async function issueOuverte(titre) {
  const nos = await toutesLesPages(`repos/${DEPOT}/issues?state=open&creator=${encodeURIComponent(NOS_WORKFLOWS)}`);
  return nos.find((i) => i.pull_request === undefined && i.title === titre && i.user?.login === NOS_WORKFLOWS) ?? null;
}

/** The text of our last word on an issue: its last comment by our workflows (the last page of them), else its body. */
async function dernierMot(issue) {
  const derniere = Math.max(1, Math.ceil(Number(issue.comments ?? 0) / 100));
  const commentaires = await api(`repos/${DEPOT}/issues/${issue.number}/comments?per_page=100&page=${derniere}`);
  const nos = commentaires.filter((c) => c.user?.login === NOS_WORKFLOWS);
  return String((nos.at(-1) ?? issue).body ?? "");
}

/**
 * Locks a new issue of our workflows: only the repository's collaborators may comment it, never a visitor whose words
 * would then sit beside the robot's. A lock that fails is said, never an alarm.
 */
async function verrouiller(numero) {
  // Twice at most: a lock that fails leaves the issue open to anyone's words; the run then ends in red.
  for (let essai = 1; essai <= 2; essai++) {
    try {
      await api(`repos/${DEPOT}/issues/${numero}/lock`, { methode: "PUT", corps: { lock_reason: "resolved" } });
      return;
    } catch {
      if (essai === 2) {
        note(`issue n° ${numero} : verrou impossible, elle reste ouverte aux mots de chacun`);
        process.exitCode = 1;
      }
    }
  }
}

/**
 * Our word on one of our issues. They are locked, and an app cannot comment a locked issue (GitHub's answer, community
 * discussion 25230): it is unlocked for the comment, then locked again, whatever happened.
 */
async function commenter(issue, texte) {
  if (issue.locked === true) {
    try {
      await api(`repos/${DEPOT}/issues/${issue.number}/lock`, { methode: "DELETE" });
    } catch {
      note(`issue n° ${issue.number} : déverrouillage impossible`);
    }
  }
  try {
    await api(`repos/${DEPOT}/issues/${issue.number}/comments`, { methode: "POST", corps: { body: texte } });
  } finally {
    await verrouiller(issue.number);
  }
}

/**
 * Opens the issue, or comments the one already open. With `courriel` (only what the maintainer alone can do), an e-mail goes
 * with a new issue, and with a comment that says something new (another problem than the last one said): never the same
 * alert twice in a row. With `rappel` too (the Mondays, LUNDI), the e-mail goes again while the problem lasts: a
 * condition that only a person can mend is never forgotten, and never sent every day. Without `courriel`, the issue is
 * the whole alert.
 */
async function signaler(titre, lignes, { courriel = false, rappel = false } = {}) {
  const pied = `Exécution n° ${RUN} (Actions › ${WORKFLOW}).`;
  const probleme = lignes.join("\n");
  const corps = `${probleme}\n\n${pied}`;
  const ouverte = await issueOuverte(titre);
  if (ouverte !== null) {
    const nouveau = !(await dernierMot(ouverte)).startsWith(probleme);
    await commenter(ouverte, corps);
    note(
      `issue n° ${ouverte.number} commentée${nouveau ? " (un problème nouveau)" : courriel && rappel ? " (rappel du lundi)" : ""} : ${titre}`,
    );
    if ((nouveau || rappel) && courriel) nouvelles.push({ numero: ouverte.number, titre, lignes });
    return ouverte.number;
  }
  const creee = await api(`repos/${DEPOT}/issues`, { methode: "POST", corps: { title: titre, body: corps } });
  await verrouiller(creee.number);
  if (courriel) nouvelles.push({ numero: creee.number, titre, lignes });
  note(`issue n° ${creee.number} ouverte : ${titre}`);
  return creee.number;
}

/** Closes the issue of this title, if one is open: its problem is gone. */
async function clore(titre, raison) {
  const ouverte = await issueOuverte(titre);
  if (ouverte === null) return;
  await commenter(ouverte, raison);
  await api(`repos/${DEPOT}/issues/${ouverte.number}`, { methode: "PATCH", corps: { state: "closed" } });
  note(`issue n° ${ouverte.number} fermée : ${titre}`);
}

/** A check that cannot run never stops the others: it becomes a line of the summary, and the run ends in red. */
let illisible = false;
async function controle(nom, fonction) {
  try {
    await fonction();
  } catch (erreur) {
    illisible = true;
    note(`${nom} : illisible (${erreur instanceof Error ? erreur.message : "erreur"})`);
  }
}

// Every scheduled workflow, enabled again: one GitHub disabled for inactivity (its 60-day rule) is enabled again and
// said in an issue, without any e-mail (the clock, horloge/worker.mjs, does the same every 15 minutes, from Cloudflare,
// so that this check is not the only one: GitHub disables them all at once); one disabled by hand is a decision (the
// collection's politeness lever) and stays as it is, except the workflow of a trial.
async function entretien() {
  if (ESSAI !== "") {
    await api(`repos/${DEPOT}/actions/workflows/${ESSAI}/disable`, { methode: "PUT" });
    note(`essai : ${ESSAI} désactivé exprès`);
  }
  const reactives = [];
  const echecs = [];
  let illisibles = 0;
  for (const fichier of WORKFLOWS_PLANIFIES) {
    let etat;
    try {
      etat = (await api(`repos/${DEPOT}/actions/workflows/${fichier}`)).state;
    } catch (erreur) {
      if (erreur instanceof ErreurApi && erreur.statut === 404) continue; // not on main yet
      throw erreur;
    }
    const decision = decisionEntretien(etat, fichier, ESSAI);
    if (decision === "laisser" || decision === "illisible") {
      if (decision === "illisible") illisibles += 1;
      note(
        `${fichier} : ${decision === "laisser" ? "désactivé à la main, laissé tel quel" : `état ${etat}, relu au prochain passage`}`,
      );
      continue;
    }
    try {
      await api(`repos/${DEPOT}/actions/workflows/${fichier}/enable`, { methode: "PUT" });
      if (decision === "reactiver") reactives.push(fichier);
    } catch {
      if (decision === "reactiver") echecs.push(fichier);
      else note(`${fichier} : actif, l'appel « enable » a échoué (relu au prochain passage)`);
    }
  }
  note(
    `workflows planifiés : ${WORKFLOWS_PLANIFIES.length} vus, ${reactives.length} réactivé(s), ${echecs.length} en échec`,
  );
  if (reactives.length === 0 && echecs.length === 0) {
    // An unreadable state is an error of GitHub's API, never an alarm: the issue then stays as it is.
    if (illisibles > 0) return;
    await clore(
      TITRES.workflows,
      "Les workflows planifiés sont de nouveau actifs (ou désactivés à la main, à dessein).",
    );
  } else {
    const lignes = [];
    if (echecs.length > 0) lignes.push(`Ces workflows planifiés n'ont pas pu être réactivés : ${echecs.join(", ")}.`);
    if (reactives.length > 0) {
      lignes.push(
        ESSAI === ""
          ? `Ces workflows planifiés, coupés par GitHub faute d'activité, ont été réactivés : ${reactives.join(", ")}.`
          : `Essai : ${reactives.join(", ")}, désactivé exprès, a été réactivé.`,
      );
    }
    await signaler(TITRES.workflows, lignes);
  }
}

/** The sources of the last published day: one that no longer reads for a month is said, never kept old in silence. */
async function sources() {
  let contenu;
  try {
    contenu = await api(`repos/${DEPOT}/contents/etat.json?ref=donnees`);
  } catch (erreur) {
    if (!(erreur instanceof ErreurApi) || erreur.statut !== 404) throw erreur;
    // No published state: the freshness check says it, in its own issue.
    note("sources de la collecte : aucun état publié à lire");
    return;
  }
  const etat = JSON.parse(Buffer.from(contenu.content, "base64").toString("utf8"));
  const perdues = sourcesPerdues(etat.sources);
  note(`sources de la collecte : ${perdues.length} ne se lit plus`);
  if (perdues.length === 0) return clore(TITRES.source, "Toutes les sources de la collecte se lisent de nouveau.");
  await signaler(TITRES.source, [
    "Une source de la collecte ne se lit plus. La collecte continue avec sa dernière copie, et la page Qualité en dit l'âge :",
    ...perdues.map((s) => `- ${s.id} : ${s.jours === null ? "aucune copie" : "non lue depuis plus d'un mois"}`),
    "Si son adresse a changé ou si elle a fermé, elle se remplace dans pipeline/telechargements.ts et docs/sources.md.",
  ]);
}

/** The maintenance workflows whose last run on « main » ended in red: said the next day, closed once one ends well. */
async function entretiensEnEchec() {
  const runs = [];
  for (const fichier of ENTRETIENS_SANS_ALERTE) {
    try {
      const lus = await api(
        `repos/${DEPOT}/actions/workflows/${fichier}/runs?branch=main&status=completed&per_page=20`,
      );
      runs.push(...(lus.workflow_runs ?? []).filter((r) => r.head_repository?.full_name === DEPOT));
    } catch (erreur) {
      // A workflow that never ran, or that is gone.
      if (!(erreur instanceof ErreurApi) || erreur.statut !== 404) throw erreur;
    }
  }
  const rouges = workflowsEnEchec(runs);
  note(`entretiens automatiques dont la dernière exécution est en échec : ${rouges.length}`);
  if (rouges.length === 0) return clore(TITRES.entretiens, "Tous les entretiens automatiques sont de nouveau au vert.");
  await signaler(TITRES.entretiens, [
    "La dernière exécution de ces entretiens est en échec. Le site et la collecte du jour continuent sans eux :",
    ...rouges.map((r) => `- « ${r.nom} », le ${dateFr(r.date)}`),
    "Chacun réessaie à son prochain départ ; s'il échoue de nouveau, son journal dit pourquoi.",
  ]);
}

/** The size of the repository, branch « donnees » included (the whole repository): the daily and the monthly checks. */
async function tailleDuDepot() {
  const taille = (await api(`repos/${DEPOT}`)).size; // in kilobytes, the whole repository
  if (typeof taille !== "number" || !Number.isFinite(taille)) throw new Error("la taille du dépôt n'est pas lisible");
  const niveau = niveauQuota(taille * 1024, LIMITE_DEPOT_OCTETS);
  note(
    `taille du dépôt : ${Math.round((taille * 1024) / 1e6)} Mo (${niveau === "ok" ? "moins de la moitié" : niveau === "moitie" ? "plus de la moitié" : "plus de 70 %"} du repère de 1 Go)`,
  );
  // No live figure in the sentences: the figure is in the run's lines.
  if (niveau === "alerte") {
    await signaler(TITRES.donnees, [
      "Le dépôt a dépassé 70 % du repère de 1 Go de GitHub, la branche donnees comprise.",
      "GitHub recommande de rester sous 1 Go et, très fortement, sous 5 Go ; au-delà, son support peut demander une correction. Rien ne s'arrête à ce repère, et le site continue.",
      "La rotation de la branche donnees (workflow Rotation) la réduit seule dès 400 Mo : si le dépôt pèse déjà plus de 70 % du repère, elle ne s'est pas faite, et son issue dit pourquoi.",
    ]);
  } else if (niveau === "moitie") {
    await signaler(TITRES.donnees, [
      "Le dépôt a dépassé la moitié du repère de 1 Go de GitHub, la branche donnees comprise.",
    ]);
  } else
    await clore(
      TITRES.donnees,
      `Le dépôt pèse ${Math.round((taille * 1024) / 1e6)} Mo, sous la moitié du repère de 1 Go.`,
    );
}

/**
 * The caches of npm's packages, deleted from the least recently read, until the Actions cache is back under half of its
 * limit. Only the caches listed as disposable (regles.mjs, CACHES_JETABLES): never a marker or a half of the collection.
 * A deletion that fails is counted, never fatal. Returns what was deleted and what is left to say.
 */
async function viderLeCache(total) {
  let liste;
  try {
    liste = await api(
      `repos/${DEPOT}/actions/caches?key=${encodeURIComponent("node-cache-")}&sort=last_accessed_at&direction=asc&per_page=100`,
    );
  } catch {
    note("cache des Actions : la liste des caches ne se lit pas");
    return { supprimes: 0, essayes: 0, octets: 0, illisible: true };
  }
  const { ids, octets } = cachesAVider(liste?.actions_caches ?? [], total, LIMITE_CACHE_OCTETS);
  let supprimes = 0;
  for (const id of ids) {
    try {
      await api(`repos/${DEPOT}/actions/caches/${id}`, { methode: "DELETE" });
      supprimes += 1;
    } catch {
      note(`cache ${id} : suppression impossible`);
    }
  }
  return { supprimes, essayes: ids.length, octets, illisible: false };
}

/** Every cache of a prefix, page after page (a page holds a hundred), or null when the list cannot be read. */
async function listerLesCaches(prefixe) {
  const caches = [];
  try {
    for (let page = 1; page <= 10; page += 1) {
      const lue = await api(
        `repos/${DEPOT}/actions/caches?key=${encodeURIComponent(prefixe)}&per_page=100&page=${page}`,
      );
      const lot = lue?.actions_caches ?? [];
      caches.push(...lot);
      if (lot.length < 100) break;
    }
    return caches;
  } catch {
    note(`cache des Actions : la liste « ${prefixe} » ne se lit pas`);
    return null;
  }
}

/**
 * The caches that serve nothing any more (regles.mjs): the old databases of CodeQL, the days of the collection before
 * the last three (a trial's after seven), never the two latest days of a kind, and the caches of npm's packages that no
 * run has read for two days. Deleted every day, whatever the total; returns the bytes really freed.
 */
async function supprimerLesVieuxCaches() {
  const bases = basesCodeqlASupprimer((await listerLesCaches(BASES_CODEQL)) ?? []);
  const jours = cachesDeCollecteASupprimer((await listerLesCaches("collecte-")) ?? [], Date.now());
  const paquets = cachesNpmASupprimer((await listerLesCaches("node-cache-")) ?? [], Date.now());
  const aSupprimer = [...bases, ...jours, ...paquets];
  let supprimes = 0;
  let octets = 0;
  for (const cache of aSupprimer) {
    try {
      await api(`repos/${DEPOT}/actions/caches/${cache.id}`, { methode: "DELETE" });
      supprimes += 1;
      octets += cache.octets;
    } catch {
      note(`cache ${cache.id} : suppression impossible`);
    }
  }
  if (aSupprimer.length > 0)
    note(
      `cache des Actions : ${supprimes} vieille(s) entrée(s) supprimée(s) sur ${aSupprimer.length}, ${gigaoctets(octets)} libérés`,
    );
  return octets;
}

/**
 * The cache of the Actions (docs/quotas.md): GitHub keeps 10 GB a repository and evicts the oldest entries beyond; the
 * collection's markers and halves live there. Every day the robot deletes what serves nothing any more; a line in the
 * issue if the rest is still over half; over 7 GB (70 %), it deletes the caches of npm's packages too (the next run
 * rebuilds them) and the issue says what it did. No e-mail.
 */
async function cacheDesActions() {
  const usage = await api(`repos/${DEPOT}/actions/cache/usage`);
  let octets = usage?.active_caches_size_in_bytes;
  if (typeof octets !== "number") throw new Error("l'usage du cache n'est pas lisible");
  note(
    `cache des Actions : ${gigaoctets(octets)} sur ${gigaoctets(LIMITE_CACHE_OCTETS)} (${usage.active_caches_count ?? "?"} entrées)`,
  );
  octets -= await supprimerLesVieuxCaches();
  const niveau = niveauQuota(octets, LIMITE_CACHE_OCTETS);
  if (octets >= SEUIL_CACHE_OCTETS) {
    const vide = await viderLeCache(octets);
    note(
      `cache des Actions : ${vide.supprimes} cache(s) de paquets npm supprimé(s) sur ${vide.essayes}, ${gigaoctets(vide.octets)} libérés`,
    );
    await signaler(TITRES.cache, [
      `Le cache des Actions a dépassé le seuil de ${gigaoctets(SEUIL_CACHE_OCTETS)} (sa limite chez GitHub : ${gigaoctets(LIMITE_CACHE_OCTETS)}) : au-delà, GitHub efface les plus anciens, dont peut-être un témoin de la collecte.`,
      vide.supprimes > 0
        ? `Le robot a supprimé ${vide.supprimes} cache(s) de paquets npm, que la prochaine exécution refait seule.`
        : vide.illisible
          ? "Le robot n'a pas pu lire la liste des caches : il réessaie demain."
          : "Le robot n'a trouvé aucun cache de paquets npm à supprimer. Les témoins et les moitiés des derniers jours de la collecte ne sont jamais supprimés par le robot : GitHub efface lui-même les plus anciens au-delà de sa limite, et la collecte refait ses témoins au départ suivant.",
    ]);
  } else if (niveau === "moitie") {
    await signaler(TITRES.cache, [
      `Le cache des Actions a dépassé la moitié de sa limite chez GitHub (${gigaoctets(LIMITE_CACHE_OCTETS)}).`,
    ]);
  } else
    await clore(
      TITRES.cache,
      `Le cache des Actions pèse ${gigaoctets(octets)}, sous le seuil de ${gigaoctets(SEUIL_CACHE_OCTETS)}.`,
    );
}

/** The home page of the production, asked once a run: no second try, since a 503 is an answer that `pause` looks for. */
let accueil;
const lireAccueil = () =>
  (accueil ??= lire(`${ORIGINE}/`, { redirect: "manual", headers: { "User-Agent": AGENT } }).then(async (r) => ({
    statut: r.status,
    entetes: r.headers,
    texte: await r.text(),
  })));

/**
 * Next.js and React: the versions that the production serves, against GitHub's database of advisories. A merge waits for
 * the day's production (deploiement.yml), so they are read in the package.json of the commit that the home page names; when
 * it names none (a challenge, an error), in main's, and the issue is then never closed. An advisory that touches them
 * opens the issue. Dependabot proposes the fixed version, and the planned merge (.github/workflows/fusion-planifiee.yml)
 * merges it once its checks have been green for two hours, without waiting for a day since the last merge, then starts the
 * deployment (docs/urgence.md § 5).
 */
async function securite() {
  const servie = await lireAccueil().then(
    (page) => versionServie(page.texte),
    () => null,
  );
  const contenu = await api(`repos/${DEPOT}/contents/package.json?ref=${servie ?? "main"}`);
  const paquets = paquetsSurveilles(JSON.parse(Buffer.from(contenu.content, "base64").toString("utf8")).dependencies);
  // Never a fail-open: a package without a readable version, or an answer that is not a list, ends the check in red.
  if (paquets.length !== PAQUETS_SECURITE.length)
    throw new Error("package.json : la version de next, de react ou de react-dom est illisible");
  const avis = await api(`advisories?ecosystem=npm&affects=${paquets.join(",")}&per_page=100`);
  if (!Array.isArray(avis)) throw new Error("la base d'avis de GitHub n'a pas répondu par une liste");
  const alertes = alertesSecurite(avis);
  note(`sécurité de ${paquets.join(", ")} : ${alertes.length} alerte(s)`);
  if (alertes.length === 0 && servie === null) {
    note("la version que sert la production ne se lit pas : l'issue de sécurité reste comme elle est");
  } else if (alertes.length === 0) {
    await clore(TITRES.securite, `Plus aucune alerte de sécurité ne touche ${paquets.join(", ")}.`);
  } else {
    await signaler(TITRES.securite, [
      `${alertes.length === 1 ? "Une alerte de sécurité touche" : `${alertes.length} alertes de sécurité touchent`} la version en production (${paquets.join(", ")}) :`,
      ...alertes.map((a) => `- ${a}`),
      "Dependabot propose la version qui corrige ; le robot la fusionne quand ses contrôles sont verts depuis deux heures, puis lance le déploiement.",
    ]);
  }
}

async function dependabot() {
  const prs = (await api(`repos/${DEPOT}/pulls?state=open&per_page=100`)).filter(
    (p) => p.user?.login === "dependabot[bot]",
  );
  const detail = [];
  for (const p of prs) {
    const controles = await api(`repos/${DEPOT}/commits/${p.head.sha}/check-runs?per_page=100`);
    let echecs = 0;
    for (const c of controles.check_runs) {
      if (!["failure", "timed_out"].includes(c.conclusion)) continue;
      // A trial of the collection that waits for its slot (a collection running, or one about to start) stops in red with a
      // sentence and is run again later by the merge workflow: it is no failure. For a job of Actions the id of the check
      // is the id of the job, whose steps tell which one stopped. A job that cannot be read counts as a failure.
      if (c.app?.slug === "github-actions" && Number.isInteger(c.id)) {
        let reporte = false;
        try {
          reporte = essaiReporte((await api(`repos/${DEPOT}/actions/jobs/${c.id}`)).steps);
        } catch {
          reporte = false;
        }
        if (reporte) continue;
      }
      echecs += 1;
    }
    detail.push({
      numero: p.number,
      titre: String(p.title).slice(0, 200),
      branche: String(p.head.ref),
      creee: p.created_at,
      echecs,
    });
  }
  // Dependabot pauses its updates when one of its pull requests stays open for 90 days with no user action (GitHub's page
  // « Dependabot updates stopped »): the robot closes those open for 80 days. A major version waits no longer than that;
  // Dependabot proposes the next one. Whether a close made with the Actions token counts as a user's action is not stated.
  const fermees = [];
  for (const numero of dependabotAFermer(detail, maintenant)) {
    try {
      await api(`repos/${DEPOT}/issues/${numero}/comments`, {
        methode: "POST",
        corps: {
          body: "Le robot ferme cette mise à jour restée ouverte depuis 80 jours : sans cela, Dependabot suspend ses mises à jour au bout de 90 jours sans action. Il en ouvre une nouvelle quand une version plus récente sort.",
        },
      });
      await api(`repos/${DEPOT}/pulls/${numero}`, { methode: "PATCH", corps: { state: "closed" } });
      fermees.push(numero);
    } catch {
      note(`PR n° ${numero} : fermeture impossible`);
    }
  }
  const restantes = detail.filter((d) => !fermees.includes(d.numero));
  const alertes = alertesDependabot(restantes, maintenant);
  note(
    `Dependabot : ${prs.length} PR ouverte(s), ${fermees.length} fermée(s) après 80 jours, ${alertes.length} qui attend(ent)`,
  );
  if (alertes.length === 0 && fermees.length === 0) {
    await clore(TITRES.dependabot, "Plus aucune mise à jour de Dependabot n'attend.");
    return;
  }
  await signaler(TITRES.dependabot, [
    ...(fermees.length > 0
      ? [
          `Le robot a fermé ${fermees.length} mise(s) à jour restée(s) ouverte(s) depuis 80 jours : n° ${fermees.join(", n° ")}.`,
        ]
      : []),
    ...(alertes.length > 0
      ? [
          `${alertes.length} PR de Dependabot attend(ent) :`,
          ...alertes.map((a) => `- n° ${a.numero}, ${a.titre} : ${a.raisons.join(" ; ")}`),
        ]
      : []),
  ]);
}

/** The end date of a host's certificate, read on our own site (one TLS connection, port 443). */
function finDuCertificat(hote) {
  return new Promise((resoudre, rejeter) => {
    const prise = tls.connect({ host: hote, port: 443, servername: hote, timeout: 15_000 }, () => {
      const fin = prise.getPeerCertificate()?.valid_to;
      prise.end();
      if (typeof fin === "string" && !Number.isNaN(Date.parse(fin))) resoudre(new Date(Date.parse(fin)).toISOString());
      else rejeter(new Error("certificat sans date de fin"));
    });
    prise.on("timeout", () => prise.destroy(new Error("délai dépassé")));
    prise.on("error", rejeter);
  });
}

async function certificats() {
  if (DOMAINES.length === 0) {
    note("certificats : aucun domaine à surveiller encore (DOMAINES_CERTIFICATS)");
    return;
  }
  const lignes = [];
  for (const hote of DOMAINES) {
    try {
      const fin = await finDuCertificat(hote);
      note(`certificat de ${hote} : jusqu'au ${dateFr(fin)}`);
      if (certificatAlerte(fin, maintenant))
        lignes.push(`Le certificat de ${hote} finit le ${dateFr(fin)} : il ne s'est pas renouvelé.`);
    } catch (erreur) {
      lignes.push(`Le certificat de ${hote} ne se lit pas (${erreur instanceof Error ? erreur.message : "erreur"}).`);
    }
  }
  if (lignes.length === 0)
    await clore(TITRES.certificat, "Les certificats du domaine sont de nouveau valables plus de 20 jours.");
  else
    await signaler(TITRES.certificat, [
      ...lignes,
      "",
      "Une autorité refusée par les enregistrements CAA ferait échouer le renouvellement en silence.",
    ]);
}

/**
 * The domain's expiry, read from the registry's public answer (RDAP, one request a day). The registrar renews by itself
 * about 30 days before the end: the issue opens at 45 days (the normal course, said without an e-mail), and the e-mail
 * goes under 21 days and under 7 days, when the renewal and its retries have failed and only the maintainer can pay.
 * No live figure in the e-mail's sentences: the same words are never sent twice in a row, and the e-mail comes again
 * each Monday while the renewal has not happened. A registry that does not answer (a time limit, a 429 or a 5xx twice, an
 * answer without an end date) fails the check: the run ends in red, and the monthly check lists it among the red runs.
 */
async function domaine() {
  const reponse = await lire(
    RDAP_DOMAINE,
    { headers: { Accept: "application/rdap+json", "User-Agent": AGENT }, redirect: "follow" },
    { reprise: true },
  );
  if (!reponse.ok) throw new Error(`le registre répond HTTP ${reponse.status}`);
  const fin = expirationRdap(await reponse.json().catch(() => null));
  if (fin === null) throw new Error("le registre ne donne pas de date de fin");
  const niveau = niveauDomaine(fin, maintenant);
  note(
    `domaine sovermap.com : jusqu'au ${dateFr(fin)} (${niveau === "ok" ? "rien à dire" : niveau === "proche" ? "le renouvellement automatique va se faire" : "le renouvellement n'a pas eu lieu"})`,
  );
  if (niveau === "ok") {
    await clore(TITRES.domaine, `Le domaine sovermap.com finit le ${dateFr(fin)} : il est renouvelé.`);
    return;
  }
  const lignes =
    niveau === "proche"
      ? [
          `Le domaine sovermap.com finit le ${dateFr(fin)}. Son renouvellement automatique chez le bureau d'enregistrement (Cloudflare) se tente environ 30 jours avant la fin.`,
        ]
      : [
          `Le domaine sovermap.com finit le ${dateFr(fin)} et son renouvellement automatique n'a pas eu lieu.`,
          niveau === "dernier"
            ? "Il reste moins de sept jours : sans renouvellement, le site cesse de répondre à sa fin."
            : "Cloudflare retente seul plusieurs fois ; si la carte bancaire est refusée, seul le titulaire du compte peut renouveler le domaine, à la main, à la page du domaine dans le tableau de bord de Cloudflare.",
        ];
  await signaler(TITRES.domaine, lignes, { courriel: niveau !== "proche", rappel: LUNDI });
}

/**
 * A production paused by Vercel (a limit of the team's free plan reached): it answers 503 « DEPLOYMENT_PAUSED ». Vercel
 * resumes nothing by itself on that plan, and only the team's owner can resume the project: one e-mail. A challenge or
 * an unreadable answer says nothing (the daily probe tells the production's state).
 */
async function pause() {
  const reponse = await lireAccueil();
  if (pauseVercel(reponse.statut, reponse.entetes.get("x-vercel-error"))) {
    await signaler(
      TITRES.pause,
      [
        "La production répond 503 « DEPLOYMENT_PAUSED » : Vercel a mis le projet en pause, sans doute parce qu'une limite du plan gratuit de l'équipe est atteinte.",
        "Vercel ne reprend pas seul une équipe gratuite en pause : le titulaire de l'équipe la reprend dans le tableau de bord de Vercel (bouton « Resume Project » du bandeau du projet, d'après la documentation de Vercel).",
      ],
      { courriel: true, rappel: LUNDI },
    );
  } else if (reponse.statut < 400) {
    await clore(TITRES.pause, "La production répond de nouveau.");
  }
}

/**
 * A deployment that keeps failing: the issue « Déploiement en échec » (written by the deployment's own workflow) still open
 * after DEPLOIEMENT_BLOQUE_JOURS days. The issue alone is the whole alert while the robot retries; a week on, the usual
 * causes are the account holder's to mend, so an e-mail goes (once, then again each Monday while it lasts). The words
 * carry no number that changes from a day to the next: the same words are never e-mailed twice in a row.
 */
async function deploiementGele() {
  const echec = await issueOuverte(TITRES.deploiement);
  if (echec === null || !deploiementBloque(echec.created_at, maintenant)) {
    await clore(TITRES.deploiementGele, "Le déploiement n'échoue plus depuis plus d'une semaine.");
    return;
  }
  note(`déploiement : l'issue n° ${echec.number} est ouverte depuis plus de ${DEPLOIEMENT_BLOQUE_JOURS} jours`);
  await signaler(
    TITRES.deploiementGele,
    [
      "Le déploiement du site échoue depuis plus d'une semaine : l'issue « Déploiement en échec » reste ouverte.",
      "Le site reste sur sa dernière bonne version, et ses données vieillissent.",
      "Les causes que seul le titulaire du compte peut lever : le jeton de déploiement de Vercel révoqué ou arrivé à sa fin (secret VERCEL_TOKEN de l'environnement production du dépôt), ou le projet Vercel mis en pause.",
    ],
    { courriel: true, rappel: LUNDI },
  );
}

/** security.txt of the production: its Expires date (the last deployment plus DUREE_SECURITY_TXT_JOURS), or null. */
async function expirationSecurityTxt() {
  const reponse = await lire(`${ORIGINE}/.well-known/security.txt`, { redirect: "follow" }, { reprise: true });
  if (!reponse.ok) return null;
  const expires = /^Expires: (\S+)$/m.exec(await reponse.text())?.[1];
  return expires !== undefined && !Number.isNaN(Date.parse(expires)) ? expires : null;
}

async function mensuel() {
  const points = [];
  const echeances = JSON.parse(readFileSync(new URL("./echeances.json", import.meta.url), "utf8")).echeances;
  // The end of the token that deploys the site: the file's date, unless the Actions variable VERCEL_JETON_FIN says
  // otherwise (`aucune`: a token with no end, nothing to follow; or another date). Its value is never printed.
  const jeton = echeances.findIndex((e) => e.id === JETON_VERCEL_ID);
  if (jeton >= 0) {
    const { fin, source } = finDuJetonVercel(process.env.VERCEL_JETON_FIN, echeances[jeton].fin);
    if (source === "illisible") note("VERCEL_JETON_FIN : valeur illisible, la date du fichier est gardée");
    else if (source === "aucune") note("VERCEL_JETON_FIN : le jeton du déploiement n'a pas de date de fin");
    else if (source === "variable")
      note("VERCEL_JETON_FIN : la date de fin du jeton du déploiement vient de la variable");
    if (fin === null) echeances.splice(jeton, 1);
    else echeances[jeton] = { ...echeances[jeton], fin };
  }

  await controle("security.txt", async () => {
    const expires = await expirationSecurityTxt();
    if (expires === null) {
      points.push("security.txt ne se lit pas sur la production.");
      return;
    }
    echeances.push({ genre: "securite-txt", nom: "la date Expires de security.txt", fin: expires });
    if (deploiementTropAncien(expires, maintenant)) {
      // A deployment that runs or waits renews security.txt itself: never a second one (with the clock, a late
      // start of this control may fall during the daily deployment). Runs that cannot be read never stop the renewal.
      const recents = await api(`repos/${DEPOT}/actions/workflows/deploiement.yml/runs?per_page=5`).catch(() => null);
      if ((recents?.workflow_runs ?? []).some((r) => r.status !== "completed")) {
        note("security.txt a plus de 25 jours, mais un déploiement tourne déjà : aucun autre n'est lancé");
      } else {
        await api(`repos/${DEPOT}/actions/workflows/deploiement.yml/dispatches`, {
          methode: "POST",
          corps: { ref: "main" },
        });
        note("aucun déploiement depuis 25 jours : un déploiement est lancé");
      }
    }
  });

  await controle("échéances", async () => {
    const proches = alertesEcheances(echeances, maintenant);
    note(`échéances : ${echeances.length} suivies, ${proches.length} proche(s)`);
    if (proches.length === 0) await clore(TITRES.echeance, "Plus aucune échéance n'est proche.");
    else
      // An e-mail only when one of them is for the maintainer alone (the token that deploys the site, from 45 days before
      // its end); the others (the end of a version of Node.js) are an issue.
      await signaler(
        TITRES.echeance,
        proches.map(
          (e) =>
            `- ${e.nom} : le ${dateFr(e.fin)}${e.jours < 0 ? " (passée)" : ` (dans ${e.jours} jours)`}${e.note ? ` ; ${e.note}` : ""}`,
        ),
        { courriel: proches.some(echeanceDuTitulaire) },
      );
  });

  await controle("majeures", async () => {
    const paquet = JSON.parse(readFileSync("package.json", "utf8"));
    const dependances = { ...paquet.dependencies, ...paquet.devDependencies };
    const dernieres = {};
    for (const nom of Object.keys(dependances)) {
      // A scoped name (« @scope/name ») keeps its « @ » and has its slash encoded, as the registry wants: every slash.
      const reponse = await lire(
        `https://registry.npmjs.org/${nom.replaceAll("/", "%2F")}/latest`,
        {},
        { reprise: true },
      );
      if (reponse.ok) dernieres[nom] = (await reponse.json()).version;
    }
    const majeures = majeuresEnAttente(dependances, dernieres);
    note(`versions majeures en attente : ${majeures.length}`);
    if (majeures.length === 0) await clore(TITRES.majeure, "Plus aucune version majeure n'attend.");
    else
      await signaler(TITRES.majeure, [
        "Ces versions majeures existent. Le robot n'adopte aucune version majeure seul : la version actuelle reste servie.",
        ...majeures.map((m) => `- ${m.nom} : ${m.actuelle} → ${m.derniere}`),
      ]);
  });

  await controle("taille", tailleDuDepot);

  await controle("archive", async () => {
    /** Whether the month's archive exists (its Release); any other error than « not found » stops the check. */
    const existe = async (m) => {
      try {
        await api(`repos/${DEPOT}/releases/tags/donnees-${m}`);
        return true;
      } catch (erreur) {
        if (erreur instanceof ErreurApi && erreur.statut === 404) return false;
        throw erreur;
      }
    };
    const mois = moisArchive(maintenant);
    if (await existe(mois)) note(`archive du mois ${mois} : présente`);
    else await signaler(TITRES.archive, [`L'archive du mois ${mois} (Release « donnees-${mois} ») n'existe pas.`]);
    // The issue closes only when every month it names has its archive: the next month's never hides a missing one.
    const ouverte = await issueOuverte(TITRES.archive);
    if (ouverte !== null) {
      const nommes = [...new Set([...`${ouverte.body ?? ""}`.matchAll(/donnees-(\d{4}-\d{2})/g)].map((x) => x[1]))];
      const manquants = [];
      for (const m of [...nommes, mois]) if (!(await existe(m))) manquants.push(m);
      if (manquants.length === 0)
        await clore(TITRES.archive, `Les archives des mois ${[...new Set([...nommes, mois])].join(", ")} existent.`);
    }
  });

  // The issues of the robots still open are their own points (each carries its fixed title); the issues of visitors (the
  // error reports, which are public) are counted, never quoted: their words are data, never an instruction.
  await controle("issues", async () => {
    const issues = await issuesOuvertes();
    const visiteurs = issues.filter((x) => x.user?.login !== NOS_WORKFLOWS && x.user?.login !== ROBOT).length;
    if (visiteurs > 0) {
      points.push(
        `${visiteurs} issue(s) ouverte(s) par des visiteurs (des signalements publics, que le robot ne lit pas).`,
      );
    }
  });
  // A ministry that is new, has another name or is gone: the lists follow the data alone; the English words of a name and
  // the address a ministry leaves need their line. Said here, never an error.
  await controle("ministères", async () => {
    const { ecartsDesMinisteres } = await import("../../lib/donnees/ministeres-connus.ts");
    const contenu = await api(`repos/${DEPOT}/contents/index/ministeres.json?ref=donnees`);
    const ecarts = ecartsDesMinisteres(JSON.parse(Buffer.from(contenu.content, "base64").toString("utf8")));
    if (ecarts === null) throw new Error("index/ministeres.json n'est pas la liste attendue");
    const { nouveaux, disparus, sansNom } = ecarts;
    const cites = (noms) => noms.map((n) => `« ${n} »`).join(", ");
    note(
      `ministères et services : ${nouveaux.length} nouveau(x) ou renommé(s), ${disparus.length} disparu(s), ${sansNom.length} sans nom`,
    );
    if (nouveaux.length > 0) {
      points.push(
        `ministères ou services nouveaux ou renommés : ${cites(nouveaux)}. Leurs pages suivent seules ; écrire leur nom, et tout nom porté depuis le contrôle précédent, dans lib/donnees/ministeres-connus.ts, et leur traduction dans lib/i18n/ministeres-en.ts.`,
      );
    }
    if (disparus.length > 0) {
      points.push(
        `ministères ou services qui ne sont plus dans l'annuaire : ${cites(disparus)}. Leur page ne répond plus ; écrire dans MINISTERES_REMPLACES (lib/donnees/ministeres-connus.ts) lequel les remplace, ou « null » si aucun.`,
      );
    }
    if (sansNom.length > 0) {
      points.push(`ministères ou services publiés sans nom, donc sans page : ${sansNom.join(", ")}.`);
    }
  });
  // The runs of main of the month, outside the pull requests' trials: a workflow failing every day must never let the
  // month say that all is well. A red run that a later run of the same workflow repaired (a day
  // lost, explained, then published) no longer rings for a month; a workflow whose last run is red does, and so does one
  // that keeps failing and recovering (three red runs or more), repaired or not.
  await controle("exécutions", async () => {
    const depuis = new Date(maintenant.getTime() - CADENCE_MENSUELLE_JOURS * 86_400_000).toISOString().slice(0, 10);
    const runs = [];
    let lues = 0;
    let coupee = false;
    for (let page = 1; page <= 10; page += 1) {
      const reponse = await api(
        `repos/${DEPOT}/actions/runs?branch=main&status=completed&created=%3E%3D${depuis}&per_page=100&page=${page}`,
      );
      const lot = reponse.workflow_runs ?? [];
      lues += lot.length;
      // The repository's own runs only: a pull request from a fork, from a branch it named « main », is a run of
      // « main » for the API's filter, and its green run would repair a workflow that is red.
      runs.push(
        ...lot.filter(
          (r) =>
            r.event !== "pull_request" && r.event !== "pull_request_target" && r.head_repository?.full_name === DEPOT,
        ),
      );
      if (lot.length < 100) break;
      // The API gives 1 000 runs at most: a full tenth page may hide the oldest ones (never silently: a point says it).
      if (page === 10) coupee = true;
    }
    const rouges = workflowsEnEchec(runs);
    const fragiles = workflowsFragiles(runs).filter((f) => !rouges.some((r) => r.nom === f.nom));
    note(
      `exécutions de main depuis le ${depuis} : ${runs.length} retenues sur ${lues} lues (${lues - runs.length} écartées : essais de PR, autres dépôts, origine illisible) ; workflows dont la dernière exécution est en échec : ${rouges.length} ; réparés mais en échec trois fois ou plus : ${fragiles.length}`,
    );
    if (coupee) {
      points.push(
        "plus de 1 000 exécutions depuis un mois : la liste lue par l'API est coupée, les plus anciennes ne sont pas vues.",
      );
    }
    if (rouges.length > 0) {
      points.push(
        `${rouges.length} workflow(s) dont la dernière exécution est en échec (${rouges.map((r) => `« ${r.nom} »`).join(", ")}).`,
      );
    }
    for (const f of fragiles) {
      points.push(`« ${f.nom} » a échoué ${f.echecs} fois depuis le ${depuis} (réparé chaque fois).`);
    }
  });
  if (illisible) points.push(`un contrôle n'a pas pu se faire : voir l'exécution n° ${RUN} (Actions › ${WORKFLOW}).`);
  // What no other issue carries: one issue for the month, opened when there is a point, closed when there is none.
  // Never an e-mail: the robot repairs what it can, and each issue is its own alert.
  if (points.length === 0) await clore(TITRES.mois, "Plus rien à signaler dans le contrôle du mois.");
  else await signaler(TITRES.mois, points);
}

/** Writes the e-mail for the workflow (GITHUB_OUTPUT), with a delimiter no line can contain; none when `message` is null. */
function sortie(message) {
  const fichier = process.env.GITHUB_OUTPUT;
  if (fichier === undefined) return;
  const borne = `FIN_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  appendFileSync(
    fichier,
    `alerte=${message === null ? "false" : "true"}\nobjet=${message?.objet ?? ""}\ncorps<<${borne}\n${message?.corps ?? ""}\n${borne}\n`,
  );
}

/** probe:prod's outcome: its lines « probe:prod : … » are the problems (they name addresses of our own site only). */
async function production() {
  // The probe ran in a job without a token (it needs npm ci): its lines come as data, cut and counted.
  const code = /^\d{1,3}$/.test(process.env.CODE ?? "") ? process.env.CODE : "illisible";
  const lignes = String(process.env.LIGNES ?? "")
    .split("\n")
    .filter((l) => l.startsWith("probe:prod : ") && !l.includes(" en attente de "))
    .map((l) => l.slice("probe:prod : ".length, 300))
    .slice(0, 60);
  note(`probe:prod : code ${code}`);
  if (code === "0" || code === "3") await clore(TITRES.impossible, "Le contrôle de la production tourne de nouveau.");
  if (code === "0") {
    await clore(TITRES.production, "probe:prod est de nouveau vert.");
    await clore(TITRES.nonConcluant, "probe:prod a de nouveau vu la production, et la trouve verte.");
  } else if (code === "3") await nonConcluant();
  else if (code === "illisible") {
    // The probe never ran: the production is unchecked, which is said under its own title, never « rouge » (the reviews).
    await signaler(TITRES.impossible, [
      "Le contrôle de la production n'a pas pu tourner (son installation, la variable PORTE, son délai ou une annulation) : la production n'est pas vérifiée.",
    ]);
    process.exitCode = 1;
  } else {
    await signaler(TITRES.production, ["probe:prod est rouge sur la production :", ...lignes.map((l) => `- ${l}`)]);
    process.exitCode = 1; // the run ends in red, beside its issue
  }
}

/**
 * Code 3 of probe:prod: Vercel's « Security Checkpoint » answered before any gap was found: neither green nor red.
 * Nothing is closed on it; its own issue says the gesture (the same list in Edge), its e-mail goes once,
 * and a green probe closes it.
 */
async function nonConcluant() {
  await signaler(TITRES.nonConcluant, [
    "probe:prod n'a pas pu voir la production : Vercel a répondu par son « Security Checkpoint » (ni vert ni rouge).",
    "Aucun contrôle de remplacement ne se fait sans navigateur ; le contrôle quotidien suivant refait la liste.",
  ]);
}

/**
 * The deployment's outcome (RESULTAT, the deployment job's result; DEPLOYE, « true » once Vercel has deployed): a
 * failure opens its issue, a success closes it. A failure after the deployment is probe:prod finding the new
 * production off its course: never said as « the previous deployment is still served ».
 */
async function deploiement() {
  if (process.env.RESULTAT === "success" && process.env.SONDE !== "vert") {
    // Deployed, but unseen (the Checkpoint, or a probe whose outcome never came): nothing is closed. An issue of a failed
    // deployment still open gets a fixed word, so that the next failure, said with the same words as the last one, is
    // new again and sends its e-mail.
    const echec = await issueOuverte(TITRES.deploiement);
    if (echec !== null) {
      await commenter(
        echec,
        "Un déploiement suivant a été fait, mais probe:prod n'a pas pu voir la production : cette issue reste ouverte jusqu'à un contrôle qui la voit.",
      );
    }
    await nonConcluant();
    return;
  }
  if (process.env.RESULTAT === "success") {
    await clore(TITRES.deploiement, "Le déploiement suivant a réussi.");
    await clore(TITRES.nonConcluant, "probe:prod a de nouveau vu la production, et la trouve verte.");
    return;
  }
  if (process.env.RESULTAT === "cancelled") {
    await signaler(TITRES.deploiement, [
      "Le déploiement de la production a été interrompu (son délai, ou à la main) : la production n'est pas vérifiée.",
      "Le robot relance un déploiement à la prochaine exécution du déploiement (toutes les 6 heures au plus), dans la limite de trois échecs par jour.",
    ]);
    return;
  }
  await signaler(
    TITRES.deploiement,
    process.env.DEPLOYE === "true"
      ? [
          "La production a été déployée, mais probe:prod la trouve en écart : la production sert le nouveau déploiement, avec cet écart.",
          "Le robot ne revient pas seul à une version précédente. Le contrôle quotidien relit la production chaque jour, et le prochain déploiement réussi, vu par probe:prod, ferme cette issue.",
        ]
      : [
          "Le déploiement de la production a échoué : la production sert encore le déploiement précédent.",
          "Le journal ne dit que l'étape et son code (la sortie de Vercel n'est jamais affichée). Le robot réessaie à la prochaine exécution du déploiement (toutes les 6 heures au plus), dans la limite de trois échecs par jour.",
        ],
  );
}

/** Never two requests within a second on our own site. */
const PAUSE_ENTRE_PAGES_MS = Number(process.env.PAUSE_ENTRE_PAGES_MS ?? 1000);

/**
 * One address of the production, as it answers: a redirect is not followed, and the address is asked once more, one second
 * later, when nothing came back or an error of the server. Never two requests within a second.
 */
async function servie(adresse) {
  for (let essai = 1; ; essai += 1) {
    await new Promise((fin) => setTimeout(fin, PAUSE_ENTRE_PAGES_MS));
    let page = { statut: 0, mitigee: null, erreur: null, robots: null, texte: "" };
    try {
      const r = await lire(`${ORIGINE}${adresse}`, { redirect: "manual", headers: { "User-Agent": AGENT } });
      const entete = (nom) => r.headers.get(nom);
      page = {
        statut: r.status,
        mitigee: entete("x-vercel-mitigated"),
        erreur: entete("x-vercel-error"),
        robots: entete("x-robots-tag"),
        texte: await r.text(),
      };
    } catch {
      // Nothing came back: status 0.
    }
    if (essai === 2 || (page.statut !== 0 && page.statut < 500)) return page;
  }
}

/**
 * The twenty key pages (scripts/controle/pages-cles.ts). A key page closed two days in a row sends the head of main to the
 * production once more; closed still at the next check, an issue says it. What is remembered from one day to the next
 * comes in SUIVI_DES_PAGES and goes out as « suivi ».
 */
async function pagesCles() {
  const { ecartsDeLaPage, gesteDuJour, lireSuivi, PAGES_CLES, PLANS, sansReponse, suiviDuJour } =
    await import("./pages-cles.ts");
  const robots = await servie("/robots.txt");
  const plans = [];
  for (const plan of PLANS) plans.push(await servie(plan));
  if ([robots, ...plans].some(sansReponse)) {
    note(
      "pages clés : Vercel répond à la place du site (une vérification, ou le projet en pause), ce jour ne compte pas",
    );
    return;
  }
  const annonces = {
    origine: ORIGINE,
    plans: plans.map((p) => (p.statut === 200 ? p.texte : "")),
    // RFC 9309, § 2.3.1: a file that is not there closes nothing, one that the server cannot give closes everything.
    robots:
      robots.statut === 200
        ? robots.texte
        : robots.statut >= 400 && robots.statut < 500
          ? ""
          : "User-agent: *\nDisallow: /",
  };
  const lues = new Map();
  for (const adresse of PAGES_CLES) lues.set(adresse, ecartsDeLaPage(adresse, await servie(adresse), annonces));
  const jour = maintenant.toISOString().slice(0, 10);
  const suivi = suiviDuJour(lireSuivi(process.env.SUIVI_DES_PAGES ?? ""), lues, jour);
  const fermees = [...lues].flatMap(([adresse, ecarts]) =>
    ecarts?.length ? [`- ${adresse} ${ecarts.join(", ")}`] : [],
  );
  const muettes = [...lues.values()].filter((ecarts) => ecarts === null).length;
  note(
    `pages clés : ${lues.size - fermees.length - muettes} ouvertes, ${fermees.length} fermée(s), ${muettes} sans réponse claire (Vercel a répondu à leur place)`,
  );
  for (const ligne of fermees) note(ligne);
  const { geste, pages } = gesteDuJour(suivi, lues);
  let refusee = false;
  if (geste === "relancer") {
    try {
      await api(`repos/${DEPOT}/actions/workflows/deploiement.yml/dispatches`, {
        methode: "POST",
        corps: { ref: "main" },
      });
      suivi.relance = jour;
      note("pages clés : fermées deux jours de suite, un nouveau déploiement de main est lancé");
    } catch {
      refusee = true;
    }
  }
  // Kept before any issue is touched: should GitHub refuse what follows, the day still counts.
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `suivi=${JSON.stringify(suivi)}\n`);
  if (refusee || geste === "signaler") {
    await signaler(TITRES.pages, [
      refusee
        ? "Des pages clés du site sont fermées aux moteurs de recherche depuis deux jours, et le robot n'a pas pu relancer le déploiement :"
        : suivi.relance !== null
          ? "Des pages clés du site restent fermées aux moteurs de recherche, après un nouveau déploiement :"
          : "Des pages clés du site sont fermées aux moteurs de recherche depuis deux jours, et un nouveau déploiement n'y changerait rien :",
      ...pages.map((adresse) => `- ${adresse} ${lues.get(adresse).join(", ")}`),
      "Un moteur retire de son index une page qu'il trouve fermée plusieurs jours.",
    ]);
  } else if (fermees.length === 0 && muettes === 0) {
    await clore(TITRES.pages, "Les pages clés du site sont de nouveau ouvertes aux moteurs de recherche.");
  }
}

/**
 * What the deployment weighs, as its build said it in its log (scripts/poids-deploiement.ts, read by
 * scripts/deploiement/poids.mjs): past the budget, or never said by a log that was read, an issue. A log that Vercel did
 * not give one day is no alarm: the next deployment is read again.
 */
async function poidsDuDeploiement() {
  const { lirePoids, POIDS_ATTEINT, POIDS_MAX } = await import("../poids-deploiement.ts");
  if (process.env.POIDS_LU !== "true") {
    note("poids du déploiement : le journal de la construction ne s'est pas lu, rien n'est dit cette fois");
    return;
  }
  const poids = lirePoids(process.env.POIDS ?? "");
  if (poids === null) {
    await signaler(TITRES.poids, [
      "La construction ne dit plus son poids : la ligne de `scripts/poids-deploiement.ts` manque à son journal, ou ne compte aucune page.",
      "Sans elle, un déploiement qui s'alourdit ne se verrait plus. Vercel a sans doute changé l'endroit où il range ce qu'il construit (docs/quotas.md).",
    ]);
    return;
  }
  const mo = (octets) => `${Math.round(octets / 1e6)} Mo`;
  note(`poids du déploiement : ${mo(poids.octets)}, ${poids.pages} pages, ${poids.fichiers} fichiers`);
  if (poids.octets <= POIDS_MAX) {
    await clore(TITRES.poids, `Le déploiement pèse ${mo(poids.octets)}, sous le budget de ${mo(POIDS_MAX)}.`);
    return;
  }
  const lourdes = Object.entries(poids.familles)
    .sort(([, a], [, b]) => b.octets - a.octets)
    .slice(0, 5);
  await signaler(TITRES.poids, [
    `Le déploiement pèse ${mo(poids.octets)}, plus que son budget de ${mo(POIDS_MAX)} : la valeur atteinte le 26/12/2026 (${mo(POIDS_ATTEINT)}), plus 10 %.`,
    `Les familles les plus lourdes : ${lourdes.map(([nom, f]) => `${nom} (${mo(f.octets)})`).join(", ")}.`,
    "Rien n'est retenu : la publication du jour et les mises à jour de sécurité continuent. Deux productions sont gardées, trois le temps d'une construction, sur 10 Go en tout (docs/quotas.md).",
  ]);
}

switch (MODE) {
  case "quotidien":
    await controle("workflows", entretien);
    await controle("Dependabot", dependabot);
    await controle("certificats", certificats);
    await controle("domaine", domaine);
    await controle("production en pause", pause);
    await controle("déploiement bloqué", deploiementGele);
    await controle("sources", sources);
    await controle("entretiens", entretiensEnEchec);
    await controle("taille", tailleDuDepot);
    await controle("cache", cacheDesActions);
    await controle("sécurité de Next.js et de React", securite);
    break;
  case "mensuel":
    await controle("workflows", entretien);
    await controle("mois", mensuel);
    break;
  case "entretien":
    await controle("workflows", entretien);
    break;
  // Within controle(): an error of GitHub's API never stops the script.
  case "production":
    await controle("probe:prod", production);
    break;
  case "pages":
    // Behind a closed door, or before the indexing opens, the site has nothing to show: nothing is read.
    if (process.env.PORTE === "ouverte-indexee") await controle("pages clés", pagesCles);
    else note("pages clés : la porte ou l'indexation est fermée, rien à lire");
    break;
  case "deploiement":
    await controle("déploiement", deploiement);
    break;
  case "poids":
    await controle("poids du déploiement", poidsDuDeploiement);
    break;
  default:
    throw new Error(`mode inconnu : ${MODE}`);
}
// An e-mail only for what the maintainer alone can do (an issue opened with `courriel`); a check that could not finish says it
// in its run, which ends in red, never by e-mail.
const message =
  nouvelles.length === 0
    ? null
    : {
        objet: nouvelles.length === 1 ? nouvelles[0].titre : `${nouvelles.length} sujets pour le titulaire`,
        corps: nouvelles.map((n) => [n.titre, ...n.lignes].join("\n")).join("\n\n"),
      };
sortie(message);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Contrôle ${MODE}\n\n${resume.map((l) => `- ${l}`).join("\n")}\n`);
}
if (illisible) process.exit(1);
