// Who serves each site of a commune, of a group of communes or of a council: the indexes of the territories give the seat
// of a site, not its operators, which are in its own record, the one its Radiographie reads. Read for a few sites only:
// beyond, the page shows what its index says, as it does when one of the records is not published. A file that cannot be read
// is an error, never such a page: the CDN would keep it until the next publication.
import "server-only";
import type { EnregistrementNom } from "@/pipeline/publication";
import { indisponible } from "./indisponible";
import { lecteur } from "./lecture";
import { fichesDuJour } from "./ministere-lecture";
import { type ExploitantVu, type IndexSocietes, lireIndexSocietes, societeVue } from "./radiographie";
import type { DomaineTerritoire } from "./territoires";

/** Up to this number of sites, their records are read. */
export const SITES_LUS = 10;

export type SitesServis = {
  /** Each site as its record says it: what the index of a département gives, for a council that has its name alone. */
  sites: readonly DomaineTerritoire[];
  /** The operators of each site, by their keys, once each. */
  exploitants: ReadonlyMap<string, readonly string[]>;
  /** What each of them does for the site, in the order of its record; a null company: a network of no known operator. */
  roles: ReadonlyMap<string, readonly Pick<ExploitantVu, "role" | "societe">[]>;
  societes: IndexSocietes;
};

/** The sites from their records; null when one of them is missing, or was not published whole. Pure. */
export function sitesServisDe(
  fiches: readonly { domaine: string; web: EnregistrementNom | null }[],
  societes: IndexSocietes,
): SitesServis | null {
  const sites: DomaineTerritoire[] = [];
  const exploitants = new Map<string, readonly string[]>();
  const roles = new Map<string, readonly Pick<ExploitantVu, "role" | "societe">[]>();
  for (const { domaine, web } of fiches) {
    if (web === null || web.reduit === true || web.tronque === true) return null;
    const repond = web.etat === "ok";
    sites.push({
      domaine,
      categorie: web.categorie,
      horsUE: web.horsUE,
      repond,
      raison: repond ? (web.raison ?? null) : null,
    });
    exploitants.set(domaine, [...new Set(web.exploitants.flatMap((e) => e.societe ?? []))]);
    roles.set(
      domaine,
      web.exploitants.map((e) => ({
        role: e.role === "diffusé par" ? "diffusé par" : "hébergé par",
        societe: societeVue(e.societe, societes),
      })),
    );
  }
  return { sites, exploitants, roles, societes };
}

/** The same, read from the day's data; null as well for no site, for too many of them, or when the day is not published. */
export async function sitesServis(domaines: readonly string[]): Promise<SitesServis | null> {
  if (domaines.length === 0 || domaines.length > SITES_LUS) return null;
  const etat = await lecteur.etat();
  if (etat.statut === "indisponible") indisponible();
  if (etat.statut !== "ok") return null;
  const [fiches, lu] = await Promise.all([
    fichesDuJour(domaines, etat.date),
    lecteur.fichier("index/exploitants.json"),
  ]);
  if (lu.statut === "absent" || lu.statut === "porte fermée") return null;
  const societes = lu.statut === "ok" ? lireIndexSocietes(lu.donnees) : null;
  if (fiches === null || societes === null) indisponible();
  return sitesServisDe(fiches, societes);
}
