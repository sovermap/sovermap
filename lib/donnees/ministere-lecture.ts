// How the server reads a ministry for its pages (D.2, R8) and for « Comparer deux ministères » (R13; brief of
// chantier 3, E.3): the ministry of an address, then the company that serves each of its domains. Behind a closed door,
// nothing is read (lib/donnees/lecture.ts).
import "server-only";
import { fiche } from "@/lib/donnees/fiches";
import { lecteur } from "@/lib/donnees/lecture";
import { type DomaineServi, lireMinisteres, type Ministere } from "@/lib/donnees/ministeres";
import type { Categorie } from "@/lib/donnees/radiographie";
import type { EnregistrementDomaine, EnregistrementNom } from "@/pipeline/publication";

const CATEGORIES: readonly Categorie[] = [
  "France",
  "UE hors France",
  "Europe hors UE",
  "hors d'Europe",
  "non déterminé",
];

export const estSlug = (s: string) => /^[a-z0-9-]{1,100}$/.test(s);

/** The day's list of ministries: null when it is not published yet; « indisponible » when it cannot be read. */
export async function listeMinisteres(): Promise<Ministere[] | null | "indisponible"> {
  const lu = await lecteur.fichier("index/ministeres.json");
  if (lu.statut === "absent" || lu.statut === "porte fermée") return null;
  return (lu.statut === "ok" ? lireMinisteres(lu.donnees) : null) ?? "indisponible";
}

/**
 * The ministry of an address: null when the day's index has none (or is not published yet); « indisponible » when the
 * index cannot be read or does not pass its checks, an error, never a « not found » kept by the CDN (the review of PR
 * 22).
 */
export async function ministereDe(slug: string): Promise<Ministere | null | "indisponible"> {
  const liste = await listeMinisteres();
  return liste === null || liste === "indisponible" ? liste : (liste.find((m) => m.slug === slug) ?? null);
}

/** Maps a list a few at a time: a ministry's records are read 16 at once, never hundreds (GitHub's limits). */
async function parLots<T, U>(liste: readonly T[], fn: (e: T) => Promise<U>, n = 16): Promise<U[]> {
  const resultats: U[] = [];
  for (let i = 0; i < liste.length; i += n) resultats.push(...(await Promise.all(liste.slice(i, i + n).map(fn))));
  return resultats;
}

/** The company that serves a web name: the one that delivers it when a CDN does, otherwise the first that hosts it. */
function servi(domaine: string, web: EnregistrementNom | null): DomaineServi {
  const exploitants = web?.exploitants ?? [];
  const e =
    exploitants.find((x) => x.role === "diffusé par" && x.societe !== null) ??
    exploitants.find((x) => x.societe !== null);
  const categorie = CATEGORIES.find((c) => c === web?.categorie) ?? "non déterminé";
  // A name that does not answer is said as such; otherwise the reason the collection gives.
  const motif =
    categorie !== "non déterminé" || web === null
      ? null
      : web.etat !== "ok"
        ? "ne-repond-pas"
        : web.raison === "mere-non-trouvee" || web.raison === "exploitant-inconnu"
          ? web.raison
          : null;
  return { domaine, societe: e?.societe ?? null, categorie, motif };
}

/**
 * Each domain of a ministry with the company that serves it, from the day's records (cached). A record that cannot be
 * read gives null (the page then answers an error, never « non déterminé » kept by the CDN); a record that is not
 * published stays « non déterminé » (the review of PR 22).
 */
export async function domainesServis(m: Ministere, date: string): Promise<DomaineServi[] | null> {
  const lire = (chemin: string) => lecteur.fichier(chemin);
  const servis = await parLots(m.domaines, async (d): Promise<DomaineServi | null> => {
    const lu = await fiche(lire, "domaines", d, date);
    if (lu.statut === "absent") return servi(d, null);
    if (lu.statut !== "ok") return null;
    const nomWeb = (lu.donnees as unknown as EnregistrementDomaine).nomWeb;
    const web = await fiche(lire, "noms", nomWeb, date);
    if (web.statut !== "ok" && web.statut !== "absent") return null;
    return servi(d, web.statut === "ok" ? (web.donnees as unknown as EnregistrementNom) : null);
  });
  return servis.some((s) => s === null) ? null : servis.filter((s): s is DomaineServi => s !== null);
}
