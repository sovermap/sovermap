// The Radiographie of a domain (D.2; spec R2, R3, R5): what its page shows, assembled from the day's records (checked
// against their schemas by lib/donnees/fiches.ts), the day's indexes (checked here, at the border: they are outside
// inputs too) and two referentials of the repository (the countries' names, the CDN's names). Pure: the page
// reads the files, this module assembles them.
import type { EnregistrementDomaine, EnregistrementNom, Hote } from "@/pipeline/publication";
import { categorie } from "@/pipeline/societes";
import type { Raison } from "@/pipeline/types";
import cdn from "@/referentiels/cdn.json";
import pays from "@/referentiels/pays.json";
import type { Langue } from "@/lib/i18n/langue";
import { typographie } from "@/lib/typographie";
import type { EtatPublie } from "./lecture";
import { type Nature, natureDe } from "./nature";

export type Niveau = "confirmé" | "probable" | "non déterminé";
export type Categorie = "France" | "UE hors France" | "Europe hors UE" | "hors d'Europe" | "non déterminé";

/** A company of the day's index (index/exploitants.json). `mere` is its ultimate parent's key: itself at the top. */
export type Maillon = { cle: string; nom: string; pays: string };
export type SocieteIndex = {
  nom: string;
  pays: string;
  mere: string | null;
  paysMere: string | null;
  /**
   * The seat that gives the category and the thread, published by the collection (before method 0.3: the parent's);
   * null when it is not established (the parent unknown), though the category may be known.
   */
  paysRetenu: string | null;
  categorie: Categorie;
  /** The companies above it, from its direct parent up (published from 23/11/2026; none before). */
  maillons: Maillon[];
  /** Who controls the top of its chain, as the referential writes it (published from 23/11/2026; null before). */
  controle: string | null;
  /** The day its parent was searched for without result (« maison mère non trouvée au JJ/MM »); null when none is written. */
  mereCherchee: string | null;
  /** How many registered domains it serves that day. */
  domaines: number;
};
export type IndexSocietes = ReadonlyMap<string, SocieteIndex>;
/** What the day's index publishes of an AS (index/as.json): its holder only for the AS of the referentials' companies. */
export type IndexAs = ReadonlyMap<number, { titulaire: string | null; pays: string | null }>;
/** The ministries of the day's index (index/ministeres.json): their names, by the Référentiel's identifier. */
export type IndexMinisteres = ReadonlyMap<string, string>;

const CATEGORIES: readonly Categorie[] = [
  "France",
  "UE hors France",
  "Europe hors UE",
  "hors d'Europe",
  "non déterminé",
];
/** What the accent of the site means: a seat outside the European Union. */
export const estHorsUE = (c: string): boolean => c === "hors d'Europe" || c === "Europe hors UE";
const NIVEAUX: readonly Niveau[] = ["confirmé", "probable", "non déterminé"];
const objet = (v: unknown): Record<string, unknown> | null =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const texte = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.trim() !== "" && v.length <= max ? v.trim() : null;
/** The longest statement of control the page reads, in characters (tests/controles-detail.test.ts holds the referential to it). */
export const LONGUEUR_MAX_CONTROLE = 600;
const codePays = (v: unknown): string | null => (typeof v === "string" && /^[A-Z]{2}$/.test(v) ? v : null);
const jourIso = (v: unknown): string | null => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

/** index/exploitants.json, checked entry by entry: an entry that is not one is left out. */
export function lireIndexSocietes(valeur: unknown): IndexSocietes | null {
  const o = objet(valeur);
  if (o === null) return null;
  const index = new Map<string, SocieteIndex>();
  for (const [cle, brut] of Object.entries(o)) {
    const e = objet(brut);
    if (e === null || !/^[a-z0-9-]{1,100}$/.test(cle)) continue;
    const lu = texte(e["nom"], 200);
    const nom = lu === null ? null : typographie(lu);
    const paysSociete = codePays(e["pays"]);
    const categorie = CATEGORIES.find((c) => c === e["categorie"]);
    const mere = e["mere"] === null ? null : texte(e["mere"], 100);
    if (nom === null || paysSociete === null || categorie === undefined) continue;
    const maillons = (Array.isArray(e["maillons"]) ? (e["maillons"] as unknown[]) : []).slice(0, 10).flatMap((m) => {
      const o = objet(m);
      const cleMaillon = texte(o?.["cle"], 100);
      const nomMaillon = texte(o?.["nom"], 200);
      const paysMaillon = codePays(o?.["pays"]);
      return cleMaillon === null || nomMaillon === null || paysMaillon === null
        ? []
        : [{ cle: cleMaillon, nom: typographie(nomMaillon), pays: paysMaillon }];
    });
    const domaines = e["domaines"];
    index.set(cle, {
      nom,
      pays: paysSociete,
      mere,
      paysMere: codePays(e["paysMere"]),
      paysRetenu: "paysRetenu" in e ? codePays(e["paysRetenu"]) : codePays(e["paysMere"]),
      categorie,
      maillons,
      // The longest statement of the referential is 343 characters: 300 hid three of them from their pages.
      controle: texte(e["controle"], LONGUEUR_MAX_CONTROLE),
      mereCherchee: jourIso(e["mereCherchee"]),
      domaines: typeof domaines === "number" && Number.isSafeInteger(domaines) && domaines >= 0 ? domaines : 0,
    });
  }
  return index;
}

