// The daily and monthly checks (brief of chantier 3, A.5 and E.7):
//   node scripts/controle/controle.mjs quotidien   the scheduled workflows enabled again, Dependabot's pull requests,
//                                                    the certificates of the domain, the size of the repository, the
//                                                    Actions cache, the security advisories of Next.js and React;
//   node scripts/controle/controle.mjs mensuel     the scheduled workflows enabled again, the deadlines, security.txt
//                                                    (and a deployment when the last one is too old), the major versions
//                                                    waiting, the size of the repository, the month's archive, then the
//                                                    bulletin, always;
//   node scripts/controle/controle.mjs entretien   the scheduled workflows enabled again, alone (each collection, and
//                                                    the freshness check every 6 hours);
//   node scripts/controle/controle.mjs production  the outcome of a run of probe:prod (CODE, its exit code, and
//                                                    LIGNES, its lines): red opens TITRES.production, green closes it;
//   node scripts/controle/controle.mjs deploiement  the deployment's outcome (RESULTAT): a failure opens its issue, a success closes it.
// Each problem opens an issue of a fixed title (scripts/controle/regles.mjs), or comments the one already open; an issue
// whose problem is gone is closed. An e-mail goes with each new issue, and with every bulletin: this script only writes
// its subject and body to GITHUB_OUTPUT, and the workflow calls the alert workflow (.github/workflows/alerte.yml).
// Plain Node.js, without any dependency and without `npm ci`: GITHUB_TOKEN never meets a package. It prints counts and
// titles, never an answer's body. The production's answers come from our own site only.
// Environment: GH_TOKEN, REPO (owner/name), ORIGINE (the production's origin), DOMAINES (hosts whose certificates are
// read), ESSAI_REACTIVATION (a workflow file: disabled on purpose, then enabled again, to prove the enabling), RUN.
import { appendFileSync, readFileSync } from "node:fs";
import tls from "node:tls";
import {
  alertesDependabot,
  alertesEcheances,
  alertesSecurite,
  bulletin,
  bulletinDejaEnvoye,
  CADENCE_MENSUELLE_JOURS,
  certificatAlerte,
  dateFr,
  decisionEntretien,
  deploiementDe,
  deploiementTropAncien,
  geste,
  gigaoctets,
  GESTE_QUOTA,
  LIMITE_CACHE_OCTETS,
  LIMITE_DEPOT_OCTETS,
  niveauQuota,
  majeuresEnAttente,
  moisArchive,
  PAQUETS_SECURITE,
  paquetsSurveilles,
  prochaineEcheance,
  SEUIL_CACHE_OCTETS,
  TITRES,
  WORKFLOWS_PLANIFIES,
  workflowsEnEchec,
  workflowsFragiles,
} from "./regles.mjs";

const MODE = process.argv[2];
const JETON = process.env.GH_TOKEN ?? "";
const DEPOT = process.env.REPO ?? "";
const ORIGINE = (process.env.ORIGINE ?? "https://sovermap.com").replace(/\/$/, "");
// None until the domain is served by Vercel (the variable DOMAINES_CERTIFICATS, set at C.2): no certificate to read.
const DOMAINES = (process.env.DOMAINES ?? "").split(/\s+/).filter(Boolean);
const ESSAI = (process.env.ESSAI_REACTIVATION ?? "").trim();
const RUN = process.env.RUN ?? "?";
/** The workflow of the run, by its name (run numbers belong to each workflow): « Collecte », « Fraîcheur »… */
const WORKFLOW = (process.env.WORKFLOW ?? "").trim() || "Contrôle";
const maintenant = new Date();

if (!["quotidien", "mensuel", "entretien", "production", "deploiement"].includes(MODE ?? "")) {
  throw new Error("mode attendu : quotidien, mensuel, entretien, production ou deploiement");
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

/** The fixed titles of every issue our workflows open (the checks', the collection's, the freshness check's, the copies'). */
const TITRES_CONNUS = new Set([
  ...Object.values(TITRES),
  "Collecte bloquée",
  "Collecte du jour en retard",
  "Collecte en retard",
  "Copie épinglée à renouveler",
]);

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
 * the gesture « regarde l'issue n° X » would bring to Claude Code (the fresh review of the chantier's branches). A lock
 * that fails is said, never an alarm.
 */
