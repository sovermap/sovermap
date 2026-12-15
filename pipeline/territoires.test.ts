// Tests of the territory of a domain (C.6): made-up communes in a made-up copy of the COG (départements 96 and 99 do
// not exist).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Guichet } from "./annuaire-local";
import type { Ecarts } from "./personnelles";
import { DOMAINE, valider } from "./schemas";
import {
  COMMUNES_SIREN_MIN,
  communeDe,
  communeDuGuichet,
  type CommuneSiren,
  communesSeules,
  departementsDuCodePostal,
  indexCommunes,
  lireGuichetsPublies,
  lireListeCommunes,
  normaliserCommune,
  sirensDe,
  territoireDe,
  territoiresDesDomaines,
} from "./territoires";

const guichet = (
  type: string,
  hote: string,
  commune: string,
  codePostal: string,
  nom = "Guichet",
  siren: string | null = type === "epci" ? "200000001" : null,
): Guichet => ({ nom, type, hotes: [hote], siren, siret: null, commune, codePostal, modification: null });

const COG = [
  "typecom,com,dep,reg,ctcd,libelle,comparent",
  "COM,99001,99,98,99D,Exemple-sur-Mer,",
  "COM,96002,96,97,96D,Saint-Exemple,",
  "COM,97101,971,01,971D,Saint-Exemple,",
  "COM,2A001,2A,94,20R,Exemple-Haut,",
  "COM,99003,99,98,99D,Œuvre-la-Ville,",
  // The commune nouvelle's main delegated commune bears its name and code; another one, its former name.
  "COMD,99001,99,98,99D,Exemple-sur-Mer,99001",
  "COMD,99099,99,98,99D,Exemple-Bas,99001",
  // An associated commune of département 96 shares its name with a Corsican commune.
  "COMA,96098,96,97,96D,Exemple-Haut,96002",
  "ARM,99101,99,98,99D,Exemple-sur-Mer 1er Arrondissement,99001",
].join("\n");

