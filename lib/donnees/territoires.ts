// The territories' pages (D.2; decision C2-2; addresses: spec EX-26): the régions, départements, communes and groups
// of communes, from the day's indexes (index/territoires.json and index/territoires/<département>.json, written by the
// collection: pipeline/territoires-index.ts), checked here at the border. Facts, never a ranking: lists in the order of
// their codes or names, never by a share outside the EU. Pure.
import type { Categorie } from "./radiographie";
import { RAISONS, type Raison } from "@/pipeline/types";
import { typographie } from "@/lib/typographie";

/**
 * What the domains of a territory are, by the category of their retained seat (the territories' map, chantier 4): counted
 * by the collection and written into index/territoires.json (`repartition`), never counted by the site. `total` is the
 * territory's number of domains, each counted once.
 */
export type Repartition = {
  total: number;
  /** « hors d'Europe » and « Europe hors UE »: what the accent of the charter means. */
  horsUE: number;
  france: number;
  ueHorsFrance: number;
  /** The retained seat is not determined (the reason is on the domain's page). */
  nonDetermine: number;
  /** The web name did not answer that day: counted apart, never « not determined » (method 0.4). */
  neRepondPas: number;
};

/** The operator that serves the most sites of a territory, alone at the head (pipeline/territoires-index.ts). */
export type PremierLu = { exploitant: string; sites: number };

export type RegionIndex = {
  code: string;
  nom: string;
  domaines: number;
  conseil: string[];
  /** Null in an index written before the collection counted them. */
  repartition: Repartition | null;
  /** Null when no operator is alone at the head, or in an index written before the collection said it. */
  premier: PremierLu | null;
};
export type DepartementIndex = {
  code: string;
  nom: string;
  region: string | null;
  domaines: number;
  conseil: string[];
  repartition: Repartition | null;
  premier: PremierLu | null;
};
export type IndexTerritoires = {
  /** For the whole country, as the régions add up. */
  premier: PremierLu | null;
  regions: Map<string, RegionIndex>;
  departements: Map<string, DepartementIndex>;
  /** A group's SIREN → the département whose file lists it. */
  groupements: Map<string, string>;
};

export type DomaineTerritoire = {
  domaine: string;
  categorie: Categorie;
  horsUE: boolean | null;
  /** false: the web name did not answer that day (shown as such, never as « undetermined »); absent in older files: true. */
  repond: boolean;
  /** Why the category is « non déterminé » (D.7); absent in older files, when determined, or when it did not answer. */
  raison: Raison | null;
};
/** How a territory's sites divide: by the category of their retained seat, those that did not answer apart (D.2). */
export type PartDeSites =
  "France" | "UE hors France" | "Europe hors UE" | "hors d'Europe" | "non déterminé" | "ne répond pas";
const PARTS: readonly PartDeSites[] = [
  "France",
  "UE hors France",
  "Europe hors UE",
  "hors d'Europe",
  "non déterminé",
  "ne répond pas",
];

/** The sites of a territory counted by part, in a fixed order, the empty parts left out. */
export function repartitionDesSites(domaines: readonly DomaineTerritoire[]): [PartDeSites, number][] {
  const compte = new Map<PartDeSites, number>();
  for (const x of domaines) {
    const part: PartDeSites = !x.repond ? "ne répond pas" : x.categorie;
    compte.set(part, (compte.get(part) ?? 0) + 1);
  }
  return PARTS.flatMap((p): [PartDeSites, number][] => {
    const n = compte.get(p);
    return n === undefined ? [] : [[p, n]];
  });
}

export type CommuneIndex = { code: string; nom: string; domaines: DomaineTerritoire[] };
export type GroupementIndex = { nom: string; siren: string | null; domaines: DomaineTerritoire[] };
export type FichierDepartement = {
  departement: string;
  conseil: DomaineTerritoire[];
  communes: CommuneIndex[];
  groupements: GroupementIndex[];
};

const CODE_REGION = /^[0-9]{2}$/;
const CODE_DEPARTEMENT = /^(?:[0-9]{2}|2[AB]|9[78][0-9])$/;
const CODE_COMMUNE = /^[0-9][0-9AB][0-9]{3}$/;
const SIREN = /^[0-9]{9}$/;
const CLE_SOCIETE = /^[a-z0-9-]{1,100}$/;
const DOMAINE = /^[a-z0-9_]([a-z0-9_-]*[a-z0-9_])?(\.[a-z0-9_]([a-z0-9_-]*[a-z0-9_])?)+$/;
const CATEGORIES: readonly Categorie[] = [
  "France",
  "UE hors France",
  "Europe hors UE",
  "hors d'Europe",
  "non déterminé",
];

