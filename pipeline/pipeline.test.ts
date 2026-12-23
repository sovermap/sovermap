// Tests of the collection pipeline v0. Only documentation values: addresses of RFC 5737 (192.0.2.0/24,
// 198.51.100.0/24, 203.0.113.0/24) and RFC 3849 (2001:db8::/32), AS numbers of RFC 5398 (64496-64511) and names under
// `.example` (RFC 2606). The resolver is simulated: no network.
import { describe, expect, it } from "vitest";
import { detecterCdn, estPlage, type ReferentielCdn } from "./cdn";
import { chiffreTitre, classer, type Contexte } from "./classement";
import { observer } from "./dns";
import { domaineEnregistre, nomWeb, raisonExclusion } from "./noms";
import { adresseEnEntier, coucheReseau, TableIpToAsn, TableRis } from "./reseau";
import { readFileSync } from "node:fs";
import {
  categorie,
  chaineDepuisAs,
  maillonsDe,
  mereCherchee,
  MERE_INCONNUE,
  siegeRetenu,
  niveauSources,
  type ReferentielAs,
  type ReferentielSocietes,
  validerReferentiels,
} from "./societes";
import type { DnsAnswer, DnsClient, RecordType } from "./types";
import { validerListe, validerListeFastly, validerObservation, validerObservations } from "./valider";

class ResolveurSimule implements DnsClient {
  readonly id = "simulé";
  constructor(private readonly zone: Record<string, Partial<Record<RecordType, string[]>>>) {}
  async query(name: string, type: RecordType): Promise<DnsAnswer> {
    const entree = this.zone[name];
    if (entree === undefined) return { status: "NXDOMAIN", values: [] };
    // Like a real resolver, A, AAAA and NS follow an alias.
    if (type !== "CNAME" && entree.CNAME?.[0] !== undefined) return this.query(entree.CNAME[0], type);
    const values = entree[type] ?? [];
    return values.length > 0 ? { status: "NOERROR", values } : { status: "NODATA", values: [] };
  }
}

const IPTOASN = [
  "192.0.2.0\t192.0.2.255\t64496\tFR\tEXEMPLE-HEBERGEUR",
  "198.51.100.0\t198.51.100.255\t64500\tUS\tEXEMPLE-CDN",
  "203.0.113.0\t203.0.113.255\t64501\tUS\tEXEMPLE-CLOUD",
  "2001:db8::\t2001:db8:ffff:ffff:ffff:ffff:ffff:ffff\t64496\tFR\tEXEMPLE-HEBERGEUR",
].join("\n");
const RIS = [
  "64496\t192.0.2.0/24\t300",
  "64500\t198.51.100.0/24\t250",
  "64502\t203.0.113.0/24\t200",
  "64496\t2001:db8::/32\t150",
  "64499\t0.0.0.0/0\t4",
].join("\n");

const source = (hote: string) => ({
  titre: hote,
  url: `https://${hote}/fiche`,
  lu_le: "2026-11-19",
  producteur: hote,
});
const producteurs = { "registre.example": "Un registre", "societes.example": "Un autre registre" };
const deux = [source("registre.example"), source("societes.example")];
const une = [source("registre.example")];
const societes: ReferentielSocietes = {
  version: "test",
  producteurs,
  societes: {
    "hebergeur-fr": { nom: "Hébergeur Exemple SAS", pays: "FR", mere: null, sources: deux, sources_mere: deux },
    "cdn-filiale-nl": { nom: "CDN Exemple B.V.", pays: "NL", mere: "cdn-us", sources: deux, sources_mere: deux },
    "cdn-us": { nom: "CDN Exemple, Inc.", pays: "US", mere: null, sources: deux, sources_mere: deux },
    "cloud-us": { nom: "Cloud Exemple, Inc.", pays: "US", mere: null, sources: une, sources_mere: une },
    "filiale-inconnue": {
      nom: "Filiale Exemple SARL",
      pays: "FR",
      mere: MERE_INCONNUE,
      sources: deux,
      sources_mere: [],
    },
  },
};
const tableAs: ReferentielAs = {
  version: "test",
  as: {
    "64496": { societe: "hebergeur-fr", titulaire_registre: "EXEMPLE-HEBERGEUR", sources: deux },
    "64500": { societe: "cdn-filiale-nl", titulaire_registre: "EXEMPLE-CDN", sources: deux },
    "64501": { societe: "cloud-us", titulaire_registre: "EXEMPLE-CLOUD", sources: une },
    "64502": { societe: "filiale-inconnue", titulaire_registre: "EXEMPLE-FILIALE", sources: deux },
  },
};
const cdn: ReferentielCdn = {
  version: "test",
  fournisseurs: [
    {
      id: "cdn-exemple",
      nom: "CDN Exemple",
      societe: "cdn-filiale-nl",
      sources_societe: deux,
      suffixes: [{ suffixe: ".cdn.example", source: "https://cdn.example/doc", lu_le: "2026-11-19" }],
      as: [{ numero: 64500, suffit_seul: true, source: "https://cdn.example/doc", lu_le: "2026-11-19" }],
    },
  ],
};
const contexte: Contexte = {
  iptoasn: new TableIpToAsn(IPTOASN),
  ris: new TableRis([RIS]),
  cdn,
  plages: {},
  tableAs,
  societes,
};

