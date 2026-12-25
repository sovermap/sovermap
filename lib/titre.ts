// The title of a page has two steps, by what the page is about, never by the length of the day's name: the full size, and
// the smaller one of the pages whose title is a whole question or an official name (the ministries, the territories). On a
// phone, a name with a word that would not hold on a line takes the smaller one too, and the size of a section for a word
// longer still, so that it stays whole. The sizes are in app/globals.css.

/** Where the name of a site may break: after a hyphen or a dot, never inside its ending (« gouv.fr », « rennes.fr »). */
export const morceauxDuNom = (site: string): string[] => site.split(/(?<=[-.])(?!-)(?=.*\.)/);

/** The longest word that the title of a phone holds on one line, at its full size and at the smaller one, in characters. */
const MOT_ENTIER = 15;
const MOT_LONG = 20;

/** The class to add to a title whose words are those: on a phone, a long word takes a smaller title and stays whole. */
function classeDesMots(mots: readonly string[]): string {
  const n = Math.max(...mots.map((m) => [...m].length));
  return n <= MOT_ENTIER ? "" : n <= MOT_LONG ? " nom-insecable" : " nom-insecable mot-long";
}

/** The same for the name of a site. */
export const classeDuNom = (site: string): string => classeDesMots(morceauxDuNom(site));

/** The same for a name of the data, which breaks at its spaces and after its hyphens. */
export const classeDeTitre = (nom: string): string => classeDesMots(nom.split(/[ \u00a0]|(?<=-)/u));
