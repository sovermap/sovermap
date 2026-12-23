// The Journal's Atom feed, for its route in each language (app/(fr)/journal/flux.xml, its English twin
// under /en): the latest published days, read from the day's data and shared an hour, like the sitemaps. The route
// checks its address first; this module reads. Behind a closed door, the door answers 404 before the route.
import "server-only";
import { phrasesDesPreuves } from "@/lib/donnees/historique-lecture";
import { cheminJour, joursPublies, lireJour, type Jour } from "@/lib/donnees/journal";
import { lecteur } from "@/lib/donnees/lecture";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import type { Langue } from "@/lib/i18n/langue";
import { fluxAtom, JOURS_DU_FLUX } from "@/lib/journal-flux";
import { CACHE_PLANS } from "@/lib/referencement";
import { origineDuSite } from "@/lib/site";
import { reponseIndisponible } from "@/lib/donnees/indisponible";

const ABSENT = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

/** The answer of the feed's route in a language, once its address is checked. */
export async function fluxDuJournal(langue: Langue): Promise<Response> {
  const etat = await lecteur.etat();
  if (etat.statut !== "ok") return etat.statut === "indisponible" ? reponseIndisponible() : ABSENT();
  const dates = joursPublies(etat.donnees).slice(0, JOURS_DU_FLUX);
  const lus = await Promise.all(dates.map((date) => lecteur.fichier(cheminJour(date))));
  // A day published but unreadable is an error, never a day left out silently.
  const jours: Jour[] = [];
  for (const lu of lus) {
    const jour = lu.statut === "ok" ? lireJour(lu.donnees) : null;
    if (jour === null) return reponseIndisponible();
    jours.push(jour);
  }
  // The companies' names and seats, for the sentences.
  const index = await lecteur.fichier("index/exploitants.json");
  const societes = index.statut === "ok" ? lireIndexSocietes(index.donnees) : null;
  if (societes === null) return reponseIndisponible();
  const preuves = await phrasesDesPreuves(langue);
  if (preuves === "indisponible") return reponseIndisponible();
  return new Response(fluxAtom(origineDuSite(), jours, langue, societes, preuves), {
    headers: {
      "Content-Type": "application/atom+xml; charset=utf-8",
      "Cache-Control": CACHE_PLANS,
      "X-Robots-Tag": "noindex",
    },
  });
}
