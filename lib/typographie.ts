// The names that come with the data (a ministry's, a company's, a démarche's…) mix straight and curly apostrophes, at
// times in one name, and write a SIREN number in one block: the pages show them as French typography wants. The open
// files keep the sources' own writing. Pure.

/** « l’Europe », « (SIREN 539 797 936) ». */
export const typographie = (nom: string): string =>
  nom.replaceAll("'", "\u2019").replace(/\b(SIREN) (\d{3})(\d{3})(\d{3})\b/g, "$1\u00a0$2\u00a0$3\u00a0$4");
