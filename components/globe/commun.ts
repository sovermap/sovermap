// What the page (Globe.tsx) and its live scene (moteur.ts, dessin.ts) say to each other.
import type { Jetons } from "@/lib/design/tokens";
import type { CarteEcrite, Fil } from "./geo";

export type Etat = { lat: number; lon: number; zoom: number };

/** What the page asks of the scene; the page owns the loop, the pointer and the labels. */
export type Scene = {
  /** Moves the globe on by `dt` seconds and draws it if anything changed (or in any case, with `encore`): true when an image was drawn. */
  dessiner(t: number, dt: number, encore?: boolean): boolean;
  taille(largeur: number, hauteur: number, dpr: number): void;
  glisser(dx: number, dy: number): void;
  lacher(): void;
  /** The country under a pointer position (normalised, -1 to 1): a point or a thread within `tolerance` pixels first, then the land. */
  trouver(nx: number, ny: number, tolerance?: number): string | null;
  /** Lights the thread of a country (null: none). */
  survoler(code: string | null): void;
  centrer(code: string | null): void;
  recentrer(): void;
  /** Zooms by a factor (more than 1 comes closer), towards a pointer position when given. */
  zoomer(facteur: number, nx?: number, ny?: number): void;
  /** The view (the zoom is its target) and what the labels need to place themselves. */
  etat(): Etat & { distance: number; aspect: number };
  /** The greatest zoom: the camera at its nearest (the round window on a region). */
  zoomMax: number;
  /** Has nothing been asked of the globe yet (no turn, zoom, flight or recentring)? */
  enRepos(): boolean;
  /** Is the scene on the graphics card? No while the browser has taken the card back. */
  prete(): boolean;
  /** A small image of the globe as drawn now (a data address), for the next page to show at once. */
  instantane(largeurMax: number): string | null;
  liberer(): void;
};
export type Options = {
  canvas: HTMLCanvasElement;
  carte: CarteEcrite;
  fils: Fil[];
  origine: Fil;
  jetons: Jetons;
  reduit: boolean;
  /** The view of the previous page of the session (the language switch keeps it), or null. */
  reprise: Etat | null;
  /** The view left the resting one (or a thread was lit): the live lines have taken over from the poster's. */
  surMouvement?: () => void;
  /** « Recentrer » has landed on the resting view. */
  surRetour?: () => void;
};

/** Easing used by the centring. */
export const adoucir = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
