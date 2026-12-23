// The clock's rules (docs/robot.md, « L'horloge »): which scheduled runs of
// sovermap/sovermap GitHub skipped and the clock starts again, which late scheduled runs it cancels, which workflows
// GitHub disabled for inactivity and the clock enables again, and the one case in which it writes to the owner. Pure functions, no network: the Worker (horloge/worker.mjs) gives them the runs it read, and the tests
// (tests/horloge.test.ts) prove them, and prove that HORAIRES equals the « cron » lines of the workflows.
// Plain JavaScript, so that Cloudflare runs it as it is (no build); its types: horaires.d.mts. Cheap on purpose: the
// free plan gives a turn 10 ms of processor (the fresh review of PR 17): a time is searched hour by hour, never minute
// by minute, and each « cron » line is read once.

/**
 * The workflows GitHub schedules, with their « cron » lines, word for word (a test compares them with the files).
 * `relance`: the clock may start it (it has « workflow_dispatch »); `entrees`: what a start by the clock sends, so that
 * it behaves as the scheduled run (deploiement.yml then deploys only what the production lacks of the data, or tries again
 * after a deployment that failed).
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
  { fichier: "rejeu.yml", crons: ["43 13 * * *"], relance: true },
  // A start by the clock does the real rotation (the dispatch default is a dry run); the workflow itself decides if it is due.
  // The Monday one only reads the key and its settings: a missed start of it is relaunched as the evening's decision, which
  // is harmless, and the next Monday reads again.
  { fichier: "rotation.yml", crons: ["7 21 * * *", "37 21 * * 1"], relance: true, entrees: { mode: "ecrire" } },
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
/**
 * The clock's one e-mail, when GitHub refuses the clock's own application (its key, the application or its installation):
 * only its owner can mend that. It goes in the first turn of this hour (UTC), on a Monday: once a week at most.
 */
export const HEURE_ALERTE = 7;

/** A run that has not ended: it runs, or waits in a queue. */
const EN_COURS = new Set(["queued", "in_progress", "waiting", "requested", "pending"]);
/** A run that waits and has not started: the only kind the clock ever cancels (the fresh review of PR 17). */
const EN_ATTENTE = new Set(["queued", "waiting", "requested", "pending"]);
const MINUTE = 60_000;
const HEURE = 60 * MINUTE;

/**
 * One field of a « cron » line, as a set of numbers: « * » (null: any), « *\/n » (from the field's first value), a
 * number, a list and ranges of numbers. Any other form (names, steps of a range, 7 for Sunday) is refused: a line the
 * clock cannot read the way GitHub does must never start a run GitHub does not plan.
 */
function ensemble(texte, min, max) {
  if (texte === "*") return null;
  const valeurs = new Set();
  for (const partie of texte.split(",")) {
    const pas = /^\*\/(\d+)$/.exec(partie);
    const plage = /^(\d+)-(\d+)$/.exec(partie);
    if (pas && Number(pas[1]) > 0) for (let v = min; v <= max; v += Number(pas[1])) valeurs.add(v);
    else if (plage && Number(plage[1]) <= Number(plage[2])) {
      for (let v = Number(plage[1]); v <= Number(plage[2]); v += 1) valeurs.add(v);
    } else if (/^\d+$/.test(partie)) valeurs.add(Number(partie));
    else throw new Error(`champ « ${texte} » non géré`);
  }
  for (const v of valeurs) if (v < min || v > max) throw new Error(`champ « ${texte} » hors de ${min}-${max}`);
  return valeurs;
}

