// What the page (Globe.tsx) and its live scene (moteur.ts, rendu.ts, etiquettes.ts) say to each other.
import type { CarteEcrite, Fil } from "./geo";
import type { Boite, Cadre, Vue } from "./vue";

export type Etat = { lat: number; lon: number; zoom: number };

/** What the page asks of the live scene: it owns its loop and its size, the page owns the pointer. Positions in CSS pixels. */
export type Scene = {
  /** Turns the globe with the pointer, by so many pixels; `lacher`: the pointer has left it, it goes on for a moment. */
  glisser(dx: number, dy: number): void;
  lacher(): void;
  /** Zooms by a factor (more than 1 comes closer); the place under the pointer stays under it. */
  zoomer(facteur: number, x?: number, y?: number): void;
  recentrer(): void;
  /** Is this point of the scene on the planet? */
  surLaTerre(x: number, y: number): boolean;
  /** The country under the pointer: a point or a thread within `tolerance` pixels first, then the land. */
  trouver(x: number, y: number, tolerance: number): string | null;
  /** Lights the thread and the name of a country (null: none). */
  survoler(code: string | null): void;
  /** Reads the names of the page again, once they have changed. */
  remesurer(): void;
  /** The view; the zoom is the one it goes to. */
  etat(): Etat;
  /** A small image of the globe as it is (a data address), for the next page to show at once. */
  instantane(largeurMax: number): string | null;
  liberer(): void;
};

/** The live scene as the tests read it (`window.__sovermap3d`). */
export type Mesure = {
  pret: boolean;
  /** How many images were drawn, the density of the last one, the frame rates of the moves. */
  images: number;
  dpr: number;
  fps: number[];
  /** The whole camera, and the names as placed. */
  vue(): Vue & { zoom: number };
  noms(): Boite[];
};
declare global {
  interface Window {
    __sovermap3d?: Mesure;
    /** Set by the filming script only: a steady quality, whatever the frame rate. */
    __sovermapQualiteFixe?: boolean;
  }
}

/** The names over the globe (etiquettes.ts). */
export type Etiquettes = {
  /** Reads the names again: their sizes and the places the stylesheet gives them. */
  mesurer(): void;
  /** Places the names for a view, and gives back the boxes of those that are seen. */
  placer(v: Vue, zoom: number, allume: string | null): Boite[];
};

export type Options = {
  boite: HTMLElement;
  toile: HTMLCanvasElement;
  carte: CarteEcrite;
  origine: Fil;
  fils: readonly Fil[];
  /** The place of the globe at rest in the box, and whether it stands behind the text (a computer) or under it. */
  repos: () => Cadre & { large: boolean };
  etiquettes: Etiquettes;
  /** The visitor asked for less motion: the globe answers, it never glides. */
  reduit: boolean;
  /** The view of the previous page of the session (the language switch keeps it), or null. */
  reprise: Etat | null;
  /** The live scene shows something else than the still image (true), or the browser took the graphics card back (false): the
      still image then returns. */
  surImage: (dessinee: boolean) => void;
  /** The card is not given back: the still image stays for good. */
  surEchec: () => void;
};

/** Where the inside of a box starts in the window: what is placed in it is counted from there, not from its border. */
export function coinDe(boite: HTMLElement): { left: number; top: number } {
  const r = boite.getBoundingClientRect();
  return { left: r.left + boite.clientLeft, top: r.top + boite.clientTop };
}
