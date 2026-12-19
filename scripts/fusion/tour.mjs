// One turn of the planned merge of Dependabot (.github/workflows/fusion-planifiee.yml, job « lire »): it reads GitHub
// with a token that cannot write, hands the facts to the rules (scripts/fusion/regles.mjs: `decider`), and writes the plan,
// as four lists of numbers and hashes, to GITHUB_OUTPUT. It changes nothing itself: the jobs that follow hold the
// rights, each its own, and run fixed commands on those numbers.
//   node scripts/fusion/tour.mjs
// Environment: GH_TOKEN, REPO (owner/name); GITHUB_OUTPUT and GITHUB_STEP_SUMMARY when they are set.
// Plain Node.js, without any dependency and without `npm ci`. It never prints a title, a text or a branch name of a
// pull request (words of third parties): numbers and states only. The only program it starts is `gh run download`, to
// read the report of a trial.
// A pull request that cannot be read (a file missing, a text that is no JSON, a call that failed) is held as « illisible »
// and the turn goes on with the others; what every pull request depends on (the list of the open ones, the runs of the
// collection) is read whole, and a failure of it stops the turn in red.
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  AUTEUR_DES_MISES_A_JOUR,
  changementsDuVerrou,
  corrigeUnAvis,
  decider,
  etatDeLEssai,
  etatDesControles,
  examinerMiseAJour,
  PAUSE_ENTRE_FUSIONS_HEURES,
  refusDesCommits,
  relancesDeControles,
} from "./regles.mjs";

export class ErreurApi extends Error {
  constructor(statut, chemin) {
    super(`HTTP ${statut} sur ${chemin.split("?")[0]}`);
    this.statut = statut;
  }
}

/** What an error says without any word of a third party: the status and the path of a call, or the kind of error. */
const nomDeLErreur = (erreur) => (erreur instanceof ErreurApi ? erreur.message : (erreur?.name ?? "erreur"));

/** A reader of GitHub's REST API: the JSON of an answer, or its raw text. */
export function clientGithub(jeton, appeler = fetch) {
  return async function api(chemin, { brut = false } = {}) {
    const reponse = await appeler(`https://api.github.com/${chemin}`, {
      headers: {
        Authorization: `Bearer ${jeton}`,
        Accept: brut ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "sovermap-fusion",
      },
    });
    if (!reponse.ok) throw new ErreurApi(reponse.status, chemin);
    return brut ? reponse.text() : reponse.json();
  };
}

/**
 * Every item of a list that GitHub gives page by page, 100 at a time, up to `max` pages. `cle`: the field of the answer
 * that holds the list (« workflow_runs », « check_runs »), or null when the answer is the list. A list that still fills
 * the last page it may read is not read in full: it throws (the turn does nothing) and never hands back a part as if it
 * were the whole.
 */
export async function toutesLesPages(api, chemin, { cle = null, max = 10 } = {}) {
  const items = [];
  for (let page = 1; page <= max; page += 1) {
    const reponse = await api(`${chemin}${chemin.includes("?") ? "&" : "?"}per_page=100&page=${page}`);
    const liste = cle === null ? reponse : reponse?.[cle];
    if (!Array.isArray(liste)) throw new Error(`la réponse de ${chemin.split("?")[0]} n'est pas une liste`);
    items.push(...liste);
    if (liste.length < 100) return items;
  }
  throw new Error(`la liste ${chemin.split("?")[0]} remplit ses ${max} pages : elle ne se lit pas en entier`);
}

/**
 * The report and the summary of a trial, from the artifact « collecte » of its run. null when the download itself fails
 * (GitHub, the network): the report is then read again at the next turn. A report that downloads but is not what the
 * collection writes comes back with a null `rapport` or `resume`, which is a red trial.
 */
export function lireArtefactAvecGh(depot, numeroDeRun) {
  const dossier = mkdtempSync(path.join(tmpdir(), "essai-"));
  try {
    try {
      execFileSync(
        "gh",
        ["run", "download", String(numeroDeRun), "--repo", depot, "--name", "collecte", "--dir", dossier],
        { stdio: ["ignore", "ignore", "pipe"], timeout: 5 * 60_000 },
      );
    } catch {
      return null;
    }
    const lire = (nom) => {
      try {
        return readFileSync(path.join(dossier, nom), "utf8");
      } catch {
        return null;
      }
    };
    const brut = lire("rapport.json");
    let rapport = null;
    try {
      rapport = brut === null ? null : JSON.parse(brut);
    } catch {
      rapport = null;
    }
    return { rapport, resume: lire("resume.md") };
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
}

/** The date of the published day (etat.json of the « donnees » branch); null before the first day. */
async function jourPublieDe(api, depot) {
  try {
    const fichier = await api(`repos/${depot}/contents/etat.json?ref=donnees`);
    const etat = JSON.parse(Buffer.from(fichier.content, "base64").toString("utf8"));
    return typeof etat.date === "string" ? etat.date : null;
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.statut === 404) return null;
    throw erreur;
  }
}

