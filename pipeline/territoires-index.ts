// The index of the territories: what the site's pages of régions, départements, communes and groups
// of communes read, built each day from the domains' « territoire » (pipeline/territoires.ts) and the official names of
// the Code officiel géographique (referentiels/cog/). Facts, never a ranking: every list in the order of its codes,
// never by a share outside the EU. Pure: no files, no network.
import { lignesCsv } from "./liste";
import { type EnregistrementNom, type Etat, type Fichiers, jsonStable } from "./publication";
import type { Categorie, Raison } from "./types";

/** The official names of the COG: régions, départements (with their région) and overseas collectivities. */
export type NomsCog = {
  regions: ReadonlyMap<string, string>;
  departements: ReadonlyMap<string, { nom: string; region: string | null }>;
};

/** Reads the COG's regions, departments and overseas collectivities (columns reg, dep, comer and libelle). */
export function lireNomsCog(regionsCsv: string, departementsCsv: string, comerCsv: string): NomsCog {
  const table = (csv: string, colonnes: readonly string[]) => {
    const [entete = [], ...lignes] = [...lignesCsv(csv)];
    const indices = colonnes.map((c) => entete.indexOf(c));
    if (indices.some((i) => i < 0)) throw new Error(`COG : colonnes attendues absentes (${colonnes.join(", ")})`);
    return lignes.filter((l) => l.length >= entete.length).map((l) => indices.map((i) => l[i] ?? ""));
  };
  const regions = new Map(table(regionsCsv, ["reg", "libelle"]).map(([code = "", nom = ""]) => [code, nom]));
  const departements = new Map<string, { nom: string; region: string | null }>(
    table(departementsCsv, ["dep", "reg", "libelle"]).map(([code = "", region = "", nom = ""]) => [
      code,
      { nom, region },
    ]),
  );
  // The overseas collectivities with a code of their own (Saint-Barthélemy 977, Saint-Martin 978…): no région.
  for (const [code = "", nom = ""] of table(comerCsv, ["comer", "libelle"])) {
    if (!departements.has(code)) departements.set(code, { nom, region: null });
  }
  return { regions, departements };
}

/** A domain as the pages list it: its name, the category of its web name and whether it depends outside the EU. */
/** `repond`: the web name answered that day; false: « does not answer », counted apart, never « undetermined » (D.2). */
type DomaineListe = {
  domaine: string;
  categorie: Categorie;
  horsUE: boolean | null;
  repond: boolean;
  /** Why the category is « non déterminé » (D.7); absent when determined, and for a name that does not answer. */
  raison?: Raison;
};

/**
 * What the domains of a territory are, by the category of their retained seat (the territories' map, chantier 4). The
 * five counts add up to the territory's number of domains: a domain whose web name did not answer is counted apart
 * (« does not answer », never « not determined », method 0.4), then by the category of its seat. The site reads them; it
 * never counts them. « Outside the EU » is the verdict (true at the confirmed level as at the probable one: the home
 * page's headline figure alone keeps to the confirmed).
 */
export type Repartition = {
  horsUE: number;
  france: number;
  ueHorsFrance: number;
  nonDetermine: number;
  neRepondPas: number;
};

/** The répartition of some domains, as the pages list them. */
export function repartitionDe(domaines: readonly DomaineListe[]): Repartition {
  const r: Repartition = { horsUE: 0, france: 0, ueHorsFrance: 0, nonDetermine: 0, neRepondPas: 0 };
  for (const d of domaines) {
    if (!d.repond) r.neRepondPas += 1;
    else if (d.horsUE === true) r.horsUE += 1;
    else if (d.horsUE === null) r.nonDetermine += 1;
    else if (d.categorie === "UE hors France") r.ueHorsFrance += 1;
    else r.france += 1;
  }
  return r;
}

/** The operator that serves the most sites of a territory, and their number. */
export type Premier = { exploitant: string; sites: number };

