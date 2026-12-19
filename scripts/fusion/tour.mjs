// One turn of the planned merge of Dependabot (.github/workflows/fusion-planifiee.yml, job « lire »): it reads GitHub
// with a token that cannot write, hands the facts to the rules (scripts/fusion/regles.mjs: `decider`), and writes the plan,
// as three lists of numbers and hashes, to GITHUB_OUTPUT. It changes nothing itself: the jobs that follow hold the
// rights, each its own, and run fixed commands on those numbers.
//   node scripts/fusion/tour.mjs
// Environment: GH_TOKEN, REPO (owner/name); GITHUB_OUTPUT and GITHUB_STEP_SUMMARY when they are set.
// Plain Node.js, without any dependency and without `npm ci`. It never prints a title, a text or a branch name of a
// pull request (words of third parties): numbers and states only. The only program it starts is `gh run download`, to
// read the report of a trial.
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { decider, etatDeLEssai, etatDesControles, examinerMiseAJour, relancesDeControles } from "./regles.mjs";

class ErreurApi extends Error {
  constructor(statut, chemin) {
    super(`HTTP ${statut} sur ${chemin.split("?")[0]}`);
    this.statut = statut;
  }
}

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

/** The report and the summary of a trial, from the artifact « collecte » of its run; null when they cannot be read. */
export function lireArtefactAvecGh(depot, numeroDeRun) {
  const dossier = mkdtempSync(path.join(tmpdir(), "essai-"));
  try {
    execFileSync(
      "gh",
      ["run", "download", String(numeroDeRun), "--repo", depot, "--name", "collecte", "--dir", dossier],
      {
        stdio: ["ignore", "ignore", "pipe"],
        timeout: 5 * 60_000,
      },
    );
    return {
      rapport: JSON.parse(readFileSync(path.join(dossier, "rapport.json"), "utf8")),
      resume: readFileSync(path.join(dossier, "resume.md"), "utf8"),
    };
  } catch {
    return null;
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

/**
 * The facts of the turn, as `decider` takes them. `api`: a reader of the API; `lireArtefact(numeroDeRun)`: a trial's
 * report and summary, or null; `maintenant`: the moment of the turn.
 */
export async function recueillir({ api, lireArtefact, maintenant, depot }) {
  const ouvertes = await api(`repos/${depot}/pulls?state=open&per_page=100`);
  // The author, the repository and the base, never the actor of an event (spoofable): the bot's own pull requests into main.
  const dependabot = ouvertes.filter(
    (p) =>
      p.user?.login === "dependabot[bot]" &&
      p.user?.type === "Bot" &&
      p.base?.ref === "main" &&
      p.head?.repo?.full_name === depot,
  );
  const jourPublie = await jourPublieDe(api, depot);
  const recentes = (await api(`repos/${depot}/actions/workflows/collecte.yml/runs?per_page=50`)).workflow_runs;
  const collectesEnCours = recentes.filter((r) => r.event !== "pull_request" && r.status !== "completed").length;
  const essaisDeCollecte = (
    await api(`repos/${depot}/actions/workflows/collecte.yml/runs?event=pull_request&per_page=100`)
  ).workflow_runs;
  const finis = essaisDeCollecte.filter((r) => r.status === "completed").map((r) => Date.parse(r.updated_at));
  const essais = {
    enCours: essaisDeCollecte.filter((r) => r.status !== "completed").length,
    derniereFin: finis.length === 0 ? null : new Date(Math.max(...finis)).toISOString(),
  };

  const prs = [];
  for (const p of dependabot) {
    const sha = p.head.sha;
    const ecosysteme = ECOSYSTEMES.find(([prefixe]) => String(p.head.ref).startsWith(prefixe))?.[1] ?? "autre";
    const pr = {
      numero: p.number,
      sha,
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

    const detail = await api(`repos/${depot}/pulls/${p.number}`);
    pr.mergeable = typeof detail.mergeable === "boolean" ? detail.mergeable : null;
    const fichiers = (await api(`repos/${depot}/pulls/${p.number}/files?per_page=100`)).map((f) => f.filename);
    if (fichiers.length === 100 || fichiers.some((f) => f !== "package.json" && f !== "package-lock.json")) {
      pr.maj = { ok: false, raison: "elle change d'autres fichiers que package.json et package-lock.json" };
    } else {
      // The two sides of the change: the merge base of the pull request and its head.
      const comparaison = await api(`repos/${depot}/compare/main...${sha}?per_page=1`);
      const base = comparaison.merge_base_commit?.sha;
      if (typeof base !== "string" || !/^[0-9a-f]{40}$/.test(base)) throw new Error("la base de la PR ne se lit pas");
      const lire = async (fichier, ref) =>
        JSON.parse(await api(`repos/${depot}/contents/${fichier}?ref=${ref}`, { brut: true }));
      pr.maj = examinerMiseAJour({
        fichiers,
        manifeste: { avant: await lire("package.json", base), apres: await lire("package.json", sha) },
        verrou: { avant: await lire("package-lock.json", base), apres: await lire("package-lock.json", sha) },
      });
    }

    const controles = (await api(`repos/${depot}/commits/${sha}/check-runs?per_page=100`)).check_runs;
    pr.controles = etatDesControles(controles);
    if (pr.controles.rouges.length > 0) {
      pr.relancesControles = relancesDeControles(
        (await api(`repos/${depot}/actions/runs?head_sha=${sha}&per_page=50`)).workflow_runs,
        sha,
      );
    }

    // The trial of the collection, for this exact commit, only for what touches the collection.
    if (pr.maj.ok === true && pr.maj.collecte === true) {
      const run = essaisDeCollecte.find((r) => r.head_sha === sha && r.head_repository?.full_name === depot) ?? null;
      let jobs = null;
      let artefact = null;
      let lecture = null;
      if (run !== null && run.status === "completed" && run.conclusion === "success") {
        jobs = (await api(`repos/${depot}/actions/runs/${run.id}/jobs?filter=latest&per_page=100`)).jobs;
        artefact =
          (await api(`repos/${depot}/actions/runs/${run.id}/artifacts?per_page=100`)).artifacts.find(
            (a) => a.name === "collecte",
          ) ?? null;
        if (artefact !== null && !artefact.expired) lecture = await lireArtefact(run.id);
      }
      pr.essai = etatDeLEssai({ run, jobs, artefact, lecture });
    }
  }
  return { maintenant, jourPublie, collectesEnCours, essais, prs };
}

/** What the jobs that follow read: three lists as one line of JSON each, and the notes in the run's summary. */
export function ecrireSorties(
  plan,
  { sortie = process.env.GITHUB_OUTPUT, resume = process.env.GITHUB_STEP_SUMMARY } = {},
) {
  if (sortie) {
    appendFileSync(
      sortie,
      `fusionner=${JSON.stringify(plan.fusionner)}\nrelancer=${JSON.stringify(plan.relancer)}\nfermer=${JSON.stringify(plan.fermer)}\n`,
    );
  }
  const lignes = plan.notes.length === 0 ? ["Aucune PR de Dependabot ouverte."] : plan.notes.map((n) => `- ${n}`);
  if (resume) appendFileSync(resume, `### Fusion planifiée de Dependabot\n\n${lignes.join("\n")}\n\n`);
  console.log(lignes.join("\n"));
  console.log(
    `à fusionner : ${plan.fusionner.length} ; à relancer : ${plan.relancer.length} ; à fermer : ${plan.fermer.length}`,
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
