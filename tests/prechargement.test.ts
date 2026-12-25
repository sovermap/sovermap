// The pages a link's intent loads ahead (lib/prechargement.ts): the prepared ones only.
import { describe, expect, it } from "vitest";
import { montreLaCarte } from "@/components/territoires/charger-carte";
import { A_LA_DEMANDE, TOUTES_LES_FICHES } from "@/lib/cache";
import { chemin, LANGUES } from "@/lib/i18n/langue";
import { aPrecharger } from "@/lib/prechargement";

const ICI = "https://site.example/societes";

describe("aPrecharger", () => {
  it("loads a prepared page, in either language, without its anchor", () => {
    expect(aPrecharger("/pays/etats-unis", ICI)).toBe("/pays/etats-unis");
    expect(aPrecharger("/en/methode#source", ICI)).toBe("/en/methode");
    expect(aPrecharger("/ministeres/ministere-de-l-exemple", ICI)).toBe("/ministeres/ministere-de-l-exemple");
  });

  it("never loads a record page or a view computed on demand: every family of lib/cache.ts", () => {
    for (const langue of LANGUES)
      for (const motif of [...TOUTES_LES_FICHES, ...A_LA_DEMANDE]) {
        const adresse = chemin(langue, motif.replace(/:\w+/, "exemple.example"));
        expect(aPrecharger(adresse, ICI), adresse).toBeNull();
      }
  });

  it("never loads a file, the page already shown, a query, or another site", () => {
    for (const adresse of [
      "/sitemap.xml",
      "/llms.txt",
      "/recherche/index.json",
      "/societes",
      "/societes#haut",
      "/methode?x=1",
      "https://ailleurs.example/",
      "mailto:a",
    ])
      expect(aPrecharger(adresse, ICI), adresse).toBeNull();
  });
});

describe("montreLaCarte", () => {
  it("knows the pages that show the map of the territories, in either language, whatever follows their address", () => {
    for (const langue of LANGUES)
      for (const page of ["/territoires", "/regions/53-bretagne", "/departements/35-ille-et-vilaine"])
        for (const suite of ["", "#tableau", "?page=2"])
          expect(montreLaCarte(chemin(langue, page) + suite), chemin(langue, page) + suite).toBe(true);
  });

  it("asks for nothing anywhere else", () => {
    for (const langue of LANGUES)
      for (const page of [
        "/",
        "/societes",
        "/communes/21350238800019",
        "/groupements/243500139",
        "/methode?de=/territoires",
        "/radiographie/regions.example",
      ])
        expect(montreLaCarte(chemin(langue, page)), chemin(langue, page)).toBe(false);
  });
});
