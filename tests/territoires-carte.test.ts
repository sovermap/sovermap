// What the territories' map is made of: the shares read from the index, the classes of the colour
// scale, the search of a commune, and the state a page keeps for its other language.
import { describe, expect, it } from "vitest";
import { coderFragment, decoderFragment, FRAGMENT_MAX } from "@/components/territoires/etat-vue";
import {
  type FichierDepartement,
  lireFichierDepartement,
  lireIndexTerritoires,
  type Repartition,
} from "@/lib/donnees/territoires";
import { classeDe, partsDe, pourcentDesSites, SEUIL_PEU_DE_DOMAINES } from "@/lib/donnees/territoires-parts";
import { CARTE_TERRITOIRES } from "@/lib/i18n/navigateur-territoires";
import { chercherCommunes, communesEnJson, lireIndexCommunes } from "@/lib/territoires-recherche";

const rep = (r: Partial<Repartition>): Repartition => {
  const base = { total: 0, horsUE: 0, france: 0, ueHorsFrance: 0, nonDetermine: 0, neRepondPas: 0, ...r };
  return { ...base, total: base.horsUE + base.france + base.ueHorsFrance + base.nonDetermine + base.neRepondPas };
};
/** The five counts as the collection writes them (no `total`: it is the territory's `domaines`). */
const ecrit = (r: Partial<Repartition>) => {
  const { horsUE, france, ueHorsFrance, nonDetermine, neRepondPas } = rep(r);
  return { horsUE, france, ueHorsFrance, nonDetermine, neRepondPas };
};

describe("the share outside the EU", () => {
  it("is rounded as the headline is, to one decimal", () => {
    // 2 of 17: 11.76 %.
    expect(pourcentDesSites(rep({ horsUE: 2, france: 15 }))).toBe(11.8);
    expect(pourcentDesSites(rep({ horsUE: 1, nonDetermine: 2 }))).toBe(33.3);
    expect(pourcentDesSites(rep({}))).toBeNull();
  });

  it("puts a territory on the scale by its share, and hatches the one with too few domains", () => {
    const de = (horsUE: number, total: number) => classeDe(rep({ horsUE, france: total - horsUE }));
    expect(de(0, 100)).toBe(0);
    expect(de(4, 100)).toBe(0);
    // The scale reads the share that is shown: 4.96 % is written 5.0 %, and coloured so.
    expect(de(496, 10_000)).toBe(1);
    expect(de(5, 100)).toBe(1);
    expect(de(10, 100)).toBe(2);
    expect(de(15, 100)).toBe(3);
    expect(de(20, 100)).toBe(4);
    expect(de(SEUIL_PEU_DE_DOMAINES - 1, SEUIL_PEU_DE_DOMAINES - 1)).toBe("peu");
    expect(de(SEUIL_PEU_DE_DOMAINES, SEUIL_PEU_DE_DOMAINES)).toBe(4);
  });

  it("counts the domains that do not decide in the total, never in the share", () => {
    const r = rep({ horsUE: 1, france: 1, nonDetermine: 6, neRepondPas: 12 });
    expect(r.total).toBe(20);
    expect(pourcentDesSites(r)).toBe(5);
    expect(classeDe(r)).toBe(1);
  });
});

describe("the index that carries the shares", () => {
  const index = (extra: Record<string, unknown>, domaines = 3) =>
    lireIndexTerritoires({
      regions: { "53": { nom: "Bretagne", domaines, conseil: [], ...extra } },
      departements: { "35": { nom: "Ille-et-Vilaine", region: "53", domaines, conseil: [], ...extra } },
    });

  it("reads the répartition of each région and département, whose counts add up to its domains", () => {
    const lu = index({ repartition: ecrit({ horsUE: 1, france: 1, neRepondPas: 1 }) });
    expect(lu?.regions.get("53")?.repartition).toEqual(rep({ horsUE: 1, france: 1, neRepondPas: 1 }));
    const parts = partsDe(lu!);
    expect(parts?.departements.get("35")?.total).toBe(3);
    expect(parts?.regions.get("53")?.horsUE).toBe(1);
  });

  it("reads an index written before the shares were counted, and gives no share for it", () => {
    const lu = index({});
    expect(lu).not.toBeNull();
    expect(lu?.regions.get("53")?.repartition).toBeNull();
    expect(partsDe(lu!)).toBeNull();
  });

  it("refuses a répartition that is not five whole numbers adding up to the domains", () => {
    expect(index({ repartition: ecrit({ horsUE: 1, france: 1 }) })).toBeNull();
    expect(index({ repartition: { ...ecrit({ horsUE: 3 }), france: -1 } })).toBeNull();
    expect(index({ repartition: { ...ecrit({ horsUE: 3 }), france: 0.5 } })).toBeNull();
    expect(index({ repartition: { horsUE: 3, france: 0, ueHorsFrance: 0, nonDetermine: 0 } })).toBeNull();
    expect(index({ repartition: { ...ecrit({ horsUE: 3 }), autre: 0 } })).toBeNull();
    expect(index({ repartition: "3" })).toBeNull();
  });

  it("reads the operator that serves the most sites, when the index gives one, and refuses anything else", () => {
    const premier = { exploitant: "alpha", sites: 2 };
    expect(index({ premier })?.regions.get("53")?.premier).toEqual(premier);
    expect(index({ premier })?.departements.get("35")?.premier).toEqual(premier);
    expect(index({})?.regions.get("53")?.premier).toBeNull();
    for (const faux of [
      { exploitant: "Alpha SAS", sites: 2 },
      { exploitant: "alpha", sites: 4 },
      { exploitant: "alpha", sites: 0 },
      "alpha",
      null,
    ])
      expect(index({ premier: faux }), JSON.stringify(faux)).toBeNull();
    const pays = (premierDuPays: unknown) =>
      lireIndexTerritoires({
        premier: premierDuPays,
        regions: { "53": { nom: "Bretagne", domaines: 3, conseil: [] } },
        departements: {},
      });
    expect(pays(premier)?.premier).toEqual(premier);
    expect(pays({ exploitant: "alpha", sites: 9 })).toBeNull();
  });

  it("gives no shares when one territory lacks its own", () => {
    const lu = lireIndexTerritoires({
      regions: { "53": { nom: "Bretagne", domaines: 1, conseil: [], repartition: ecrit({ france: 1 }) } },
      departements: { "35": { nom: "Ille-et-Vilaine", region: "53", domaines: 1, conseil: [] } },
    });
    expect(lu).not.toBeNull();
    expect(partsDe(lu!)).toBeNull();
  });
});