describe("the territory of a domain (C.6)", () => {
  const index = indexCommunes(COG);

  it("compares commune names without accents, case, ligatures, hyphens or abbreviations", () => {
    expect(normaliserCommune("Saint-Étienne-de-l’Exemple")).toBe("saint etienne de l exemple");
    expect(normaliserCommune("St Exemple")).toBe(normaliserCommune("Saint-Exemple"));
    expect(normaliserCommune("Ste-Exemple")).toBe("sainte exemple");
    expect(normaliserCommune("Œuvre-la-Ville")).toBe("oeuvre la ville");
    expect(normaliserCommune("Exemple-sur-Mer Cedex 2")).toBe("exemple sur mer");
    expect(normaliserCommune("Cedexville")).toBe("cedexville");
  });

  it("narrows a postcode to its département, Corsica and overseas included", () => {
    expect(departementsDuCodePostal("99100")).toEqual(["99"]);
    expect(departementsDuCodePostal("20137")).toEqual(["2A"]);
    expect(departementsDuCodePostal("20200")).toEqual(["2B"]);
    expect(departementsDuCodePostal("97110")).toEqual(["971"]);
    expect(departementsDuCodePostal("97133")).toEqual(["977"]);
    expect(departementsDuCodePostal("97150")).toEqual(["978"]);
    expect(departementsDuCodePostal("98714")).toEqual(["987"]);
    expect(departementsDuCodePostal("98000")).toEqual([]);
    expect(departementsDuCodePostal("9910")).toEqual([]);
  });

  it("finds a commune by its name within its postcode's département, and only there", () => {
    expect(communeDe("Exemple sur Mer", "99100", index)).toEqual({
      code: "99001",
      nom: "Exemple-sur-Mer",
      dep: "99",
      reg: "98",
    });
    expect(communeDe("Oeuvre la Ville", "99100", index)?.code).toBe("99003");
    // Two communes share a name: the postcode tells them apart.
    expect(communeDe("St-Exemple", "97110", index)?.code).toBe("97101");
    expect(communeDe("Saint-Exemple", "96000", index)?.code).toBe("96002");
    // A delegated or associated commune, or a municipal district, designates its commune.
    expect(communeDe("Exemple-Bas", "99100", index)?.code).toBe("99001");
    expect(communeDe("Exemple-Haut", "96200", index)?.code).toBe("96002");
    expect(communeDe("Exemple-sur-Mer 1er Arrondissement", "99101", index)?.code).toBe("99001");
    // Never a commune of the same name in another département (even a name unique in France), an overseas
    // collectivity, or no postcode: none.
    expect(communeDe("Exemple-sur-Mer", "96000", index)).toBeNull();
    expect(communeDe("Exemple-Haut", "99200", index)).toBeNull();
    expect(communeDe("Saint-Exemple", "98714", index)).toBeNull();
    expect(communeDe("Saint-Exemple", null, index)).toBeNull();
    expect(communeDe("Nulle-Part", "99100", index)).toBeNull();
  });

  it("gives a domain the territory of the widest authority among the offices whose websites it holds", () => {
    const parHote = new Map<string, Guichet[]>([
      ["www.mairie.example", [guichet("mairie", "www.mairie.example", "Exemple-sur-Mer", "99100")]],
      [
        "commun.example",
        [
          guichet("mairie", "commun.example", "Exemple-sur-Mer", "99100"),
          guichet("mairie", "commun.example", "Saint-Exemple", "96000"),
        ],
      ],
      ["cc.example", [guichet("epci", "cc.example", "Saint-Exemple", "96000", "Communauté de communes Exemple")]],
      [
        "deux-cc.example",
        [
          guichet("epci", "deux-cc.example", "Saint-Exemple", "96000", "CC Une", "200000001"),
          guichet("epci", "deux-cc.example", "Saint-Exemple", "96000", "CC Deux", "200000002"),
        ],
      ],
      [
        "cc-et-mairie.example",
        [
          guichet("mairie", "cc-et-mairie.example", "Exemple-sur-Mer", "99100"),
          guichet("epci", "cc-et-mairie.example", "Exemple-sur-Mer", "99100", "Communauté Exemple"),
        ],
      ],
      [
        "dep.example",
        [
          guichet("cg (Collectivité locale)", "dep.example", "Exemple-Haut", "20137"),
          // A town hall that lists its département's site.
          guichet("mairie", "dep.example", "Saint-Exemple", "96000"),
        ],
      ],
      ["region.example", [guichet("cr (Collectivité locale)", "region.example", "Saint-Exemple", "96000")]],
      ["siege-inconnu.example", [guichet("cr (Collectivité locale)", "siege-inconnu.example", "Nulle-Part", "96000")]],
    ]);
    // A town hall: its commune, département and région; one source, « probable ».
    expect(territoireDe(["mairie.example", "www.mairie.example"], parHote, index)).toEqual({
      commune: { code: "99001", nom: "Exemple-sur-Mer" },
      groupement: null,
      departement: "99",
      region: "98",
      niveau: "probable",
    });
    // Two town halls of different communes on one site, or two groups: nothing.
    expect(territoireDe(["commun.example"], parHote, index)).toBeNull();
    expect(territoireDe(["deux-cc.example"], parHote, index)).toBeNull();
    // A group of communes: its name and SIREN, its seat's département and région; it outranks a town hall.
    expect(territoireDe(["cc.example"], parHote, index)).toMatchObject({
      commune: null,
      groupement: { nom: "Communauté de communes Exemple", siren: "200000001" },
      departement: "96",
      region: "97",
    });
    // The town hall of the group's own seat declares the site too: the group holds it, and it counts for that commune.
    expect(territoireDe(["cc-et-mairie.example"], parHote, index)).toMatchObject({
      commune: { code: "99001", nom: "Exemple-sur-Mer" },
      groupement: { nom: "Communauté Exemple" },
      departement: "99",
    });
    // A départemental council outranks the town hall that lists its site: the département of its seat.
    expect(territoireDe(["dep.example"], parHote, index)).toEqual({
      commune: null,
      groupement: null,
      departement: "2A",
      region: "94",
      niveau: "probable",
    });
    // A régional council: its région only; a council whose seat is not found: nothing.
    expect(territoireDe(["region.example"], parHote, index)).toMatchObject({ departement: null, region: "97" });
    expect(territoireDe(["siege-inconnu.example"], parHote, index)).toBeNull();
    expect(territoireDe(["ailleurs.example"], parHote, index)).toBeNull();
  });
});

