// The address of a comparison of two ministries (chantier 8, D.2): a path, prepared at build for every pair of the day's
// list, never a query. The pair is written in the alphabetical order of the two ministries' addresses, so that one pair
// has one page. Pure and free of any server code: the form of the page (in the browser) and the server share it.
import { chemin, type Langue } from "./i18n/langue";

/** The two addresses of ministries, in the order of their pair's page. */
export function ordrePaire(x: string, y: string): [string, string] {
  return x < y ? [x, y] : [y, x];
}

/** The page of the form (no ministry), of one ministry chosen, or of a pair. */
export function adresseComparer(langue: Langue, a?: string, b?: string): string {
  const base = chemin(langue, "/ministeres/comparer");
  if (a === undefined) return base;
  if (b === undefined) return `${base}/${a}`;
  const [premier, second] = ordrePaire(a, b);
  return `${base}/${premier}/${second}`;
}

/** The address that sends two ministries to the page of their pair (a form sent without JavaScript, an old address). */
export const adresseAller = (langue: Langue): string => chemin(langue, "/ministeres/comparer/aller");

/** Every pair of the list, each once, in the order of its page: the pages prepared at build (a ministry is never paired with itself). */
export function toutesLesPaires(adresses: readonly string[]): [string, string][] {
  const triees = [...new Set(adresses)].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
  return triees.flatMap((a, i) => triees.slice(i + 1).map((b): [string, string] => [a, b]));
}
