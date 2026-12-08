// A change of the journal said in a sentence (C.1 of chantier 5): who served before and who serves now, each with the
// country of its seat, never the collection's raw fields. Pure: the day's index of companies names them, and the
// referential names one the index no longer holds.
import type { Changement, Couche } from "@/lib/donnees/journal";
import { paysHorsUE } from "@/lib/donnees/pays";
import { nomPays, type IndexSocietes } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import type { Langue } from "@/lib/i18n/langue";
import referentiel from "@/referentiels/societes.json";

const REFERENTIEL = referentiel.societes as unknown as Readonly<Record<string, { nom: string; pays: string }>>;

/** One side of a change: the operators' keys, whether a CDN serves, and how many servers (name servers, email). */
export type Cote = { cles: string[]; cdn: boolean; serveurs: number };

/** The collection's signature of a layer (pipeline/publication.ts): category|outside the EU|operators|CDN. */
export function lireCote(couche: Couche, signature: string): Cote {
  const [, , operateurs = "", cdn = ""] = signature.split("|");
  const hotes = couche === "adresses" ? [operateurs] : operateurs.split(";");
  const cles = [...new Set(hotes.flatMap((h) => h.split(",")))].sort();
  return {
    // A server with no operator is said last.
    cles: [...cles.filter((c) => c !== ""), ...cles.filter((c) => c === "")],
    cdn: cdn !== "",
    serveurs: couche === "adresses" ? 0 : hotes.length,
  };
}

/** A company, or a network, with the country of its seat and, when it counts, its parent's. */
function exploitant(cle: string, societes: IndexSocietes, langue: Langue): string {
  const t = dictionnaire(langue).journal.phrase;
  if (cle === "") return t.sansExploitant;
  if (/^AS\d+$/.test(cle)) return t.reseauSeul(cle);
  const duJour = societes.get(cle);
  const connue = duJour ?? (Object.hasOwn(REFERENTIEL, cle) ? REFERENTIEL[cle] : undefined);
  if (connue === undefined) return t.sansExploitant;
  const nom = (code: string) => nomPays(code, langue) ?? code;
  const situe = (code: string) => (paysHorsUE(code) ? t.horsUE(nom(code)) : nom(code));
  // The seat that gives the category (the company's or its parent's); null when the parent was not found.
  const retenu = duJour === undefined ? connue.pays : duJour.paysRetenu;
  const lieux =
    retenu === null
      ? [situe(connue.pays), t.mereNonTrouvee]
      : retenu === connue.pays
        ? [situe(connue.pays)]
        : [nom(connue.pays), t.mere(situe(retenu))];
  return t.avecLieu(connue.nom, lieux.join(t.separateur));
}

/** Who serves on one side, joined: « A (France) et B (États-Unis, hors UE) ». */
const operateurs = (cote: Cote, societes: IndexSocietes, langue: Langue): string =>
  cote.cles.map((c) => exploitant(c, societes, langue)).join(dictionnaire(langue).journal.phrase.et);

function decrire(couche: Couche, cote: Cote, societes: IndexSocietes, langue: Langue): string {
  const t = dictionnaire(langue).journal.phrase;
  const qui = operateurs(cote, societes, langue);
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
  const memes = avant.cdn === apres.cdn && avant.cles.join("|") === apres.cles.join("|");
  if (!memes) {
    // The role is said again only when it changes (hosted by → delivered by).
    const ensuite =
      avant.cdn === apres.cdn
        ? operateurs(apres, societes, langue)
        : decrire(changement.couche, apres, societes, langue);
    return `${decrire(changement.couche, avant, societes, langue)} → ${ensuite}`;
  }
  // The same operators before and after: what changed is their servers.
  const detail =
    avant.serveurs === apres.serveurs
      ? t.autresServeurs
      : `${t.serveurs(avant.serveurs)} → ${t.serveurs(apres.serveurs)}`;
  return t.precise(decrire(changement.couche, apres, societes, langue), detail);
}

/** The same, standing alone: with its capital. */
export const avecMajuscule = (phrase: string): string => phrase.charAt(0).toUpperCase() + phrase.slice(1);
