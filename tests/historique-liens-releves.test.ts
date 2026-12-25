// The days of the rule of the published ranges (method 0.6), replayed: the state of a day says which links « network → company » a
// provider's own file raised that day, and the replay raises them again (scripts/historique/liens-releves.ts). The model is the
// first of these days, 18/12/2026: one name of the State served by an AS whose row had a single producer, published
// « confirmé » because Oracle publishes the range as its own. Without the mark the day's tables do not explain the record, and
// the day was left out. Names under `.example`, companies with two made-up producers; no network.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { FOURNISSEURS } from "../pipeline/plages-fournisseurs";
import { jsonStable, seau } from "../pipeline/publication";
import { MERE_INCONNUE, niveauSources, type ReferentielAs } from "../pipeline/societes";
import { avecLiensReleves, FOURNISSEURS_PASSES, marquesDesRegles } from "../scripts/historique/liens-releves";
import { lireReferentiels } from "../scripts/historique/lire";
import { recalculerJours } from "../scripts/historique/serie";

const source = (hote: string) => ({
  titre: hote,
  url: `https://${hote}/fiche`,
  lu_le: "2026-12-04",
  producteur: hote,
});
const [une, deux] = [[source("registre.example")], [source("registre.example"), source("societes.example")]];
const MARQUE = "31898:plages-oracle";
const tableAs: ReferentielAs = {
  version: "0.14",
  as: {
    "31898": { societe: "oracle-corporation", titulaire_registre: "Oracle Corporation", sources: une },
    "64496": {
      societe: "hebergeur-fr",
      titulaire_registre: "EXEMPLE-HEBERGEUR",
      // Its own record at the register of networks: the weekly re-reading (pipeline/relecture.ts) may contradict it.
      sources: [{ ...source("registre.example"), url: "https://rdap.db.ripe.net/autnum/64496" }],
    },
  },
};
const TABLES = {
  "cdn.json": { version: "0.2", fournisseurs: [] },
  "as-societes.json": tableAs,
  "societes.json": {
    version: "0.21",
    societes: {
      "oracle-corporation": {
        nom: "Oracle Corporation",
        pays: "US",
        mere: MERE_INCONNUE,
        sources: deux,
        sources_mere: [],
      },
      "hebergeur-fr": { nom: "Hébergeur Exemple SAS", pays: "FR", mere: null, sources: deux, sources_mere: deux },
    },
  },
};
const VERSIONS = { cdn: "0.2", as: "0.14", societes: "0.21", methode: "0.6" };

const racine = mkdtempSync(path.join(tmpdir(), "liens-releves-"));
afterAll(() => rmSync(racine, { recursive: true, force: true }));
const ecrire = (chemin: string, contenu: unknown) => {
  mkdirSync(path.dirname(path.join(racine, chemin)), { recursive: true });
  writeFileSync(path.join(racine, chemin), jsonStable(contenu));
};
for (const [nom, table] of Object.entries(TABLES)) ecrire(`tables/cdn0.2-as0.14-societes0.21/${nom}`, table);

const nomWeb = "www.institut.example";
/** The record as published on 18/12/2026, its names changed: the company's link to its AS raised, its parent not found. */
const fiche = {
  nom: nomWeb,
  domaine: "institut.example",
  provenances: ["dila"],
  types: [],
  etat: "ok",
  echec: null,
  cname: [],
  dnssec: false,
  familleEnEchec: null,
  reseaux: [{ as: 31898, plage: "162.241.216.0-162.241.219.255", niveau: "confirmé" }],
  cdn: null,
  exploitants: [
    {
      role: "hébergé par",
      societe: "oracle-corporation",
      preuve: "AS31898",
      niveau: "non déterminé",
      niveauSociete: "confirmé",
    },
  ],
  categorie: "hors d'Europe",
  horsUE: true,
  niveau: "confirmé",
  controle: { accord: true, resolveur: "quad9" },
};
/** The same name on a day that could not read the provider's file: made without it, « probable ». */
const ficheSansLeFichier = {
  ...fiche,
  niveau: "probable",
  exploitants: fiche.exploitants.map((e) => ({ ...e, niveauSociete: "probable" })),
};
const domaine = {
  domaine: "institut.example",
  nomWeb,
  perimetre: "État",
  raisons: ["dila"],
  plateforme: false,
  organismes: 1,
  ministeres: [],
  noms: 1,
  zone: { etat: "ok", echec: null, ns: [], soa: null, ds: null, caa: null },
  serveursDeNoms: { hotes: [], categorie: "non déterminé", horsUE: null, niveau: "non déterminé" },
  messagerie: {
    etat: "aucun",
    mx: [],
    hotes: [],
    categorie: "non déterminé",
    horsUE: null,
    niveau: "non déterminé",
    spf: null,
  },
};

