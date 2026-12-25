// The JS mirror of the tokens of app/globals.css, for what CSS cannot reach: the still image of the globe, written by the
// server, and the live one read their colours here. One direction: Brume geste (Brume douce, finished by hand: DESIGN.md §3
// and §4). A test checks that the page colours here are those of app/globals.css.

/** The colours of a light, from its brightest place to its darkest. */
type Quatre = readonly [string, string, string, string];
type Trois = readonly [string, string, string];

export type Jetons = {
  fond: string;
  encre: string;
  discret: string;
  accent: string;
  /**
   * The planet: a night blue, its lands a step lighter, the European Union another. The accent made luminous always means
   * « outside the EU » (`filHorsUE`); `filUE` is a luminous neutral, for the countries inside it. `bord` is the light that
   * the edge of the planet takes; the glow outside it is drawn by the stylesheet, with the accent.
   */
  terre: {
    mer: Quatre;
    sol: Quatre;
    union: Quatre;
    lisere: Quatre;
    cotes: Quatre;
    frontieres: Trois;
    frontieresEurope: Trois;
    bord: string;
    filHorsUE: string;
    filUE: string;
    /** The thread under the pointer. */
    filAllume: string;
    france: string;
  };
};

export const JETONS: Jetons = {
  fond: "#D7DADD",
  encre: "#20252C",
  discret: "#4D555D",
  accent: "#1F45B0",
  terre: {
    mer: ["#1D3454", "#13243C", "#0A1525", "#040912"],
    sol: ["#3D536E", "#2A3D55", "#162536", "#09111B"],
    union: ["#5F7894", "#4A617D", "#2E4259", "#142130"],
    lisere: ["#28446C", "#1B3050", "#0F1D31", "#060D17"],
    cotes: ["#93A9C2", "#62788F", "#33465B", "#1E2B3A"],
    frontieres: ["#5F7590", "#33455A", "#182432"],
    frontieresEurope: ["#8296AD", "#62778F", "#2A394B"],
    bord: "#4470EA",
    filHorsUE: "#6489FF",
    filUE: "#E6ECF2",
    filAllume: "#FFFFFF",
    france: "#FFFFFF",
  },
};
