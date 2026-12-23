// Tests of the territories' indexes as the site reads them (D.2): made-up indexes, documentation names (RFC 2606).
import { describe, expect, it } from "vitest";
import { dansLeFondDeCarte } from "@/lib/donnees/carte-territoires";
import fond from "@/lib/carte/fond-de-carte.json";
import {
  adresseCommune,
  adresseDepartement,
  adresseGroupement,
  adresseRegion,
  codeDeAdresse,
  departementDeCommune,
  lireFichierDepartement,
  lireIndexTerritoires,
  repartitionDesSites,
  territoiresVides,
  type DomaineTerritoire,
} from "@/lib/donnees/territoires";

const INDEX = {
  regions: { "53": { nom: "Bretagne", domaines: 3, conseil: ["region.example"] } },
  departements: {
    "35": { nom: "Ille-et-Vilaine", region: "53", domaines: 2, conseil: [] },
    "977": { nom: "Saint-Barthélemy", region: null, domaines: 1, conseil: [] },
  },
  groupements: { "200000001": "35" },
};

describe("the territories' index, read at the border (D.2)", () => {
  it("reads the régions, the départements and each group's département", () => {
    const lu = lireIndexTerritoires(INDEX);
    expect(lu?.regions.get("53")).toEqual({
      code: "53",
      nom: "Bretagne",
      domaines: 3,
      conseil: ["region.example"],
      repartition: null,
      premier: null,
    });
    expect(lu?.departements.get("977")?.region).toBeNull();
    expect(lu?.groupements.get("200000001")).toBe("35");
  });

  it("refuses an index with a wrong code, a domain that is not one, or a group in an unknown département", () => {
    expect(lireIndexTerritoires({ ...INDEX, regions: { "5": INDEX.regions["53"] } })).toBeNull();
    expect(
      lireIndexTerritoires({ ...INDEX, regions: { "53": { ...INDEX.regions["53"], conseil: ["<b>x</b>"] } } }),
    ).toBeNull();
    expect(lireIndexTerritoires({ ...INDEX, groupements: { "200000001": "22" } })).toBeNull();
    expect(lireIndexTerritoires(null)).toBeNull();
  });

  it("knows when no site is attached to any territory yet (the local directory has published nothing, E.1)", () => {
    const plein = lireIndexTerritoires(INDEX);
    expect(plein !== null && territoiresVides(plein)).toBe(false);
    const vide = lireIndexTerritoires({
      regions: { "53": { ...INDEX.regions["53"], domaines: 0, conseil: [] } },
      departements: {
        "35": { ...INDEX.departements["35"], domaines: 0 },
        "977": { ...INDEX.departements["977"], domaines: 0 },
      },
      groupements: {},
    });
    expect(vide !== null && territoiresVides(vide)).toBe(true);
  });

  it("reads a département's file, only the one asked for, each domain with a known category", () => {
    const fichier = {
      departement: "35",
      conseil: [{ domaine: "departement.example", categorie: "France", horsUE: false }],
      communes: [
        {
          code: "35238",
          nom: "Rennes",
          domaines: [{ domaine: "rennes.example", categorie: "hors d'Europe", horsUE: true }],
        },
      ],
      groupements: [{ nom: "Métropole Exemple", siren: null, domaines: [] }],
    };
    expect(lireFichierDepartement(fichier, "35")?.communes[0]?.nom).toBe("Rennes");
    expect(lireFichierDepartement(fichier, "22")).toBeNull();
    const autreCategorie = {
      ...fichier,
      conseil: [{ domaine: "departement.example", categorie: "Mars", horsUE: false }],
    };
    expect(lireFichierDepartement(autreCategorie, "35")).toBeNull();
  });

  it("reads « repond »: absent (an older file) means it answered, false means it did not, anything else is refused (D.2)", () => {
    const avec = (repond: unknown) => ({
      departement: "35",
      conseil: [
        {
          domaine: "departement.example",
          categorie: "non déterminé",
          horsUE: null,
          ...(repond === undefined ? {} : { repond }),
        },
      ],
      communes: [],
      groupements: [],
    });
    expect(lireFichierDepartement(avec(undefined), "35")?.conseil[0]?.repond).toBe(true);
    expect(lireFichierDepartement(avec(true), "35")?.conseil[0]?.repond).toBe(true);
    expect(lireFichierDepartement(avec(false), "35")?.conseil[0]?.repond).toBe(false);
    expect(lireFichierDepartement(avec("non"), "35")).toBeNull();
  });

  it("reads « raison »: absent means none, a known reason is kept, any other is refused (D.7)", () => {
    const avec = (raison: unknown) => ({
      departement: "35",
      conseil: [
        {
          domaine: "departement.example",
          categorie: "non déterminé",
          horsUE: null,
          ...(raison === undefined ? {} : { raison }),
        },
      ],
      communes: [],
      groupements: [],
    });
    expect(lireFichierDepartement(avec(undefined), "35")?.conseil[0]?.raison).toBeNull();
    expect(lireFichierDepartement(avec("mere-non-trouvee"), "35")?.conseil[0]?.raison).toBe("mere-non-trouvee");
    expect(lireFichierDepartement(avec("parce que"), "35")).toBeNull();
  });
});

