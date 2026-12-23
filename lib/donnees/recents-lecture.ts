// Reads the last days of the journal, and the records of the domains they name, once per process and per published day:
// the pages prepared at build say with them what changed last (lib/donnees/recents.ts). Never called by a page computed at
// a visit: it would read them all again.
import "server-only";
import { signatures } from "@/pipeline/publication";
import { indisponible } from "./indisponible";
import { cheminJour, type Jour, joursPublies, lireJour } from "./journal";
import { lecteur } from "./lecture";
import { fichesDuJour } from "./ministere-lecture";
import { lireIndexSocietes } from "./radiographie";
import { relireAvec, type Signatures } from "./recents";
import { REMPLACEES } from "./societes-remplacees";

/** How many days « recent » goes back: a change older than that is the journal's to tell. */
const JOURS_RECENTS = 30;

type Recents = { date: string; jours: Promise<Jour[]>; signatures: Promise<ReadonlyMap<string, Signatures>> | null };
let memoire: Recents | null = null;

/** The last days that carry changes, the latest first. A day that cannot be read is an error, never « no change ». */
export async function joursRecents(): Promise<readonly Jour[]> {
  const etat = await lecteur.etat();
  if (etat.statut !== "ok") return [];
  if (memoire?.date !== etat.donnees.date) {
    const lire = async (): Promise<Jour[]> => {
      const jours = await Promise.all(
        joursPublies(etat.donnees)
          .slice(0, JOURS_RECENTS)
          .map(async (date) => {
            const lu = await lecteur.fichier(cheminJour(date));
            return lu.statut === "ok" ? lireJour(lu.donnees) : null;
          }),
      );
      // An old key is read under the new one from the day the index no longer holds it, not before.
      const lu = await lecteur.fichier("index/exploitants.json");
      const societes = (lu.statut === "ok" ? lireIndexSocietes(lu.donnees) : null) ?? indisponible();
      const actuelle = (cle: string) => (societes.has(cle) ? cle : (REMPLACEES.get(cle) ?? cle));
      return jours
        .map((j) => j ?? indisponible())
        .filter((j) => j.changements.length > 0)
        .map((j) => relireAvec(j, actuelle));
    };
    memoire = { date: etat.donnees.date, jours: lire(), signatures: null };
    memoire.jours.catch(() => (memoire = null));
  }
  return memoire.jours;
}

/** The three layers of each domain that the last days name, as the day's records give them. */
export async function signaturesDuJour(): Promise<ReadonlyMap<string, Signatures>> {
  const jours = await joursRecents();
  const recents = memoire;
  if (recents === null) return new Map();
  if (recents.signatures === null) {
    const lire = async () => {
      const domaines = [...new Set(jours.flatMap((j) => j.changements.map((c) => c.domaine)))];
      const fiches = (await fichesDuJour(domaines, recents.date)) ?? indisponible();
      return new Map(
        fiches.flatMap(({ domaine, fiche, web }) =>
          fiche === null ? [] : [[domaine, signatures(fiche, web ?? undefined)] as const],
        ),
      );
    };
    recents.signatures = lire();
    recents.signatures.catch(() => (memoire = null));
  }
  return recents.signatures;
}
