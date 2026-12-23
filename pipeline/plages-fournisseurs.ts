// The ranges a provider publishes about its own networks (docs/sources.md, cards 80 and following): a second,
// independent producer for the link « network (AS) → company », read from the day's sources, never republished.
//
// The rule, the same for every company (docs/methode.md, the link from a network to its company):
//   - the file is the provider's own declaration: « these ranges are ours »;
//   - an AS is the provider's when it announces at least PLAGES_MINIMUM of those ranges, each one read in one piece:
//     both ends of the range have the same origin AS, confirmed by IPtoASN and the day's RIS table together (the
//     method's own standard for « confirmé » on the network layer, pipeline/reseau.ts);
//   - and only if the company of that AS's row is one the file speaks for (a hand-kept list: the provider's own
//     companies, never a customer's or a carrier's whose announcements sit on the same ranges);
//   - what it does: add the provider's file as a source of that row, which then has two producers. It never creates
//     a row, never lowers a level, never changes a company: it only lets a « probable » link become « confirmé ».
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { estPlage } from "./cdn";
import { adresseEnEntier, coucheReseau, type TableIpToAsn, type TableRis } from "./reseau";
import { ELLE_MEME, niveauSources, type ReferentielAs, type Source } from "./societes";

/** Ranges an AS must announce, each in one piece, for the file to speak for it: one stray range proves nothing. */
export const PLAGES_MINIMUM = 3;
/** A copy older than this is no longer read (its provider's file has not been renewed: the day says so). */
export const AGE_MAXIMUM_JOURS = 60;
/** The most ranges kept from one file (the largest provider file read so far holds 65 000). */
const PLAGES_AU_PLUS = 200_000;
/** The largest file read (the largest provider file read so far is 4.5 MiB). */
export const OCTETS_AU_PLUS = 16 * 1024 * 1024;
/** A range shorter than these lengths would claim a continent: it is never read as a provider's own. */
const LONGUEUR_MINIMUM = { 4: 8, 6: 16 } as const;

export type FournisseurPlages = {
  /** The id of the downloaded file (pipeline/telechargements.ts). */
  source: string;
  fiche: number;
  nom: string;
  /** The title and the address that the link cites for this file. */
  titre: string;
  url: string;
  /** The companies (keys of referentiels/societes.json) the file speaks for. */
  societes: readonly string[];
  /** The ranges of the file, validated at the border; throws when the file is not what the provider publishes. */
  lire: (corps: string) => string[];
};

const estObjet = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** A range worth keeping: « address/length », within its family, and not so short that it would claim a continent. */
function plageUtile(brut: unknown): string | null {
  if (typeof brut !== "string" || brut.length > 50) return null;
  const plage = brut.trim();
  if (!estPlage(plage)) return null;
  const [base = "", longueur = ""] = plage.split("/");
  try {
    return Number(longueur) >= LONGUEUR_MINIMUM[adresseEnEntier(base).famille] ? plage : null;
  } catch {
    return null;
  }
}

/**
 * Oracle Cloud Infrastructure, public_ip_ranges.json: `{ last_updated_timestamp, regions: [{ region, cidrs: [{ cidr,
 * tags }] }] }`. Every tag (OCI, OSN, OBJECT_STORAGE) is a range of Oracle's own networks.
 */
export function lirePlagesOracle(corps: string): string[] {
  const brut: unknown = JSON.parse(corps);
  if (!estObjet(brut) || !Array.isArray(brut["regions"])) throw new Error("public_ip_ranges.json : « regions » absent");
  if (brut["regions"].length > 500) throw new Error("public_ip_ranges.json : trop de régions");
  // Keyed by the range's first address and length: « 192.0.2.1/24 » and « 192.0.2.0/24 » are one network, counted once.
  const plages = new Map<string, string>();
  for (const region of brut["regions"] as unknown[]) {
    if (!estObjet(region) || !Array.isArray(region["cidrs"]))
      throw new Error("public_ip_ranges.json : région illisible");
    for (const ligne of region["cidrs"] as unknown[]) {
      const plage = estObjet(ligne) ? plageUtile(ligne["cidr"]) : null;
      const bornes = plage === null ? null : bornesDePlage(plage);
      if (plage !== null && bornes !== null) plages.set(`${bornes[0]}/${plage.split("/")[1] ?? ""}`, plage);
    }
    if (plages.size > PLAGES_AU_PLUS) throw new Error("public_ip_ranges.json : trop de plages");
  }
  if (plages.size === 0) throw new Error("public_ip_ranges.json : aucune plage");
  return [...plages.values()];
}

