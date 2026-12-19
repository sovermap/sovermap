// The pages a link's intent loads ahead (lib/prechargement.ts): the prepared ones only.
import { describe, expect, it } from "vitest";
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
    for (const adresse of ["/sitemap.xml", "/llms.txt", "/recherche/index.json", "/societes", "/societes#haut", "/methode?x=1", "https://ailleurs.example/", "mailto:a"])
      expect(aPrecharger(adresse, ICI), adresse).toBeNull();
  });
});
