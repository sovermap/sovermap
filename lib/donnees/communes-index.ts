// The answer of the communes' index route (app/(fr)/territoires/communes.json), once the door and the address are
// checked: built from the day's département files, never at build time (a new day needs no deployment), shared 6 hours by
// the CDN like the search's index (lib/donnees/index-recherche.ts).
import "server-only";
import { cacheCommunes, communesEnJson } from "@/lib/territoires-recherche";
import { lecteur } from "./lecture";
import { lireIndexTerritoires } from "./territoires";
import { fichiersDepartementsDuJour } from "./territoires-lecture";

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
    const { fichiers, manquants } = await fichiersDepartementsDuJour(index);
    // Nothing could be read: unavailable, never kept. Some départements left out: the index is served without them, for a
    // short while only, so that the next try reads them again (their lists of communes are then missing, nothing else).
    if (fichiers.size === 0) return INDISPONIBLE();
    if (manquants.length > 0)
      console.error(`index des communes : ${manquants.length} département(s) illisible(s) : ${manquants.join(" ")}`);
    return Response.json(communesEnJson(index, fichiers), {
      headers: { "Cache-Control": cacheCommunes(manquants.length) },
    });
  } catch {
    return INDISPONIBLE();
  }
}
