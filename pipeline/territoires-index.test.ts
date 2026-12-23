// Tests of the territories' index: made-up domains (RFC 2606) and made-up COG lines; no network.
import { describe, expect, it } from "vitest";
import { lireEtatPublie } from "../lib/donnees/lecture";
import type { EnregistrementDomaine, EnregistrementNom, Etat, Exploitant } from "./publication";
import type { Territoire } from "./territoires";
import { indexTerritoires, lireNomsCog, premierDe, type Repartition } from "./territoires-index";

const NOMS = lireNomsCog(
  "reg,cheflieu,libelle\n84,69123,Auvergne-Rhône-Alpes\n",
  "dep,reg,cheflieu,libelle\n01,84,01053,Ain\n69,84,69123,Rhône\n",
  "comer,libelle\n977,Saint-Barthélemy\n",
);

const territoire = (t: Partial<Territoire>): Territoire => ({
  commune: null,
  groupement: null,
  departement: null,
  region: null,
  niveau: "probable",
  ...t,
});

/** A made-up day: each domain with its territory, its web name classified. */
function jour(
  domaines: [string, Territoire | undefined, EnregistrementNom["categorie"], boolean | null, Exploitant[]?][],
): Etat {
  return {
    domaines: new Map(
      domaines.map(([d, t]) => [
        d,
        {
          domaine: d,
          nomWeb: `www.${d}`,
          ...(t === undefined ? {} : { territoire: t }),
        } as unknown as EnregistrementDomaine,
      ]),
    ),
    noms: new Map(
      domaines.map(([d, , categorie, horsUE, exploitants = []]) => [
        `www.${d}`,
        { nom: `www.${d}`, domaine: d, categorie, horsUE, etat: "ok", exploitants } as unknown as EnregistrementNom,
      ]),
    ),
  };
}

