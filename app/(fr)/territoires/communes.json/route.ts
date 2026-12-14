// The index of the communes for the search of the territories' map (chantier 4), the same for both languages
// (the names are French names): built on demand from the day's département files, served with a shared cache, loaded
// whole by the browser at the search's first use (lib/territoires-recherche.ts). Behind a closed door, the door's rewrite
// answers « not found » before this route; it checks the door again, and reads nothing.
import { indexDesCommunes } from "@/lib/donnees/communes-index";
import { sitePublic } from "@/lib/site";

// Prepared at build from the day's publication, then served by the CDN until the next one (chantier 7, B.1).
export const dynamic = "force-static";

const ABSENT = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(): Promise<Response> {
  if (!sitePublic()) return ABSENT();
  return indexDesCommunes();
}
