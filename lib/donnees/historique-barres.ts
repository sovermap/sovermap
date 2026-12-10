// The bars of the figure's history (proposal D): one bar for each comparable day, all of them on one scale that starts at
// zero, with no axis. Pure, shared by the server's drawing and by its tests.
import { joursEntre, type JourPublie } from "./historique";

/** At most this many calendar days are drawn, the last ones. */
export const FENETRE_BARRES = 60;
/** The drawing's own unit: 100 wide, 40 high; the tallest bar fills the height. */
export const LARGEUR = 100;
export const HAUTEUR = 40;
/** A bar is never wider than this (a short history does not make fat bars). */
export const LARGEUR_MAX_BARRE = 4;

/** One bar: where it stands, and how tall (never taller than the box). */
export type Barre = {
  date: string;
  valeur: number;
  x: number;
  largeur: number;
  hauteur: number;
  /** The day was replayed with the rules of today (K.2). */
  rejoue?: true;
};

/**
 * The bars of the last days of a series (in date order). The first bar starts at the left edge and the last one ends at
 * the right edge, so that the figure written at each end is above its bar; the days between stand in proportion to the
 * calendar. A calendar day without a comparable figure has no bar and no mark: its place stays empty, so the time is
 * never squeezed and a missing day is never filled. The scale starts at zero (a bar's height is its figure over the
 * tallest figure of the window), so a small gap between two days stays small.
 */
export function barresDe(jours: readonly JourPublie[]): Barre[] {
  const dernier = jours[jours.length - 1];
  if (dernier === undefined) return [];
  const visibles = jours.filter((j) => joursEntre(j.date, dernier.date) < FENETRE_BARRES);
  const premier = visibles[0] ?? dernier;
  const etendue = joursEntre(premier.date, dernier.date);
  const haut = Math.max(...visibles.map((j) => j.chiffreTitre.auMoinsPourcent));
  const largeur = Math.min(LARGEUR_MAX_BARRE, (LARGEUR / (etendue + 1)) * 0.7);
  const arrondi = (n: number) => Math.round(n * 100) / 100;
  return visibles.map((j) => ({
    date: j.date,
    valeur: j.chiffreTitre.auMoinsPourcent,
    x: arrondi(etendue === 0 ? (LARGEUR - largeur) / 2 : (joursEntre(premier.date, j.date) / etendue) * (LARGEUR - largeur)),
    largeur: arrondi(largeur),
    hauteur: haut <= 0 ? 0 : arrondi((j.chiffreTitre.auMoinsPourcent / haut) * HAUTEUR),
    ...(j.rejoue === true ? { rejoue: true as const } : {}),
  }));
}
