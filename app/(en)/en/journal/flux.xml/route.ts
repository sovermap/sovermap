import { fluxDuJournal } from "@/lib/donnees/flux-journal";

// The Journal's Atom feed (point 13, § 10), in English (plan K): the latest published days, read from the day's data
// and shared an hour, like the sitemaps (lib/donnees/flux-journal.ts). Behind a closed door, the door answers 404
// before this route, and no data is read. Every answer carries its own Cache-Control: « no-store » when it fails.
// Prepared at build from the day's publication, then served by the CDN until the next one (chantier 7, B.1).
export const dynamic = "force-static";

export async function GET(): Promise<Response> {
  return fluxDuJournal("en");
}