describe("the territories of the day's domains, in the collection (C.6)", () => {
  const index = indexCommunes(COG);
  const ligne = (g: Record<string, unknown>) => JSON.stringify(g);
  const mairie = {
    nom: "Mairie - Exemple-sur-Mer",
    type: "mairie",
    hotes: ["www.mairie-exemple.example"],
    siren: "219900011",
    siret: null,
    commune: "Exemple-sur-Mer",
    codePostal: "99000",
    modification: "2026-11-01",
  };

  it("reads the published offices, line by line, and leaves out what is not one", () => {
    const { guichets, ecartees } = lireGuichetsPublies(
      [
        ligne(mairie),
        "",
        "pas du JSON",
        ligne({ ...mairie, siren: "12" }),
        ligne({ ...mairie, codePostal: "990" }),
        ligne({ ...mairie, nom: "" }),
        // A host that is not a name (an address) is left out; the office stays.
        ligne({ ...mairie, hotes: ["192.0.2.1", "mairie-exemple.example"] }),
      ].join("\n"),
    );
    expect(ecartees).toBe(4);
    expect(guichets.map((g) => g.hotes)).toEqual([["www.mairie-exemple.example"], ["mairie-exemple.example"]]);
  });

  it("controls the published offices' free text again (P13): a copy read under older rules never reaches the day's state", () => {
    const ecarts: Ecarts = {};
    const { guichets, ecartees } = lireGuichetsPublies(
      [
        ligne({ ...mairie, nom: "Permanence de M. Exemple" }),
        ligne({ ...mairie, nom: "Mairie", commune: "Chez Mme Exemple" }),
        ligne(mairie),
      ].join("\n"),
      ecarts,
    );
    expect(ecartees).toBe(0);
    expect(guichets.map((g) => [g.nom, g.commune])).toEqual([
      ["Mairie d'Exemple-sur-Mer", "Exemple-sur-Mer"],
      ["Mairie", null],
      ["Mairie - Exemple-sur-Mer", "Exemple-sur-Mer"],
    ]);
    expect(ecarts).toEqual({ "annuaire-local": { "nom de personne": 2 } });
  });

  it("gives each domain the territory of the offices whose websites are among its names, and none otherwise", () => {
    const { guichets } = lireGuichetsPublies(ligne(mairie));
    const territoires = territoiresDesDomaines(
      new Map([
        ["mairie-exemple.example", ["mairie-exemple.example", "www.mairie-exemple.example"]],
        ["autre.example", ["autre.example", "www.autre.example"]],
      ]),
      guichets,
      index,
    );
    expect([...territoires.keys()]).toEqual(["mairie-exemple.example"]);
    expect(territoires.get("mairie-exemple.example")).toEqual({
      commune: { code: "99001", nom: "Exemple-sur-Mer" },
      groupement: null,
      departement: "99",
      region: "98",
      niveau: "probable",
    });
  });

  it("publishes a territory only in its shape: the published schema refuses anything else", () => {
    const schema = DOMAINE.properties?.["territoire"];
    expect(schema).toBeDefined();
    if (schema === undefined) return;
    const bon = {
      commune: null,
      groupement: { nom: "Communauté de communes de l’Exemple", siren: "200000001" },
      departement: "2A",
      region: "94",
      niveau: "probable",
    };
    expect(valider(bon, schema)).toEqual([]);
    expect(valider({ ...bon, departement: "Corse" }, schema)).not.toEqual([]);
    expect(valider({ ...bon, niveau: "confirmé" }, schema)).not.toEqual([]);
    expect(valider({ ...bon, maire: "un nom" }, schema)).not.toEqual([]);
    // A domain without a territory has none: the property is optional.
    expect(DOMAINE.required ?? []).not.toContain("territoire");
  });
});

// A second made-up world for the SIREN and the groups (départements 90, 95, 96, 99 and 2A, made-up SIREN).
const COG_SIRENS = [
  "typecom,com,dep,reg,ctcd,libelle,comparent",
  "COM,99001,99,98,99D,Exemple-Ville,",
  "COM,99002,99,98,99D,Exemple-le-Village,",
  "COM,96001,96,97,96D,Rive-Exemple,",
  "COM,95001,95,11,95D,Bois-Exemple-la-Forêt,",
  "COM,95002,95,11,95D,Pré-Exemple,",
  "COM,2A001,2A,94,20R,Port-Exemple,",
  "COM,90001,90,98,90C,Cité-Seule,",
].join("\n");
/** Card 51's list, made up: each commune's INSEE code, SIREN and group's SIREN. */
const LISTE: CommuneSiren[] = [
  ["99001", "219900011", "200000001"],
  ["99002", "219900029", "200000001"],
  ["96001", "219600019", "200000002"],
  ["95001", "219500011", "200000002"],
  ["95002", "219500029", "200000002"],
  ["2A001", "212000011", "200000003"],
  ["90001", "219000010", ""],
].map(([code = "", siren = "", epci = ""]) => ({ code, siren, epci }));

/** A made-up office: its town and postcode as the directory writes them, its SIREN (and no other). */
const office = (
  type: string,
  hote: string,
  commune: string | null,
  codePostal: string | null,
  siren: string | null = null,
  siret: string | null = null,
): Guichet => ({ nom: "Guichet", type, hotes: [hote], siren, siret, commune, codePostal, modification: null });
const parHote = (...guichets: Guichet[]) => {
  const m = new Map<string, Guichet[]>();
  for (const g of guichets) for (const h of g.hotes) m.set(h, [...(m.get(h) ?? []), g]);
  return m;
};

