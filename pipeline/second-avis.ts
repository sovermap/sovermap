// The second opinion of every name (chantier 6, C.2; methode § 5): after the day's publication, a pass of its own asks a
// public resolver of another operator than Quad9 (Cloudflare 1.1.1.1, registry card 14) about the names the day's
// controls did not reach. Its answers travel in the Actions cache, never published, to the next day's assembly, which
// reads them as the control of the day they were made for: the names that agree carry an agreement (etat-du-jour.ts,
// B.6), and their level can be « confirmé » without waiting for the 33-day cycle of Quad9. The pass can never block,
// delay or change a day's publication: it starts when the day is published, and what it leaves undone stays « probable ».
import { createHash } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import type { Etat, MesureNom } from "./mesure";
import { generateur, melanger } from "./politesse";

/** A name with no agreement yet is asked again every 3 days at most (a disagreement is not asked again every day). */
export const TOUR_SANS_ACCORD = 3;
/** A name that carries an agreement is asked again every 7 days (the agreement lasts 40: etat-du-jour.ts). */
export const TOUR_AVEC_ACCORD = 7;

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** The days since 1970-01-01 (UTC) of a day (AAAA-MM-JJ). */
function jourNumero(jour: string): number {
  const t = Date.parse(`${jour}T00:00:00Z`);
  if (!JOUR.test(jour) || Number.isNaN(t)) throw new Error(`jour illisible : ${jour.slice(0, 20)}`);
  return Math.floor(t / 86_400_000);
}

/** A name's turn in a cycle: the first four bytes of the SHA-256 of its salted name, modulo the cycle. */
export function tourDeNom(nom: string, cycle: number, sel: string): number {
  return createHash("sha256").update(`${sel}\0${nom}`).digest().readUInt32BE(0) % cycle;
}

/** What the day's observations say of a name, as the plan needs it. */
export type EntreePlan = {
  /** The names measured that day, web names and hosts, with their state. */
  noms: Iterable<readonly [string, { etat: Etat }]>;
  /** The names the day's own controls (Quad9) answered; a control that failed does not count. */
  controles: ReadonlyMap<string, { mesure: { etat: Etat } }>;
  /** The agreements the day's names carried. */
  reports: ReadonlyMap<string, unknown>;
};

/**
 * The names to ask today (`jour`: the day of the observations): the names that work (« ok ») and that no control reached
 * that day, those with no agreement when their turn of 3 comes, those with one when their turn of 7 comes; at most
 * `plafond` of them, the ones with no agreement first, in an order mixed by the day (names of one zone never follow each
 * other, as the collection's own order).
 */
export function nomsAInterroger(entree: EntreePlan, jour: string, plafond: number): string[] {
  const numero = jourNumero(jour);
  const sansAccord: string[] = [];
  const avecAccord: string[] = [];
  for (const [nom, mesure] of entree.noms) {
    if (mesure.etat !== "ok") continue;
    const controle = entree.controles.get(nom);
    if (controle !== undefined && controle.mesure.etat !== "echec") continue;
    if (entree.reports.has(nom)) {
      if (tourDeNom(nom, TOUR_AVEC_ACCORD, "accord") === numero % TOUR_AVEC_ACCORD) avecAccord.push(nom);
    } else if (tourDeNom(nom, TOUR_SANS_ACCORD, "sans-accord") === numero % TOUR_SANS_ACCORD) {
      sansAccord.push(nom);
    }
  }
  const ordre = (liste: string[]) => melanger([...new Set(liste)].sort(), generateur(numero));
  return [...ordre(sansAccord), ...ordre(avecAccord)].slice(0, Math.max(0, plafond));
}

/** What the pass keeps for the next day's assembly: the answers, by name, with the day they were made for. */
export type SecondAvis = {
  date: string;
  resolveur: string;
  noms: [string, { resolveur: string; mesure: MesureNom }][];
};

const ETATS: ReadonlySet<string> = new Set<Etat>(["ok", "nxdomain", "nodata", "echec"]);

/** The file of the pass: JSON, gzipped. */
export function ecrireSecondAvis(secondAvis: SecondAvis): Buffer {
  return gzipSync(JSON.stringify(secondAvis));
}

/**
 * Reads the file of a pass, or null when it is not what the pass writes (never trusted: it comes from a cache): a bad day,
 * a name that is not the one its answer carries, a state that is not one of ours.
 */
export function lireSecondAvis(contenu: Buffer): SecondAvis | null {
  let o: unknown;
  try {
    o = JSON.parse(gunzipSync(contenu).toString("utf8"));
  } catch {
    return null;
  }
  if (typeof o !== "object" || o === null) return null;
  const { date, resolveur, noms } = o as Record<string, unknown>;
  if (typeof date !== "string" || !JOUR.test(date) || typeof resolveur !== "string" || !Array.isArray(noms)) return null;
  const lus: SecondAvis["noms"] = [];
  for (const paire of noms as unknown[]) {
    if (!Array.isArray(paire) || paire.length !== 2) continue;
    const [nom, valeur] = paire as [unknown, unknown];
    if (typeof nom !== "string" || typeof valeur !== "object" || valeur === null) continue;
    const { resolveur: r, mesure } = valeur as Record<string, unknown>;
    if (typeof r !== "string" || typeof mesure !== "object" || mesure === null) continue;
    const m = mesure as Record<string, unknown>;
    if (m.nom !== nom || typeof m.etat !== "string" || !ETATS.has(m.etat)) continue;
    if (!Array.isArray(m.a) || !Array.isArray(m.aaaa) || !Array.isArray(m.cname)) continue;
    lus.push([nom, { resolveur: r.slice(0, 60), mesure: mesure as MesureNom }]);
  }
  return { date, resolveur: resolveur.slice(0, 60), noms: lus };
}

/**
 * Adds the pass's answers to the controls of the day they were made for (`controles`: the day's names, by name): only for
 * the day of the observations (`jourVeille`), and never over an answer of the day's own control that did not fail.
 * Returns the number of answers added.
 */
export function fusionnerSecondAvis(
  controles: Map<string, { resolveur: string; mesure: MesureNom }>,
  secondAvis: SecondAvis,
  jourVeille: string,
): number {
  if (secondAvis.date !== jourVeille) return 0;
  let ajoutes = 0;
  for (const [nom, reponse] of secondAvis.noms) {
    const existant = controles.get(nom);
    if (existant !== undefined && existant.mesure.etat !== "echec") continue;
    controles.set(nom, reponse);
    ajoutes += 1;
  }
  return ajoutes;
}
