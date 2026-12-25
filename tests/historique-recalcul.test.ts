// The series of replayed days (scripts/historique/serie.ts) on published days written in a folder: a day that is complete is
// replayed, and every way a day can be incomplete (an old schema, no versions of the rules, an absent fragment, a part beyond
// the first that is absent, a record the fragment does not hold, an unreadable state) leaves it out with its reason, without
// stopping the others and without ever writing a day that was not fully read. Only documentation values (RFC 2606, RFC 5398).
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { jsonStable, seau } from "../pipeline/publication";
import { niveauSources, type ReferentielAs, type ReferentielSocietes } from "../pipeline/societes";
import { avecProducteurs, JourIncomplet, lireEtatJour, lireJour, lireReferentiels } from "../scripts/historique/lire";
import { ecrireMois, etatDeBase, jourDe, lireMois, reduire } from "../scripts/historique/base";
import { recalculerJour, recalculerJours } from "../scripts/historique/serie";

// The tables of those days named no producer: the collection counted the host names (avecProducteurs).
const source = (hote: string) => ({ titre: hote, url: `https://${hote}/fiche`, lu_le: "2026-11-19" });
const deux = [source("registre.example"), source("societes.example")];
const REFERENTIELS = {
  "cdn.json": { version: "0.2", fournisseurs: [] },
  "as-societes.json": {
    version: "0.4",
    as: { "64496": { societe: "hebergeur-fr", titulaire_registre: "EXEMPLE-HEBERGEUR", sources: deux } },
  },
  "societes.json": {
    version: "0.6",
    societes: {
      "hebergeur-fr": { nom: "Hébergeur Exemple SAS", pays: "FR", mere: null, sources: deux, sources_mere: deux },
    },
  },
};
const ETIQUETTE = "cdn0.2-as0.4-societes0.6";
const VERSIONS = { cdn: "0.2", as: "0.4", societes: "0.6", methode: "0.3.3" };

const racine = mkdtempSync(path.join(tmpdir(), "recalcul-"));
const refAujourdhui = path.join(racine, "referentiels");
const refDuJour = path.join(racine, "du-jour");
afterAll(() => rmSync(racine, { recursive: true, force: true }));
beforeAll(() => {
  for (const dossier of [refAujourdhui, path.join(refDuJour, ETIQUETTE)]) {
    mkdirSync(dossier, { recursive: true });
    for (const [nom, contenu] of Object.entries(REFERENTIELS))
      writeFileSync(path.join(dossier, nom), jsonStable(contenu));
  }
});