describe("the territories' index (C.6, D.2)", () => {
  const etat = jour([
    [
      "mairie-b.example",
      territoire({ commune: { code: "01053", nom: "Bourg" }, departement: "01", region: "84" }),
      "France",
      false,
    ],
    [
      "mairie-a.example",
      territoire({ commune: { code: "01004", nom: "Ambérieu" }, departement: "01", region: "84" }),
      "hors d'Europe",
      true,
    ],
    [
      "agglo.example",
      territoire({ groupement: { nom: "Agglo Exemple", siren: "200000001" }, departement: "01", region: "84" }),
      "France",
      false,
    ],
    ["departement.example", territoire({ departement: "01", region: "84" }), "UE hors France", false],
    ["region.example", territoire({ region: "84" }), "non déterminé", null],
    [
      "lyon.example",
      territoire({ commune: { code: "69123", nom: "Lyon" }, departement: "69", region: "84" }),
      "France",
      false,
    ],
    [
      "ile.example",
      territoire({ commune: { code: "97701", nom: "Saint-Barthélemy" }, departement: "977" }),
      "France",
      false,
    ],
    ["ministere.example", undefined, "France", false],
  ]);
  const fichiers = indexTerritoires(etat, NOMS);
  const lire = (chemin: string) => JSON.parse(fichiers.get(chemin) ?? "null") as Record<string, unknown>;

  it("counts each région's and département's domains, by category of seat, and gives their councils' domains, with the COG's names", () => {
    const repartition = (r: Partial<Repartition>): Repartition => ({
      horsUE: 0,
      france: 0,
      ueHorsFrance: 0,
      nonDetermine: 0,
      neRepondPas: 0,
      ...r,
    });
    expect(lire("index/territoires.json")).toEqual({
      regions: {
        "84": {
          nom: "Auvergne-Rhône-Alpes",
          domaines: 6,
          repartition: repartition({ horsUE: 1, france: 3, ueHorsFrance: 1, nonDetermine: 1 }),
          conseil: ["region.example"],
        },
      },
      departements: {
        "01": {
          nom: "Ain",
          region: "84",
          domaines: 4,
          repartition: repartition({ horsUE: 1, france: 2, ueHorsFrance: 1 }),
          conseil: ["departement.example"],
        },
        "69": { nom: "Rhône", region: "84", domaines: 1, repartition: repartition({ france: 1 }), conseil: [] },
        "977": {
          nom: "Saint-Barthélemy",
          region: null,
          domaines: 1,
          repartition: repartition({ france: 1 }),
          conseil: [],
        },
      },
      // A group's page finds its département by its SIREN.
      groupements: { "200000001": "01" },
    });
  });

  it("lists a département's communes and groups by their codes, never by a share, each domain with its category", () => {
    expect(lire("index/territoires/01.json")).toEqual({
      departement: "01",
      conseil: [{ domaine: "departement.example", categorie: "UE hors France", horsUE: false, repond: true }],
      communes: [
        {
          code: "01004",
          nom: "Ambérieu",
          domaines: [{ domaine: "mairie-a.example", categorie: "hors d'Europe", horsUE: true, repond: true }],
        },
        {
          code: "01053",
          nom: "Bourg",
          domaines: [{ domaine: "mairie-b.example", categorie: "France", horsUE: false, repond: true }],
        },
      ],
      groupements: [
        {
          nom: "Agglo Exemple",
          siren: "200000001",
          domaines: [{ domaine: "agglo.example", categorie: "France", horsUE: false, repond: true }],
        },
      ],
    });
    expect([...fichiers.keys()].sort()).toEqual([
      "index/territoires.json",
      "index/territoires/01.json",
      "index/territoires/69.json",
      "index/territoires/977.json",
    ]);
  });

  it("says a domain whose web name did not answer: « repond » false, never counted as a determined category (D.2)", () => {
    const etat = jour([
      [
        "mairie-muette.example",
        territoire({ commune: { code: "01004", nom: "Ambérieu" }, departement: "01", region: "84" }),
        "non déterminé",
        null,
      ],
    ]);
    // The web name's measure failed that day.
    const nomMuet = etat.noms.get("www.mairie-muette.example") as unknown as { etat: string };
    nomMuet.etat = "echec";
    const f = indexTerritoires(etat, NOMS).get("index/territoires/01.json");
    expect(JSON.parse(f ?? "{}")).toMatchObject({
      communes: [
        {
          code: "01004",
          domaines: [{ domaine: "mairie-muette.example", categorie: "non déterminé", horsUE: null, repond: false }],
        },
      ],
    });
  });

  it("counts a domain that does not answer apart, so that the five counts add up to the domains (method 0.4)", () => {
    const etat = jour([
      [
        "mairie-a.example",
        territoire({ commune: { code: "01004", nom: "Ambérieu" }, departement: "01", region: "84" }),
        "hors d'Europe",
        true,
      ],
      [
        "mairie-b.example",
        territoire({ commune: { code: "01053", nom: "Bourg" }, departement: "01", region: "84" }),
        "non déterminé",
        null,
      ],
      [
        "mairie-c.example",
        territoire({ commune: { code: "01001", nom: "Un" }, departement: "01", region: "84" }),
        "non déterminé",
        null,
      ],
    ]);
    (etat.noms.get("www.mairie-c.example") as unknown as { etat: string }).etat = "echec";
    const index = JSON.parse(indexTerritoires(etat, NOMS).get("index/territoires.json") ?? "{}") as {
      departements: Record<string, { domaines: number; repartition: Repartition }>;
    };
    expect(index.departements["01"]).toMatchObject({
      domaines: 3,
      repartition: { horsUE: 1, france: 0, ueHorsFrance: 0, nonDetermine: 1, neRepondPas: 1 },
    });
  });

  it("counts the verdict « outside the EU » whatever the category (C2-4), a name absent from the day as not answering, and adds up everywhere", () => {
    const etat = jour([
      [
        "mairie-a.example",
        territoire({ commune: { code: "01004", nom: "Ambérieu" }, departement: "01", region: "84" }),
        "non déterminé",
        true,
      ],
      [
        "mairie-b.example",
        territoire({ commune: { code: "69123", nom: "Lyon" }, departement: "69", region: "84" }),
        "France",
        false,
      ],
      [
        "mairie-c.example",
        territoire({ commune: { code: "01001", nom: "Un" }, departement: "01", region: "84" }),
        "France",
        false,
      ],
    ]);
    etat.noms.delete("www.mairie-c.example");
    const index = JSON.parse(indexTerritoires(etat, NOMS).get("index/territoires.json") ?? "{}") as {
      regions: Record<string, { domaines: number; repartition: Repartition }>;
      departements: Record<string, { domaines: number; repartition: Repartition }>;
    };
    expect(index.departements["01"]?.repartition).toEqual({
      horsUE: 1,
      france: 0,
      ueHorsFrance: 0,
      nonDetermine: 0,
      neRepondPas: 1,
    });
    for (const territoire of [...Object.values(index.regions), ...Object.values(index.departements)]) {
      const somme = Object.values(territoire.repartition).reduce((a, b) => a + b, 0);
      expect(somme).toBe(territoire.domaines);
    }
  });
  it("carries the reason of an undetermined category, only for a name that answered (D.7)", () => {
    const etat = jour([
      [
        "mairie-a.example",
        territoire({ commune: { code: "01004", nom: "Ambérieu" }, departement: "01", region: "84" }),
        "non déterminé",
        null,
      ],
      [
        "mairie-b.example",
        territoire({ commune: { code: "01053", nom: "Bourg" }, departement: "01", region: "84" }),
        "non déterminé",
        null,
      ],
    ]);
    (etat.noms.get("www.mairie-a.example") as unknown as { raison: string }).raison = "exploitant-inconnu";
    const b = etat.noms.get("www.mairie-b.example") as unknown as { raison: string; etat: string };
    b.raison = "mere-non-trouvee";
    b.etat = "echec";
    const f = JSON.parse(indexTerritoires(etat, NOMS).get("index/territoires/01.json") ?? "{}") as {
      communes: { code: string; domaines: { raison?: string; repond: boolean }[] }[];
    };
    expect(f.communes.map((c) => [c.code, c.domaines[0]?.repond, c.domaines[0]?.raison])).toEqual([
      ["01004", true, "exploitant-inconnu"],
      ["01053", false, undefined],
    ]);
  });

  it("names each file in lower case, so that the site reads them all, Corsica's too", () => {
    const corse = indexTerritoires(
      jour([
        [
          "mairie-corse.example",
          territoire({ commune: { code: "2A004", nom: "Ajaccio" }, departement: "2A", region: "94" }),
          "France",
          false,
        ],
        ...[...etat.domaines.keys()].map((d): [string, Territoire | undefined, "France", false] => [
          d,
          etat.domaines.get(d)?.territoire,
          "France",
          false,
        ]),
      ]),
      NOMS,
    );
    expect(corse.has("index/territoires/2a.json")).toBe(true);
    expect(JSON.parse(corse.get("index/territoires/2a.json") ?? "null")).toMatchObject({ departement: "2A" });
    // Every path the collection writes is one the site keeps from etat.json's checksums (lib/donnees/lecture.ts).
    const sommes = Object.fromEntries([...corse.keys()].map((chemin) => [chemin, "a".repeat(64)]));
    const lu = lireEtatPublie({ date: "2026-11-24", statut: "preparation", jours: 1, sommes });
    expect(Object.keys(lu?.sommes ?? {}).sort()).toEqual([...corse.keys()].sort());
  });

  it("keeps a code the COG does not name, and says so", () => {
    const inconnu = indexTerritoires(
      jour([["x.example", territoire({ departement: "99", region: "99" }), "France", false]]),
      NOMS,
    );
    expect(JSON.parse(inconnu.get("index/territoires.json") ?? "null")).toEqual({
      regions: {
        "99": {
          nom: "99",
          nomInconnu: true,
          domaines: 1,
          repartition: { horsUE: 0, france: 1, ueHorsFrance: 0, nonDetermine: 0, neRepondPas: 0 },
          conseil: [],
        },
      },
      departements: {
        "99": {
          nom: "99",
          nomInconnu: true,
          region: null,
          domaines: 1,
          repartition: { horsUE: 0, france: 1, ueHorsFrance: 0, nonDetermine: 0, neRepondPas: 0 },
          conseil: ["x.example"],
        },
      },
      groupements: {},
    });
  });

  it("refuses a COG file whose columns changed", () => {
    expect(() => lireNomsCog("code,nom\n84,X\n", "dep,reg,libelle\n", "comer,libelle\n")).toThrow(
      /colonnes attendues absentes/,
    );
  });
});