/** The files of a published day, as the branch « donnees » holds them. */
function publier(jour: string, fournisseurs: unknown, n: Record<string, unknown> = fiche, relecture?: unknown) {
  ecrire(`${jour}/etat.json`, {
    date: "2026-12-18",
    schema: 4,
    versions: {
      regles: {
        ...VERSIONS,
        ...(fournisseurs === undefined ? {} : { fournisseurs }),
        ...(relecture === undefined ? {} : { relecture }),
      },
    },
  });
  ecrire(`${jour}/index/domaines.json`, { domaines: [["institut.example", 1, "2026-12-18"]] });
  ecrire(`${jour}/domaines/${seau("institut.example")}.json`, { domaines: [domaine] });
  ecrire(`${jour}/noms/${seau(nomWeb)}.json`, { noms: [n] });
}

let compteur = 0;
/** One published day replayed with the tables of 18/12 and the links raised today. */
function rejouer(fournisseurs: unknown, n: Record<string, unknown> = fiche, relecture?: unknown) {
  compteur += 1;
  const jour = `jours/${compteur}`;
  publier(jour, fournisseurs, n, relecture);
  const tables = lireReferentiels(path.join(racine, "tables/cdn0.2-as0.14-societes0.21"));
  const leves = avecLiensReleves(tables.tableAs, [MARQUE], "2026-12-22");
  if ("inexpliquee" in leves) throw new Error(leves.inexpliquee);
  return recalculerJours([path.join(racine, jour)], {
    aujourdhui: { ...tables, tableAs: leves.tableAs },
    duJour: path.join(racine, "tables"),
    commeLeJour: false,
    methode: "0.6",
  });
}

describe("the replay of 18/12/2026, the first day of the rule of the published ranges", () => {
  it("replays the day once the link its state says raised is raised again", () => {
    const { jours, exclus } = rejouer([MARQUE]);
    expect(exclus).toEqual([]);
    expect(jours[0]).toMatchObject({
      date: "2026-12-18",
      methode: "0.6",
      chiffreTitre: { domaines: 1, horsUEConfirme: 1, horsUEProbable: 0 },
    });
  });
  it("leaves the day out when its state does not say the link: the record is not explained, and nothing is guessed", () => {
    const { jours, exclus } = rejouer(undefined);
    expect(jours).toEqual([]);
    expect(exclus[0]?.pourquoi).toContain("1 incohérent(s)");
  });
  it("replays a day that kept the mark without having read the file: the figure of today's rules does not depend on it", () => {
    const { jours, exclus } = rejouer([MARQUE], ficheSansLeFichier);
    expect(exclus).toEqual([]);
    expect(jours[0]).toMatchObject({ chiffreTitre: { domaines: 1, horsUEConfirme: 1 } });
  });
  it.each([
    ["a file the code does not know", ["31898:plages-inconnues"]],
    ["an AS without a row", ["64511:plages-oracle"]],
    ["a company the file does not speak for", ["64496:plages-oracle"]],
    ["a list that does not read", ["31898"]],
  ])("leaves the day out, with its reason, for %s", (_, fournisseurs) => {
    const { jours, exclus } = rejouer(fournisseurs);
    expect(jours).toEqual([]);
    expect(exclus).toEqual([{ date: "2026-12-18", pourquoi: expect.stringContaining("ne s'explique pas") }]);
  });
});

describe("the replay of a day whose tables the weekly re-reading of the registers had marked", () => {
  // The register gave the network another holder that week: its row fell, and the site had no known operator that day.
  const RELECTURE = "-ripe:as64496";
  const ficheDuJourMarque = {
    ...fiche,
    reseaux: [{ as: 64496, plage: "192.0.2.0-192.0.2.255", niveau: "confirmé" }],
    exploitants: [
      {
        role: "hébergé par",
        societe: null,
        preuve: "AS64496",
        niveau: "non déterminé",
        niveauSociete: "non déterminé",
      },
    ],
    categorie: "non déterminé",
    horsUE: null,
    niveau: "non déterminé",
    raison: "exploitant-inconnu",
  };

  it("explains the record with the mark of its day, then gives it the figure of today's tables", () => {
    const { jours, exclus } = rejouer(undefined, ficheDuJourMarque, [RELECTURE]);
    expect(exclus).toEqual([]);
    // Today's tables hold the row again (no mark any more): the site is known, inside the Union, on a single producer.
    expect(jours[0]).toMatchObject({
      chiffreTitre: { domaines: 1, horsUEConfirme: 0, horsUEProbable: 0, nonDetermine: 0 },
    });
  });

  it("leaves the day out when its state does not say the mark, says one that changes nothing, or one that does not read", () => {
    expect(rejouer(undefined, ficheDuJourMarque).exclus[0]?.pourquoi).toContain("1 incohérent(s)");
    for (const relecture of [["-ripe:as64511"], ["ripe:as64496"], RELECTURE]) {
      const { jours, exclus } = rejouer(undefined, ficheDuJourMarque, relecture);
      expect(jours).toEqual([]);
      expect(exclus).toEqual([{ date: "2026-12-18", pourquoi: expect.stringContaining("une marque de la relecture") }]);
    }
  });
});

