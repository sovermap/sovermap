// The history of the figure read from the day's data for the journal: its list, a day's page and its feed.
import type { Langue } from "@/lib/i18n/langue";
import { effetsDesPreuves } from "./historique";
import { lecteur } from "./lecture";
import { phraseDesPreuves } from "./phrases";

/**
 * The sentence of each day when the proofs moved the home page's figure, by date; « that day », for the date is the title
 * of what the journal says of it. No history, no sentence; a history that cannot be read now is told apart, so that a page
 * without its sentence is never kept.
 */
export async function phrasesDesPreuves(langue: Langue): Promise<ReadonlyMap<string, string> | "indisponible"> {
  const lu = await lecteur.fichier("agregats/historique.json");
  if (lu.statut === "indisponible") return "indisponible";
  const effets = lu.statut === "ok" ? effetsDesPreuves(lu.donnees) : [];
  return new Map(effets.map((e) => [e.date, phraseDesPreuves(e, langue, false)]));
}
