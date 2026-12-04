// The answer of the communes' index route (app/(fr)/territoires/communes.json), once the door and the address are
// checked: built from the day's département files, never at build time (a new day needs no deployment), shared 6 hours by
// the CDN like the search's index (lib/donnees/index-recherche.ts).
import "server-only";
import { communesEnJson } from "@/lib/territoires-recherche";
import { lecteur } from "./lecture";
import { lireIndexTerritoires } from "./territoires";
import { partsDuJour } from "./territoires-lecture";

const ABSENT = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
const INDISPONIBLE = () => new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });

export async function indexDesCommunes(): Promise<Response> {
  const etat = await lecteur.etat();
  if (etat.statut !== "ok") return etat.statut === "indisponible" ? INDISPONIBLE() : ABSENT();
  const lu = await lecteur.fichier("index/territoires.json");
  if (lu.statut === "absent" || lu.statut === "porte fermée") return ABSENT();
  const index = lu.statut === "ok" ? lireIndexTerritoires(lu.donnees) : null;
  if (index === null) return INDISPONIBLE();
  try {
    const parts = await partsDuJour(index);
    const noms = new Map([...index.departements].map(([code, d]) => [code, d.nom] as const));
    return Response.json(communesEnJson(parts, noms), {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=21600, stale-while-revalidate=86400" },
    });
  } catch {
    return INDISPONIBLE();
  }
}