const objet = (v: unknown): Record<string, unknown> | null =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const texte = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.trim() !== "" && v.length <= max ? v : null;
const entier = (v: unknown): number | null => (typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : null);
const domaines = (v: unknown): string[] | null =>
  Array.isArray(v) && v.every((d) => typeof d === "string" && d.length <= 253 && DOMAINE.test(d))
    ? (v as string[])
    : null;

/**
 * The `repartition` of a territory, checked: five whole numbers that add up to its `domaines`. Null when the index does
 * not give it (written before the collection counted them), « invalide » when it gives something else.
 */
function lireRepartition(v: unknown, total: number): Repartition | null | "invalide" {
  if (v === undefined) return null;
  const o = objet(v);
  if (o === null || Object.keys(o).length !== 5) return "invalide";
  const horsUE = entier(o["horsUE"]);
  const france = entier(o["france"]);
  const ueHorsFrance = entier(o["ueHorsFrance"]);
  const nonDetermine = entier(o["nonDetermine"]);
  const neRepondPas = entier(o["neRepondPas"]);
  if (horsUE === null || france === null || ueHorsFrance === null || nonDetermine === null || neRepondPas === null) {
    return "invalide";
  }
  if (horsUE + france + ueHorsFrance + nonDetermine + neRepondPas !== total) return "invalide";
  return { total, horsUE, france, ueHorsFrance, nonDetermine, neRepondPas };
}

/** The `premier` of a territory, checked: a company's key, and a number of sites that the territory can hold. */
function lirePremier(v: unknown, total: number): PremierLu | null | "invalide" {
  if (v === undefined) return null;
  const o = objet(v);
  const exploitant = o?.["exploitant"];
  const sites = entier(o?.["sites"]);
  if (typeof exploitant !== "string" || !CLE_SOCIETE.test(exploitant)) return "invalide";
  return sites === null || sites === 0 || sites > total ? "invalide" : { exploitant, sites };
}

/** index/territoires.json, checked: null when it is not the index (an error, never an empty page kept by the CDN). */
export function lireIndexTerritoires(valeur: unknown): IndexTerritoires | null {
  const o = objet(valeur);
  const r = objet(o?.["regions"]);
  const d = objet(o?.["departements"]);
  const g = objet(o?.["groupements"] ?? {});
  if (r === null || d === null || g === null) return null;
  const regions = new Map<string, RegionIndex>();
  for (const [code, brut] of Object.entries(r)) {
    const e = objet(brut);
    const nom = texte(e?.["nom"], 120);
    const n = entier(e?.["domaines"]);
    const conseil = domaines(e?.["conseil"]);
    if (!CODE_REGION.test(code) || nom === null || n === null || conseil === null) return null;
    const repartition = lireRepartition(e?.["repartition"], n);
    const premier = lirePremier(e?.["premier"], n);
    if (repartition === "invalide" || premier === "invalide") return null;
    regions.set(code, { code, nom: typographie(nom), domaines: n, conseil, repartition, premier });
  }
  const departements = new Map<string, DepartementIndex>();
  for (const [code, brut] of Object.entries(d)) {
    const e = objet(brut);
    const nom = texte(e?.["nom"], 120);
    const region = e?.["region"];
    const n = entier(e?.["domaines"]);
    const conseil = domaines(e?.["conseil"]);
    if (!CODE_DEPARTEMENT.test(code) || nom === null || n === null || conseil === null) return null;
    if (region !== null && (typeof region !== "string" || !CODE_REGION.test(region))) return null;
    const repartition = lireRepartition(e?.["repartition"], n);
    const premier = lirePremier(e?.["premier"], n);
    if (repartition === "invalide" || premier === "invalide") return null;
    departements.set(code, { code, nom: typographie(nom), region, domaines: n, conseil, repartition, premier });
  }
  const groupements = new Map<string, string>();
  for (const [siren, code] of Object.entries(g)) {
    if (!SIREN.test(siren) || typeof code !== "string" || !departements.has(code)) return null;
    groupements.set(siren, code);
  }
  const total = [...regions.values()].reduce((n, x) => n + x.domaines, 0);
  const premier = lirePremier(o?.["premier"], total);
  return premier === "invalide" ? null : { premier, regions, departements, groupements };
}

