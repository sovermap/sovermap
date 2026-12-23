// The territories of the map (chantier 4): what the page tells the browser about each région and each
// département, from the day's répartitions (lib/donnees/territoires-parts.ts) and their frames on the base map
// (lib/carte/cadres.json, made from the IGN's outlines: fiche 53 of the register). The overseas collectivities
// are framed by their inset, the others by their outline. Pure, and light: the browser reads it too. The outlines
// themselves (lib/carte/contours.json) are read by the drawing alone (components/territoires/FondDeCarte.tsx).
import cadres from "@/lib/carte/cadres.json";
import { adresseDepartement, adresseRegion, estOutreMer, type IndexTerritoires, type Repartition } from "./territoires";
import { type Classe, classeDe, type PartsDuJour, REPARTITION_VIDE } from "./territoires-parts";

/** A box of the base map's plane: x, y, width, height. */
export type BoiteCarte = readonly [number, number, number, number];

export type TerritoireCarte = Repartition & {
  code: string;
  nom: string;
  /** A département's région (null for a région). */
  region: string | null;
  classe: Classe;
  boite: BoiteCarte;
  /** The French address of its page (`chemin(langue, …)` gives the English one). */
  adresse: string;
};

/** A territory that the map does not draw (an overseas collectivity): a row of the list that leads to its page. */
export type HorsCarte = { code: string; nom: string; adresse: string; domaines: number };

/** A département on the base map: its code, its région's, and its box (an overseas one's: its inset's). */
export type CadreCarte = { code: string; region: string; boite: BoiteCarte };

/** The départements that the base map draws, in the order it draws them (the file is checked by tests/contours.test.ts). */
export const CADRES: readonly CadreCarte[] = (
  cadres.departements as unknown as readonly (readonly [string, string, ...BoiteCarte])[]
).map(([code, region, ...boite]) => ({ code, region, boite }));

/** The box of the metropole's outline, for its medallion. */
export const CADRE_SILHOUETTE = cadres.silhouette as unknown as BoiteCarte;

const CADRE_PAR_CODE = new Map(CADRES.map((c) => [c.code, c]));

const reunion = (boites: readonly BoiteCarte[]): BoiteCarte | null => {
  if (boites.length === 0) return null;
  const x0 = Math.min(...boites.map((b) => b[0]));
  const y0 = Math.min(...boites.map((b) => b[1]));
  const x1 = Math.max(...boites.map((b) => b[0] + b[2]));
  const y1 = Math.max(...boites.map((b) => b[1] + b[3]));
  return [x0, y0, x1 - x0, y1 - y0];
};

/** Whether the base map draws a territory: an overseas collectivity outside the IGN's layer has no shape on it. */
export const dansLeFondDeCarte = (code: string): boolean => CADRE_PAR_CODE.has(code);

/**
 * A territory as the page sends it to the map: its code, its name, its région (null for a région or an overseas
 * collectivity), its number of domains, then how they divide once the day's index says it (PARTS). The rest (its box, its
 * class, its address) is worked out where it is read: the map's 125 territories are written in every page that shows it.
 */
export type LigneDeCarte = readonly [
  code: string,
  nom: string,
  region: string | null,
  total: number,
  ...parts: readonly number[],
];
export type LignesDeCarte = { regions: readonly LigneDeCarte[]; departements: readonly LigneDeCarte[] };

const PARTS = ["horsUE", "france", "ueHorsFrance", "nonDetermine", "neRepondPas"] as const;

/**
 * Every région and every département of the index, with its figures. Without the shares (an index written before the
 * collection counted them: `parts` null) each territory has its number of domains alone, so that a page that had its map
 * never loses it.
 */
export function lignesDeCarte(index: IndexTerritoires, parts: PartsDuJour | null): LignesDeCarte {
  const nombreParRegion = new Map<string, number>();
  for (const d of index.departements.values())
    if (d.region !== null) nombreParRegion.set(d.region, (nombreParRegion.get(d.region) ?? 0) + 1);
  const ligne = (
    x: { code: string; nom: string; domaines: number },
    region: string | null,
    r: Repartition | undefined,
  ): LigneDeCarte =>
    parts === null
      ? [x.code, x.nom, region, x.domaines]
      : [x.code, x.nom, region, r?.total ?? x.domaines, ...PARTS.map((cle) => r?.[cle] ?? 0)];
  return {
    regions: [...index.regions.values()].map((g) => ligne(g, null, parts?.regions.get(g.code))),
    departements: [...index.departements.values()].map((d) => {
      // A région of one département (overseas) is the same territory: the map gives the région's figures, which count the
      // collectivity's own sites too, as the list of régions does.
      const seule = d.region !== null && nombreParRegion.get(d.region) === 1 ? index.regions.get(d.region) : undefined;
      return seule === undefined
        ? ligne(d, d.region, parts?.departements.get(d.code))
        : ligne({ code: d.code, nom: d.nom, domaines: seule.domaines }, d.region, parts?.regions.get(seule.code));
    }),
  };
}

/** The territories back from the lines of the page: those that the map draws, each with its box, and the others. */
export function territoiresDeCarte(lignes: LignesDeCarte): {
  regions: TerritoireCarte[];
  departements: TerritoireCarte[];
  horsCarte: HorsCarte[];
} {
  const lire = ([code, nom, region, total, ...parts]: LigneDeCarte, boite: BoiteCarte, adresse: string) => {
    const r = { ...REPARTITION_VIDE, total };
    PARTS.forEach((cle, i) => (r[cle] = parts[i] ?? 0));
    return { ...r, code, nom, region, classe: parts.length === 0 ? "aucune" : classeDe(r), boite, adresse } as const;
  };
  const departements: TerritoireCarte[] = [];
  const horsCarte: HorsCarte[] = [];
  for (const l of lignes.departements) {
    const [code, nom, region, total] = l;
    const boite = CADRE_PAR_CODE.get(code)?.boite;
    if (boite !== undefined) departements.push(lire(l, boite, adresseDepartement(code, nom)));
    else if (region === null) horsCarte.push({ code, nom, adresse: adresseDepartement(code, nom), domaines: total });
  }
  const regions = lignes.regions.flatMap((l): TerritoireCarte[] => {
    const boite = reunion(departements.filter((d) => d.region === l[0]).map((d) => d.boite));
    return boite === null ? [] : [lire(l, boite, adresseRegion(l[0], l[1]))];
  });
  return { regions, departements, horsCarte: horsCarte.sort((a, b) => a.nom.localeCompare(b.nom, "fr")) };
}

/** A row of a list of communes or of groups of communes: its code (a group's SIREN, null when it has none), its name, its number of domains. */
export type LigneDeListe = readonly [code: string | null, nom: string, domaines: number];

export { estOutreMer };

/**
 * The plane of the metropolitan map: the box of the metropole's outlines (Corsica included) with a small margin. The
 * overseas insets are not on it (they are medallions, drawn apart), so that the map never shows an
 * empty column where they used to stand.
 */
export const PLAN_METROPOLE: { x0: number; y0: number; l: number; h: number } = (() => {
  const [x, y, l, h] = reunion(CADRES.filter((c) => !estOutreMer(c.code)).map((c) => c.boite)) ?? [0, 0, 0, 0];
  const marge = 12;
  return {
    x0: Math.floor(x - marge),
    y0: Math.floor(y - marge),
    l: Math.ceil(l + 2 * marge),
    h: Math.ceil(h + 2 * marge),
  };
})();
