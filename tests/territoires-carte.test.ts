// What the proposals of the territories' map share (rule 0.4 of chantier 4): the shares counted from the département
// files, the classes of the colour scale, the search of a commune, and the state a page keeps for its other language.
import { describe, expect, it } from "vitest";
import { decoderFragment, coderFragment, FRAGMENT_MAX } from "@/components/territoires/etat-vue";
import { type DomaineTerritoire, lireFichierDepartement, lireIndexTerritoires } from "@/lib/donnees/territoires";
import {
  classeDe,
  partsDe,
  partHorsUE,
  pourcentEntier,
  repartitionDe,
  SEUIL_PEU_DE_DOMAINES,
} from "@/lib/donnees/territoires-parts";
import { chercherCommunes, communesEnJson, lireIndexCommunes } from "@/lib/territoires-recherche";

const d = (domaine: string, categorie: DomaineTerritoire["categorie"]): DomaineTerritoire => ({
  domaine,
  categorie,
  horsUE: categorie === "non déterminé" ? null : categorie === "hors d'Europe" || categorie === "Europe hors UE",
});

describe("the share outside the EU", () => {
  it("counts each domain once, by the category of its retained seat", () => {
    const r = repartitionDe([
      d("a.fr", "France"),
      d("b.fr", "UE hors France"),
      d("c.fr", "hors d'Europe"),
      d("c.fr", "hors d'Europe"),
      d("e.fr", "Europe hors UE"),
      d("f.fr", "non déterminé"),
    ]);
    expect(r).toEqual({ total: 5, horsUE: 2, france: 1, ueHorsFrance: 1, nonDetermine: 1 });
    expect(partHorsUE(r)).toBeCloseTo(0.4);
    expect(partHorsUE(repartitionDe([]))).toBeNull();
    // 2 of 17: 11.76 %, told « at least 11 % », never 12.
    expect(pourcentEntier({ total: 17, horsUE: 2, france: 15, ueHorsFrance: 0, nonDetermine: 0 })).toBe(11);
    expect(pourcentEntier(repartitionDe([]))).toBeNull();
  });

  it("puts a territory on the scale by its share, and hatches the one with too few domains", () => {
    const de = (horsUE: number, total: number) => classeDe({ total, horsUE, france: total - horsUE, ueHorsFrance: 0, nonDetermine: 0 });
    expect(de(0, 100)).toBe(0);
    expect(de(4, 100)).toBe(0);
    expect(de(5, 100)).toBe(1);
    expect(de(10, 100)).toBe(2);
    expect(de(15, 100)).toBe(3);
    expect(de(20, 100)).toBe(4);
    expect(de(100, SEUIL_PEU_DE_DOMAINES - 1)).toBe("peu");
  });

  it("adds the départements into their région, a domain shared by two of them once", () => {
    const index = lireIndexTerritoires({
      regions: { "53": { nom: "Bretagne", domaines: 3, conseil: [] } },
      departements: {
        "22": { nom: "Côtes-d’Armor", region: "53", domaines: 2, conseil: [] },
        "35": { nom: "Ille-et-Vilaine", region: "53", domaines: 2, conseil: [] },
      },
    });
    expect(index).not.toBeNull();
    const fichier = (code: string, communes: [string, string, DomaineTerritoire[]][]) =>
      lireFichierDepartement(
        {
          departement: code,
          conseil: [],
          communes: communes.map(([c, nom, domaines]) => ({ code: c, nom, domaines })),
          groupements: [],
        },
        code,
      );
    const a = fichier("22", [["22001", "Une", [d("x.fr", "hors d'Europe"), d("y.fr", "France")]]]);
    const b = fichier("35", [["35001", "Autre", [d("x.fr", "hors d'Europe"), d("z.fr", "France")]]]);
    const parts = partsDe(index!, new Map([["22", a!], ["35", b!]]));
    expect(parts.departements.get("22")?.total).toBe(2);
    expect(parts.regions.get("53")).toEqual({ total: 3, horsUE: 1, france: 2, ueHorsFrance: 0, nonDetermine: 0 });
    expect(parts.france.total).toBe(3);
    expect(parts.communes.get("35")).toEqual([{ code: "35001", nom: "Autre", n: 2, h: 1 }]);
  });
});

describe("the search of a commune", () => {
  const json = {
    v: 1,
    d: [
      ["35", "Ille-et-Vilaine", [["238", "Rennes", 12, 1], ["001", "Acigné", 1, 0], ["024", "Saint-Aubin-d’Aubigné", 2, 0]]],
      ["2A", "Corse-du-Sud", [["004", "Ajaccio", 3, 1]]],
      ["974", "La Réunion", [["11", "Saint-Denis", 5, 2]]],
    ],
  };
  const index = lireIndexCommunes(json);

  it("reads the file the server writes, and refuses anything else", () => {
    expect(index?.communes.map((c) => c.code)).toEqual(["35238", "35001", "35024", "2A004", "97411"]);
    expect(lireIndexCommunes({ v: 2, d: [] })).toBeNull();
    expect(lireIndexCommunes({ v: 1, d: [["35", "x", [["001", "Acigné", 1, 2]]]] })).toBeNull();
    expect(lireIndexCommunes({ v: 1, d: [["zz", "x", []]] })).toBeNull();
    expect(lireIndexCommunes(null)).toBeNull();
  });

  it("finds a name by its beginning, then by one of its words, then by what it contains; without accents or case", () => {
    expect(chercherCommunes(index!, "acigne").map((c) => c.nom)).toEqual(["Acigné"]);
    expect(chercherCommunes(index!, "AJA").map((c) => c.code)).toEqual(["2A004"]);
    expect(chercherCommunes(index!, "denis").map((c) => c.nom)).toEqual(["Saint-Denis"]);
    expect(chercherCommunes(index!, "bign").map((c) => c.nom)).toEqual(["Saint-Aubin-d’Aubigné"]);
    expect(chercherCommunes(index!, "a")).toEqual([]);
    expect(chercherCommunes(index!, "zzz")).toEqual([]);
  });

  it("is written from the day's communes, a code without its département's", () => {
    const parts = {
      france: repartitionDe([]),
      regions: new Map(),
      departements: new Map(),
      communes: new Map([["35", [{ code: "35238", nom: "Rennes", n: 12, h: 1 }]]]),
    };
    expect(communesEnJson(parts, new Map([["35", "Ille-et-Vilaine"]]))).toEqual({
      v: 1,
      d: [["35", "Ille-et-Vilaine", [["238", "Rennes", 12, 1]]]],
    });
  });
});

describe("the state kept for the other language", () => {
  it("is written in a fragment and read back", () => {
    const etat = { carte: { r: "53", d: "35" } };
    expect(decoderFragment(coderFragment(etat))).toEqual(etat);
  });

  it("refuses what is not a state, or is too long", () => {
    expect(decoderFragment("#autre=1")).toBeNull();
    expect(decoderFragment("#e=%7Bpas")).toBeNull();
    expect(decoderFragment("#e=[1]")).toBeNull();
    expect(decoderFragment(`#e=${"a".repeat(FRAGMENT_MAX)}`)).toBeNull();
  });
});
