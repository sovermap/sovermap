// Company layers (docs/methode.md § 4, couches 5 à 7): AS → operating company → ultimate parent → countries, from the
// hand-kept tables of referentiels/, where every row has its sources and its date.
import type { ReferentielCdn } from "./cdn";
import type { Categorie, Niveau } from "./types";
import { niveauMin } from "./types";

/**
 * Who says what a source says: a key of `producteurs` (referentiels/societes.json). A copy, a mirror or another page of
 * the same hand has the same producer, whatever its address: it is written by hand and checked by a test
 * (tests/producteurs.test.ts), never guessed from the address.
 */
export type Source = { titre: string; url: string; lu_le: string; producteur: string };

/**
 * The organisation itself, or its group: its pages, its accounts, its releases, the ranges it publishes as its own, what
 * it files with a register or an authority, and what it declares to GLEIF about its parents. All of it is one producer.
 */
export const ELLE_MEME = "elle-meme";

/** Marks a parent that exists or may exist but is not established: the chain stops at « non déterminé ». */
export const MERE_INCONNUE = "non-determinee";

export type Societe = {
  nom: string;
  /** ISO 3166-1 alpha-2 code of the headquarters. */
  pays: string;
  /** Key of the direct parent, null at the top of the chain, or MERE_INCONNUE. */
  mere: string | null;
  /** How control is held at the top, when it is not a company (never a person's name). */
  controle?: string;
  lei?: string;
  note?: string;
  /**
   * The day the parent company was last searched for and not found (« maison mère non trouvée au JJ/MM »);
   * meaningful when `mere` is MERE_INCONNUE.
   */
  mere_cherchee_le?: string;
  /** Identity and country of the headquarters. */
  sources: Source[];
  /** The link to the parent, or the fact that there is none above. */
  sources_mere: Source[];
};

export type ReferentielSocietes = {
  version: string;
  /** The producers that a source may name, in both tables, each with what it is. */
  producteurs: Record<string, string>;
  societes: Record<string, Societe>;
};
export type LigneAs = { societe: string; titulaire_registre: string; sources: Source[] };
export type ReferentielAs = { version: string; as: Record<string, LigneAs> };

/** The 27 member states of the European Union. */
export const UE = new Set([
  "AT",
  "BE",
  "BG",
  "HR",
  "CY",
  "CZ",
  "DK",
  "EE",
  "FI",
  "FR",
  "DE",
  "GR",
  "HU",
  "IE",
  "IT",
  "LV",
  "LT",
  "LU",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SK",
  "SI",
  "ES",
  "SE",
]);
/**
 * European countries outside the EU (cahier §4.4: Royaume-Uni, Suisse, Norvège…), with the Crown Dependencies and
 * Gibraltar, as referentiels/pays.json classes them.
 */
export const EUROPE_HORS_UE = new Set([
  "GB",
  "JE",
  "GG",
  "IM",
  "GI",
  "CH",
  "NO",
  "IS",
  "LI",
  "MC",
  "SM",
  "VA",
  "AD",
  "AL",
  "BA",
  "ME",
  "MK",
  "RS",
  "MD",
  "UA",
  "XK",
]);

export function categorie(pays: string | null): Categorie {
  if (pays === null || pays === "") return "non déterminé";
  if (pays === "FR") return "France";
  if (UE.has(pays)) return "UE hors France";
  if (EUROPE_HORS_UE.has(pays)) return "Europe hors UE";
  return "hors d'Europe";
}

const ELOIGNEMENT: readonly Categorie[] = ["France", "UE hors France", "Europe hors UE", "hors d'Europe"];

/**
 * The seat that gives a serving company its category and its thread (with rule C2-4): the farther of its own seat and
 * its ultimate parent's; on a tie, the parent's. With its parent unknown (`paysMere` null), the retained seat is not
 * established, so no thread is drawn (a country is counted only for an established seat, PR 19); its category is
 * still « hors d'Europe » for a company outside Europe, whatever that parent, and « non déterminé » for any other.
 */
export function siegeRetenu(pays: string, paysMere: string | null): { pays: string | null; categorie: Categorie } {
  const propre = categorie(pays);
  if (paysMere === null) return { pays: null, categorie: propre === "hors d'Europe" ? propre : "non déterminé" };
  const mere = categorie(paysMere);
  return ELOIGNEMENT.indexOf(propre) > ELOIGNEMENT.indexOf(mere)
    ? { pays, categorie: propre }
    : { pays: paysMere, categorie: mere };
}

/** Two independent producers: « confirmé » ; one: « probable » ; none: « non déterminé ». Two pages of one count once. */
export function niveauSources(sources: readonly Pick<Source, "producteur">[]): Niveau {
  const n = new Set(sources.map((s) => s.producteur)).size;
  return n >= 2 ? "confirmé" : n === 1 ? "probable" : "non déterminé";
}

