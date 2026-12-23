import { Fragment, isValidElement, type ReactNode } from "react";
import type { Attributs, Forme, Gabarit, Noeud } from "./forme";
import { type Entree, REGISTRE } from "./registre";

const LETTRES = new Map<unknown, readonly [string, Entree]>(
  Object.entries(REGISTRE).map(([lettre, entree]) => [entree.composant, [lettre, entree]]),
);
const COMPOSANT_DU_NAVIGATEUR = Symbol.for("react.client.reference");

/** What the first reading keeps of an element: its tag or its letter, its attributes, its children. */
type Element = { balise: string; attributs: [string, unknown][]; enfants: Lu[]; valeurs?: unknown[] };
type Lu = string | number | Element;

const estPromesse = (v: unknown): v is PromiseLike<unknown> =>
  typeof v === "object" && v !== null && typeof (v as { then?: unknown }).then === "function";
const estListe = (v: unknown): v is Iterable<unknown> =>
  typeof v === "object" && v !== null && typeof (v as { [Symbol.iterator]?: unknown })[Symbol.iterator] === "function";

/** Reads a tree: the site's own components are run, as React would; what is left is tags, texts and pieces for React. */
async function lire(noeud: unknown, sortie: Lu[], pieces: ReactNode[]): Promise<void> {
  const v = estPromesse(noeud) ? await noeud : noeud;
  if (v === null || v === undefined || typeof v === "boolean" || v === "") return;
  if (typeof v === "string" || typeof v === "number" || typeof v === "bigint") {
    // Two texts side by side are one text.
    const avant = sortie.at(-1);
    if (typeof avant === "string") sortie[sortie.length - 1] = avant + String(v);
    else sortie.push(String(v));
    return;
  }
  if (!isValidElement<{ children?: ReactNode }>(v)) {
    if (!estListe(v)) throw new Error("Pli : ce contenu n'est ni un texte, ni un élément, ni une liste.");
    for (const enfant of v) await lire(enfant, sortie, pieces);
    return;
  }
  const { type, props } = v;
  if (type === Fragment) return lire(props.children, sortie, pieces);
  const connu = LETTRES.get(type);
  if (typeof type === "string" || connu !== undefined) {
    const { children, ...reste } = props;
    const attributs = Object.entries(reste).filter(([, valeur]) => valeur !== undefined);
    const ordre = connu?.[1].valeurs;
    const element: Element = { balise: connu?.[0] ?? (type as string), attributs, enfants: [] };
    if (ordre !== undefined) {
      element.valeurs = ordre.map((nom) => (reste as Record<string, unknown>)[nom]);
      element.attributs = attributs.filter(([nom]) => !ordre.includes(nom));
    } else await lire(children, element.enfants, pieces);
    sortie.push(element);
    return;
  }
  // A component of the server is run here; one of the browser, or anything else React knows, is left to React.
  if (typeof type === "function" && (type as { $$typeof?: symbol }).$$typeof !== COMPOSANT_DU_NAVIGATEUR) {
    return lire(await (type as (p: unknown) => unknown)(props), sortie, pieces);
  }
  pieces.push(v);
  sortie.push(pieces.length - 1);
}

const parcourir = (lus: readonly Lu[], f: (e: Element) => void) => {
  for (const x of lus) {
    if (typeof x !== "object") continue;
    f(x);
    parcourir(x.enfants, f);
  }
};

/**
 * Folds a page's content. An attribute that comes back on the same tag goes to the tag's gabarit; one that is said once
 * (an address, an id) stays with its element.
 */
export async function plier(contenu: ReactNode): Promise<Forme> {
  const pieces: ReactNode[] = [];
  const lus: Lu[] = [];
  await lire(contenu, lus, pieces);
  const nombre = new Map<string, number>();
  const cle = (balise: string, attribut: readonly [string, unknown]) => JSON.stringify([balise, attribut]);
  parcourir(lus, (e) => {
    for (const a of e.attributs) nombre.set(cle(e.balise, a), (nombre.get(cle(e.balise, a)) ?? 0) + 1);
  });
  const gabarits: Gabarit[] = [];
  const rangs = new Map<string, number>();
  const rangDe = (balise: string, communs: [string, unknown][]) => {
    const nom = JSON.stringify([balise, communs]);
    let rang = rangs.get(nom);
    if (rang === undefined) {
      rang = gabarits.length;
      gabarits.push(communs.length === 0 ? [balise] : [balise, Object.fromEntries(communs)]);
      rangs.set(nom, rang);
    }
    return rang;
  };
  const ecrire = (x: Lu): Noeud => {
    if (typeof x !== "object") return x;
    const communs: [string, unknown][] = [];
    const propres: [string, unknown][] = [];
    for (const a of x.attributs) ((nombre.get(cle(x.balise, a)) ?? 0) > 1 ? communs : propres).push(a);
    const reste: unknown[] = propres.length === 0 ? [] : [Object.fromEntries(propres) satisfies Attributs];
    return [rangDe(x.balise, communs), ...reste, ...(x.valeurs ?? x.enfants.map(ecrire))];
  };
  const n = lus.map(ecrire);
  return { g: gabarits, n, ...(pieces.length === 0 ? {} : { t: pieces }) };
}