/**
 * What the collection runs on, as the paths of main (the same as the paths of its trial and its packages): a trial is a
 * proof only for a main that none of them changed after the trial began.
 */
export const CHEMINS_DE_LA_COLLECTE = [
  "pipeline",
  "referentiels",
  "package.json",
  "package-lock.json",
  ".github/workflows/collecte.yml",
];

/**
 * The date (ISO) of the latest commit of main that touched one of CHEMINS_DE_LA_COLLECTE; null when none ever did. Five
 * small reads, one for each path; an answer that is no list, or a commit with no readable date, stops the reading (the
 * pull request is then held, never merged on a guess).
 */
export async function dernierChangementDeLaCollecte(api, depot) {
  let dernier = null;
  for (const chemin of CHEMINS_DE_LA_COLLECTE) {
    const commits = await api(`repos/${depot}/commits?sha=main&path=${encodeURIComponent(chemin)}&per_page=1`);
    if (!Array.isArray(commits)) throw new Error("les commits de main ne se lisent pas");
    if (commits.length === 0) continue;
    const date = Date.parse(commits[0]?.commit?.committer?.date);
    if (Number.isNaN(date)) throw new Error("la date d'un commit de main ne se lit pas");
    if (dernier === null || date > dernier) dernier = date;
  }
  return dernier === null ? null : new Date(dernier).toISOString();
}

/** Every status of a workflow run that has not ended (the list of runs is filtered by one status at a time). */
const STATUTS_D_UNE_EXECUTION_EN_COURS = ["in_progress", "queued", "waiting", "requested", "pending"];

const ECOSYSTEMES = [
  ["dependabot/npm_and_yarn/", "npm"],
  ["dependabot/github_actions/", "actions"],
];

/** The files of a change as `examinerMiseAJour` reads them: a file that is not plainly modified carries its status. */
const nomsDesFichiers = (fichiers) =>
  fichiers.map((f) =>
    f?.status === "modified" && f.previous_filename === undefined
      ? String(f.filename)
      : `${f?.filename} (${f?.status})`,
  );

/**
 * The first hundred runs of collecte.yml of the event « pull_request » (the trials), newest first; `filtre`: more of the
 * query (« &head_sha=… »). One page, never more, and no error for a full one; an answer that is no list stops the turn.
 */
async function essaisDe(api, depot, filtre) {
  const chemin = `repos/${depot}/actions/workflows/collecte.yml/runs`;
  const reponse = await api(`${chemin}?event=pull_request${filtre}&per_page=100`);
  if (!Array.isArray(reponse?.workflow_runs)) throw new Error(`la réponse de ${chemin} n'est pas une liste`);
  return reponse.workflow_runs;
}

/**
 * When the latest pull request of Dependabot was merged (ISO), or null when the page that was read holds none: the first
 * hundred closed pull requests, the most recently updated first (one page, never more). A merge sets the date of the last
 * update at least as late as its own, so a merge that is not on the page is older than the page's oldest update; a full
 * page that does not reach back past the pause hides nothing that is not read: it throws, and the turn merges nothing.
 */
async function derniereFusionDeDependabot(api, depot, maintenant) {
  const reponse = await api(`repos/${depot}/pulls?state=closed&sort=updated&direction=desc&per_page=100`);
  if (!Array.isArray(reponse)) throw new Error("la liste des PR fermées n'est pas une liste");
  // This repository has closed pull requests: an empty page is a field that was renamed or an answer cut short, never « none ».
  if (reponse.length === 0) throw new Error("la liste des PR fermées est vide");
  const fusions = reponse
    .filter(
      (p) =>
        p?.user?.login === AUTEUR_DES_MISES_A_JOUR && p.user?.type === "Bot" && p.base?.ref === "main" && p.merged_at,
    )
    .map((p) => Date.parse(p.merged_at));
  if (fusions.some((d) => Number.isNaN(d))) throw new Error("une date de fusion ne se lit pas");
  if (reponse.length >= 100) {
    const plusAncienne = Math.min(...reponse.map((p) => Date.parse(p?.updated_at)));
    if (!(plusAncienne <= maintenant.getTime() - PAUSE_ENTRE_FUSIONS_HEURES * 3_600_000)) {
      throw new Error("la page des PR fermées ne remonte pas assez loin");
    }
  }
  return fusions.length === 0 ? null : new Date(Math.max(...fusions)).toISOString();
}

