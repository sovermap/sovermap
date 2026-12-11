// The title of a tab, and of a search result (chantier 6, F.2): the name of the page first, and as much of what the page holds
// as fits the 70 characters the engines show whole, the site's name and its dot included (« · Sovermap »).

import { dictionnaire } from "@/lib/i18n/dictionnaire";
import type { Langue } from "@/lib/i18n/langue";

/** The longest title shown whole, with the site's name after it. */
export const LONGUEUR_MAX_ONGLET = 70;

/**
 * The first wording that fits, from the longest to the shortest (the last is the name alone, never cut: a name longer than
 * the room is shown as it is, and the engine cuts it). What the site's template adds after the title is counted.
 */
export function titreOnglet(souhaits: readonly [string, ...string[]], langue: Langue): string {
  const reserve = dictionnaire(langue).meta.titre("").length;
  const tient = souhaits.find((s) => s.length + reserve <= LONGUEUR_MAX_ONGLET);
  return tient ?? souhaits[souhaits.length - 1] ?? souhaits[0];
}
