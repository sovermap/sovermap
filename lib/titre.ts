// The size of a page's title follows the length of the name it carries (chantier 6, E.3): the title of a ministry runs to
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