/** index/as.json, checked entry by entry. */
export function lireIndexAs(valeur: unknown): IndexAs | null {
  const o = objet(valeur);
  if (o === null) return null;
  const index = new Map<number, { titulaire: string | null; pays: string | null }>();
  for (const [cle, brut] of Object.entries(o)) {
    const e = objet(brut);
    if (e === null || !/^\d{1,10}$/.test(cle)) continue;
    index.set(Number(cle), { titulaire: texte(e["titulaire"], 200), pays: codePays(e["paysEnregistrement"]) });
  }
  return index;
}

/** index/ministeres.json, checked entry by entry. */
export function lireIndexMinisteres(valeur: unknown): IndexMinisteres | null {
  const o = objet(valeur);
  if (o === null) return null;
  const index = new Map<string, string>();
  for (const [cle, brut] of Object.entries(o)) {
    const nom = texte(objet(brut)?.["nom"], 200);
    if (nom !== null && /^[0-9a-f-]{36}$/.test(cle)) index.set(cle, typographie(nom));
  }
  return index;
}

const NOMS_PAYS: Readonly<Record<Langue, ReadonlyMap<string, string>>> = {
  fr: new Map(pays.pays.map((p) => [p.a2, p.fr])),
  en: new Map(pays.pays.map((p) => [p.a2, p.en])),
};
/**
 * A country's name in a language (French, or English: plan K), from its ISO code; null for a code that is not a
 * country's (« EU » in a registry).
 */
export const nomPays = (code: string | null, langue: Langue = "fr"): string | null =>
  code === null ? null : (NOMS_PAYS[langue].get(code) ?? null);
const NOMS_CDN = new Map<string, string>(cdn.fournisseurs.map((f) => [f.id, f.nom]));

/**
 * The ultimate parent: its name is null when the day's index does not publish it (before 23/11/2026); its nature is that
 * of a public body or a foundation, which controls a company and is never called its « maison mère ».
 */
export type MereVue =
  { cle: string; nom: string | null; pays: string | null; page: boolean; nature: Nature | null } | "sommet" | null;
export type SocieteVue = {
  cle: string;
  nom: string;
  pays: string;
  paysRetenu: string | null;
  mere: MereVue;
  /** Its nature, when it is a public body or an association that nobody owns. */
  nature: Nature | null;
  categorie: Categorie;
  maillons: Maillon[];
  /** The day its parent was searched for without result; null when none is written. */
  mereCherchee: string | null;
};
export type ExploitantVu = {
  role: "hébergé par" | "diffusé par";
  societe: SocieteVue | null;
  preuve: string;
  /** How well the whole chain is proven, up to the parent's headquarters. */
  niveau: Niveau;
  /** The same for the operator and its own headquarters, whatever stands above it. */
  niveauSociete: Niveau;
};
export type HoteVu = {
  hote: string;
  etat: string;
  as: number[];
  exploitants: ExploitantVu[];
  categorie: Categorie;
  niveau: Niveau;
};
export type Provenance = { source: "dinum" | "dila" | "sig" | "mesr" | "domaine"; date: string | null };