describe("a site shared by a city and its group, and a département of one commune (Paris)", () => {
  const etat = jour([
    [
      "metropole.example",
      territoire({
        commune: { code: "01053", nom: "Bourg" },
        groupement: { nom: "Métropole Exemple", siren: "200000001" },
        departement: "01",
        region: "84",
      }),
      "hors d'Europe",
      true,
    ],
    ["conseil.example", territoire({ departement: "69", region: "84" }), "France", false],
  ]);
  const fichiers = indexTerritoires(etat, NOMS, new Map([["69", { code: "69123", nom: "Lyon" }]]));
  const lire = (chemin: string) =>
    JSON.parse(fichiers.get(chemin) ?? "null") as {
      communes: { code: string; domaines: { domaine: string }[] }[];
      groupements: { siren: string; domaines: { domaine: string }[] }[];
      conseil: { domaine: string }[];
      departements: Record<string, { domaines: number; repartition: Repartition; conseil: string[] }>;
      regions: Record<string, { domaines: number; repartition: Repartition }>;
    };
  const noms = (liste: { domaine: string }[]) => liste.map((d) => d.domaine);

  it("lists it under the commune and under the group, and counts it once in each total", () => {
    const ain = lire("index/territoires/01.json");
    expect(ain.communes.map((c) => [c.code, noms(c.domaines)])).toEqual([["01053", ["metropole.example"]]]);
    expect(ain.groupements.map((g) => [g.siren, noms(g.domaines)])).toEqual([["200000001", ["metropole.example"]]]);
    expect(ain.conseil).toEqual([]);
    const index = lire("index/territoires.json");
    expect(index.departements["01"]).toMatchObject({ domaines: 1, repartition: { horsUE: 1, france: 0 } });
    expect(index.regions["84"]).toMatchObject({ domaines: 2, repartition: { horsUE: 1, france: 1 } });
  });

  it("gives the council's site of a département of one commune to that commune too, still counted once", () => {
    const rhone = lire("index/territoires/69.json");
    expect(noms(rhone.conseil)).toEqual(["conseil.example"]);
    expect(rhone.communes.map((c) => [c.code, noms(c.domaines)])).toEqual([["69123", ["conseil.example"]]]);
    const index = lire("index/territoires.json");
    expect(index.departements["69"]).toMatchObject({ domaines: 1, conseil: ["conseil.example"] });
  });
});

