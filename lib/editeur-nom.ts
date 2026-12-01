// The publisher's name (the owner's point 05, (2)(c)): on the legal notices only, in French and in English, pages kept
// out of the engines' indexes. It is written in no file of the public repository, which the engines read too: the
// server reads it from the environment, EDITEUR_NOM, a variable of the Vercel project (production and previews). Without
// it (the tests, a build on a PC), the page says « a private individual », and probe:prod, behind an open door, sees it
// (scripts/lib/mentions-controle.ts) (docs/juridique.md, § 2.3).
import "server-only";

type Env = Readonly<Record<string, string | undefined>>;

/** A word of a name: letters (and their marks), joined by hyphens or apostrophes; or an initial with its dot. */
const MOT = /^(?:\p{L}\p{M}*\.|\p{L}[\p{L}\p{M}]*(?:['’-]\p{L}[\p{L}\p{M}]*)*)$/u;

/**
 * The publisher's name, or null when the environment gives none that reads as a first name and a name: one line, two
 * to four words, letters only, 80 characters at most (a second line, a city, a sentence, digits or markup: null).
 */
export function nomDeLEditeur(env: Env = process.env): string | null {
  const brut = (env["EDITEUR_NOM"] ?? "").normalize("NFC").trim();
  if (brut.length > 80 || /[\r\n\t]/.test(brut)) return null;
  const mots = brut.split(/ +/);
  if (mots.length < 2 || mots.length > 4 || !mots.every((m) => MOT.test(m))) return null;
  return mots.join(" ");
}
