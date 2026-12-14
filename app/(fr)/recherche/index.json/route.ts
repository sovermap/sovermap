// The search's index (D.2, R4), in French: prepared at build from the day's data (lib/donnees/index-recherche.ts), served by
// the CDN. Behind a closed door, the door's rewrite answers « not found » before this route; it checks the
// door again, and reads nothing.
import { indexDeRecherche } from "@/lib/donnees/index-recherche";
import { sitePublic } from "@/lib/site";

// Prepared at build from the day's publication, then served by the CDN until the next one (chantier 7, B.1).
export const dynamic = "force-static";

const ABSENT = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(): Promise<Response> {
  if (!sitePublic()) return ABSENT();
  return indexDeRecherche("fr");
}