describe("a town hall's commune by its SIREN (card 51), when its postal address does not say it", () => {
  const index = indexCommunes(COG_SIRENS);
  const sirens = sirensDe(LISTE, index);
  const commune = (g: Guichet) => communeDuGuichet(g, index, sirens)?.code ?? null;
  const mairie = (ville: string | null, cp: string | null, siren: string | null, siret: string | null = null) =>
    office("mairie", "m.example", ville, cp, siren, siret);

  it("reads a CEDEX postcode that reads as another département's, and a postal town that is no commune", () => {
    expect(communeDe("Port-Exemple Cedex", "20538", index)).toBeNull();
    expect(commune(mairie("Port-Exemple Cedex", "20538", "212000011"))).toBe("2A001");
    expect(communeDe("Bois-Exemple", "95000", index)).toBeNull();
    expect(commune(mairie("Bois-Exemple", "95000", "219500011"))).toBe("95001");
    // Without a SIREN, its SIRET gives it (its first nine digits); with neither, the name alone: none here.
    expect(commune(mairie("Bois-Exemple", "95000", null, "21950001100017"))).toBe("95001");
    expect(commune(mairie("Bois-Exemple", "95000", null))).toBeNull();
    // A postcode of a neighbouring département, no postcode at all: the SIREN says it.
    expect(commune(mairie("Exemple-le-Village", "96000", "219900029"))).toBe("99002");
    expect(commune(mairie("Nulle-Part", null, "219900029"))).toBe("99002");
  });

  it("takes the SIREN's commune over a neighbouring postal town, but not from another département than a found name", () => {
    // The village's post goes through the city: the city's name and postcode, the village's SIREN.
    expect(commune(mairie("Exemple-Ville", "99000", "219900029"))).toBe("99002");
    // The directory's SIREN of another département's commune, while the town is found in the postcode's: the town.
    expect(commune(mairie("Exemple-Ville", "99000", "219600019"))).toBe("99001");
    // A SIREN the list does not know (an overseas collectivity's, a wrong one): the name, or nothing.
    expect(commune(mairie("Exemple-Ville", "99000", "200000999"))).toBe("99001");
    expect(commune(mairie("Nulle-Part", "99000", "200000999"))).toBeNull();
  });
});

describe("a site shared by a group of communes and its seat's city", () => {
  const index = indexCommunes(COG_SIRENS);
  const sirens = sirensDe(LISTE, index);
  const epci = (hote: string, ville: string | null, cp: string | null, siren = "200000001") =>
    office("epci", hote, ville, cp, siren);
  const mairie = (hote: string, ville: string, cp: string, siren: string) => office("mairie", hote, ville, cp, siren);
  const de = (hote: string, ...guichets: Guichet[]) => territoireDe([hote], parHote(...guichets), index, sirens);

  it("counts for the city too when the town hall of the group's seat declares the site, and only that one", () => {
    const ville = mairie("v.example", "Exemple-Ville", "99000", "219900011");
    const village = mairie("v.example", "Exemple-le-Village", "99000", "219900029");
    const groupe = epci("v.example", "Exemple-Ville", "99000");
    const attendu = {
      commune: { code: "99001", nom: "Exemple-Ville" },
      groupement: { nom: "Guichet", siren: "200000001" },
      departement: "99",
      region: "98",
      niveau: "probable",
    };
    expect(de("v.example", groupe, ville)).toEqual(attendu);
    // A village that lists the same site does not take the city's place, nor hide it.
    expect(de("v.example", groupe, village, ville)).toEqual(attendu);
    // A village alone that lists its group's site does not make it its own.
    expect(de("v.example", groupe, village)).toEqual({ ...attendu, commune: null });
  });

  it("places a group whose postal address does not say its seat by its member communes' département", () => {
    // A CEDEX postcode that reads as another département: the seat's town among the members' communes.
    const corse = epci("c.example", "Port-Exemple Cedex", "20538", "200000003");
    expect(de("c.example", corse)).toMatchObject({ commune: null, departement: "2A", region: "94" });
    expect(de("c.example", corse, mairie("c.example", "Port-Exemple", "20130", "212000011"))).toMatchObject({
      commune: { code: "2A001" },
      departement: "2A",
    });
    // A postal town that is no commune: the only département of the members.
    expect(de("c.example", epci("c.example", "Parc Exemple", null, "200000003"))).toMatchObject({
      commune: null,
      departement: "2A",
    });
    // A town and postcode that designate a commune outside every member's département are not the seat's.
    expect(de("y.example", epci("y.example", "Bois-Exemple-la-Forêt", "95000", "200000003"))).toMatchObject({
      commune: null,
      departement: "2A",
    });
    // Members in two départements: the postcode's, among them; else none.
    expect(de("g.example", epci("g.example", "Parc Exemple", "95027", "200000002"))).toMatchObject({
      departement: "95",
      region: "11",
    });
    expect(de("g.example", epci("g.example", "Parc Exemple", "99027", "200000002"))).toMatchObject({
      departement: null,
      region: null,
    });
    // A group whose SIREN the list does not know: its name and postcode alone, as before.
    expect(de("x.example", epci("x.example", "Parc Exemple", "99000", "200000009"))).toMatchObject({
      departement: null,
      region: null,
    });
  });

  it("publishes a territory with both a commune and a group: the schema allows it", () => {
    const schema = DOMAINE.properties?.["territoire"];
    if (schema === undefined) throw new Error("schéma absent");
    expect(
      valider(
        {
          commune: { code: "99001", nom: "Exemple-Ville" },
          groupement: { nom: "Métropole Exemple", siren: "200000001" },
          departement: "99",
          region: "98",
          niveau: "probable",
        },
        schema,
      ),
    ).toEqual([]);
  });

  it("gives each domain's territory with the SIREN, in the collection", () => {
    const territoires = territoiresDesDomaines(
      new Map([["m.example", ["m.example", "www.m.example"]]]),
      [mairie("www.m.example", "Bois-Exemple", "95000", "219500011")],
      index,
      sirens,
    );
    expect(territoires.get("m.example")).toMatchObject({ commune: { code: "95001" }, departement: "95" });
  });
});