/** The ranges of a provider's file (a body of the downloader or a copy among the sources): bounded, then read. */
export function lireFichier(fournisseur: FournisseurPlages, corps: Buffer): string[] {
  if (corps.length > OCTETS_AU_PLUS)
    throw new Error(`${fournisseur.source} : fichier de ${corps.length} octets, trop grand`);
  return fournisseur.lire(corps.toString("utf8"));
}

/** The providers whose file is read (a card of docs/sources.md and an entry of SOURCES each). */
export const FOURNISSEURS: readonly FournisseurPlages[] = [
  {
    source: "plages-oracle",
    fiche: 80,
    nom: "Oracle",
    titre:
      "Oracle Cloud Infrastructure : les plages d'adresses publiques qu'Oracle publie comme les siennes (public_ip_ranges.json), annoncées par cette AS",
    url: "https://docs.oracle.com/en-us/iaas/tools/public_ip_ranges.json",
    societes: ["oracle-corporation"],
    lire: lirePlagesOracle,
  },
];

// ---------------------------------------------------------------------------------------------------------------
// From a range to the AS that announces it.

function enTexte(famille: 4 | 6, valeur: bigint): string {
  if (famille === 4) return [24n, 16n, 8n, 0n].map((decalage) => String((valeur >> decalage) & 255n)).join(".");
  return Array.from({ length: 8 }, (_, i) => ((valeur >> BigInt(16 * (7 - i))) & 0xffffn).toString(16)).join(":");
}

/** The first and the last address of a range (host bits ignored), or null for a range that does not read. */
export function bornesDePlage(plage: string): [string, string] | null {
  if (!estPlage(plage)) return null;
  const [base = "", longueurTexte = ""] = plage.trim().split("/");
  try {
    const { famille, valeur } = adresseEnEntier(base);
    const bits = famille === 4 ? 32 : 128;
    const hote = (1n << BigInt(bits - Number(longueurTexte))) - 1n;
    const debut = valeur & ~hote;
    return [enTexte(famille, debut), enTexte(famille, debut | hote)];
  } catch {
    return null;
  }
}

/**
 * For each AS, how many of the ranges it announces in one piece: both ends of the range have the same origin AS, and
 * IPtoASN and the day's RIS table agree on it (without the day's RIS files nothing is « confirmé »: nothing counts).
 */
export function asDeclares(plages: readonly string[], iptoasn: TableIpToAsn, ris: TableRis): Map<number, number> {
  const parAs = new Map<number, number>();
  for (const plage of plages) {
    const bornes = bornesDePlage(plage);
    if (bornes === null) continue;
    const [debut, fin] = [coucheReseau(bornes[0], iptoasn, ris), coucheReseau(bornes[1], iptoasn, ris)];
    if (debut.niveau !== "confirmé" || fin.niveau !== "confirmé") continue;
    // The default route of the RIS table (0.0.0.0/0, ::/0) is not an announcement of the range.
    if (debut.prefixe === null || fin.prefixe === null || debut.prefixe.endsWith("/0") || fin.prefixe.endsWith("/0"))
      continue;
    const asn = debut.asns[0];
    if (asn === undefined || asn !== fin.asns[0]) continue;
    parAs.set(asn, (parAs.get(asn) ?? 0) + 1);
  }
  return parAs;
}

// ---------------------------------------------------------------------------------------------------------------
// From the day's files to the AS table of the day.

export type Declaration = {
  fournisseur: FournisseurPlages;
  /** The day of the file (AAAA-MM-JJ): its Last-Modified date, else the day it was downloaded. */
  date: string;
  /** The ranges read from the file. */
  plages: number;
  /** How many of them each AS announces in one piece. */
  parAs: ReadonlyMap<number, number>;
};

/** What a file said of a link of the table that it raised. */
export type Effet = { asn: number; societe: string; source: string; plages: number };

/** A file that is not read today, and why (said in the day's report). */
export type FichierEcarte = { source: string; raison: "absent" | "illisible" | "trop ancien" };

const JOUR = 24 * 60 * 60 * 1000;