export type ChaineSociete = {
  societe: { cle: string; nom: string; pays: string } | null;
  mere: { cle: string; nom: string; pays: string; controle?: string } | null;
  categorie: Categorie;
  niveau: Niveau;
  /** The level of the operating company's own seat (its sources, not its parent's link): what rule C2-4 needs alone. */
  niveauSociete: Niveau;
};

const niveauNoeud = (s: Societe): Niveau => niveauMin(niveauSources(s.sources), niveauSources(s.sources_mere));

/** From an operating company key to its ultimate parent (10 links at most), with the weakest level of the chain. */
export function chaineDepuisSociete(cle: string | null, societes: ReferentielSocietes): ChaineSociete {
  const s = cle === null ? undefined : societes.societes[cle];
  if (cle === null || s === undefined)
    return {
      societe: null,
      mere: null,
      categorie: "non déterminé",
      niveau: "non déterminé",
      niveauSociete: "non déterminé",
    };
  const exploitante = { cle, nom: s.nom, pays: s.pays };
  const niveauSociete = niveauSources(s.sources);
  const niveaux: Niveau[] = [niveauNoeud(s)];
  let cleMere = cle;
  let mere = s;
  for (let i = 0; i < 10 && mere.mere !== null; i += 1) {
    const suivante = mere.mere === MERE_INCONNUE ? undefined : societes.societes[mere.mere];
    if (suivante === undefined)
      return { societe: exploitante, mere: null, categorie: "non déterminé", niveau: "non déterminé", niveauSociete };
    cleMere = mere.mere;
    mere = suivante;
    niveaux.push(niveauNoeud(mere));
  }
  if (mere.mere !== null)
    return { societe: exploitante, mere: null, categorie: "non déterminé", niveau: "non déterminé", niveauSociete };
  return {
    societe: exploitante,
    mere: { cle: cleMere, nom: mere.nom, pays: mere.pays, ...(mere.controle ? { controle: mere.controle } : {}) },
    categorie: categorie(mere.pays),
    niveau: niveauMin(...niveaux),
    niveauSociete,
  };
}

/**
 * The day the parent was last searched for without result, along the chain of a company: the date of the first company
 * whose parent is unknown (MERE_INCONNUE), or null when none says so (or the chain has a missing link).
 */
export function mereCherchee(cle: string, societes: ReferentielSocietes): string | null {
  let s = societes.societes[cle];
  for (let i = 0; i < 10 && s !== undefined && s.mere !== null; i += 1) {
    if (s.mere === MERE_INCONNUE) return s.mere_cherchee_le ?? null;
    s = societes.societes[s.mere];
  }
  return null;
}

/**
 * The companies above a company, from its direct parent up to its ultimate parent (10 at most), as far as the
 * referential knows them: none at the top of a chain; the known part when a parent is not established. What the pages
 * show as « qui possède qui » (D.2, R9).
 */
export function maillonsDe(cle: string, societes: ReferentielSocietes): { cle: string; nom: string; pays: string }[] {
  const maillons: { cle: string; nom: string; pays: string }[] = [];
  let s = societes.societes[cle];
  for (let i = 0; i < 10 && s !== undefined && s.mere !== null && s.mere !== MERE_INCONNUE; i += 1) {
    const cleMere: string = s.mere;
    const mere = societes.societes[cleMere];
    if (mere === undefined) break;
    maillons.push({ cle: cleMere, nom: mere.nom, pays: mere.pays });
    s = mere;
  }
  return maillons;
}

/** From an AS to its operating company and ultimate parent. */
export function chaineDepuisAs(
  asn: number,
  tableAs: ReferentielAs,
  societes: ReferentielSocietes,
): ChaineSociete & { niveauAs: Niveau } {
  const ligne = tableAs.as[String(asn)];
  if (ligne === undefined) return { ...chaineDepuisSociete(null, societes), niveauAs: "non déterminé" };
  const chaine = chaineDepuisSociete(ligne.societe, societes);
  const niveauAs = niveauSources(ligne.sources);
  return { ...chaine, niveau: niveauMin(chaine.niveau, niveauAs), niveauAs };
}