describe("the search of a commune", () => {
  const json = {
    v: 1,
    d: [
      [
        "35",
        "Ille-et-Vilaine",
        [
          ["238", "Rennes", 12, 1],
          ["001", "Acigné", 1, 0],
          ["024", "Saint-Aubin-d’Aubigné", 2, 0],
        ],
      ],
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

  // Only the first place where the text occurs was looked at.
  it("finds a word that begins with the text even when the text first occurs inside an earlier word", () => {
    const autre = lireIndexCommunes({
      v: 1,
      d: [
        [
          "01",
          "Ain",
          [
            ["001", "Saint-Genest-en-Bresse", 1, 0],
            ["002", "Bourg", 1, 0],
            ["003", "Enchenne", 1, 0],
          ],
        ],
      ],
    });
    // « en » begins « Enchenne » (the first rank: its name), and is the word « en » of « Saint-Genest-en-Bresse » (the second
    // rank: a word), after having been found inside « Genest », which alone would drop it (two characters never reach the
    // third rank, what a name contains).
    expect(chercherCommunes(autre!, "en").map((c) => c.nom)).toEqual(["Enchenne", "Saint-Genest-en-Bresse"]);
    // Three characters: what a name contains (the third rank) and a word that begins with it (the second).
    expect(chercherCommunes(autre!, "nes").map((c) => c.nom)).toEqual(["Saint-Genest-en-Bresse"]);
    expect(chercherCommunes(autre!, "bres").map((c) => c.nom)).toEqual(["Saint-Genest-en-Bresse"]);
  });

  it("is written from the day's département files, a code without its département's, in the index's order", () => {
    const territoires = lireIndexTerritoires({
      regions: {},
      departements: {
        "35": { nom: "Ille-et-Vilaine", region: "53", domaines: 2, conseil: [] },
        "22": { nom: "Côtes-d’Armor", region: "53", domaines: 0, conseil: [] },
      },
    });
    const domaine = (d: string, horsUE: boolean) => ({
      domaine: d,
      categorie: horsUE ? ("hors d'Europe" as const) : ("France" as const),
      horsUE,
      repond: true,
    });
    const fichier = lireFichierDepartement(
      {
        departement: "35",
        conseil: [],
        communes: [{ code: "35238", nom: "Rennes", domaines: [domaine("a.fr", true), domaine("b.fr", false)] }],
        groupements: [],
      },
      "35",
    ) as FichierDepartement;
    // The file of the département 22 is missing: it is left out, never an empty entry.
    expect(communesEnJson(territoires!, new Map([["35", fichier]]))).toEqual({
      v: 1,
      d: [["35", "Ille-et-Vilaine", [["238", "Rennes", 2, 1]]]],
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

describe("the title of the list of communes", () => {
  it("counts those that have a measured site, never all the communes of the département", () => {
    const titre = (langue: "fr" | "en", n: string) =>
      CARTE_TERRITOIRES[langue].carte.communes(n).replaceAll("\u00a0", " ");
    expect(titre("fr", "508")).toBe("508 communes ont un site mesuré");
    expect(titre("fr", "1")).toBe("1 commune a un site mesuré");
    expect(titre("en", "508")).toBe("508 communes have a measured site");
    expect(titre("en", "1")).toBe("1 commune has a measured site");
  });
});