describe("noms", () => {
  it("excludes internal and technical names, keeps public ones", () => {
    expect(raisonExclusion("acl-back.rie.gouv.fr")).toBe("zone interne");
    expect(raisonExclusion("preprod-site.ministere.gouv.fr")).toBe("environnement");
    expect(raisonExclusion("app.recette.service.example")).toBe("environnement");
    expect(raisonExclusion("grafana2.ministere.gouv.fr")).toBe("outil technique");
    expect(raisonExclusion("www.ministere.gouv.fr")).toBeNull();
    expect(raisonExclusion("labonnealternance.apprentissage.beta.gouv.fr")).toBeNull();
    expect(raisonExclusion("developpement-durable.gouv.fr")).toBeNull();
  });
  it("sets aside the names of an internal sub-zone (an inner label « in »), never a first label « in »", () => {
    expect(raisonExclusion("grh.in.phm.ministere.gouv.fr")).toBe("sous-zone interne");
    expect(raisonExclusion("a.b.in.cloe.ministere.gouv.fr")).toBe("sous-zone interne");
    expect(raisonExclusion("in.ministere.gouv.fr")).toBeNull();
    expect(raisonExclusion("in.ambassade.example")).toBeNull();
    expect(raisonExclusion("www.main.ministere.gouv.fr")).toBeNull();
    // An earlier rule keeps its names; a suspended rule lets its names come back.
    expect(raisonExclusion("recette.in.phm.ministere.gouv.fr")).toBe("environnement");
    expect(raisonExclusion("grh.in.phm.ministere.gouv.fr", undefined, { sousZoneInterne: false })).toBeNull();
  });
  it("finds the registrable domain and the web name", () => {
    expect(domaineEnregistre("www.impots.gouv.fr")).toBe("impots.gouv.fr");
    expect(domaineEnregistre("www.ville.example")).toBe("ville.example");
    expect(nomWeb("ville.example", new Set(["www.ville.example"]))).toBe("www.ville.example");
    expect(nomWeb("ville.example", new Set(["ville.example"]))).toBe("ville.example");
  });
});

describe("réseau", () => {
  it("reads IPv4 and IPv6 addresses", () => {
    expect(adresseEnEntier("192.0.2.1").valeur).toBe(3221225985n);
    expect(adresseEnEntier("2001:db8::1")).toEqual({ famille: 6, valeur: 0x20010db8000000000000000000000001n });
  });
  it("reads an IPv6 address that ends with an IPv4 address", () => {
    expect(adresseEnEntier("::ffff:192.0.2.1")).toEqual(adresseEnEntier("::ffff:c000:201"));
    expect(adresseEnEntier("2001:db8::192.0.2.1").valeur).toBe(0x20010db80000000000000000c0000201n);
  });
  it("is « confirmé » when IPtoASN and RIS agree, « non déterminé » when they disagree", () => {
    expect(coucheReseau("192.0.2.10", contexte.iptoasn, contexte.ris).niveau).toBe("confirmé");
    expect(coucheReseau("2001:db8::5", contexte.iptoasn, contexte.ris).niveau).toBe("confirmé");
    const desaccord = coucheReseau("203.0.113.7", contexte.iptoasn, contexte.ris);
    expect(desaccord.niveau).toBe("non déterminé");
    expect(desaccord.asns.sort()).toEqual([64501, 64502]);
  });
  it("ignores RIS prefixes seen by fewer than 5 peers", () => {
    expect(contexte.ris.chercher("100.64.0.1")).toBeNull();
  });
});

