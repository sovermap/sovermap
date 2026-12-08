// The globe's static first image as data: what the server computes (lib/donnees/poster-globe.ts) and the page draws
// (Globe.tsx). Everything is in a 1000 × 1000 square, the one of the live scene's resting view.

/** One stop of a radial gradient: where (0 to 1 of its radius), the colour, and its opacity when it is not full. */
export type Arret = { a: number; couleur: string; opacite?: number };
export type Degrade = { cx: number; cy: number; r: number; arrets: Arret[] };

export type PosterGlobe = {
  /** The land (filled), the coasts and the borders (hairlines), the dots of the graticule: SVG paths. */
  terre: string;
  cotes: string;
  frontieres: string;
  points: string;
  /** The light on the sea, on the land, and the halo round the sphere. */
  mer: Degrade;
  sol: Degrade;
  halo: Degrade;
};
