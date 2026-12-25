// Replays the headline figure of a published day with the method and the referentials of today, offline (no DNS, no
// HTTP): the figure's history may only compare days measured with the same rules.
//
// What a published day keeps of each name (noms/): its state, its CNAME chain, the AS of its addresses, the CDN found
// (and how), the control resolver's agreement, and its verdict. What it does not keep: the exact addresses. Until schema 4
// it did not keep either the level of the network layer of each address (whether the RIS table agreed with IPtoASN:
// « confirmé », « probable » or « non déterminé »), which hid inside the published level of the servant: min(chain,
// network layer, control). From schema 4 each network of the record carries its level, and the replay is exact.
// Before it, the replay never guesses it. For every name it tries every value of the hidden levels, keeps those that, with the
// referentials of THAT day, give back exactly the published record (same companies, same levels, same verdict), then
// classifies the name again with the referentials of today and the real `classer` of the collection. If the values that
// fit all give the same share (outside the EU confirmed, probable, undetermined…), the name is replayed; if they differ,
// it is ambiguous; if none fits, the day's referentials do not explain the record. A day with one such name is not
// comparable: it is left out, never filled in.
import type { PlagesOfficielles, ReferentielCdn } from "../../pipeline/cdn";
import { classer, type Classement, type Contexte } from "../../pipeline/classement";
import type { ObservationDns } from "../../pipeline/dns";
import { chiffres, type EnregistrementDomaine, type EnregistrementNom, type Etat } from "../../pipeline/publication";
import { type CoucheReseau, TableIpToAsn, TableRis } from "../../pipeline/reseau";
import type { ReferentielAs, ReferentielSocietes } from "../../pipeline/societes";
import { type Categorie, type Niveau, niveauMin, type Raison } from "../../pipeline/types";

/** The hand-kept tables that make a verdict (referentiels/): the companies, the AS and the CDN. */
export type Referentiels = { cdn: ReferentielCdn; tableAs: ReferentielAs; societes: ReferentielSocietes };

export type Verdict = { horsUE: boolean | null; niveau: Niveau; raison: Raison | null; categorie: Categorie };

/** The share of the headline a verdict falls in: only this matters to the figure. */
export type Part = "hors-ue-confirme" | "hors-ue-probable" | "mere-non-trouvee" | "non-determine" | "autre";

/** In which share of the headline a verdict falls: the same tests as `chiffres()` of the publication. */
export function partDe(v: Pick<Verdict, "horsUE" | "niveau" | "raison">): Part {
  if (v.horsUE === true && v.niveau === "confirmé") return "hors-ue-confirme";
  if (v.horsUE === true && v.niveau === "probable") return "hors-ue-probable";
  if (v.horsUE === null || v.niveau === "non déterminé")
    return v.raison === "mere-non-trouvee" ? "mere-non-trouvee" : "non-determine";
  return "autre";
}

export type RejeuNom =
  | { statut: "rejoue"; verdict: Verdict }
  /** Several values of the hidden levels fit the record, and give different shares today. */
  | { statut: "ambigu"; parts: Part[] }
  /** No value fits: the referentials of the day do not give back the published record. */
  | { statut: "incoherent" }
  /** The record does not hold what a replay needs (reduced or bounded record, too many networks), or is not there at all. */
  | { statut: "inrejouable"; pourquoi: "reduit" | "tronque" | "reseaux" | "absent" };

const NIVEAUX: readonly Niveau[] = ["confirmé", "probable", "non déterminé"];
/**
 * The documentation range that stands for « found by range » at the i-th CDN that has an official list of ranges: the three
 * IPv4 ranges of RFC 5737, then the /48 ranges of RFC 3849 (2001:db8:1::/48, 2001:db8:2::/48…), as many as the CDN list has.
 */
const PLAGES_IPV4 = ["192.0.2.0/24", "198.51.100.0/24", "203.0.113.0/24"] as const;
const ADRESSES_IPV4 = ["192.0.2.1", "198.51.100.1", "203.0.113.1"] as const;
function plageDocumentation(i: number): { plage: string; adresse: string } {
  const v4 = PLAGES_IPV4[i];
  const a4 = ADRESSES_IPV4[i];
  if (v4 !== undefined && a4 !== undefined) return { plage: v4, adresse: a4 };
  const k = i - PLAGES_IPV4.length + 1;
  if (k > 0xffff)
    throw new Error(`trop de fournisseurs de CDN avec une liste de plages (${i + 1}) pour les plages de documentation`);
  return { plage: `2001:db8:${k.toString(16)}::/48`, adresse: `2001:db8:${k.toString(16)}::1` };
}
/** At most this many AS in a name: 3 ** 4 combinations of hidden levels, each replayed twice. */
const AS_MAX = 4;

