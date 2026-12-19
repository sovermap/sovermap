// The figures of the Quality page: what etat.json publishes about the day's
// collection, checked at the border. A field that is missing or malformed gives null (the page says « non publié »),
// never an error, and every text is bounded: etat.json is an outside input.
import secnumcloud from "@/referentiels/secnumcloud.json";
import type { EtatPublie } from "./lecture";

export type SourceDuJour = {
  id: string;
  fiche: number | null;
  etat: string;
  date: string | null;
  ageJours: number | null;
};

export type Qualite = {
  date: string;
  /** Days published in a row, this one included. */
  jours: number;
  /** When the collection ended: the day it was published, and the age of the data. */
  collecte: { fin: string | null };
  methode: string | null;
  couverture: {
    nomsDeLaListe: number | null;
    nomsMesures: number | null;
    pourcent: number | null;
    domaines: number | null;
    domainesEtat: number | null;
  };
  echecs: {
    noms: number | null;
    pourcent: number | null;
    parCode: Record<string, number>;
    pannesConfirmees: number | null;
    pannesPourcent: number | null;
    /** The share of domains whose failure the control resolver did not confirm: what the guard measures (under 2 %). */
    nonConfirmesPourcent: number | null;
  };
  temoinsConcordants: boolean | null;
  debit: { secondes: number | null; secondesAuDela: number | null; pourcent: number | null; max: number | null } | null;
  sources: SourceDuJour[];
};

const objet = (v: unknown): Record<string, unknown> | null =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const champ = (o: Record<string, unknown> | null, cle: string): unknown =>
  o !== null && Object.hasOwn(o, cle) ? o[cle] : undefined;
const nombre = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const texte = (v: unknown, max = 200): string | null =>
  typeof v === "string" && v.trim() !== "" ? v.trim().slice(0, max) : null;
const dateIso = (v: unknown): string | null =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z)?$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null;
/** A table of counts by code (failures, the control's answers): only bounded keys and counts. */
const comptes = (v: unknown): Record<string, number> => {
  const o = objet(v);
  const r: Record<string, number> = Object.create(null) as Record<string, number>;
  if (o === null) return r;
  for (const [cle, n] of Object.entries(o).slice(0, 30)) {
    if (/^[A-Za-z_]{1,30}$/.test(cle) && nombre(n) !== null) r[cle] = n as number;
  }
  return r;
};

/** The Quality page's figures, from the published state. */
export function qualiteDe(etat: EtatPublie): Qualite {
  const brut = etat.brut;
  const collecte = objet(champ(brut, "collecte"));
  const q = objet(champ(brut, "qualite"));
  const regles = objet(champ(objet(champ(brut, "versions")), "regles"));
  const debit = objet(champ(q, "debitMaxParServeur"));
  const sources = champ(brut, "sources");
  return {
    date: etat.date,
    jours: etat.jours,
    collecte: { fin: dateIso(champ(collecte, "fin")) },
    methode: texte(champ(regles, "methode"), 20),
    couverture: {
      nomsDeLaListe: nombre(champ(q, "nomsDeLaListe")),
      nomsMesures: nombre(champ(q, "nomsMesures")),
      pourcent: nombre(champ(q, "couverturePourcent")),
      domaines: nombre(champ(q, "domaines")),
      domainesEtat: nombre(champ(q, "domainesEtat")),
    },
    echecs: {
      noms: nombre(champ(q, "echecs")),
      pourcent: nombre(champ(q, "tauxEchecPourcent")),
      parCode: comptes(champ(q, "echecsParCode")),
      pannesConfirmees: nombre(champ(q, "pannesConfirmees")),
      pannesPourcent: nombre(champ(q, "pannesConfirmeesPourcent")),
      nonConfirmesPourcent: nombre(champ(q, "tauxEchecNonConfirmesPourcent")),
    },
    temoinsConcordants: ((t) => (typeof t === "boolean" ? t : null))(champ(objet(champ(q, "temoins")), "concordants")),
    debit:
      debit === null
        ? null
        : {
            secondes: nombre(champ(debit, "secondes")),
            secondesAuDela: nombre(champ(debit, "secondesAuDela")),
            pourcent: nombre(champ(debit, "partAuDelaPourcent")),
            max: nombre(champ(debit, "max")),
          },
    sources: (Array.isArray(sources) ? sources : []).slice(0, 50).flatMap((s): SourceDuJour[] => {
      const o = objet(s);
      const id = texte(champ(o, "id"), 60);
      const etatSource = texte(champ(o, "etat"), 40);
      if (id === null || etatSource === null) return [];
      const fiche = nombre(champ(o, "fiche"));
      return [
        {
          id,
          fiche: fiche !== null && Number.isInteger(fiche) ? fiche : null,
          etat: etatSource,
          date: dateIso(champ(o, "date")),
          ageJours: nombre(champ(o, "ageJours")),
        },
      ];
    }),
  };
}

