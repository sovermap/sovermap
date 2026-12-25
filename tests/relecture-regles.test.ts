// From a record to its marks (scripts/relecture/regles.ts), and from one week's readings to the published file and its
// report (scripts/relecture/bilan.ts). Made-up companies and records; no network.
import { describe, expect, it } from "vitest";
import type { ReferentielCdn } from "@/pipeline/cdn";
import { estMarque } from "@/pipeline/relecture";
import type { ReferentielAs, ReferentielSocietes, Source } from "@/pipeline/societes";
import { aRegarder, ILLISIBLE_JOURS, rapportDe, type EtatRelecture, relectureDe } from "@/scripts/relecture/bilan";
import {
  type Attendu,
  attendusDe,
  comparer,
  joursApres,
  registreDouteux,
  RETARD_ADMIS_JOURS,
  type Seconde,
  secondeRevenue,
  verifierSecondes,
} from "@/scripts/relecture/regles";
import { empreinte, type Faits, nomNormalise } from "@/scripts/relecture/registres";

const DATE = "2026-12-30";
const LEI = "00000000000000000001";
const FICHE = `gleif:${LEI}`;
const nom = (n: string) => empreinte(nomNormalise(n));
const source = (producteur: string, url: string, lu_le = "2026-12-01"): Source => ({
  titre: "essai",
  url,
  lu_le,
  producteur,
});
const gleif = (lei: string, lu_le?: string) =>
  source("gleif", `https://api.gleif.org/api/v1/lei-records/${lei}`, lu_le);

const societes: ReferentielSocietes = {
  version: "9.9",
  producteurs: { "elle-meme": "", gleif: "", ripe: "" },
  societes: {
    fille: {
      nom: "Fille",
      pays: "NL",
      mere: "mere",
      sources: [gleif(LEI), source("elle-meme", "https://exemple.example/a")],
      sources_mere: [gleif(LEI, "2026-12-10")],
    },
    mere: {
      nom: "Mère",
      pays: "US",
      mere: null,
      sources: [gleif("00000000000000000002")],
      sources_mere: [gleif("00000000000000000002")],
    },
  },
};
const tableAs: ReferentielAs = {
  version: "9.9",
  as: {
    "64496": {
      societe: "fille",
      titulaire_registre: "Fille B.V.",
      sources: [source("ripe", "https://rdap.db.ripe.net/autnum/64496")],
    },
  },
};
const cdn: ReferentielCdn = { version: "9.9", fournisseurs: [] };
const tables = { societes, tableAs, cdn };

describe("what the tables expect of a record", () => {
  it("gathers every row that cites it, with the last day a person read it", () => {
    const attendus = attendusDe(tables);
    expect(attendus.get(FICHE)).toEqual({ lu_le: "2026-12-10", pays: ["NL"], lien: true, usages: ["société fille"] });
    expect(attendus.get("ripe:as64496")).toMatchObject({ titulaire: "Fille B.V.", lien: false, usages: ["AS64496"] });
    // The address of a company's own page is not a record that a machine reads.
    expect(attendus.size).toBe(3);
  });
});

