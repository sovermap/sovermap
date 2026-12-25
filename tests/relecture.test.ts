// The weekly re-reading of the registers, on the side of the tables (pipeline/relecture.ts): what each mark does, what it
// never does (create a link, name a company, take away the only source of one because a LEI has lapsed), and the published
// file read back. Made-up companies and records; no network.
import { describe, expect, it } from "vitest";
import { MARQUE_DE_RELECTURE } from "@/lib/donnees/historique";
import type { ReferentielCdn } from "@/pipeline/cdn";
import {
  avecRelecture,
  ecrireRelecture,
  EST_FICHE,
  estMarque,
  ficheDe,
  lireRelecture,
  MARQUES_AU_PLUS,
  marquesLues,
} from "@/pipeline/relecture";
import {
  chaineDepuisAs,
  chaineDepuisSociete,
  MERE_INCONNUE,
  mereCherchee,
  type ReferentielAs,
  type ReferentielSocietes,
  type Source,
} from "@/pipeline/societes";

const LEI = "00000000000000000001";
const LEI_MERE = "00000000000000000002";
const LEI_REVENU = "00000000000000000003";
const DATE = "2026-12-30";
const source = (producteur: string, url: string): Source => ({ titre: "essai", url, lu_le: "2026-12-01", producteur });
const gleif = (lei: string) => source("gleif", `https://api.gleif.org/api/v1/lei-records/${lei}`);
const sirene = (siren: string) =>
  source("insee", `https://recherche-entreprises.api.gouv.fr/search?q=${siren}&minimal=true&include=siege`);
const ripe = (as: number) => source("ripe", `https://rdap.db.ripe.net/autnum/${as}`);
const elle = (chemin: string) => source("elle-meme", `https://exemple.example/${chemin}`);

const societes: ReferentielSocietes = {
  version: "9.9",
  producteurs: { "elle-meme": "", insee: "", gleif: "", ripe: "", iptoasn: "" },
  societes: {
    fille: {
      nom: "Fille",
      pays: "FR",
      mere: "mere",
      sources: [sirene("123456789"), gleif(LEI)],
      sources_mere: [gleif(LEI)],
    },
    mere: { nom: "Mère", pays: "US", mere: null, sources: [gleif(LEI_MERE), elle("a")], sources_mere: [elle("a")] },
    seule: {
      nom: "Seule",
      pays: "US",
      mere: null,
      sources: [elle("b")],
      sources_mere: [elle("b"), sirene("987654321")],
    },
  },
};
const tableAs: ReferentielAs = {
  version: "9.9",
  as: {
    "64496": { societe: "fille", titulaire_registre: "Fille", sources: [ripe(64496), sirene("123456789")] },
    "64497": { societe: "mere", titulaire_registre: "Mère", sources: [elle("c"), gleif(LEI_MERE)] },
  },
};
const cdn: ReferentielCdn = {
  version: "9.9",
  fournisseurs: [
    {
      id: "relais",
      nom: "Relais",
      societe: "mere",
      suffixes: [],
      as: [],
      sources_societe: [gleif(LEI_MERE), elle("a")],
    },
  ],
};
const tables = { cdn, societes, tableAs };
const relire = (...marques: string[]) => avecRelecture(tables, { date: DATE, marques });

describe("the record that a source cites", () => {
  it("is read from the address, for the registers a machine may read again", () => {
    expect(ficheDe("https://rdap.db.ripe.net/autnum/64496")).toBe("ripe:as64496");
    expect(ficheDe("https://rdap.db.ripe.net/entity/ORG-EX1-RIPE")).toBe("ripe:org-ex1-ripe");
    expect(ficheDe("https://recherche-entreprises.api.gouv.fr/search?q=123456789")).toBe("sirene:123456789");
    expect(ficheDe("https://annuaire-entreprises.data.gouv.fr/entreprise/une-societe-123456789")).toBe(
      "sirene:123456789",
    );
    expect(ficheDe(`https://search.gleif.org/#/record/${LEI}`)).toBe(`gleif:${LEI}`);
    expect(ficheDe(`https://api.gleif.org/api/v1/lei-records/${LEI}/direct-parent`)).toBe(`gleif:${LEI}`);
    expect(ficheDe("https://find-and-update.company-information.service.gov.uk/company/00000001")).toBe(
      "companies-house:00000001",
    );
    expect(ficheDe("https://data.colorado.gov/resource/4ykn-tg5h.json?entityid=20000000001&$select=entityid")).toBe(
      "colorado:20000000001",
    );
  });

  it("is nothing for any other address", () => {
    for (const url of [
      "https://exemple.example/autnum/64496",
      "https://rdap.db.ripe.net/ip/192.0.2.0",
      "https://recherche-entreprises.api.gouv.fr/search?q=une%20societe",
      // The documents a company deposits: a person reads them, no machine does.
      "https://find-and-update.company-information.service.gov.uk/company/00000001/filing-history",
      "https://api.gleif.org.exemple.example/api/v1/lei-records/00000000000000000001",
    ])
      expect(ficheDe(url), url).toBeNull();
  });
});