function lireDomaines(v: unknown): DomaineTerritoire[] | null {
  if (!Array.isArray(v)) return null;
  const liste: DomaineTerritoire[] = [];
  for (const brut of v) {
    const e = objet(brut);
    const domaine = e?.["domaine"];
    const categorie = e?.["categorie"];
    const horsUE = e?.["horsUE"];
    if (typeof domaine !== "string" || domaine.length > 253 || !DOMAINE.test(domaine)) return null;
    if (!CATEGORIES.includes(categorie as Categorie)) return null;
    if (horsUE !== null && typeof horsUE !== "boolean") return null;
    const repond = e?.["repond"];
    if (repond !== undefined && typeof repond !== "boolean") return null;
    const raison = e?.["raison"];
    if (raison !== undefined && !RAISONS.includes(raison as Raison)) return null;
    liste.push({
      domaine,
      categorie: categorie as Categorie,
      horsUE,
      repond: repond !== false,
      raison: raison === undefined ? null : (raison as Raison),
    });
  }
  return liste;
}

/** index/territoires/<département>.json, checked for the département `code`: null when it is not that file. */
export function lireFichierDepartement(valeur: unknown, code: string): FichierDepartement | null {
  const o = objet(valeur);
  if (o === null || o["departement"] !== code) return null;
  const conseil = lireDomaines(o["conseil"]);
  if (conseil === null || !Array.isArray(o["communes"]) || !Array.isArray(o["groupements"])) return null;
  const communes: CommuneIndex[] = [];
  for (const brut of o["communes"]) {
    const e = objet(brut);
    const c = e?.["code"];
    const nom = texte(e?.["nom"], 120);
    const liste = lireDomaines(e?.["domaines"]);
    if (typeof c !== "string" || !CODE_COMMUNE.test(c) || nom === null || liste === null) return null;
    communes.push({ code: c, nom: typographie(nom), domaines: liste });
  }
  const groupements: GroupementIndex[] = [];
  for (const brut of o["groupements"]) {
    const e = objet(brut);
    const nom = texte(e?.["nom"], 300);
    const siren = e?.["siren"];
    const liste = lireDomaines(e?.["domaines"]);
    if (nom === null || liste === null || (siren !== null && (typeof siren !== "string" || !SIREN.test(siren)))) {
      return null;
    }
    groupements.push({ nom: typographie(nom), siren, domaines: liste });
  }
  return { departement: code, conseil, communes, groupements };
}

/**
 * No site attached to any territory yet: the page then says how sites are attached, and when
 * they will come, rather than a list of zeros. It never claims a cause it only infers from the zeros.
 */
export function territoiresVides(index: IndexTerritoires): boolean {
  return [...index.regions.values(), ...index.departements.values()].every((t) => t.domaines === 0);
}

/** A name in an address: without accents, apostrophes or spaces (« ille-et-vilaine »), 90 characters at most. */
export function slugTerritoire(nom: string): string {
  const s = nom
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (s.length <= 90) return s;
  const coupe = s.slice(0, 91);
  return coupe.slice(0, coupe.lastIndexOf("-") > 0 ? coupe.lastIndexOf("-") : 90);
}

/** The addresses of spec EX-26: the official code first (two communes may share a name), then the name. */
export const adresseRegion = (code: string, nom: string) => `/regions/${code}-${slugTerritoire(nom)}`;
export const adresseDepartement = (code: string, nom: string) =>
  `/departements/${code.toLowerCase()}-${slugTerritoire(nom)}`;
/**
 * An overseas département has a three-digit code: the map draws it in its own medallion, not on the plane of the metropole.
 * Here, not beside the base map: the browser's map reads it, and the base map's outlines must not go to the browser with it.
 */
export const estOutreMer = (code: string): boolean => code.length === 3;

export const adresseCommune = (code: string, nom: string) => `/communes/${code.toLowerCase()}-${slugTerritoire(nom)}`;
export const adresseGroupement = (siren: string, nom: string) => `/groupements/${siren}-${slugTerritoire(nom)}`;

/**
 * The official code an address begins with, upper case (« 2a-corse-du-sud » → « 2A »), when it is one of that kind;
 * null otherwise (the page answers « not found »). The name after it is checked by the page, which redirects to the
 * right one.
 */
export function codeDeAdresse(cle: string, sorte: "region" | "departement" | "commune" | "groupement"): string | null {
  const code = (/^([0-9a-z]+)(?:-|$)/.exec(cle)?.[1] ?? "").toUpperCase();
  const motif = { region: CODE_REGION, departement: CODE_DEPARTEMENT, commune: CODE_COMMUNE, groupement: SIREN }[sorte];
  return motif.test(code) ? code : null;
}

/** The département of a commune, from its code (« 35238 » → « 35 », « 97411 » → « 974 », « 2A004 » → « 2A »). */
export const departementDeCommune = (code: string): string =>
  code.startsWith("97") ? code.slice(0, 3) : code.slice(0, 2);