/** The declarations of the day: each provider's file among the day's sources, read and checked, or set aside. */
export function lireDeclarations(
  dossier: string,
  iptoasn: TableIpToAsn,
  ris: TableRis,
  maintenant: Date,
  fournisseurs: readonly FournisseurPlages[] = FOURNISSEURS,
): { declarations: Declaration[]; ecartes: FichierEcarte[] } {
  const declarations: Declaration[] = [];
  const ecartes: FichierEcarte[] = [];
  for (const fournisseur of fournisseurs) {
    const fichier = path.join(dossier, "sources", fournisseur.source);
    if (!existsSync(fichier) || !existsSync(`${fichier}.meta.json`)) {
      ecartes.push({ source: fournisseur.source, raison: "absent" });
      continue;
    }
    try {
      const meta: unknown = JSON.parse(readFileSync(`${fichier}.meta.json`, "utf8"));
      const date = estObjet(meta) && typeof meta["date"] === "string" ? meta["date"].slice(0, 10) : "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new Error("date illisible");
      if (Date.parse(date) > maintenant.getTime()) throw new Error("date dans le futur");
      if (maintenant.getTime() - Date.parse(date) > AGE_MAXIMUM_JOURS * JOUR) {
        ecartes.push({ source: fournisseur.source, raison: "trop ancien" });
        continue;
      }
      const plages = lireFichier(fournisseur, readFileSync(fichier));
      declarations.push({ fournisseur, date, plages: plages.length, parAs: asDeclares(plages, iptoasn, ris) });
    } catch {
      ecartes.push({ source: fournisseur.source, raison: "illisible" });
    }
  }
  return { declarations, ecartes };
}

/** The source that a provider's file is, on the day it was read: the company itself says which ranges are its own. */
export const sourceDuFichier = (fournisseur: Pick<FournisseurPlages, "titre" | "url">, luLe: string): Source => ({
  titre: fournisseur.titre,
  url: fournisseur.url,
  lu_le: luLe,
  producteur: ELLE_MEME,
});

/**
 * The AS table of the day: a copy of the hand-kept table where the links that one provider's file corroborates have
 * that file as a second source. A link is raised only when it had exactly one producer, the file's company is the
 * row's company, the AS announces at least PLAGES_MINIMUM of the declared ranges, and the producer already there is not
 * the company itself, which is the one who speaks in its file. Nothing else changes; the table is the same object when
 * nothing is raised.
 */
export function appliquerDeclarations(
  tableAs: ReferentielAs,
  declarations: readonly Declaration[],
): { tableAs: ReferentielAs; effets: Effet[] } {
  const lignes = { ...tableAs.as };
  const effets: Effet[] = [];
  for (const d of declarations) {
    for (const [asn, plages] of [...d.parAs].sort((a, b) => a[0] - b[0])) {
      const ligne = lignes[String(asn)];
      if (plages < PLAGES_MINIMUM || ligne === undefined || !d.fournisseur.societes.includes(ligne.societe)) continue;
      if (niveauSources(ligne.sources) !== "probable") continue;
      const sources = [...ligne.sources, sourceDuFichier(d.fournisseur, d.date)];
      if (niveauSources(sources) !== "confirmé") continue;
      lignes[String(asn)] = { ...ligne, sources };
      effets.push({ asn, societe: ligne.societe, source: d.fournisseur.source, plages });
    }
  }
  return { tableAs: effets.length === 0 ? tableAs : { ...tableAs, as: lignes }, effets };
}

/** What the rules of the day say of this: the links raised, sorted (a change of it is a change of rules). */
export function marqueurRegles(effets: readonly Effet[]): string[] {
  return effets.map((e) => `${e.asn}:${e.source}`).sort();
}

/** The day's line of the collection report: what each file declared and which links it raised. */
export function resumeDeclarations(
  declarations: readonly Declaration[],
  effets: readonly Effet[],
  ecartes: readonly FichierEcarte[],
): string {
  const parties = declarations.map((d) => {
    const annoncees = [...d.parAs.values()].reduce((somme, n) => somme + n, 0);
    const levees = effets.filter((e) => e.source === d.fournisseur.source);
    return `${d.fournisseur.nom} (fichier du ${d.date}) : ${d.plages} plages lues, ${annoncees} annoncées chacune en un bloc par ${d.parAs.size} AS ; ${
      levees.length === 0
        ? "aucun lien d'AS relevé"
        : `lien relevé de « probable » à « confirmé » : ${levees.map((e) => `AS${e.asn} (${e.societe}, ${e.plages} plages)`).join(", ")}`
    }`;
  });
  const mises = ecartes.map((e) => `${e.source} : fichier ${e.raison}, non lu`);
  return [...parties, ...mises].join(" ; ") || "aucun fichier";
}