async function verrouiller(numero) {
  // Twice at most: a lock that fails leaves the issue open to anyone's words, which Claude Code would read when the
  // e-mail says « regarde l'issue » ; the run then ends in red, its e-mail sent (the fresh audit of the whole site, G.9).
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
 * discussion 25230; the second fresh review): it is unlocked for the comment, then locked again, whatever happened.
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
 * Opens the issue, or comments the one already open. An e-mail goes with a new issue, and with a comment that says
 * something new (another problem than the last one said): never the same alert twice, never a new problem in silence.
 */
async function signaler(titre, lignes, { silencieux = false, geste: gesteDuMessage = null } = {}) {
  const pied = `Exécution n° ${RUN} (Actions › ${WORKFLOW}).`;
  const probleme = lignes.join("\n");
  const corps = `${probleme}\n\n${pied}`;
  const ouverte = await issueOuverte(titre);
  if (ouverte !== null) {
    const nouveau = !(await dernierMot(ouverte)).startsWith(probleme);
    await commenter(ouverte, corps);
    note(`issue n° ${ouverte.number} commentée${nouveau ? " (un problème nouveau)" : ""} : ${titre}`);
    if (nouveau && !silencieux)
      nouvelles.push({ numero: ouverte.number, titre, premiere: lignes[0] ?? "", geste: gesteDuMessage });
    return ouverte.number;
  }
  const creee = await api(`repos/${DEPOT}/issues`, { methode: "POST", corps: { title: titre, body: corps } });
  await verrouiller(creee.number);
  if (!silencieux) nouvelles.push({ numero: creee.number, titre, premiere: lignes[0] ?? "", geste: gesteDuMessage });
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

// Every scheduled workflow, enabled again (E.7): one enabled by GitHub's 60-day rule is said in an issue; one disabled
// by hand is a decision (the collection's politeness lever) and stays as it is, except the workflow of a trial.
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

/** The size of the repository, branch « donnees » included (the whole repository): the daily and the monthly checks. */
async function tailleDuDepot() {
  const taille = (await api(`repos/${DEPOT}`)).size; // in kilobytes, the whole repository
  if (typeof taille !== "number" || !Number.isFinite(taille)) throw new Error("la taille du dépôt n'est pas lisible");
  const niveau = niveauQuota(taille * 1024, LIMITE_DEPOT_OCTETS);
  note(
    `taille du dépôt : ${Math.round((taille * 1024) / 1e6)} Mo (${niveau === "ok" ? "moins de la moitié" : niveau === "moitie" ? "plus de la moitié" : "plus de 70 %"} du repère de 1 Go)`,
  );
  // No live figure in the sentences (it would make each daily comment « new »): the figure is in the run's lines.
  if (niveau === "alerte") {
    await signaler(
      TITRES.donnees,
      [
        "Le dépôt a dépassé 70 % du repère de 1 Go de GitHub, la branche donnees comprise (la décision se prend vers 1 Go, guide d'entretien).",
      ],
      { geste: GESTE_QUOTA },
    );
  } else if (niveau === "moitie") {
    await signaler(
      TITRES.donnees,
      ["Le dépôt a dépassé la moitié du repère de 1 Go de GitHub, la branche donnees comprise."],
      {
        silencieux: true,
      },
    );
  } else
    await clore(TITRES.donnees, `Le dépôt pèse ${Math.round((taille * 1024) / 1e6)} Mo, sous la moitié du repère de 1 Go.`);
}

/**
 * The cache of the Actions (chantier 6, B.3): GitHub keeps 10 GB a repository and evicts the oldest entries beyond; the
 * collection's markers and halves live there. Warned at 7 GB, early enough to clean the caches the collection does not use.
 */
async function cacheDesActions() {
  const usage = await api(`repos/${DEPOT}/actions/cache/usage`);
  const octets = usage?.active_caches_size_in_bytes;
  if (typeof octets !== "number") throw new Error("l'usage du cache n'est pas lisible");
  note(
    `cache des Actions : ${gigaoctets(octets)} sur ${gigaoctets(LIMITE_CACHE_OCTETS)} (${usage.active_caches_count ?? "?"} entrées)`,
  );
  const niveau = niveauQuota(octets, LIMITE_CACHE_OCTETS);
  if (niveau === "moitie") {
    await signaler(
      TITRES.cache,
      [`Le cache des Actions a dépassé la moitié de sa limite chez GitHub (${gigaoctets(LIMITE_CACHE_OCTETS)}).`],
      { silencieux: true },
    );
  } else if (octets >= SEUIL_CACHE_OCTETS) {
    await signaler(
      TITRES.cache,
      [
        // No live figure in the sentence: it would make every daily comment « new », an e-mail a day (the figure is in the run's lines).
        `Le cache des Actions a dépassé le seuil de ${gigaoctets(SEUIL_CACHE_OCTETS)} (sa limite chez GitHub : ${gigaoctets(LIMITE_CACHE_OCTETS)}) : au-delà, GitHub efface les plus anciens, dont peut-être un témoin de la collecte.`,
      ],
      { geste: GESTE_QUOTA },
    );
  } else
    await clore(
      TITRES.cache,
      `Le cache des Actions pèse ${gigaoctets(octets)}, sous le seuil de ${gigaoctets(SEUIL_CACHE_OCTETS)}.`,
    );
}

/**
 * Next.js and React (chantier 6, B.6): the versions of package.json on main, which production serves, against GitHub's
 * database of advisories. An advisory that touches them opens the issue and sends the alert; the fix of an official
 * security release is applied the same day (docs/urgence.md § 5).
 */
async function securite() {
  const contenu = await api(`repos/${DEPOT}/contents/package.json?ref=main`);
  const paquets = paquetsSurveilles(JSON.parse(Buffer.from(contenu.content, "base64").toString("utf8")).dependencies);
  // Never a fail-open: a package without a readable version, or an answer that is not a list, ends the check in red.
  if (paquets.length !== PAQUETS_SECURITE.length)
    throw new Error("package.json : la version de next, de react ou de react-dom est illisible");
  const avis = await api(`advisories?ecosystem=npm&affects=${paquets.join(",")}&per_page=100`);
  if (!Array.isArray(avis)) throw new Error("la base d'avis de GitHub n'a pas répondu par une liste");
  const alertes = alertesSecurite(avis);
  note(`sécurité de ${paquets.join(", ")} : ${alertes.length} alerte(s)`);
  if (alertes.length === 0) {
    await clore(TITRES.securite, `Plus aucune alerte de sécurité ne touche ${paquets.join(", ")}.`);
  } else {
    await signaler(TITRES.securite, [
      `${alertes.length === 1 ? "Une alerte de sécurité touche" : `${alertes.length} alertes de sécurité touchent`} la version en production (${paquets.join(", ")}) :`,
      ...alertes.map((a) => `- ${a}`),
      "Une version de sécurité officielle de Next.js ou de React s'applique le jour même (docs/urgence.md § 5).",
    ]);
  }
}

async function dependabot() {
  const prs = (await api(`repos/${DEPOT}/pulls?state=open&per_page=100`)).filter(
    (p) => p.user?.login === "dependabot[bot]",
  );
  let fusionAutomatique = true;
  try {
    await api(`repos/${DEPOT}/contents/.github/workflows/fusion-dependabot.yml?ref=main`);
  } catch {
    fusionAutomatique = false;
  }
  const detail = [];
  for (const p of prs) {
    const controles = await api(`repos/${DEPOT}/commits/${p.head.sha}/check-runs?per_page=100`);
    const echecs = controles.check_runs.filter((c) => ["failure", "timed_out"].includes(c.conclusion)).length;
    detail.push({
      numero: p.number,
      titre: String(p.title).slice(0, 200),
      branche: String(p.head.ref),
      creee: p.created_at,
      fusionAuto: p.auto_merge !== null,
      echecs,
    });
  }
  const alertes = alertesDependabot(detail, maintenant, fusionAutomatique);
  note(`Dependabot : ${prs.length} PR ouverte(s), ${alertes.length} qui attend(ent)`);
  if (alertes.length === 0) {
    await clore(TITRES.dependabot, "Plus aucune mise à jour de Dependabot n'attend.");
    return;
  }
  await signaler(TITRES.dependabot, [
    `${alertes.length} PR de Dependabot attend(ent) :`,
    ...alertes.map((a) => `- n° ${a.numero}, ${a.titre} : ${a.raisons.join(" ; ")}`),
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

/** security.txt of the production: its Expires date (the last deployment plus DUREE_SECURITY_TXT_JOURS), or null. */
async function expirationSecurityTxt() {
  const reponse = await fetch(`${ORIGINE}/.well-known/security.txt`, { redirect: "follow" });
  if (!reponse.ok) return null;
  const expires = /^Expires: (\S+)$/m.exec(await reponse.text())?.[1];
  return expires !== undefined && !Number.isNaN(Date.parse(expires)) ? expires : null;
}

async function mensuel() {
  const points = [];
  const echeances = JSON.parse(readFileSync(new URL("./echeances.json", import.meta.url), "utf8")).echeances;
  let dernierDeploiement = null;

  await controle("security.txt", async () => {
    const expires = await expirationSecurityTxt();
    if (expires === null) {
      points.push("security.txt ne se lit pas sur la production.");
      return;
    }
    echeances.push({ genre: "jeton", nom: "la date Expires de security.txt", fin: expires });
    dernierDeploiement = deploiementDe(expires);
    if (deploiementTropAncien(expires, maintenant)) {
      // A deployment that runs or waits renews security.txt itself: never a second one (the second fresh review of PR
      // 17: with the clock, a late start of this control may fall during the daily deployment). Runs that cannot be
      // read never stop the renewal.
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
      await signaler(
        TITRES.echeance,
        proches.map(
          (e) =>
            `- ${e.nom} : le ${dateFr(e.fin)}${e.jours < 0 ? " (passée)" : ` (dans ${e.jours} jours)`}${e.note ? ` ; ${e.note}` : ""}`,
        ),
      );
  });

  await controle("majeures", async () => {
    const paquet = JSON.parse(readFileSync("package.json", "utf8"));
    const dependances = { ...paquet.dependencies, ...paquet.devDependencies };
    const dernieres = {};
    for (const nom of Object.keys(dependances)) {
      // A scoped name (« @scope/name ») keeps its « @ » and has its slash encoded, as the registry wants: every slash.
      const reponse = await fetch(`https://registry.npmjs.org/${nom.replaceAll("/", "%2F")}/latest`);
      if (reponse.ok) dernieres[nom] = (await reponse.json()).version;
    }
    const majeures = majeuresEnAttente(dependances, dernieres);
    note(`versions majeures en attente : ${majeures.length}`);
    if (majeures.length === 0) await clore(TITRES.majeure, "Plus aucune version majeure n'attend.");
    else
      await signaler(TITRES.majeure, [
        "Ces versions majeures attendent leur décision (A.5 : adoptée si la CI est verte et si ses notes ne montrent aucun risque) :",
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
    // The issue closes only when every month it names has its archive: the next month's never hides a missing one
    // (the second review of PR 5).
    const ouverte = await issueOuverte(TITRES.archive);
    if (ouverte !== null) {
      const nommes = [...new Set([...`${ouverte.body ?? ""}`.matchAll(/donnees-(\d{4}-\d{2})/g)].map((x) => x[1]))];
      const manquants = [];
      for (const m of [...nommes, mois]) if (!(await existe(m))) manquants.push(m);
      if (manquants.length === 0)
        await clore(TITRES.archive, `Les archives des mois ${[...new Set([...nommes, mois])].join(", ")} existent.`);
    }
  });

  let derniereCollecte = null;
  await controle("collecte", async () => {
    const etat = await api(`repos/${DEPOT}/contents/etat.json?ref=donnees`);
    const fin = JSON.parse(Buffer.from(etat.content, "base64").toString("utf8"))?.collecte?.fin;
    derniereCollecte = typeof fin === "string" && !Number.isNaN(Date.parse(fin)) ? fin : null;
  });

  // Every issue of our workflows still open is a point of the bulletin, with its fixed title; the issues of visitors (the
  // error reports, which are public) are counted, never quoted: their words are data, never a gesture to copy.
  await controle("issues", async () => {
    const issues = await issuesOuvertes();
    const nos = issues.filter((x) => x.user?.login === NOS_WORKFLOWS && TITRES_CONNUS.has(x.title));
    for (const i of nos) points.push(`l'issue n° ${i.number}, « ${i.title} » : ${geste(i.number)}`);
    const visiteurs = issues.filter((x) => x.user?.login !== NOS_WORKFLOWS && x.user?.login !== ROBOT).length;
    if (visiteurs > 0) {
      points.push(
        `${visiteurs} issue(s) ouverte(s) par des visiteurs (des signalements) : ouvre Claude Code dans sovermap et écris : regarde les signalements ouverts.`,
      );
    }
  });
  // The runs of main of the month, outside the pull requests' trials: a workflow failing every day must never let the
  // bulletin say that all is well (the fresh review of PR 5). C.3 of chantier 4: a red run that a later run of the same
  // workflow repaired (a day lost, explained, then published) no longer rings for a month; a workflow whose last run is
  // red does, and so does one that keeps failing and recovering (three red runs or more), repaired or not.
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
      // « main » for the API's filter, and its green run would repair a workflow that is red (the security review of
      // this change).
      runs.push(
        ...lot.filter(
          (r) => r.event !== "pull_request" && r.event !== "pull_request_target" && r.head_repository?.full_name === DEPOT,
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
        "plus de 1 000 exécutions depuis un mois : la liste lue par l'API est coupée, les plus anciennes ne sont pas vues : ouvre Claude Code dans sovermap et écris : regarde les exécutions en échec du mois.",
      );
    }
    if (rouges.length > 0) {
      points.push(
        `${rouges.length} workflow(s) dont la dernière exécution est en échec (${rouges.map((r) => `« ${r.nom} »`).join(", ")}) : ouvre Claude Code dans sovermap et écris : regarde les exécutions en échec du mois.`,
      );
    }
    for (const f of fragiles) {
      points.push(
        `« ${f.nom} » a échoué ${f.echecs} fois depuis le ${depuis} (réparé chaque fois) : ouvre Claude Code dans sovermap et écris : regarde les exécutions en échec du mois.`,
      );
    }
  });
  if (illisible) points.push(`un contrôle n'a pas pu se faire : voir l'exécution n° ${RUN} (Actions › ${WORKFLOW}).`);
  // The points that no issue carries (a workflow in red, one that keeps failing, a visitor's report, a control that could
  // not finish): a second bulletin in the month is sent when any exists, never silenced (the review of this change).
  pointsSansIssue = points.filter((p) => !p.startsWith("l'issue n° ")).length;
  // Every month, the quotas that no token reads (docs/quotas.md): the page of usage of Vercel is read by hand. It is a
  // standing reminder, not a point to look at: it never turns « Sovermap va bien » into a problem, and a second run of the
  // month never sends a second bulletin for it alone.
  const rappels = [
    "les quotas des services gratuits (la page Usage de Vercel ne se lit qu'à la main) : ouvre Claude Code dans sovermap et écris : fais le point des quotas.",
  ];
  return bulletin({
    derniereCollecte,
    dernierDeploiement,
    prochaine: prochaineEcheance(echeances, maintenant),
    points,
    rappels,
  });
}

/** Writes the e-mail for the workflow (GITHUB_OUTPUT), with a delimiter no line can contain. */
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
 * Code 3 of probe:prod: Vercel's « Security Checkpoint » answered before any gap was found: neither green nor red
 * (CLAUDE.md). Nothing is closed on it; its own issue says the gesture (the same list in Edge), its e-mail goes once,
 * and a green probe closes it (the fresh review of PR 5).
 */
async function nonConcluant() {
  await signaler(TITRES.nonConcluant, [
    "probe:prod n'a pas pu voir la production : Vercel a répondu par son « Security Checkpoint » (ni vert ni rouge).",
    "Claude Code passe alors la même liste dans Edge (npm run porte:navigateur), puis relance le contrôle.",
  ]);
}

/**
 * The deployment's outcome (RESULTAT, the deployment job's result; DEPLOYE, « true » once Vercel has deployed): a
 * failure opens its issue, a success closes it. A failure after the deployment is probe:prod finding the new
 * production off its course: never said as « the previous deployment is still served » (the fresh review).
 */
async function deploiement() {
  if (process.env.RESULTAT === "success" && process.env.SONDE !== "vert") {
    // Deployed, but unseen (the Checkpoint, or a probe whose outcome never came): nothing is closed. An issue of a failed
    // deployment still open gets a fixed word, so that the next failure, said with the same words as the last one, is
    // new again and sends its e-mail (the second review of PR 5).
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
      "Claude Code regarde l'exécution, puis relance le déploiement.",
    ]);
    return;
  }
  await signaler(
    TITRES.deploiement,
    process.env.DEPLOYE === "true"
      ? [
          "La production a été déployée, mais probe:prod la trouve en écart : la production sert le nouveau déploiement, avec cet écart.",
          "S'il montre une donnée, une donnée personnelle ou une page hors de la porte fermée, c'est urgent : la porte se referme d'abord (I.4).",
        ]
      : [
          "Le déploiement de la production a échoué : la production sert encore le déploiement précédent.",
          "Le journal ne dit que l'étape et son code (la sortie de Vercel n'est jamais affichée) : Claude Code reproduit l'erreur en local.",
        ],
  );
}

let message = null;
/** The monthly bulletin's points that no issue carries (see mensuel()). */
let pointsSansIssue = 0;
switch (MODE) {
  case "quotidien":
    await controle("workflows", entretien);
    await controle("Dependabot", dependabot);
    await controle("certificats", certificats);
    await controle("taille", tailleDuDepot);
    await controle("cache", cacheDesActions);
    await controle("sécurité de Next.js et de React", securite);
    break;
  case "mensuel":
    await controle("workflows", entretien);
    message = await mensuel();
    // One bulletin a month (C.3 of chantier 4): a start by the clock after a skipped run, then GitHub's own late run
    // (02/12 and 03/12/2026), must not send the same points twice. The checks above ran all the same.
    await controle("bulletin du mois", async () => {
      const reponse = await api(
        `repos/${DEPOT}/actions/workflows/controle-mensuel.yml/runs?branch=main&status=success&per_page=20`,
      );
      const autres = (reponse.workflow_runs ?? []).filter((r) => String(r.id) !== String(process.env.GITHUB_RUN_ID ?? ""));
      // Silent only when nothing is new: no issue opened by this run, and no point that no issue carries.
      if (bulletinDejaEnvoye(autres, maintenant) && nouvelles.length === 0 && pointsSansIssue === 0) {
        message = null;
        note("le bulletin de ce mois est déjà parti : aucun second e-mail (rien de nouveau : les points restent dans leurs issues)");
      }
    });
    break;
  case "entretien":
    await controle("workflows", entretien);
    break;
  // Within controle(): an error of GitHub's API never stops the script before its e-mail (the fresh review of PR 5).
  case "production":
    await controle("probe:prod", production);
    break;
  case "deploiement":
    await controle("déploiement", deploiement);
    break;
  default:
    throw new Error(`mode inconnu : ${MODE}`);
}
if (MODE !== "mensuel" && nouvelles.length > 0) {
  message = {
    objet: nouvelles.length === 1 ? nouvelles[0].titre : `${nouvelles.length} issues ouvertes`,
    corps: nouvelles.map((n) => `${n.titre}. ${n.premiere}\n${n.geste ?? geste(n.numero)}`).join("\n\n"),
  };
} else if (MODE !== "mensuel" && illisible) {
  // A check that could not finish (an error of GitHub's API) says so by e-mail in every mode: its issue may be missing
  // (the reviews of PR 5); the monthly bulletin says it in its own points.
  message = {
    objet: "Un contrôle n'a pas pu se faire jusqu'au bout",
    corps: `Le contrôle « ${MODE} » n'a pas pu se faire jusqu'au bout (une erreur de l'API de GitHub) : une issue peut manquer.\nOuvre Claude Code dans sovermap et écris : regarde l'exécution n° ${RUN} du workflow ${WORKFLOW}.`,
  };
}
sortie(message);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Contrôle ${MODE}\n\n${resume.map((l) => `- ${l}`).join("\n")}\n`);
}
if (illisible) process.exit(1);
