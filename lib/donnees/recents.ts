// What changed last, read in the journal's days (lib/donnees/journal.ts): the last change of a site, of a ministry's or
// a territory's domains, and the last day a domain came to a company or left it. Pure: lib/donnees/recents-lecture.ts
// reads the days.
import type { Changement, Couche, Jour } from "./journal";
import type { Radiographie } from "./radiographie";

export type DernierChangement = { date: string; changements: Changement[] };
export type DernierMouvement = { date: string; arrives: number; partis: number };
/** The three layers of a domain, each by its signature (pipeline/publication.ts, signatures). */
export type Signatures = Readonly<Record<Couche, string>>;

/** The operators that a layer's signature names (pipeline/publication.ts: category|outside the EU|operators|CDN), once each. */
export const operateurs = (signature: string): string[] => [
  ...new Set((signature.split("|")[2] ?? "").split(/[;,]/).filter((cle) => cle !== "")),
];

const memes = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((cle) => b.includes(cle));

/**
 * Whether the operators of a layer did change, those before and those after both known: the journal also holds servers
 * that fell silent, or the same operators in another order, which are no change of operator.
 */
export function changeDExploitant(c: Changement): boolean {
  const avant = operateurs(c.avant);
  const apres = operateurs(c.apres);
  return avant.length > 0 && apres.length > 0 && !memes(avant, apres);
}

/**
 * Whether the day's record still shows the operators that a change brought. A change enters the journal after two
 * collections: a site that has moved again since would otherwise be told twice, in two ways, on its own page.
 */
export function tientEncore(c: Changement, r: Pick<Radiographie, "web" | "serveurs" | "messagerie">): boolean {
  const vus =
    c.couche === "adresses"
      ? (r.web?.exploitants ?? [])
      : (c.couche === "serveursDeNoms" ? r.serveurs : r.messagerie).hotes.flatMap((h) => h.exploitants);
  const connus = new Set(vus.flatMap((e) => e.societe?.cle ?? []));
  return memes(
    operateurs(c.apres).filter((cle) => !/^AS\d+$/.test(cle)),
    [...connus],
  );
}

/** The last day with one of the changes looked for, and those of that day; `jours`, the latest first. */
export function dernierChangement(
  jours: readonly Jour[],
  cherche: (c: Changement) => boolean,
): DernierChangement | null {
  for (const { date, changements } of jours) {
    const siens = changements.filter(cherche);
    if (siens.length > 0) return { date, changements: siens };
  }
  return null;
}

/** Whether one of the group's operators serves a layer; null when its signature cannot tell (a failure, a silent server). */
function tenu(signature: string, duGroupe: (cle: string) => boolean): boolean | null {
  if (operateurs(signature).some(duGroupe)) return true;
  const serveurs = signature.split("|")[2];
  if (serveurs === undefined) return signature === "echec" || signature === "nul" ? null : false;
  return serveurs.split(";").includes("") ? null : false;
}

/** The same for a domain, over its three layers: one is enough. */
function sert(couches: Signatures, duGroupe: (cle: string) => boolean): boolean | null {
  const tenues = Object.values(couches).map((signature) => tenu(signature, duGroupe));
  return tenues.includes(true) ? true : tenues.includes(null) ? null : false;
}

/** A domain that the day no longer holds: nothing can be said of its layers. */
const INCONNUES: Signatures = { adresses: "nul", serveursDeNoms: "nul", messagerie: "nul" };

/**
 * The last day a domain came to an operator of a group, or left them all: a company alone, or those of a country. A domain
 * belongs to an operator that serves its site, its name servers or its email, as on the operator's page: one whose email
 * alone left it is still there. The journal names only the layers that changed: the others are read in the day's own
 * signatures (`duJour`), from which the days are walked back, the latest first. A movement that the later days contradict
 * is not counted: another one undid it, that no day noted (when the rules change, the journal holds only what is certain).
 */
export function dernierMouvement(
  jours: readonly Jour[],
  duJour: ReadonlyMap<string, Signatures>,
  duGroupe: (cle: string) => boolean,
): DernierMouvement | null {
  const plusTard = new Map<string, Signatures>();
  for (const { date, changements } of jours) {
    let [arrives, partis] = [0, 0];
    for (const [domaine, siens] of Map.groupBy(changements, (c) => c.domaine)) {
      const des = (cote: "avant" | "apres") => Object.fromEntries(siens.map((c) => [c.couche, c[cote]]));
      const ensuite = plusTard.get(domaine) ?? duJour.get(domaine) ?? INCONNUES;
      const apres: Signatures = { ...ensuite, ...des("apres") };
      const avant: Signatures = { ...apres, ...des("avant") };
      plusTard.set(domaine, avant);
      const [etait, est] = [sert(avant, duGroupe), sert(apres, duGroupe)];
      if (sert(ensuite, duGroupe) !== est) continue;
      if (etait === false && est === true) arrives += 1;
      if (etait === true && est === false) partis += 1;
    }
    if (arrives + partis > 0) return { date, arrives, partis };
  }
  return null;
}
