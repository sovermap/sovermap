// The bars of the figure's history: one thin bar for each comparable day, all of them on one scale that starts at zero.
// Pure, shared by the server's drawing and by its tests.
import { type EffetDesPreuves, EFFET_MIN, joursEntre, type JourPublie } from "./historique";

/** At most this many calendar days are drawn, the last ones. */
export const FENETRE_BARRES = 60;

/** One bar: its place in the calendar (0 for the first day drawn), and its height in percent of the drawing. */
export type Barre = {
  date: string;
  valeur: number;
  place: number;
  hauteur: number;
  /** The day was replayed with the rules of today. */
  rejoue?: true;
  /** The proofs moved the figure that day: how high the day before stands, and whether they made it rise. */
  cran?: { hauteur: number; monte: boolean };
};

/** The proofs' part of a day's move, on the days shown: from how much to how much, once told apart from the rules'. */
export type EffetMontre = EffetDesPreuves & { avantMontre: number; apresMontre: number; compte: boolean };

const arrondi = (n: number) => Math.round(n * 100) / 100;

/**
 * What the proofs did, read on the days shown beside it. The sentence gives the figures published at the time; a day replayed
 * since stands at another height. What the replay already gives the day before is the work of the new rules, not of the
 * proofs of that day: it is taken off, and the day counts (`compte`) only when the proofs that remain still make half of the
 * move shown. A day whose neighbour is not shown says nothing.
 */
export function effetsMontres(
  jours: readonly JourPublie[],
  effets: readonly EffetDesPreuves[],
): Map<string, EffetMontre> {
  const montres = new Map<string, EffetMontre>();
  for (const e of effets) {
    const i = jours.findIndex((j) => j.date === e.date);
    const [jour, veille] = [jours[i], jours[i - 1]];
    if (jour === undefined || veille === undefined) continue;
    const [avantMontre, apresMontre] = [veille.chiffreTitre.auMoinsPourcent, jour.chiffreTitre.auMoinsPourcent];
    const points = ((e.apres > e.avant ? 100 : -100) * e.sites) / Math.max(1, jour.chiffreTitre.domaines);
    const preuves = points - (avantMontre - e.avant) + (apresMontre - e.apres);
    const ecart = arrondi(apresMontre - avantMontre);
    const compte = Math.abs(ecart) >= EFFET_MIN && preuves / ecart >= 0.5;
    montres.set(e.date, { ...e, avantMontre, apresMontre, compte });
  }
  return montres;
}

/**
 * The bars of the last days of a series (in date order), at equal steps of the calendar. A calendar day without a
 * comparable figure has no bar: its place stays empty, so the time is never squeezed and a missing day is never filled.
 * The scale starts at zero (a bar's height is its figure over the tallest one of the window), so a small gap between two
 * days stays small.
 */
export function barresDe(jours: readonly JourPublie[], effets: readonly EffetDesPreuves[] = []): Barre[] {
  const dernier = jours[jours.length - 1];
  if (dernier === undefined) return [];
  const visibles = jours.filter((j) => joursEntre(j.date, dernier.date) < FENETRE_BARRES);
  const premier = visibles[0] ?? dernier;
  const haut = Math.max(...visibles.map((j) => j.chiffreTitre.auMoinsPourcent));
  const hauteur = (v: number) => (haut <= 0 ? 0 : arrondi((v / haut) * 100));
  const montres = effetsMontres(visibles, effets);
  return visibles.map((j) => {
    const e = montres.get(j.date);
    return {
      date: j.date,
      valeur: j.chiffreTitre.auMoinsPourcent,
      place: joursEntre(premier.date, j.date),
      hauteur: hauteur(j.chiffreTitre.auMoinsPourcent),
      ...(j.rejoue === true ? { rejoue: true as const } : {}),
      ...(e?.compte === true
        ? { cran: { hauteur: hauteur(e.avantMontre), monte: e.apresMontre > e.avantMontre } }
        : {}),
    };
  });
}

/**
 * The graduations of the scale, under the tallest value: zero and the round values below it, at most three of them, so
 * that the lines read at a glance on a phone.
 */
export function graduationsDe(haut: number): number[] {
  if (haut <= 0) return [0];
  const pas = [1, 2, 5, 10, 20, 25, 50].find((p) => haut / p < 4) ?? 100;
  const valeurs: number[] = [];
  for (let v = 0; v <= haut; v += pas) valeurs.push(v);
  return valeurs;
}

/** A date written under the bars: its place in the calendar; `large`: only where the screen is wide enough for all. */
export type Repere = { date: string; place: number; large: boolean };

/** At most this many steps between the dates written; on a phone, every other one beyond four. */
const PAS_ECRITS = 7;
const PAS_ECRITS_TELEPHONE = 4;

/** The dates written under the bars, at equal steps counted back from the last day, whose own is always written. */
export function reperesDe(barres: readonly Barre[]): Repere[] {
  const dernier = barres[barres.length - 1];
  if (dernier === undefined) return [];
  const pas = [1, 2, 3, 5, 7].find((p) => dernier.place / p <= PAS_ECRITS) ?? 10;
  const reperes: Repere[] = [];
  for (let place = dernier.place, rang = 0; place >= 0; place -= pas, rang++) {
    const date = new Date(Date.parse(`${dernier.date}T00:00:00Z`) - (dernier.place - place) * 86_400_000);
    reperes.unshift({
      date: date.toISOString().slice(0, 10),
      place,
      large: rang % 2 === 1 && dernier.place / pas > PAS_ECRITS_TELEPHONE,
    });
  }
  return reperes;
}
