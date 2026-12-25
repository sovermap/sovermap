// The institutions that no ministry holds, on the page of the ministries (components/ministeres/Institutions.tsx): one line
// for each site that the day measured, with its operator and the seat that counts, in words. Made-up operators.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Institutions } from "@/components/ministeres/Institutions";
import type { DomaineServi } from "@/lib/donnees/ministeres";
import type { Categorie, IndexSocietes, SocieteIndex } from "@/lib/donnees/radiographie";

const societe = (nom: string, pays: string, paysRetenu: string | null, categorie: Categorie): SocieteIndex => ({
  nom,
  pays,
  mere: null,
  paysMere: null,
  paysRetenu,
  categorie,
  maillons: [],
  controle: null,
  mereCherchee: null,
  domaines: 1,
});
const SOCIETES: IndexSocietes = new Map([
  ["beta", societe("Beta, Inc.", "US", "US", "hors d'Europe")],
  ["gamma", societe("Gamma", "FR", null, "non déterminé")],
]);
const SITES: DomaineServi[] = [
  { domaine: "senat.fr", societe: "beta", categorie: "hors d'Europe", motif: null },
  { domaine: "elysee.fr", societe: "gamma", categorie: "non déterminé", motif: "mere-non-trouvee" },
  { domaine: "ccomptes.fr", societe: null, categorie: "non déterminé", motif: "ne-repond-pas" },
];
const lignes = (langue: "fr" | "en", sites: DomaineServi[] = SITES) => {
  const html = renderToStaticMarkup(createElement(Institutions, { sites, societes: SOCIETES, langue }));
  return [...html.matchAll(/<tr role="row"><th role="rowheader"[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1] ?? "");
};
const texte = (ligne: string) =>
  ligne
    .replace(/<[^>]+>/g, "|")
    .replace(/\|+/g, "|")
    .replace(/\s/g, " ");

describe("the institutions that no ministry holds", () => {
  it("have one line each, in alphabetical order, only when the day measured their site", () => {
    expect(lignes("fr").map(texte)).toEqual([
      "|Cour des comptes|ne répond pas ce jour-là|ccomptes.fr|",
      "|Présidence de la République|Gamma|inconnu, maison mère non trouvée (siège de l’exploitant : France)|elysee.fr|",
      "|Sénat|Beta, Inc.|États-Unis · hors de l’Union|senat.fr|",
    ]);
    expect(lignes("fr", [])).toEqual([]);
  });

  it("lead to the site's own page, and mark a seat outside the European Union", () => {
    const senat = lignes("fr").at(-1) ?? "";
    expect(senat).toContain('href="/radiographie/senat.fr"');
    expect(senat).toContain('<b class="hors-ue">États-Unis');
    expect(lignes("fr")[1]).not.toContain("hors-ue");
  });

  it("keep their French name on the English page, marked as such, with a translation under it", () => {
    const senat = lignes("en").at(-1) ?? "";
    expect(senat).toMatch(
      /href="\/en\/radiographie\/senat\.fr"[^>]*lang="fr"|lang="fr"[^>]*href="\/en\/radiographie\/senat\.fr"/,
    );
    // The site's address stands in its own span, in the font of the addresses.
    expect(texte(senat)).toBe("|Sénat|Beta, Inc.|United States · outside the EU|Senate · |senat.fr|");
  });
});
