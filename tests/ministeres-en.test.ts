// The English words of the ministries' names (F.15): descriptive, never official, none for an unknown name.
import { describe, expect, it } from "vitest";
import { slugMinistere } from "@/lib/donnees/ministeres";
import { traductionMinistere } from "@/lib/donnees/ministeres-en";

describe("the ministries' descriptive translations (F.15)", () => {
  it("finds a name whatever its apostrophes, accents or case, and says nothing of one it does not know", () => {
    expect(traductionMinistere("Ministère de la Culture")).toBe("Ministry of Culture");
    expect(traductionMinistere("Ministère de l'Éducation nationale")).toBe("Ministry of National Education");
    expect(traductionMinistere("Ministère de l’Éducation nationale")).toBe("Ministry of National Education");
    expect(traductionMinistere("ministère de la culture")).toBe("Ministry of Culture");
    expect(traductionMinistere("Un service qui n'existe pas")).toBeNull();
    expect(traductionMinistere("")).toBeNull();
  });

  it("has an English line for each of the 24 entries of the day's list (the real names of 02/12/2026)", () => {
    const noms = [
      "Ministère de la Ville et du Logement",
      "Ministère de la Transition écologique, de la Biodiversité et des Négociations internationales sur le Climat et la Nature",
      "Ministère des Transports",
      "Ministère des Outre-mer",
      "Ministère des Sports, de la Jeunesse et de la Vie associative",
      "Ministère de l'Éducation nationale",
      "Ministère de l’Agriculture, de l'Agro-alimentaire et de la Souveraineté alimentaire",
      "Ministère de l’Enseignement supérieur, de la Recherche et de l'Espace",
      "Ministère de l’Aménagement du Territoire et de la Décentralisation",
      "Ministère de la Justice",
      "Secrétariat de l'Observatoire des impacts environnementaux du numérique",
      "Ministère de l'Action et des Comptes publics",
      "Premier ministre",
      "Ministère de l'Europe et des Affaires étrangères",
      "Secrétariat du Conseil de défense et de sécurité nationale",
      "Centre national de contre-terrorisme (CNCT)",
      "Ministère de l’Économie, des Finances et de la Souveraineté industrielle, énergétique et numérique",
      "Ministère des Armées et des Anciens combattants",
      "Ministère des petites et moyennes Entreprises, du Commerce, de l'Artisanat, du Tourisme et du Pouvoir d'achat",
      "Ministère de la Santé, des Familles, de l’Autonomie et des Personnes handicapées",
      "Médiation du crédit aux entreprises",
      "Ministère de la Culture",
      "Ministère du Travail et des Solidarités",
      "Ministère de l'Intérieur",
    ];
    expect(noms).toHaveLength(24);
    const traductions = new Set<string>();
    for (const nom of noms) {
      const en = traductionMinistere(nom);
      expect(en, nom).not.toBeNull();
      // English words only: none of the French words that the names are made of.
      expect(en, nom).not.toMatch(/\b(de|des|du|la|le|les|et)\b/);
      // No bracket in a translation: the French name may carry its own acronym, and the charter forbids two brackets in
      // a row or one inside another (DESIGN.md § 6): « National Counter-Terrorism Centre », not « … (CNCT) ».
      expect(en, nom).not.toMatch(/[()]/);
      // Each name is an address of its own, which is what the translation is found by.
      expect(slugMinistere(nom), nom).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      traductions.add(en ?? "");
    }
    // Two names never share an address (one translation would hide the other), nor one translation.
    expect(new Set(noms.map(slugMinistere)).size).toBe(24);
    expect(traductions.size).toBe(24);
  });

  it("gives the CNCT's name its translation without a second acronym", () => {
    expect(traductionMinistere("Centre national de contre-terrorisme (CNCT)")).toBe(
      "National Counter-Terrorism Centre",
    );
  });
});
