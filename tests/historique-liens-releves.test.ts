// The days of the rule of the published ranges (method 0.6), replayed: the state of a day says which links « network → company » a
// provider's own file raised that day, and the replay raises them again (scripts/historique/liens-releves.ts). The model is the
// first of these days, 18/12/2026: one name of the State served by an AS whose row had a single producer, published
// « confirmé » because Oracle publishes the range as its own. Without the mark the day's tables do not explain the record, and
// the day was left out. Names under `.example`, companies with two made-up producers; no network.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { jsonStable, seau } from "../pipeline/publication";
import { MERE_INCONNUE, niveauSources, type ReferentielAs } from "../pipeline/societes";
import { avecLiensReleves, marquesDesRegles } from "../scripts/historique/liens-releves";
import { lireReferentiels } from "../scripts/historique/lire";
import { recalculerJours } from "../scripts/historique/serie";

const source = (hote: string) => ({ titre: hote, url: `https://${hote}/fiche`, lu_le: "2026-12-04" });
const [une, deux] = [[source("registre.example")], [source("registre.example"), source("societes.example")]];
const MARQUE = "31898:plages-oracle";
const tableAs: ReferentielAs = {
  version: "0.14",
  as: {
    "31898": { societe: "oracle-corporation", titulaire_registre: "Oracle Corporation", sources: une },
    "64496": { societe: "hebergeur-fr", titulaire_registre: "EXEMPLE-HEBERGEUR", sources: une },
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

let compteur = 0;
/** One published day replayed with the tables of 18/12 and the links raised today. */
function rejouer(fournisseurs: unknown, n: Record<string, unknown> = fiche) {
  compteur += 1;
  const jour = `jours/${compteur}`;
  ecrire(`${jour}/etat.json`, {
    date: "2026-12-18",
    schema: 4,
    versions: { regles: { ...VERSIONS, ...(fournisseurs === undefined ? {} : { fournisseurs }) } },
  });
  ecrire(`${jour}/index/domaines.json`, { domaines: [["institut.example", 1, "2026-12-18"]] });
  ecrire(`${jour}/domaines/${seau("institut.example")}.json`, { domaines: [domaine] });
  ecrire(`${jour}/noms/${seau(nomWeb)}.json`, { noms: [n] });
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

describe("the marks and the links", () => {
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
