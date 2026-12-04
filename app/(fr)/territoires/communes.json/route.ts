// The index of the communes for the search of the territories' map (rule 0.4 of chantier 4), the same for both languages
// (the names are French names): built on demand from the day's département files, served with a shared cache, loaded
// whole by the browser at the search's first use (lib/territoires-recherche.ts). Behind a closed door, the door's rewrite
// answers « not found » before this route; it checks the door again, and reads nothing.
import { requetePropre } from "@/lib/adresse-propre";
import { indexDesCommunes } from "@/lib/donnees/communes-index";
import { sitePublic } from "@/lib/site";

const ABSENT = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(requete: Request): Promise<Response> {
  if (!sitePublic()) return ABSENT();
  // Any query answers a 308 to the route's own path, with nothing read (G.9: each would be a new entry of the CDN).
  const sale = requetePropre(requete);
  if (sale !== null) return sale;
  return indexDesCommunes();
}
