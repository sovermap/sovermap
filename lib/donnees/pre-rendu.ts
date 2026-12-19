// The pages with a value that are prepared at build: every ministry and journal day the day's
// publication holds, every country of the referential, and every record page: each registered domain, company,
// région, département, commune and group of communes, in both languages (the English Radiographie of the « État »
// perimeter's domains only: plan K). Their routes answer « not found » to any other value, with nothing computed
// (dynamicParams = false). Behind a closed door, nothing is read, so nothing is prepared (lib/porte.ts). The keys are
// those of the day's indexes, written as the pages write their own addresses.
import "server-only";
import { toutesLesPaires } from "@/lib/comparer-adresse";
import { lireIndexDomaines } from "@/lib/donnees/domaines";
import { indisponible } from "@/lib/donnees/indisponible";
import { joursPublies } from "@/lib/donnees/journal";
import { lecteur } from "@/lib/donnees/lecture";
import { enLots } from "@/lib/donnees/lots";
import { listeMinisteres } from "@/lib/donnees/ministere-lecture";
import { SLUGS_PAYS } from "@/lib/donnees/pays";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import {
  adresseCommune,
  adresseDepartement,
  adresseGroupement,
  adresseRegion,
  type FichierDepartement,
  type IndexTerritoires,
  lireFichierDepartement,
  lireIndexTerritoires,
} from "@/lib/donnees/territoires";
import { LECTURES_EN_MEME_TEMPS } from "@/lib/donnees/territoires-lecture";
import type { Langue } from "@/lib/i18n/langue";
import { sitePublic } from "@/lib/site";

export async function parametresMinisteres(): Promise<{ slug: string }[]> {
  if (!sitePublic()) return [];
  const liste = await listeMinisteres();
  if (liste === "indisponible") indisponible();
  return (liste ?? []).map((m) => ({ slug: m.slug }));
}

// Every country of the referential, with or without a domain: a country that serves none still has its page, never
// offered to the engines (components/pages/Pays.tsx).
export function parametresPays(): { slug: string }[] {
  return sitePublic() ? SLUGS_PAYS.map((slug) => ({ slug })) : [];
}

export async function parametresJournal(): Promise<{ date: string }[]> {
  if (!sitePublic()) return [];
  const etat = await lecteur.etat();
  if (etat.statut === "indisponible") indisponible();
  return etat.statut === "ok" ? joursPublies(etat.donnees).map((date) => ({ date })) : [];
}

// « Comparer deux ministères »: one page for the form with a ministry chosen, and one for each pair of the
// day's list, each pair once, its two addresses in alphabetical order (lib/comparer-adresse.ts). For the 24 ministries of
// the day, 24 and 276 pages in each language, and nothing computed when one is asked.
export async function parametresComparerA(): Promise<{ a: string }[]> {
  return (await parametresMinisteres()).map(({ slug }) => ({ a: slug }));
}

export async function parametresComparerPaires(): Promise<{ a: string; b: string }[]> {
  return toutesLesPaires((await parametresMinisteres()).map(({ slug }) => slug)).map(([a, b]) => ({ a, b }));
}

/** A published file of the day, for the build: null when it is not published (yet); one that cannot be read stops the build. */
async function fichierDuJour(chemin: string): Promise<unknown> {
  const lu = await lecteur.fichier(chemin);
  if (lu.statut === "indisponible") indisponible();
  return lu.statut === "ok" ? lu.donnees : null;
}

/** The key of a page, from its address (« /communes/35238-rennes » → « 35238-rennes »), each key once. */
function cles(adresses: readonly string[], debut: string): { cle: string }[] {
  return [...new Set(adresses.map((a) => a.slice(debut.length)))].map((cle) => ({ cle }));
}

/**
 * Every registered domain of the day's index, for the French Radiographie; for the English one, the « État » perimeter's
 * domains only: beyond it, its French page is the one there is (components/pages/Radiographie.tsx).
 */
export async function parametresRadiographies(langue: Langue): Promise<{ domaine: string }[]> {
  if (!sitePublic()) return [];
  const brut = await fichierDuJour("index/domaines.json");
  if (brut === null) return [];
  const domaines = lireIndexDomaines(brut);
  if (domaines === null) indisponible();
  const retenus = domaines.filter((d) => langue === "fr" || d.etat).map((d) => d.domaine);
  return [...new Set(retenus)].map((domaine) => ({ domaine }));
}

/** Every company of the day's index (index/exploitants.json). */
export async function parametresSocietes(): Promise<{ cle: string }[]> {
  if (!sitePublic()) return [];
  const brut = await fichierDuJour("index/exploitants.json");
  if (brut === null) return [];
  const societes = lireIndexSocietes(brut);
  if (societes === null) indisponible();
  return [...societes.keys()].map((cle) => ({ cle }));
}

type Territoires = { index: IndexTerritoires; departements: FichierDepartement[] };

/** The territories' indexes of the day, read once by this process: the files of the départements hold the communes and groups. */
let territoiresLus: Promise<Territoires | null> | null = null;

async function territoiresDuJour(): Promise<Territoires | null> {
  const brut = await fichierDuJour("index/territoires.json");
  if (brut === null) return null;
  const index = lireIndexTerritoires(brut);
  if (index === null) indisponible();
  const codes = [...index.departements.keys()];
  const lus = await enLots(codes, LECTURES_EN_MEME_TEMPS, async (code) => {
    const fichier = await fichierDuJour(`index/territoires/${code.toLowerCase()}.json`);
    if (fichier === null) return null;
    const departement = lireFichierDepartement(fichier, code);
    if (departement === null) indisponible();
    return departement;
  });
  const departements: FichierDepartement[] = [];
  for (const lu of lus) {
    // One that cannot be read stops the build: a page prepared without its département would be frozen « not found ».
    if (lu.status === "rejected") throw lu.reason;
    if (lu.value !== null) departements.push(lu.value);
  }
  return { index, departements };
}

function territoires(): Promise<Territoires | null> {
  territoiresLus ??= territoiresDuJour().catch((erreur: unknown) => {
    territoiresLus = null;
    throw erreur;
  });
  return territoiresLus;
}

export async function parametresRegions(): Promise<{ cle: string }[]> {
  if (!sitePublic()) return [];
  const lus = await territoires();
  return cles(
    [...(lus?.index.regions.values() ?? [])].map((r) => adresseRegion(r.code, r.nom)),
    "/regions/",
  );
}

export async function parametresDepartements(): Promise<{ cle: string }[]> {
  if (!sitePublic()) return [];
  const lus = await territoires();
  return cles(
    [...(lus?.index.departements.values() ?? [])].map((d) => adresseDepartement(d.code, d.nom)),
    "/departements/",
  );
}

export async function parametresCommunes(): Promise<{ cle: string }[]> {
  if (!sitePublic()) return [];
  const lus = await territoires();
  return cles(
    (lus?.departements ?? []).flatMap((d) => d.communes.map((c) => adresseCommune(c.code, c.nom))),
    "/communes/",
  );
}

/** The groups of communes that have a SIREN (the key of their address). */
export async function parametresGroupements(): Promise<{ cle: string }[]> {
  if (!sitePublic()) return [];
  const lus = await territoires();
  return cles(
    (lus?.departements ?? []).flatMap((d) =>
      d.groupements.flatMap((g) => (g.siren === null ? [] : [adresseGroupement(g.siren, g.nom)])),
    ),
    "/groupements/",
  );
}
