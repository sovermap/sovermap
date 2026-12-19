// The values the record pages are prepared for at build (lib/donnees/pre-rendu.ts), from made-up indexes: each domain,
// company, région, département, commune and group of communes once, the English Radiographies of the « État » perimeter
// only, nothing at all behind a closed door (and nothing read then), and a file that cannot be read stops the build.
// The reader of the data is replaced; nothing is read from the network.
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
      ["service.gouv.example", 1],
      ["mairie.example", 0],
      ["SERVICE.GOUV.EXAMPLE", 1],
      ["autre.example", 0],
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
  it("are one for each domain of the index in French, each once, and the « État » perimeter's in English", async () => {
    const { parametresRadiographies } = await pretes();
    const fr = (await parametresRadiographies("fr")).map((p) => p.domaine);
    expect(fr.length).toBe(new Set(fr).size);
    expect(fr).toContain("mairie.example");
    expect(fr).toContain("autre.example");
    const en = (await parametresRadiographies("en")).map((p) => p.domaine);
    expect(en.length).toBe(new Set(en).size);
    expect(en).toContain("service.gouv.example");
    expect(en).not.toContain("mairie.example");
    expect(en).not.toContain("autre.example");
    for (const domaine of [...fr, ...en]) expect(domaine).toBe(domaine.toLowerCase());
  });

  it("are none when the index is not published yet, and stop the build when it cannot be read or is not the index", async () => {
    donnees.fichiers.delete("index/domaines.json");
    expect(await (await pretes()).parametresRadiographies("fr")).toEqual([]);
    donnees.fichiers.set("index/domaines.json", "indisponible");
    await expect((await pretes()).parametresRadiographies("fr")).rejects.toThrow();
    donnees.fichiers.set("index/domaines.json", { pas: "l'index" });
    await expect((await pretes()).parametresRadiographies("fr")).rejects.toThrow();
  });
});

describe("the companies prepared at build", () => {
  it("are one for each company of the index", async () => {
    const { parametresSocietes } = await pretes();
    expect((await parametresSocietes()).map((p) => p.cle).sort()).toEqual(["autre", "exemple"]);
    donnees.fichiers.set("index/exploitants.json", "indisponible");
    await expect((await pretes()).parametresSocietes()).rejects.toThrow();
    donnees.fichiers.delete("index/exploitants.json");
    expect(await (await pretes()).parametresSocietes()).toEqual([]);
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
    donnees.fichiers.set("index/territoires/35.json", {
      departement: "35",
      conseil: [],
      communes: [
        { code: "35238", nom: "Rennes", domaines: [] },
        { code: "35051", nom: "Bruz", domaines: [] },
      ],
      groupements: [
        { siren: "243500139", nom: "Rennes Métropole", domaines: [] },
        { siren: null, nom: "Sans SIREN", domaines: [] },
      ],
    });
    donnees.fichiers.set("index/territoires/22.json", {
      departement: "22",
      conseil: [],
      communes: [],
      groupements: [],
    });
  }

  it("are read once for every family, each key written as the pages write their own address", async () => {
    territoires();
    const pretes_ = await pretes();
    const [regions, departements, communes, groupements] = await Promise.all([
      pretes_.parametresRegions(),
      pretes_.parametresDepartements(),
      pretes_.parametresCommunes(),
      pretes_.parametresGroupements(),
    ]);
    expect(regions.map((r) => r.cle)).toEqual(["53-bretagne"]);
    expect(departements.map((d) => d.cle).sort()).toEqual(["22-cotes-d-armor", "35-ille-et-vilaine"]);
    expect(communes.map((c) => c.cle).sort()).toEqual(["35051-bruz", "35238-rennes"]);
    expect(groupements.map((g) => g.cle)).toEqual(["243500139-rennes-metropole"]);
    // The index of the territories and the file of each département, once each.
    expect(donnees.lectures.filter((c) => c === "index/territoires.json")).toHaveLength(1);
    expect(donnees.lectures.filter((c) => c === "index/territoires/35.json")).toHaveLength(1);
  });

  it("are none when the index is not published yet, and stop the build when a file cannot be read", async () => {
    expect(await (await pretes()).parametresRegions()).toEqual([]);
    expect(await (await pretes()).parametresCommunes()).toEqual([]);
    territoires();
    donnees.fichiers.set("index/territoires/35.json", "indisponible");
    await expect((await pretes()).parametresCommunes()).rejects.toThrow();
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
      expect(await p.parametresCommunes()).toEqual([]);
      expect(await p.parametresGroupements()).toEqual([]);
    }
    expect(donnees.lectures).toEqual([]);
  });
});
