// The answer of the communes' index route (app/(fr)/territoires/communes.json), once the door and the address are
// checked: built from the day's département files, prepared at build and served by the CDN until the next publication
// (chantier 7, B.1), like the search's index (lib/donnees/index-recherche.ts).
import "server-only";
import { enConstruction } from "@/lib/site";
import { cacheCommunes, communesEnJson } from "@/lib/territoires-recherche";
import { lecteur } from "./lecture";
import { lireIndexTerritoires } from "./territoires";
import { fichiersDepartementsDuJour } from "./territoires-lecture";
import { reponseIndisponible } from "@/lib/donnees/indisponible";

const ABSENT = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function indexDesCommunes(): Promise<Response> {
  const etat = await lecteur.etat();
  if (etat.statut !== "ok") return etat.statut === "indisponible" ? reponseIndisponible() : ABSENT();
  const lu = await lecteur.fichier("index/territoires.json");
  if (lu.statut === "absent" || lu.statut === "porte fermée") return ABSENT();
  const index = lu.statut === "ok" ? lireIndexTerritoires(lu.donnees) : null;
  if (index === null) return reponseIndisponible();
  try {
    const { fichiers, manquants } = await fichiersDepartementsDuJour(index);
    // Nothing could be read: unavailable, never kept. Some départements left out: the index is served without them, for a
    // short while only, so that the next try reads them again (their lists of communes are then missing, nothing else);
    // while it is prepared, it stops the build instead, so that no partial index is kept until the next publication.
    if (fichiers.size === 0 || (manquants.length > 0 && enConstruction())) return reponseIndisponible();
    if (manquants.length > 0)
      console.error(`index des communes : ${manquants.length} département(s) illisible(s) : ${manquants.join(" ")}`);
    return Response.json(communesEnJson(index, fichiers), {
      headers: { "Cache-Control": cacheCommunes(manquants.length) },
    });
  } catch {
    return reponseIndisponible();
  }
}
