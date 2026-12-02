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
 * read by the daily check too), is exactly « ouverte » or « ouverte-indexee », the two open values the daily check
 * accepts (controle-quotidien.yml): a mistyped value never says the data are published while that check is red (the
 * third fresh review of the opening). Set back to « fermee » when the door closes (docs/urgence.md).
 */
export function porteOuverte(env: Readonly<Record<string, string | undefined>>): boolean {
  return /^ouverte(?:-indexee)?$/.test(env["PORTE"] ?? "");
}

/** Whether what the collection writes says it is published: once the door is open, and never for a trial. */
export function donneesPubliees(env: Readonly<Record<string, string | undefined>>, essai: boolean): boolean {
  return !essai && porteOuverte(env);
}

/**
 * Whether a month's archive says it is published: the door open now AND the state it holds published itself. A state
 * assembled before the opening (« preparation ») stays so in its archive, even when the archive is made after the
 * opening (the last day of the month, or a 1st whose 00:13 start comes late: the third fresh review of the opening).
 */
export function archivePubliee(env: Readonly<Record<string, string | undefined>>, statutEtat: unknown): boolean {
  return donneesPubliees(env, false) && statutEtat === STATUT_PUBLIE;
}

/** What an archive says until it is published (its JSON's warning, its CSV's first line). */
export const AVERTISSEMENT_ARCHIVE =
  "En préparation : le site n'est pas encore ouvert ; ne pas citer avant l'ouverture.";

/**
 * The first line of an archive's CSV: its reference to cite once published, else its warning. archives.yml reads it to
 * decide the Release's flag: a published archive's line starts with PREFIXE_ARCHIVE (a test ties the two).
 */
export const PREFIXE_ARCHIVE = "# Sovermap, archive de ";
export function premiereLigneArchive(publiee: boolean, mois: string, date: string): string {
  return `# ${publiee ? referenceArchive(mois, date) : AVERTISSEMENT_ARCHIVE}`;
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
