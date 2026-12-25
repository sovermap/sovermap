// The figures' history (agregats/historique.json), checked at the border: a day that is not one is left out. Shown on
// the Quality page (components/historique/Barres.tsx) as a series of comparable days only (`lireSerie`). Pure.

export type FigureJour = {
  auMoinsPourcent: number;
  probablePourcent: number;
  nonDeterminePourcent: number;
  /** Counted apart from the day the method 0.4 applies; 0 before. */
  mereNonTrouveePourcent: number;
  domaines: number;
};
export type JourPublie = {
  date: string;
  methode: string;
  reglesChangees: boolean;
  chiffreTitre: FigureJour;
  /** True for a day replayed with the rules of today, never written by the collection itself. */
  rejoue?: true;
  /** The sites that the proofs alone took into the figure that day, and out of it (pipeline/publication.ts). */
  parLesPreuves?: { gagnes: number; perdus: number };
};

const part = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100 ? v : null;

const estCompte = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;

/** A day of the calendar written YYYY-MM-DD: « 2026-13-45 » and « 2026-02-30 » are not days. */
export function estJourDuCalendrier(texte: unknown): texte is string {
  if (typeof texte !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(texte)) return false;
  const t = Date.parse(`${texte}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === texte;
}

function figureDe(v: unknown): FigureJour | null {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const [auMoinsPourcent, probablePourcent, nonDeterminePourcent] = [
    part(o["auMoinsPourcent"]),
    part(o["probablePourcent"]),
    part(o["nonDeterminePourcent"]),
  ];
  const domaines = o["domaines"];
  const mere = o["mereNonTrouveePourcent"];
  const mereNonTrouveePourcent = mere === undefined ? 0 : part(mere);
  if (auMoinsPourcent === null || probablePourcent === null || nonDeterminePourcent === null) return null;
  if (mereNonTrouveePourcent === null) return null;
  if (!estCompte(domaines)) return null;
  return { auMoinsPourcent, probablePourcent, nonDeterminePourcent, mereNonTrouveePourcent, domaines };
}

function preuvesDe(v: unknown): { gagnes: number; perdus: number } | null {
  if (typeof v !== "object" || v === null) return null;
  const { gagnes, perdus } = v as Record<string, unknown>;
  return estCompte(gagnes) && estCompte(perdus) ? { gagnes, perdus } : null;
}

/**
 * agregats/historique.json, checked: the published days, in date order, each with its headline figure. A day whose date is
 * not a day of the calendar is left out; two entries of the same date make one day, the last one of the file.
 */
export function lireHistorique(valeur: unknown): JourPublie[] {
  if (typeof valeur !== "object" || valeur === null || !Array.isArray((valeur as { jours?: unknown }).jours)) return [];
  const parDate = new Map<string, JourPublie>();
  for (const j of (valeur as { jours: unknown[] }).jours) {
    if (typeof j !== "object" || j === null) continue;
    const o = j as Record<string, unknown>;
    const date = o["date"];
    const methode = o["methode"];
    const chiffreTitre = figureDe(o["chiffreTitre"]);
    if (!estJourDuCalendrier(date) || chiffreTitre === null) continue;
    const parLesPreuves = preuvesDe(o["parLesPreuves"]);
    parDate.set(date, {
      date,
      methode: typeof methode === "string" ? methode.slice(0, 20) : "",
      reglesChangees: o["reglesChangees"] === true,
      chiffreTitre,
      ...(o["rejoue"] === true ? { rejoue: true as const } : {}),
      ...(parLesPreuves === null ? {} : { parLesPreuves }),
    });
  }
  return [...parDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).slice(-4000);
}

/**
 * The days a history may show side by side: only days measured with the same method and
 * the same referentials. A day marked « rules changed » starts a new run (the days before it were measured otherwise), and
 * so does a change of the method's number; the days before the last start are left out, never filled in. A history
 * recalculated with the rules of today (scripts/historique/recalculer.ts) marks no day: all its days are comparable, and
 * its `exclus` list names the days that could not be replayed.
 */
export type Serie = {
  /** The comparable days, in date order. */
  jours: JourPublie[];
  /** The days replayed with the rules of today among them: how many, and from which day to which; absent without any. */
  rejoues?: { nombre: number; premier: string; dernier: string };
  /** Days before the first one are left out: the sentence dates them. */
  ecartes: boolean;
  /** Days after the first one (or undated) are left out too: the sentence then says so without a date. */
  autres: boolean;
};

export function lireSerie(valeur: unknown): Serie {
  const lus = lireHistorique(valeur);
  let debut = 0;
  lus.forEach((j, i) => {
    if (j.reglesChangees || (i > 0 && j.methode !== lus[i - 1]?.methode)) debut = i;
  });
  const jours = lus.slice(debut);
  const premier = jours[0]?.date;
  const exclus = (valeur as { exclus?: unknown } | null)?.exclus;
  let ecartes = debut > 0;
  let autres = false;
  for (const e of Array.isArray(exclus) ? exclus : []) {
    const date = typeof e === "object" && e !== null ? (e as { date?: unknown }).date : undefined;
    if (!estJourDuCalendrier(date) || premier === undefined) autres = true;
    else if (date < premier) ecartes = true;
    else if (date > premier) autres = true;
  }
  return { jours, ecartes, autres };
}

/** A day when the proofs moved the figure: the one published before it, its own, and the sites that came in less those that left. */
export type EffetDesPreuves = { date: string; avant: number; apres: number; sites: number };

/** The proofs' part of a move is said from this many points on: four sites of the State's list. */
export const EFFET_MIN = 0.2;

/**
 * The days when the proofs moved the figure, in date order. The collection counts the sites whose answers did not change
 * and whose level of proof did (`parLesPreuves`). They are said to be the main cause when they make at least half of the
 * difference between the two published figures.
 */
export function effetsDesPreuves(valeur: unknown): EffetDesPreuves[] {
  const jours = lireHistorique(valeur);
  return jours.flatMap(({ date, chiffreTitre, parLesPreuves }, i) => {
    const avant = jours[i - 1]?.chiffreTitre.auMoinsPourcent;
    if (avant === undefined || parLesPreuves === undefined) return [];
    const apres = chiffreTitre.auMoinsPourcent;
    const sites = parLesPreuves.gagnes - parLesPreuves.perdus;
    const points = (100 * sites) / Math.max(1, chiffreTitre.domaines);
    return apres !== avant && Math.abs(points) >= EFFET_MIN && points / (apres - avant) >= 0.5
      ? [{ date, avant, apres, sites: Math.abs(sites) }]
      : [];
  });
}

/** The days from one day to another (YYYY-MM-DD, UTC); NaN when one of them is not a day. */
export const joursEntre = (de: string, a: string): number =>
  Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);

/**
 * The rules a series was measured or replayed with: the three tables of referentials, the method, the links that the
 * providers' own published ranges raise (« 64496:plages-exemple »), and what the weekly re-reading of the registers says of
 * the tables (« -ripe:as64496 », pipeline/relecture.ts). Both lists are sorted, and empty when the state does not say any.
 */
export type RegleDuJour = {
  cdn: string;
  as: string;
  societes: string;
  methode: string;
  fournisseurs: readonly string[];
  relecture: readonly string[];
};

const chaine = (v: unknown): string | null => (typeof v === "string" && v.length > 0 && v.length <= 40 ? v : null);

/** One link raised by a provider's file, as a state writes it: the number of the AS, then the name of the file. */
export const LIEN_RELEVE = /^([1-9]\d{0,9}):([a-z0-9][a-z0-9-]{0,39})$/;
const estLienReleve = (v: unknown): v is string => typeof v === "string" && LIEN_RELEVE.test(v);
/** One mark of the weekly re-reading, as a state writes it: pipeline/relecture.ts holds its strict form. */
export const MARQUE_DE_RELECTURE = /^[-~+][a-z][a-z0-9:-]{8,120}$/;
const estMarque = (v: unknown): v is string => typeof v === "string" && MARQUE_DE_RELECTURE.test(v);
/** A list of a state's rules, sorted; null when an entry is not one. */
const listeLue = (v: unknown, est: (x: unknown) => x is string): string[] | null =>
  Array.isArray(v) && v.length <= 10_000 && v.every(est) ? v.toSorted() : null;

/** The rules of a published state (etat.json, `versions.regles`), or null when it does not say them all. */
export function reglesDeLEtat(brut: unknown): RegleDuJour | null {
  const v = typeof brut === "object" && brut !== null ? (brut as { versions?: unknown }).versions : undefined;
  const r = typeof v === "object" && v !== null ? (v as { regles?: unknown }).regles : undefined;
  return reglesLues(r);
}

function reglesLues(r: unknown): RegleDuJour | null {
  if (typeof r !== "object" || r === null) return null;
  const o = r as Record<string, unknown>;
  const [cdn, as, societes, methode] = [chaine(o["cdn"]), chaine(o["as"]), chaine(o["societes"]), chaine(o["methode"])];
  const fournisseurs = listeLue(o["fournisseurs"] ?? [], estLienReleve);
  const relecture = listeLue(o["relecture"] ?? [], estMarque);
  if (cdn === null || as === null || societes === null || methode === null) return null;
  return fournisseurs === null || relecture === null ? null : { cdn, as, societes, methode, fournisseurs, relecture };
}

/**
 * The replayed series (rejeu/historique-rejoue.json), once its own checksum is checked (lecture.ts): the rules it was
 * replayed with, and its days, each marked as replayed. Null when it is not one.
 */
export function lireRejeu(valeur: unknown): { regles: RegleDuJour; jours: JourPublie[]; exclus: string[] } | null {
  if (typeof valeur !== "object" || valeur === null) return null;
  const o = valeur as Partial<Record<"methode" | "referentiels" | "fournisseurs" | "relecture" | "exclus", unknown>>;
  const ref =
    typeof o.referentiels === "object" && o.referentiels !== null ? (o.referentiels as Record<string, unknown>) : null;
  const regles = reglesLues({ ...ref, methode: o.methode, fournisseurs: o.fournisseurs, relecture: o.relecture });
  if (regles === null) return null;
  const jours = lireHistorique(valeur).map((j) => ({ ...j, rejoue: true as const, reglesChangees: false }));
  const exclus = (Array.isArray(o.exclus) ? o.exclus : []).flatMap((e: unknown) => {
    const date = typeof e === "object" && e !== null ? (e as { date?: unknown }).date : undefined;
    return estJourDuCalendrier(date) ? [date] : [];
  });
  return { regles, jours, exclus };
}

/**
 * The figure's series with the replayed days: the days measured with the rules of today (those of the file the
 * collection writes), and, before them and wherever they are missing, the days replayed with the rules of today from the data
 * published that day. A replay made with other rules than the ones of the state is not comparable: it is left out, and
 * the series is the measured one alone. A day measured and a day replayed on the same date make one day: the measured one.
 */
export function serieAvecRejeu(
  mesure: Serie,
  rejeu: { regles: RegleDuJour; jours: JourPublie[]; exclus: string[] } | null,
  reglesDuJour: RegleDuJour | null,
): Serie {
  if (rejeu === null || reglesDuJour === null || rejeu.jours.length === 0) return mesure;
  const memes =
    rejeu.regles.cdn === reglesDuJour.cdn &&
    rejeu.regles.as === reglesDuJour.as &&
    rejeu.regles.societes === reglesDuJour.societes &&
    rejeu.regles.methode === reglesDuJour.methode &&
    rejeu.regles.fournisseurs.join() === reglesDuJour.fournisseurs.join() &&
    rejeu.regles.relecture.join() === reglesDuJour.relecture.join();
  if (!memes) return mesure;
  const parDate = new Map<string, JourPublie>(rejeu.jours.map((j) => [j.date, j]));
  for (const j of mesure.jours) parDate.set(j.date, j);
  const jours = [...parDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const rejoues = jours.filter((j) => j.rejoue === true);
  const premier = jours[0]?.date;
  const [premierRejoue, dernierRejoue] = [rejoues[0]?.date, rejoues[rejoues.length - 1]?.date];
  return {
    jours,
    // The days the replay could not replay, before or after the first one shown, are named by its exclusions; the measured days'
    // own (a rules change) are covered by the replay now.
    ecartes: premier !== undefined && rejeu.exclus.some((d) => d < premier),
    autres: premier !== undefined && rejeu.exclus.some((d) => d > premier),
    ...(premierRejoue !== undefined && dernierRejoue !== undefined
      ? { rejoues: { nombre: rejoues.length, premier: premierRejoue, dernier: dernierRejoue } }
      : {}),
  };
}
