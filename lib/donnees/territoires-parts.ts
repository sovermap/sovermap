// The share of a territory's domains served from outside the EU (the proposals of the territories' map, rule 0.4 of
// chantier 4): counted from the département files of the day (index/territoires/<département>.json), never written back
// into them. A domain counts once in a territory, whatever the number of its offices (a group of communes reaches several
// communes). The share is a minimum: the domains whose retained seat is not determined are in the total, never in the
// share. Pure, but for `partsDuJour`, which reads the day's files.
import type { DomaineTerritoire, FichierDepartement, IndexTerritoires } from "./territoires";

/** What the domains of a territory are, by the category of their retained seat; `total` is their sum. */
export type Repartition = {
  total: number;
  /** « hors d'Europe » and « Europe hors UE »: the accent of the charter. */
  horsUE: number;
  france: number;
  ueHorsFrance: number;
  nonDetermine: number;
};

export const REPARTITION_VIDE: Repartition = { total: 0, horsUE: 0, france: 0, ueHorsFrance: 0, nonDetermine: 0 };

/** The domains of a département file: its council's, its communes' and its groups', each once. */
export function domainesDuFichier(f: FichierDepartement): DomaineTerritoire[] {
  return [...f.conseil, ...f.communes.flatMap((c) => c.domaines), ...f.groupements.flatMap((g) => g.domaines)];
}

/** The répartition of some domains, each domain counted once (the first occurrence gives its category). */
export function repartitionDe(domaines: Iterable<DomaineTerritoire>): Repartition {
  const vus = new Set<string>();
  let [horsUE, france, ueHorsFrance, nonDetermine] = [0, 0, 0, 0];
  for (const d of domaines) {
    if (vus.has(d.domaine)) continue;
    vus.add(d.domaine);
    if (d.horsUE === true) horsUE += 1;
    else if (d.horsUE === null) nonDetermine += 1;
    else if (d.categorie === "UE hors France") ueHorsFrance += 1;
    else france += 1;
  }
  return { total: vus.size, horsUE, france, ueHorsFrance, nonDetermine };
}

/** Whether a share is told with the words « au moins »: always, the undetermined domains being in the total only. */
export const partHorsUE = (r: Repartition): number | null => (r.total === 0 ? null : r.horsUE / r.total);

/** The share in whole percent, rounded DOWN: « at least X % » never says more than the data show. */
export const pourcentEntier = (r: Repartition): number | null =>
  r.total === 0 ? null : Math.floor((100 * r.horsUE) / r.total);

/** Under this number of domains a share says little (a single site moves it by several points): the map says so. */
export const SEUIL_PEU_DE_DOMAINES = 20;
/** The lower bounds, in percent, of the classes 1 to 4 of the colour scale (class 0: under the first). */
export const PALIERS_PART: readonly [number, number, number, number] = [5, 10, 15, 20];
export type Classe = 0 | 1 | 2 | 3 | 4 | "peu";

/** The class of a territory on the scale: « peu » when it has too few domains to say. */
export function classeDe(r: Repartition): Classe {
  if (r.total < SEUIL_PEU_DE_DOMAINES) return "peu";
  const pourcent = (100 * r.horsUE) / r.total;
  if (pourcent >= PALIERS_PART[3]) return 4;
  if (pourcent >= PALIERS_PART[2]) return 3;
  if (pourcent >= PALIERS_PART[1]) return 2;
  if (pourcent >= PALIERS_PART[0]) return 1;
  return 0;
}

export type PartsDuJour = {
  france: Repartition;
  regions: Map<string, Repartition>;
  departements: Map<string, Repartition>;
  /** Each département's communes, for the lists (the same file): code, name, domains, domains outside the EU. */
  communes: Map<string, { code: string; nom: string; n: number; h: number }[]>;
};

/** Every répartition of the day, from the département files `fichiers` (by code): the régions' from their départements. */
export function partsDe(index: IndexTerritoires, fichiers: ReadonlyMap<string, FichierDepartement>): PartsDuJour {
  const departements = new Map<string, Repartition>();
  const communes: PartsDuJour["communes"] = new Map();
  const parRegion = new Map<string, DomaineTerritoire[]>();
  const tous: DomaineTerritoire[] = [];
  for (const [code, d] of index.departements) {
    const f = fichiers.get(code);
    if (f === undefined) continue;
    const domaines = domainesDuFichier(f);
    departements.set(code, repartitionDe(domaines));
    communes.set(
      code,
      f.communes.map((c) => ({
        code: c.code,
        nom: c.nom,
        n: c.domaines.length,
        h: c.domaines.filter((x) => x.horsUE === true).length,
      })),
    );
    tous.push(...domaines);
    if (d.region !== null) parRegion.set(d.region, [...(parRegion.get(d.region) ?? []), ...domaines]);
  }
  const regions = new Map([...parRegion].map(([code, domaines]) => [code, repartitionDe(domaines)] as const));
  return { france: repartitionDe(tous), regions, departements, communes };
}
