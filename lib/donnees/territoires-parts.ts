// The share of a territory's sites served from outside the EU (the territories' map): read from the `repartition` that the
// collection writes into index/territoires.json (lib/donnees/territoires.ts), never counted by the site. The sites whose
// operator's headquarters is not known, and those whose web name did not answer, are in the total and never in the
// share: the pages say how many they are. Pure.
import type { IndexTerritoires, Repartition } from "./territoires";

export const REPARTITION_VIDE: Repartition = {
  total: 0,
  horsUE: 0,
  france: 0,
  ueHorsFrance: 0,
  nonDetermine: 0,
  neRepondPas: 0,
};

/** The share in percent, to one decimal and rounded as usual, like the headline figure: 110 of 1,151 make 9.6. */
export const pourcentDesSites = (r: Repartition): number | null =>
  r.total === 0 ? null : Math.round((1000 * r.horsUE) / r.total) / 10;

/** Under this number of domains a share says little (a single site moves it by several points): the map says so. */
export const SEUIL_PEU_DE_DOMAINES = 20;
/** The lower bounds, in percent, of the classes 1 to 4 of the colour scale (class 0: under the first). */
export const PALIERS_PART: readonly [number, number, number, number] = [5, 10, 15, 20];
/** « peu »: too few domains to tell a share (hatched); « aucune »: the index does not carry the shares yet (plain). */
export type Classe = 0 | 1 | 2 | 3 | 4 | "peu" | "aucune";

/** The class of a territory on the scale, from the share as it is written; « peu » when it has too few sites to say. */
export function classeDe(r: Repartition): Classe {
  const pourcent = pourcentDesSites(r);
  if (pourcent === null || r.total < SEUIL_PEU_DE_DOMAINES) return "peu";
  if (pourcent >= PALIERS_PART[3]) return 4;
  if (pourcent >= PALIERS_PART[2]) return 3;
  if (pourcent >= PALIERS_PART[1]) return 2;
  if (pourcent >= PALIERS_PART[0]) return 1;
  return 0;
}

export type PartsDuJour = {
  regions: ReadonlyMap<string, Repartition>;
  departements: ReadonlyMap<string, Repartition>;
};

/**
 * The répartitions of the day, from the index: null when it does not carry them (an index written before the collection
 * counted them, or a territory without): the map and the share column are then left out, never half drawn.
 */
export function partsDe(index: IndexTerritoires): PartsDuJour | null {
  const regions = new Map<string, Repartition>();
  const departements = new Map<string, Repartition>();
  for (const r of index.regions.values()) {
    if (r.repartition === null) return null;
    regions.set(r.code, r.repartition);
  }
  for (const d of index.departements.values()) {
    if (d.repartition === null) return null;
    departements.set(d.code, d.repartition);
  }
  return { regions, departements };
}