describe("the territories' addresses (spec EX-26)", () => {
  it("puts the official code first, then the name without accents nor spaces", () => {
    expect(adresseRegion("53", "Bretagne")).toBe("/regions/53-bretagne");
    expect(adresseDepartement("35", "Ille-et-Vilaine")).toBe("/departements/35-ille-et-vilaine");
    expect(adresseDepartement("2A", "Corse-du-Sud")).toBe("/departements/2a-corse-du-sud");
    expect(adresseCommune("35238", "Rennes")).toBe("/communes/35238-rennes");
    expect(adresseGroupement("200000001", "Métropole d’Exemple")).toBe("/groupements/200000001-metropole-d-exemple");
  });

  it("reads the code an address begins with, of the right kind only", () => {
    expect(codeDeAdresse("35-ille-et-vilaine", "departement")).toBe("35");
    expect(codeDeAdresse("2a-corse-du-sud", "departement")).toBe("2A");
    expect(codeDeAdresse("974-la-reunion", "departement")).toBe("974");
    expect(codeDeAdresse("35238-rennes", "commune")).toBe("35238");
    expect(codeDeAdresse("35238-rennes", "departement")).toBeNull();
    expect(codeDeAdresse("..-x", "region")).toBeNull();
    expect(departementDeCommune("97411")).toBe("974");
    expect(departementDeCommune("2A004")).toBe("2A");
  });

  it("draws a région on all its départements, as the base map gives them, with or without data", () => {
    const deLaRegion = (region: string) =>
      fond.departements
        .filter((d) => d.region === region)
        .map((d) => d.code)
        .sort();
    expect(deLaRegion("53")).toEqual(["22", "29", "35", "56"]);
    expect(deLaRegion("01")).toEqual(["971"]);
    expect(deLaRegion("99")).toEqual([]);
    expect(dansLeFondDeCarte("35")).toBe(true);
    expect(dansLeFondDeCarte("977")).toBe(false);
  });
});

describe("how a territory's sites divide", () => {
  const site = (domaine: string, categorie: DomaineTerritoire["categorie"], repond = true): DomaineTerritoire => ({
    domaine,
    categorie,
    horsUE: categorie === "hors d'Europe" ? true : false,
    repond,
    raison: null,
  });

  it("counts the sites by part in a fixed order, those that did not answer apart, the empty parts left out", () => {
    const parts = repartitionDesSites([
      site("b.example", "hors d'Europe"),
      site("a.example", "France"),
      site("c.example", "France"),
      site("d.example", "non déterminé", false),
      site("e.example", "non déterminé"),
    ]);
    expect(parts).toEqual([
      ["France", 2],
      ["hors d'Europe", 1],
      ["non déterminé", 1],
      ["ne répond pas", 1],
    ]);
    expect(repartitionDesSites([])).toEqual([]);
  });

  it("loses no site: the parts add up to the sites", () => {
    const sites = [
      site("a.example", "France"),
      site("b.example", "UE hors France"),
      site("c.example", "France", false),
    ];
    expect(repartitionDesSites(sites).reduce((somme, [, n]) => somme + n, 0)).toBe(sites.length);
  });
});
