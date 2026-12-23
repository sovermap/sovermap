// CDN layer (docs/methode.md § 4, couche 9): a CDN is recognised by a documented CNAME suffix, an address in an official
// range list of the provider, or an AS dedicated to the CDN. Never by the AS of the address alone when that AS is shared.
import { isIP } from "node:net";
import { adresseEnEntier } from "./reseau";
import { niveauSources, type Source } from "./societes";
import type { Niveau } from "./types";

export type FournisseurCdn = {
  id: string;
  nom: string;
  /** Key of the operating company in referentiels/societes.json. */
  societe: string;
  /**
   * Who names that company for this relay (docs/methode.md, couche 9): two independent producers make the link
   * « confirmé », one « probable ». Absent only from the tables of the days before the version 0.3, which did not weigh
   * it: a replay reads such a day the way it was made.
   */
  sources_societe?: Source[];
  /** What the sources do not say, or say against each other. */
  note?: string;
  suffixes: { suffixe: string; source: string; lu_le: string }[];
  as: { numero: number; suffit_seul: boolean; source: string; lu_le: string }[];
  /** Official range lists, downloaded at run time (pipeline/plages-relais.ts). */
  listes_plages?: { url: string; format: FormatDeListe }[];
};

/**
 * « texte »: one range per line; « fastly-json »: Fastly's own; « geofeed »: RFC 8805; « article-json »: an article of a
 * documentation portal, its HTML inside JSON.
 */
export type FormatDeListe = "texte" | "fastly-json" | "geofeed" | "article-json";

export type ReferentielCdn = { version: string; fournisseurs: FournisseurCdn[] };

/** Official ranges of a provider, downloaded at run time (never copied into the repository). */
export type PlagesOfficielles = Record<string, { plages: string[]; source: string; date: string }>;

export type DetectionCdn = {
  id: string;
  nom: string;
  societe: string;
  methode: "cname" | "plage" | "as";
  /** The level of « this relay is in front of the site ». */
  niveau: Niveau;
  /** The level of « this company operates this relay ». */
  niveauExploitant: Niveau;
  preuve: string;
};

/** An official range is « address/length », the length within its family (32 for IPv4, 128 for IPv6). */
export function estPlage(plage: string): boolean {
  const morceaux = plage.trim().split("/");
  const [base = "", longueurTexte = ""] = morceaux;
  const famille = isIP(base);
  return (
    morceaux.length === 2 &&
    famille !== 0 &&
    /^\d{1,3}$/.test(longueurTexte) &&
    Number(longueurTexte) <= (famille === 4 ? 32 : 128)
  );
}

function dansPlage(adresse: string, plage: string): boolean {
  // A range without its length would read as a mask of 0, that is every address of the family: it is refused.
  if (!estPlage(plage)) return false;
  const [base = "", longueurTexte = ""] = plage.trim().split("/");
  try {
    const a = adresseEnEntier(adresse);
    const b = adresseEnEntier(base);
    if (a.famille !== b.famille) return false;
    const bits = a.famille === 4 ? 32 : 128;
    const longueur = Number(longueurTexte);
    const masque = longueur === 0 ? 0n : ((1n << BigInt(longueur)) - 1n) << BigInt(bits - longueur);
    return (a.valeur & masque) === (b.valeur & masque);
  } catch {
    return false;
  }
}

const detection = (
  f: FournisseurCdn,
  methode: DetectionCdn["methode"],
  niveau: Niveau,
  preuve: string,
): DetectionCdn => ({
  id: f.id,
  nom: f.nom,
  societe: f.societe,
  methode,
  niveau,
  niveauExploitant: f.sources_societe === undefined ? "confirmé" : niveauSources(f.sources_societe),
  preuve,
});

/** The CDN in front of a name, if any, with the strongest proof found. */
export function detecterCdn(
  chaineCname: readonly string[],
  adresses: readonly string[],
  asns: readonly number[],
  referentiel: ReferentielCdn,
  plages: PlagesOfficielles = {},
): DetectionCdn | null {
  for (const f of referentiel.fournisseurs) {
    const suffixe = f.suffixes.find((s) =>
      chaineCname.some((maillon) => maillon === s.suffixe.replace(/^\./, "") || maillon.endsWith(s.suffixe)),
    );
    if (suffixe) return detection(f, "cname", "confirmé", `CNAME *${suffixe.suffixe}`);
  }
  for (const f of referentiel.fournisseurs) {
    const officielles = plages[f.id];
    // The proof is the official range, never the address (a CDN's addresses change every day: plan § 4).
    const plage = officielles?.plages.find((p) => adresses.some((a) => dansPlage(a, p)));
    // No date in the proof: a record must stay the same from one day to the next (the hysteresis compares them);
    // the list's date is in etat.json, with its source.
    if (officielles && plage) return detection(f, "plage", "confirmé", `plage ${plage} de la liste officielle`);
  }
  for (const f of referentiel.fournisseurs) {
    const as = f.as.find((a) => a.suffit_seul && asns.includes(a.numero));
    if (as) return detection(f, "as", "probable", `AS${as.numero} réservé au CDN`);
  }
  return null;
}