/**
 * Does the update fix an advisory of GitHub's database? Read from the packages whose version changes (never from the text
 * of the pull request): the advisories that touch the old versions, and those that touch the new ones. At most 50
 * packages, and a list that fills its page is not whole: both are an error for the caller to hold as « no ».
 */
async function corrigeUnAvisDeGithub(api, lignes) {
  const changes = lignes.filter(
    (l) => typeof l.nomReel === "string" && typeof l.avant === "string" && typeof l.apres === "string",
  );
  const avant = [...new Set(changes.map((l) => `${l.nomReel}@${l.avant}`))];
  const apres = [...new Set(changes.map((l) => `${l.nomReel}@${l.apres}`))];
  if (avant.length === 0) return false;
  if (avant.length > 50) throw new Error("trop de paquets pour lire les avis");
  const lire = async (versions) => {
    const liste = await api(
      `advisories?ecosystem=npm&affects=${versions.map(encodeURIComponent).join(",")}&per_page=100`,
    );
    if (!Array.isArray(liste)) throw new Error("la base d'avis de GitHub n'a pas répondu par une liste");
    if (liste.length >= 100) throw new Error("la liste des avis remplit sa page");
    return liste;
  };
  return corrigeUnAvis(await lire(avant), await lire(apres));
}

/**
 * What one pull request of npm needs to be judged: the change of its files, the checks of its exact commit, and, when it
 * touches the collection, the trial of that commit. It fills `pr`; any failure is for the caller to hold.
 */
async function lirePr({
  api,
  lireArtefact,
  maintenant,
  depot,
  pr,
  essaisDeCollecte,
  changementDeLaCollecte,
  avertissements,
}) {
  const { sha, numero } = pr;
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error("l'empreinte du commit ne se lit pas");
  // Who wrote what is merged: every commit of the pull request must be the bot's own and signed, read here, with the token
  // that cannot write; only the decision goes on. The commits that GitHub lists are at most 250 (a list that fills it, or
  // that does not end at the head that was read, is refused).
  const commits = await toutesLesPages(api, `repos/${depot}/pulls/${numero}/commits`, { max: 3 });
  const refus = refusDesCommits(commits, sha);
  if (refus !== null) {
    pr.maj = { ok: false, raison: refus };
    return;
  }
  const detail = await api(`repos/${depot}/pulls/${numero}`);
  pr.mergeable = typeof detail.mergeable === "boolean" ? detail.mergeable : null;
  // The change from the merge base to this very commit, files included (pinned to the commit, never to the pull request).
  const comparaison = await api(`repos/${depot}/compare/main...${sha}?per_page=100`);
  const base = comparaison.merge_base_commit?.sha;
  if (typeof base !== "string" || !/^[0-9a-f]{40}$/.test(base)) throw new Error("la base de la PR ne se lit pas");
  if (!Array.isArray(comparaison.files)) throw new Error("les fichiers de la PR ne se lisent pas");
  const noms = nomsDesFichiers(comparaison.files);
  if (comparaison.files.length >= 100) noms.push("(au moins 100 fichiers)");
  if (noms.some((f) => f !== "package.json" && f !== "package-lock.json")) {
    pr.maj = { ok: false, raison: "elle change d'autres fichiers que package.json et package-lock.json" };
  } else {
    const lire = async (fichier, ref) =>
      JSON.parse(await api(`repos/${depot}/contents/${fichier}?ref=${ref}`, { brut: true }));
    const verrou = { avant: await lire("package-lock.json", base), apres: await lire("package-lock.json", sha) };
    pr.maj = examinerMiseAJour({
      fichiers: noms,
      manifeste: { avant: await lire("package.json", base), apres: await lire("package.json", sha) },
      verrou,
    });
    // A security update does not wait behind another update's trial: only an update that touches nothing of the
    // collection is asked. An advisory list that cannot be read is « no », and said.
    if (pr.maj.ok === true && pr.maj.collecte === false) {
      try {
        pr.securite = await corrigeUnAvisDeGithub(api, changementsDuVerrou(verrou.avant, verrou.apres));
      } catch (erreur) {
        pr.securite = false;
        avertissements.push(`n° ${numero} : les avis de sécurité ne se lisent pas (${nomDeLErreur(erreur)})`);
      }
    }
  }

  const controles = await toutesLesPages(api, `repos/${depot}/commits/${sha}/check-runs`, { cle: "check_runs" });
  pr.controles = etatDesControles(controles);
  if (pr.controles.rouges.length > 0) {
    const executions = await toutesLesPages(api, `repos/${depot}/actions/runs?head_sha=${sha}`, {
      cle: "workflow_runs",
    });
    pr.relancesControles = relancesDeControles(executions, sha);
  }

  // The trial of the collection, for this exact commit, only for what touches the collection.
  if (pr.maj.ok === true && pr.maj.collecte === true) {
    const dePr = (r) => r.head_sha === sha && r.head_repository?.full_name === depot;
    // The newest trials hold it, or else it is older than they are: asked for by the commit itself.
    const run = essaisDeCollecte.find(dePr) ?? (await essaisDe(api, depot, `&head_sha=${sha}`)).find(dePr) ?? null;
    let jobs = null;
    let artefact = null;
    let lecture = null;
    if (run !== null && run.status === "completed") {
      // The artifact of a run that failed is looked for too: a run made again would upload it a second time.
      artefact =
        (await api(`repos/${depot}/actions/runs/${run.id}/artifacts?per_page=100`)).artifacts.find(
          (a) => a.name === "collecte",
        ) ?? null;
      if (run.conclusion === "success") {
        jobs = (await api(`repos/${depot}/actions/runs/${run.id}/jobs?filter=latest&per_page=100`)).jobs;
        if (artefact !== null && !artefact.expired) lecture = await lireArtefact(run.id);
      }
    }
    // Only a trial that began after the last change of what the collection runs on proves anything about main.
    const changement = run === null ? undefined : await changementDeLaCollecte();
    pr.essai = etatDeLEssai({ run, jobs, artefact, lecture, maintenant, changementDeLaCollecte: changement });
  }
}