/** The states of a source that is a copy kept from an earlier reading: a weekly file, yesterday's, the survey made by hand. */
const ETATS_DE_COPIE: ReadonlySet<string> = new Set(["de la semaine", "de la veille", "relevé manuel"]);

/** Whether the state says that a source's data is a dated copy, not the day's download: its age is then said in words. */
export function estUneCopie(source: Pick<SourceDuJour, "etat" | "date">): boolean {
  return source.date !== null && ETATS_DE_COPIE.has(source.etat);
}

/**
 * The whole days from a date to a moment (milliseconds since 1970, the build's): never below 0, and null for a date that
 * does not read. The age is computed with the time of the build, not read from the state: a state that stops being
 * renewed keeps ageing on every page made after it.
 */
export function ageEnJours(date: string, maintenant: number): number | null {
  const debut = Date.parse(date);
  return Number.isNaN(debut) ? null : Math.max(0, Math.floor((maintenant - debut) / 86_400_000));
}

/** A copy that is not renewed every day, with the date it carries. */
export type CopieDatee = { id: string; date: string };

/** « 2026-11-21 » from a day, an ISO time or a PSL version (« 2026-11-19_08-30-20_UTC »), or null. */
const jourDe = (v: unknown): string | null =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}(?:$|[T_])/.test(v) && !Number.isNaN(Date.parse(v.slice(0, 10)))
    ? v.slice(0, 10)
    : null;

/**
 * The dated copies the state carries outside its sources, each with the date it already holds (none is made up): the
 * DINUM's current list, the two files of the perimeter, the Public Suffix List, and the SecNumCloud catalogue the site is
 * built with (its edition's date). A date that is not given leaves the copy out, never dated wrong.
 */
export function copiesDatees(brut: Record<string, unknown>): CopieDatee[] {
  const regles = objet(champ(objet(champ(brut, "versions")), "regles"));
  const copies: CopieDatee[] = [];
  const listes = champ(regles, "listes");
  const derniere = (Array.isArray(listes) ? listes.slice(0, 20) : [])
    .map(jourDe)
    .filter((j) => j !== null)
    .sort()
    .at(-1);
  if (derniere !== undefined) copies.push({ id: "liste-dinum", date: derniere });
  const perimetre = champ(regles, "perimetre");
  for (const c of Array.isArray(perimetre) ? perimetre.slice(0, 20) : []) {
    const m = typeof c === "string" ? /^(sig|mesr):(\d{4}-\d{2}-\d{2}):[0-9a-f]+$/.exec(c) : null;
    if (m?.[1] !== undefined && m[2] !== undefined && jourDe(m[2]) !== null) {
      copies.push({ id: `perimetre-${m[1]}`, date: m[2] });
    }
  }
  const psl = jourDe(champ(regles, "psl"));
  if (psl !== null) copies.push({ id: "psl", date: psl });
  const catalogue = jourDe(secnumcloud.source.miseAJour);
  if (catalogue !== null) copies.push({ id: "secnumcloud", date: catalogue });
  return copies;
}
