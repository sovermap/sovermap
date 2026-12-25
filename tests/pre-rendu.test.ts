// The values the record pages are prepared for at build (lib/donnees/pre-rendu.ts), from made-up indexes: each company,
// région and département once, the Radiographies of the domains that end in « .gouv.fr » only (the others, the communes and
// the groups of communes are not prepared), nothing at all behind a closed door (and nothing read then), and a file that
// cannot be read stops the build. The reader of the data is replaced; nothing is read from the network.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The files of the made-up day, by path; the word « indisponible » stands for a file that cannot be read. */
const donnees = vi.hoisted(() => ({ fichiers: new Map<string, unknown>(), lectures: [] as string[] }));

vi.mock("@/lib/donnees/lecture", () => ({
  lecteur: {
    etat: async () => ({ statut: "ok", donnees: { date: "2026-12-02", jours: 1 }, date: "2026-12-02" }),
    fichier: async (chemin: string) => {
      donnees.lectures.push(chemin);
      const valeur = donnees.fichiers.get(chemin);
      if (valeur === undefined) return { statut: "absent" };
      if (valeur === "indisponible") return { statut: "indisponible" };
      return { statut: "ok", donnees: valeur, date: "2026-12-02" };
    },
  },
}));

const environnement = { ...process.env };

/** A fresh copy of the module each time: the territories it reads are kept by the process, one day at a time. */
async function pretes() {
  vi.resetModules();
  return import("@/lib/donnees/pre-rendu");
}

function jourDeLEssai() {
  donnees.fichiers.clear();
  donnees.lectures.length = 0;
  donnees.fichiers.set("index/domaines.json", {
    domaines: [
      ["service.gouv.fr", 1],
      ["mairie.example", 0],
      ["SERVICE.GOUV.FR", 1],
      ["autre.example", 0],
      ["academie.fr", 1],
      ["gouv.fr", 1],
      ["collectivite.gouv.fr", 0],
      ["gouv.fr.example", 1],
    ],
  });
  donnees.fichiers.set("index/exploitants.json", {
    exemple: {
      nom: "Exemple SA",
      pays: "FR",
      mere: null,
      paysMere: null,
      categorie: "France",
      maillons: [],
      controle: null,
      mereCherchee: null,
      domaines: 2,
    },
    autre: {
      nom: "Autre SA",
      pays: "US",
      mere: null,
      paysMere: null,
      categorie: "hors d'Europe",
      maillons: [],
      controle: null,
      mereCherchee: null,
      domaines: 1,
    },
  });
}

beforeEach(() => {
  process.env["SITE_PUBLIC"] = "open";
  jourDeLEssai();
});
afterEach(() => {
  process.env = { ...environnement };
});

describe("the Radiographies prepared at build", () => {
  it("are one for each domain that ends in « .gouv.fr », each once, in lower case: the others are not prepared", async () => {
    const { parametresRadiographies } = await pretes();
    const fr = (await parametresRadiographies("fr")).map((p) => p.domaine).sort();
    expect(fr).toEqual(["collectivite.gouv.fr", "service.gouv.fr"]);
    // Neither the domain that is only the end, nor a domain of the perimeter under another name, nor another one.
    for (const autre of ["gouv.fr", "academie.fr", "mairie.example", "autre.example", "gouv.fr.example"]) {
      expect(fr).not.toContain(autre);
    }
  });

  it("are, in English, those of the « État » perimeter only: beyond it, the French page is the one there is", async () => {
    const { parametresRadiographies } = await pretes();
    expect((await parametresRadiographies("en")).map((p) => p.domaine)).toEqual(["service.gouv.fr"]);
  });

  it("are none when the index is not published yet, and stop the build when it cannot be read or is not the index", async () => {
    donnees.fichiers.delete("index/domaines.json");
    expect(await (await pretes()).parametresRadiographies("fr")).toEqual([]);
    donnees.fichiers.set("index/domaines.json", "indisponible");
    await expect((await pretes()).parametresRadiographies("fr")).rejects.toThrow();
    donnees.fichiers.set("index/domaines.json", { pas: "l'index" });
    await expect((await pretes()).parametresRadiographies("en")).rejects.toThrow();
  });
});