describe("sociétés et pays", () => {
  it("retains the farther of a company's seat and its parent's, the parent's on a tie", () => {
    // An American subsidiary of a French group (the Imperva case), and a German one: the subsidiary's seat.
    expect(siegeRetenu("US", "FR")).toEqual({ pays: "US", categorie: "hors d'Europe" });
    expect(siegeRetenu("DE", "FR")).toEqual({ pays: "DE", categorie: "UE hors France" });
    // A French subsidiary of an American group: the parent's seat, as before.
    expect(siegeRetenu("FR", "US")).toEqual({ pays: "US", categorie: "hors d'Europe" });
    // Two seats of one category: the parent's.
    expect(siegeRetenu("CH", "GB")).toEqual({ pays: "GB", categorie: "Europe hors UE" });
    // A company at the top of its chain is its own parent.
    expect(siegeRetenu("FR", "FR")).toEqual({ pays: "FR", categorie: "France" });
    // The parent unknown: no established seat, so no thread; outside Europe is outside Europe whatever that parent,
    // anything else is not determined.
    expect(siegeRetenu("IL", null)).toEqual({ pays: null, categorie: "hors d'Europe" });
    expect(siegeRetenu("GB", null)).toEqual({ pays: null, categorie: "non déterminé" });
    expect(siegeRetenu("FR", null)).toEqual({ pays: null, categorie: "non déterminé" });
  });
  it("follows the chain to the ultimate parent and classifies its country", () => {
    const chaine = chaineDepuisAs(64500, tableAs, societes);
    expect(chaine.societe?.nom).toBe("CDN Exemple B.V.");
    expect(chaine.mere?.nom).toBe("CDN Exemple, Inc.");
    expect(chaine.categorie).toBe("hors d'Europe");
    expect(chaine.niveau).toBe("confirmé");
    expect(chaineDepuisAs(64501, tableAs, societes).niveau).toBe("probable");
    expect(chaineDepuisAs(64511, tableAs, societes).categorie).toBe("non déterminé");
  });
  it("gives the companies above a company, by name: « qui possède qui »", () => {
    expect(maillonsDe("cdn-filiale-nl", societes)).toEqual([{ cle: "cdn-us", nom: "CDN Exemple, Inc.", pays: "US" }]);
    // At the top of its chain: none; a parent not established: only the known part; an unknown key: none.
    expect(maillonsDe("hebergeur-fr", societes)).toEqual([]);
    expect(maillonsDe("filiale-inconnue", societes)).toEqual([]);
    expect(maillonsDe("inconnue", societes)).toEqual([]);
  });
  it("counts two pages of the same producer as one source, whatever their addresses", () => {
    expect(
      niveauSources([
        source("registre.example"),
        { ...source("registre.example"), url: "https://registre.example/autre" },
      ]),
    ).toBe("probable");
    // A copy of the same declaration on another address is still the same hand.
    expect(
      niveauSources([
        source("registre.example"),
        { ...source("registre.example"), url: "https://copie.example/fiche" },
      ]),
    ).toBe("probable");
    expect(niveauSources(deux)).toBe("confirmé");
    expect(niveauSources([])).toBe("non déterminé");
  });
  it("stops at « non déterminé » when the parent is unknown, never guessing a country", () => {
    const chaine = chaineDepuisAs(64502, tableAs, societes);
    expect(chaine.societe?.pays).toBe("FR");
    expect(chaine.mere).toBeNull();
    expect(chaine.categorie).toBe("non déterminé");
    expect(chaine.niveau).toBe("non déterminé");
  });
  it("gives the day a parent was searched for without result, along the chain; refuses a date that is not one (D.2)", () => {
    const datee: ReferentielSocietes = {
      version: "test",
      producteurs,
      societes: {
        ...societes.societes,
        "filiale-inconnue": { ...societes.societes["filiale-inconnue"]!, mere_cherchee_le: "2026-12-04" },
        "sous-filiale": {
          nom: "Sous-filiale Exemple SAS",
          pays: "FR",
          mere: "filiale-inconnue",
          sources: deux,
          sources_mere: deux,
        },
      },
    };
    expect(mereCherchee("filiale-inconnue", datee)).toBe("2026-12-04");
    // The date is the one of the first company of the chain whose parent is unknown.
    expect(mereCherchee("sous-filiale", datee)).toBe("2026-12-04");
    // A company at the top, or whose chain says no day: none.
    expect(mereCherchee("hebergeur-fr", datee)).toBeNull();
    expect(mereCherchee("filiale-inconnue", societes)).toBeNull();
    expect(mereCherchee("absente", datee)).toBeNull();
    const mauvaise = {
      version: "test",
      producteurs,
      societes: {
        ...datee.societes,
        "filiale-inconnue": { ...datee.societes["filiale-inconnue"]!, mere_cherchee_le: "4 décembre" },
      },
    };
    expect(validerReferentiels(cdn, tableAs, mauvaise)).toEqual(
      expect.arrayContaining([expect.stringContaining("mere_cherchee_le")]),
    );
  });

  it("validates the hand-kept tables, and the tables of the repository are valid", () => {
    expect(validerReferentiels(cdn, tableAs, societes)).toEqual([]);
    const casse: ReferentielAs = {
      version: "test",
      as: {
        "64510": {
          societe: "absente",
          titulaire_registre: "X",
          sources: [{ titre: "x", url: "http://x.example/", lu_le: "hier", producteur: "x.example" }],
        },
      },
    };
    const erreurs = validerReferentiels(
      {
        version: "test",
        fournisseurs: [
          {
            ...cdn.fournisseurs[0]!,
            suffixes: [{ suffixe: "cdn.example", source: "https://cdn.example/doc", lu_le: "2026-11-19" }],
          },
        ],
      },
      casse,
      societes,
    );
    expect(erreurs).toEqual([
      "AS 64510 : société absente absente de la table",
      "AS 64510, source 1 : adresse absente ou non https",
      "AS 64510, source 1 : date de lecture absente",
      "AS 64510, source 1 : producteur absent de la liste",
      "CDN cdn-exemple : le suffixe cdn.example doit commencer par un point",
    ]);
    const lire = (nom: string) =>
      JSON.parse(readFileSync(new URL(`../referentiels/${nom}`, import.meta.url), "utf8")) as unknown;
    expect(
      validerReferentiels(
        lire("cdn.json") as ReferentielCdn,
        lire("as-societes.json") as ReferentielAs,
        lire("societes.json") as ReferentielSocietes,
      ),
    ).toEqual([]);
  });
  it("refuses a link without a dated source; an unknown parent needs none (C.10)", () => {
    const source = {
      titre: "Registre",
      url: "https://registre.example/",
      lu_le: "2026-11-19",
      producteur: "registre.example",
    };
    const erreurs = validerReferentiels(
      cdn,
      { version: "test", as: { "64510": { societe: "sans-source", titulaire_registre: "X", sources: [] } } },
      {
        ...societes,
        societes: {
          ...societes.societes,
          "sans-source": { nom: "Sans Source", pays: "FR", mere: null, sources: [], sources_mere: [] },
          "mere-inconnue": {
            nom: "Mère Inconnue",
            pays: "FR",
            mere: "non-determinee",
            sources: [source],
            sources_mere: [],
          },
        },
      },
    );
    expect(erreurs).toEqual([
      "société sans-source : aucune source datée",
      "société sans-source (maison mère) : aucune source datée",
      "AS 64510 : aucune source datée",
    ]);
  });
  it("sorts countries into the five categories", () => {
    expect([categorie("FR"), categorie("DE"), categorie("CH"), categorie("US"), categorie(null)]).toEqual([
      "France",
      "UE hors France",
      "Europe hors UE",
      "hors d'Europe",
      "non déterminé",
    ]);
  });
});