const lues = new Map();
/** A « cron » line, read once: its fixed minute, and its hours, days, months and days of the week (null: any). */
export function lire(cron) {
  const connue = lues.get(cron);
  if (connue) return connue;
  const champs = cron.trim().split(/\s+/);
  if (champs.length !== 5) throw new Error(`ligne « ${cron} » : cinq champs attendus`);
  const [minute, heure, jour, mois, semaine] = champs;
  if (!/^\d{1,2}$/.test(minute) || Number(minute) > 59) throw new Error(`ligne « ${cron} » : une minute fixe attendue`);
  const ligne = {
    minute: Number(minute),
    heures: ensemble(heure, 0, 23),
    jours: ensemble(jour, 1, 31),
    mois: ensemble(mois, 1, 12),
    semaine: ensemble(semaine, 0, 6),
  };
  // Both a day of the month and a day of the week: cron then means « either », a rule no workflow uses here.
  if (ligne.jours !== null && ligne.semaine !== null) throw new Error(`ligne « ${cron} » : jour et jour de semaine`);
  lues.set(cron, ligne);
  return ligne;
}

const dans = (ensembleOuNul, v) => ensembleOuNul === null || ensembleOuNul.has(v);

/** Does this « cron » line (in UTC, as GitHub reads it) fall on this minute? */
export function tombe(cron, instant) {
  const l = lire(cron);
  const d = new Date(instant);
  return (
    d.getUTCMinutes() === l.minute &&
    dans(l.heures, d.getUTCHours()) &&
    dans(l.jours, d.getUTCDate()) &&
    dans(l.mois, d.getUTCMonth() + 1) &&
    dans(l.semaine, d.getUTCDay())
  );
}

/**
 * The last scheduled minute of these « cron » lines at or before `instant`, within a day and a half; or null. Each line
 * has a fixed minute: the search goes back hour by hour (37 steps at most), never minute by minute.
 */
