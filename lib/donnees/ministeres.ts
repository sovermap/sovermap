// The ministries' pages: the list of the ministries to which the DILA's Référentiel links measured sites, and
// each ministry's page, its domains grouped by the company that serves their web name. From the day's index
// (index/ministeres.json, checked here) and each domain's records. Pure.
import { typographie } from "@/lib/typographie";
import { MINISTERES_CONNUS, MINISTERES_REMPLACES } from "./ministeres-connus";
import type { Categorie, IndexSocietes } from "./radiographie";

export type Ministere = { id: string; nom: string; slug: string; domaines: string[] };

/**
 * Whether an entry of the list is a ministry by its official name (« Ministère … »). The list holds the highest
 * « administrations centrales » of the DILA's Référentiel, and a few have no ministry above them (the SGDSN, the CNCT,
 * the Médiation du crédit aux entreprises, at day 8): their page calls them what they are (on the real data).
 */
export function estUnMinistere(nom: string): boolean {
  return /^Ministère\b/.test(nom);
}

/**
 * A ministry's short name, for a narrow header: the official name without « Ministère de la », « Ministère des »,
 * « Ministère de l’ », « Ministère du » or « Ministère de », cut at its first comma, its « et des » made « et » (« Ministère de la Transition
 * écologique, de la Biodiversité… » gives « Transition écologique »). A name that does not start so (« Premier
 * ministre ») stays whole. The official name stays where the page names the ministry in full.
 */
