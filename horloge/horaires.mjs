// The clock's rules (the owner's point 05, (4); docs/robot.md, « L'horloge »): which scheduled runs of
// sovermap/sovermap GitHub skipped and the clock starts again, which late scheduled runs it cancels, and when it writes
// to the owner. Pure functions, no network: the Worker (horloge/worker.mjs) gives them the runs it read, and the tests
// (tests/horloge.test.ts) prove them, and prove that HORAIRES equals the « cron » lines of the workflows.
// Plain JavaScript, so that Cloudflare runs it as it is (no build); its types: horaires.d.mts.

/**
 * The workflows GitHub schedules, with their « cron » lines, word for word (a test compares them with the files).
 * `relance`: the clock may start it (it has « workflow_dispatch »); `entrees`: what a start by the clock sends, so that
 * it behaves as the scheduled run (deploiement.yml deploys only when the production lags behind « main »).
 */
export const HORAIRES = [
  { fichier: "collecte.yml", crons: ["17 3 * * *", "47 9 * * *", "17 15 * * *"], relance: true },
  { fichier: "archives.yml", crons: ["13 0 1 * *"], relance: true },
  { fichier: "annuaire.yml", crons: ["23 13 * * 1"], relance: true },
  { fichier: "controle-mensuel.yml", crons: ["23 20 2 * *"], relance: true },
  { fichier: "controle-quotidien.yml", crons: ["53 19 * * *"], relance: true },
  { fichier: "copies.yml", crons: ["23 6 3 * *"], relance: true },
  { fichier: "deploiement.yml", crons: ["23 19 * * *"], relance: true, entrees: { rattrapage: "true" } },
  { fichier: "fraicheur.yml", crons: ["41 */6 * * *"], relance: true },
  { fichier: "indexnow.yml", crons: ["47 23 * * *"], relance: true },
  // No « workflow_dispatch »: GitHub's scheduler alone; a skipped week waits for the next one.
  { fichier: "scorecard.yml", crons: ["41 13 * * 0"], relance: false },
];

/** A scheduled run counts as skipped this long after its time (GitHub often starts them 5 to 30 minutes late). */
export const RETARD_MINUTES = 45;
/** A skipped run is started again only within this long after its time (an older one waits for its next turn). */
export const FENETRE_MINUTES = 5 * 60;
/** A run created up to this long before its time covers it (a start by hand just before). */
export const AVANCE_MINUTES = 30;
/** The clock's own turn (its Cloudflare cron, every 15 minutes): one e-mail at most falls in each such slot. */
export const TOUR_MINUTES = 15;
/** The owner is told when the last published collection ended this long ago. */
export const VIEILLE_HEURES = 36;
/** When GitHub cannot be read, the e-mail goes at this time of the UTC day (once a day). */
export const HEURE_ALERTE_GITHUB = 7;

const EN_COURS = new Set(["queued", "in_progress", "waiting", "requested", "pending"]);
const MINUTE = 60_000;

/** One field of a « cron » line: « * », « *\/n », a number, a list and ranges of numbers. */
function champ(texte, valeur) {
  return texte.split(",").some((partie) => {
    if (partie === "*") return true;
    const pas = /^\*\/(\d+)$/.exec(partie);
    if (pas) return valeur % Number(pas[1]) === 0;
    const plage = /^(\d+)-(\d+)$/.exec(partie);
    if (plage) return valeur >= Number(plage[1]) && valeur <= Number(plage[2]);
    return /^\d+$/.test(partie) && Number(partie) === valeur;
  });
}

/** Does this « cron » line (in UTC, as GitHub reads it) fall on this minute? */
export function tombe(cron, instant) {
  const [minute, heure, jour, mois, semaine] = cron.trim().split(/\s+/);
  if (semaine === undefined) return false;
  const d = new Date(instant);
  return (
    champ(minute, d.getUTCMinutes()) &&
    champ(heure, d.getUTCHours()) &&
    champ(jour, d.getUTCDate()) &&
    champ(mois, d.getUTCMonth() + 1) &&
    champ(semaine, d.getUTCDay())
  );
}

/** The last scheduled minute of these « cron » lines at or before `instant`, within a day and a half; or null. */
export function dernierDepart(crons, instant) {
  const fin = Math.floor(instant / MINUTE) * MINUTE;
  for (let t = fin; t > fin - 36 * 60 * MINUTE; t -= MINUTE) {
    if (crons.some((c) => tombe(c, t))) return t;
  }
  return null;
}