/**
 * The facts of the turn, as `decider` takes them. `api`: a reader of the API; `lireArtefact(numeroDeRun)`: a trial's
 * report and summary, or null; `maintenant`: the moment of the turn. Also `lues`: how many pull requests were open and
 * how many are Dependabot's (a field of the API that changes its name would otherwise look like « no pull request »),
 * and `avertissements`: what could not be read, as lines for the summary.
 */
export async function recueillir({ api, lireArtefact, maintenant, depot }) {
  const ouvertes = await toutesLesPages(api, `repos/${depot}/pulls?state=open`);
  // The author, the repository and the base, never the actor of an event (spoofable): the bot's own pull requests into main.
  const dependabot = ouvertes.filter(
    (p) =>
      p.user?.login === "dependabot[bot]" &&
      p.user?.type === "Bot" &&
      p.base?.ref === "main" &&
      p.head?.repo?.full_name === depot,
  );
  const avertissements = [];
  let jourPublie = null;
  try {
    jourPublie = await jourPublieDe(api, depot);
  } catch (erreur) {
    // Not known: no merge that touches the collection is made on it (the day is never read as published).
    avertissements.push(
      `le jour publié ne se lit pas (${nomDeLErreur(erreur)}) : aucune fusion qui touche la collecte`,
    );
  }
  // The latest merge of Dependabot: no merge is made when it cannot be read (or is less than the pause old).
  let derniereFusion = { lue: false, le: null };
  try {
    derniereFusion = { lue: true, le: await derniereFusionDeDependabot(api, depot, maintenant) };
  } catch (erreur) {
    avertissements.push(
      `la date de la dernière fusion de Dependabot ne se lit pas (${nomDeLErreur(erreur)}) : aucune fusion`,
    );
  }
  // The collections of the day that run or wait: asked for by status, never from the newest runs alone (a hundred runs of
  // trials, or of anything else, would push a collection that waits out of the list). The trials, of the event
  // « pull_request », are counted on their own below.
  let collectesEnCours = 0;
  for (const statut of STATUTS_D_UNE_EXECUTION_EN_COURS) {
    const executions = await toutesLesPages(
      api,
      `repos/${depot}/actions/workflows/collecte.yml/runs?status=${statut}`,
      { cle: "workflow_runs", max: 3 },
    );
    collectesEnCours += executions.filter((r) => r.event !== "pull_request").length;
  }
  // The trials, newest first: the first hundred only. « A trial runs » and « when did the last one end » need no more, and
  // a history of trials that grows with the years must never stop the turn (a list that is cut here is no danger, unlike
  // the commits, the checks or the pull requests); the trial of one commit is asked for by its own hash, in `lirePr`.
  const essaisDeCollecte = await essaisDe(api, depot, "");
  const finis = essaisDeCollecte.filter((r) => r.status === "completed").map((r) => Date.parse(r.updated_at));
  const essais = {
    enCours: essaisDeCollecte.filter((r) => r.status !== "completed").length,
    derniereFin: finis.length === 0 ? null : new Date(Math.max(...finis)).toISOString(),
  };

  // The latest change of what the collection runs on is read once, and only if a trial has to be judged.
  let changement = null;
  const changementDeLaCollecte = () => (changement ??= dernierChangementDeLaCollecte(api, depot));

  const prs = [];
  for (const p of dependabot) {
    const ecosysteme = ECOSYSTEMES.find(([prefixe]) => String(p.head.ref).startsWith(prefixe))?.[1] ?? "autre";
    const pr = {
      numero: p.number,
      sha: p.head.sha,
      creee: p.created_at,
      ecosysteme,
      fusionAuto: p.auto_merge !== null && p.auto_merge !== undefined,
      mergeable: null,
      maj: null,
      securite: false,
      controles: { verts: false, rouges: [], attente: [], vertDepuis: null },
      relancesControles: [],
      essai: null,
    };
    prs.push(pr);
    // What is not npm's is never merged here: it is only closed when too old, and needs no further reading.
    if (ecosysteme !== "npm") continue;
    try {
      await lirePr({
        api,
        lireArtefact,
        maintenant,
        depot,
        pr,
        essaisDeCollecte,
        changementDeLaCollecte,
        avertissements,
      });
    } catch (erreur) {
      // One pull request that cannot be read is held, never merged, and does not stop the others.
      pr.maj = { ok: false, raison: "illisible" };
      pr.securite = false;
      pr.mergeable = null;
      pr.controles = { verts: false, rouges: [], attente: [], vertDepuis: null };
      pr.relancesControles = [];
      pr.essai = null;
      avertissements.push(`n° ${p.number} : lecture impossible (${nomDeLErreur(erreur)})`);
    }
  }
  return {
    maintenant,
    jourPublie,
    collectesEnCours,
    essais,
    derniereFusion,
    prs,
    lues: { ouvertes: ouvertes.length, dependabot: dependabot.length },
    avertissements,
  };
}