/**
 * The operator that serves the most of these sites, each counted once: under the operator that delivers it, otherwise
 * under the first that hosts it (the rule of the ministries' pages, lib/donnees/ministere-lecture.ts). Only when it is
 * alone at the head: more sites than any other operator, and than the sites that answer without a known operator.
 * Undefined otherwise.
 */
export function premierDe(sites: readonly (EnregistrementNom | undefined)[]): Premier | undefined {
  const comptes = new Map<string, number>();
  let sans = 0;
  for (const web of sites) {
    if (web?.etat !== "ok") continue;
    const connus = web.exploitants.filter((e) => e.societe !== null);
    const societe = (connus.find((e) => e.role === "diffusé par") ?? connus[0])?.societe ?? null;
    if (societe === null) sans += 1;
    else comptes.set(societe, (comptes.get(societe) ?? 0) + 1);
  }
  const [premier, second] = [...comptes].sort(([, a], [, b]) => b - a);
  if (premier === undefined || premier[1] <= Math.max(second?.[1] ?? 0, sans)) return undefined;
  return { exploitant: premier[0], sites: premier[1] };
}

const par = <T>(m: Map<string, T>, cle: string, neuf: () => T): T => {
  const connu = m.get(cle);
  if (connu !== undefined) return connu;
  const v = neuf();
  m.set(cle, v);
  return v;
};
const trierCles = <T>(m: ReadonlyMap<string, T>) => [...m.keys()].sort();

/**
 * The index of the territories: index/territoires.json (each région and département with its official name, its
 * number of domains, their répartition by category of seat, the operator that serves the most of their sites, and the
 * domains of its council) and
 * index/territoires/<département>.json (its communes and its groups of communes, each with its domains). A domain
 * counts in the région and the département of its territory; a council's domains are those whose territory stops at
 * the région or the département. A site shared by a group and its seat's commune is listed under both, and counted
 * once in each total. In a département made of a single commune (`communesSeules`, Paris), the council's domains are
 * that commune's too. A code the COG does not name keeps its code as its name, and is said so (`nomInconnu`).
 */
