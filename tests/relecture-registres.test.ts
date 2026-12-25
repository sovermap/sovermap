// The readers of the open registers (scripts/relecture/registres.ts): what is kept of a record, and what is « not read »
// rather than guessed. Made-up answers in the registers' own forms; no network.
import { describe, expect, it } from "vitest";
import {
  empreinte,
  lireColorado,
  lireCompaniesHouse,
  lireGleif,
  lireMere,
  lireRipe,
  lireSirene,
  nomNormalise,
  type Reponse,
  relireRegistre,
} from "@/scripts/relecture/registres";

const ok = (corps: unknown): Reponse => ({
  statut: 200,
  texte: typeof corps === "string" ? corps : JSON.stringify(corps),
});
const ABSENTE: Reponse = { statut: 404, texte: "" };
const PANNE: Reponse = { statut: 0, texte: "" };
const nom = (n: string) => empreinte(nomNormalise(n));
const LEI = "00000000000000000001";
const AUTRE_LEI = "00000000000000000002";

describe("a name as it is compared", () => {
  it("is the same with other capitals, accents, dots and punctuation, and another one with another word", () => {
    expect(nomNormalise("Hébergeur d'Essai S.A.S.")).toBe(nomNormalise("HEBERGEUR D’ESSAI SAS"));
    expect(nomNormalise("Essai, Inc.")).toBe("essai inc");
    expect(nomNormalise("Essai Inc")).not.toBe(nomNormalise("Essai LLC"));
    // A print, never the text.
    expect(empreinte("essai inc")).toMatch(/^[0-9a-f]{12}$/);
  });
});

describe("the RIPE NCC", () => {
  const org = (code: string, titulaire: string, kind = "org") => ({
    handle: code,
    roles: ["registrant"],
    vcardArray: [
      "vcard",
      [
        ["version", {}, "text", "4.0"],
        ["fn", {}, "text", titulaire],
        ["kind", {}, "text", kind],
      ],
    ],
  });
  const reseau = (...entities: unknown[]) => ok({ handle: "AS64496", entities });

  it("gives the organisation that holds a network, as prints", () => {
    expect(
      lireRipe(reseau({ handle: "EX-MNT", roles: ["registrant"] }, org("ORG-EX1-RIPE", "Essai SAS")), "ripe:as64496"),
    ).toEqual({
      etat: "en-vigueur",
      nom: nom("Essai SAS"),
      code: empreinte("ORG-EX1-RIPE"),
    });
    expect(lireRipe(ok(org("ORG-EX1-RIPE", "Essai SAS")), "ripe:org-ex1-ripe")).toMatchObject({
      nom: nom("Essai SAS"),
    });
  });

  it("never reads a holder who is a person: the network is in force, without a holder", () => {
    for (const personne of [
      {
        handle: "PX1-RIPE",
        roles: ["registrant"],
        vcardArray: [
          "vcard",
          [
            ["fn", {}, "text", "Une Personne"],
            ["kind", {}, "text", "individual"],
          ],
        ],
      },
      org("ORG-EX1-RIPE", "Une Personne", "individual"),
    ])
      expect(lireRipe(reseau(personne), "ripe:as64496")).toEqual({ etat: "en-vigueur" });
    expect(lireRipe(ok(org("ORG-EX1-RIPE", "Une Personne", "individual")), "ripe:org-ex1-ripe")).toBeNull();
  });

  it("says a record that is gone, and does not read anything else", () => {
    expect(lireRipe(ABSENTE, "ripe:as64496")).toEqual({ etat: "absente" });
    expect(lireRipe(PANNE, "ripe:as64496")).toBeNull();
    expect(lireRipe(ok("<html>"), "ripe:as64496")).toBeNull();
    // The answer of another network.
    expect(lireRipe(reseau(org("ORG-EX1-RIPE", "Essai SAS")), "ripe:as64497")).toBeNull();
  });
});