describe("a record against its first reading", () => {
  const attendu: Attendu = { lu_le: "2026-12-10", pays: ["NL"], lien: true, usages: ["société fille"] };
  const faits: Faits = { etat: "en-vigueur", pays: "NL", nom: nom("Fille"), meres: "X Y", echeance: "2027-06-01" };
  const repere = { lu_le: "2026-12-10", pays: "NL", nom: nom("Fille"), meres: "X Y" };

  it("says nothing when nothing changed, and makes its landmark the first time", () => {
    expect(comparer(FICHE, attendu, faits, undefined, DATE)).toEqual({ marques: [], notes: [], repere });
    expect(comparer(FICHE, attendu, faits, repere, DATE)).toEqual({ marques: [], notes: [], repere });
  });

  it("marks a record that is closed or gone", () => {
    for (const etat of ["fermee", "absente"] as const)
      expect(comparer(FICHE, attendu, { etat }, repere, DATE)).toEqual({
        marques: [`-${FICHE}`],
        notes: [`${FICHE}:${etat}`],
        repere,
      });
  });

  it("marks a seat that moved to a country the tables do not say; a country more is only a note", () => {
    const autre = comparer(FICHE, attendu, { ...faits, pays: "DE" }, repere, DATE);
    expect(autre.marques).toEqual([`-${FICHE}`]);
    expect(autre.notes).toContain(`${FICHE}:autre-pays`);
    const deuxPays = comparer(FICHE, attendu, { ...faits, pays: "NL US" }, repere, DATE);
    expect(deuxPays).toMatchObject({ marques: [], notes: [`${FICHE}:pays`] });
  });

  it("marks the link alone when the declared parent is another one, and only where a link rests on it", () => {
    expect(comparer(FICHE, attendu, { ...faits, meres: "X Z" }, repere, DATE).marques).toEqual([`-${FICHE}:mere`]);
    expect(comparer(FICHE, { ...attendu, lien: false }, { ...faits, meres: "X Z" }, repere, DATE).marques).toEqual([]);
  });

  it("marks a network's other holder: its name and its handle, both; one alone is a note", () => {
    const reseau = "ripe:as64496";
    const tenu: Attendu = { lu_le: "2026-12-01", pays: [], titulaire: "Fille B.V.", lien: false, usages: ["AS64496"] };
    const avant = { lu_le: "2026-12-01", nom: nom("Fille B.V."), code: empreinte("ORG-A-RIPE") };
    const lu = (n: string, c: string): Faits => ({ etat: "en-vigueur", nom: nom(n), code: empreinte(c) });
    expect(comparer(reseau, tenu, lu("Autre", "ORG-B-RIPE"), avant, DATE)).toMatchObject({
      marques: [`-${reseau}`],
      notes: [`${reseau}:nom`, `${reseau}:code`, `${reseau}:titulaire`],
    });
    expect(comparer(reseau, tenu, lu("Fille Networks", "ORG-A-RIPE"), avant, DATE)).toMatchObject({
      marques: [],
      notes: [`${reseau}:nom`],
    });
    expect(comparer(reseau, tenu, lu("Fille B.V.", "ORG-B-RIPE"), avant, DATE)).toMatchObject({
      marques: [],
      notes: [`${reseau}:code`],
    });
  });

  it("only notes a gap between the table and the first reading: a person has to look at it", () => {
    const premiere = comparer(FICHE, { ...attendu, pays: ["CA"] }, faits, undefined, DATE);
    expect(premiere).toMatchObject({ marques: [], notes: [`${FICHE}:ecart-pays`] });
    // A seat abroad that Sirene codes its own way is any country but France.
    const sirene = "sirene:123456789";
    const etranger: Faits = { etat: "en-vigueur", pays: "??" };
    expect(comparer(sirene, { ...attendu, pays: ["US"] }, etranger, undefined, DATE).notes).toEqual([]);
    expect(comparer(sirene, { ...attendu, pays: ["FR"] }, etranger, undefined, DATE).notes).toEqual([
      `${sirene}:ecart-pays`,
    ]);
  });

  it("starts a new landmark when a person has read the record again since", () => {
    const relu = comparer(FICHE, { ...attendu, lu_le: "2026-12-28" }, { ...faits, meres: "X Z" }, repere, DATE);
    expect(relu.marques).toEqual([]);
    expect(relu.repere).toMatchObject({ lu_le: "2026-12-28", meres: "X Z" });
  });

  it("completes its landmark with a field that appears, and never takes it for a contradiction", () => {
    // A link to a parent written since, on the same day of reading: the parents join the landmark.
    const sansMeres = { lu_le: repere.lu_le, pays: repere.pays, nom: repere.nom };
    expect(comparer(FICHE, attendu, faits, sansMeres, DATE)).toEqual({ marques: [], notes: [], repere });
    // A network whose register gave no organisation at first: its holder is compared with the table, once.
    const reseau = "ripe:as64496";
    const tenu: Attendu = { lu_le: "2026-12-01", pays: [], titulaire: "Fille B.V.", lien: false, usages: ["AS64496"] };
    const lu = (n: string): Faits => ({ etat: "en-vigueur", nom: nom(n), code: empreinte("ORG-A-RIPE") });
    const vide = { lu_le: "2026-12-01" };
    const complete = { ...vide, nom: nom("Fille B.V."), code: empreinte("ORG-A-RIPE") };
    expect(comparer(reseau, tenu, lu("Fille B.V."), vide, DATE)).toEqual({ marques: [], notes: [], repere: complete });
    expect(comparer(reseau, tenu, lu("Autre"), vide, DATE)).toMatchObject({
      marques: [],
      notes: [`${reseau}:ecart-titulaire`],
    });
    expect(comparer(reseau, tenu, lu("Fille B.V."), complete, DATE).notes).toEqual([]);
    // A holder that the register no longer gives is a change, and a person has to look at it.
    expect(comparer(reseau, tenu, { etat: "en-vigueur" }, complete, DATE).marques).toEqual([`-${reseau}`]);
  });

  it("notes a lapsed LEI at once, and stops counting it only a month later", () => {
    const echue = (echeance: string) => comparer(FICHE, attendu, { ...faits, echeance }, repere, DATE);
    expect(echue(DATE)).toMatchObject({ marques: [], notes: [] });
    expect(echue("2026-12-29")).toMatchObject({ marques: [], notes: [`${FICHE}:echue`] });
    expect(echue(joursApres(DATE, -RETARD_ADMIS_JOURS)).marques).toEqual([]);
    expect(echue(joursApres(DATE, -RETARD_ADMIS_JOURS - 1)).marques).toEqual([`~${FICHE}`]);
  });

  it("writes marks that the collection reads", () => {
    for (const lu of [
      { ...faits, pays: "DE" },
      { ...faits, meres: "Z" },
      { ...faits, echeance: "2020-01-01" },
      { etat: "fermee" as const },
    ])
      for (const m of comparer(FICHE, attendu, lu, repere, DATE).marques) expect(estMarque(m), m).toBe(true);
  });
});

