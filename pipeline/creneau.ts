// When may a pull request's trial measure? Never while a day's collection runs, nor around the time one starts (the
// clock's at 00:00 UTC, GitHub's at 03:17, 09:47 and 15:17): two measurements at once would double the questions to the
// shared servers, and a trial never takes the place of a day's measurement.

/** The day's collections are scheduled at these minutes of the UTC day (collecte.yml): 03:17, 09:47 and 15:17. */
export const DEPARTS_MINUTES = [3 * 60 + 17, 9 * 60 + 47, 15 * 60 + 17];
/** The clock starts the day's first collection at its turn of 00:00 UTC (COLLECTE_DEBUT_MINUTES, horloge/horaires.mjs). */
export const DEPART_HORLOGE_MINUTES = 0;
/**
 * A trial lasts about 45 minutes, 100 at worst (the limits of its three jobs add up to 100, collecte.yml; a half's job
 * keeps room for its downloads and its domains still open): none starts within 100 minutes before a scheduled
 * collection, so that it ends before it (the day's collection also waits 15 minutes at most for a
 * trial that still measures). Stricter than a margin of 60 minutes.
 */
export const MARGE_AVANT_MINUTES = 100;
/**
 * A trial's second half looks at the hour again (it may have waited in the queue), and only what is left of the trial
 * must end before the next collection: its own 45 minutes and the assembly's 10. With the whole margin, a trial that
 * started in its slot was refused halfway (23/12/2026, 13:50).
 */
export const MARGE_SUITE_MINUTES = 55;
/**
 * GitHub may start a scheduled run late (1 h 38 on 22/11/2026), and the run created late is not seen yet: no trial
 * starts within 120 minutes after a scheduled time.
 */
export const MARGE_APRES_MINUTES = 120;

/**
 * May a trial start now? `collectesEnCours`: the day's collections running or waiting (trials left out). `departs`:
 * the minutes of the UTC day a collection starts at (a test passes others). `margeAvant`: the time the trial still needs.
 */
export function creneauEssaiLibre(
  maintenant: Date,
  collectesEnCours: number,
  departs: readonly number[] = [DEPART_HORLOGE_MINUTES, ...DEPARTS_MINUTES],
  margeAvant: number = MARGE_AVANT_MINUTES,
): boolean {
  if (collectesEnCours > 0) return false;
  const minutes = maintenant.getUTCHours() * 60 + maintenant.getUTCMinutes();
  return departs.every((depart) => {
    // The signed distance to the scheduled time, across midnight: from -720 (before) to 719 (after).
    const ecart = ((((minutes - depart) % 1440) + 1440 + 720) % 1440) - 720;
    return ecart < -margeAvant || ecart > MARGE_APRES_MINUTES;
  });
}
