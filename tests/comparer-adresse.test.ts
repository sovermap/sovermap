// The addresses of « Comparer deux ministères » (chantier 8, D.2): a path for each pair, in one order, prepared at build.
import { describe, expect, it } from "vitest";
import { adresseComparer, ordrePaire, toutesLesPaires } from "@/lib/comparer-adresse";
import { nomCourt } from "@/lib/donnees/ministeres";

describe("the address of a comparison", () => {
  it("writes the pair in the alphabetical order of the two addresses, whichever way it is asked", () => {
    expect(ordrePaire("b", "a")).toEqual(["a", "b"]);
    expect(adresseComparer("fr", "ministere-du-travail", "ministere-de-la-culture")).toBe(
      "/ministeres/comparer/ministere-de-la-culture/ministere-du-travail",
    );
    expect(adresseComparer("en", "ministere-de-la-culture", "ministere-du-travail")).toBe(
      "/en/ministeres/comparer/ministere-de-la-culture/ministere-du-travail",
    );
    // « - » comes before a letter: « de-l-interieur » before « de-la-culture ».
    expect(adresseComparer("fr", "ministere-de-la-culture", "ministere-de-l-interieur")).toBe(
      "/ministeres/comparer/ministere-de-l-interieur/ministere-de-la-culture",
    );
  });

  it("has a page for the form, and one for a ministry chosen", () => {
    expect(adresseComparer("fr")).toBe("/ministeres/comparer");
    expect(adresseComparer("en")).toBe("/en/ministeres/comparer");
    expect(adresseComparer("fr", "ministere-de-la-culture")).toBe("/ministeres/comparer/ministere-de-la-culture");
  });
});

describe("the pairs prepared at build", () => {
  it("holds each pair once, in order, and none of a ministry with itself", () => {
    expect(toutesLesPaires(["c", "a", "b"])).toEqual([
      ["a", "b"],
      ["a", "c"],
      ["b", "c"],
    ]);
    expect(toutesLesPaires(["a", "a", "b"])).toEqual([["a", "b"]]);
    expect(toutesLesPaires(["a"])).toEqual([]);
    expect(toutesLesPaires([])).toEqual([]);
  });

  it("counts n(n-1)/2 pairs for the day's 24 ministries", () => {
    const vingtQuatre = Array.from({ length: 24 }, (_, i) => `ministere-${String(i).padStart(2, "0")}`);
    expect(toutesLesPaires(vingtQuatre)).toHaveLength(276);
  });
});

describe("a ministry's short name", () => {
  it("drops « Ministère de la », « des », « de l’ », « du » and « de », and keeps the first clause", () => {
    expect(nomCourt("Ministère de la Culture")).toBe("Culture");
    expect(nomCourt("Ministère des Transports")).toBe("Transports");
    expect(nomCourt("Ministère de l'Intérieur")).toBe("Intérieur");
    expect(nomCourt("Ministère de l’Agriculture, de l'Agro-alimentaire et de la Souveraineté alimentaire")).toBe(
      "Agriculture",
    );
    expect(nomCourt("Ministère du Travail et des Solidarités")).toBe("Travail et Solidarités");
    expect(nomCourt("Ministère de l'Europe et des Affaires étrangères")).toBe("Europe et Affaires étrangères");
    expect(nomCourt("Ministère de la Transition écologique, de la Biodiversité et des Négociations")).toBe(
      "Transition écologique",
    );
  });

  it("starts with a capital, and leaves whole what is not a « Ministère de… »", () => {
    expect(nomCourt("Ministère des petites et moyennes Entreprises, du Commerce")).toBe(
      "Petites et moyennes Entreprises",
    );
    expect(nomCourt("Premier ministre")).toBe("Premier ministre");
    expect(nomCourt("Centre national de contre-terrorisme (CNCT)")).toBe("Centre national de contre-terrorisme (CNCT)");
    expect(nomCourt("Ministère")).toBe("Ministère");
  });
});