describe("the marks", () => {
  const BONNES = [
    "-ripe:as64496",
    "-ripe:org-ex1-ripe",
    "-sirene:123456789",
    `-gleif:${LEI}`,
    `-gleif:${LEI}:mere`,
    `~gleif:${LEI}`,
    "-companies-house:00000001",
    "-colorado:20000000001",
    `+societe:fille:gleif:gleif:${LEI}`,
    `+as:64496:gleif:gleif:${LEI}`,
  ];
  it("have one strict form, and the site reads every one of them", () => {
    for (const m of BONNES) {
      expect(estMarque(m), m).toBe(true);
      expect(MARQUE_DE_RELECTURE.test(m), m).toBe(true);
    }
    for (const m of [
      "ripe:as64496",
      "-ripe:as0",
      "-sirene:123456789:mere",
      "~sirene:123456789",
      `+societe:fille:gleif:sirene:123456789`,
      "-ripe:as64496 ",
      "-ripe:as64496\n-ripe:as64497",
      "",
      7,
      null,
    ])
      expect(estMarque(m), String(m)).toBe(false);
  });

  it("are none when the state says none, and unreadable as soon as one is", () => {
    expect(marquesLues(undefined)).toEqual([]);
    expect(marquesLues(["-ripe:as64497", "-ripe:as64496", "-ripe:as64497"])).toEqual([
      "-ripe:as64496",
      "-ripe:as64497",
    ]);
    expect(marquesLues(["-ripe:as64496", "autre chose"])).toBeNull();
    expect(marquesLues("-ripe:as64496")).toBeNull();
    expect(marquesLues(Array.from({ length: MARQUES_AU_PLUS + 1 }, (_, i) => `-ripe:as${i + 1}`))).toBeNull();
  });
});

