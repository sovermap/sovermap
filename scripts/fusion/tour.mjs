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
import { decider, etatDeLEssai, etatDesControles, examinerMiseAJour, relancesDeControles } from "./regles.mjs";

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
 * that holds the list (« workflow_runs », « check_runs »), or null when the answer is the list.
 */
export async function toutesLesPages(api, chemin, { cle = null, max = 10 } = {}) {
  const items = [];
  for (let page = 1; page <= max; page += 1) {
    const reponse = await api(`${chemin}${chemin.includes("?") ? "&" : "?"}per_page=100&page=${page}`);
    const liste = cle === null ? reponse : reponse?.[cle];
    if (!Array.isArray(liste)) throw new Error(`la réponse de ${chemin.split("?")[0]} n'est pas une liste`);
    items.push(...liste);
    if (liste.length < 100) break;
  }
  return items;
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
 * What one pull request of npm needs to be judged: the change of its files, the checks of its exact commit, and, when it
 * touches the collection, the trial of that commit. It fills `pr`; any failure is for the caller to hold.
 */
async function lirePr({ api, lireArtefact, maintenant, depot, pr, essaisDeCollecte }) {
  const { sha, numero } = pr;
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error("l'empreinte du commit ne se lit pas");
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
    pr.maj = examinerMiseAJour({
      fichiers: noms,
      manifeste: { avant: await lire("package.json", base), apres: await lire("package.json", sha) },
      verrou: { avant: await lire("package-lock.json", base), apres: await lire("package-lock.json", sha) },
    });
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
    const run = essaisDeCollecte.find((r) => r.head_sha === sha && r.head_repository?.full_name === depot) ?? null;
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
    pr.essai = etatDeLEssai({ run, jobs, artefact, lecture, maintenant });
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
  const recentes = (await api(`repos/${depot}/actions/workflows/collecte.yml/runs?per_page=50`)).workflow_runs;
  const collectesEnCours = recentes.filter((r) => r.event !== "pull_request" && r.status !== "completed").length;
  const essaisDeCollecte = await toutesLesPages(
    api,
    `repos/${depot}/actions/workflows/collecte.yml/runs?event=pull_request`,
    {
      cle: "workflow_runs",
      max: 3,
    },
  );
  const finis = essaisDeCollecte.filter((r) => r.status === "completed").map((r) => Date.parse(r.updated_at));
  const essais = {
    enCours: essaisDeCollecte.filter((r) => r.status !== "completed").length,
    derniereFin: finis.length === 0 ? null : new Date(Math.max(...finis)).toISOString(),
  };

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
      controles: { verts: false, rouges: [], attente: [], vertDepuis: null },
      relancesControles: [],
      essai: null,
    };
    prs.push(pr);
    // What is not npm's is never merged here: it is only closed when too old, and needs no further reading.
    if (ecosysteme !== "npm") continue;
    try {
      await lirePr({ api, lireArtefact, maintenant, depot, pr, essaisDeCollecte });
    } catch (erreur) {
      // One pull request that cannot be read is held, never merged, and does not stop the others.
      pr.maj = { ok: false, raison: "illisible" };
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
