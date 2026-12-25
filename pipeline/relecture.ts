// What the weekly re-reading of the open registers does to the hand-kept tables (docs/sources.md, « Ce qui est relu chaque
// semaine »). The tables say who a company is, who owns it and which network it runs, each with its dated sources. A
// register can say something else after that day: the company is closed, the network has another holder, the parent is no
// longer the one declared. The weekly re-reading (scripts/relecture/) compares each record with what the tables expect and
// publishes its marks (relecture/sources.json, branch « donnees »); the collection and the replay apply them here.
//
// The rule is the same for every company (docs/methode.md, « Deux sources, et qui les produit »):
//   - « -<record> »      the record is closed, gone, or says something else: it is a source of nothing any more. The record of
//                        a network is what ties it to a company: without it, the network leaves the table;
//   - « -<record>:mere » the same, for the link to the parent only;
//   - « ~<record> »      a LEI that nobody has renewed: it stops counting where another producer remains, and never takes
//                        away the only source of a company;
//   - « +<use>:<producer>:<record> »
//                        a source of the written list (referentiels/relecture-sources.json) is good again: it counts where a
//                        second producer is missing.
// So a level can only fall, or come back to what a source read by hand had given. No mark creates a link, names a company
// or changes a country; a mark that concerns nothing in the tables does nothing.
import type { ReferentielCdn } from "./cdn";
import { jsonStable, sha256 } from "./publication";
import { MERE_INCONNUE, type ReferentielAs, type ReferentielSocietes, type Source } from "./societes";

/** The weekly file, in the branch « donnees »: its own folder, which the daily collection leaves alone. */
export const CHEMIN_RELECTURE = "relecture/sources.json";

