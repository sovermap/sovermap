// The title of a tab, and of a search result: the name of the page first, and as much of what the page holds as fits the
// characters that the engines show whole (lib/i18n/navigateur-entete.ts, which writes the site's name after it).
import { SUITE_DU_TITRE, TITRE_MAX } from "@/lib/i18n/navigateur-entete";

/**
 * The longest wording that fits with the site's name after it; else the longest that fits without: what the page holds is
 * worth more than the name of the site, which the engines show beside it. The last wording is the name of the page alone, never
 * cut: longer than the room, it is shown as it is.
 */
export function titreOnglet(souhaits: readonly [string, ...string[]]): string {
  const nomSeul = souhaits[souhaits.length - 1] ?? souhaits[0];
  const tient = (liste: readonly string[], place: number) => liste.find((s) => s.length <= place);
  return tient(souhaits.slice(0, -1), TITRE_MAX - SUITE_DU_TITRE.length) ?? tient(souhaits, TITRE_MAX) ?? nomSeul;
}
