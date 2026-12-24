// The size of a page's title follows the length of the name it carries: the title of a ministry runs to
// about 120 characters and filled six giant lines. Four steps, the class of the step; the sizes are in app/globals.css.

/** The longest title of each step, in characters; beyond the last, the smallest size. */
export const PALIERS_DE_TITRE = [
  { jusqua: 40, classe: "" },
  { jusqua: 70, classe: " titre-long" },
  { jusqua: 100, classe: " titre-tres-long" },
] as const;

/** The class to add to a page's title for a name of this length: "" for a short one, else a leading space and the class. */
export function classeDeTitre(nom: string): string {
  const n = [...nom].length;
  for (const p of PALIERS_DE_TITRE) if (n <= p.jusqua) return p.classe;
  return " titre-immense";
}

/** Where the name of a site may break: after a hyphen or a dot, never inside its ending (« gouv.fr », « rennes.fr »). */
export const morceauxDuNom = (site: string): string[] => site.split(/(?<=[-.])(?!-)(?=.*\.)/);

/** The longest word that a phone's title holds on one line, at its full size and at the smaller one, in characters. */
const MOT_ENTIER = 15;
const MOT_LONG = 20;

/** The class to add to the title of a site: on a phone, a long word takes a smaller title and stays whole. */
export function classeDuNom(site: string): string {
  const n = Math.max(...morceauxDuNom(site).map((m) => m.length));
  return n <= MOT_ENTIER ? "" : n <= MOT_LONG ? " mot-long" : " mot-tres-long";
}