const vide = { iptoasn: null, ris: null } as const;
/** The network layer of a pseudo-address « AS64496|probable »: the AS and the level the replay tries. */
function coucheDePublie(adresse: string): CoucheReseau {
  const m = /^AS(\d+)\|(confirmé|probable|non déterminé)$/.exec(adresse);
  return {
    adresse,
    asns: m === null ? [] : [Number(m[1])],
    prefixe: null,
    descriptionAs: null,
    sources: { ...vide },
    niveau: m === null ? "non déterminé" : (m[2] as Niveau),
  };
}

function contexteDe(r: Referentiels): Contexte {
  const plages: PlagesOfficielles = {};
  r.cdn.fournisseurs
    .filter((f) => f.listes_plages !== undefined && f.listes_plages.length > 0)
    .forEach((f, i) => {
      plages[f.id] = { plages: [plageDocumentation(i).plage], source: "documentation", date: "" };
    });
  return {
    iptoasn: new TableIpToAsn(""),
    ris: new TableRis([]),
    cdn: r.cdn,
    plages,
    tableAs: r.tableAs,
    societes: r.societes,
    coucheReseau: coucheDePublie,
  };
}

/** The address of a name found « by range » at its CDN: a documentation address inside the range that stands for it. */
function adresseDePlage(n: EnregistrementNom, r: Referentiels): string | null {
  if (n.cdn === null || n.cdn.methode !== "plage") return null;
  const avecListe = r.cdn.fournisseurs.filter((f) => f.listes_plages !== undefined && f.listes_plages.length > 0);
  const i = avecListe.findIndex((f) => f.id === n.cdn?.id);
  return i < 0 ? null : plageDocumentation(i).adresse;
}

function observation(
  n: EnregistrementNom,
  niveaux: readonly Niveau[],
  ases: readonly number[],
  plage: string | null,
): ObservationDns {
  return {
    nom: n.nom,
    resolveur: "publie",
    heure: "",
    statut: "NOERROR",
    chaineCname: n.cname,
    a: [...ases.map((as, i) => `AS${as}|${niveaux[i] ?? "confirmé"}`), ...(plage === null ? [] : [plage])],
    aaaa: [],
    zone: null,
    ns: [],
    adressesNs: {},
  };
}

/** The control resolver's answer that gives back the published agreement: the same servers, or others (AS 0 never exists). */
function controleDe(n: EnregistrementNom, principale: ObservationDns): ObservationDns | null {
  if (n.controle === null) return null;
  return n.controle.accord
    ? { ...principale, resolveur: n.controle.resolveur }
    : { ...principale, resolveur: n.controle.resolveur, chaineCname: [], a: ["AS0|non déterminé"] };
}

const cleServant = (role: string, societe: string | null, preuve: string, niveau: Niveau, niveauSociete: Niveau) =>
  `${role}|${societe ?? ""}|${niveau}|${niveauSociete}|${societe === null ? preuve : ""}`;

