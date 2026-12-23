// Tests of « in » a place (lib/i18n/lieux.ts): every country of the referential, every région and every département has
// its French preposition and its English one; a place unknown to the tables gives null, never a wrong word.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dansLePays, dansLeTerritoire } from "@/lib/i18n/lieux";
import referentiel from "@/referentiels/pays.json";

describe("in a country", () => {
  it("says it for every country of the referential, in both languages", () => {
    for (const { a2, fr, en } of referentiel.pays) {
      expect(dansLePays(a2, "fr"), `${a2} ${fr}`).toMatch(/^(?:en |au |aux |à |à la |à l’|dans le |dans les )\S/);
      expect(dansLePays(a2, "en"), a2).toMatch(/^in (?:the )?\S/);
      expect(dansLePays(a2, "en"), a2).toContain(en);
    }
  });

  it("knows the ones that a rule by the last letter gets wrong", () => {
    expect(
      ["US", "NL", "GB", "LU", "IL", "MX", "JE", "CY", "RE", "SV", "IR", "CZ"].map((c) => dansLePays(c, "fr")),
    ).toEqual([
      "aux États-Unis",
      "aux Pays-Bas",
      "au Royaume-Uni",
      "au Luxembourg",
      "en Israël",
      "au Mexique",
      "à Jersey",
      "à Chypre",
      "à La Réunion",
      "au Salvador",
      "en Iran",
      "en Tchéquie",
    ]);
    expect(["US", "NL", "GB", "FR", "AE"].map((c) => dansLePays(c, "en"))).toEqual([
      "in the United States",
      "in the Netherlands",
      "in the United Kingdom",
      "in France",
      "in the United Arab Emirates",
    ]);
  });

  it("gives null for no code, or for a code that is no country's", () => {
    for (const langue of ["fr", "en"] as const) {
      expect(dansLePays(null, langue)).toBeNull();
      expect(dansLePays("EU", langue)).toBeNull();
    }
  });
});

describe("in a région, or in a département", () => {
  /** The codes and the names of a pinned copy of the Code officiel géographique. */
  const lieux = (fichier: string, code: string) => {
    const [entete = "", ...lignes] = readFileSync(`referentiels/cog/${fichier}-2026.csv`, "utf8").trim().split("\n");
    const colonnes = entete.trim().split(",");
    return lignes.map((l) => {
      const champs = l.trim().split(",");
      return { code: champs[colonnes.indexOf(code)] ?? "", nom: champs[colonnes.indexOf("libelle")] ?? "" };
    });
  };
  const regions = lieux("regions", "reg");
  const departements = lieux("departements", "dep");
  const dire = (genre: "region" | "departement", code: string) =>
    dansLeTerritoire(
      genre,
      (genre === "region" ? regions : departements).find((x) => x.code === code)!,
      "fr",
    );

  it("says it for each of the 18 régions and of the 101 départements", () => {
    expect([regions.length, departements.length]).toEqual([18, 101]);
    for (const [genre, liste] of [
      ["region", regions],
      ["departement", departements],
    ] as const) {
      for (const lieu of liste) {
        expect(dansLeTerritoire(genre, lieu, "fr"), lieu.nom).toMatch(
          /^(?:en |à |dans l’|dans le |dans la |dans les )\S/,
        );
        // « In Doubs » would read as a slip: a mainland département is said to be one, Paris and the islands go without.
        expect(dansLeTerritoire(genre, lieu, "en"), lieu.nom).toBe(
          genre === "departement" && lieu.code !== "75" && lieu.code.length === 2
            ? `in the ${lieu.code === "90" ? "" : "département of "}${lieu.nom}`
            : `in ${lieu.nom === "La Réunion" ? "Réunion" : lieu.nom}`,
        );
      }
    }
  });

  it("gives each its own word", () => {
    expect(["44", "52", "53", "04", "11"].map((c) => dire("region", c))).toEqual([
      "dans le Grand Est",
      "dans les Pays de la Loire",
      "en Bretagne",
      "à La Réunion",
      "en Île-de-France",
    ]);
    expect(["01", "2A", "14", "23", "13", "35", "75", "974"].map((c) => dire("departement", c))).toEqual([
      "dans l’Ain",
      "en Corse-du-Sud",
      "dans le Calvados",
      "dans la Creuse",
      "dans les Bouches-du-Rhône",
      "en Ille-et-Vilaine",
      "à Paris",
      "à La Réunion",
    ]);
  });

  it("gives null for a code that the tables do not know", () => {
    expect(dansLeTerritoire("departement", { code: "99", nom: "Ailleurs" }, "fr")).toBeNull();
  });
});