const debutDuJour = (instant) => {
  const d = new Date(instant);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

/**
 * A run, as the clock reads it from GitHub: its id, its event (« schedule », « workflow_dispatch », « pull_request »…),
 * its status and conclusion, the time GitHub created it (milliseconds) and whether the clock itself started it.
 * @typedef {{ id: number, evenement: string, statut: string, conclusion: string | null, cree: number, parHorloge: boolean }} Execution
 */

/** A pull request's trial never counts: it is no day's run, and the clock never touches it. */
const duJour = (runs) => runs.filter((r) => r.evenement !== "pull_request");

/**
 * The day's measurement is done or under way: a run of the collection (not a trial) created today (UTC) that ended
 * well, or that still runs. Then the clock never starts another one that day (« jamais une mesure en double »): the
 * workflow's own « jour » job would also stop it.
 */
export function collecteDuJourFaiteOuEnCours(runs, maintenant) {
  const jour = debutDuJour(maintenant);
  return duJour(runs).some((r) => r.cree >= jour && (r.conclusion === "success" || EN_COURS.has(r.statut)));
}

/**
 * The runs to start again, now: for each workflow the clock may start, its last scheduled time between
 * FENETRE_MINUTES and RETARD_MINUTES ago, when no run (by GitHub or by hand, a trial aside) was created since
 * AVANCE_MINUTES before it, and none runs or waits. Two guards: the collection, never twice a day (above); the archive,
 * only on the 1st and only before that day's collection has started (it archives the month that ends with the last
 * published state: after the 1st's collection, that state is the new month's, and the archive is refused).
 * @param {number} maintenant
 * @param {Map<string, Execution[]>} executions the runs of the last day and a half, by workflow file
 * @returns {{ fichier: string, depart: number, entrees: Record<string, string> }[]}
 */
export function aRelancer(maintenant, executions) {
  const relances = [];
  const collecte = executions.get("collecte.yml") ?? [];
  for (const h of HORAIRES) {
    if (!h.relance) continue;
    const depart = dernierDepart(h.crons, maintenant - RETARD_MINUTES * MINUTE);
    if (depart === null || depart < maintenant - FENETRE_MINUTES * MINUTE) continue;
    const runs = duJour(executions.get(h.fichier) ?? []);
    if (runs.some((r) => EN_COURS.has(r.statut))) continue;
    if (runs.some((r) => r.cree >= depart - AVANCE_MINUTES * MINUTE)) continue;
    if (h.fichier === "collecte.yml" && collecteDuJourFaiteOuEnCours(collecte, maintenant)) continue;
    if (h.fichier === "archives.yml") {
      const jour = debutDuJour(maintenant);
      if (new Date(maintenant).getUTCDate() !== 1) continue;
      if (duJour(collecte).some((r) => r.cree >= jour)) continue;
    }
    relances.push({ fichier: h.fichier, depart, entrees: { ...(h.entrees ?? {}) } });
  }
  return relances;
}

/**
 * The late scheduled runs to cancel: a run of GitHub's scheduler that came after the clock had started the same
 * scheduled time again, and that still waits or runs, while the clock's run did not fail (if it failed, GitHub's run is
 * kept: it is the day's second chance). Never a trial, never a run started by hand.
 * @param {Map<string, Execution[]>} executions
 * @returns {{ fichier: string, id: number }[]}
 */
export function aAnnuler(executions) {
  const annulations = [];
  for (const h of HORAIRES) {
    if (!h.relance) continue;
    const runs = executions.get(h.fichier) ?? [];
    for (const tardif of runs) {
      if (tardif.evenement !== "schedule" || !EN_COURS.has(tardif.statut)) continue;
      const depart = dernierDepart(h.crons, tardif.cree);
      if (depart === null) continue;
      const relance = runs.find(
        (r) =>
          r.parHorloge &&
          r.evenement === "workflow_dispatch" &&
          r.cree < tardif.cree &&
          dernierDepart(h.crons, r.cree) === depart &&
          r.conclusion !== "failure" &&
          r.conclusion !== "cancelled" &&
          r.conclusion !== "timed_out",
      );
      if (relance !== undefined) annulations.push({ fichier: h.fichier, id: tardif.id });
    }
  }
  return annulations;
}

/**
 * Should the clock write to the owner now about the data's age? Once a day for as long as the last published
 * collection is older than VIEILLE_HEURES: in the clock's first turn after that age, then every 24 hours (no state:
 * the time alone decides, one turn of TOUR_MINUTES a day).
 * @param {number} maintenant
 * @param {number | null} finDeLaCollecte when the last published collection ended (milliseconds), or null if unread
 */
export function alerteVieille(maintenant, finDeLaCollecte) {
  if (finDeLaCollecte === null) return false;
  const depuis = maintenant - (finDeLaCollecte + VIEILLE_HEURES * 60 * MINUTE);
  if (depuis < 0) return false;
  return depuis % (24 * 60 * MINUTE) < TOUR_MINUTES * MINUTE;
}

/** Should the clock write to the owner now that it cannot read GitHub? In its turn at HEURE_ALERTE_GITHUB, once a day. */
export function alerteGithub(maintenant) {
  const d = new Date(maintenant);
  return d.getUTCHours() === HEURE_ALERTE_GITHUB && d.getUTCMinutes() < TOUR_MINUTES;
}
