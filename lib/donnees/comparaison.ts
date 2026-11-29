// « Comparer deux ministères » (R13; brief of chantier 3, E.3): the two ministries of an address, then, for each, its
// number of domains, the count of each category of seat, and the companies that serve the most of its domains. Facts
// side by side, never a ranking nor a verdict. Pure: the page and the tests share it.
import { type DomaineServi, groupesDe, type Ministere, parCategorie } from "@/lib/donnees/ministeres";
import type { Categorie, IndexSocietes } from "@/lib/donnees/radiographie";

export type CoteComparaison = {
  ministere: Ministere;
  total: number;
  categories: ReadonlyMap<Categorie, number>;
  /** The companies that serve the most domains, most first, at most PREMIERES_SOCIETES. */
  societes: { societe: string | null; nom: string | null; domaines: number }[];
};

export const PREMIERES_SOCIETES = 5;

/**
 * The two slugs of the address, when they name two different ministries of the day's list: one value each (a repeated
 * parameter is refused), never anything else.
 */
export function paireDe(
  a: string | string[] | undefined,
  b: string | string[] | undefined,
  liste: readonly Ministere[],
): [Ministere, Ministere] | null {
  if (typeof a !== "string" || typeof b !== "string" || a === b) return null;
  const premier = liste.find((m) => m.slug === a);
  const second = liste.find((m) => m.slug === b);
  return premier === undefined || second === undefined ? null : [premier, second];
}

/** One side of the comparison, from the company that serves each of the ministry's domains. */
export function coteDe(
  ministere: Ministere,
  domaines: readonly DomaineServi[],
  societes: IndexSocietes,
): CoteComparaison {
  // The companies only: the domains whose operator is not known are said by their category (« non déterminé »), never
  // as one of the companies that serve the most (the review of PR 7: that group took a place, and the first at a tie).
  const groupes = groupesDe(domaines, societes)
    .filter((g) => g.societe !== null)
    .map((g) => ({ societe: g.societe, nom: g.nom, domaines: g.domaines.length }))
    .sort((x, y) => y.domaines - x.domaines || String(x.nom ?? "").localeCompare(String(y.nom ?? ""), "fr"));
  return {
    ministere,
    total: domaines.length,
    categories: new Map(parCategorie(domaines)),
    societes: groupes.slice(0, PREMIERES_SOCIETES),
  };
}
