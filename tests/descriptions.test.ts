// Tests of the descriptions that name something of the data (a ministry, a company, a domain; chantier 4, G.2): they take
// the words people search, and stay within the engines' length whatever the length of the name, in both languages (the
// end-to-end tests try a short name only). A name past 45 characters is shortened in a description, never in its page.
import { describe, expect, it } from "vitest";
import { en } from "@/lib/i18n/en";
import { fr } from "@/lib/i18n/fr";
import { abrege } from "@/lib/i18n/format";

/** Names as long as the longest the Référentiel and the registers give. */
const NOMS = [
  "Ministère de l’Enseignement supérieur, de la Recherche et de l’Espace et ses services déconcentrés",
  "Société nationale des chemins de fer français, filiale de services numériques de la région",
  "Cour",
];
/** The longest domain names the lists hold. */
const DOMAINES = ["impots.gouv.fr", "service-public-de-la-formation-professionnelle.gouv.fr"];

describe("the description of a name", () => {
  it("keeps a name that fits, and cuts a long one at a space with an ellipsis, never in the middle of a word", () => {
    expect(abrege("Ministère de la Culture", 45)).toBe("Ministère de la Culture");
    const court = abrege(NOMS[0] ?? "", 45);
    expect(court.length).toBeLessThanOrEqual(45);
    expect(court.endsWith("…")).toBe(true);
    expect(NOMS[0]?.startsWith(court.slice(0, -1))).toBe(true);
    expect(NOMS[0]?.charAt(court.length - 1)).toBe(" ");
    expect(abrege("Averylongwordwithoutanyspaceinitatall-and-more-and-more", 20)).toBe("Averylongwordwithou…");
  });

  it("stays between 50 and 180 characters for a ministry, a company and a Radiographie, in French and in English", () => {
    for (const [langue, d] of [
      ["fr", fr],
      ["en", en],
    ] as const) {
      for (const nom of NOMS) {
        for (const description of [d.ministeres.descriptionPage(nom), d.societes.descriptionPage(nom)]) {
          expect(description.length, `${langue} : ${nom}`).toBeGreaterThanOrEqual(50);
          expect(description.length, `${langue} : ${nom}`).toBeLessThanOrEqual(180);
        }
      }
      for (const domaine of DOMAINES) {
        const description = d.radiographie.description(domaine);
        expect(description.length, `${langue} : ${domaine}`).toBeGreaterThanOrEqual(50);
        expect(description.length, `${langue} : ${domaine}`).toBeLessThanOrEqual(180);
        // The domain itself is never shortened: it is what is searched.
        expect(description).toContain(domaine);
      }
    }
  });

  it("says « served » of a company's sites, the Atlas's word: its index counts the operators of the name servers and of the mail too", () => {
    for (const d of [fr, en]) {
      expect(d.societes.titrePage("Exemple")).toMatch(/servis|served/);
      expect(d.societes.descriptionPage("Exemple")).toMatch(/servis|served/);
      expect(d.societes.titreMeta).toMatch(/servent|serve/);
      expect(
        JSON.stringify([d.societes.titrePage("X"), d.societes.descriptionPage("X"), d.societes.titreMeta]),
      ).not.toMatch(/hébergés ou diffusés|hosted or delivered|hébergent ou diffusent|host or deliver/);
    }
  });

  it("gives a region and a department of one name (the overseas ones) two descriptions, each saying its level, within the engines' length", () => {
    for (const [langue, d] of [
      ["fr", fr],
      ["en", en],
    ] as const) {
      for (const nom of ["La Réunion", "Guadeloupe", "Martinique"]) {
        const region = d.territoires.descriptionRegion(nom);
        const departement = d.territoires.descriptionDepartement(nom);
        expect(region, `${langue} : ${nom}`).not.toBe(departement);
        expect(region).toMatch(/région|region/);
        expect(departement).toMatch(/département|department/);
        for (const description of [region, departement]) {
          expect(description.length, `${langue} : ${nom}`).toBeGreaterThanOrEqual(50);
          expect(description.length, `${langue} : ${nom}`).toBeLessThanOrEqual(180);
        }
      }
    }
  });

  it("takes the words searched in the titles of the two lists, and keeps their headings", () => {
    expect(fr.ministeres.titreMeta).toContain("qui héberge");
    expect(en.ministeres.titreMeta).toContain("who hosts");
    expect(fr.ministeres.titre).toBe("Les ministères");
    expect(fr.societes.titre).toBe("Les sociétés et organismes");
  });
});
