// The compact base of the replay (scripts/historique/base.ts): a day read back from it holds all that a replay reads of the
// day's own files, a month is written as differences and read back whole, and whatever does not read stops the reading:
// a day is never guessed. Only documentation values (RFC 2606, RFC 5398).
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { EnregistrementDomaine, EnregistrementNom } from "../pipeline/publication";
import {
  ecrireBase,
  ecrireMois,
  etatDeBase,
  jourDe,
  type JourDeBase,
  lireBase,
  lireMois,
  reduire,
} from "../scripts/historique/base";
import { type Jour, JourIncomplet, lireEtat } from "../scripts/historique/lire";

const racine = mkdtempSync(path.join(tmpdir(), "base-"));
afterAll(() => rmSync(racine, { recursive: true, force: true }));

const REGLES = { cdn: "0.3", as: "0.15", societes: "0.23", methode: "0.7", fournisseurs: ["64496:plages-exemple"] };
const etatDu = (date: string, schema = 4) => ({ date, schema, versions: { regles: REGLES }, noms: { total: 2 } });

const fiche = (nom: string, plus: Partial<EnregistrementNom> = {}): EnregistrementNom => ({
  nom,
  domaine: nom.replace("www.", ""),
  provenances: ["liste:2026-12-01"],
  types: ["Ministère"],
  etat: "ok",
  echec: null,
  cname: ["service.example"],
  dnssec: false,
  familleEnEchec: null,
  reseaux: [{ as: 64496, plage: "192.0.2.0/24", niveau: "confirmé" }],
  cdn: { id: "relais", methode: "cname" },
  exploitants: [
    { role: "hébergé par", societe: "hebergeur", preuve: "AS64496", niveau: "confirmé", niveauSociete: "probable" },
  ] as EnregistrementNom["exploitants"],
  categorie: "France",
  horsUE: false,
  niveau: "probable",
  controle: { resolveur: "quad9", accord: true },
  ...plus,
});
const domaine = (nom: string, raisons: string[]) =>
  ({ domaine: nom, nomWeb: `www.${nom}`, perimetre: "État", raisons, noms: 3 }) as unknown as EnregistrementDomaine;

function jour(date: string, fiches: EnregistrementNom[], commit = "a".repeat(40)): JourDeBase {
  const lu: Jour = {
    ...lireEtat(etatDu(date), date),
    domaines: fiches.map((f) => domaine(f.domaine, f.domaine === "a.example" ? ["sig", "gouv.fr"] : ["sig"])),
    noms: new Map(fiches.map((f) => [f.nom, f])),
  };
  return reduire(date, commit, etatDu(date), lu);
}
const A = fiche("www.a.example");
const B = fiche("www.b.example", { horsUE: null, niveau: "non déterminé", raison: "desaccord" });
const contenu = (j: JourDeBase) => ({ ...j, sites: [...j.sites].sort(), fiches: [...j.fiches].sort() });

describe("a day of the base", () => {
  it("gives back the rules of the day and all that a replay reads of a site, and nothing of its other layers", () => {
    const j = jour("2026-12-20", [A, B]);
    expect(etatDeBase(j)).toEqual(lireEtat(etatDu("2026-12-20"), "2026-12-20"));
    const relu = jourDe(j);
    expect(relu.domaines.map((d) => [d.domaine, d.nomWeb, d.perimetre, d.raisons])).toEqual([
      ["a.example", "www.a.example", "État", ["gouv.fr"]],
      ["b.example", "www.b.example", "État", []],
    ]);
    const { provenances, types, domaine: d, dnssec, echec, reseaux, ...lues } = B;
    expect(relu.noms.get("www.b.example")).toEqual({
      ...lues,
      reseaux: reseaux.map((r) => ({ ...r, plage: null })),
    });
    expect([provenances, types, d, dnssec, echec].length).toBe(5);
  });

  it("keeps why a day could not be read whole, and says it again as its files did", () => {
    const manque = "2 fiche(s) ou fichier(s) absent(s), dont nom www.a.example";
    const j = reduire("2026-12-20", "b".repeat(40), etatDu("2026-12-20"), { incomplet: manque });
    const [relu] = lireMois(ecrireMois([j]));
    expect(relu).toEqual(j);
    expect(() => jourDe(relu as JourDeBase)).toThrow(JourIncomplet);
    expect(() => jourDe(relu as JourDeBase)).toThrow(manque);
  });
});

