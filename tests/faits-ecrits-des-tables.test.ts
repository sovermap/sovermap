// The few facts of the tables and of the data that a page writes by hand, against what they say today: a sentence that
// becomes false is red here.
import { describe, expect, it } from "vitest";
import { MINISTERES_CONNUS } from "@/lib/donnees/ministeres-connus";
import { nomPays } from "@/lib/donnees/radiographie";
import { donneesOuvertes as donneesEn } from "@/lib/i18n/en-donnees";
import { radiographieDeSovermap as en } from "@/lib/i18n/en-textes";
import { donneesOuvertes as donneesFr } from "@/lib/i18n/fr-donnees";
import { radiographieDeSovermap as fr } from "@/lib/i18n/fr-textes";
import { chaineDepuisSociete, type ReferentielSocietes } from "@/pipeline/societes";
import as from "@/referentiels/as-societes.json";
import societes from "@/referentiels/societes.json";

/** A page's words in one line, whatever holds them and whatever their spaces and apostrophes. */
const aPlat = (page: unknown) => JSON.stringify(page).replace(/\s/g, " ").replaceAll("’", "'");

describe("the page on Sovermap's own chain", () => {
  const texte = { fr: aPlat(fr), en: aPlat(en) };

  it("names, for each network it writes, the company and the seat that the tables give it", () => {
    for (const [numero, cle] of [
      ["13335", "cloudflare-inc"],
      ["16509", "amazon-com-inc"],
    ] as const) {
      expect((as.as as Record<string, { societe: string }>)[numero]?.societe).toBe(cle);
      const { societe, mere } = chaineDepuisSociete(cle, societes as unknown as ReferentielSocietes);
      // Its own head: the page names no parent company above it.
      expect(mere?.cle).toBe(cle);
      expect(texte.fr).toMatch(
        new RegExp(`AS${numero} d(?:e |')${societe?.nom}, dont le siège est aux ${nomPays(societe?.pays ?? null)}`),
      );
      expect(texte.en).toMatch(
        new RegExp(`AS${numero} of ${societe?.nom}, headquartered in the ${nomPays(societe?.pays ?? null, "en")}`),
      );
    }
  });

  it("names GitHub's parent company and Brevo's seat as the table does", () => {
    const table = societes.societes;
    expect(table["microsoft-corporation"].mere).toBeNull();
    expect(texte.fr).toContain(
      `${table["microsoft-corporation"].nom}, dont le siège est aux ${nomPays(table["microsoft-corporation"].pays)}`,
    );
    expect(texte.en).toContain(
      `${table["microsoft-corporation"].nom}, headquartered in the ${nomPays(table["microsoft-corporation"].pays, "en")}`,
    );
    expect(texte.fr).toContain(`Brevo SAS, dont le siège est en ${nomPays(table.brevo.pays)}`);
    expect(texte.en).toContain(`Brevo SAS, headquartered in ${nomPays(table.brevo.pays, "en")}`);
  });
});

describe("the ministry that the attributions name as a producer", () => {
  it("is named as the directory names it, in both languages", () => {
    const nom = MINISTERES_CONNUS.get("4ca60afd-3886-434c-80bb-f6bc55581323")?.[0] ?? "?";
    for (const { attributions } of [donneesFr, donneesEn]) {
      expect(aPlat(attributions.mesr("1")).toLowerCase()).toContain(nom.toLowerCase());
    }
  });
});
