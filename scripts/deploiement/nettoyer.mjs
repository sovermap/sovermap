// Deletes the old deployments of the project once a deployment has succeeded, so that the storage of the shared plan
// stays small: the current production and the two before it are kept (the way back), and so is every deployment that
// carries an address now or is still being built, and every preview made in the last twelve hours (it is being checked
// before a merge). Everything else (older productions, older previews, failed or cancelled ones) is deleted, one by
// one, the oldest first, after Vercel itself has said that the project is sovermap and that the deployment is its.
// It prints counts and short identifiers only: never an address, a team, a token.
//   node scripts/deploiement/nettoyer.mjs [--essai] [--avant]
// `--avant` is the cleaning made BEFORE a deployment: the current production and the one before it only are kept, so
// that with the new one the project never holds more than three productions at once. `--essai` reads and plans,
// deletes nothing. The token is read from JETON_VERCEL or VERCEL_TOKEN, the team and the
// project from VERCEL_ORG_ID and VERCEL_PROJECT_ID, or from .vercel/project.json when run from the PC.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import {
  PRODUCTIONS_GARDEES,
  PROJET,
  productionsGardees,
  suppressionAncienneRefusee,
  suppressionRefusee,
} from "../lib/vercel-cli.mjs";

/** The most deletions of one run, the oldest first: the rest waits for the next deployment (a backlog never stops it). */
export const SUPPRESSIONS_MAX = 40;
/** A preview younger than this is kept: the maintainer runs the production's checks on it before a merge. */
export const AGE_APERCU_MS = 12 * 3_600_000;
/** States in which a deployment is over: a deployment being built or queued is never deleted. */
const ETATS_FINIS = new Set(["READY", "ERROR", "CANCELED"]);

/**
 * Which deployments are candidates for deletion, from Vercel's list of the project (GET /v6/deployments). `courante`:
 * the id of the production the project names now. Nothing is a candidate when the production cannot be told (the list
 * holds no ready production, or the current one is unknown): an unreadable situation deletes nothing. The candidates
 * come oldest first.
 * @param {unknown} liste
 * @param {unknown} courante
 * @param {number} maintenant the time now, in milliseconds
 * @param {number} combien how many productions are kept, the current one included
 * @returns {{ gardees: string[], candidats: string[], enCours: number, recents: number } | null}
 */
export function planDeNettoyage(liste, courante, maintenant = Date.now(), combien = PRODUCTIONS_GARDEES) {
  if (typeof courante !== "string" || courante === "") return null;
  const gardees = productionsGardees(liste, combien);
  if (gardees === null) return null;
  if (!gardees.includes(courante)) gardees.push(courante);
  const brut = /** @type {{ deployments?: unknown }} */ (liste).deployments;
  const lus = Array.isArray(brut) ? brut : [];
  const examines = [];
  let enCours = 0;
  let recents = 0;
  for (const x of lus) {
    const d =
      /** @type {{ uid?: unknown, state?: unknown, readyState?: unknown, target?: unknown, created?: unknown }} */ (x);
    if (typeof d?.uid !== "string" || gardees.includes(d.uid)) continue;
    const etat = String(d.state ?? d.readyState ?? "");
    if (!ETATS_FINIS.has(etat)) {
      if (etat !== "DELETED") enCours += 1;
      continue;
    }
    const cree = Number(d.created);
    // A preview made a few hours ago is kept; one whose age is unknown too.
    if (d.target !== "production" && !(Number.isFinite(cree) && maintenant - cree >= AGE_APERCU_MS)) {
      recents += 1;
      continue;
    }
    examines.push({ uid: d.uid, cree: Number.isFinite(cree) ? cree : 0 });
  }
  const candidats = examines.sort((a, b) => a.cree - b.cree).map((e) => e.uid);
  return { gardees, candidats, enCours, recents };
}

/**
 * The reason a candidate is not deleted, or null. Production or preview, the record read from Vercel must be the
 * project's, and no address may be carried now (read from Vercel, never from the record's own list of old addresses).
 * @param {unknown} vu GET /v13/deployments/<id>
 * @param {string} projectId
 * @param {string[]} gardees
 * @param {unknown[] | null} aliasActuels
 */
export function refusDeSuppression(vu, projectId, gardees, aliasActuels) {
  const d = /** @type {{ target?: unknown } | null} */ (vu);
  if (d !== null && typeof d === "object" && d.target === "production") {
    return suppressionAncienneRefusee(vu, projectId, gardees, aliasActuels);
  }
  const refus = suppressionRefusee(vu, projectId);
  if (refus !== null) return refus;
  if (aliasActuels === null) return "adresses illisibles";
  return aliasActuels.length > 0 ? "porte une adresse" : null;
}

