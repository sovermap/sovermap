// The reference to cite (MEGA C3, I.3). Once the door of the site is open, everything the collection publishes says it
// is published and gives this reference, in place of the « en préparation » warning it carried until then: the state of
// the day (etat.json), its figures, its open files, the month's archive, and their Releases. The door, not the code,
// decides (the fresh review of the opening's branch, 01/12/2026): the code may be merged before the door opens, and
// nothing published ever cites an address that does not answer yet, nor stays « en préparation » once it does.

/** The open data's page, where each file is listed with its licence. */
export const ADRESSE_DES_DONNEES = "https://sovermap.com/donnees";

/** The repository, whose Releases keep the monthly archives. */
const DEPOT = "https://github.com/sovermap/sovermap";

/** The state's word in what is published, once the site is open. */
export const STATUT_PUBLIE = "publie";

/** The state's word until the opening, with a warning (the words the collection used until the opening). */
export const STATUT_PREPARATION = "preparation";

/**
 * Whether the door of the site is open, as the workflows tell it: the Actions variable PORTE, set by the opening (and
 * read by the daily check too), starts with « ouverte ». Set back to « fermee » when the door closes (docs/urgence.md).
 */
export function porteOuverte(env: Readonly<Record<string, string | undefined>>): boolean {
  return /^ouverte/.test(env["PORTE"] ?? "");
}

/** Whether what the collection writes says it is published: once the door is open, and never for a trial. */
export function donneesPubliees(env: Readonly<Record<string, string | undefined>>, essai: boolean): boolean {
  return !essai && porteOuverte(env);
}

/**
 * What a state, its figures or a month's archive say of themselves: « publie » with the reference to cite, or
 * « preparation » with its warning, never both.
 */
export function statutDe(
  publiees: boolean,
  citer: string,
  avertissement: string,
): { statut: typeof STATUT_PUBLIE; citer: string } | { statut: typeof STATUT_PREPARATION; avertissement: string } {
  return publiees ? { statut: STATUT_PUBLIE, citer } : { statut: STATUT_PREPARATION, avertissement };
}

/** « Sovermap, état publié du 2026-12-01, https://sovermap.com/donnees, Licence Ouverte 2.0. » */
export const referenceACiter = (date: string) =>
  `Sovermap, état publié du ${date}, ${ADRESSE_DES_DONNEES}, Licence Ouverte 2.0.`;

/**
 * A month's archive cites its own Release, which keeps it (the open data's page gives the day's files only):
 * « Sovermap, archive de 2026-12 (état publié du 2026-12-31), https://github.com/sovermap/sovermap/releases/tag/donnees-2026-12, Licence Ouverte 2.0. »
 */
export const referenceArchive = (mois: string, date: string) =>
  `Sovermap, archive de ${mois} (état publié du ${date}), ${DEPOT}/releases/tag/donnees-${mois}, Licence Ouverte 2.0.`;