describe("a month of the base", () => {
  const change = fiche("www.a.example", { reseaux: [{ as: 64497, plage: null, niveau: "probable" }] });
  const jours = [
    jour("2026-12-20", [A, B]),
    jour("2026-12-21", [A, B], "c".repeat(40)),
    reduire("2026-12-22", "d".repeat(40), etatDu("2026-12-22", 2), null),
    jour("2026-12-23", [change]),
    jour("2026-12-24", [change, B]),
  ];

  it("is read back whole: unchanged days, a day without records, a site that changes, leaves and comes back", () => {
    expect(lireMois(ecrireMois(jours)).map(contenu)).toEqual(jours.map(contenu));
    // Written in date order whatever the order given.
    expect(ecrireMois([...jours].reverse())).toBe(ecrireMois(jours));
  });

  it("costs one line for a day where nothing changed", () => {
    const lignes = ecrireMois(jours.slice(0, 2)).trimEnd().split("\n");
    expect(lignes).toHaveLength(6);
    expect(JSON.parse(lignes[5] as string)).toMatchObject({ jour: "2026-12-21" });
  });

  it("does not read when a record is lost or altered, when a line is unknown, or when the version is another", () => {
    const texte = ecrireMois(jours);
    const lignes = texte.split("\n");
    const sansUne = lignes.filter((l) => !(l.startsWith('{"fiche"') && l.includes('"www.b.example"'))).join("\n");
    expect(() => lireMois(sansUne)).toThrow(/la somme du 2026-12-20/);
    expect(() => lireMois(texte.replace("64497", "64498"))).toThrow(/la somme du 2026-12-23/);
    // The first line of a day too: its rules, its commit, or a day whose checksum is gone.
    expect(() => lireMois(texte.replace('"methode":"0.7"', '"methode":"0.6"'))).toThrow(/la somme du 2026-12-20/);
    expect(() => lireMois(texte.replace("d".repeat(40), "e".repeat(40)))).toThrow(/la somme du 2026-12-22/);
    expect(() => lireMois(texte.replace(/"somme":"[0-9a-f]+",/, ""))).toThrow(/la somme du 2026-12-20/);
    expect(() => lireMois(`${texte}{"autre":1}\n`)).toThrow(/une ligne ne se lit pas/);
    expect(() => lireMois(texte.replaceAll('"version":1', '"version":2'))).toThrow(/version 2 inconnue/);
    expect(() => lireMois(lignes.slice(1).join("\n"))).toThrow(/avant le premier jour/);
  });
});

describe("the folder of the base", () => {
  it("holds one file a month, each beginning with a full day, and is read back by date", () => {
    const dossier = path.join(racine, "base");
    expect(lireBase(dossier).size).toBe(0);
    const jours = [jour("2026-12-31", [A, B]), jour("2027-01-01", [A, B])];
    ecrireBase(dossier, jours);
    expect(readdirSync(dossier).sort()).toEqual(["2026-12.jsonl", "2027-01.jsonl"]);
    expect(readFileSync(path.join(dossier, "2027-01.jsonl"), "utf8").match(/^\{"fiche"/gm)).toHaveLength(2);
    expect([...lireBase(dossier).values()].map(contenu)).toEqual(jours.map(contenu));
  });

  it("refuses a day filed under another month", () => {
    const dossier = path.join(racine, "mal-range");
    mkdirSync(dossier);
    writeFileSync(path.join(dossier, "2026-11.jsonl"), ecrireMois([jour("2026-12-20", [A])]), "utf8");
    expect(() => lireBase(dossier)).toThrow(/2026-12-20 rangé dans 2026-11/);
  });
});
