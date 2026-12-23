// The reading of the territories' indexes for their pages (D.2): behind a closed door, or before the indexes were ever
// published, the page answers « not found »; a file that cannot be read, or does not pass its checks, is an error
// (lib/donnees/indisponible.ts), never an empty page kept by the CDN.
import { notFound } from "next/navigation";
import { indisponible } from "./indisponible";
import { enLots } from "./lots";
import { lecteur } from "./lecture";
import type { PremierDuTerritoire } from "./phrases";
import { type IndexSocietes, lireIndexSocietes } from "./radiographie";
import {
  type FichierDepartement,
  type IndexTerritoires,
  lireFichierDepartement,
  lireIndexTerritoires,
  type PremierLu,
} from "./territoires";
import { sitePublic } from "@/lib/site";

/** index/territoires.json of the day, checked. */
export async function indexTerritoiresDuJour(): Promise<IndexTerritoires> {
  if (!sitePublic()) notFound();
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  const lu = etat.statut === "ok" ? await lecteur.fichier("index/territoires.json") : etat;
  if (lu.statut === "absent") notFound();
  const index = lu.statut === "ok" ? lireIndexTerritoires(lu.donnees) : null;
  if (index === null) indisponible();
  return index;
}

/**
 * index/territoires/<code>.json of the day, checked: the département's communes and groups. The file's name is in lower
 * case (« 2a.json » for Corse-du-Sud, as the collection writes it: the data paths are lower case, lecture.ts); the code
 * inside keeps its official case.
 */
export async function fichierDepartementDuJour(code: string): Promise<FichierDepartement> {
  const etat = await lecteur.etat();
  const lu = await lecteur.fichier(`index/territoires/${code.toLowerCase()}.json`);
  if (lu.statut === "absent" || lu.statut === "porte fermée") notFound();
  const fichier = lu.statut === "ok" ? lireFichierDepartement(lu.donnees, code) : null;
  if (fichier === null) indisponible();
  // A file of another day (the day before's, read when today's could not be) would show its lists under today's date,
  // and a commune or a group added today would answer « not found », kept by the CDN: the page is unavailable instead,
  // never cached (fiche() treats a record of another day the same way).
  if (lu.statut === "ok" && etat.statut === "ok" && lu.date !== etat.date) indisponible();
  return fichier;
}

/** Every domain of some départements, their councils' included: whose changes a territory's page tells. */
export async function domainesDuTerritoire(codes: readonly string[]): Promise<string[]> {
  const fichiers = await Promise.all(codes.map(fichierDepartementDuJour));
  return fichiers.flatMap((f) =>
    [{ domaines: f.conseil }, ...f.communes, ...f.groupements].flatMap((x) => x.domaines.map((d) => d.domaine)),
  );
}

/** The day's companies, by which a change is said (lib/journal-phrases.ts). */
export async function societesDuJour(): Promise<IndexSocietes> {
  const lu = await lecteur.fichier("index/exploitants.json");
  if (lu.statut === "absent") return new Map();
  return (lu.statut === "ok" ? lireIndexSocietes(lu.donnees) : null) ?? indisponible();
}

/** The operator that serves the most sites of a territory, by its name of the day; null when the index names none. */
export async function premierDuTerritoire(premier: PremierLu | null): Promise<PremierDuTerritoire | null> {
  const societe = premier === null ? undefined : (await societesDuJour()).get(premier.exploitant);
  return premier === null || societe === undefined ? null : { nom: societe.nom, sites: premier.sites };
}

/** How many département files are read at once for the communes' index (the data cache and GitHub are spared a burst). */
export const LECTURES_EN_MEME_TEMPS = 8;

/**
 * The département files of the day: what the index of the communes is made from (the territories' pages need only their
 * own file, and the shares are in the index). A file that cannot be read is left out and named in `manquants`, never a
 * reason to refuse the others.
 */
export async function fichiersDepartementsDuJour(
  index: IndexTerritoires,
): Promise<{ fichiers: Map<string, FichierDepartement>; manquants: string[] }> {
  const codes = [...index.departements.keys()];
  const lus = await enLots(codes, LECTURES_EN_MEME_TEMPS, (code) => fichierDepartementDuJour(code));
  const fichiers = new Map<string, FichierDepartement>();
  const manquants: string[] = [];
  lus.forEach((r, i) => {
    const code = codes[i] ?? "";
    if (r.status === "fulfilled") fichiers.set(code, r.value);
    else manquants.push(code);
  });
  return { fichiers, manquants };
}
