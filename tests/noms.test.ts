// The name of an operator inside a sentence (lib/i18n/noms.ts): the nature that the referential writes after a name stays
// in the tables, and a name that begins with a common noun, or an acronym that French says so, takes its article. Held to
// every name of the referential, so that a new one cannot read wrong in the first sentence of a page.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { estUnMinistere, nomCourt, slugMinistere } from "@/lib/donnees/ministeres";
import { slugTerritoire } from "@/lib/donnees/territoires";
import { nomAffiche, nomDansLaPhrase, nomDansUneListe } from "@/lib/i18n/noms";
import { comparable } from "@/lib/recherche";
import { typographie } from "@/lib/typographie";
import referentiel from "@/referentiels/societes.json";

const NOMS = Object.values(referentiel.societes).map((s) => s.nom);
const lisible = (texte: string) => texte.replaceAll("\u00a0", " ");

describe("the name of an operator inside a sentence", () => {
  it("is said as anyone would say it, in both languages, and at the start of a sentence", () => {
    const cas = [
      ["OVH SAS", "OVH SAS", "OVH SAS", "OVH SAS"],
      ["RENATER (groupement d'intérêt public)", "RENATER", "RENATER", "RENATER"],
      ["INRS (association)", "l’INRS", "L’INRS", "INRS"],
      ["Sénat", "le Sénat", "Le Sénat", "the Sénat"],
      [
        "Direction interministérielle du numérique (DINUM)",
        "la Direction interministérielle du numérique (DINUM)",
        "La Direction interministérielle du numérique (DINUM)",
        "the Direction interministérielle du numérique (DINUM)",
      ],
      [
        "Ministère de l'Europe et des Affaires étrangères",
        "le ministère de l’Europe et des Affaires étrangères",
        "Le ministère de l’Europe et des Affaires étrangères",
        "the Ministère de l’Europe et des Affaires étrangères",
      ],
      [
        "Hospices civils de Lyon",
        "les Hospices civils de Lyon",
        "Hospices civils de Lyon",
        "the Hospices civils de Lyon",
      ],
      ["Red.es, entité publique d'entreprise (entidad pública empresarial)", "Red.es", "Red.es", "Red.es"],
      [
        "Conseil de l'Europe (organisation internationale)",
        "le Conseil de l’Europe",
        "Le Conseil de l’Europe",
        "the Council of Europe",
      ],
      [
        "Commission européenne (institution de l'Union européenne)",
        "la Commission européenne",
        "La Commission européenne",
        "the European Commission",
      ],
      [
        "SAS de Lyon (SIREN 539797936)",
        "SAS de Lyon (SIREN 539 797 936)",
        "SAS de Lyon (SIREN 539 797 936)",
        "SAS de Lyon (SIREN 539 797 936)",
      ],
    ] as const;
    for (const [nom, francais, debut, anglais] of cas) {
      expect(lisible(nomDansLaPhrase(nom, "fr")), nom).toBe(francais);
      expect(lisible(nomDansLaPhrase(nom, "fr", true)), nom).toBe(debut);
      expect(lisible(nomDansLaPhrase(nom, "en")), nom).toBe(anglais);
    }
  });

  it("is said by its acronym in a list where a number follows it in brackets", () => {
    const cas = [
      ["Société française du radiotéléphone (SFR)", "SFR", "SFR"],
      ["Direction interministérielle du numérique (DINUM)", "la DINUM", "DINUM"],
      ["Institut national de l'audiovisuel (INA)", "l’INA", "INA"],
      // An acronym that begins with a consonant takes « le », and a nature written after the brackets is left out.
      [
        "Institut de mathématiques et d'informatique de l'Université de Lettonie (LUMII), institut scientifique de l'Université",
        "le LUMII",
        "LUMII",
      ],
      ["RENATER (groupement d'intérêt public)", "RENATER", "RENATER"],
      ["OVH SAS", "OVH SAS", "OVH SAS"],
    ] as const;
    for (const [nom, francais, anglais] of cas)
      expect([nomDansUneListe(nom, "fr"), nomDansUneListe(nom, "en")], nom).toEqual([francais, anglais]);
    // No name of the referential then ends with an acronym in brackets of its own.
    for (const nom of NOMS) expect(nomDansUneListe(nom, "fr"), nom).not.toMatch(/\([A-Z]{3,}\)$/);
  });

  it("keeps no nature, whatever the name of the referential, and never loses the name itself", () => {
    for (const nom of NOMS) {
      const dit = nomDansLaPhrase(nom, "fr");
      expect(dit, nom).not.toMatch(
        /(?:\(|, )(?:association|école|entité|entreprise|établissement|fondation|groupement)/,
      );
      expect(dit, nom).not.toMatch(/(?:\(|, )(?:institut|institution|organisation) /);
      const reste = dit.replace(/^(?:la |le |les |l’)/, "");
      expect(reste.length, nom).toBeGreaterThanOrEqual(2);
      expect(typographie(nom).toLowerCase().startsWith(reste.toLowerCase()), `${nom} : ${dit}`).toBe(true);
    }
  });

  it("gives its article to every name that begins with the common noun of an institution", () => {
    const noms =
      /^(?:Agence|Assemblée|Association|Autorité|Bibliothèque|Bureau|Caisse|Centre|Chambre|Collectivité|Comité|Commission|Commune|Communauté|Conseil|Consortium|Cour|Département|Direction|École|Établissement|Fédération|Fondation|Groupement|Haute|Hospices|Institut|Mairie|Métropole|Ministère|Office|Préfecture|Régie|Région|Sénat|Service|Société|Syndicat|Union|Université|Ville) /;
    for (const nom of NOMS.filter((n) => noms.test(n)))
      expect(nomDansLaPhrase(nom, "fr"), `${nom} : its first word is missing from ARTICLES`).toMatch(
        /^(?:la |le |les |l’)/,
      );
  });

  it("says every association by an article: the acronyms of the others are names of their own", () => {
    const associations = NOMS.filter((n) => n.endsWith("(association)"));
    expect(associations.length).toBeGreaterThan(0);
    for (const nom of associations) expect(nomDansLaPhrase(nom, "fr"), nom).toMatch(/^(?:la |le |les |l’)/);
  });
});

describe("the name of an operator in a table", () => {
  it("keeps its nature, with the apostrophes of French typography", () => {
    expect(nomAffiche("RENATER (groupement d'intérêt public)", "fr")).toBe("RENATER (groupement d’intérêt public)");
    for (const nom of NOMS) expect(nomAffiche(nom, "fr"), nom).toBe(typographie(nom));
  });

  it("gives its nature in English, and the English name of the few bodies that have one", () => {
    expect(nomAffiche("RENATER (groupement d'intérêt public)", "en")).toBe("RENATER (public consortium, GIP)");
    expect(nomAffiche("Conseil de l'Europe (organisation internationale)", "en")).toBe(
      "Council of Europe (international organisation)",
    );
    expect(nomAffiche("Red.es, entité publique d'entreprise (entidad pública empresarial)", "en")).toBe(
      "Red.es, public business entity (entidad pública empresarial)",
    );
    expect(nomAffiche("OVH SAS", "en")).toBe("OVH SAS");
    // No French nature is left in any name of the referential.
    for (const nom of NOMS)
      expect(nomAffiche(nom, "en"), nom).not.toMatch(
        /(?:\(|, )(?:école|entité|entreprise|établissement|fondation|groupement|institut |institution de|organisation inter)/,
      );
  });
});

describe("the typography of a name", () => {
  it("changes neither the address of a page, nor what a search finds", () => {
    const lieux = ["communes", "departements", "regions", "ctcd", "comer", "communes-comer"].flatMap((fichier) =>
      readFileSync(`referentiels/cog/${fichier}-2026.csv`, "utf8")
        .split("\n")
        .flatMap((ligne) => ligne.split(",").filter((champ) => champ.includes("'"))),
    );
    expect(lieux.length).toBeGreaterThan(900);
    for (const nom of lieux) {
      const ecrit = typographie(nom);
      expect(ecrit).not.toContain("'");
      expect(slugTerritoire(ecrit), nom).toBe(slugTerritoire(nom));
      expect(comparable(ecrit), nom).toBe(comparable(nom));
    }
    const ministere = "Ministère de l'Enseignement supérieur, de la Recherche et de l'Espace";
    expect(slugMinistere(typographie(ministere))).toBe(slugMinistere(ministere));
    expect(estUnMinistere(typographie(ministere))).toBe(true);
    expect(nomCourt(typographie(ministere))).toBe("Enseignement supérieur");
  });
});
