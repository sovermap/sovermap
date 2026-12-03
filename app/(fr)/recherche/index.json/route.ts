// The search's index (D.2, R4), in French: built on demand from the day's data (lib/donnees/index-recherche.ts), served
// with a shared cache. Behind a closed door, the door's rewrite answers « not found » before this route; it checks the
// door again, and reads nothing.
import { requetePropre } from "@/lib/adresse-propre";
import { indexDeRecherche } from "@/lib/donnees/index-recherche";
import { sitePublic } from "@/lib/site";

const ABSENT = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(requete: Request): Promise<Response> {
  if (!sitePublic()) return ABSENT();
  // Any query answers a 308 to the route's own path, with nothing read (G.9: each would be a new entry of the CDN).
  const sale = requetePropre(requete);
  if (sale !== null) return sale;
  return indexDeRecherche("fr");
}
