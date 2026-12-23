// The domains of the « État » perimeter of the day (index/domaines.json, read by the server): the ones that have an
// English Radiographie (plan K: beyond the perimeter, the English pages lead to the French one, so that no link of the
// site ever leads to a 404 and the cost of the English pages stays within the target, plan § 11).
import "server-only";
import { lireIndexDomaines } from "./domaines";
import { lecteur } from "./lecture";

const DEJA_LUS = new WeakMap<object, ReadonlySet<string>>();
const JOURS_LUS = new WeakMap<object, ReadonlyMap<string, string>>();

/**
 * The day a domain's Radiographie last changed (the sitemap's own date), or null when the index does not give it. For the
 * pages prepared at build only: the index of all the domains is read and kept once for all of them.
 */
export async function jourDuDomaine(domaine: string): Promise<string | null> {
  const lu = await lecteur.fichier("index/domaines.json");
  if (lu.statut !== "ok" || typeof lu.donnees !== "object" || lu.donnees === null) return null;
  let jours = JOURS_LUS.get(lu.donnees);
  if (jours === undefined) {
    jours = new Map(
      (lireIndexDomaines(lu.donnees) ?? []).flatMap((d) => (d.date === null ? [] : [[d.domaine, d.date]])),
    );
    JOURS_LUS.set(lu.donnees, jours);
  }
  return jours.get(domaine) ?? null;
}

/**
 * The day's « État » domains; an empty set when the index is not published (the English pages then lead every domain to
 * its French page); « indisponible » when it is published but cannot be read, or does not read as the index.
 */
export async function domainesDeLEtat(): Promise<ReadonlySet<string> | "indisponible"> {
  const lu = await lecteur.fichier("index/domaines.json");
  if (lu.statut === "absent" || lu.statut === "porte fermée") return new Set();
  if (lu.statut !== "ok") return "indisponible";
  const donnees = lu.donnees;
  if (typeof donnees === "object" && donnees !== null) {
    const deja = DEJA_LUS.get(donnees);
    if (deja !== undefined) return deja;
  }
  const index = lireIndexDomaines(donnees);
  if (index === null) return "indisponible";
  const etat = new Set(index.flatMap((d) => (d.etat ? [d.domaine] : [])));
  if (typeof donnees === "object" && donnees !== null) DEJA_LUS.set(donnees, etat);
  return etat;
}
