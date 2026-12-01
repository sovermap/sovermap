// The publisher's name (the owner's point 05, (2)(c)): on the legal notices only, in French and in English, pages kept
// out of the engines' indexes. It is written in no file of the public repository, which the engines read too: the
// server reads it from the environment, EDITEUR_NOM, a variable of the Vercel project (production and previews). Without
// it (the tests, a build on a PC), the page says « a private individual » (docs/juridique.md, § 2.3).
import "server-only";

type Env = Readonly<Record<string, string | undefined>>;

/** A first name and a name: letters, spaces, hyphens, apostrophes and dots, 2 to 80 characters; anything else is none. */
const NOM = /^\p{L}[\p{L}\p{M} .'’-]{0,78}\p{L}$/u;

/** The publisher's name, or null when the environment gives none that reads as a name. */
export function nomDeLEditeur(env: Env = process.env): string | null {
  const nom = (env["EDITEUR_NOM"] ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
  return NOM.test(nom) ? nom : null;
}
