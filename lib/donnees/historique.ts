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

/** agregats/historique.json, checked: the published days, in date order, each with its headline figure. */
export function lireHistorique(valeur: unknown): JourPublie[] {
  if (typeof valeur !== "object" || valeur === null || !Array.isArray((valeur as { jours?: unknown }).jours)) return [];
  return (valeur as { jours: unknown[] }).jours
    .flatMap((j): JourPublie[] => {
      if (typeof j !== "object" || j === null) return [];
      const o = j as Record<string, unknown>;
      const date = o["date"];
      const methode = o["methode"];
      const chiffreTitre = figureDe(o["chiffreTitre"]);
      if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || chiffreTitre === null) return [];
      return [
        {
          date,
          methode: typeof methode === "string" ? methode.slice(0, 20) : "",
          reglesChangees: o["reglesChangees"] === true,
          chiffreTitre,
        },
      ];
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .slice(-4000);
}

/**
 * The days a history may show side by side (owner's decision of 04/12/2026): only days measured with the same method and
 * the same referentials. A day marked « rules changed » starts a new run (the days before it were measured otherwise), and
 * so does a change of the method's number; the days before the last start are left out, never filled in. A history
 * recalculated with the rules of today (scripts/historique/recalculer.ts) marks no day: all its days are comparable, and
 * its `exclus` list says that days before it were left out.
 */
export type Serie = {
  /** The comparable days, in date order. */
  jours: JourPublie[];
  /** Days before the first one are left out: a sentence says so. */
  ecartes: boolean;
};

export function lireSerie(valeur: unknown): Serie {
  const lus = lireHistorique(valeur);
  let debut = 0;
  lus.forEach((j, i) => {
    if (j.reglesChangees || (i > 0 && j.methode !== lus[i - 1]?.methode)) debut = i;
  });
  const exclus = (valeur as { exclus?: unknown } | null)?.exclus;
  return { jours: lus.slice(debut), ecartes: debut > 0 || (Array.isArray(exclus) && exclus.length > 0) };
}

/** The days from one day to another (YYYY-MM-DD, UTC); NaN when one of them is not a day. */
export const joursEntre = (de: string, a: string): number =>
  Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);

/** First and last day of a series, and what moved between them (a number of points, to a tenth). */
export type Ecart = { depart: JourPublie; arrivee: JourPublie; points: number; jours: number; nombre: number };

/** The gap between the first and the last comparable day; null before two days. */
export function ecartDe(jours: readonly JourPublie[]): Ecart | null {
  const depart = jours[0];
  const arrivee = jours[jours.length - 1];
  if (depart === undefined || arrivee === undefined || jours.length < 2) return null;
  return {
    depart,
    arrivee,
    points: Math.round((arrivee.chiffreTitre.auMoinsPourcent - depart.chiffreTitre.auMoinsPourcent) * 10) / 10,
    jours: joursEntre(depart.date, arrivee.date),
    nombre: jours.length,
  };
}