async function principal() {
  const essai = process.argv.includes("--essai");
  const avant = process.argv.includes("--avant");
  const inconnus = process.argv.slice(2).filter((a) => a !== "--essai" && a !== "--avant");
  if (inconnus.length > 0) {
    console.log("nettoyer : seules les options --essai et --avant existent");
    return 2;
  }
  // Before a deployment, one production fewer is kept: the new one takes the place.
  const combien = avant ? PRODUCTIONS_GARDEES - 1 : PRODUCTIONS_GARDEES;
  const jeton = process.env["JETON_VERCEL"] ?? process.env["VERCEL_TOKEN"] ?? "";
  if (jeton === "") {
    console.log("nettoyer : jeton absent");
    return 1;
  }
  let projectId = process.env["VERCEL_PROJECT_ID"] ?? "";
  let orgId = process.env["VERCEL_ORG_ID"] ?? "";
  if (projectId === "" || orgId === "") {
    const lien = JSON.parse(readFileSync(".vercel/project.json", "utf8"));
    projectId = String(lien.projectId ?? "");
    orgId = String(lien.orgId ?? "");
  }
  if (projectId === "" || orgId === "") {
    console.log("nettoyer : projet ou équipe absents");
    return 1;
  }
  const equipe = `teamId=${encodeURIComponent(orgId)}`;
  const appel = async (methode, chemin, requete = "") => {
    const r = await fetch(`https://api.vercel.com${chemin}?${equipe}${requete === "" ? "" : `&${requete}`}`, {
      method: methode,
      headers: { Authorization: `Bearer ${jeton}` },
    });
    let j = null;
    try {
      j = await r.json();
    } catch {
      j = null;
    }
    return { code: r.status, j };
  };

  const projet = await appel("GET", `/v9/projects/${encodeURIComponent(projectId)}`);
  if (projet.code !== 200 || projet.j?.name !== PROJET) {
    console.log("nettoyer : le projet lié n'est pas sovermap (ou illisible) : rien n'est supprimé");
    return 1;
  }
  // The whole list of the project, newest first, a hundred at a time.
  let tous = [];
  let suite = "";
  for (let page = 0; page < 20; page += 1) {
    const l = await appel("GET", "/v6/deployments", `projectId=${encodeURIComponent(projectId)}&limit=100${suite}`);
    if (l.code !== 200 || !Array.isArray(l.j?.deployments)) {
      console.log(`nettoyer : liste illisible (HTTP ${l.code}) : rien n'est supprimé`);
      return 1;
    }
    tous = tous.concat(l.j.deployments);
    if (!l.j.pagination?.next) break;
    suite = `&until=${l.j.pagination.next}`;
  }
  const plan = planDeNettoyage({ deployments: tous }, projet.j?.targets?.production?.id, Date.now(), combien);
  if (plan === null) {
    console.log("nettoyer : la production en cours ne se lit pas : rien n'est supprimé");
    return 1;
  }
  console.log(
    `nettoyer : ${tous.length} déploiements ; gardés (production en cours et ${combien - 1} avant) : ${plan.gardees.length} ; en construction : ${plan.enCours} ; aperçus récents gardés : ${plan.recents} ; à examiner : ${plan.candidats.length}${essai ? " (essai : rien n'est supprimé)" : ""}`,
  );
  // The oldest first, a few dozen at a time: a backlog is cleared over the next deployments, and said.
  const reste = Math.max(0, plan.candidats.length - SUPPRESSIONS_MAX);
  if (reste > 0) {
    console.log(
      `::warning::nettoyer : ${reste} déploiements attendent le prochain passage (${SUPPRESSIONS_MAX} au plus à chaque fois).`,
    );
  }
  let supprimes = 0;
  let refuses = 0;
  let echecs = 0;
  for (const id of plan.candidats.slice(0, SUPPRESSIONS_MAX)) {
    const vu = await appel("GET", `/v13/deployments/${id}`);
    const alias = await appel("GET", `/v2/deployments/${id}/aliases`);
    const actuels = alias.code === 200 && Array.isArray(alias.j?.aliases) ? alias.j.aliases.map((a) => a?.alias) : null;
    const refus = refusDeSuppression(vu.code === 200 ? vu.j : null, projectId, plan.gardees, actuels);
    const court = id.slice(0, 12);
    if (refus !== null) {
      refuses += 1;
      console.log(`  ${court} : gardé (${refus})`);
      continue;
    }
    if (essai) {
      supprimes += 1;
      console.log(`  ${court} : serait supprimé`);
      continue;
    }
    const s = await appel("DELETE", `/v13/deployments/${id}`);
    if (s.code === 200) {
      supprimes += 1;
      console.log(`  ${court} : supprimé`);
    } else {
      echecs += 1;
      console.log(`  ${court} : suppression refusée par Vercel (HTTP ${s.code})`);
    }
    // At least a second between two calls that change something.
    await new Promise((fini) => setTimeout(fini, 1000));
  }
  console.log(
    `nettoyer : ${essai ? "à supprimer" : "supprimés"} : ${supprimes} ; gardés après examen : ${refuses} ; échecs : ${echecs}`,
  );
  // A failed deletion is told (an annotation of the run), not a reason to turn the deployment red: the next one tries again.
  if (echecs > 0) console.log(`::warning::nettoyer : ${echecs} suppressions refusées par Vercel.`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  principal().then(
    (code) => process.exit(code),
    (erreur) => {
      console.log(`nettoyer : ${erreur instanceof Error ? erreur.name : "erreur"}`);
      process.exit(1);
    },
  );
}
