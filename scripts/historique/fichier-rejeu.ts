// The file of the replayed history (rejeu/historique-rejoue.json): the days published before today's rules, replayed with
// them. It is written apart from the day's state (the collection replaces everything but this folder), so it carries its own
// checksum: `somme`, the SHA-256 of the rest of the file in canonical form (jsonStable), which the site checks before it
// serves a day of it (lib/donnees/lecture.ts, fichierAPart). Nothing here reads git or the network.
import { jsonStable, sha256 } from "../../pipeline/publication";
import type { Exclu, JourSerie } from "./serie";

/**
 * The version of the file and of the replay behind it: when it changes, the days already replayed are replayed again.
 * Raise it with every change of rejouer.ts or serie.ts that can change a figure (the method's version does not move for it).
 */
export const VERSION_REJEU = 2;
export const CHEMIN_REJEU = "rejeu/historique-rejoue.json";

export type RegleRejeu = {
  methode: string;
  referentiels: { cdn: string; as: string; societes: string };
  /** The links the providers' own files raise, as the last published state says them (liens-releves.ts), sorted. */
  fournisseurs: string[];
  /** What the weekly re-reading of the registers says of the tables (pipeline/relecture.ts), sorted; absent when it says nothing. */
  relecture?: string[];
};
export type CorpsRejeu = RegleRejeu & { version: number; jours: JourSerie[]; exclus: Exclu[] };

const parDate = (a: { date: string }, b: { date: string }) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

/** The file's text: days and exclusions in date order, canonical form, its checksum inside, one newline at the end. */
export function ecrireFichier(corps: CorpsRejeu): string {
  const fichier = { ...corps, jours: [...corps.jours].sort(parDate), exclus: [...corps.exclus].sort(parDate) };
  return `${jsonStable({ ...fichier, somme: sha256(jsonStable(fichier)) })}\n`;
}

const objet = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * The days a file already holds, when it is a sound file replayed with the very same rules and the same version of this
 * format: its checksum right, its days and exclusions well formed. Null otherwise (all the days are then replayed again).
 */
export function lirePrecedent(texte: string, regle: RegleRejeu): { jours: JourSerie[]; exclus: Exclu[] } | null {
  let v: unknown;
  try {
    v = JSON.parse(texte);
  } catch {
    return null;
  }
  if (!objet(v)) return null;
  const { somme, ...reste } = v;
  if (typeof somme !== "string" || sha256(jsonStable(reste)) !== somme) return null;
  const ref = objet(reste["referentiels"]) ? reste["referentiels"] : null;
  if (
    reste["version"] !== VERSION_REJEU ||
    reste["methode"] !== regle.methode ||
    ref === null ||
    ref["cdn"] !== regle.referentiels.cdn ||
    ref["as"] !== regle.referentiels.as ||
    ref["societes"] !== regle.referentiels.societes ||
    jsonStable(reste["fournisseurs"] ?? null) !== jsonStable(regle.fournisseurs) ||
    jsonStable(reste["relecture"] ?? []) !== jsonStable(regle.relecture ?? [])
  ) {
    return null;
  }
  const { jours, exclus } = reste;
  const dateOk = (e: unknown) => objet(e) && typeof e["date"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e["date"]);
  if (!Array.isArray(jours) || !Array.isArray(exclus)) return null;
  if (!jours.every((j) => dateOk(j) && objet((j as Record<string, unknown>)["chiffreTitre"]))) return null;
  if (!exclus.every((e) => dateOk(e) && typeof (e as Record<string, unknown>)["pourquoi"] === "string")) return null;
  return { jours: jours as JourSerie[], exclus: exclus as Exclu[] };
}
