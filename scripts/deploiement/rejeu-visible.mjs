// Does a new replay of the history change anything a visitor reads? The replay (rejeu.yml) rewrites
// rejeu/historique-rejoue.json in the « donnees » branch every day; a deployment follows, and each deployment weighs
// close to a gigabyte of the storage (docs/quotas.md). When that file is the only one that changed since the pages
// served, and the pages would read the same from the new one, the workflow « Déploiement » deploys nothing.
//
// What the Quality page reads of the file (lib/donnees/historique.ts, lireRejeu and serieAvecRejeu): its rules (method,
// referentials, links raised by the providers' files), its days, and, of its excluded days, only two facts: is there one
// before the first day shown, is there one after it. The first day shown is never later than the first replayed day (F
// below). The day of the collection that the pages serve is always the measured one, never the replayed one: the replay
// adds it to its days every afternoon, and nothing on the page moves. Any doubt is a deployment.
//
// Usage: node scripts/deploiement/rejeu-visible.mjs <served.json> <new.json> [<day served, YYYY-MM-DD>]
//        → exit 0 : nothing visible changes ; 1 : deploy.
// Plain Node.js, no package, no network: the workflow runs it in a job that holds no secret.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const estObjet = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

/** A day of the calendar written YYYY-MM-DD (« 2026-02-30 » is not one). */
function estJour(t) {
  if (typeof t !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const ms = Date.parse(`${t}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === t;
}

/** A value written the same way whatever the order of its keys. */
function canon(v) {
  if (Array.isArray(v)) return `[${v.map(canon).join(",")}]`;
  if (estObjet(v)) {
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canon(v[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v) ?? "null";
}

/** The excluded days of a replay that are days of the calendar, in order. */
export function joursExclus(fichier) {
  const exclus = Array.isArray(fichier.exclus) ? fichier.exclus : [];
  return exclus.flatMap((e) => (estObjet(e) && estJour(e.date) ? [e.date] : [])).sort();
}

/**
 * True when the pages read the same from the new replay as from the served one.
 * @param {unknown} servi the file the served pages were built from
 * @param {unknown} nouveau the file of the data branch now
 * @param {string} [jourServi] the day of the collection that the served pages show: measured, so its replay is not read
 */
export function sansEffetVisible(servi, nouveau, jourServi) {
  if (!estObjet(servi) || !estObjet(nouveau)) return false;
  if (!Array.isArray(servi.jours) || !Array.isArray(nouveau.jours)) return false;
  // What is drawn from the file: its rules and its days, to the letter.
  if (canon(servi.methode) !== canon(nouveau.methode)) return false;
  if (canon(servi.referentiels) !== canon(nouveau.referentiels)) return false;
  if (canon(servi.fournisseurs) !== canon(nouveau.fournisseurs)) return false;
  const lus = (fichier) => fichier.jours.filter((j) => !estJour(jourServi) || !estObjet(j) || j.date !== jourServi);
  const joursLus = lus(nouveau);
  if (canon(lus(servi)) !== canon(joursLus)) return false;
  // The first replayed day: the first day shown is this one or an earlier measured one, never a later one.
  const jours = joursLus.flatMap((j) => (estObjet(j) && estJour(j.date) ? [j.date] : []));
  if (jours.length === 0 || jours.length !== joursLus.length) return false;
  const premier = [...jours].sort()[0];
  if (premier === undefined) return false;
  const [avant, apres] = [joursExclus(servi), joursExclus(nouveau)];
  if (avant.length === 0 || apres.length === 0) return avant.length === apres.length;
  const [minAvant, maxAvant, minApres, maxApres] = [avant[0], avant.at(-1), apres[0], apres.at(-1)];
  if (minAvant === undefined || maxAvant === undefined || minApres === undefined || maxApres === undefined)
    return false;
  // « An excluded day before the first day shown » holds for the first day shown P whenever the earliest excluded day is
  // before P. For every P up to the first replayed day, it reads the same when the earliest one is the same, or when both
  // earliest ones are not before that day (it is false for all of them).
  const ecartes = minAvant === minApres || (minAvant >= premier && minApres >= premier);
  // « An excluded day after it » holds when the latest excluded day is after P: it reads the same when the latest one is the
  // same, or when both are after the first replayed day (it is true for all of them).
  const autres = maxAvant === maxApres || (maxAvant > premier && maxApres > premier);
  return ecartes && autres;
}

function lire(chemin) {
  try {
    return JSON.parse(readFileSync(chemin, "utf8"));
  } catch {
    return null;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [servi, nouveau, jourServi] = process.argv.slice(2);
  if (servi === undefined || nouveau === undefined) {
    console.error("usage : node scripts/deploiement/rejeu-visible.mjs <servi.json> <nouveau.json> [<jour servi>]");
    process.exit(1);
  }
  const sans = sansEffetVisible(lire(servi), lire(nouveau), jourServi);
  console.log(sans ? "rejeu : rien de visible ne change" : "rejeu : le visiteur lirait autre chose, ou le doute reste");
  process.exit(sans ? 0 : 1);
}
