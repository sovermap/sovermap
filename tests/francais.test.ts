// The data's own French words on an English page (plan K; WCAG 3.1.2, language of parts): a company's control, a
// source's state, an edition's period are marked in French there; on a French page, nothing changes.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AvecDonneesFrancaises, AvecValeurFrancaise, langueDesDonnees } from "@/components/texte/Francais";
import { en } from "@/lib/i18n/en";
import { fr } from "@/lib/i18n/fr";

const rendu = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element);

describe("the data's French words", () => {
  it("say their language on an English page only", () => {
    expect(langueDesDonnees("en")).toBe("fr");
    expect(langueDesDonnees("fr")).toBeUndefined();
  });

  it("mark the value alone inside an English sentence, and leave a French sentence as it was", () => {
    const controle = "société cotée";
    expect(
      rendu(createElement(AvecValeurFrancaise, { langue: "en", phrase: en.societes.controle, valeur: controle })),
    ).toBe(`Control: <span lang="fr">${controle}</span>`);
    expect(
      rendu(createElement(AvecValeurFrancaise, { langue: "fr", phrase: fr.societes.controle, valeur: controle })),
    ).toBe(fr.societes.controle(controle));
    // A sentence that does not hold the value once stays whole.
    expect(
      rendu(createElement(AvecValeurFrancaise, { langue: "en", phrase: () => "Sans valeur", valeur: controle })),
    ).toBe("Sans valeur");
  });

  it("mark each value where it appears in a line of text", () => {
    const ligne = "Source: DINUM, edition 15 (octobre 2026), Licence Ouverte 2.0.";
    expect(rendu(createElement(AvecDonneesFrancaises, { langue: "en", texte: ligne, valeurs: ["octobre 2026"] }))).toBe(
      'Source: DINUM, edition 15 (<span lang="fr">octobre 2026</span>), Licence Ouverte 2.0.',
    );
    expect(rendu(createElement(AvecDonneesFrancaises, { langue: "fr", texte: ligne, valeurs: ["octobre 2026"] }))).toBe(
      ligne,
    );
    expect(rendu(createElement(AvecDonneesFrancaises, { langue: "en", texte: ligne, valeurs: ["mars 2027"] }))).toBe(
      ligne,
    );
  });
});
