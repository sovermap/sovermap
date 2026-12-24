// A change of the journal said in a sentence: who served before and who serves now, each with the
// country of its seat, never the collection's raw fields. Pure: the day's index of companies names them, and the
// referential names one the index no longer holds. A server with no operator in the signature may only be silent that
// day: it is never said as a new operator.
import type { Changement, Couche } from "@/lib/donnees/journal";
import { paysHorsUE } from "@/lib/donnees/pays";
import { nomPays, type IndexSocietes } from "@/lib/donnees/radiographie";
import { REMPLACEES } from "@/lib/donnees/societes-remplacees";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import type { Langue } from "@/lib/i18n/langue";
import { dansLePays } from "@/lib/i18n/lieux";
import { nomDansUneListe } from "@/lib/i18n/noms";
import { chaineDepuisSociete, siegeRetenu, type ReferentielSocietes } from "@/pipeline/societes";
import referentiel from "@/referentiels/societes.json";

const REFERENTIEL = referentiel as unknown as ReferentielSocietes;

/** One side of a change: the operators' keys, whether a CDN serves, how many servers, how many with no operator, and who runs each in turn. */
export type Cote = {
  cles: string[];
  cdn: boolean;
  reseau: string;
  serveurs: number;
  muets: number;
  repartition: string;
};

/** The collection's signature of a layer (pipeline/publication.ts): category|outside the EU|operators|CDN. */
export function lireCote(couche: Couche, signature: string): Cote {
  const [, , operateurs = "", cdn = ""] = signature.split("|");
  const hotes = couche === "adresses" ? [operateurs] : operateurs.split(";");
  const cles = [...new Set(hotes.flatMap((h) => h.split(",")))].sort();
  return {
    // A server with no operator is said last.
    cles: [...cles.filter((c) => c !== ""), ...cles.filter((c) => c === "")],
    cdn: cdn !== "",
    reseau: cdn,
    serveurs: couche === "adresses" ? 0 : hotes.length,
    muets: couche === "adresses" ? 0 : hotes.filter((h) => h === "").length,
    repartition: operateurs,
  };
}

/** A company of the day's index, or else of the referential with its chain: its name, its seat, the retained one. */
function societeDe(cle: string, societes: IndexSocietes): { nom: string; pays: string; retenu: string | null } | null {
  const duJour = societes.get(cle);
  if (duJour !== undefined) return { nom: duJour.nom, pays: duJour.pays, retenu: duJour.paysRetenu };
  if (!Object.hasOwn(REFERENTIEL.societes, cle)) {
    const suite = REMPLACEES.get(cle);
    return suite === undefined ? null : societeDe(suite, societes);
  }
  const { societe, mere } = chaineDepuisSociete(cle, REFERENTIEL);
  if (societe === null) return null;
  return { nom: societe.nom, pays: societe.pays, retenu: siegeRetenu(societe.pays, mere?.pays ?? null).pays };
}

/** The name of an operator that a signature gives by its key; null for a network that no known company runs. */
export const nomDeLExploitant = (cle: string, societes: IndexSocietes): string | null =>
  societeDe(cle, societes)?.nom ?? null;

/**
 * A company as a sentence names it (never two brackets side by side), or a network, with the country of its seat and,
 * when it counts, its parent's.
 */
function exploitant(cle: string, societes: IndexSocietes, langue: Langue): string {
  const t = dictionnaire(langue).journal.phrase;
  if (cle === "") return t.sansExploitant;
  if (/^AS\d+$/.test(cle)) return t.reseauSeul(cle);
  const connue = societeDe(cle, societes);
  if (connue === null) return t.sansExploitant;
  const nom = (code: string) => nomPays(code, langue) ?? code;
  const situe = (code: string, dit = nom(code)) => (paysHorsUE(code) ? t.horsUE(dit) : dit);
  // The seat that gives the category (the company's or its parent's); null when the parent was not found.
  const retenu = connue.retenu;
  const lieux =
    retenu === null
      ? [situe(connue.pays), t.mereNonTrouvee]
      : retenu === connue.pays
        ? [situe(connue.pays)]
        : [nom(connue.pays), t.mere(situe(retenu, dansLePays(retenu, langue) ?? nom(retenu)))];
  return t.avecLieu(nomDansUneListe(connue.nom, langue), lieux.join(t.separateur));
}