describe("the companies prepared at build", () => {
  it("are one for each company of the index", async () => {
    const { parametresSocietes } = await pretes();
    expect((await parametresSocietes()).map((p) => p.cle).sort()).toEqual(["autre", "exemple"]);
    // The old key of an operator that the day names differently is prepared too: its page leads to the new one.
    const index = donnees.fichiers.get("index/exploitants.json") as Record<string, unknown>;
    donnees.fichiers.set("index/exploitants.json", { ...index, "imperva-inc": index["exemple"] });
    expect((await (await pretes()).parametresSocietes()).map((p) => p.cle)).toContain("incapsula-inc");
    donnees.fichiers.set("index/exploitants.json", {
      ...index,
      "imperva-inc": index["exemple"],
      "incapsula-inc": index["exemple"],
    });
    const cles = (await (await pretes()).parametresSocietes()).map((p) => p.cle);
    expect(cles.filter((c) => c === "incapsula-inc")).toHaveLength(1);
    donnees.fichiers.set("index/exploitants.json", "indisponible");
    await expect((await pretes()).parametresSocietes()).rejects.toThrow();
    donnees.fichiers.delete("index/exploitants.json");
    expect(await (await pretes()).parametresSocietes()).toEqual([]);
  });
});

describe("the ministries prepared at build", () => {
  it("are one for each of the day, and the old address of one renamed, which « Comparer » never prepares", async () => {
    donnees.fichiers.set("index/ministeres.json", {
      "da1d6275-6710-485d-a249-282cac69dfe7": { nom: "Ministère de la Culture et du Patrimoine", domaines: [] },
      "11111111-2222-4333-8444-555555555555": { nom: "Ministère de la Mer", domaines: [] },
    });
    const { parametresMinisteres, parametresComparerA, parametresComparerPaires } = await pretes();
    const duJour = ["ministere-de-la-culture-et-du-patrimoine", "ministere-de-la-mer"];
    expect((await parametresMinisteres()).map((p) => p.slug)).toEqual([...duJour, "ministere-de-la-culture"]);
    expect((await parametresComparerA()).map((p) => p.a)).toEqual(duJour);
    expect(await parametresComparerPaires()).toEqual([{ a: duJour[0], b: duJour[1] }]);
  });
});

describe("the territories prepared at build", () => {
  function territoires() {
    donnees.fichiers.set("index/territoires.json", {
      regions: { "53": { nom: "Bretagne", domaines: 0, conseil: [] } },
      departements: {
        "35": { nom: "Ille-et-Vilaine", region: "53", domaines: 0, conseil: [] },
        "22": { nom: "Côtes-d'Armor", region: "53", domaines: 0, conseil: [] },
      },
      groupements: { "243500139": "35" },
    });
  }

  it("are read once for both families, each key written as the pages write their own address", async () => {
    territoires();
    const pretes_ = await pretes();
    const [regions, departements] = await Promise.all([pretes_.parametresRegions(), pretes_.parametresDepartements()]);
    expect(regions.map((r) => r.cle)).toEqual(["53-bretagne"]);
    expect(departements.map((d) => d.cle).sort()).toEqual(["22-cotes-d-armor", "35-ille-et-vilaine"]);
    // Only the index of the territories is read: not a file of a département, which holds the communes.
    expect(donnees.lectures).toEqual(["index/territoires.json"]);
  });

  it("are none when the index is not published yet, and stop the build when it cannot be read", async () => {
    expect(await (await pretes()).parametresRegions()).toEqual([]);
    donnees.fichiers.set("index/territoires.json", "indisponible");
    await expect((await pretes()).parametresDepartements()).rejects.toThrow();
  });
});

describe("a closed door", () => {
  it("prepares nothing and reads nothing, for every family, in both languages", async () => {
    for (const fermee of [undefined, "closed", ""]) {
      if (fermee === undefined) delete process.env["SITE_PUBLIC"];
      else process.env["SITE_PUBLIC"] = fermee;
      const p = await pretes();
      expect(await p.parametresRadiographies("fr")).toEqual([]);
      expect(await p.parametresRadiographies("en")).toEqual([]);
      expect(await p.parametresSocietes()).toEqual([]);
      expect(await p.parametresRegions()).toEqual([]);
      expect(await p.parametresDepartements()).toEqual([]);
    }
    expect(donnees.lectures).toEqual([]);
  });
});
