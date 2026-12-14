// The layers of the method, from the day's measurement (docs/methode.md § 4 and § 5): the addresses of every name
// (classified by the v0 rules of classement.ts), the name servers and the mail exchangers of every domain (their hosts'
// addresses, classified the same way), and the SPF record's networks. Only what may be republished is kept here: the
// AS and its IPtoASN range and description (PDDL), the registry's country of registration of the AS, the companies of
// referentiels/; never RIS's prefixes (« en contrôle seulement », brief F.3), which only decide the confidence level.
import {
  categorieDuServant,
  type Classement,
  classer,
  type Contexte,
  HORS_UE,
  type Perimetre,
  type Servant,
} from "./classement";
import type { ObservationDns } from "./dns";
import type { MesureNom } from "./mesure";
import { adresseEnEntier, coucheReseau, type CoucheReseau, type TableIpToAsn, type TableRis } from "./reseau";
import type { ResultatSpf } from "./spf";
import { type Categorie, type DnsStatus, type Niveau, niveauMin, type Raison } from "./types";

export type ContexteV1 = Contexte & {
  /** Country of registration of each AS (the five RIRs' delegation files): a registration, never a location. */
  paysAs: ReadonlyMap<number, string>;
  /** Holder of each AS of the RIPE region, from the RIPE database (organisation name and country). */
  titulairesRipe: ReadonlyMap<number, { orgName: string | null; pays: string | null }>;
};

export type Reseau = {
  as: number;
  plage: string | null;
  descriptionAs: string | null;
  paysEnregistrement: string | null;
  /**
   * The level of the network layer for this AS and this range (schema 4): the weakest level over the name's addresses that
   * fall in it (« confirmé » when RIS agrees with IPtoASN, « probable » when RIS knows nothing, « non déterminé » when it
   * disagrees). It is the only part of the layer that stays out of the records and that a replay needs.
   */
  niveau: Niveau;
};

export type Exploitant = {
  role: Servant["role"];
  societe: string | null;
  nom: string | null;
  pays: string | null;
  mere: string | null;
  paysMere: string | null;
  categorie: Categorie;
  preuve: string;
  niveau: Niveau;
  /** The level of « this company serves the name, and has its seat there », without its parents (rule C2-4). */
  niveauSociete: Niveau;
};

export type CoucheAdresses = {
  etat: MesureNom["etat"];
  cname: string[];
  dnssec: boolean;
  reseaux: Reseau[];
  cdn: { id: string; methode: string; niveau: Niveau } | null;
  exploitants: Exploitant[];
  categorie: Categorie;
  horsUE: boolean | null;
  niveau: Niveau;
  /** Why the verdict is « non déterminé »; null when it is determined (D.2, method 0.4). */
  raison: Raison | null;
  controle: { resolveur: string; accord: boolean } | null;
};

/**
 * The network layer as the collection may publish it: the AS comes from IPtoASN only (« retenue »); RIS (« en contrôle
 * seulement », brief F.3) only says whether it confirms it, and none of its values is ever kept: without IPtoASN, the
 * layer is « non déterminé »; when RIS disagrees, IPtoASN's AS is kept, « non déterminé » (methode § 5).
 */
export function coucheReseauPubliable(adresse: string, iptoasn: TableIpToAsn, ris: TableRis): CoucheReseau {
  const a = iptoasn.chercher(adresse);
  if (a === null) {
    return {
      adresse,
      asns: [],
      prefixe: null,
      descriptionAs: null,
      sources: { iptoasn: null, ris: null },
      niveau: "non déterminé",
    };
  }
  const r = ris.chercher(adresse);
  const niveau: Niveau = r === null ? "probable" : r.origines.includes(a.asn) ? "confirmé" : "non déterminé";
  return {
    adresse,
    asns: [a.asn],
    prefixe: null,
    descriptionAs: a.description,
    sources: { iptoasn: a.asn, ris: null },
    niveau,
  };
}

const STATUTS: Record<MesureNom["etat"], DnsStatus> = {
  ok: "NOERROR",
  nxdomain: "NXDOMAIN",
  nodata: "NODATA",
  echec: "ERROR",
};

