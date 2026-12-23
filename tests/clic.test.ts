// What a click on a link does (lib/clic.ts): a page of the site in the same language opens inside the app; everything
// else is left to the browser.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Lien } from "@/components/texte/Lien";
import { adresseDuClic, type Clic } from "@/lib/clic";

const ICI = "https://site.example/societes?page=2";
const vers = (href: string, reste: Partial<Clic> = {}) => adresseDuClic({ href, courante: ICI, ...reste });

describe("adresseDuClic", () => {
  it("opens a page of the site inside the app, with its query and its anchor", () => {
    expect(vers("/pays/etats-unis")).toBe("/pays/etats-unis");
    expect(vers("https://site.example/methode")).toBe("/methode");
    expect(vers("/methode#source")).toBe("/methode#source");
    expect(vers("/societes?page=3")).toBe("/societes?page=3");
    // The same page in another view, or its first page again: a navigation too.
    expect(vers("/societes")).toBe("/societes");
    expect(adresseDuClic({ href: "/en/pays", courante: "https://site.example/en" })).toBe("/en/pays");
  });

  it("leaves to the browser a place in the page being read, the other language, a file, another site", () => {
    for (const adresse of [
      "#haut",
      "/societes?page=2#haut",
      "/en/societes",
      "/en",
      "/flux.xml",
      "/llms.txt",
      "/donnees.csv",
      "https://ailleurs.example/",
      "mailto:contact@site.example",
      "http://[",
    ])
      expect(vers(adresse), adresse).toBeNull();
    expect(adresseDuClic({ href: "/", courante: "https://site.example/en/pays" })).toBeNull();
    // An address that only begins like the English ones is a French page.
    expect(vers("/enquete")).toBe("/enquete");
  });

  it("leaves to the browser a click that asks for a tab, a window or a download", () => {
    expect(vers("/pays", { autrement: true })).toBeNull();
    expect(vers("/pays", { cible: "_blank" })).toBeNull();
    expect(vers("/pays", { cible: "_self" })).toBe("/pays");
    expect(vers("/pays", { cible: null })).toBe("/pays");
    expect(vers("/pays", { telecharge: true })).toBeNull();
  });
});

describe("Lien", () => {
  it("is a plain link, which says only when the page must keep its scroll", () => {
    const rendu = (attributs: Parameters<typeof Lien>[0]) =>
      renderToStaticMarkup(createElement(Lien, attributs, "La page"));
    expect(rendu({ href: "/pays", className: "valeur" })).toBe('<a href="/pays" class="valeur">La page</a>');
    expect(rendu({ href: "/pays?mode=expert", defiler: false })).toBe(
      '<a href="/pays?mode=expert" data-sans-defiler="">La page</a>',
    );
  });
});
