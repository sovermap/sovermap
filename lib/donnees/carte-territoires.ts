// The territories of the map (chantier 4): what the page tells the browser about each région and each
// département, from the day's répartitions (lib/donnees/territoires-parts.ts) and the base map's geometry
// (lib/carte/fond-de-carte.json: IGN ADMIN EXPRESS COG CARTO PE, fiche 53 of the register). The overseas collectivities
// are framed by their inset, the others by their outline. Pure.
import fond from "@/lib/carte/fond-de-carte.json";
import { adresseDepartement, adresseRegion, type IndexTerritoires, type Repartition } from "./territoires";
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

/** The box of some outlines, from their points (« M12 34 56 78Z »): null when there is none. */
export function boiteDeChemins(chemins: readonly string[]): BoiteCarte | null {
  let [xMin, yMin, xMax, yMax] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const d of chemins) {
    const nombres = d.match(/-?[0-9]+(?:\.[0-9]+)?/g) ?? [];
    for (let i = 0; i + 1 < nombres.length; i += 2) {
      const [x, y] = [Number(nombres[i]), Number(nombres[i + 1])];
      if (x < xMin) xMin = x;
      if (x > xMax) xMax = x;
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    }
  }
  return Number.isFinite(xMin) ? [xMin, yMin, xMax - xMin, yMax - yMin] : null;
}

const reunion = (boites: readonly BoiteCarte[]): BoiteCarte | null => {
  if (boites.length === 0) return null;
  const x0 = Math.min(...boites.map((b) => b[0]));
  const y0 = Math.min(...boites.map((b) => b[1]));
  const x1 = Math.max(...boites.map((b) => b[0] + b[2]));
  const y1 = Math.max(...boites.map((b) => b[1] + b[3]));
  return [x0, y0, x1 - x0, y1 - y0];
};

/** Whether the base map draws a territory: an overseas collectivity outside the IGN's layer has no shape on it. */
export const dansLeFondDeCarte = (code: string): boolean => fond.departements.some((d) => d.code === code);

/** The box a département is framed by: its inset when it is overseas, its outline otherwise; null when the map has none. */
function boiteDuDepartement(code: string): BoiteCarte | null {
  const connue = BOITES.get(code);
  if (connue !== undefined) return connue;
  const encart = fond.encarts.find((e) => e.code === code);
  let boite: BoiteCarte | null = null;
  if (encart !== undefined) boite = [encart.x, encart.y, encart.largeur, encart.hauteur];
  else {
    const d = fond.departements.find((x) => x.code === code);
    boite = d === undefined ? null : boiteDeChemins([d.d]);
  }
  BOITES.set(code, boite);
  return boite;
}

/**
 * The boxes already worked out: the base map is a static file, so a département's box never changes, and parsing its
 * path (thousands of numbers) is done once by process, not at each render (the fresh review of PR 55).
 */
const BOITES = new Map<string, BoiteCarte | null>();

/** A territory whose shares are not known yet (the index does not carry them): its number of domains alone. */
const sansPart = (domaines: number): Repartition => ({ ...REPARTITION_VIDE, total: domaines });

/**
 * Every région and every département of the index, with its figures and its box on the map (those the map draws). Without
 * the shares (an index written before the collection counted them: `parts` null) the map is drawn plain, each territory
 * with its number of domains and the class « aucune », so that a page that had its map never loses it.
 */
export function territoiresCarte(
  index: IndexTerritoires,
  parts: PartsDuJour | null,
): { regions: TerritoireCarte[]; departements: TerritoireCarte[] } {
  const departements: TerritoireCarte[] = [];
  const nombreParRegion = new Map<string, number>();
  for (const d of index.departements.values())
    if (d.region !== null) nombreParRegion.set(d.region, (nombreParRegion.get(d.region) ?? 0) + 1);
  for (const d of index.departements.values()) {
    const boite = boiteDuDepartement(d.code);
    if (boite === null) continue;
    // A région of one département (overseas) is the same territory: the map gives the région's figures, which count the
    // collectivity's own sites too, as the list of régions does.
    const region = d.region !== null && nombreParRegion.get(d.region) === 1 ? index.regions.get(d.region) : undefined;
    const r =
      region === undefined
        ? (parts?.departements.get(d.code) ?? sansPart(d.domaines))
        : (parts?.regions.get(region.code) ?? sansPart(region.domaines));
    departements.push({
      ...r,
      code: d.code,
      nom: d.nom,
      region: d.region,
      classe: parts === null ? "aucune" : classeDe(r),
      boite,
      adresse: adresseDepartement(d.code, d.nom),
    });
  }
  const regions: TerritoireCarte[] = [];
  for (const g of index.regions.values()) {
    const boite = reunion(departements.filter((d) => d.region === g.code).map((d) => d.boite));
    if (boite === null) continue;
    const r = parts?.regions.get(g.code) ?? sansPart(g.domaines);
    regions.push({
      ...r,
      code: g.code,
      nom: g.nom,
      region: null,
      classe: parts === null ? "aucune" : classeDe(r),
      boite,
      adresse: adresseRegion(g.code, g.nom),
    });
  }
  return { regions, departements };
}

/** The base map's size, and the part of its height in its width. */
export const LARGEUR_CARTE: number = fond.largeur;
export const HAUTEUR_CARTE: number = fond.hauteur;

/** An overseas département has a three-digit code: the map draws it in its own medallion, not on the plane of the metropole. */
export const estOutreMer = (code: string): boolean => code.length === 3;

/**
 * The plane of the metropolitan map: the box of the metropole's outlines (Corsica included) with a small margin. The
 * overseas insets are not on it (they are medallions, drawn apart: chantier 8, F, rule 4), so that the map never shows an
 * empty column where they used to stand.
 */
export const PLAN_METROPOLE: { x0: number; y0: number; l: number; h: number } = (() => {
  const boite = boiteDeChemins(fond.departements.filter((d) => !estOutreMer(d.code)).map((d) => d.d));
  const [x, y, l, h] = boite ?? [0, 0, LARGEUR_CARTE, HAUTEUR_CARTE];
  const marge = 12;
  return { x0: Math.floor(x - marge), y0: Math.floor(y - marge), l: Math.ceil(l + 2 * marge), h: Math.ceil(h + 2 * marge) };
})();
