// The journal: the changes of hosting confirmed by two successive collections, day by day. The days are
// those whose file the day's state publishes (etat.json, sommes); each day's file is checked against its schema.
import { JOURNAL, valider } from "@/pipeline/schemas";
import type { EtatPublie } from "./lecture";

export type Couche = "adresses" | "serveursDeNoms" | "messagerie";
export type Changement = { domaine: string; couche: Couche; avant: string; apres: string };
export type Jour = {
  date: string;
  etatInitial: boolean;
  reglesChangees: boolean;
  /** On a day of new rules: its certain moves were looked for (method § 7). */
  certainsSeulement?: boolean;
  changements: Changement[];
};

/** What a day without a list to show says instead; null when its changes are listed. */
export function sansListe(jour: Jour): "etatInitial" | "reglesChangees" | "aucunDemenagement" | null {
  if (jour.etatInitial) return "etatInitial";
  if (!jour.reglesChangees || jour.changements.length > 0) return null;
  return jour.certainsSeulement === true ? "aucunDemenagement" : "reglesChangees";
}

const MOTIF_JOUR = /^journal\/(\d{4})\/(\d{2})\/(\d{4}-\d{2}-\d{2})\.json$/;

/** A day of the journal (« 2026-11-21 ») as an address may carry it. */
export const estJour = (date: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date));

/** The path of a day's file. */
export const cheminJour = (date: string): string => `journal/${date.slice(0, 4)}/${date.slice(5, 7)}/${date}.json`;

/** The days whose journal the day's state publishes, the latest first. */
export function joursPublies(etat: EtatPublie): string[] {
  return Object.keys(etat.sommes)
    .flatMap((chemin) => {
      const m = MOTIF_JOUR.exec(chemin);
      return m !== null && m[3] !== undefined && m[3].startsWith(`${m[1]}-${m[2]}-`) ? [m[3]] : [];
    })
    .sort()
    .reverse();
}

/** The months of the journal prepared at build before the last published day's own. */
const MOIS_PREPARES_AVANT = 3;

/**
 * The days whose page is prepared at build: those of the last published day's month and of the three before. The journal
 * gains two pages a day (some 35 MB a year); an older day keeps its address, and its page is made at its first visit.
 */
export function joursPrepares(etat: EtatPublie): string[] {
  const [annee = 0, mois = 0] = etat.date.split("-").map(Number);
  const premier = new Date(Date.UTC(annee, mois - 1 - MOIS_PREPARES_AVANT, 1)).toISOString().slice(0, 10);
  return joursPublies(etat).filter((date) => date >= premier);
}

/**
 * The days of the journal's page, split in two: those that carry changes, listed in full (and a day whose file
 * cannot be read, which must never hide, and a day when the proofs moved the home page's figure: `chiffreDeplace`), and
 * the others (no change, the first day, a day of new rules with no certain move), folded.
 */
export function partagerJours<T extends { date: string; jour: Jour | null }>(
  jours: readonly T[],
  chiffreDeplace: { has(date: string): boolean } = new Set(),
): { avecChangements: T[]; autres: T[] } {
  const avecChangements = jours.filter(
    ({ date, jour }) =>
      jour === null || chiffreDeplace.has(date) || (sansListe(jour) === null && jour.changements.length > 0),
  );
  return { avecChangements, autres: jours.filter((j) => !avecChangements.includes(j)) };
}

/** A day's file, checked against its schema: null when it is not one. */
export function lireJour(valeur: unknown): Jour | null {
  return valider(valeur, JOURNAL).length === 0 ? (valeur as Jour) : null;
}

/** The changes of a day by layer, in the method's order, each layer's changes sorted by domain. */
export function parCouche(changements: readonly Changement[]): [Couche, Changement[]][] {
  const ordre: Couche[] = ["adresses", "serveursDeNoms", "messagerie"];
  return ordre
    .map((c): [Couche, Changement[]] => [
      c,
      changements
        .filter((x) => x.couche === c)
        .sort((a, b) => (a.domaine < b.domaine ? -1 : a.domaine > b.domaine ? 1 : 0)),
    ])
    .filter(([, liste]) => liste.length > 0);
}