describe("Sirene", () => {
  const societe = (plus: object) =>
    ok({
      results: [
        {
          siren: "123456789",
          etat_administratif: "A",
          nom_raison_sociale: "ESSAI",
          nature_juridique: "5710",
          siege: {},
          ...plus,
        },
      ],
    });

  it("gives a company, its state and its country", () => {
    expect(lireSirene(societe({}), "123456789")).toEqual({ etat: "en-vigueur", pays: "FR", nom: nom("Essai") });
    expect(lireSirene(societe({ siege: { code_pays_etranger: "99109" } }), "123456789")).toMatchObject({ pays: "??" });
    expect(lireSirene(societe({ etat_administratif: "C" }), "123456789")).toEqual({ etat: "fermee" });
  });

  it("never keeps a sole trader's name, not even as a print", () => {
    expect(lireSirene(societe({ nature_juridique: "1000", nom_raison_sociale: "UNE PERSONNE" }), "123456789")).toEqual({
      etat: "en-vigueur",
      pays: "FR",
    });
  });

  it("answers for the number asked only", () => {
    expect(lireSirene(societe({}), "987654321")).toEqual({ etat: "absente" });
    expect(lireSirene(societe({ etat_administratif: "?" }), "123456789")).toBeNull();
    expect(lireSirene(ok({ erreur: "essai" }), "123456789")).toBeNull();
    expect(lireSirene({ statut: 429, texte: "" }, "123456789")).toBeNull();
  });
});

describe("Companies House", () => {
  const page = (etat: string, titre = "ESSAI &amp; CO LIMITED") =>
    ok(`<h1 class="heading-xlarge" id="company-name">${titre}</h1><dl><dt>Company status</dt><dd class="text data" id="company-status">
       ${etat} </dd></dl>`);

  it("gives the state and the name of the page; the country only for a company created there", () => {
    expect(lireCompaniesHouse(page("Active"), "00000001")).toEqual({
      etat: "en-vigueur",
      pays: "GB",
      nom: nom("Essai & Co Limited"),
    });
    expect(lireCompaniesHouse(page("Active"), "sc000001")).toMatchObject({ pays: "GB" });
    expect(lireCompaniesHouse(page("Open"), "fc000001")).not.toHaveProperty("pays");
    expect(lireCompaniesHouse(page("Dissolved on 1 December 2026"), "00000001")).toEqual({ etat: "fermee" });
    // In liquidation, it still exists.
    expect(lireCompaniesHouse(page("Liquidation"), "00000001")).toMatchObject({ etat: "en-vigueur" });
  });

  it("does not read a page that has changed its form, nor a state it does not know", () => {
    expect(lireCompaniesHouse(page("Something new"), "00000001")).toBeNull();
    expect(lireCompaniesHouse(ok("<h1>Company</h1>"), "00000001")).toBeNull();
    // A page far too heavy, or one that repeats an opening without end, is left at once.
    expect(lireCompaniesHouse(ok(`${page("Active").texte}${" ".repeat(600_000)}`), "00000001")).toBeNull();
    const debut = performance.now();
    expect(lireCompaniesHouse(ok("<h1 ".repeat(100_000)), "00000001")).toBeNull();
    expect(performance.now() - debut).toBeLessThan(2_000);
    expect(lireCompaniesHouse(ABSENTE, "00000001")).toEqual({ etat: "absente" });
    expect(lireCompaniesHouse({ statut: 403, texte: "" }, "00000001")).toBeNull();
  });
});

describe("Colorado", () => {
  const fiche = (entitystatus: string) =>
    ok([{ entityid: "20000000001", entityname: "Essai, Inc.", entitystatus, principalcountry: "US" }]);
  it("gives a company, or says that it is closed or gone", () => {
    expect(lireColorado(fiche("Good Standing"), "20000000001")).toEqual({
      etat: "en-vigueur",
      pays: "US",
      nom: nom("Essai Inc"),
    });
    expect(lireColorado(fiche("Voluntarily Dissolved"), "20000000001")).toEqual({ etat: "fermee" });
    expect(lireColorado(ok([]), "20000000001")).toEqual({ etat: "absente" });
    expect(lireColorado(fiche("Something new"), "20000000001")).toBeNull();
    expect(lireColorado(ok({ error: true }), "20000000001")).toBeNull();
  });
});