const seconde: Seconde = {
  usage: "societe:fille",
  producteur: "gleif",
  adresse: "https://api.gleif.org/api/v1/lei-records/00000000000000000003",
  attendu: { nom: "Fille B.V.", pays: "NL", numero: "12345678" },
};
const revenue: Faits = {
  etat: "en-vigueur",
  nom: nom("Fille BV"),
  pays: "NL",
  numero: "12345678",
  echeance: "2027-12-01",
};

describe("a second source of the written list", () => {
  it("counts again only once renewed, with the very name, country and number expected", () => {
    expect(secondeRevenue(seconde, revenue, DATE)).toBe(true);
    expect(secondeRevenue(seconde, { ...revenue, echeance: "2026-12-29" }, DATE)).toBe(false);
    expect(secondeRevenue(seconde, { ...revenue, nom: nom("Fille Holding") }, DATE)).toBe(false);
    expect(secondeRevenue(seconde, { ...revenue, pays: "DE" }, DATE)).toBe(false);
    expect(secondeRevenue(seconde, { ...revenue, numero: "87654321" }, DATE)).toBe(false);
    expect(secondeRevenue(seconde, { etat: "fermee" }, DATE)).toBe(false);
  });

  it("is refused in the list when it could not serve", () => {
    const fautes = (s: Partial<Seconde>) =>
      verifierSecondes({ version: "0.1", secondes: [{ ...seconde, ...s }] }, tables);
    expect(fautes({})).toEqual([]);
    expect(fautes({ usage: "societe:inconnue" })).toHaveLength(1);
    expect(fautes({ usage: "autre:fille" })).toHaveLength(1);
    expect(fautes({ producteur: "inconnu" })).toHaveLength(1);
    expect(fautes({ adresse: "https://exemple.example/fiche" })).toHaveLength(1);
    expect(fautes({ attendu: { nom: "", pays: "NL", numero: "1" } })).toHaveLength(1);
    // The record that already supports the row would count twice.
    expect(fautes({ adresse: `https://api.gleif.org/api/v1/lei-records/${LEI}` })).toHaveLength(1);
  });
});