/** Does the classification give back the published record: its companies and their levels, and its verdict? */
function redonne(c: Classement, n: EnregistrementNom): boolean {
  if (c.horsUE !== n.horsUE || c.niveau !== n.niveau || c.categorie !== n.categorie) return false;
  const a = c.servants
    .map((s) => cleServant(s.role, s.chaine.societe?.cle ?? null, s.preuve, s.niveau, s.niveauSociete))
    .sort();
  const b = n.exploitants.map((e) => cleServant(e.role, e.societe, e.preuve, e.niveau, e.niveauSociete)).sort();
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/**
 * The level of the network layer of each AS of a record, in the order of `ases`, when the record carries it (schema 4): the
 * weakest of its networks. Null when it does not (a record before schema 4, or one a network of which has no level).
 */
function niveauxPublies(n: EnregistrementNom, ases: readonly number[]): Niveau[] | null {
  if (n.reseaux.length === 0 || n.reseaux.some((r) => r.niveau === undefined)) return null;
  return ases.map((as) =>
    n.reseaux.filter((r) => r.as === as).reduce<Niveau>((a, r) => niveauMin(a, r.niveau ?? "confirmé"), "confirmé"),
  );
}

/** The networks of a record, each once, in the order of their numbers: the order the hidden levels are given in. */
const reseauxDe = (n: EnregistrementNom): number[] => [...new Set(n.reseaux.map((r) => r.as))].sort((x, y) => x - y);

/**
 * The verdict of a published record with other tables than its day's, for a record that says everything the verdict takes
 * (whole, both families answered, a level for each network: schema 4); null for any other, never guessed.
 */
export function verdictDe(n: EnregistrementNom, r: Referentiels): Verdict | null {
  if (n.etat !== "ok" || n.reduit === true || n.tronque === true || n.familleEnEchec !== null) return null;
  const ases = reseauxDe(n);
  const niveaux = niveauxPublies(n, ases);
  if (niveaux === null) return null;
  const principale = observation(n, niveaux, ases, adresseDePlage(n, r));
  const c = classer(principale, controleDe(n, principale), "État", contexteDe(r));
  return { horsUE: c.horsUE, niveau: c.niveau, raison: c.raison, categorie: c.categorie };
}

function combinaisons(taille: number): Niveau[][] {
  let tous: Niveau[][] = [[]];
  for (let i = 0; i < taille; i += 1) tous = tous.flatMap((debut) => NIVEAUX.map((n) => [...debut, n]));
  return tous;
}

/**
 * Replays one name answering today. `jour`: the referentials of the day of the record (they give back the published
 * record, which fixes what the hidden levels may be); `aujourdhui`: the referentials the replay applies. `sansFichiers`:
 * the day's referentials without what the providers' own files raised. A day that could not read such a file keeps the
 * published mark (pipeline/cli/collecter.ts) while its records are made without it: a record either of them gives back is
 * the day's own, and the verdict of today never depends on which.
 */
export function rejouerNom(
  n: EnregistrementNom,
  jour: Referentiels,
  aujourdhui: Referentiels,
  sansFichiers: Referentiels = jour,
): RejeuNom {
  if (n.reduit === true) return { statut: "inrejouable", pourquoi: "reduit" };
  if (n.tronque === true) return { statut: "inrejouable", pourquoi: "tronque" };
  // The published record keeps 20 networks at most and does not say when it cut: 20 may be a cut list, never replayed.
  if (n.reseaux.length >= 20) return { statut: "inrejouable", pourquoi: "reseaux" };
  // A family of addresses that did not answer: the verdict never depended on a referential (« adresse incomplète »).
  if (n.familleEnEchec !== null) {
    return {
      statut: "rejoue",
      verdict: { horsUE: null, niveau: "non déterminé", raison: "adresse-incomplete", categorie: "non déterminé" },
    };
  }
  const ases = reseauxDe(n);
  // Schema 4: every network says its level, the weakest over its ranges (what the verdict takes): one try, the true one.
  const connus = niveauxPublies(n, ases);
  if (connus === null && ases.length > AS_MAX) return { statut: "inrejouable", pourquoi: "reseaux" };
  // Before it, behind a CDN the network layer plays no part in the verdict: one try is enough.
  const essais =
    connus !== null ? [connus] : n.cdn !== null ? [ases.map((): Niveau => "confirmé")] : combinaisons(ases.length);
  const ctxAujourdhui = contexteDe(aujourdhui);
  const ctxDuJour = (sansFichiers.tableAs === jour.tableAs ? [jour] : [jour, sansFichiers]).map(contexteDe);
  const parts = new Map<Part, Verdict>();
  let compatibles = 0;
  for (const niveaux of essais) {
    const principale = observation(n, niveaux, ases, adresseDePlage(n, jour));
    const controle = controleDe(n, principale);
    if (!ctxDuJour.some((ctx) => redonne(classer(principale, controle, "État", ctx), n))) continue;
    compatibles += 1;
    const neuve = observation(n, niveaux, ases, adresseDePlage(n, aujourdhui));
    const c = classer(neuve, controleDe(n, neuve), "État", ctxAujourdhui);
    const verdict: Verdict = { horsUE: c.horsUE, niveau: c.niveau, raison: c.raison, categorie: c.categorie };
    const part = partDe(verdict);
    if (!parts.has(part)) parts.set(part, verdict);
  }
  if (compatibles === 0) return { statut: "incoherent" };
  const [premier] = [...parts.values()];
  if (parts.size === 1 && premier !== undefined) return { statut: "rejoue", verdict: premier };
  return { statut: "ambigu", parts: [...parts.keys()].sort() };
}

export type FigureRejouee = {
  perimetre: string;
  domaines: number;
  horsUEConfirme: number;
  horsUEProbable: number;
  nonDetermine: number;
  mereNonTrouvee: number;
  auMoinsPourcent: number;
  probablePourcent: number;
  nonDeterminePourcent: number;
  mereNonTrouveePourcent: number;
  neRepondentPas: number;
};

export type RejeuJour = {
  /** The figures of the day, replayed; null when at least one name could not be (the day is not comparable). */
  chiffreTitre: FigureRejouee | null;
  sousChiffreGouvFr: FigureRejouee | null;
  /** How many names answering in the « État » perimeter, and what became of each. */
  noms: { repondent: number; rejoues: number; ambigus: number; incoherents: number; inrejouables: number };
  /** The headline's « confirmed outside the EU » count, bounded: at least, at most (equal when the day is replayed). */
  horsUEConfirmeBornes: [number, number];
  /** The first names that could not be replayed, with why (for the report). */
  exemples: { nom: string; rejeu: RejeuNom }[];
};

const figure = (v: unknown): FigureRejouee => v as FigureRejouee;

/**
 * Replays the headline of one published day. `domaines`: the day's records of the « État » perimeter (the perimeter and
 * the web name are the day's own); `noms`: the day's records by name (at least the web names of those domains).
 */
export function rejouerJour(
  date: string,
  domaines: readonly EnregistrementDomaine[],
  noms: ReadonlyMap<string, EnregistrementNom>,
  jour: Referentiels,
  aujourdhui: Referentiels,
  methode: string,
  sansFichiers: Referentiels = jour,
): RejeuJour {
  const etat: Etat = { noms: new Map(), domaines: new Map() };
  const compte = { repondent: 0, rejoues: 0, ambigus: 0, incoherents: 0, inrejouables: 0 };
  const exemples: RejeuJour["exemples"] = [];
  let [bas, haut] = [0, 0];
  for (const d of domaines.filter((x) => x.perimetre === "État")) {
    etat.domaines.set(d.domaine, d);
    const n = noms.get(d.nomWeb);
    if (n === undefined) {
      // The record of the web name is not there: nothing says whether it answered. Never skipped: the day is not complete.
      compte.repondent += 1;
      compte.inrejouables += 1;
      haut += 1;
      if (exemples.length < 8) exemples.push({ nom: d.nomWeb, rejeu: { statut: "inrejouable", pourquoi: "absent" } });
      continue;
    }
    if (n.etat !== "ok") {
      etat.noms.set(n.nom, n);
      continue;
    }
    compte.repondent += 1;
    const r = rejouerNom(n, jour, aujourdhui, sansFichiers);
    if (r.statut === "rejoue") {
      compte.rejoues += 1;
      const { raison, ...reste } = r.verdict;
      etat.noms.set(n.nom, { ...n, ...reste, ...(raison === null ? {} : { raison }) } as EnregistrementNom);
      if (partDe(r.verdict) === "hors-ue-confirme") [bas, haut] = [bas + 1, haut + 1];
      continue;
    }
    if (r.statut === "ambigu") {
      compte.ambigus += 1;
      if (r.parts.includes("hors-ue-confirme")) haut += 1;
    } else if (r.statut === "incoherent") {
      compte.incoherents += 1;
      haut += 1;
    } else {
      compte.inrejouables += 1;
      haut += 1;
    }
    if (exemples.length < 8) exemples.push({ nom: n.nom, rejeu: r });
  }
  const complet = compte.rejoues === compte.repondent;
  const f = complet ? chiffres(etat, methode, date, false) : null;
  return {
    chiffreTitre: f === null ? null : figure(f["chiffreTitre"]),
    sousChiffreGouvFr: f === null ? null : figure(f["sousChiffreGouvFr"]),
    noms: compte,
    horsUEConfirmeBornes: [bas, haut],
    exemples,
  };
}
