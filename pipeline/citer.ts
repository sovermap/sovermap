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
 * Whether what the collection writes says it is published: once the door of the site is open (the Actions variable
 * PORTE, set by the opening and read by the daily check too, starts with « ouverte »), and never for a trial.
 */
export function donneesPubliees(env: Readonly<Record<string, string | undefined>>, essai: boolean): boolean {
  return !essai && /^ouverte/.test(env["PORTE"] ?? "");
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
