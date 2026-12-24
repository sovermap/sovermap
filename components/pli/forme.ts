import type { ReactNode } from "react";

// The folded form of a page (Pli.tsx writes it, Deplier.tsx reads it back). Next.js sends the content of a page three
// more times beside its HTML: for the browser to take the page over, for a click that leads to it, for its preload. Each
// of these copies says every tag and every attribute again in full, two to three times the weight of the page itself.
// Folded, a tag with its usual attributes is named by its rank: in the site's own table for those that thousands of pages
// use (communs.ts), else in the page's, where it is written once; what is left is the text.

export type Attributs = Readonly<Record<string, unknown>>;

/** A tag (« li »), or a component of the register by its letter, with the attributes that come back from one to the next. */
export type Gabarit = readonly [balise: string] | readonly [balise: string, attributs: Attributs];

/**
 * A node: a text; an element (the rank of its gabarit, its own attributes if any, then its children, or, for a component
 * of the register that takes its values in order, these values); or the rank of a piece left to React (a number).
 */
export type Noeud = string | number | readonly [gabarit: number, ...reste: unknown[]];

export type Forme = {
  /** The page's own gabarits, whose ranks follow the common ones. */
  readonly g: readonly Gabarit[];
  readonly n: readonly Noeud[];
  /** The pieces left to React: the components that run in the browser. */
  readonly t?: readonly ReactNode[];
  /** The fonts that its words need beyond those that every page waits for (polices.tsx). */
  readonly p?: readonly string[];
};