describe("GLEIF", () => {
  const fiche = (lei: string, statut = "ISSUED", vivante = "ACTIVE") => ({
    attributes: {
      lei,
      entity: {
        legalName: { name: "Essai B.V." },
        legalAddress: { country: "NL" },
        headquartersAddress: { country: "US" },
        registeredAs: "12345678",
        status: vivante,
      },
      registration: { status: statut, nextRenewalDate: "2027-05-01T00:00:00Z" },
    },
  });

  it("gives each record asked: its two countries, its number and the day of its renewal", () => {
    const lus = lireGleif(ok({ data: [fiche(LEI)] }), [LEI, AUTRE_LEI]);
    expect(lus?.get(LEI)).toEqual({
      etat: "en-vigueur",
      pays: "NL US",
      nom: nom("Essai BV"),
      numero: "12345678",
      echeance: "2027-05-01",
    });
    expect(lus?.get(AUTRE_LEI)).toEqual({ etat: "absente" });
  });

  it("keeps a LEI that nobody renewed in force, and ends one that is retired", () => {
    const etat = (statut: string, vivante?: string) =>
      lireGleif(ok({ data: [fiche(LEI, statut, vivante)] }), [LEI])?.get(LEI);
    expect(etat("LAPSED")).toMatchObject({ etat: "en-vigueur", echeance: "2027-05-01" });
    for (const fini of ["RETIRED", "MERGED", "ANNULLED", "DUPLICATE"]) expect(etat(fini)).toEqual({ etat: "fermee" });
    expect(etat("ISSUED", "INACTIVE")).toEqual({ etat: "fermee" });
    expect(etat("ISSUED", "?")).toBeNull();
    expect(lireGleif({ statut: 503, texte: "" }, [LEI])).toBeNull();
  });

  it("reads a declared parent, or says that there is none, whatever the reason", () => {
    const lien = (mere: string) => ok({ data: { attributes: { relationship: { endNode: { id: mere } } } } });
    expect(lireMere(lien(AUTRE_LEI))).toBe(AUTRE_LEI);
    expect(lireMere(ok({ data: { attributes: { reason: "NO_KNOWN_PERSON" } } }))).toBe("aucune");
    expect(lireMere(ok({ data: { attributes: { reason: "NATURAL_PERSONS" } } }))).toBe("aucune");
    expect(lireMere(ABSENTE)).toBe("aucune");
    expect(lireMere(lien("un nom"))).toBeNull();
    expect(lireMere(ok({ data: { attributes: { reason: "Une phrase libre" } } }))).toBeNull();
    expect(lireMere(PANNE)).toBeNull();
  });

  it("asks a hundred records at a time, and the parents only where a link rests on them", async () => {
    const demandees: string[] = [];
    const leis = Array.from({ length: 101 }, (_, i) => String(i + 1).padStart(20, "0"));
    const lus = await relireRegistre(
      "gleif",
      leis.map((l) => `gleif:${l}`),
      new Set([`gleif:${LEI}`]),
      async (adresse) => {
        demandees.push(adresse);
        if (adresse.includes("filter")) return ok({ data: leis.map((l) => fiche(l)) });
        if (adresse.endsWith("/direct-parent-relationship"))
          return ok({ data: { attributes: { relationship: { endNode: { id: AUTRE_LEI } } } } });
        if (adresse.endsWith("/ultimate-parent-reporting-exception"))
          return ok({ data: { attributes: { reason: "NON_CONSOLIDATING" } } });
        return ABSENTE;
      },
    );
    expect(demandees.filter((a) => a.includes("filter"))).toHaveLength(2);
    expect(demandees).toHaveLength(2 + 3);
    expect(lus.get(`gleif:${LEI}`)).toMatchObject({ meres: `${AUTRE_LEI} aucune` });
    expect(lus.get(`gleif:${AUTRE_LEI}`)).not.toHaveProperty("meres");
  });

  it("does not read a record whose parents did not read: half an answer would look like a change", async () => {
    const lus = await relireRegistre("gleif", [`gleif:${LEI}`], new Set([`gleif:${LEI}`]), async (adresse) =>
      adresse.includes("filter") ? ok({ data: [fiche(LEI)] }) : PANNE,
    );
    expect(lus.get(`gleif:${LEI}`)).toBeNull();
  });
});

describe("the addresses asked", () => {
  it("are the registers' own, one record after the other", async () => {
    const demandees: string[] = [];
    const lire = (registre: "ripe" | "sirene" | "companies-house" | "colorado", fiches: string[]) =>
      relireRegistre(registre, fiches, new Set(), async (adresse) => {
        demandees.push(adresse);
        return PANNE;
      });
    const lus = await lire("ripe", ["ripe:as64496", "ripe:org-ex1-ripe"]);
    expect([...lus]).toEqual([
      ["ripe:as64496", null],
      ["ripe:org-ex1-ripe", null],
    ]);
    await lire("sirene", ["sirene:123456789"]);
    await lire("companies-house", ["companies-house:sc000001"]);
    await lire("colorado", ["colorado:20000000001"]);
    expect(demandees).toEqual([
      "https://rdap.db.ripe.net/autnum/64496",
      "https://rdap.db.ripe.net/entity/ORG-EX1-RIPE",
      "https://recherche-entreprises.api.gouv.fr/search?q=123456789&minimal=true&include=siege",
      "https://find-and-update.company-information.service.gov.uk/company/SC000001",
      "https://data.colorado.gov/resource/4ykn-tg5h.json?entityid=20000000001&$select=entityid,entityname,entitystatus,principalcountry",
    ]);
  });
});