const nomWeb = "www.a.example";
const domaine = {
  domaine: "a.example",
  nomWeb,
  perimetre: "État",
  raisons: ["gouv.fr"],
  plateforme: false,
  organismes: 0,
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
/** A name served by the French host, confirmed by the control resolver: the day's referentials give it back exactly. */
const fiche = {
  nom: nomWeb,
  domaine: "a.example",
  provenances: [],
  types: [],
  etat: "ok",
  echec: null,
  cname: [],
  dnssec: false,
  familleEnEchec: null,
  reseaux: [{ as: 64496, plage: null }],
  cdn: null,
  exploitants: [
    { role: "hébergé par", societe: "hebergeur-fr", preuve: "AS64496", niveau: "confirmé", niveauSociete: "confirmé" },
  ],
  categorie: "France",
  horsUE: false,
  niveau: "confirmé",
  controle: { resolveur: "quad9", accord: true },
};

type Option = {
  etat?: Record<string, unknown> | null | "illisible";
  /** Omit these files (paths in the day's folder). */
  sans?: string[];
  /** The first fragment of the names says it has this many parts (and only the first is written). */
  partiesDesNoms?: number;
  /** Each network says its level, as from the schema 4. */
  niveaux?: boolean;
  /** The fragment of the names does not hold the record. */
  sansLaFiche?: boolean;
};
let compteur = 0;
/** Writes a published day in a folder of its own and returns the folder. */
function ecrireJour(date: string, o: Option = {}): string {
  compteur += 1;
  const dossier = path.join(racine, `jour-${compteur}-${date}`);
  const ecrire = (chemin: string, contenu: unknown) => {
    if (o.sans?.includes(chemin)) return;
    mkdirSync(path.dirname(path.join(dossier, chemin)), { recursive: true });
    writeFileSync(path.join(dossier, chemin), typeof contenu === "string" ? contenu : jsonStable(contenu));
  };
  const etat = o.etat === undefined ? { date, schema: 3, versions: { regles: VERSIONS } } : o.etat;
  if (etat === "illisible") ecrire("etat.json", "{ pas du json");
  else if (etat !== null) ecrire("etat.json", etat);
  ecrire("index/domaines.json", { domaines: [["a.example", 1, date]] });
  ecrire(`domaines/${seau("a.example")}.json`, { domaines: [domaine] });
  ecrire(`noms/${seau(nomWeb)}.json`, {
    noms:
      o.sansLaFiche === true
        ? []
        : [o.niveaux === true ? { ...fiche, reseaux: [{ as: 64496, plage: null, niveau: "confirmé" }] } : fiche],
    ...(o.partiesDesNoms === undefined ? {} : { parties: o.partiesDesNoms }),
  });
  return dossier;
}

// Read when a test runs: the referentials are written before the tests, not before the file is loaded.
const jouer = (...dossiers: string[]) =>
  recalculerJours(dossiers, {
    aujourdhui: lireReferentiels(refAujourdhui),
    duJour: refDuJour,
    commeLeJour: false,
    methode: "0.4",
  });

describe("recalculerJour : un jour gardé dans la base", () => {
  it("donne le même chiffre, au même détail, que les fichiers du jour (schémas 3 et 4)", () => {
    const options = {
      aujourdhui: lireReferentiels(refAujourdhui),
      duJour: refDuJour,
      commeLeJour: false,
      methode: "0.4",
    };
    for (const schema of [3, 4]) {
      const date = "2026-12-04";
      const etat = { date, schema, versions: { regles: VERSIONS } };
      const dossier = ecrireJour(date, { etat, niveaux: schema === 4 });
      const direct = recalculerJour(lireEtatJour(dossier), () => lireJour(dossier), options);
      expect("jour" in direct && direct.jour, `schéma ${schema}`).toMatchObject({ date });
      const [garde] = lireMois(ecrireMois([reduire(date, "a".repeat(40), etat, lireJour(dossier))]));
      if (garde === undefined) throw new Error("la base ne garde pas le jour");
      expect(
        recalculerJour(etatDeBase(garde), () => jourDe(garde), options),
        `schéma ${schema}`,
      ).toEqual(direct);
    }
  });
});

describe("recalculerJours : un jour complet est rejoué", () => {
  it("écrit son chiffre-titre, sa méthode de rejeu et aucune règle nouvelle, sans rien exclure", () => {
    const { jours, exclus } = jouer(ecrireJour("2026-12-04"));
    expect(exclus).toEqual([]);
    expect(jours).toHaveLength(1);
    expect(jours[0]).toMatchObject({ date: "2026-12-04", methode: "0.4", reglesChangees: false });
    expect(jours[0]?.chiffreTitre).toMatchObject({
      domaines: 1,
      horsUEConfirme: 0,
      auMoinsPourcent: 0,
      neRepondentPas: 0,
    });
  });
});

describe("avecProducteurs : les tables d'avant le producteur écrit se lisent avec la règle de leur temps", () => {
  const anciennes = REFERENTIELS["societes.json"] as unknown as ReferentielSocietes;
  const lignes = REFERENTIELS["as-societes.json"] as unknown as ReferentielAs;
  it("compte les noms d'hôte, comme la collecte de ces jours-là, et les tables passent la validation", () => {
    const lues = avecProducteurs(lignes, anciennes);
    expect(lues.societes.societes["hebergeur-fr"]?.sources.map((s) => s.producteur)).toEqual([
      "registre.example",
      "societes.example",
    ]);
    expect(niveauSources(lues.tableAs.as["64496"]?.sources ?? [])).toBe("confirmé");
    expect(Object.keys(lues.societes.producteurs)).toEqual(["registre.example", "societes.example"]);
    expect(lireReferentiels(path.join(refDuJour, ETIQUETTE)).societes.producteurs).toEqual(lues.societes.producteurs);
    // The tables read are not changed.
    expect(anciennes).not.toHaveProperty("producteurs");
  });
  it("ne devine jamais le producteur d'une table qui devait l'écrire : elle est refusée", () => {
    for (const version of ["0.23", "0.24", "1.0", "illisible"]) {
      const sansListe = { ...anciennes, version };
      expect(avecProducteurs(lignes, sansListe).societes).toBe(sansListe);
    }
    const dossier = path.join(racine, "sans-liste");
    mkdirSync(dossier, { recursive: true });
    for (const [nom, contenu] of Object.entries(REFERENTIELS))
      writeFileSync(
        path.join(dossier, nom),
        jsonStable(nom === "societes.json" ? { ...contenu, version: "0.23" } : contenu),
      );
    expect(() => lireReferentiels(dossier)).toThrow("producteur absent de la liste");
  });
});

describe("recalculerJours : tout ce qui manque exclut le jour, avec sa raison, sans arrêter les autres", () => {
  const bon = () => ecrireJour("2026-12-04");
  it("un fichier de fragment absent (une copie amputée) exclut le jour", () => {
    const dossier = ecrireJour("2026-12-02", { sans: [`noms/${seau(nomWeb)}.json`] });
    const { jours, exclus } = jouer(dossier, bon());
    expect(jours.map((j) => j.date)).toEqual(["2026-12-04"]);
    expect(exclus).toHaveLength(1);
    expect(exclus[0]?.date).toBe("2026-12-02");
    expect(exclus[0]?.pourquoi).toContain("jour incomplet");
    // The reason names what is missing in the day's folder, never a path of the machine.
    expect(exclus[0]?.pourquoi).not.toContain(racine);
    expect(exclus[0]?.pourquoi).toContain(`noms/${seau(nomWeb).split("/")[0]}/`);
  });
  it("le fragment d'un domaine absent exclut le jour", () => {
    const dossier = ecrireJour("2026-12-02", { sans: [`domaines/${seau("a.example")}.json`] });
    const { jours, exclus } = jouer(dossier);
    expect(jours).toEqual([]);
    expect(exclus[0]?.pourquoi).toContain("domaines/");
  });
  it("une partie au-delà de la première, annoncée et absente, exclut le jour", () => {
    const dossier = ecrireJour("2026-12-02", { partiesDesNoms: 2 });
    const { jours, exclus } = jouer(dossier);
    expect(jours).toEqual([]);
    expect(exclus[0]?.pourquoi).toMatch(/partie 2 sur 2/);
  });
  it("une fiche que son fragment ne contient pas exclut le jour", () => {
    const dossier = ecrireJour("2026-12-02", { sansLaFiche: true });
    const { jours, exclus } = jouer(dossier);
    expect(jours).toEqual([]);
    expect(exclus[0]?.pourquoi).toContain(`nom ${nomWeb}`);
  });
  it("l'index des domaines absent exclut le jour", () => {
    const { jours, exclus } = jouer(ecrireJour("2026-12-02", { sans: ["index/domaines.json"] }));
    expect(jours).toEqual([]);
    expect(exclus[0]?.pourquoi).toContain("index/domaines.json");
  });
  it("lireJour lève JourIncomplet, avec ce qui manque", () => {
    const dossier = ecrireJour("2026-12-02", { sans: [`noms/${seau(nomWeb)}.json`] });
    expect(() => lireJour(dossier)).toThrow(JourIncomplet);
    try {
      lireJour(dossier);
    } catch (e) {
      expect((e as JourIncomplet).total).toBeGreaterThanOrEqual(1);
      expect((e as JourIncomplet).absents.join(" ")).toContain("fragment");
    }
  });
  it("un jour de vieux schéma, sans versions des règles, ne fait pas planter le lancement : il entre dans exclus", () => {
    const vieux = ecrireJour("2026-11-23", { etat: { date: "2026-11-23", schema: 2 }, sans: ["index/domaines.json"] });
    const { jours, exclus } = jouer(vieux, bon());
    expect(jours.map((j) => j.date)).toEqual(["2026-12-04"]);
    expect(exclus).toEqual([{ date: "2026-11-23", pourquoi: expect.stringContaining("schéma 2") }]);
  });
  it("un schéma 3 sans versions des règles est exclu, il ne plante pas", () => {
    const sansVersions = ecrireJour("2026-12-02", { etat: { date: "2026-12-02", schema: 3 } });
    expect(lireEtatJour(sansVersions).versions).toBeNull();
    const { exclus } = jouer(sansVersions);
    expect(exclus[0]?.pourquoi).toContain("versions des règles");
  });
  it("des versions incomplètes sont des versions absentes", () => {
    const incompletes = ecrireJour("2026-12-02", {
      etat: { date: "2026-12-02", schema: 3, versions: { regles: { cdn: "0.2" } } },
    });
    expect(lireEtatJour(incompletes).versions).toBeNull();
    expect(jouer(incompletes).exclus).toHaveLength(1);
  });
  it("un schéma absent est un schéma inconnu : exclu", () => {
    const { exclus } = jouer(
      ecrireJour("2026-12-02", { etat: { date: "2026-12-02", versions: { regles: VERSIONS } } }),
    );
    expect(exclus[0]?.pourquoi).toContain("schéma inconnu");
  });
  it("un etat.json absent ou illisible exclut le jour, daté par son dossier", () => {
    const absent = ecrireJour("2026-12-02", { etat: null });
    expect(jouer(absent).exclus).toEqual([
      { date: path.basename(absent), pourquoi: expect.stringContaining("etat.json absent") },
    ]);
    const illisible = ecrireJour("2026-12-02", { etat: "illisible" });
    expect(jouer(illisible).exclus[0]?.pourquoi).toContain("illisible");
  });
  it("des référentiels du jour introuvables excluent le jour", () => {
    const autres = ecrireJour("2026-12-02", {
      etat: { date: "2026-12-02", schema: 3, versions: { regles: { ...VERSIONS, societes: "9.9" } } },
    });
    expect(jouer(autres).exclus[0]?.pourquoi).toContain("introuvables");
  });
});