/** The registers that a machine may read again, and how the address of a source names the record it cites. */
const ADRESSES = [
  { registre: "ripe", motif: /^https:\/\/rdap\.db\.ripe\.net\/autnum\/(\d{1,10})$/, avant: "as" },
  { registre: "ripe", motif: /^https:\/\/rdap\.db\.ripe\.net\/entity\/(ORG-[A-Za-z0-9]{1,12}-RIPE)$/, avant: "" },
  {
    registre: "sirene",
    motif: /^https:\/\/recherche-entreprises\.api\.gouv\.fr\/search\?q=(\d{9})(?:&[a-z=,&_]*)?$/,
    avant: "",
  },
  {
    registre: "sirene",
    motif: /^https:\/\/annuaire-entreprises\.data\.gouv\.fr\/entreprise\/(?:[a-z0-9-]+-)?(\d{9})$/,
    avant: "",
  },
  {
    registre: "gleif",
    motif:
      /^https:\/\/(?:api\.gleif\.org\/api\/v1\/lei-records\/|search\.gleif\.org\/#\/record\/)([A-Z0-9]{20})(?:\/[a-z-]*)?$/,
    avant: "",
  },
  {
    // The company's own page alone: its deposited accounts and its declarations are documents, that a person reads.
    registre: "companies-house",
    motif: /^https:\/\/find-and-update\.company-information\.service\.gov\.uk\/company\/([A-Z0-9]{8})$/,
    avant: "",
  },
  {
    registre: "colorado",
    motif: /^https:\/\/data\.colorado\.gov\/resource\/4ykn-tg5h\.json\?entityid=(\d{11})&/,
    avant: "",
  },
] as const;

export type Registre = (typeof ADRESSES)[number]["registre"];
export const REGISTRES: readonly Registre[] = [...new Set(ADRESSES.map((a) => a.registre))];

/** The record a source cites, as « register:number » (« ripe:as64496 »), or null when no machine reads that address. */
export function ficheDe(url: string): string | null {
  for (const { registre, motif, avant } of ADRESSES) {
    const numero = motif.exec(url)?.[1];
    if (numero !== undefined) return `${registre}:${avant}${numero.toLowerCase()}`;
  }
  return null;
}

const FICHE =
  "(?:ripe:as[1-9]\\d{0,9}|ripe:org-[a-z0-9]{1,12}-ripe|sirene:\\d{9}|gleif:[a-z0-9]{20}|companies-house:[a-z0-9]{8}|colorado:\\d{11})";
const LEI = "gleif:[a-z0-9]{20}";
/** A record's name, as this file and the published one write it. */
export const EST_FICHE = new RegExp(`^${FICHE}$`);
/** What a source that is good again counts for: « societe:<key> » or « as:<number> ». */
export const EST_USAGE = /^(?:societe:[a-z0-9-]{1,60}|as:[1-9]\d{0,9})$/;
const RETIREE = new RegExp(`^-(?:${FICHE}|${LEI}:mere)$`);
const ECHUE = new RegExp(`^~${LEI}$`);
const REVENUE = new RegExp(`^\\+(societe:[a-z0-9-]{1,60}|as:[1-9]\\d{0,9}):([a-z][a-z-]{1,29}):(${LEI})$`);

/** More marks than this in one state is a fault of the re-reading, not of the registers. */
export const MARQUES_AU_PLUS = 2000;

/** Whether a text is a mark of the weekly re-reading. */
export const estMarque = (v: unknown): v is string =>
  typeof v === "string" && (RETIREE.test(v) || ECHUE.test(v) || REVENUE.test(v));

/** The marks of a state's rules (etat.json, `versions.regles.relecture`): none when it says none, null when they do not read. */
export function marquesLues(valeur: unknown): string[] | null {
  if (valeur === undefined) return [];
  if (!Array.isArray(valeur) || valeur.length > MARQUES_AU_PLUS || !valeur.every(estMarque)) return null;
  return [...new Set(valeur)].sort();
}

/** The marks in force, and the day the registers were read. */
export type Relecture = { date: string; marques: string[] };

/**
 * The published file (CHEMIN_RELECTURE), once its own checksum is right: null when it does not read (the caller then keeps
 * the marks of the last published state: a damaged file changes no level).
 */
export function lireRelecture(texte: string): (Relecture & { corps: Record<string, unknown> }) | null {
  try {
    const { somme, ...corps } = JSON.parse(texte) as Record<string, unknown>;
    const { date, marques: brutes } = corps;
    const marques = brutes === undefined ? null : marquesLues(brutes);
    if (somme !== sha256(jsonStable(corps)) || marques === null) return null;
    return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? { date, marques, corps } : null;
  } catch {
    return null;
  }
}

/** A re-reading's file as it is written: canonical form, its checksum inside, one newline at the end. */
export const ecrireRelecture = (corps: Record<string, unknown>): string =>
  `${jsonStable({ ...corps, somme: sha256(jsonStable(corps)) })}\n`;

type Tables = { cdn: ReferentielCdn; societes: ReferentielSocietes; tableAs: ReferentielAs };

/**
 * The tables with the marks applied, and the marks that changed something in them (the ones the rules of the day say). The
 * tables given are never changed, and are given back as they are when no mark changes anything.
 * A company that loses the last source of its identity keeps its row, without any source: its level is then « non
 * déterminé », like that of everything it serves. A link to a parent that loses its last source is no longer known: the
 * parent is « not found » on the day of the reading, never named without a proof.
 */
export function avecRelecture<T extends Tables>(tables: T, relecture: Relecture): { tables: T; utiles: string[] } {
  const marques = new Set(relecture.marques);
  const revenues = new Map<string, { marque: string; source: Source }[]>();
  for (const marque of marques) {
    const [, usage = "", producteur = "", fiche = ""] = REVENUE.exec(marque) ?? [];
    if (usage === "" || !Object.hasOwn(tables.societes.producteurs, producteur)) continue;
    const lei = fiche.slice("gleif:".length).toUpperCase();
    const source: Source = {
      titre: `GLEIF : fiche du LEI ${lei}, de nouveau à jour`,
      url: `https://api.gleif.org/api/v1/lei-records/${lei}`,
      lu_le: relecture.date,
      producteur,
    };
    revenues.set(usage, [...(revenues.get(usage) ?? []), { marque, source }]);
  }
  const utiles = new Set<string>();
  /** The sources that still count, with those that count again for this use. */
  const garder = (sources: Source[], lien: boolean, usage?: string): Source[] => {
    const causes: string[] = [];
    const tiennent = sources.filter((s) => {
      const fiche = ficheDe(s.url);
      const cause = [`-${fiche}`, ...(lien ? [`-${fiche}:mere`] : [])].find((m) => marques.has(m));
      if (cause !== undefined) causes.push(cause);
      return cause === undefined;
    });
    // A LEI that nobody has renewed stops counting only where something else speaks: alone, it stays.
    const aJour = tiennent.filter((s) => !marques.has(`~${ficheDe(s.url)}`));
    const gardees = aJour.length > 0 ? aJour : tiennent;
    for (const s of tiennent) if (!gardees.includes(s)) causes.push(`~${ficheDe(s.url)}`);
    // A source that is good again counts where a second producer is missing: elsewhere it would change nothing.
    const producteurs = new Set(gardees.map((s) => s.producteur));
    const ajoutees =
      usage === undefined || producteurs.size >= 2
        ? []
        : (revenues.get(usage) ?? []).filter((a) => !producteurs.has(a.source.producteur));
    for (const marque of [...causes, ...ajoutees.map((a) => a.marque)]) utiles.add(marque);
    return causes.length + ajoutees.length === 0 ? sources : [...gardees, ...ajoutees.map((a) => a.source)];
  };
  const societes = Object.fromEntries(
    Object.entries(tables.societes.societes).map(([cle, s]) => {
      const sources = garder(s.sources, false, `societe:${cle}`);
      const sources_mere = garder(s.sources_mere, true);
      if (sources === s.sources && sources_mere === s.sources_mere) return [cle, s];
      const inconnue = s.sources_mere.length > 0 && sources_mere.length === 0;
      return [
        cle,
        {
          ...s,
          sources,
          sources_mere,
          ...(inconnue ? { mere: MERE_INCONNUE, mere_cherchee_le: relecture.date } : {}),
        },
      ];
    }),
  );
  const as = Object.fromEntries(
    Object.entries(tables.tableAs.as).flatMap(([asn, l]) => {
      const perdu = `-ripe:as${asn}`;
      if (marques.has(perdu)) {
        utiles.add(perdu);
        return [];
      }
      const sources = garder(l.sources, false, `as:${asn}`);
      return sources.length === 0 ? [] : [[asn, sources === l.sources ? l : { ...l, sources }]];
    }),
  );
  const fournisseurs = tables.cdn.fournisseurs.map((f) => {
    if (f.sources_societe === undefined) return f;
    const sources_societe = garder(f.sources_societe, false);
    return sources_societe === f.sources_societe ? f : { ...f, sources_societe };
  });
  if (utiles.size === 0) return { tables, utiles: [] };
  return {
    tables: {
      ...tables,
      cdn: { ...tables.cdn, fournisseurs },
      societes: { ...tables.societes, societes },
      tableAs: { ...tables.tableAs, as },
    },
    utiles: [...utiles].sort(),
  };
}
