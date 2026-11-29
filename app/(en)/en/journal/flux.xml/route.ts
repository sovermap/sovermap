import { requetePropre } from "@/lib/adresse-propre";
import { fluxDuJournal } from "@/lib/donnees/flux-journal";

// The Journal's Atom feed (point 13, § 10), in English (plan K): the latest published days, read from the day's data
// and shared an hour, like the sitemaps (lib/donnees/flux-journal.ts). Behind a closed door, the door answers 404
// before this route, and no data is read. Every answer carries its own Cache-Control: « no-store » when it fails.
export async function GET(requete: Request): Promise<Response> {
  // Any query answers a 308 to the route's own path, with nothing read (G.9: each would be a new entry of the CDN).
  const sale = requetePropre(requete);
  if (sale !== null) return sale;
  return fluxDuJournal("en");
}