describe("the tables after a re-reading", () => {
  it("are given back as they are when no mark changes anything in them", () => {
    expect(relire()).toEqual({ tables, utiles: [] });
    expect(relire("-sirene:111111111", "-ripe:as64511").tables).toBe(tables);
    expect(relire("-sirene:111111111").utiles).toEqual([]);
  });

  it("lose a source that says something else, everywhere it was cited: a level falls, nothing else moves", () => {
    const avant = JSON.stringify(tables);
    const r = relire("-sirene:123456789");
    expect(r.utiles).toEqual(["-sirene:123456789"]);
    expect(r.tables.societes.societes["fille"]?.sources).toEqual([gleif(LEI)]);
    expect(chaineDepuisSociete("fille", r.tables.societes).niveauSociete).toBe("probable");
    expect(r.tables.tableAs.as["64496"]?.sources).toEqual([ripe(64496)]);
    // The company, its country and its parent stay the ones of the tables, which are never written on.
    expect(r.tables.societes.societes["fille"]).toMatchObject({ nom: "Fille", pays: "FR", mere: "mere" });
    expect(JSON.stringify(tables)).toBe(avant);
  });

  it("lose the whole network whose holder is another one: no source left can say whose it is", () => {
    const r = relire("-ripe:as64496");
    expect(Object.keys(r.tables.tableAs.as)).toEqual(["64497"]);
    expect(chaineDepuisAs(64496, r.tables.tableAs, r.tables.societes)).toMatchObject({
      societe: null,
      niveau: "non déterminé",
    });
  });

  it("never name a parent without a proof: a link that loses its last source is a parent not found, that day", () => {
    const r = relire(`-gleif:${LEI}:mere`);
    const fille = r.tables.societes.societes["fille"];
    expect(fille).toMatchObject({ mere: MERE_INCONNUE, mere_cherchee_le: DATE, sources_mere: [] });
    // Its identity still rests on the same record: only the link is contradicted.
    expect(fille?.sources).toHaveLength(2);
    expect(mereCherchee("fille", r.tables.societes)).toBe(DATE);
    expect(chaineDepuisSociete("fille", r.tables.societes).mere).toBeNull();
  });

  it("keep a company whose only source is contradicted, without any level", () => {
    const r = avecRelecture(
      {
        ...tables,
        societes: {
          ...societes,
          societes: { ...societes.societes, seule: { ...societes.societes["mere"]!, sources: [sirene("987654321")] } },
        },
      },
      { date: DATE, marques: ["-sirene:987654321"] },
    );
    expect(r.tables.societes.societes["seule"]).toMatchObject({ nom: "Mère", sources: [] });
    expect(chaineDepuisSociete("seule", r.tables.societes).niveauSociete).toBe("non déterminé");
  });

  it("stop counting a lapsed LEI only where another producer remains: it never takes away an only source", () => {
    const r = relire(`~gleif:${LEI}`);
    expect(r.tables.societes.societes["fille"]?.sources).toEqual([sirene("123456789")]);
    expect(r.tables.societes.societes["fille"]?.sources_mere).toEqual([gleif(LEI)]);
    expect(r.utiles).toEqual([`~gleif:${LEI}`]);
    // Beside a contradiction, the lapsed LEI is the only source left: it stays.
    const deux = relire(`~gleif:${LEI}`, "-sirene:123456789");
    expect(deux.tables.societes.societes["fille"]?.sources).toEqual([gleif(LEI)]);
    expect(deux.utiles).toEqual(["-sirene:123456789"]);
  });

  it("count a source of the written list again only where a second producer is missing", () => {
    const pour = (usage: string) => `+${usage}:gleif:gleif:${LEI_REVENU}`;
    const r = relire(pour("societe:seule"), pour("societe:fille"), pour("as:64496"), pour("as:64511"));
    expect(r.utiles).toEqual([pour("societe:seule")]);
    const ajoutee = r.tables.societes.societes["seule"]?.sources[1];
    expect(ajoutee).toMatchObject({ producteur: "gleif", lu_le: DATE });
    expect(ficheDe(ajoutee?.url ?? "")).toBe(`gleif:${LEI_REVENU}`);
    expect(chaineDepuisSociete("seule", r.tables.societes).niveauSociete).toBe("confirmé");
    // Never the link to a parent, and never a producer that the tables do not know.
    expect(r.tables.societes.societes["seule"]?.sources_mere).toEqual(societes.societes["seule"]?.sources_mere);
    expect(relire(`+societe:seule:inconnu:gleif:${LEI_REVENU}`).utiles).toEqual([]);
  });

  it("weigh the company of a relay the same way", () => {
    const r = relire(`-gleif:${LEI_MERE}`);
    expect(r.tables.cdn.fournisseurs[0]?.sources_societe).toEqual([elle("a")]);
    expect(r.tables.tableAs.as["64497"]?.sources).toEqual([elle("c")]);
  });
});

describe("the published file", () => {
  const corps = { version: 1, date: DATE, marques: ["-ripe:as64496"], reperes: {} };
  it("reads back with its checksum, its day and its marks", () => {
    const texte = ecrireRelecture(corps);
    expect(texte.endsWith("}\n")).toBe(true);
    expect(lireRelecture(texte)).toEqual({ date: DATE, marques: ["-ripe:as64496"], corps });
  });

  it("does not read when a character moved, a mark is not one, or a field is missing", () => {
    expect(lireRelecture(ecrireRelecture(corps).replace("64496", "64497"))).toBeNull();
    expect(lireRelecture(ecrireRelecture({ ...corps, marques: ["n'importe quoi"] }))).toBeNull();
    expect(lireRelecture(ecrireRelecture({ version: 1, date: DATE }))).toBeNull();
    expect(lireRelecture(ecrireRelecture({ ...corps, date: "hier" }))).toBeNull();
    expect(lireRelecture("")).toBeNull();
    expect(lireRelecture("[]")).toBeNull();
  });

  it("names a record in the same form everywhere", () => {
    for (const f of ["ripe:as64496", "ripe:org-ex1-ripe", "sirene:123456789", `gleif:${LEI}`])
      expect(EST_FICHE.test(f)).toBe(true);
  });
});
