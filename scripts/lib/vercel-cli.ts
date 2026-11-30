// What the maintenance tools read from Vercel's CLI (scripts/entretien/): pure, without the CLI.

/**
 * The JSON object that the CLI prints among its own lines of text (from the first « { » to the last « } »), or null
 * when there is none or it does not parse.
 */
export function jsonDeLaSortie(sortie: string): unknown {
  const debut = sortie.indexOf("{");
  const fin = sortie.lastIndexOf("}");
  if (debut < 0 || fin < debut) return null;
  try {
    return JSON.parse(sortie.slice(debut, fin + 1)) as unknown;
  } catch {
    return null;
  }
}