/** « A », « A et B », « A, B et C ». */
const enumerer = (elements: readonly string[], et: string): string =>
  elements.length < 2 ? elements.join("") : `${elements.slice(0, -1).join(", ")}${et}${elements.at(-1)}`;

/** Who serves on one side: « A (France) et B (Suisse, hors UE), avec 1 serveur sur 3 sans exploitant identifié ». */
const operateurs = (couche: Couche, cote: Cote, societes: IndexSocietes, langue: Langue): string => {
  const t = dictionnaire(langue).journal.phrase;
  // Name and email servers with no operator are counted: one of three silent servers answering again is no newcomer.
  const comptes = couche !== "adresses" && cote.cles.includes("");
  const connus = cote.cles.filter((c) => c !== "" || !comptes);
  const qui = enumerer(
    connus.map((c) => exploitant(c, societes, langue)),
    t.et,
  );
  if (!comptes) return qui;
  const muets = t.muets(cote.muets, cote.serveurs);
  return connus.length === 0 ? muets : t.avecMuets(qui, muets);
};

function decrire(couche: Couche, cote: Cote, societes: IndexSocietes, langue: Langue): string {
  const t = dictionnaire(langue).journal.phrase;
  const qui = operateurs(couche, cote, societes, langue);
  switch (couche) {
    case "adresses":
      return cote.cdn ? t.diffuse(qui) : t.heberge(qui);
    case "serveursDeNoms":
      return t.noms(qui);
    case "messagerie":
      return t.courriel(qui);
    default: {
      const jamais: never = couche;
      return jamais;
    }
  }
}

/** The change in one sentence, without the domain's name. */
export function phraseDuChangement(changement: Changement, societes: IndexSocietes, langue: Langue = "fr"): string {
  const t = dictionnaire(langue).journal.phrase;
  const avant = lireCote(changement.couche, changement.avant);
  const apres = lireCote(changement.couche, changement.apres);
  const dire = (cote: Cote) => decrire(changement.couche, cote, societes, langue);
  if (changement.couche !== "adresses") {
    const connus = (cote: Cote): Cote => ({ ...cote, cles: cote.cles.filter((c) => c !== "") });
    const a = connus(avant);
    const b = connus(apres);
    if (a.cles.length === 0 && b.cles.length > 0) return t.precise(dire(b), t.avantInconnu);
    if (b.cles.length === 0 && a.cles.length > 0) return t.precise(dire(a), t.sansDetail);
    if (a.cles.join("|") === b.cles.join("|") && avant.muets !== apres.muets)
      return t.precise(dire(b), apres.muets > 0 ? t.muets(apres.muets, apres.serveurs) : t.tousIdentifies);
  }
  const memes = avant.cdn === apres.cdn && avant.cles.join("|") === apres.cles.join("|");
  if (!memes) {
    // The role is said again only when it changes (hosted by, then delivered by).
    const role = avant.cdn !== apres.cdn;
    return t.puis(dire(avant), role ? dire(apres) : operateurs(changement.couche, apres, societes, langue), role);
  }
  // The same operators before and after. The signature names no server: say only what it shows.
  const enOrdre = (c: Cote) => c.repartition.split(";").sort().join(";");
  const detail =
    avant.serveurs !== apres.serveurs
      ? t.serveurs(avant.serveurs, apres.serveurs)
      : avant.reseau !== apres.reseau
        ? t.autreReseau
        : avant.repartition === apres.repartition
          ? t.autreClassement
          : enOrdre(avant) === enOrdre(apres)
            ? t.autreOrdre
            : t.autreRepartition;
  return t.precise(dire(apres), detail);
}

/** The same, standing alone: with its capital. */
export const avecMajuscule = (phrase: string): string => phrase.charAt(0).toUpperCase() + phrase.slice(1);