describe("the script of the workflow, on two small repositories made for the test", () => {
  // The identity of the commits, assembled here: no address is written in the file (scan:prive).
  const IDENTITE = ["essai", "exemple.test"].join("@");
  const commettre = (depot: string, message: string) => {
    for (const args of [
      ["init", "-q"],
      ["add", "--", "."],
      ["commit", "-q", "-m", message],
    ]) {
      const git = ["-c", "user.name=essai", "-c", `user.email=${IDENTITE}`, "-c", "commit.gpgsign=false", ...args];
      const { status, stderr } = spawnSync("git", git, { cwd: path.join(racine, depot), encoding: "utf8" });
      if (status !== 0) throw new Error(stderr);
    }
  };
  /** One published day whose state raises these links: what the script says and what it writes. */
  function lancer(nom: string, marque: string) {
    publier(`${nom}/donnees`, [marque]);
    commettre(`${nom}/donnees`, "donnees : collecte du 2026-12-18");
    mkdirSync(path.join(racine, nom, "code/pipeline/cli"), { recursive: true });
    writeFileSync(path.join(racine, nom, "code/pipeline/cli/collecter.ts"), 'const METHODE = "0.6";\n');
    cpSync(path.join(racine, "tables/cdn0.2-as0.14-societes0.21"), path.join(racine, nom, "code/referentiels"), {
      recursive: true,
    });
    commettre(`${nom}/code`, "tables");
    const sortie = path.join(racine, nom, "rejeu.json");
    const args = ["--sortie", sortie, "--depot", path.join(racine, nom, "code")];
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [
        path.resolve("node_modules/tsx/dist/cli.mjs"),
        path.resolve("scripts/historique/rejeu.ts"),
        ...args,
        "--donnees",
        path.join(racine, nom, "donnees"),
        "--tmp",
        path.join(racine, nom, "tmp"),
      ],
      { encoding: "utf8" },
    );
    if (status !== 0) throw new Error(stderr);
    return { dit: stdout, ecrit: existsSync(sortie) ? (JSON.parse(readFileSync(sortie, "utf8")) as unknown) : null };
  }

  it("raises the link on today's side as on the day's: the replayed figure is the published one", () => {
    const { dit, ecrit } = lancer("juste", MARQUE);
    expect(dit).not.toContain("::warning::");
    expect(ecrit).toMatchObject({
      version: 2,
      fournisseurs: [MARQUE],
      jours: [{ date: "2026-12-18", chiffreTitre: { domaines: 1, horsUEConfirme: 1, horsUEProbable: 0 } }],
      exclus: [],
    });
  }, 120_000);

  it("writes nothing for a link it cannot explain, and warns on a line of its own (an annotation of the run)", () => {
    const { dit, ecrit } = lancer("inexplique", "31898:plages-inconnues");
    expect(dit).toMatch(/^::warning::un lien relevé [^\n]*\(31898:plages-inconnues\) : rien n'est rejoué/m);
    expect(ecrit).toBeNull();
  }, 120_000);
});

describe("the marks and the links", () => {
  it("still explains every pair of file and company ever published: a past day keeps the mark and the key of its day", () => {
    // A pair is added here the day a provider enters FOURNISSEURS, and never leaves: one that is no longer read, or whose
    // company changes its key, moves to FOURNISSEURS_PASSES as it was.
    const publiees = [["plages-oracle", "oracle-corporation"]];
    const connus = [...FOURNISSEURS, ...FOURNISSEURS_PASSES];
    for (const [fichier, societe = ""] of publiees)
      expect(connus.some((f) => f.source === fichier && f.societes.includes(societe))).toBe(true);
    for (const f of FOURNISSEURS)
      for (const societe of f.societes) expect(publiees).toContainEqual([f.source, societe]);
  });
  it("reads the marks of a state sorted, none when it says none, and refuses a list that is not one", () => {
    expect(marquesDesRegles(undefined)).toEqual([]);
    expect(marquesDesRegles(["64500:plages-b", "31898:plages-oracle"])).toEqual([
      "31898:plages-oracle",
      "64500:plages-b",
    ]);
    for (const faux of [
      null,
      "31898:plages-oracle",
      [31898],
      ["AS31898:plages-oracle"],
      ["31898:"],
      ["31898:Plages Oracle"],
      ["0:plages-oracle"],
    ])
      expect(marquesDesRegles(faux)).toBeNull();
  });
  it("adds the provider's file to the sources of the marked links only, and never changes the table it is given", () => {
    const avant = jsonStable(tableAs);
    const leves = avecLiensReleves(tableAs, [MARQUE], "2026-12-18");
    if ("inexpliquee" in leves) throw new Error(leves.inexpliquee);
    expect(niveauSources(leves.tableAs.as["31898"]?.sources ?? [])).toBe("confirmé");
    expect(leves.tableAs.as["64496"]).toBe(tableAs.as["64496"]);
    expect(jsonStable(tableAs)).toBe(avant);
    expect(avecLiensReleves(tableAs, [], "2026-12-18")).toEqual({ tableAs });
  });
});