export function indexTerritoires(
  etat: Etat,
  noms: NomsCog,
  communesSeules: ReadonlyMap<string, { code: string; nom: string }> = new Map(),
): Fichiers {
  const regions = new Map<string, { domaines: Set<string>; conseil: Set<string> }>();
  const departements = new Map<
    string,
    {
      domaines: Set<string>;
      conseil: Set<string>;
      communes: Map<string, { nom: string; domaines: Set<string> }>;
      groupements: Map<string, { nom: string; siren: string | null; domaines: Set<string> }>;
    }
  >();
  for (const d of etat.domaines.values()) {
    const t = d.territoire;
    if (t === undefined) continue;
    if (t.region !== null) {
      const r = par(regions, t.region, () => ({ domaines: new Set<string>(), conseil: new Set<string>() }));
      r.domaines.add(d.domaine);
      if (t.departement === null && t.commune === null && t.groupement === null) r.conseil.add(d.domaine);
    }
    if (t.departement === null) continue;
    const dep = par(departements, t.departement, () => ({
      domaines: new Set<string>(),
      conseil: new Set<string>(),
      communes: new Map<string, { nom: string; domaines: Set<string> }>(),
      groupements: new Map<string, { nom: string; siren: string | null; domaines: Set<string> }>(),
    }));
    dep.domaines.add(d.domaine);
    const dansLaCommune = ({ code, nom }: { code: string; nom: string }) =>
      par(dep.communes, code, () => ({ nom, domaines: new Set<string>() })).domaines.add(d.domaine);
    if (t.commune !== null) dansLaCommune(t.commune);
    if (t.groupement !== null) {
      // A group by its SIREN, or by its name when the directory gives none.
      const { nom, siren } = t.groupement;
      const cle = siren ?? `nom:${nom}`;
      par(dep.groupements, cle, () => ({ nom, siren, domaines: new Set<string>() })).domaines.add(d.domaine);
    } else if (t.commune === null) {
      dep.conseil.add(d.domaine);
      const seule = communesSeules.get(t.departement);
      if (seule !== undefined) dansLaCommune(seule);
    }
  }
  const liste = (domaines: Set<string>): DomaineListe[] =>
    [...domaines].sort().map((domaine) => {
      const web = etat.noms.get(etat.domaines.get(domaine)?.nomWeb ?? "");
      return {
        domaine,
        categorie: web?.categorie ?? "non déterminé",
        horsUE: web?.horsUE ?? null,
        repond: web?.etat === "ok",
        ...(web?.etat === "ok" && web.raison !== undefined ? { raison: web.raison } : {}),
      };
    });
  const premier = (domaines: Set<string>) => {
    const p = premierDe([...domaines].map((d) => etat.noms.get(etat.domaines.get(d)?.nomWeb ?? "")));
    return p === undefined ? {} : { premier: p };
  };
  const nomRegion = (code: string) => noms.regions.get(code);
  const nomDepartement = (code: string) => noms.departements.get(code)?.nom;
  const fichiers: Fichiers = new Map();
  fichiers.set(
    "index/territoires.json",
    `${jsonStable({
      // The whole country, as the régions add up.
      ...premier(new Set([...regions.values()].flatMap((r) => [...r.domaines]))),
      regions: Object.fromEntries(
        trierCles(regions).map((code) => {
          const r = regions.get(code);
          return [
            code,
            {
              nom: nomRegion(code) ?? code,
              ...(nomRegion(code) === undefined ? { nomInconnu: true } : {}),
              domaines: r?.domaines.size ?? 0,
              repartition: repartitionDe(liste(r?.domaines ?? new Set())),
              ...premier(r?.domaines ?? new Set()),
              conseil: [...(r?.conseil ?? [])].sort(),
            },
          ];
        }),
      ),
      departements: Object.fromEntries(
        trierCles(departements).map((code) => {
          const dep = departements.get(code);
          return [
            code,
            {
              nom: nomDepartement(code) ?? code,
              ...(nomDepartement(code) === undefined ? { nomInconnu: true } : {}),
              region: noms.departements.get(code)?.region ?? null,
              domaines: dep?.domaines.size ?? 0,
              repartition: repartitionDe(liste(dep?.domaines ?? new Set())),
              ...premier(dep?.domaines ?? new Set()),
              conseil: [...(dep?.conseil ?? [])].sort(),
            },
          ];
        }),
      ),
      // A group's page is found by its SIREN (spec EX-26: /groupements/<SIREN>-<nom>): the département of its file.
      groupements: Object.fromEntries(
        trierCles(departements)
          .flatMap((code) =>
            [...(departements.get(code)?.groupements.values() ?? [])].flatMap((g) =>
              g.siren === null ? [] : [[g.siren, code] as const],
            ),
          )
          .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
      ),
    })}\n`,
  );
  for (const code of trierCles(departements)) {
    const dep = departements.get(code);
    if (dep === undefined) continue;
    // The file's name in lower case (« 2a.json » for Corse-du-Sud): the site reads only such paths (MOTIF_CHEMIN,
    // lib/donnees/lecture.ts); the code inside keeps its official case.
    fichiers.set(
      `index/territoires/${code.toLowerCase()}.json`,
      `${jsonStable({
        departement: code,
        conseil: liste(dep.conseil),
        communes: trierCles(dep.communes).map((c) => {
          const commune = dep.communes.get(c);
          return { code: c, nom: commune?.nom ?? c, domaines: liste(commune?.domaines ?? new Set()) };
        }),
        groupements: trierCles(dep.groupements).map((g) => {
          const groupement = dep.groupements.get(g);
          return {
            nom: groupement?.nom ?? "",
            siren: groupement?.siren ?? null,
            domaines: liste(groupement?.domaines ?? new Set()),
          };
        }),
      })}\n`,
    );
  }
  return fichiers;
}
