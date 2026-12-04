// The days the collection published, for the Quality page (brief of chantier 4, B.4: the last 30 days: published, at
// what time, how long it took; the days not published shown as such). Each collection reads the list the published
// state already holds (`etat.json`, field « collectes »), puts its own day in it, and keeps the last 60 days; the first
// collection that writes the list starts it from the days the data branch's history holds (AMORCE).

/** One published day: its date (UTC), the start and the end of its collection (ISO instants), its duration in minutes. */
export type JourCollecte = { date: string; debut: string; fin: string; dureeMinutes: number };

/** How many days the published list keeps. */
export const JOURS_GARDES = 60;

/**
 * The ten days published before the list existed (21/11/2026 to 02/12/2026), read on 03/12/2026 from the `etat.json` of
 * each day's commit in the data branch's history (`collecte.debut`, `collecte.fin`, `collecte.dureeMinutes`). The days in
 * between (26/11, 29/11) were not published: the page shows them as such.
 */
export const AMORCE: readonly JourCollecte[] = [
  { date: "2026-11-21", debut: "2026-11-21T18:09:01.133Z", fin: "2026-11-21T21:18:08.728Z", dureeMinutes: 189 },
  { date: "2026-11-22", debut: "2026-11-22T11:26:01.772Z", fin: "2026-11-22T15:05:06.152Z", dureeMinutes: 219 },
  { date: "2026-11-23", debut: "2026-11-23T11:36:46.836Z", fin: "2026-11-23T15:11:28.548Z", dureeMinutes: 215 },
  { date: "2026-11-24", debut: "2026-11-24T04:14:23.427Z", fin: "2026-11-24T08:26:53.272Z", dureeMinutes: 252 },
  { date: "2026-11-25", debut: "2026-11-25T04:16:32.085Z", fin: "2026-11-25T08:33:48.245Z", dureeMinutes: 257 },
  { date: "2026-11-27", debut: "2026-11-27T12:21:15.000Z", fin: "2026-11-27T16:57:46.761Z", dureeMinutes: 277 },
  { date: "2026-11-28", debut: "2026-11-28T11:45:23.000Z", fin: "2026-11-28T16:05:31.242Z", dureeMinutes: 260 },
  { date: "2026-11-30", debut: "2026-11-30T10:30:28.000Z", fin: "2026-11-30T14:46:26.601Z", dureeMinutes: 256 },
  { date: "2026-12-01", debut: "2026-12-01T05:46:50.000Z", fin: "2026-12-01T10:01:57.168Z", dureeMinutes: 255 },
  { date: "2026-12-02", debut: "2026-12-02T04:02:26.000Z", fin: "2026-12-02T08:07:34.891Z", dureeMinutes: 245 },
];

const ISO = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** The days of a published list read back: an entry that is not well formed is left out (the input is an outside one). */
export function lireJoursCollecte(brut: unknown): JourCollecte[] {
  if (!Array.isArray(brut)) return [];
  const jours: JourCollecte[] = [];
  for (const e of brut as unknown[]) {
    if (typeof e !== "object" || e === null) continue;
    const { date, debut, fin, dureeMinutes } = e as Record<string, unknown>;
    if (
      typeof date === "string" &&
      JOUR.test(date) &&
      typeof debut === "string" &&
      ISO.test(debut) &&
      !Number.isNaN(Date.parse(debut)) &&
      typeof fin === "string" &&
      ISO.test(fin) &&
      !Number.isNaN(Date.parse(fin)) &&
      typeof dureeMinutes === "number" &&
      Number.isFinite(dureeMinutes) &&
      dureeMinutes >= 0
    ) {
      jours.push({ date, debut, fin, dureeMinutes });
    }
  }
  return jours;
}

/**
 * The list to publish: the published one (or, if the state holds none yet, the days of AMORCE), today's day in it (a
 * day already there is replaced), by date, the last JOURS_GARDES days.
 */
export function joursDeCollecte(
  publies: unknown,
  aujourdhui: JourCollecte,
  amorce: readonly JourCollecte[] = AMORCE,
): JourCollecte[] {
  const connus = Array.isArray(publies) ? lireJoursCollecte(publies) : [...amorce];
  const parDate = new Map(connus.map((j) => [j.date, j] as const));
  parDate.set(aujourdhui.date, aujourdhui);
  return [...parDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-JOURS_GARDES);
}
