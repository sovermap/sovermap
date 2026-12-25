// The look of the globe, as numbers. All its light is a few radial gradients and flat strokes laid on the disc (the unit is
// its radius, the origin its centre, y down): the still image, an SVG, and the graphics card's programs read the same
// numbers, so that the live globe takes the place of the still one without a change to be seen. The colours are the
// site's (lib/design/tokens.ts).
import { JETONS } from "@/lib/design/tokens";

export type Arret = readonly [a: number, couleur: string];
export type Degrade = { x: number; y: number; r: number; arrets: readonly Arret[] };
export type Trait = { couleur: Degrade; largeur: number };

const { terre } = JETONS;
/** The light comes from above, a little to the left: Europe is its brightest place. */
const lumiere = (...arrets: Arret[]): Degrade => ({ x: -0.2, y: -0.62, r: 1.7, arrets });
const enQuatre = ([a, b, c, d]: readonly [string, string, string, string], milieu = 0.25, loin = 0.55) =>
  lumiere([0, a], [milieu, b], [loin, c], [1, d]);
const enTrois = ([a, b, c]: readonly [string, string, string], milieu: number) => lumiere([0, a], [milieu, b], [1, c]);

export const STYLE = {
  mer: enQuatre(terre.mer),
  sol: enQuatre(terre.sol),
  /** The European Union, a step lighter than the other lands. */
  union: enQuatre(terre.union),
  /** The light that the edge of the planet takes, inside it: one colour, more and more present. */
  bord: {
    x: 0.04,
    y: 0.07,
    r: 1.085,
    couleur: terre.bord,
    arrets: [
      [0, 0],
      [0.86, 0],
      [0.95, 0.12],
      [1, 0.46],
    ],
  },
  /** The shallows along the coasts. */
  lisere: { couleur: enQuatre(terre.lisere), largeur: 4 },
  cotes: { couleur: enQuatre(terre.cotes, 0.3, 0.6), largeur: 0.8 },
  frontieres: { couleur: enTrois(terre.frontieres, 0.5), largeur: 0.7 },
  frontieresEurope: { couleur: enTrois(terre.frontieresEurope, 0.3), largeur: 0.8 },
  fils: {
    /** One fibre for so many domains; one pixel of width for so many, on a globe of this radius (px). */
    parFibre: 50,
    domainesParPx: 22.3,
    rayon: 618,
    /** How sharp the two ends of a bundle are: 1 is a spindle; more, finer points. */
    galbe: 1.4,
    /** How high a thread rises, in radii. */
    hauteur: 0.03,
    largeur: 1.1,
    opacite: 0.85,
    hors: terre.filHorsUE,
    ue: terre.filUE,
    allume: terre.filAllume,
  },
  france: { rayon: 4, couleur: terre.france },
} as const;

/** A thread that goes behind the planet fades over its last stretch before the edge (24 px on a computer), in radii. */
export const FONDU = 24 / STYLE.fils.rayon;