/** The v0 observation of a measured name (classement.ts reads addresses, the CNAME chain and the state). */
export function observationDe(m: MesureNom, resolveur: string, heure: string): ObservationDns {
  const statut: DnsStatus =
    m.etat === "echec"
      ? m.echec === "TIMEOUT"
        ? "TIMEOUT"
        : m.echec === "SERVFAIL"
          ? "SERVFAIL"
          : "ERROR"
      : STATUTS[m.etat];
  return {
    nom: m.nom,
    resolveur,
    heure,
    statut,
    chaineCname: m.cname,
    a: m.a.map((x) => x.adresse),
    aaaa: m.aaaa.map((x) => x.adresse),
    zone: null,
    ns: [],
    adressesNs: {},
  };
}

const parTexte = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The IPtoASN range of an address, written « first–last » (stable, unlike a CDN's addresses). */
function plageDe(adresse: string, contexte: ContexteV1): { as: number; plage: string; description: string } | null {
  const ligne = contexte.iptoasn.chercher(adresse);
  if (!ligne) return null;
  const ecrire = (v: bigint, famille: 4 | 6) =>
    famille === 4
      ? [24n, 16n, 8n, 0n].map((d) => String((v >> d) & 255n)).join(".")
      : Array.from({ length: 8 }, (_, i) => ((v >> BigInt(112 - 16 * i)) & 0xffffn).toString(16)).join(":");
  const famille = adresseEnEntier(adresse).famille;
  return {
    as: ligne.asn,
    plage: `${ecrire(ligne.debut, famille)}-${ecrire(ligne.fin, famille)}`,
    description: ligne.description,
  };
}

function exploitants(c: Classement): Exploitant[] {
  return c.servants
    .map((s) => ({
      role: s.role,
      societe: s.chaine.societe?.cle ?? null,
      nom: s.chaine.societe?.nom ?? null,
      pays: s.chaine.societe?.pays ?? null,
      mere: s.chaine.mere?.cle ?? null,
      paysMere: s.chaine.mere?.pays ?? null,
      categorie: categorieDuServant(s),
      preuve: s.preuve,
      niveau: s.niveau,
      niveauSociete: s.niveauSociete,
    }))
    .sort((x, y) => parTexte(`${x.societe ?? ""}${x.preuve}`, `${y.societe ?? ""}${y.preuve}`));
}

/** The addresses layer of one name, with the control resolver's answer when it was asked. */
export function coucheAdresses(
  m: MesureNom,
  controle: { resolveur: string; mesure: MesureNom } | null,
  perimetre: Perimetre,
  contexte: ContexteV1,
  heure: string,
): CoucheAdresses {
  const c = classer(
    observationDe(m, "knot", heure),
    controle === null ? null : observationDe(controle.mesure, controle.resolveur, heure),
    perimetre,
    contexte,
  );
  const reseaux = new Map<string, Reseau>();
  for (const adresse of [...m.a, ...m.aaaa].map((x) => x.adresse)) {
    // Only IPtoASN's AS and range are kept; RIS never gives a value (brief F.3), only its level (schema 4).
    const p = plageDe(adresse, contexte);
    const niveau = (contexte.coucheReseau ?? coucheReseau)(adresse, contexte.iptoasn, contexte.ris).niveau;
    for (const as of p ? [p.as] : []) {
      const cle = `${as} ${p?.plage ?? ""}`;
      const deja = reseaux.get(cle);
      if (deja === undefined) {
        reseaux.set(cle, {
          as,
          plage: p?.plage ?? null,
          descriptionAs: p?.description ?? null,
          paysEnregistrement: contexte.paysAs.get(as) ?? null,
          niveau,
        });
      } else deja.niveau = niveauMin(deja.niveau, niveau);
    }
  }
  return {
    etat: m.etat,
    cname: m.cname,
    dnssec: m.ad,
    reseaux: [...reseaux.values()].sort((x, y) => x.as - y.as || parTexte(x.plage ?? "", y.plage ?? "")),
    cdn: c.cdn ? { id: c.cdn.id, methode: c.cdn.methode, niveau: c.cdn.niveau } : null,
    exploitants: exploitants(c),
    // One family of addresses unknown (its question failed while the other answered): the facts that came stay, but
    // no conclusion is drawn on the name's hosting (methode § 7).
    ...(m.echecFamille === undefined
      ? { categorie: c.categorie, horsUE: c.horsUE, niveau: c.niveau, raison: c.raison }
      : {
          categorie: "non déterminé" as const,
          horsUE: null,
          niveau: "non déterminé" as const,
          raison: "adresse-incomplete" as const,
        }),
    controle: c.controle,
  };
}

export type CoucheHotes = {
  hotes: { hote: string; couche: CoucheAdresses }[];
  /**
   * The hosts whose address question failed (they did not answer): they are left out of the verdict and never count as
   * « undetermined » (D.2 of chantier 4, method 0.4: a name that does not answer is « does not answer », counted apart).
   * They stay in `hotes`, each with its state, so that the page says it.
   */
  muets: string[];
  categorie: Categorie;
  /** At least one host depends on a company whose own seat, or whose ultimate parent's, is outside the EU (C2-4); null
   * when undetermined. */
  horsUE: boolean | null;
  niveau: Niveau;
  /**
   * Why the layer is « non déterminé »: the reason of the hosts that stay undetermined, a network without a company
   * first; null when it is determined, and when every host stayed silent (counted apart, not undetermined).
   */
  raison: Raison | null;
};

const ORDRE: Categorie[] = ["France", "UE hors France", "Europe hors UE", "hors d'Europe"];

/** The order in which the reasons of several hosts give the reason of their layer: the hardest to cure first. */
const PRIORITE_RAISONS: readonly Raison[] = [
  "exploitant-inconnu",
  "mere-non-trouvee",
  "adresse-incomplete",
  "desaccord",
  "sans-adresse",
  "sources-insuffisantes",
];
const parPriorite = (raisons: readonly (Raison | null)[]): Raison | null =>
  PRIORITE_RAISONS.find((r) => raisons.includes(r)) ?? null;

/**
 * A layer determined (outside the EU or not) but with an undetermined level: the reason its hosts give (a
 * disagreement…), read among the hosts that carry the verdict, whatever their order. A layer determined outside the EU
 * whose category stays undetermined (the farther seat unknown) gives the reason of its hosts that stay undetermined.
 */
function raisonDuNiveau(
  niveau: Niveau,
  hotes: readonly { couche: CoucheAdresses }[],
  categorieIndeterminee: boolean,
): Raison | null {
  if (niveau === "non déterminé") {
    return (
      parPriorite(hotes.filter((h) => h.couche.niveau === "non déterminé").map((h) => h.couche.raison)) ??
      "sources-insuffisantes"
    );
  }
  return categorieIndeterminee
    ? (parPriorite(hotes.map((h) => (h.couche.categorie === "non déterminé" ? h.couche.raison : null))) ??
        "mere-non-trouvee")
    : null;
}

/** A domain's name servers or mail exchangers: each host classified, then the farthest category wins (methode § 6). */
export function coucheHotes(
  hotes: readonly string[],
  mesures: ReadonlyMap<string, MesureNom>,
  controles: ReadonlyMap<string, { resolveur: string; mesure: MesureNom }>,
  perimetre: Perimetre,
  contexte: ContexteV1,
  heure: string,
  /**
   * How one host's addresses are read: with its control of the day, by default; the day's state also lets a host carry
   * an agreement, as a web name does (B.6).
   */
  lire: (hote: string, m: MesureNom) => CoucheAdresses = (hote, m) =>
    coucheAdresses(m, controles.get(hote) ?? null, perimetre, contexte, heure),
): CoucheHotes {
  const liste = hotes.flatMap((hote) => {
    const m = mesures.get(hote);
    return m === undefined ? [] : [{ hote, couche: lire(hote, m) }];
  });
  // A host that did not answer says nothing of the domain's dependencies: the verdict reads the hosts that answered.
  const muets = liste.filter((h) => h.couche.etat === "echec").map((h) => h.hote);
  const repondants = liste.filter((h) => h.couche.etat !== "echec");
  const determines = repondants.filter((h) => h.couche.categorie !== "non déterminé");
  const horsUE = repondants.filter((h) => h.couche.horsUE === true);
  const categorie =
    determines.length === 0
      ? "non déterminé"
      : determines.map((h) => h.couche.categorie).reduce((a, b) => (ORDRE.indexOf(a) >= ORDRE.indexOf(b) ? a : b));
  if (horsUE.length > 0) {
    const niveau = horsUE.some((h) => h.couche.niveau === "confirmé")
      ? "confirmé"
      : horsUE.some((h) => h.couche.niveau === "probable")
        ? "probable"
        : "non déterminé";
    // As for a site (classement.ts): outside the EU by a company whose farther seat is not known, the farthest category
    // is not known either, never « France » beside a French host.
    const connue = HORS_UE.has(categorie) ? categorie : "non déterminé";
    return {
      hotes: liste,
      muets,
      categorie: connue,
      horsUE: true,
      niveau,
      raison: raisonDuNiveau(niveau, horsUE, connue === "non déterminé"),
    };
  }
  if (repondants.length > 0 && repondants.every((h) => h.couche.horsUE === false)) {
    const niveau = niveauMin(...repondants.map((h) => h.couche.niveau));
    return {
      hotes: liste,
      muets,
      categorie,
      horsUE: false,
      niveau,
      raison: raisonDuNiveau(niveau, repondants, false),
    };
  }
  // Undetermined: the reason of the hosts that answered and stayed undetermined (a network without a company first, then
  // a company whose parent was not found); « sans-adresse » when no host was measured at all; « hotes-muets » when all are silent (counted apart).
  // A host that answered without an address (« no such name », « no data ») is an undetermined host with no address to
  // read: « sans-adresse ».
  const raisons = repondants.flatMap((h) =>
    h.couche.horsUE === null ? [h.couche.raison ?? (h.couche.etat === "ok" ? null : ("sans-adresse" as const))] : [],
  );
  const raison: Raison | null =
    liste.length === 0
      ? "sans-adresse"
      : repondants.length === 0
        ? "hotes-muets"
        : (parPriorite(raisons) ?? "sources-insuffisantes");
  return { hotes: liste, muets, categorie, horsUE: null, niveau: "non déterminé", raison };
}

export type CoucheSpf = {
  /** « echec » when the record or one of its lookups failed: the list of senders is then incomplete. */
  statut: ResultatSpf["statut"];
  inclus: string[];
  /**
   * The AS numbers of the networks allowed to send mail (« probable »: one source), the first 50 by number. Their
   * descriptions live in index/as.json only when the company is known (a description may name a person).
   */
  reseaux: { as: number }[];
  /** How many AS the record allows in all. */
  reseauxTotal: number;
  /** Terms that depend on the sender (macros, exists, ptr), never evaluated: the list is then incomplete. */
  nonEvalues: number;
};

/** The SPF record's networks, reduced to their AS (the first address of each network); a bad network is skipped. */
export function coucheSpf(r: ResultatSpf, contexte: ContexteV1): CoucheSpf {
  const parAs = new Set<number>();
  for (const { reseau } of r.reseaux) {
    try {
      const adresse = reseau.split("/")[0] ?? "";
      const ligne = adresse === "" ? null : contexte.iptoasn.chercher(adresse);
      if (ligne) parAs.add(ligne.asn);
    } catch {
      // A network that is not an address (written by the domain itself) is skipped, never fatal.
    }
  }
  return {
    statut: r.statut,
    inclus: [...r.inclus].sort(),
    reseaux: [...parAs]
      .sort((x, y) => x - y)
      .slice(0, 50)
      .map((as) => ({ as })),
    reseauxTotal: parAs.size,
    nonEvalues: r.nonEvalues.length,
  };
}
