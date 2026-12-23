// The data's own French words on an English page (plan K; WCAG 3.1.2, language of parts): a company's control, a
// source's state are marked in French there; on a French page, nothing changes. An edition's period is a date: said in
// the page's language.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AvecValeurFrancaise, langueDesDonnees } from "@/components/texte/Francais";
import { periodeDite } from "@/lib/donnees/demarches";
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
    ).toBe(`Who controls this operator: <span lang="fr">${controle}</span>`);
    expect(
      rendu(createElement(AvecValeurFrancaise, { langue: "fr", phrase: fr.societes.controle, valeur: controle })),
    ).toBe(fr.societes.controle(controle));
    // A sentence that does not hold the value once stays whole.
    expect(
      rendu(createElement(AvecValeurFrancaise, { langue: "en", phrase: () => "Sans valeur", valeur: controle })),
    ).toBe("Sans valeur");
  });

  it("leave a date to the page's language: an edition's period", () => {
    expect(periodeDite("octobre 2026", "en")).toBe("October 2026");
    expect(periodeDite("Février 2027", "en")).toBe("February 2027");
    expect(periodeDite("juillet à septembre 2026", "en")).toBe("July à September 2026");
    expect(periodeDite("octobre 2026", "fr")).toBe("octobre 2026");
    // What is not a month stays as its source wrote it.
    expect(periodeDite("T4 2026", "en")).toBe("T4 2026");
  });
});