/** What the jobs that follow read: four lists as one line of JSON each, and the notes in the run's summary. */
export function ecrireSorties(
  plan,
  { sortie = process.env.GITHUB_OUTPUT, resume = process.env.GITHUB_STEP_SUMMARY } = {},
) {
  if (sortie) {
    appendFileSync(
      sortie,
      `fusionner=${JSON.stringify(plan.fusionner)}\nrelancer=${JSON.stringify(plan.relancer)}\nfermer=${JSON.stringify(plan.fermer)}\ndesarmer=${JSON.stringify(plan.desarmer)}\n`,
    );
  }
  // The count comes first: « no pull request » must never be a field that was renamed.
  const compte =
    plan.lues === null || plan.lues === undefined
      ? []
      : [`PR ouvertes lues : ${plan.lues.ouvertes} ; de Dependabot : ${plan.lues.dependabot}`];
  const notes = plan.notes.length === 0 ? ["Aucune PR de Dependabot à examiner."] : plan.notes;
  const lignes = [...compte, ...notes].map((n) => `- ${n}`);
  if (resume) appendFileSync(resume, `### Fusion planifiée de Dependabot\n\n${lignes.join("\n")}\n\n`);
  console.log(lignes.join("\n"));
  console.log(
    `à fusionner : ${plan.fusionner.length} ; à relancer : ${plan.relancer.length} ; à fermer : ${plan.fermer.length} ; à désarmer : ${plan.desarmer.length}`,
  );
}

async function principal() {
  const jeton = process.env.GH_TOKEN ?? "";
  const depot = process.env.REPO ?? "";
  if (jeton === "" || !/^[\w.-]+\/[\w.-]+$/.test(depot)) throw new Error("GH_TOKEN et REPO sont exigés");
  const donnees = await recueillir({
    api: clientGithub(jeton),
    lireArtefact: (numeroDeRun) => lireArtefactAvecGh(depot, numeroDeRun),
    maintenant: new Date(),
    depot,
  });
  ecrireSorties(decider(donnees));
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal().catch((erreur) => {
    console.error(`fusion : ${erreur instanceof Error ? erreur.message : "erreur"}`);
    process.exit(1);
  });
}