describe("one week's reading", () => {
  const attendus = (n: number): Map<string, Attendu> =>
    new Map(
      Array.from({ length: n }, (_, i) => [
        `ripe:as${i + 1}`,
        { lu_le: "2026-12-01", pays: [], lien: false, usages: [`AS${i + 1}`] },
      ]),
    );
  const enVigueur: Faits = { etat: "en-vigueur" };
  const lireTout = (a: Map<string, Attendu>, sauf: Record<string, Faits | null> = {}) =>
    new Map([...a.keys()].map((f) => [f, f in sauf ? (sauf[f] ?? null) : enVigueur]));
  const ancien = (plus: Partial<EtatRelecture>): EtatRelecture => ({
    version: 1,
    date: "2026-12-23",
    marques: [],
    notes: [],
    reperes: {},
    illisibles: {},
    ...plus,
  });

  it("writes the marks, the notes and the landmarks, and says what is new", () => {
    const a = attendus(3);
    const relu = relectureDe({
      date: DATE,
      attendus: a,
      secondes: [],
      ancien: null,
      lus: lireTout(a, { "ripe:as2": { etat: "absente" } }),
    });
    expect(relu.etat).toMatchObject({
      version: 1,
      date: DATE,
      marques: ["-ripe:as2"],
      notes: ["ripe:as2:absente"],
      illisibles: {},
    });
    expect(Object.keys(relu.etat.reperes)).toEqual(["ripe:as1", "ripe:as3"]);
    expect([relu.nouvelles, relu.notesNouvelles]).toEqual([["-ripe:as2"], ["ripe:as2:absente"]]);
    // The week after, the same thing is no longer new.
    const suite = relectureDe({
      date: "2027-01-06",
      attendus: a,
      secondes: [],
      ancien: relu.etat,
      lus: lireTout(a, { "ripe:as2": { etat: "absente" } }),
    });
    expect([suite.etat.marques, suite.nouvelles, suite.notesNouvelles]).toEqual([["-ripe:as2"], [], []]);
    // And a record that comes back loses its mark.
    expect(
      relectureDe({ date: "2027-01-06", attendus: a, secondes: [], ancien: relu.etat, lus: lireTout(a) }).etat.marques,
    ).toEqual([]);
  });

  it("keeps what was known of a record that does not read, and tells a person after four weeks, once", () => {
    const a = attendus(2);
    const lus = lireTout(a, { "ripe:as1": null });
    const connu = {
      marques: ["-ripe:as1"],
      notes: ["ripe:as1:absente"],
      reperes: { "ripe:as1": { lu_le: "2026-12-01" } },
    };
    const relu = relectureDe({ date: DATE, attendus: a, secondes: [], ancien: ancien(connu), lus });
    expect(relu.etat).toMatchObject({ ...connu, illisibles: { "ripe:as1": DATE }, reperes: connu.reperes });
    expect(relu.tropLongtemps).toEqual([]);
    const depuis = joursApres(DATE, -ILLISIBLE_JOURS);
    const quatre = relectureDe({
      date: DATE,
      attendus: a,
      secondes: [],
      ancien: ancien({ illisibles: { "ripe:as1": depuis } }),
      lus,
    });
    expect(quatre.tropLongtemps).toEqual(["ripe:as1"]);
    expect(aRegarder(quatre, [])).toBe(true);
    const cinq = relectureDe({ date: joursApres(DATE, 7), attendus: a, secondes: [], ancien: { ...quatre.etat }, lus });
    expect(cinq.etat.illisibles).toEqual({ "ripe:as1": depuis });
    expect(cinq.tropLongtemps).toEqual([]);
  });

  it("leaves a whole register aside when too many of its records say something else at once", () => {
    expect([registreDouteux(4, 4), registreDouteux(100, 5), registreDouteux(100, 6), registreDouteux(20, 5)]).toEqual([
      false,
      false,
      true,
      true,
    ]);
    const a = attendus(50);
    const absentes = Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => [`ripe:as${i + 1}`, { etat: "absente" as const }]),
    );
    const relu = relectureDe({
      date: DATE,
      attendus: a,
      secondes: [],
      ancien: ancien({ marques: ["-ripe:as50"] }),
      lus: lireTout(a, absentes),
    });
    expect(relu.ecartes).toEqual(["ripe"]);
    expect(relu.etat.marques).toEqual(["-ripe:as50"]);
    expect(relu.nouvelles).toEqual([]);
    expect(Object.keys(relu.etat.illisibles)).toHaveLength(50);
    // Marks that are already known say nothing about the register.
    const connues = Object.keys(absentes).map((f) => `-${f}`);
    expect(
      relectureDe({
        date: DATE,
        attendus: a,
        secondes: [],
        ancien: ancien({ marques: connues }),
        lus: lireTout(a, absentes),
      }).ecartes,
    ).toEqual([]);
  });

  it("gives a second source its mark, keeps it when its record does not read, and takes it back when it lapses", () => {
    const marque = "+societe:fille:gleif:gleif:00000000000000000003";
    const fiche = "gleif:00000000000000000003";
    const semaine = (faits: Faits | null, marques: string[]) =>
      relectureDe({
        date: DATE,
        attendus: new Map(),
        secondes: [seconde],
        ancien: ancien({ marques }),
        lus: new Map([[fiche, faits]]),
      }).etat.marques;
    expect(estMarque(marque)).toBe(true);
    expect(semaine(revenue, [])).toEqual([marque]);
    expect(semaine(null, [marque])).toEqual([marque]);
    expect(semaine(null, [])).toEqual([]);
    expect(semaine({ ...revenue, echeance: "2026-12-01" }, [marque])).toEqual([]);
  });

  it("reports in plain French, and says when nothing is published", () => {
    const a = attendus(2);
    const relu = relectureDe({
      date: DATE,
      attendus: a,
      secondes: [],
      ancien: null,
      lus: lireTout(a, { "ripe:as2": { etat: "absente" } }),
    });
    const usages = new Map([...a].map(([f, x]) => [f, x.usages]));
    const publie = rapportDe(relu, { sites: ["exemple.example"], publier: true, usages });
    expect(publie).toContain("# Relecture des sources du 30/12/2026");
    expect(publie).toContain("- RIPE NCC (réseaux) : 2 fiches.");
    expect(publie).toContain("`ripe:as2` (AS2) : la fiche n'est plus au registre : elle ne prouve plus rien.");
    expect(publie).toContain("1 site de l'État change de case, dès que cette relecture s'applique : exemple.example.");
    const onze = Array.from({ length: 11 }, (_, i) => `site-${i}.example`);
    const retenu = rapportDe(relu, { sites: onze, publier: false, usages });
    expect(retenu).toContain("11 sites de l'État changeraient de case d'un coup, plus de 10 : rien n'est publié.");
    expect([aRegarder(relu, []), aRegarder({ ...relu, notesNouvelles: ["ripe:as2:nom"] }, [])]).toEqual([true, false]);
  });
});
