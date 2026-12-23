import type contoursEcrits from "@/lib/carte/contours.json";

export type Contours = typeof contoursEcrits;
let demande: Promise<Contours> | undefined;
/** The outlines (lib/carte/contours.json): a file of their own, asked for once; a failed request is forgotten. */
export const chargerContours = (): Promise<Contours> =>
  (demande ??= import("@/lib/carte/contours.json")
    .then((m) => m.default)
    .catch((erreur: unknown) => {
      demande = undefined;
      throw erreur;
    }));

/** The pages that show the map of the territories. */
const AVEC_LA_CARTE = /^(?:\/en)?\/(?:territoires$|(?:regions|departements)\/)/;
export const montreLaCarte = (adresse: string): boolean => AVEC_LA_CARTE.test(adresse.replace(/[?#].*$/, ""));

/**
 * Asks for the map's code and its outlines at the click that opens a page with the map, in the same trip as the page
 * itself: the browser would otherwise learn of the first in the page's answer, and of the second by running the first.
 */
export function preparerLaCarte(adresse: string): void {
  if (!montreLaCarte(adresse)) return;
  // A request that fails is made again by the page, which then says so.
  void Promise.all([import("./CarteDescenteClient"), chargerContours()]).catch(() => undefined);
}