export type Radiographie = {
  domaine: string;
  nomWeb: string;
  perimetre: "État" | "hors État";
  raisons: string[];
  ministeres: string[];
  /** Other measured names of the domain, besides its web name. */
  autresNoms: number;
  /** The web name's measure; null when the day's state does not publish its record. */
  web: {
    provenances: Provenance[];
    etat: EnregistrementNom["etat"];
    echec: { code: string; confirmePar: string | null } | null;
    cname: string[];
    dnssec: boolean;
    familleEnEchec: "A" | "AAAA" | null;
    reseaux: { as: number; plage: string | null; titulaire: string | null; pays: string | null }[];
    cdn: { id: string; nom: string; methode: string } | null;
    exploitants: ExploitantVu[];
    categorie: Categorie;
    /** The collection's verdict (rule C2-4): a company serving it, or its ultimate parent, outside the EU. */
    horsUE: boolean | null;
    niveau: Niveau;
    controle: { resolveur: string; accord: boolean } | null;
    /** Why the verdict is « non déterminé »; null when determined, and in the records of earlier days. */
    raison: Raison | null;
    /** Its lists were shortened to stay within its size, or it could not be built that day (identity only). */
    partiel: boolean;
  } | null;
  serveurs: {
    ns: string[];
    hotes: HoteVu[];
    categorie: Categorie;
    niveau: Niveau;
    raison: Raison | null;
    dnssec: boolean | null;
  };
  messagerie: {
    etat: string;
    mx: { preference: number; hote: string }[];
    hotes: HoteVu[];
    categorie: Categorie;
    niveau: Niveau;
    raison: Raison | null;
  };
};

/** The sources the layers cite, with their dates and versions, from etat.json (a missing or odd field gives null). */
export type SourcesRadiographie = {
  /** The day of the collection. */
  collecte: string;
  /** The dates of the official list's copies. */
  listes: string[];
  /**
   * The day of the DILA's Référentiel the collection read (its file, in etat.json's versions): a name's provenance
   * « dila » no longer carries it (method 0.2.4).
   */
  dila: string | null;
  /** When IPtoASN's copy was surveyed, and the day's RIS. */
  iptoasn: string | null;
  ris: string | null;
  /** Versions of the referentials (AS → company, companies, CDN). */
  referentiels: { as: string | null; societes: string | null; cdn: string | null };
};

export function sourcesDe(etat: EtatPublie): SourcesRadiographie {
  const regles = objet(objet(etat.brut["versions"])?.["regles"]);
  const sources = Array.isArray(etat.brut["sources"]) ? (etat.brut["sources"] as unknown[]).slice(0, 50) : [];
  const dateDe = (id: string): string | null => {
    const d = texte(sources.map(objet).find((s) => s?.["id"] === id)?.["date"], 40);
    return d !== null && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : null;
  };
  const version = (cle: string): string | null => {
    const v = regles?.[cle];
    return typeof v === "string" && /^\d{1,3}(\.\d{1,3}){1,2}$/.test(v) ? v : null;
  };
  const listes = regles?.["listes"];
  const dila = /(\d{4})(\d{2})(\d{2})\.json$/.exec(texte(objet(etat.brut["versions"])?.["dila"], 200) ?? "");
  return {
    collecte: etat.date,
    listes: (Array.isArray(listes) ? (listes as unknown[]) : [])
      .filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))
      .slice(0, 10),
    dila: dila === null ? null : `${dila[1]}-${dila[2]}-${dila[3]}`,
    iptoasn: dateDe("iptoasn"),
    ris: dateDe("ris-ipv4"),
    referentiels: { as: version("as"), societes: version("societes"), cdn: version("cdn") },
  };
}

/** A company as the page names it: its name, country and ultimate parent (« sommet »: it is the top of its chain). */
export function societeVue(cle: string | null, societes: IndexSocietes): SocieteVue | null {
  if (cle === null) return null;
  const s = societes.get(cle);
  if (s === undefined) return null;
  const sommet = s.maillons.at(-1);
  const nomMere = sommet?.cle === s.mere ? sommet.nom : (societes.get(s.mere ?? "")?.nom ?? null);
  // The statement of control is the head's of the chain: the company's own only when it is that head.
  const nature = natureDe(s.controle);
  // The parent has a page only when the day's index lists it (a company that serves sites itself).
  const mere: MereVue =
    s.mere === null
      ? null
      : s.mere === cle
        ? "sommet"
        : { cle: s.mere, nom: nomMere, pays: s.paysMere, page: societes.has(s.mere), nature };
  return {
    cle,
    nom: s.nom,
    pays: s.pays,
    paysRetenu: s.paysRetenu,
    mere,
    nature: mere === "sommet" ? nature : null,
    categorie: s.categorie,
    maillons: s.maillons,
    mereCherchee: s.mereCherchee,
  };
}

