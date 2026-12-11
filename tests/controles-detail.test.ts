// The detailed statement of who controls a company, in English (chantier 6, F.3): every statement of the referential has its
// translation, which keeps every figure and every date, and is read whole by the pages.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { controleDetailEn, TRADUCTIONS_DU_CONTROLE } from "@/lib/i18n/controles-detail";
import { LONGUEUR_MAX_CONTROLE } from "@/lib/donnees/radiographie";

const societes = (
  JSON.parse(readFileSync("referentiels/societes.json", "utf8")) as {
    societes: Record<string, { controle?: string }>;
  }
).societes;
const avec = Object.entries(societes).flatMap(([cle, s]) => (s.controle ? ([[cle, s.controle]] as const) : []));

const MOIS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
/** A French date « 12/12/2025 » as an English page writes it, « 12 December 2025 ». */
const dateEnAnglais = (texte: string) =>
  texte.replace(
    /(\d{2})\/(\d{2})\/(\d{4})/g,
    (_, j: string, m: string, a: string) => `${Number(j)} ${MOIS[Number(m) - 1]} ${a}`,
  );
/** Every number of a text, a decimal comma and a decimal point alike, in order of size and not of place. */
const nombres = (texte: string) => (texte.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", ".")).sort();

describe("the statements of control, in English", () => {
  it("every statement of the referential is translated, from the statement as the referential writes it", () => {
    expect(avec.filter(([cle, fr]) => controleDetailEn(cle, fr) === null).map(([cle]) => cle)).toEqual([]);
  });

  it("holds nothing for a company that has no statement any more", () => {
    const cles = new Set(avec.map(([cle]) => cle));
    expect(Object.keys(TRADUCTIONS_DU_CONTROLE).filter((cle) => !cles.has(cle))).toEqual([]);
  });

  it("an English text is not the French one, and it is shown only for the statement it translates", () => {
    for (const [cle, fr] of avec) {
      const en = controleDetailEn(cle, fr) ?? "";
      expect(en, cle).not.toBe(fr);
      expect(controleDetailEn(cle, `${fr} (changé)`), cle).toBeNull();
    }
  });

  it("keeps every figure and every date of the French", () => {
    for (const [cle, fr] of avec) {
      const en = controleDetailEn(cle, fr) ?? "";
      expect(nombres(en), cle).toEqual(nombres(dateEnAnglais(fr)));
    }
  });

  it("says nothing in French, but the names and quotations it keeps", () => {
    const gardes = [
      /“[^”]*”/g,
      /Institut Mines-Télécom/g,
      /Autorité de la concurrence/g,
      /Journal officiel/g,
      /Dassault Systèmes/g,
      /BNP Paribas Développement/g,
      /pública/g,
      /empresarial/g,
    ];
    const francais =
      /\b(société|sociétés|personnes|physiques|contrôlée|établissement|détient|selon|rapport|décision|famille|actionnaire|aucun|aucune)\b/i;
    for (const [cle, fr] of avec) {
      let en = controleDetailEn(cle, fr) ?? "";
      for (const g of gardes) en = en.replace(g, "");
      expect(en, cle).not.toMatch(francais);
    }
  });

  it("is read whole: no statement of the referential is longer than what the page reads", () => {
    expect(avec.filter(([, fr]) => fr.length > LONGUEUR_MAX_CONTROLE).map(([cle]) => cle)).toEqual([]);
  });
});