/** Whether a table is of a version before another (« 0.9 » comes before « 0.23 »). */
export function versionAvant(version: string, [m, n]: readonly [number, number]): boolean {
  const [majeure = Number.NaN, mineure = Number.NaN] = String(version).split(".").map(Number);
  return majeure < m || (majeure === m && mineure < n);
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PAYS = /^[A-Z]{2}$/;

function verifierSources(
  sources: unknown,
  ou: string,
  erreurs: string[],
  producteurs: Record<string, string>,
  auMoins = 0,
): void {
  if (!Array.isArray(sources)) {
    erreurs.push(`${ou} : sources absentes`);
    return;
  }
  // No link without a dated source; two producers make it « confirmé » (niveauSources).
  if (sources.length < auMoins) erreurs.push(`${ou} : aucune source datée`);
  sources.forEach((s: Partial<Source>, i) => {
    if (typeof s.titre !== "string" || s.titre === "") erreurs.push(`${ou}, source ${i + 1} : titre absent`);
    if (typeof s.url !== "string" || !/^https:\/\//.test(s.url))
      erreurs.push(`${ou}, source ${i + 1} : adresse absente ou non https`);
    if (typeof s.lu_le !== "string" || !DATE.test(s.lu_le))
      erreurs.push(`${ou}, source ${i + 1} : date de lecture absente`);
    if (typeof s.producteur !== "string" || !Object.hasOwn(producteurs, s.producteur))
      erreurs.push(`${ou}, source ${i + 1} : producteur absent de la liste`);
  });
}

/** The first table of the relays that says, for each, who names the company that operates it (couche 9). */
const PREMIERE_TABLE_DES_RELAIS_PESES = [0, 3] as const;

/**
 * Checks the hand-kept tables before any use: every reference resolves, every row has dated sources, each with a producer
 * of the list, no cycle.
 */
export function validerReferentiels(
  cdn: ReferentielCdn,
  tableAs: ReferentielAs,
  societes: ReferentielSocietes,
): string[] {
  const erreurs: string[] = [];
  const producteurs = societes.producteurs ?? {};
  for (const [cle, s] of Object.entries(societes.societes)) {
    if (typeof s.nom !== "string" || s.nom === "") erreurs.push(`société ${cle} : nom absent`);
    if (!PAYS.test(s.pays)) erreurs.push(`société ${cle} : pays invalide`);
    if (s.mere !== null && s.mere !== MERE_INCONNUE && societes.societes[s.mere] === undefined)
      erreurs.push(`société ${cle} : maison mère ${s.mere} absente de la table`);
    verifierSources(s.sources, `société ${cle}`, erreurs, producteurs, 1);
    // The link to the parent, or the fact that there is none above, needs a source; an unknown parent, none.
    verifierSources(
      s.sources_mere,
      `société ${cle} (maison mère)`,
      erreurs,
      producteurs,
      s.mere === MERE_INCONNUE ? 0 : 1,
    );
    if (s.mere_cherchee_le !== undefined && (typeof s.mere_cherchee_le !== "string" || !DATE.test(s.mere_cherchee_le)))
      erreurs.push(`société ${cle} : mere_cherchee_le n'est pas une date AAAA-MM-JJ`);
    let courante: Societe | undefined = s;
    let pas = 0;
    while (courante && courante.mere !== null && courante.mere !== MERE_INCONNUE && pas <= 10) {
      courante = societes.societes[courante.mere];
      pas += 1;
    }
    if (pas > 10) erreurs.push(`société ${cle} : chaîne de plus de 10 maillons, ou boucle`);
  }
  for (const [asn, ligne] of Object.entries(tableAs.as)) {
    if (!/^\d+$/.test(asn)) erreurs.push(`AS ${asn} : numéro invalide`);
    if (societes.societes[ligne.societe] === undefined)
      erreurs.push(`AS ${asn} : société ${ligne.societe} absente de la table`);
    verifierSources(ligne.sources, `AS ${asn}`, erreurs, producteurs, 1);
  }
  for (const f of cdn.fournisseurs) {
    if (societes.societes[f.societe] === undefined)
      erreurs.push(`CDN ${f.id} : société ${f.societe} absente de la table`);
    if (f.sources_societe !== undefined || !versionAvant(cdn.version, PREMIERE_TABLE_DES_RELAIS_PESES))
      verifierSources(f.sources_societe, `CDN ${f.id} (société)`, erreurs, producteurs, 1);
    for (const s of f.suffixes) {
      if (!s.suffixe.startsWith(".")) erreurs.push(`CDN ${f.id} : le suffixe ${s.suffixe} doit commencer par un point`);
      if (!/^https:\/\//.test(s.source) || !DATE.test(s.lu_le))
        erreurs.push(`CDN ${f.id} : suffixe ${s.suffixe} sans source datée`);
    }
    for (const a of f.as)
      if (!Number.isInteger(a.numero) || !DATE.test(a.lu_le))
        erreurs.push(`CDN ${f.id} : AS ${a.numero} invalide ou sans date`);
  }
  return erreurs;
}