describe("the operator that serves the most sites of a territory", () => {
  const heberge = (societe: string | null) => ({ role: "hébergé par", societe }) as unknown as Exploitant;
  const diffuse = (societe: string) => ({ role: "diffusé par", societe }) as unknown as Exploitant;
  const site = (exploitants: Exploitant[], etat = "ok") => ({ etat, exploitants }) as unknown as EnregistrementNom;

  it("counts each site once: under the operator that delivers it, otherwise the first that hosts it", () => {
    expect(
      premierDe([
        site([heberge("alpha"), diffuse("beta")]),
        site([heberge("beta"), heberge("alpha")]),
        site([heberge(null), heberge("alpha")]),
      ]),
    ).toEqual({ exploitant: "beta", sites: 2 });
  });

  it("names nobody when two are equal, or when more sites have no known operator", () => {
    expect(premierDe([site([heberge("alpha")]), site([heberge("beta")])])).toBeUndefined();
    expect(premierDe([site([heberge("alpha")]), site([heberge(null)])])).toBeUndefined();
    expect(premierDe([site([heberge("alpha")]), site([heberge("alpha")]), site([])])).toEqual({
      exploitant: "alpha",
      sites: 2,
    });
    expect(premierDe([])).toBeUndefined();
  });

  it("leaves out a site that does not answer, or that has no record", () => {
    expect(premierDe([site([heberge("alpha")]), site([heberge("beta")], "nxdomain"), undefined])).toEqual({
      exploitant: "alpha",
      sites: 1,
    });
  });

  it("stands beside the répartition of a région and of a département, and for the whole country, only when there is one", () => {
    const lieu = (commune: string) =>
      territoire({ commune: { code: commune, nom: commune }, departement: "01", region: "84" });
    const index = (exploitants: Exploitant[][]) =>
      JSON.parse(
        indexTerritoires(
          jour(exploitants.map((e, i) => [`c${i}.example`, lieu(`0100${i}`), "France", false, e])),
          NOMS,
        ).get("index/territoires.json") ?? "{}",
      ) as Record<"regions" | "departements", Record<string, Record<string, unknown>>> & { premier?: unknown };
    const deux = index([[heberge("alpha")], [heberge("alpha")], [heberge("beta")]]);
    expect(deux.regions["84"]?.["premier"]).toEqual({ exploitant: "alpha", sites: 2 });
    expect(deux.departements["01"]?.["premier"]).toEqual({ exploitant: "alpha", sites: 2 });
    expect(deux.premier).toEqual({ exploitant: "alpha", sites: 2 });
    expect(index([[heberge("alpha")], [heberge("beta")]]).regions["84"]).not.toHaveProperty("premier");
  });
});
