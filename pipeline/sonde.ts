// The health probe of a measuring machine (brief of chantier 4, B.3; the analysis of B.2): 4 of the 29 measuring jobs
// ran on a machine whose path to the DNS servers lost 19 to 27 % of the questions put to the parent servers, the 25
// others 1.6 to 9.3 %; the four degraded ones were lost days (the 03/12/2026 job: two pauses and a stop in 71
// minutes, 1 domain a second instead of 6.5). Before its first question, a half measures 300 domains drawn at random
// from the list, with the collection's own code at a gentle pace (4 domains a second, no emergency stop, no new
// attempt); above 12 % of them in failure, the machine's path is degraded: the job stops before it starts the day, and
// the day starts again on another machine. The sample is drawn anew at each probe: a probe never meets only the
// domains whose servers are down.
import { collecter, POLITESSE } from "./collecte";
import type { ClientDns } from "./dns-bas";
import { generateur, type Horloge, melanger } from "./politesse";

/** The domains a probe measures. */
export const ECHANTILLON_SONDE = 300;
/** The share of the sample in failure above which the machine's path is degraded (healthy: 2 to 5 %; degraded: 19 %+). */
export const SEUIL_SONDE = 0.12;
/** The probe's pace: half the collection's own 8 domains a second, without its ten minutes of climb. */
export const DOMAINES_PAR_SECONDE_SONDE = 4;

export type VerdictSonde = {
  /** The domains asked for. */
  echantillon: number;
  /** The domains measured (all of them, unless the clock or the client was cut). */
  mesures: number;
  /** The measured domains whose zone, mail or web question failed (as for the collection's emergency stop). */
  enEchec: number;
  /** `enEchec` over `echantillon`. */
  taux: number;
  seuil: number;
  degradee: boolean;
};

/** The sample: distinct domains, in a random order drawn from `graine`, the first `nombre`. */
export function choisirEchantillon(domaines: readonly string[], nombre: number, graine: number): string[] {
  return melanger([...new Set(domaines)].sort(), generateur(graine)).slice(0, nombre);
}

/** The verdict: degraded when strictly more than `seuil` of the sample is in failure. */
export function verdictDe(echantillon: number, enEchec: number, seuil: number): VerdictSonde {
  const taux = echantillon === 0 ? 0 : enEchec / echantillon;
  return { echantillon, mesures: echantillon, enEchec, taux, seuil, degradee: taux > seuil };
}

/**
 * Measures the sample through `client` (the machine's resolver) and says whether its path is degraded. A domain fails
 * when its zone's questions, its mail question or its own address question failed (`collecte.ts`, the emergency stop's
 * count). Nothing of the probe is kept: the day's measurement asks these domains again.
 */
export async function sonder(
  domaines: readonly string[],
  client: ClientDns,
  zoneDe: (nom: string) => string,
  options: {
    seuil?: number;
    aleatoire?: () => number;
    suivi?: (ligne: string) => void;
    /** The clock of the pace (the tests' own: the probe never waits for real there). */
    horloge?: Horloge;
  } = {},
): Promise<VerdictSonde> {
  const seuil = options.seuil ?? SEUIL_SONDE;
  const noms = new Map(domaines.map((d) => [d, d] as const));
  const resultat = await collecter(noms, client, {
    ...POLITESSE,
    zoneDe,
    domainesParSeconde: DOMAINES_PAR_SECONDE_SONDE,
    montee: null,
    reprises: 0,
    // No emergency stop: a window that no sample can fill.
    arret: { fenetre: 1_000_000, part: 1, pauseMs: 0, depassements: 3, pausesMax: 0 },
    ...(options.aleatoire === undefined ? {} : { aleatoire: options.aleatoire }),
    ...(options.suivi === undefined ? {} : { suivi: options.suivi }),
    ...(options.horloge === undefined ? {} : { horloge: options.horloge }),
  });
  let enEchec = 0;
  let mesures = 0;
  for (const domaine of domaines) {
    const zone = resultat.domaines.get(domaine);
    const nom = resultat.noms.get(domaine);
    if (zone === undefined && nom === undefined) continue;
    mesures += 1;
    if (zone?.etat === "echec" || zone?.mxEtat === "echec" || nom?.etat === "echec") enEchec += 1;
  }
  // A domain never measured counts as a failure: a probe that measured nothing says « degraded », never « healthy ».
  const manquants = domaines.length - mesures;
  return { ...verdictDe(domaines.length, enEchec + manquants, seuil), mesures };
}
