// Every source the collection downloads has a readable name in both languages, so that a source added to the registry shows
// its name on the Quality and Data pages (never its file name), and the two languages name the same sources.
import { describe, expect, it } from "vitest";
import { donneesOuvertes as anglais } from "../lib/i18n/en-donnees";
import { donneesOuvertes as francais } from "../lib/i18n/fr-donnees";
import { SOURCES } from "../pipeline/telechargements";

describe("les noms lisibles des sources", () => {
  it("chaque source téléchargée a son nom, en français et en anglais, et ce nom n'est pas son identifiant", () => {
    for (const { id } of SOURCES) {
      for (const noms of [francais.nomsDesSources, anglais.nomsDesSources] as const) {
        expect(Object.hasOwn(noms, id), id).toBe(true);
        expect(noms[id as keyof typeof noms], id).not.toBe(id);
      }
    }
  });

  it("les deux langues nomment les mêmes sources", () => {
    expect(Object.keys(anglais.nomsDesSources).sort()).toEqual(Object.keys(francais.nomsDesSources).sort());
  });
});
