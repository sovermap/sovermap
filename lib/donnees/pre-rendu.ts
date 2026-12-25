// The pages with a value that are prepared at build: every ministry the day's publication holds, the journal's days of
// the last four months (an older one is made at its first visit: lib/donnees/journal.ts, joursPrepares), every country
// of the referential, and the record pages the search engines may index: each company, région and département (every one
// of them: their routes answer « not found » to any other value, with nothing computed), and the Radiographies of the
// domains that end in « .gouv.fr », in both languages, and of the other sites that people look for, in French
// (lib/vues.ts). The other domains, the communes and the groups of communes are rendered at their first visit and kept by
// the CDN (docs/quotas.md). Behind a closed door, nothing is read, so nothing is prepared (lib/porte.ts). The keys are
// those of the day's indexes, written as the pages write their own addresses.
import "server-only";
import { toutesLesPaires } from "@/lib/comparer-adresse";
import { lireIndexDomaines } from "@/lib/donnees/domaines";
import { indisponible } from "@/lib/donnees/indisponible";
import { joursPrepares } from "@/lib/donnees/journal";
import { lecteur } from "@/lib/donnees/lecture";
import { listeMinisteres } from "@/lib/donnees/ministere-lecture";
import { anciennesAdresses, type Ministere } from "@/lib/donnees/ministeres";
import { SLUGS_PAYS } from "@/lib/donnees/pays";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import { REMPLACEES } from "./societes-remplacees";
import {
  adresseDepartement,
  adresseRegion,
  type IndexTerritoires,
  lireIndexTerritoires,
} from "@/lib/donnees/territoires";
import type { Langue } from "@/lib/i18n/langue";
import { sitePublic } from "@/lib/site";
import { estPreparee } from "@/lib/vues";

async function ministeresDuJour(): Promise<Ministere[]> {
  if (!sitePublic()) return [];
  const liste = await listeMinisteres();
  if (liste === "indisponible") indisponible();
  return liste ?? [];
}

/** Every ministry of the day's list, and the old address of one whose name changed: its page leads to it. */
export async function parametresMinisteres(): Promise<{ slug: string }[]> {
  const liste = await ministeresDuJour();
  return [...liste.map((m) => m.slug), ...anciennesAdresses(liste).keys()].map((slug) => ({ slug }));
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
  return etat.statut === "ok" ? joursPrepares(etat.donnees).map((date) => ({ date })) : [];
}

// « Comparer deux ministères »: one page for the form with a ministry chosen, and one for each pair of the
// day's list, each pair once, its two addresses in alphabetical order (lib/comparer-adresse.ts). For the 24 ministries of
// the day, 24 and 276 pages in each language, and nothing computed when one is asked. The old address of a renamed ministry has
// no page here, on purpose: these pages are kept out of the search engines, and 47 more for each name would weigh for nobody.
export async function parametresComparerA(): Promise<{ a: string }[]> {
  return (await ministeresDuJour()).map((m) => ({ a: m.slug }));
}

export async function parametresComparerPaires(): Promise<{ a: string; b: string }[]> {
  return toutesLesPaires((await ministeresDuJour()).map((m) => m.slug)).map(([a, b]) => ({ a, b }));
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
 * The domains whose Radiographie is prepared at build, by the routing's own rule (lib/vues.ts, estPreparee): those that
 * end in « .gouv.fr », and in French the other sites that people look for. In English, those of the « État » perimeter
 * only: beyond it, its French page is the one there is (components/pages/Radiographie.tsx). Every other domain keeps its
 * page computed at its first visit and kept by the CDN (docs/quotas.md).
 */
export async function parametresRadiographies(langue: Langue): Promise<{ domaine: string }[]> {
  if (!sitePublic()) return [];
  const brut = await fichierDuJour("index/domaines.json");
  if (brut === null) return [];
  const domaines = lireIndexDomaines(brut);
  if (domaines === null) indisponible();
  const retenus = domaines
    .filter((d) => estPreparee(langue, d.domaine) && (langue === "fr" || d.etat))
    .map((d) => d.domaine);
  return [...new Set(retenus)].map((domaine) => ({ domaine }));
}

/** Every company of the day's index (index/exploitants.json), and the old key of one: its page leads to it. */
export async function parametresSocietes(): Promise<{ cle: string }[]> {
  if (!sitePublic()) return [];
  const brut = await fichierDuJour("index/exploitants.json");
  if (brut === null) return [];
  const societes = lireIndexSocietes(brut);
  if (societes === null) indisponible();
  const anciennes = [...REMPLACEES].flatMap(([cle, vers]) => (!societes.has(cle) && societes.has(vers) ? [cle] : []));
  return [...societes.keys(), ...anciennes].map((cle) => ({ cle }));
}

/** The territories' index of the day, read once by this process. */
let territoiresLus: Promise<IndexTerritoires | null> | null = null;

async function territoiresDuJour(): Promise<IndexTerritoires | null> {
  const brut = await fichierDuJour("index/territoires.json");
  if (brut === null) return null;
  const index = lireIndexTerritoires(brut);
  if (index === null) indisponible();
  return index;
}

function territoires(): Promise<IndexTerritoires | null> {
  territoiresLus ??= territoiresDuJour().catch((erreur: unknown) => {
    territoiresLus = null;
    throw erreur;
  });
  return territoiresLus;
}

export async function parametresRegions(): Promise<{ cle: string }[]> {
  if (!sitePublic()) return [];
  const index = await territoires();
  return cles(
    [...(index?.regions.values() ?? [])].map((r) => adresseRegion(r.code, r.nom)),
    "/regions/",
  );
}

export async function parametresDepartements(): Promise<{ cle: string }[]> {
  if (!sitePublic()) return [];
  const index = await territoires();
  return cles(
    [...(index?.departements.values() ?? [])].map((d) => adresseDepartement(d.code, d.nom)),
    "/departements/",
  );
}