describe("the list of the communes' SIREN (card 51), read with the day's sources", () => {
  const index = indexCommunes(COG_SIRENS);
  /** An answer of that size, made up: codes 10000 and on, each with a SIREN and a group. */
  const reponse = (nombre: number) =>
    Array.from({ length: nombre }, (_, i) => ({
      code: String(10_000 + i),
      nom: "Exemple",
      siren: String(210_000_000 + i),
      codeEpci: "200000001",
    }));

  it("keeps the three identifiers only, and refuses an answer cut short, or that is not the list", () => {
    const liste = lireListeCommunes([...reponse(COMMUNES_SIREN_MIN), { code: "97501" }, { code: "x", siren: "1" }, 3]);
    expect(liste).toHaveLength(COMMUNES_SIREN_MIN + 1);
    expect(liste[0]).toEqual({ code: "10000", siren: "210000000", epci: "200000001" });
    expect(liste.at(-1)).toEqual({ code: "97501", siren: "", epci: "" });
    expect(() => lireListeCommunes(reponse(COMMUNES_SIREN_MIN - 1))).toThrow("avec un SIREN seulement");
    // The same commune again and again does not make the list long enough.
    expect(() => lireListeCommunes(Array(COMMUNES_SIREN_MIN).fill(reponse(1)[0]))).toThrow("avec un SIREN seulement");
    // A list whose group codes are renamed or gone would take the groups placed through their members off the site.
    const sansGroupes = reponse(COMMUNES_SIREN_MIN).map(({ code, siren }) => ({ code, siren }));
    expect(() => lireListeCommunes(sansGroupes)).toThrow("avec un groupement seulement");
    expect(() => lireListeCommunes({ erreur: 1 })).toThrow("illisible");
  });

  it("joins it with the COG only, never a SIREN two communes share, and gives each group's départements", () => {
    const { communes, groupements } = sirensDe(
      [
        ...LISTE,
        { code: "99999", siren: "219999999", epci: "200000001" },
        { code: "95002", siren: "212000011", epci: "" },
      ],
      index,
    );
    // 212000011 is Port-Exemple's and, on the last line, another commune's: neither.
    expect(communes.has("212000011")).toBe(false);
    expect(communes.get("219900011")?.code).toBe("99001");
    expect(communes.has("219999999")).toBe(false);
    expect([...(groupements.get("200000001") ?? [])]).toEqual(["99"]);
    expect([...(groupements.get("200000002") ?? [])].sort()).toEqual(["95", "96"]);
  });

  it("finds the départements made of a single commune in the official communes: Paris", () => {
    const reel = indexCommunes(readFileSync("referentiels/cog/communes-2026.csv", "utf8"));
    expect([...communesSeules(reel)]).toEqual([["75", { code: "75056", nom: "Paris" }]]);
  });
});
