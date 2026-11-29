// The reference to cite (MEGA C3, I.3). From the opening, everything the collection publishes says it is published and
// gives this reference, in place of the « en préparation » warning it carried until then: the state of the day
// (etat.json), its figures, its open files, the month's archive, and their README.

/** The open data's page, where each file is listed with its licence. */
export const ADRESSE_DES_DONNEES = "https://sovermap.com/donnees";

/** The state's word in what is published, once the site is open. */
export const STATUT_PUBLIE = "publie";

/** « Sovermap, état publié du 2026-12-01, https://sovermap.com/donnees, Licence Ouverte 2.0. » */
export const referenceACiter = (date: string) =>
  `Sovermap, état publié du ${date}, ${ADRESSE_DES_DONNEES}, Licence Ouverte 2.0.`;