export function nomCourt(nom: string): string {
  const reste = nom.replace(/^Ministère (?:de la |de l['’]|des |du |de )/u, "");
  if (reste === nom) return nom;
  const premier = (reste.split(",")[0] ?? reste).replace(/ et (?:des |du |de la |de l['’]|de )/u, " et ").trim();
  return premier === "" ? nom : premier.charAt(0).toLocaleUpperCase("fr") + premier.slice(1);
}

/**
 * A ministry's usual name, for a title that must stay short: the official name up to its first comma (« Ministère de la
 * Transition écologique »). The official name stays where the page names the ministry in full.
 */
export const nomUsuel = (nom: string): string => (nom.split(",")[0] ?? nom).trim();

/**
 * A ministry's official name in three pieces, for a list where they all begin alike: its first words (« Ministère de l' »),
 * its usual name, and what follows the first comma.
 */
export function nomEnMorceaux(nom: string): { avant: string; usuel: string; suite: string } {
  const avant = /^Ministère (?:de la |de l['’]|des |du |de )/u.exec(nom)?.[0] ?? "";
  const virgule = nom.indexOf(",");
  const fin = virgule < 0 ? nom.length : virgule;
  return { avant, usuel: nom.slice(avant.length, fin), suite: nom.slice(fin) };
}

/** A ministry's address: its name without accents, apostrophes or spaces (« ministere-de-la-culture »), 90 characters. */
export function slugMinistere(nom: string): string {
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

/** index/ministeres.json, checked entry by entry; two ministries whose names give the same address keep their ids. */
export function lireMinisteres(valeur: unknown): Ministere[] | null {
  if (typeof valeur !== "object" || valeur === null || Array.isArray(valeur)) return null;
  const liste: Ministere[] = [];
  for (const [id, brut] of Object.entries(valeur as Record<string, unknown>)) {
    if (!/^[0-9a-f-]{36}$/.test(id) || typeof brut !== "object" || brut === null) continue;
    const o = brut as Record<string, unknown>;
    const nom = typeof o["nom"] === "string" && o["nom"].trim() !== "" ? o["nom"].trim().slice(0, 200) : null;
    if (nom === null || !Array.isArray(o["domaines"])) continue;
    const domaines = (o["domaines"] as unknown[])
      .filter((d): d is string => typeof d === "string" && d.length <= 253 && /^[a-z0-9_.-]+$/.test(d))
      .slice(0, 5000);
    liste.push({ id, nom: typographie(nom), slug: slugMinistere(nom), domaines });
  }
  const vus = new Map<string, number>();
  for (const m of liste) vus.set(m.slug, (vus.get(m.slug) ?? 0) + 1);
  // Two names that give one address: each keeps the end of its id, within the 100 characters of an address.
  for (const m of liste) {
    if ((vus.get(m.slug) ?? 0) > 1) m.slug = `${m.slug.slice(0, 87).replace(/-+$/, "")}-${m.id.slice(-12)}`;
  }
  const ordre = new Intl.Collator("fr", { sensitivity: "base", numeric: true });
  return liste.sort((a, b) => ordre.compare(a.nom, b.nom));
}

/**
 * The addresses that lead to a ministry of the day's list: those it had under an earlier name, and those of a ministry it
 * replaced; never one that a page of the day holds.
 */
export function anciennesAdresses(
  liste: readonly Ministere[],
  remplaces: ReadonlyMap<string, string | null> = MINISTERES_REMPLACES,
): Map<string, string> {
  const prises = new Set(liste.map((m) => m.slug));
  const parId = new Map(liste.map((m) => [m.id, m.slug]));
  const adresses = new Map<string, string>();
  for (const [id, noms] of MINISTERES_CONNUS) {
    const vers = parId.get(id) ?? parId.get(remplaces.get(id) ?? "");
    if (vers === undefined) continue;
    for (const slug of noms.map(slugMinistere)) if (!prises.has(slug)) adresses.set(slug, vers);
  }
  return adresses;
}

/** A domain as a ministry's page shows it: the company that serves its web name, the category of that company's seat. */
export type DomaineServi = {
  domaine: string;
  societe: string | null;
  categorie: Categorie;
  motif?: Motif | null;
  /** The two measures of the day do not name the same operator: it is not settled. */
  desaccord?: true;
};
/** Why a domain has no category, said apart in the words of the Radiographie. */
export type Motif = "mere-non-trouvee" | "exploitant-inconnu" | "ne-repond-pas";
export type Ligne = Categorie | Motif;
export type Groupe = {
  societe: string | null;
  nom: string | null;
  categorie: Categorie;
  domaines: string[];
  /** No known operator because none of its sites answered that day: another thing than an unknown operator. */
  muets?: boolean;
};

/**
 * The domains grouped by the company that serves their web name (the one that delivers it when a CDN does, otherwise
 * the one that hosts it), groups in alphabetical order of the companies' names, the domains of no known company last.
 */
export function groupesDe(domaines: readonly DomaineServi[], societes: IndexSocietes): Groupe[] {
  const parSociete = new Map<string | null, Groupe>();
  const sansSociete: DomaineServi[] = [];
  for (const d of domaines) {
    const cle = d.societe !== null && societes.has(d.societe) ? d.societe : null;
    const g = parSociete.get(cle) ?? {
      societe: cle,
      nom: cle === null ? null : (societes.get(cle)?.nom ?? null),
      categorie: cle === null ? "non déterminé" : (societes.get(cle)?.categorie ?? d.categorie),
      domaines: [],
    };
    g.domaines.push(d.domaine);
    parSociete.set(cle, g);
    if (cle === null) sansSociete.push(d);
  }
  const inconnu = parSociete.get(null);
  if (inconnu !== undefined && sansSociete.every((d) => d.motif === "ne-repond-pas")) inconnu.muets = true;
  const ordre = new Intl.Collator("fr", { sensitivity: "base", numeric: true });
  return [...parSociete.values()]
    .map((g) => ({ ...g, domaines: [...g.domaines].sort() }))
    .sort((a, b) => (a.nom === null ? 1 : b.nom === null ? -1 : ordre.compare(a.nom, b.nom)));
}

/** A row of « who serves its sites »: one operator, its seat and its number of sites. */
export type Rang = {
  societe: string | null;
  nom: string | null;
  categorie: Categorie;
  sites: number;
  muets?: boolean;
};

/** How many operators the table names before it adds the others up in one line. */
export const RANGS_MONTRES = 10;

/**
 * The operators from the one that serves the most sites to the one that serves the fewest (ties in alphabetical order,
 * the sites of no known operator after the named ones of the same size). Past ten, the others are added up; a single
 * operator is never hidden behind a line that says « 1 other ».
 */
export function rangsDesExploitants(groupes: readonly Groupe[]): {
  montres: Rang[];
  reste: { exploitants: number; sites: number };
} {
  const ordre = new Intl.Collator("fr", { sensitivity: "base", numeric: true });
  const tous = groupes
    .map((g): Rang => ({
      societe: g.societe,
      nom: g.nom,
      categorie: g.categorie,
      sites: g.domaines.length,
      ...(g.muets === true ? { muets: true } : {}),
    }))
    .sort((a, b) => b.sites - a.sites || (a.nom === null ? 1 : b.nom === null ? -1 : ordre.compare(a.nom, b.nom)));
  const coupe = tous.length <= RANGS_MONTRES + 1 ? tous.length : RANGS_MONTRES;
  const reste = tous.slice(coupe);
  return {
    montres: tous.slice(0, coupe),
    reste: { exploitants: reste.length, sites: reste.reduce((s, r) => s + r.sites, 0) },
  };
}

/** A line's words, from those the Radiographie and the territories already use. */
export function libelleLigne(
  ligne: Ligne,
  mots: {
    categories: Readonly<Record<Categorie, string>>;
    raisons: Readonly<Record<"mere-non-trouvee" | "exploitant-inconnu", string>>;
    neRepondPas: string;
  },
): string {
  const nom =
    ligne === "ne-repond-pas"
      ? mots.neRepondPas
      : ligne === "mere-non-trouvee" || ligne === "exploitant-inconnu"
        ? mots.raisons[ligne]
        : mots.categories[ligne];
  return nom.charAt(0).toUpperCase() + nom.slice(1);
}

/** The lines of a ministry's split, in the method's order: the four categories of seat, then why the others have none. */
export const LIGNES: readonly Ligne[] = [
  "France",
  "UE hors France",
  "Europe hors UE",
  "hors d'Europe",
  "mere-non-trouvee",
  "exploitant-inconnu",
  "non déterminé",
  "ne-repond-pas",
];

/** How many domains fall on each line: the four categories always, the others only when they hold some. */
export function parCategorie(domaines: readonly DomaineServi[]): [Ligne, number][] {
  return LIGNES.map((ligne, rang): [Ligne, number, number] => [
    ligne,
    domaines.filter((d) => (d.motif ?? d.categorie) === ligne).length,
    rang,
  ]).flatMap(([ligne, n, rang]) => (rang < 4 || n > 0 ? [[ligne, n] as [Ligne, number]] : []));
}

/** The columns of the ministries' table after its total, in their order. */
export const PARTS = ["horsUE", "france", "resteUE", "inconnu", "sansReponse"] as const;
export type Part = (typeof PARTS)[number];

const PART_DE: Readonly<Record<Ligne, Part>> = {
  France: "france",
  "UE hors France": "resteUE",
  "Europe hors UE": "horsUE",
  "hors d'Europe": "horsUE",
  "mere-non-trouvee": "inconnu",
  "exploitant-inconnu": "inconnu",
  "non déterminé": "inconnu",
  "ne-repond-pas": "sansReponse",
};

/** The split of a ministry's page (parCategorie), its lines added up into the columns of the ministries' table. */
export function parPart(domaines: readonly DomaineServi[]): Record<Part, number> {
  const parts: Record<Part, number> = { horsUE: 0, france: 0, resteUE: 0, inconnu: 0, sansReponse: 0 };
  for (const [ligne, n] of parCategorie(domaines)) parts[PART_DE[ligne]] += n;
  return parts;
}
