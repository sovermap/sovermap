// The figures' history (agregats/historique.json; D.2), checked at the border: a day that is not one is left out. Shown on
// the Quality page (components/historique/Barres.tsx) as a series of comparable days only (`lireSerie`). Pure.

export type FigureJour = {
  auMoinsPourcent: number;
  probablePourcent: number;
  nonDeterminePourcent: number;
  /** Counted apart from the day the method 0.4 applies; 0 before. */
  mereNonTrouveePourcent: number;
  domaines: number;
};
export type JourPublie = { date: string; methode: string; reglesChangees: boolean; chiffreTitre: FigureJour };

const part = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100 ? v : null;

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
  if (typeof domaines !== "number" || !Number.isSafeInteger(domaines) || domaines < 0) return null;
  return { auMoinsPourcent, probablePourcent, nonDeterminePourcent, mereNonTrouveePourcent, domaines };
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
    parDate.set(date, {
      date,
      methode: typeof methode === "string" ? methode.slice(0, 20) : "",
      reglesChangees: o["reglesChangees"] === true,
      chiffreTitre,
    });
  }
  return [...parDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).slice(-4000);
}

/**
 * The days a history may show side by side (owner's decision of 04/12/2026): only days measured with the same method and
 * the same referentials. A day marked « rules changed » starts a new run (the days before it were measured otherwise), and
 * so does a change of the method's number; the days before the last start are left out, never filled in. A history
 * recalculated with the rules of today (scripts/historique/recalculer.ts) marks no day: all its days are comparable, and
 * its `exclus` list names the days that could not be replayed.
 */
export type Serie = {
  /** The comparable days, in date order. */
  jours: JourPublie[];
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

/** The days from one day to another (YYYY-MM-DD, UTC); NaN when one of them is not a day. */
export const joursEntre = (de: string, a: string): number =>
  Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);
