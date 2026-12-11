// I.3 of chantier 6: the French typography of every text of the dictionaries, not only of the text pages (which go
// through `typographie()`): a non-breaking space before « : ; ! ? » and « », and between the groups of a number. A text
// written with a plain space there breaks at the end of a line (« DNSSEC » alone on one line, its « : » on the next).
// The review of the whole site found twelve such texts, among them a whole file whose NBSP constant was a plain space.
import { describe, expect, it } from "vitest";
import { fr } from "@/lib/i18n/fr";
import { donneesOuvertes, llms } from "@/lib/i18n/fr-donnees";
import { erreur } from "@/lib/i18n/fr-erreur";
import { NAVIGATEUR_FR } from "@/lib/i18n/navigateur";
import { CARTE_TERRITOIRES_FR } from "@/lib/i18n/navigateur-territoires";

// A letter, a digit, a closing parenthesis or « » or « % » then a plain space then « : ; ! ? »; an opening guillemet then a
// plain space; a number cut by a plain space into groups of three digits.
const MAUVAIS = /[\p{L}\d)»%] [:;!?»]|« |\d \d{3}\b/u;

const feuilles = (v: unknown, chemin: string): [string, string][] => {
  if (typeof v === "string") return [[chemin, v]];
  if (v !== null && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => feuilles(x, `${chemin}.${k}`));
  return [];
};

describe("the French dictionaries", () => {
  it.each([
    ["fr", fr],
    ["donneesOuvertes", donneesOuvertes],
    ["llms", llms],
    ["erreur", erreur],
    ["NAVIGATEUR_FR", NAVIGATEUR_FR],
    ["CARTE_TERRITOIRES_FR", CARTE_TERRITOIRES_FR],
  ] as const)("%s: no plain space before a double punctuation mark", (nom, dictionnaire) => {
    const fautes = feuilles(dictionnaire, nom)
      // The commands shown as code (« sha256sum -c SHA256SUMS ») and the file names are not prose.
      .filter(([chemin]) => !/\.commandes\./u.test(chemin))
      .filter(([, texte]) => MAUVAIS.test(texte))
      .map(([chemin, texte]) => `${chemin} = ${texte.slice(0, 80)}`);
    expect(fautes).toEqual([]);
  });
});
