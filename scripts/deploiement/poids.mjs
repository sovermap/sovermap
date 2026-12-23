// What the deployment in production weighs, read where its build said it: in one line of the build's log
// (scripts/poids-deploiement.ts), which Vercel gives by its API. The next job holds it against the budget
// (.github/workflows/deploiement.yml, « poids »). Plain Node.js and the project's own scripts: the token meets no package.
// It prints a weight and counts: never an address, a team, a token, nor any other line of the log.
//   node scripts/deploiement/poids.mjs
// The token is read from JETON_VERCEL or VERCEL_TOKEN, the team and the project from VERCEL_ORG_ID and VERCEL_PROJECT_ID,
// or from .vercel/project.json when run from the PC, as nettoyer.mjs does.
import { appendFileSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { PROJET } from "../lib/vercel-cli.mjs";
import { poidsDuJournal } from "../poids-deploiement.ts";

/** Three readings at most, ten seconds apart: a log may come a little after its deployment. */
const ESSAIS = 3;

/**
 * The weight said by the build of the current production. `lu` is false when Vercel gave no log: nothing is then known.
 * `lu` with a null weight: the log is there, and no line of it says a weight.
 * @param {(chemin: string, requete?: string) => Promise<{ code: number, j: unknown }>} appel
 * @param {string} projectId
 * @param {number} pauseMs
 */
export async function lirePoidsDeLaProduction(appel, projectId, pauseMs = 10_000) {
  let lu = false;
  for (let essai = 1; essai <= ESSAIS; essai += 1) {
    if (essai > 1) await new Promise((fini) => setTimeout(fini, pauseMs));
    const projet = await appel(`/v9/projects/${encodeURIComponent(projectId)}`);
    const p = /** @type {{ name?: unknown, targets?: { production?: { id?: unknown } } } | null} */ (projet.j);
    const id = p?.targets?.production?.id;
    if (projet.code !== 200 || p?.name !== PROJET || typeof id !== "string") continue;
    const journal = await appel(
      `/v3/deployments/${encodeURIComponent(id)}/events`,
      "builds=1&direction=forward&limit=-1",
    );
    if (journal.code !== 200 || !Array.isArray(journal.j) || journal.j.length === 0) continue;
    lu = true;
    const poids = poidsDuJournal(journal.j.map((e) => String(e?.text ?? e?.payload?.text ?? "").trim()));
    if (poids !== null) return { lu, poids };
  }
  return { lu, poids: null };
}

async function principal() {
  const jeton = process.env["JETON_VERCEL"] ?? process.env["VERCEL_TOKEN"] ?? "";
  if (jeton === "") {
    console.log("poids : jeton absent");
    return 1;
  }
  let projectId = process.env["VERCEL_PROJECT_ID"] ?? "";
  let orgId = process.env["VERCEL_ORG_ID"] ?? "";
  if (projectId === "" || orgId === "") {
    const lien = JSON.parse(readFileSync(".vercel/project.json", "utf8"));
    projectId = String(lien.projectId ?? "");
    orgId = String(lien.orgId ?? "");
  }
  const { lu, poids } = await lirePoidsDeLaProduction(async (chemin, requete = "") => {
    const suite = `teamId=${encodeURIComponent(orgId)}${requete === "" ? "" : `&${requete}`}`;
    try {
      const r = await fetch(`https://api.vercel.com${chemin}?${suite}`, {
        headers: { Authorization: `Bearer ${jeton}` },
        signal: AbortSignal.timeout(30_000),
      });
      return { code: r.status, j: await r.json().catch(() => null) };
    } catch {
      return { code: 0, j: null };
    }
  }, projectId);
  console.log(
    poids !== null
      ? `poids : ${(poids.octets / 1e6).toFixed(1)} Mo, ${poids.pages} pages, ${poids.fichiers} fichiers`
      : `poids : ${lu ? "le journal de la construction ne le dit pas" : "le journal de la construction ne se lit pas"}`,
  );
  // The weight is written back from what was read and checked, never copied from the log.
  if (process.env["GITHUB_OUTPUT"]) {
    appendFileSync(process.env["GITHUB_OUTPUT"], `lu=${lu}\npoids=${poids === null ? "" : JSON.stringify(poids)}\n`);
  }
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  principal().then(
    (code) => process.exit(code),
    (erreur) => {
      console.log(`poids : ${erreur instanceof Error ? erreur.name : "erreur"}`);
      process.exit(1);
    },
  );
}
