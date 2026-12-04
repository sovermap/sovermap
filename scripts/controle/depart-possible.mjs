// Does a start of the day's collection remain possible? (the owner's answer to point 12, 04/12/2026): the job « alerter »
// of collecte.yml opens the issue « Collecte bloquée » and sends its e-mail only when none does.
//   node scripts/controle/depart-possible.mjs <jour AAAA-MM-JJ> <commit> <maintenant ISO> <executions.json> <caches.json>...
// <caches.json>: one or more `gh cache list --key <prefix of the day> --json key,createdAt` (the job lists the four prefixes of
// the day apart, as its « jour » job does); <executions.json>: `gh run list --workflow collecte.yml --json createdAt,event`
// (the pull requests' trials are left out here; a trial started by hand counts, as for the clock: politeness to the servers
// comes before the data's freshness, docs/robot.md). The rules are horloge/horaires.mjs's
// (`departRestePossible`, proved by tests/horloge.test.ts). It prints its sentence, and writes `possible=true|false` and
// `raison=…` to GITHUB_OUTPUT. Plain Node.js, no dependency, no network: it reads two files and answers.
import { appendFileSync, readFileSync } from "node:fs";
import { departRestePossible } from "../../horloge/horaires.mjs";

const [jour, sha, maintenant, fichierExecutions, ...fichiersCaches] = process.argv.slice(2);
if (
  !/^\d{4}-\d{2}-\d{2}$/.test(jour ?? "") ||
  !/^[0-9a-f]{40}$/.test(sha ?? "") ||
  Number.isNaN(Date.parse(maintenant ?? "")) ||
  fichierExecutions === undefined ||
  fichiersCaches.length === 0
) {
  console.error("usage : depart-possible.mjs <AAAA-MM-JJ> <commit> <instant ISO> <executions.json> <caches.json>...");
  process.exit(2);
}
const lire = (fichier) => {
  const valeur = JSON.parse(readFileSync(fichier ?? "", "utf8"));
  if (!Array.isArray(valeur)) throw new Error(`${fichier} : une liste attendue`);
  return valeur;
};
const caches = fichiersCaches
  .flatMap(lire)
  .filter((c) => typeof c?.key === "string" && typeof c?.createdAt === "string");
const creations = lire(fichierExecutions)
  .filter((r) => r?.event !== "pull_request" && typeof r?.createdAt === "string" && r.createdAt.startsWith(jour))
  .map((r) => Date.parse(r.createdAt))
  .filter((t) => !Number.isNaN(t));
const { possible, raison } = departRestePossible({ maintenant: Date.parse(maintenant), jour, sha, caches, creations });
console.log(`depart : ${possible ? "un départ reste possible" : "plus aucun départ possible"} : ${raison}`);
if (process.env["GITHUB_OUTPUT"])
  appendFileSync(process.env["GITHUB_OUTPUT"], `possible=${possible}\nraison=${raison}\n`);