/**
 * The parent's country, when it and not the company's own seat gives the category (rule C2-4): a company of France filed
 * « UE hors France » for its parent in the Netherlands. Null otherwise.
 */
export const paysMereQuiClasse = (s: Pick<SocieteVue, "pays" | "paysRetenu">): string | null =>
  s.paysRetenu !== null && categorie(s.paysRetenu) !== categorie(s.pays) ? s.paysRetenu : null;

const niveauDe = (v: string): Niveau => NIVEAUX.find((n) => n === v) ?? "non déterminé";
const categorieDe = (v: string): Categorie => CATEGORIES.find((c) => c === v) ?? "non déterminé";

function exploitantsVus(liste: EnregistrementNom["exploitants"], societes: IndexSocietes): ExploitantVu[] {
  return liste.map((e) => ({
    role: e.role === "diffusé par" ? "diffusé par" : "hébergé par",
    societe: societeVue(e.societe, societes),
    preuve: e.preuve,
    niveau: niveauDe(e.niveau),
    niveauSociete: niveauDe(e.niveauSociete),
  }));
}

function hotesVus(hotes: readonly Hote[], societes: IndexSocietes): HoteVu[] {
  return hotes.map((h) => ({
    hote: h.hote,
    etat: h.etat,
    as: h.as,
    exploitants: exploitantsVus(h.exploitants, societes),
    categorie: categorieDe(h.categorie),
    niveau: niveauDe(h.niveau),
  }));
}

/** A provenance of the list (« dinum:2024-12-11 », « dila:<file> », « sig:2026-11-01 », « domaine »), read. */
export function provenanceDe(brute: string): Provenance | null {
  const [source = "", reste = ""] = brute.split(/:(.*)/s);
  if (source === "domaine") return { source, date: null };
  if (source !== "dinum" && source !== "dila" && source !== "sig" && source !== "mesr") return null;
  const date = /(\d{4})-?(\d{2})-?(\d{2})/.exec(reste);
  return { source, date: date === null ? null : `${date[1]}-${date[2]}-${date[3]}` };
}

/** The Radiographie of a domain, from its record, its web name's record (or null) and the day's indexes. */
export function radiographieDe(
  domaine: EnregistrementDomaine,
  web: EnregistrementNom | null,
  index: { societes: IndexSocietes; as: IndexAs; ministeres: IndexMinisteres },
): Radiographie {
  return {
    domaine: domaine.domaine,
    nomWeb: domaine.nomWeb,
    perimetre: domaine.perimetre,
    raisons: domaine.raisons,
    ministeres: domaine.ministeres.map((m) => index.ministeres.get(m) ?? m),
    autresNoms: Math.max(0, domaine.noms - 1),
    web:
      web === null
        ? null
        : {
            provenances: web.provenances.flatMap((p) => provenanceDe(p) ?? []),
            etat: web.etat,
            echec: web.echec,
            cname: web.cname,
            dnssec: web.dnssec,
            familleEnEchec: web.familleEnEchec,
            reseaux: web.reseaux.map((r) => ({
              as: r.as,
              plage: r.plage,
              titulaire: index.as.get(r.as)?.titulaire ?? null,
              pays: index.as.get(r.as)?.pays ?? null,
            })),
            cdn: web.cdn === null ? null : { ...web.cdn, nom: NOMS_CDN.get(web.cdn.id) ?? web.cdn.id },
            exploitants: exploitantsVus(web.exploitants, index.societes),
            categorie: categorieDe(web.categorie),
            horsUE: web.horsUE === true ? true : web.horsUE === false ? false : null,
            niveau: niveauDe(web.niveau),
            controle: web.controle,
            raison: web.raison ?? null,
            partiel: web.tronque === true || web.reduit === true,
          },
    serveurs: {
      ns: domaine.zone.ns,
      hotes: hotesVus(domaine.serveursDeNoms.hotes, index.societes),
      categorie: categorieDe(domaine.serveursDeNoms.categorie),
      niveau: niveauDe(domaine.serveursDeNoms.niveau),
      raison: domaine.serveursDeNoms.raison ?? null,
      dnssec: domaine.zone.ds,
    },
    messagerie: {
      etat: domaine.messagerie.etat,
      mx: domaine.messagerie.mx,
      hotes: hotesVus(domaine.messagerie.hotes, index.societes),
      categorie: categorieDe(domaine.messagerie.categorie),
      niveau: niveauDe(domaine.messagerie.niveau),
      raison: domaine.messagerie.raison ?? null,
    },
  };
}