describe("CDN", () => {
  it("recognises a CDN by its documented CNAME, then by a dedicated AS", () => {
    expect(detecterCdn(["site.cdn.example"], [], [], cdn)?.methode).toBe("cname");
    expect(detecterCdn([], ["198.51.100.4"], [64500], cdn)?.niveau).toBe("probable");
    expect(
      detecterCdn([], ["198.51.100.4"], [64500], cdn, {
        "cdn-exemple": { plages: ["198.51.100.0/24"], source: "x", date: "2026-11-19" },
      })?.methode,
    ).toBe("plage");
    expect(detecterCdn([], ["192.0.2.1"], [64496], cdn)).toBeNull();
  });
  it("never reads a range without its length as « every address »", () => {
    const plages = (liste: string[]) => ({ "cdn-exemple": { plages: liste, source: "x", date: "2026-11-19" } });
    expect(detecterCdn([], ["192.0.2.1"], [64496], cdn, plages(["198.51.100.1"]))).toBeNull();
    expect(detecterCdn([], ["192.0.2.1"], [64496], cdn, plages(["198.51.100.0/40"]))).toBeNull();
    expect(estPlage("198.51.100.0/24")).toBe(true);
    expect(estPlage("2001:db8::/32")).toBe(true);
    expect(estPlage("198.51.100.1")).toBe(false);
    expect(estPlage("198.51.100.0/33")).toBe(false);
    expect(estPlage("2001:db8::/129")).toBe(false);
  });
});

describe("fichiers lus par les outils", () => {
  const entree = { nom: "www.ville.example", perimetre: "État", groupe: "essai", raison: "essai" };
  const observation = {
    nom: "www.ville.example",
    resolveur: "192.0.2.53",
    heure: "2026-11-19T00:00:00.000Z",
    statut: "NOERROR",
    chaineCname: [],
    a: ["192.0.2.10"],
    aaaa: ["2001:db8::5"],
    zone: "ville.example",
    ns: ["ns1.ville.example"],
    adressesNs: { "ns1.ville.example": "198.51.100.53" },
  };
  it("accepts a list and observations of the expected shape", () => {
    expect(validerListe({ domaines: [entree] })).toEqual([entree]);
    const fichier = {
      principal: "192.0.2.53",
      controle: "198.51.100.53",
      debut: "2026-11-19T00:00:00.000Z",
      resultats: [{ entree, principale: observation, controle: observation }],
    };
    expect(validerObservations(fichier).resultats[0]?.principale.a).toEqual(["192.0.2.10"]);
  });
  it("stops with the place and the reason on any other shape", () => {
    expect(() => validerListe({ domaines: [{ ...entree, perimetre: "Etat" }] })).toThrow("liste.domaines[0].perimetre");
    expect(() => validerListe({ domaines: [{ ...entree, nom: "pas un nom" }] })).toThrow("liste.domaines[0].nom");
    const incomplete: Record<string, unknown> = { ...observation };
    delete incomplete["adressesNs"];
    expect(() =>
      validerObservations({
        principal: "a",
        controle: "b",
        debut: "c",
        resultats: [{ entree, principale: incomplete, controle: observation }],
      }),
    ).toThrow("observations.resultats[0].principale.adressesNs");
    expect(() => validerObservation({ ...observation, a: ["2001:db8::5"] }, "obs")).toThrow("obs.a");
    expect(validerListeFastly({ addresses: ["198.51.100.0/24"], ipv6_addresses: ["2001:db8::/32"] })).toHaveLength(2);
    expect(() => validerListeFastly({ addresses: "198.51.100.0/24" })).toThrow("liste de Fastly");
  });
});