export function dernierDepart(crons, instant) {
  const lignes = crons.map(lire);
  const heure = Math.floor(instant / HEURE) * HEURE;
  for (let k = 0; k <= 36; k += 1) {
    const debut = heure - k * HEURE;
    const d = new Date(debut);
    let meilleur = null;
    for (const l of lignes) {
      const t = debut + l.minute * MINUTE;
      if (t > instant) continue;
      if (!dans(l.heures, d.getUTCHours()) || !dans(l.jours, d.getUTCDate())) continue;
      if (!dans(l.mois, d.getUTCMonth() + 1) || !dans(l.semaine, d.getUTCDay())) continue;
      if (meilleur === null || t > meilleur) meilleur = t;
    }
    if (meilleur !== null) return meilleur;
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

/**
 * A pull request's trial never counts as a day's run, and the clock never touches it. Any other run counts, whatever
 * started it and from whatever branch: a run started by hand may have measured, and politeness to the servers comes
 * before the data's freshness (the second fresh review of PR 17 asked to leave out a trial started by hand; the API
 * does not say a run's inputs, and a dispatched trial is rare: GitHub's next times of the day remain).
 */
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
 * The collection's first start of the day, in minutes after 00:00 UTC. A whole collection lasts 4 h 20 to 4 h 40 (two
 * halves of about 2 h 05, the assembly, the publication), so a start at 04:00 can never publish before 08:30, and a
 * day that begins badly has no time left to begin again before noon. The two earliest publications (10/12/2026 at 04:58
 * and 09/12 at 05:44) began at 00:22 and 01:18, by very late events of GitHub's scheduler, by chance. The clock itself
 * now begins at midnight (on 11/12/2026 the starts of 02:54 and 06:00 met a degraded path, and the day
 * was published at 15:01 only). Nothing crosses midnight: no start after 18:00.
 */
export const COLLECTE_DEBUT_MINUTES = 0;
/**
 * No start after this time. The workflow refuses a measurement whose mark is written after 18:30 UTC (it could cross
 * midnight); a start at 18:15 may write it after 18:30 (queue, install, the probe): the last turn of the clock is 17:45.
 */
export const COLLECTE_FIN_MINUTES = 18 * 60;
/**
 * The clock starts the collection again no sooner than this after the last run of the day was created. The workflow
 * counts 150 minutes from its mark « measurement started », written some minutes after the run is created (a queue, the
 * install, a wait for a trial of up to 15 minutes, the probe): 30 minutes more, so that the clock never asks for a start
 * the workflow still refuses (the review of this change).
 */
export const COLLECTE_ECART_MINUTES = 180;
/** After a run the workflow refused at once (a success of less than this long): the day is probably done or capped. */
export const COLLECTE_REFUS_MINUTES = 3;
/** A success between that long and this one is a probe that found the machine degraded (no measure: it ends in minutes). */
export const COLLECTE_SONDE_MINUTES = 12;
/** The wait after a refused run, and after a degraded probe. */
export const COLLECTE_ECART_APRES_REFUS_MINUTES = 360;
export const COLLECTE_ECART_APRES_SONDE_MINUTES = 15;
/** At most this many runs of the collection a day (GitHub's, the clock's and the workflow's own): a loop never runs away. */
export const COLLECTE_DEPARTS_MAX = 8;

/**
 * The collection's own rule: the clock is its main starter, and GitHub's scheduler (3 times a
 * day, never on time: 4 h 42 late on average, never before the 03:17 it was written for) the second. It starts the
 * collection when the day is not published, from 00:00 to 18:00 UTC, when no run of it runs or waits, and COLLECTE_ECART_MINUTES
 * after the last run of the day was created (never a second measurement on the heels of the first: the workflow counts
 * 150 minutes from its mark), while less than COLLECTE_DEPARTS_MAX runs were made that day. The workflow decides what is
 * left to measure (a day, or its second half only) and may refuse (« jour »). A refused run lasts seconds: the clock then
 * waits 6 hours (the day is probably done or capped: no more refused runs all day); a refusal of the day before measured
 * nothing and says nothing about today: it does not count at all, the wait is that of the run before it. A run that ended
 * well after a few minutes is a probe that found the machine's path degraded: the day starts again on another machine, 15 minutes later
 * (the workflow also starts itself again at once: this is its safety net). Never when the published day is unknown (the
 * caller then keeps the old reading by scheduled times). A published day in the future or impossible blocks nothing: only
 * today's day does (a corrupted value must never switch the clock off).
 * @param {number} maintenant
 * @param {Execution[]} runs the collection's runs of the last day and a half
 * @param {string | null} jourPublie the published day (« AAAA-MM-JJ », state.json's date), or null if unread
 */
export function collecteARelancer(maintenant, runs, jourPublie) {
  if (jourPublie === null) return false;
  const d = new Date(maintenant);
  const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  if (minutes < COLLECTE_DEBUT_MINUTES || minutes >= COLLECTE_FIN_MINUTES) return false;
  if (jourPublie === d.toISOString().slice(0, 10)) return false;
  const siens = duJour(runs);
  if (siens.some((r) => EN_COURS.has(r.statut))) return false;
  const aujourdhui = siens.filter((r) => r.cree >= debutDuJour(maintenant));
  if (aujourdhui.length >= COLLECTE_DEPARTS_MAX) return false;
  // A scheduled run of GitHub that was cancelled while an older run of the collection still held the day's concurrency
  // group never measured: it only waited (the clock cancels the late ones it replaced), and it must not push the next
  // start back (on 11/12/2026 the one of 07:36, cancelled at 07:45 under the clock's run of 06:00, moved the start of
  // 09:00 to 10:45). No time threshold: the clock cancels at its next turn, 0 to 15 minutes later.
  // A start that ran, or one cancelled with nothing older holding the group, keeps its wait.
  const attendaitSeulement = (r) =>
    r.evenement === "schedule" &&
    r.conclusion === "cancelled" &&
    typeof r.dureeMs === "number" &&
    siens.some(
      (o) =>
        o !== r &&
        o.cree < r.cree &&
        typeof o.dureeMs === "number" &&
        o.cree + o.dureeMs >= r.cree + r.dureeMs &&
        !(o.evenement === "schedule" && o.conclusion === "cancelled"),
    );
  // A run the workflow refused at once the day before is not the last run whose wait counts: it measured nothing and laid
  // no mark. On 11/12/2026 GitHub's start of 15:17 came at 19:32, on 15/12 at 23:05; each pushed the next day's first
  // start back (to 01:45, then 02:15).
  const refusee = (r) =>
    r.conclusion === "success" && typeof r.dureeMs === "number" && r.dureeMs < COLLECTE_REFUS_MINUTES * MINUTE;
  const oubliee = (r) => (r.cree < debutDuJour(maintenant) && refusee(r)) || attendaitSeulement(r);
  const derniere = siens.reduce((a, r) => (oubliee(r) || (a !== null && r.cree <= a.cree) ? a : r), null);
  if (derniere === null) return true;
  let attente = COLLECTE_ECART_MINUTES;
  if (derniere.conclusion === "success" && derniere.dureeMs !== null && derniere.dureeMs !== undefined) {
    const minutesDeDuree = derniere.dureeMs / MINUTE;
    // A refusal seen here is one of today's.
    if (refusee(derniere)) attente = COLLECTE_ECART_APRES_REFUS_MINUTES;
    else if (minutesDeDuree < COLLECTE_SONDE_MINUTES) attente = COLLECTE_ECART_APRES_SONDE_MINUTES;
  }
  return maintenant - derniere.cree >= attente * MINUTE;
}

/**
 * Does a start of the collection remain possible today? The alert « Collecte bloquée » (issue and e-mail) is sent only
 * when none does (04/12/2026: on 04/12 it went at 07:11 and 10:58, Paris time, then the
 * day was published at 15:04); a run that failed while a start remains writes to its own summary only. The same rules as
 * the workflow's « jour » step and the clock's:
 *  - the day is not closed: no measurement of it is kept for tomorrow (a trustworthy measurement that no guard let
 *    through ends the day, `collecte-veille-<jour>-`);
 *  - a start remains in the kind of start the next run will be: when a first half that ended well is kept (a complete
 *    mark of this commit, and the half itself still in the cache), only a second half is left, with its own count of
 *    three; otherwise a whole start, three a day at most (the marks `collecte-commencee-<jour>-`, those of the second
 *    halves, `-moitie2-`, left out of the count);
 *  - fewer than COLLECTE_DEPARTS_MAX runs of the collection were created today (a trial aside);
 *  - the clock still has a turn before COLLECTE_FIN_MINUTES (18:00 UTC; its last turn is 17:45): its first turn is the first
 *    quarter of an hour at or after `maintenant`, and after COLLECTE_ECART_MINUTES from the creation of the day's last
 *    run. A start of GitHub's scheduler (03:17, 09:47, 15:17) could not come earlier than that: it needs 150 minutes
 *    after the last mark, which is laid after the run is created.
 * Two limits, assumed (docs/robot.md): the question is asked only when a run fails, and a « possible » is never reviewed
 * afterwards (the issue « Collecte en retard » that the freshness check opens past 36 hours stays the last net); and a kept first half belongs to the failed
 * run's commit, while the next start takes the head of « main »: if « main » moved, that start measures the whole day.
 * @param {{ maintenant: number, jour: string, sha: string, caches: { key: string, createdAt: string }[], creations: number[] }} etat
 *   the instant (milliseconds), the day (« AAAA-MM-JJ »), the commit of the run, the Actions caches of the collection (every
 *   key starting with « collecte- »), and the creation instants of the day's runs of the collection, a pull request's trial
 *   left out
 * @returns {{ possible: boolean, raison: string }} a sentence for the run's summary and the issue
 */
export function departRestePossible({ maintenant, jour, sha, caches, creations }) {
  const cles = caches.map((c) => c.key);
  if (cles.some((k) => k.startsWith(`collecte-veille-${jour}-`))) {
    return { possible: false, raison: "Une mesure fiable du jour est gardée pour demain : le jour est clos." };
  }
  // The first half kept, as the « jour » step reads it: a mark « complete » of this commit, and the half itself.
  const completes = caches
    .filter((c) => c.key.startsWith(`collecte-tranche-1-complete-${jour}-`) && c.key.includes(`-${sha}-`))
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  const numero = completes.at(-1)?.key.split("-").at(-1) ?? "";
  const moitieGardee = numero !== "" && cles.includes(`collecte-tranche-1-${jour}-${numero}`);
  const secondes = cles.filter((k) => k.startsWith(`collecte-commencee-${jour}-moitie2-`)).length;
  const entiers = cles.filter((k) => k.startsWith(`collecte-commencee-${jour}-`) && !k.includes("-moitie2-")).length;
  if (moitieGardee && secondes >= 3) {
    return { possible: false, raison: "Les trois secondes moitiés du jour ont déjà commencé." };
  }
  if (!moitieGardee && entiers >= 3) {
    return { possible: false, raison: "Les trois départs du jour ont déjà commencé." };
  }
  if (creations.length >= COLLECTE_DEPARTS_MAX) {
    return {
      possible: false,
      raison: `${COLLECTE_DEPARTS_MAX} exécutions de la collecte ont déjà été créées aujourd'hui.`,
    };
  }
  const derniere = creations.length === 0 ? maintenant : Math.max(...creations);
  const tourMs = TOUR_MINUTES * MINUTE;
  const tour = Math.ceil(Math.max(maintenant, derniere + COLLECTE_ECART_MINUTES * MINUTE) / tourMs) * tourMs;
  const d = new Date(tour);
  const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  if (d.toISOString().slice(0, 10) !== jour || minutes >= COLLECTE_FIN_MINUTES) {
    return {
      possible: false,
      raison: `L'horloge ne peut plus lancer de départ avant ${String(COLLECTE_FIN_MINUTES / 60)}:00 UTC (son prochain tour possible serait à ${d.toISOString().slice(11, 16)} UTC).`,
    };
  }
  const quand = d.toISOString().slice(11, 16);
  return {
    possible: true,
    raison: `${moitieGardee ? "La seconde moitié du jour peut encore être lancée" : "Un départ du jour peut encore être lancé"} par l'horloge à ${quand} UTC au plus tôt (avant ${String(COLLECTE_FIN_MINUTES / 60)}:00 UTC).`,
  };
}

/**
 * The runs to start again, now: for each workflow the clock may start, its last scheduled time between
 * FENETRE_MINUTES and RETARD_MINUTES ago, when no run (by GitHub or by hand, a trial aside) was created since
 * AVANCE_MINUTES before it, and none runs or waits. Three guards: the collection, never twice a day (above), and never
 * while a pull request's trial measures (two measurements would double the questions to the shared servers: B.3, the
 * fresh review of PR 17); the archive, only on the 1st, only while the 1st's collection has not published (it archives
 * the month that ends with the last published state: once the 1st's collection has published, that state is the new
 * month's; the published day says so, and without it any run of the 1st blocks the archive), and never while a collection
 * of an earlier day runs (a late run of the month's last day would publish after it: the second fresh review). The
 * clock starts the 1st's collection at midnight: the archive may run beside it.
 * The collection follows its own rule (collecteARelancer) when the published day is known (`jourPublie`); without it, the
 * scheduled times above.
 * @param {number} maintenant
 * @param {Map<string, Execution[]>} executions the runs of the last day and a half, by workflow file
 * @param {string | null} [jourPublie] the published day (« AAAA-MM-JJ »), or null when the state could not be read
 * @returns {{ fichier: string, depart: number, entrees: Record<string, string> }[]}
 */
export function aRelancer(maintenant, executions, jourPublie = null) {
  const relances = [];
  const collecte = executions.get("collecte.yml") ?? [];
  for (const h of HORAIRES) {
    if (!h.relance || !executions.has(h.fichier)) continue;
    if (h.fichier === "collecte.yml" && jourPublie !== null) {
      // Never while a pull request's trial measures (two measurements would double the questions to the servers).
      if (collecte.some((r) => r.evenement === "pull_request" && EN_COURS.has(r.statut))) continue;
      if (collecteARelancer(maintenant, collecte, jourPublie)) {
        relances.push({ fichier: h.fichier, depart: maintenant, entrees: { ...(h.entrees ?? {}) } });
      }
      continue;
    }
    const depart = dernierDepart(h.crons, maintenant - RETARD_MINUTES * MINUTE);
    if (depart === null || depart < maintenant - FENETRE_MINUTES * MINUTE) continue;
    const tous = executions.get(h.fichier) ?? [];
    const runs = duJour(tous);
    if (runs.some((r) => EN_COURS.has(r.statut))) continue;
    if (runs.some((r) => r.cree >= depart - AVANCE_MINUTES * MINUTE)) continue;
    if (h.fichier === "collecte.yml") {
      if (collecteDuJourFaiteOuEnCours(collecte, maintenant)) continue;
      if (tous.some((r) => r.evenement === "pull_request" && EN_COURS.has(r.statut))) continue;
    }
    if (h.fichier === "archives.yml") {
      const jour = debutDuJour(maintenant);
      // Without the collection's runs read, the clock cannot know whether the 1st's collection started: no archive.
      if (new Date(maintenant).getUTCDate() !== 1 || !executions.has("collecte.yml")) continue;
      const siennes = duJour(collecte);
      // Never while a collection of the month's last day still runs: it would publish after the archive.
      if (siennes.some((r) => r.cree < jour && EN_COURS.has(r.statut))) continue;
      if (jourPublie === null) {
        // The published day unknown: the old, strict reading (any run of the 1st may have published the new month).
        if (siennes.some((r) => r.cree >= jour || EN_COURS.has(r.statut))) continue;
      } else if (jourPublie === new Date(maintenant).toISOString().slice(0, 10)) {
        // The 1st's collection has published: the state is the new month's, which the archiver refuses.
        continue;
      }
      // Otherwise the 1st's collection, which the clock now starts at midnight, may run beside the archive: the archive
      // reads the published state of the last day in its first minutes, and the collection publishes about 04:40.
    }
    relances.push({ fichier: h.fichier, depart, entrees: { ...(h.entrees ?? {}) } });
  }
  return relances;
}

/**
 * The late scheduled runs to cancel: a run of GitHub's scheduler that came after the clock had started the same
 * scheduled time again, and that still WAITS (queued: a run that has started is never cut, it may be deploying or
 * holding an issue open: the fresh review of PR 17), while the clock's run runs or ended well (if it failed, in any way,
 * GitHub's run is kept: it is the day's second chance). Never a trial, never a run started by hand.
 * @param {Map<string, Execution[]>} executions
 * @returns {{ fichier: string, id: number }[]}
 */
export function aAnnuler(executions) {
  const annulations = [];
  for (const h of HORAIRES) {
    if (!h.relance) continue;
    const runs = executions.get(h.fichier) ?? [];
    for (const tardif of runs) {
      if (tardif.evenement !== "schedule" || !EN_ATTENTE.has(tardif.statut)) continue;
      const depart = dernierDepart(h.crons, tardif.cree);
      if (depart === null) continue;
      const relance = runs.find(
        (r) =>
          r.parHorloge &&
          r.evenement === "workflow_dispatch" &&
          r.cree < tardif.cree &&
          // The collection: only while the clock's run still runs (a run that ended well
          // may have measured nothing, a refused or a degraded start; GitHub's late run is then the day's second chance).
          (r.conclusion === null || (r.conclusion === "success" && h.fichier !== "collecte.yml")) &&
          dernierDepart(h.crons, r.cree) === depart,
      );
      if (relance !== undefined) annulations.push({ fichier: h.fichier, id: tardif.id });
    }
  }
  return annulations;
}

/**
 * The hours (UTC) at which a day that is not published yet is told: at 08:00 and at 12:00 the clock asks the workflow
 * « Fraîcheur » for a line in the issue « Collecte du jour en retard ». The first turn of the hour only (a quarter of an
 * hour), so each goes once a day, without any state kept; the workflow « Fraîcheur » itself opens the issue « Collecte
 * en retard » every 6 hours when the data are older than 36 hours. No e-mail: nobody can do more than the robot does.
 */
export const RETARD_ETAPES = [
  { heure: 8, etape: "08h" },
  { heure: 12, etape: "12h" },
];

/**
 * The stage of the day's delay this turn tells, or null: « 08h » or « 12h » in the first turn of that UTC hour, while the
 * day is not published (the published day is not today's: a date from the future silences nothing, the careful reading),
 * and never when the published day is unknown.
 * @param {number} maintenant
 * @param {string | null} jourPublie the published day (« AAAA-MM-JJ »), or null if unread
 * @returns {"08h" | "12h" | null}
 */
export function etapeDuRetard(maintenant, jourPublie) {
  if (jourPublie === null) return null;
  const d = new Date(maintenant);
  if (jourPublie === d.toISOString().slice(0, 10)) return null;
  if (d.getUTCMinutes() >= TOUR_MINUTES) return null;
  return RETARD_ETAPES.find((e) => e.heure === d.getUTCHours())?.etape ?? null;
}

/**
 * GitHub's answers to the request for the clock's token that no retry mends: 401 (the key or the application's identity
 * is refused, or the key cannot be read), 403 (the installation is suspended), 404 (the application or its installation
 * is gone) and 422 (the request for the token is refused as it is made: the repository or the right asked for is not the
 * installation's). Any other answer (a 5xx, a rate limit, a lost connection) is an outage of GitHub's, which ends by itself.
 */
export function refusDefinitif(statut) {
  return statut === 401 || statut === 403 || statut === 404 || statut === 422;
}

/**
 * The status of an answer as the rules read it: a 403 that is only GitHub's rate limit (a `retry-after` header, a
 * `x-ratelimit-remaining` of 0, or the words « rate limit » in its message) is read as 429, an outage that ends by itself,
 * never as a refusal for good (refusDefinitif).
 * @param {number} statut
 * @param {{ retryAfter?: string | null, restant?: string | null, message?: string }} [limites]
 */
export function statutLu(statut, { retryAfter = null, restant = null, message = "" } = {}) {
  if (statut === 403 && (retryAfter !== null || restant === "0" || /rate limit/i.test(message))) return 429;
  return statut;
}

/**
 * The free plan allows 50 subrequests a turn (Cloudflare, « Workers limits »). The reads (the published day, the token,
 * the runs: 26 at the very most with the eleven workflows the clock may start, a test counts them in HORAIRES) are
 * never refused; the optional work (enabling again, starting, cancelling, the day's
 * delay) stops when this many are spent, so that a turn never goes past the limit and loses the rest.
 */
export const SOUS_REQUETES_PLAFOND = 50;
export const SOUS_REQUETES_OPTIONNELLES = 40;

/**
 * Should the clock write to the owner now, because GitHub refuses its application for good? In its first turn of
 * HEURE_ALERTE (UTC) on a Monday, after a second try: once a week while the refusal lasts.
 */
export function alerteDeLaSemaine(maintenant) {
  const d = new Date(maintenant);
  return d.getUTCDay() === 1 && d.getUTCHours() === HEURE_ALERTE && d.getUTCMinutes() < TOUR_MINUTES;
}

/** The state GitHub gives a workflow it turned off by itself after 60 days without activity (REST API, « List repository workflows »). */
export const ETAT_INACTIVITE = "disabled_inactivity";
/** At most this many workflows are enabled again in one turn: the free plan allows 50 subrequests a turn. */
export const REACTIVATIONS_MAX = 12;

/**
 * The workflows to enable again, from the list GitHub gives (`id`, `path`, `state`): those GitHub turned off for
 * inactivity, and no other. Never one disabled by hand (« disabled_manually »: the collection's politeness lever, or an
 * emergency), never a deleted one, a fork's, nor an unknown state; only the files of .github/workflows/.
 * @param {unknown} workflows
 * @returns {{ id: number, fichier: string }[]}
 */
export function aReactiver(workflows) {
  if (!Array.isArray(workflows)) return [];
  return workflows
    .filter(
      (w) =>
        w?.state === ETAT_INACTIVITE &&
        Number.isInteger(w.id) &&
        /^\.github\/workflows\/[\w.-]+\.ya?ml$/.test(String(w.path)),
    )
    .slice(0, REACTIVATIONS_MAX)
    .map((w) => ({ id: w.id, fichier: String(w.path).split("/").pop() ?? "" }));
}
