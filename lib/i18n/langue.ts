// The site's two languages (decision D5, chantier T11; MEGA C3, part K): French at the site's own addresses, English at
// the same addresses after /en, with the same segments (spec.md, EX-26: « /en/radiographie/<domaine> »). Pure, with no
// dictionary: the server, the browser, next.config.ts and the tests share it. No « @/ » alias here: next.config.ts
// imports it (lib/cache.ts).
import type { fr } from "./fr";

export type Langue = "fr" | "en";

/** French first: the language of the site's own addresses, and the x-default of the alternates (hreflang). */
export const LANGUES: readonly Langue[] = ["fr", "en"];

/** The English pages' prefix. */
export const PREFIXE_ANGLAIS = "/en";

/** The other language: the one the language switch leads to. */
export const autreLangue = (langue: Langue): Langue => (langue === "fr" ? "en" : "fr");

/**
 * A page's address in a language, from its French address: the same, after /en in English (« /ministeres » →
 * « /en/ministeres », « / » → « /en », « /?a=1 » → « /en?a=1 », « /methode#limites » → « /en/methode#limites »).
 */
export function chemin(langue: Langue, cheminFrancais: string): string {
  if (langue === "fr") return cheminFrancais;
  return cheminFrancais === "/" || /^\/[?#]/.test(cheminFrancais)
    ? `${PREFIXE_ANGLAIS}${cheminFrancais.slice(1)}`
    : `${PREFIXE_ANGLAIS}${cheminFrancais}`;
}

/** The French address of a page, from its address in either language (« /en/ministeres » → « /ministeres »). */
export function cheminFrancais(adresse: string): string {
  if (adresse === PREFIXE_ANGLAIS || /^\/en[?#]/.test(adresse)) return `/${adresse.slice(PREFIXE_ANGLAIS.length)}`;
  return adresse.startsWith(`${PREFIXE_ANGLAIS}/`) ? adresse.slice(PREFIXE_ANGLAIS.length) : adresse;
}

/** A dictionary's texts widened to any text: what each language's dictionary gives, key for key, call for call. */
type Elargi<T> = T extends string
  ? string
  : T extends (...args: infer A) => infer R
    ? (...args: A) => Elargi<R>
    : { readonly [K in keyof T]: Elargi<T[K]> };

/** The shape of the site's dictionary (lib/i18n/fr.ts): lib/i18n/en.ts gives the same keys, in the same order. */
export type Dictionnaire = Elargi<typeof fr>;