describe("observation et classement", () => {
  const zone = {
    "www.ministere.example": { CNAME: ["ministere.example"] },
    "ministere.example": { A: ["192.0.2.10"], AAAA: ["2001:db8::10"], NS: ["ns1.ministere.example"] },
    "ns1.ministere.example": { A: ["192.0.2.53"] },
    "www.agence.example": { CNAME: ["agence.cdn.example"] },
    "agence.cdn.example": { A: ["198.51.100.20"] },
    "agence.example": { NS: ["ns1.agence.example"] },
    "ns1.agence.example": { A: ["192.0.2.54"] },
  };
  const resolveur = new ResolveurSimule(zone);
  const fixe = () => new Date("2026-11-19T03:17:00Z");

  it("observes the CNAME chain, the addresses and the zone of a name", async () => {
    const o = await observer("www.ministere.example", resolveur, fixe);
    expect(o.chaineCname).toEqual(["ministere.example"]);
    expect(o.a).toEqual(["192.0.2.10"]);
    expect(o.aaaa).toEqual(["2001:db8::10"]);
    expect(o.zone).toBe("ministere.example");
    expect(o.adressesNs).toEqual({ "ns1.ministere.example": "192.0.2.53" });
    expect(o.statut).toBe("NOERROR");
    expect(o.heure).toBe("2026-11-19T03:17:00.000Z");
  });

  it("never confuses a missing name with a failure", async () => {
    expect((await observer("absent.example", resolveur, fixe)).statut).toBe("NXDOMAIN");
  });

  it("classifies a French host as not depending on a non-EU company, confirmed by the control resolver", async () => {
    const o = await observer("www.ministere.example", resolveur, fixe);
    const c = classer(o, o, "État", contexte);
    expect(c.horsUE).toBe(false);
    expect(c.categorie).toBe("France");
    expect(c.niveau).toBe("confirmé");
    expect(c.hebergePar).toBe("voir les sociétés");
  });

  it("classifies a site behind a CDN by the CDN's ultimate parent; the origin host is not observable", async () => {
    const o = await observer("www.agence.example", resolveur, fixe);
    const c = classer(o, o, "État", contexte);
    expect(c.cdn?.id).toBe("cdn-exemple");
    expect(c.hebergePar).toBe("non observable");
    expect(c.horsUE).toBe(true);
    expect(c.niveau).toBe("confirmé");
    // Without the control resolver, the address layer is at best « probable ».
    expect(classer(o, null, "État", contexte).niveau).toBe("probable");
  });

  it("counts a site outside the EU when the company that serves it is, though its parent is not (rule C2-4)", async () => {
    // The Imperva case: a security relay whose own seat is in the United States, owned by a French group.
    const avecRelais = (
      sourcesRelais: typeof deux,
      { sourcesMere = deux, mere = "groupe-fr" }: { sourcesMere?: typeof deux; mere?: string } = {},
    ): Contexte => ({
      ...contexte,
      societes: {
        ...societes,
        societes: {
          ...societes.societes,
          "groupe-fr": { nom: "Groupe Exemple SA", pays: "FR", mere: null, sources: deux, sources_mere: deux },
          "relais-us": {
            nom: "Relais Exemple, Inc.",
            pays: "US",
            mere,
            sources: sourcesRelais,
            sources_mere: sourcesMere,
          },
        },
      },
      cdn: {
        ...cdn,
        fournisseurs: [
          ...cdn.fournisseurs,
          {
            id: "relais-exemple",
            nom: "Relais Exemple",
            societe: "relais-us",
            sources_societe: deux,
            suffixes: [{ suffixe: ".relais.example", source: "https://relais.example/doc", lu_le: "2026-11-19" }],
            as: [],
          },
        ],
      },
    });
    const o = { ...(await observer("www.ministere.example", resolveur, fixe)), chaineCname: ["site.relais.example"] };
    const c = classer(o, o, "État", avecRelais(deux));
    expect(c.cdn?.id).toBe("relais-exemple");
    // The farther seat, the company's, gives the category, and puts the site outside the EU, proved by the
    // documented suffix, the control resolver and two sources for the company's seat.
    expect(c.categorie).toBe("hors d'Europe");
    expect(c.horsUE).toBe(true);
    expect(c.niveau).toBe("confirmé");
    // Without the control resolver, the address layer, and so the proof, is « probable » at best.
    expect([
      classer(o, null, "État", avecRelais(deux)).horsUE,
      classer(o, null, "État", avecRelais(deux)).niveau,
    ]).toEqual([true, "probable"]);
    // Its level is the one of what proves it: one source for the company's seat makes it « probable » at best.
    const uneSource = classer(o, o, "État", avecRelais(une));
    expect([uneSource.horsUE, uneSource.niveau]).toEqual([true, "probable"]);
    // The link to its parent is not part of that proof: one source for it leaves the site « confirmé ».
    const lienFaible = classer(o, o, "État", avecRelais(deux, { sourcesMere: une }));
    expect([lienFaible.horsUE, lienFaible.niveau, lienFaible.servants[0]?.niveau]).toEqual([
      true,
      "confirmé",
      "probable",
    ]);
    // A company outside Europe whose parent is unknown: whatever that parent, the farther seat is outside Europe.
    const sansMere = classer(o, o, "État", avecRelais(deux, { mere: MERE_INCONNUE, sourcesMere: [] }));
    expect([sansMere.categorie, sansMere.horsUE, sansMere.niveau]).toEqual(["hors d'Europe", true, "confirmé"]);
  });

  it("applies rule C2-4 to a company found by its AS, with the level of the AS row", async () => {
    // A network whose AS belongs to an American subsidiary of a French group; IPtoASN and RIS agree on it.
    const avecFiliale = (sourcesAs: typeof deux): Contexte => ({
      ...contexte,
      iptoasn: new TableIpToAsn("192.0.2.0\t192.0.2.255\t64503\tUS\tEXEMPLE-FILIALE-US"),
      ris: new TableRis(["64503\t192.0.2.0/24\t300"]),
      tableAs: {
        ...tableAs,
        as: {
          ...tableAs.as,
          "64503": { societe: "filiale-us", titulaire_registre: "EXEMPLE-FILIALE-US", sources: sourcesAs },
        },
      },
      societes: {
        ...societes,
        societes: {
          ...societes.societes,
          "groupe-fr": { nom: "Groupe Exemple SA", pays: "FR", mere: null, sources: deux, sources_mere: deux },
          "filiale-us": {
            nom: "Filiale Exemple, Inc.",
            pays: "US",
            mere: "groupe-fr",
            sources: deux,
            sources_mere: deux,
          },
        },
      },
    });
    const o = { ...(await observer("www.ministere.example", resolveur, fixe)), aaaa: [] };
    const c = classer(o, o, "État", avecFiliale(deux));
    expect([c.servants[0]?.preuve, c.categorie, c.horsUE, c.niveau]).toEqual([
      "AS64503",
      "hors d'Europe",
      true,
      "confirmé",
    ]);
    // One source for the AS row: the company's seat proves the dependence at « probable » only.
    const c1 = classer(o, o, "État", avecFiliale(une));
    expect([c1.horsUE, c1.niveau]).toEqual([true, "probable"]);
  });

  it("keeps the weakest proof of a company reached by two addresses, whatever their order (rule C2-4)", async () => {
    // Two networks of one American subsidiary: AS64503 with two sources, AS64504 with one. Its link to its parent
    // has one source, so both addresses give the whole chain the same « probable »: only the company's own proof
    // differs, and it must not depend on which address comes first.
    const deuxReseaux: Contexte = {
      ...contexte,
      iptoasn: new TableIpToAsn(
        [
          "192.0.2.0\t192.0.2.127\t64503\tUS\tEXEMPLE-FILIALE-US",
          "192.0.2.128\t192.0.2.255\t64504\tUS\tEXEMPLE-FILIALE-US-2",
        ].join("\n"),
      ),
      ris: new TableRis([["64503\t192.0.2.0/25\t300", "64504\t192.0.2.128/25\t300"].join("\n")]),
      tableAs: {
        ...tableAs,
        as: {
          ...tableAs.as,
          "64503": { societe: "filiale-us", titulaire_registre: "EXEMPLE-FILIALE-US", sources: deux },
          "64504": { societe: "filiale-us", titulaire_registre: "EXEMPLE-FILIALE-US-2", sources: une },
        },
      },
      societes: {
        ...societes,
        societes: {
          ...societes.societes,
          "groupe-fr": { nom: "Groupe Exemple SA", pays: "FR", mere: null, sources: deux, sources_mere: deux },
          "filiale-us": {
            nom: "Filiale Exemple, Inc.",
            pays: "US",
            mere: "groupe-fr",
            sources: deux,
            sources_mere: une,
          },
        },
      },
    };
    const base = await observer("www.ministere.example", resolveur, fixe);
    for (const a of [
      ["192.0.2.10", "192.0.2.200"],
      ["192.0.2.200", "192.0.2.10"],
    ]) {
      const o = { ...base, a, aaaa: [] };
      const c = classer(o, o, "État", deuxReseaux);
      expect([c.servants.length, c.horsUE, c.niveau, c.servants[0]?.niveauSociete]).toEqual([
        1,
        true,
        "probable",
        "probable",
      ]);
    }
  });

  /**
   * One network of 192.0.2.0/24 for AS 64505 (RIS agrees unless `sansRis`), held by the company `cle`, with the
   * companies given; and the CDN of the test fixtures plus the ones given.
   */
  const contexteAs = (
    cle: string,
    lesSocietes: ReferentielSocietes["societes"],
    { sourcesAs = deux, sansRis = false, fournisseurs = [] as ReferentielCdn["fournisseurs"] } = {},
  ): Contexte => ({
    ...contexte,
    iptoasn: new TableIpToAsn("192.0.2.0\t192.0.2.255\t64505\tUS\tEXEMPLE-RESEAU"),
    ris: new TableRis([sansRis ? "64499\t198.51.100.0/24\t300" : "64505\t192.0.2.0/24\t300"]),
    tableAs: {
      ...tableAs,
      as: { ...tableAs.as, "64505": { societe: cle, titulaire_registre: "EXEMPLE-RESEAU", sources: sourcesAs } },
    },
    societes: { ...societes, societes: { ...societes.societes, ...lesSocietes } },
    cdn: { ...cdn, fournisseurs: [...cdn.fournisseurs, ...fournisseurs] },
  });

  it("proves a parent's seat with the whole chain's level, never with the company's own (rule C2-4)", async () => {
    // A German subsidiary of an American group, its link to the group with one source: « probable », not « confirmé ».
    const o = { ...(await observer("www.ministere.example", resolveur, fixe)), aaaa: [] };
    const c = classer(
      o,
      o,
      "État",
      contexteAs("filiale-de", {
        "filiale-de": { nom: "Filiale Exemple GmbH", pays: "DE", mere: "groupe-us", sources: deux, sources_mere: une },
        "groupe-us": { nom: "Groupe Exemple, Inc.", pays: "US", mere: null, sources: deux, sources_mere: deux },
      }),
    );
    expect([c.categorie, c.horsUE, c.niveau]).toEqual(["hors d'Europe", true, "probable"]);
  });

  it("takes the best of a servant's two proofs: a company at the top, its seat proved better than its chain", async () => {
    // The Fastly case: its seat has two sources, « no parent above it » one: its own seat proves it « confirmé ».
    const o = { ...(await observer("www.ministere.example", resolveur, fixe)), aaaa: [] };
    const c = classer(
      o,
      o,
      "État",
      contexteAs("sommet-us", {
        "sommet-us": { nom: "Sommet Exemple, Inc.", pays: "US", mere: null, sources: deux, sources_mere: une },
      }),
    );
    expect([c.servants[0]?.niveau, c.horsUE, c.niveau]).toEqual(["probable", true, "confirmé"]);
  });

  it("proves a company's own seat no better than its link: a relay found by its AS only, or an AS alone in IPtoASN", async () => {
    const o = { ...(await observer("www.ministere.example", resolveur, fixe)), aaaa: [] };
    // A relay whose seat has two sources, but recognised by its AS only: « probable ».
    const relais = classer(
      o,
      o,
      "État",
      contexteAs(
        "relais-as",
        { "relais-as": { nom: "Relais Exemple, Inc.", pays: "US", mere: null, sources: deux, sources_mere: deux } },
        {
          fournisseurs: [
            {
              id: "relais-as",
              nom: "Relais par son AS",
              societe: "relais-as",
              sources_societe: deux,
              suffixes: [],
              as: [{ numero: 64505, suffit_seul: true, source: "https://relais.example/doc", lu_le: "2026-11-19" }],
            },
          ],
        },
      ),
    );
    expect([relais.cdn?.id, relais.horsUE, relais.niveau]).toEqual(["relais-as", true, "probable"]);
    // An American subsidiary of a French group, its AS known to IPtoASN only (RIS does not see it): « probable ».
    const filiale = classer(
      o,
      o,
      "État",
      contexteAs(
        "filiale-us",
        {
          "groupe-fr": { nom: "Groupe Exemple SA", pays: "FR", mere: null, sources: deux, sources_mere: deux },
          "filiale-us": {
            nom: "Filiale Exemple, Inc.",
            pays: "US",
            mere: "groupe-fr",
            sources: deux,
            sources_mere: deux,
          },
        },
        { sansRis: true },
      ),
    );
    expect([filiale.horsUE, filiale.niveau]).toEqual([true, "probable"]);
  });

  it("proves a relay's company no better than the documents that name it (couche 9)", async () => {
    // A relay seen by its documented suffix, an American company whose own seat has two sources. What is weighed here is
    // the link between the two: who says that this company operates that relay.
    const o = { ...(await observer("www.ministere.example", resolveur, fixe)), chaineCname: ["site.relais.example"] };
    const servi = (
      sources_societe: ReferentielCdn["fournisseurs"][number]["sources_societe"],
      mere: string | null = null,
    ) =>
      classer(o, o, "État", {
        ...contexte,
        societes: {
          ...societes,
          societes: {
            ...societes.societes,
            "groupe-fr": { nom: "Groupe Exemple SA", pays: "FR", mere: null, sources: deux, sources_mere: deux },
            "relais-us": { nom: "Relais Exemple, Inc.", pays: "US", mere, sources: deux, sources_mere: deux },
          },
        },
        cdn: {
          ...cdn,
          fournisseurs: [
            {
              id: "relais-exemple",
              nom: "Relais Exemple",
              societe: "relais-us",
              ...(sources_societe === undefined ? {} : { sources_societe }),
              suffixes: [{ suffixe: ".relais.example", source: "https://relais.example/doc", lu_le: "2026-11-19" }],
              as: [],
            },
          ],
        },
      });
    const niveaux = (c: ReturnType<typeof servi>) => [
      c.cdn?.niveau,
      c.cdn?.niveauExploitant,
      c.servants[0]?.niveau,
      c.servants[0]?.niveauSociete,
      c.horsUE,
      c.niveau,
    ];
    expect(niveaux(servi(deux))).toEqual(["confirmé", "confirmé", "confirmé", "confirmé", true, "confirmé"]);
    expect(niveaux(servi(une))).toEqual(["confirmé", "probable", "probable", "probable", true, "probable"]);
    // Two pages of the same producer are one producer; the seat of a parent does not make up for the link.
    expect(niveaux(servi([...une, ...une], "groupe-fr")).slice(2)).toEqual(["probable", "probable", true, "probable"]);
    // A table of the days before the version 0.3 did not weigh the link: a replay reads it as it was.
    expect(niveaux(servi(undefined))).toEqual(niveaux(servi(deux)));
  });

  it("asks every table of the relays, since its version 0.3, who names the company of each", () => {
    const sans = (version: string, sources_societe?: ReferentielCdn["fournisseurs"][number]["sources_societe"]) =>
      validerReferentiels(
        {
          version,
          fournisseurs: cdn.fournisseurs.map(({ id, nom, societe, suffixes, as }) => ({
            id,
            nom,
            societe,
            suffixes,
            as,
            ...(sources_societe === undefined ? {} : { sources_societe }),
          })),
        },
        tableAs,
        societes,
      );
    expect(sans("0.2")).toEqual([]);
    for (const version of ["0.3", "0.10", "1.0", "test"])
      expect(sans(version)).toEqual(["CDN cdn-exemple (société) : sources absentes"]);
    expect(sans("0.3", [])).toEqual(["CDN cdn-exemple (société) : aucune source datée"]);
    expect(sans("0.2", [{ ...source("registre.example"), producteur: "inconnu" }])).toEqual([
      "CDN cdn-exemple (société), source 1 : producteur absent de la liste",
    ]);
    expect(sans("0.3", une)).toEqual([]);
  });

  it("never shows « France » for a domain outside the EU by a company whose farther seat is not known", async () => {
    // A French host, and a British company whose parent is unknown: outside the EU by that company's seat, but its
    // farther seat may be in Europe or beyond it: the domain's category is not determined.
    const o = {
      ...(await observer("www.ministere.example", resolveur, fixe)),
      a: ["192.0.2.10", "192.0.2.200"],
      aaaa: [],
    };
    const c = classer(o, o, "État", {
      ...contexte,
      iptoasn: new TableIpToAsn(
        [
          "192.0.2.0\t192.0.2.127\t64496\tFR\tEXEMPLE-HEBERGEUR",
          "192.0.2.128\t192.0.2.255\t64507\tGB\tEXEMPLE-GB",
        ].join("\n"),
      ),
      ris: new TableRis([["64496\t192.0.2.0/25\t300", "64507\t192.0.2.128/25\t300"].join("\n")]),
      tableAs: {
        ...tableAs,
        as: { ...tableAs.as, "64507": { societe: "societe-gb", titulaire_registre: "EXEMPLE-GB", sources: deux } },
      },
      societes: {
        ...societes,
        societes: {
          ...societes.societes,
          "societe-gb": {
            nom: "Société Exemple Ltd",
            pays: "GB",
            mere: MERE_INCONNUE,
            sources: deux,
            sources_mere: [],
          },
        },
      },
    });
    expect([c.servants.length, c.horsUE, c.categorie]).toEqual([2, true, "non déterminé"]);
    // Outside the EU, determined, but the category stays undetermined: the reason says why (the parent was not found).
    expect(c.raison).toBe("mere-non-trouvee");
    // That verdict is a determined one: the headline counts it outside the EU, never in the share counted apart.
    const titre = chiffreTitre([c]);
    expect([titre.horsUEConfirme + titre.horsUEProbable, titre.mereNonTrouvee, titre.nonDetermine]).toEqual([1, 0, 0]);
  });

  it("says why a verdict is undetermined, and counts a known company whose parent was not found apart (D.2, D.7)", async () => {
    const base = await observer("www.ministere.example", resolveur, fixe);
    const ctx: Contexte = {
      ...contexte,
      iptoasn: new TableIpToAsn(
        [
          "192.0.2.0\t192.0.2.63\t64496\tFR\tEXEMPLE-HEBERGEUR",
          "192.0.2.64\t192.0.2.127\t64502\tFR\tEXEMPLE-FILIALE",
          "192.0.2.128\t192.0.2.191\t64999\tDE\tEXEMPLE-INCONNU",
        ].join("\n"),
      ),
      ris: new TableRis([
        ["64496\t192.0.2.0/26\t300", "64502\t192.0.2.64/26\t300", "64999\t192.0.2.128/26\t300"].join("\n"),
      ]),
    };
    const avec = (adresses: string[]) =>
      classer({ ...base, a: adresses, aaaa: [] }, { ...base, a: adresses, aaaa: [] }, "État", ctx);
    // A French company whose parent was searched for and not found: no country is guessed, the reason says so.
    const sansMere = avec(["192.0.2.70"]);
    expect([sansMere.categorie, sansMere.horsUE, sansMere.raison]).toEqual(["non déterminé", null, "mere-non-trouvee"]);
    // A network that no company of the table is linked to: nothing can be searched above it.
    const inconnu = avec(["192.0.2.130"]);
    expect([inconnu.horsUE, inconnu.raison]).toEqual([null, "exploitant-inconnu"]);
    // Both at once: the network without a company comes first.
    expect(avec(["192.0.2.70", "192.0.2.130"]).raison).toBe("exploitant-inconnu");
    // A determined verdict has no reason; a name that does not answer has none either (it is counted apart).
    const connu = avec(["192.0.2.10"]);
    expect([connu.horsUE, connu.niveau, connu.raison]).toEqual([false, "confirmé", null]);
    expect(classer({ ...base, statut: "NXDOMAIN", a: [], aaaa: [] }, null, "État", ctx).raison).toBeNull();
    // The headline counts the first apart from the others, and the sum is the old « non déterminé ».
    const chiffre = chiffreTitre([connu, sansMere, inconnu]);
    expect([chiffre.domaines, chiffre.nonDetermine, chiffre.mereNonTrouvee]).toEqual([3, 1, 1]);
    expect([chiffre.nonDeterminePourcent, chiffre.mereNonTrouveePourcent]).toEqual([33.3, 33.3]);
  });

  it("reads the headline figure as « au moins X % », with the probable and undetermined shares beside it", async () => {
    const a = classer(await observer("www.ministere.example", resolveur, fixe), null, "État", contexte);
    const b = classer(
      await observer("www.agence.example", resolveur, fixe),
      await observer("www.agence.example", resolveur, fixe),
      "État",
      contexte,
    );
    const hors = classer(await observer("www.agence.example", resolveur, fixe), null, "hors État", contexte);
    const chiffre = chiffreTitre([a, b, hors]);
    expect(chiffre.domaines).toBe(2);
    expect(chiffre.horsUEConfirme).toBe(1);
    expect(chiffre.auMoinsPourcent).toBe(50);
  });
});
