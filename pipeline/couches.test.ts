// Tests of the layers v1: a made-up context (essai-contexte.ts), documentation names, addresses and AS numbers only.
import { describe, expect, it } from "vitest";
import { coucheAdresses, coucheHotes, coucheReseauPubliable, coucheSpf } from "./couches";
import { contexteEssai } from "./essai-contexte";
import type { MesureNom } from "./mesure";
import { TableIpToAsn, TableRis } from "./reseau";

const contexte = contexteEssai();
const mesure = (nom: string, adresses: string[], cname: string[] = []): MesureNom => ({
  nom,
  etat: "ok",
  echec: null,
  cname,
  a: adresses.filter((a) => !a.includes(":")).map((adresse) => ({ adresse, ttl: 60 })),
  aaaa: adresses.filter((a) => a.includes(":")).map((adresse) => ({ adresse, ttl: 60 })),
  ad: true,
});

describe("the layers v1", () => {
  it("keeps the AS and its IPtoASN range, never RIS's prefix, and confirms with the control resolver", () => {
    const m = mesure("www.mairie.example", ["192.0.2.10", "2001:db8::10"]);
    const c = coucheAdresses(m, { resolveur: "quad9", mesure: m }, "hors État", contexte, "2026-11-21T03:17:00Z");
    expect(c.reseaux).toEqual([
      {
        as: 64496,
        plage: "192.0.2.0-192.0.2.255",
        descriptionAs: "EXEMPLE-HEBERGEUR",
        paysEnregistrement: "FR",
      },
      {
        as: 64496,
        plage: "2001:db8:0:0:0:0:0:0-2001:db8:ffff:ffff:ffff:ffff:ffff:ffff",
        descriptionAs: "EXEMPLE-HEBERGEUR",
        paysEnregistrement: "FR",
      },
    ]);
    expect(c).toMatchObject({ categorie: "France", horsUE: false, niveau: "confirmé", dnssec: true });
    expect(JSON.stringify(c)).not.toContain("/24");
  });

  it("stays « probable » without the control resolver, and names the CDN that serves a name", () => {
    const sansControle = coucheAdresses(mesure("a.example", ["192.0.2.10"]), null, "hors État", contexte, "t");
    expect(sansControle.niveau).toBe("probable");
    const cdn = coucheAdresses(
      mesure("www.site.example", ["198.51.100.7"], ["site.cdn.example"]),
      null,
      "hors État",
      contexte,
      "t",
    );
    expect(cdn.cdn).toMatchObject({ id: "cdn-exemple", methode: "cname" });
    expect(cdn).toMatchObject({ horsUE: true, categorie: "hors d'Europe" });
  });

  it("classifies a domain's hosts: the farthest category wins, one host outside the EU is enough", () => {
    const mesures = new Map([
      ["ns1.hebergeur.example", mesure("ns1.hebergeur.example", ["192.0.2.53"])],
      ["ns2.nuage.example", mesure("ns2.nuage.example", ["203.0.113.53"])],
    ]);
    const c = coucheHotes(["ns1.hebergeur.example", "ns2.nuage.example"], mesures, new Map(), "État", contexte, "t");
    expect(c).toMatchObject({ categorie: "hors d'Europe", horsUE: true, niveau: "probable" });
    expect(c.hotes.map((h) => h.hote)).toEqual(["ns1.hebergeur.example", "ns2.nuage.example"]);
    const fr = coucheHotes(["ns1.hebergeur.example"], mesures, new Map(), "État", contexte, "t");
    expect(fr).toMatchObject({ categorie: "France", horsUE: false });
  });

  it("gives the reason of an undetermined layer, a network without a company first (D.2, D.7)", () => {
    // 64999: a network in IPtoASN that no company of the table is linked to.
    const ctx = {
      ...contexte,
      iptoasn: new TableIpToAsn(
        [
          "192.0.2.0\t192.0.2.255\t64496\tFR\tEXEMPLE-HEBERGEUR",
          "198.51.100.0\t198.51.100.255\t64999\tDE\tEXEMPLE-INCONNU",
        ].join("\n"),
      ),
      ris: new TableRis([["64496\t192.0.2.0/24\t300", "64999\t198.51.100.0/24\t300"].join("\n")]),
    };
    const mesures = new Map([
      ["ns1.hebergeur.example", mesure("ns1.hebergeur.example", ["192.0.2.53"])],
      ["ns2.inconnu.example", mesure("ns2.inconnu.example", ["198.51.100.53"])],
    ]);
    const lire = (hotes: string[]) => coucheHotes(hotes, mesures, new Map(), "État", ctx, "t");
    expect(lire(["ns1.hebergeur.example"])).toMatchObject({ horsUE: false, raison: null });
    expect(lire(["ns2.inconnu.example"])).toMatchObject({ horsUE: null, raison: "exploitant-inconnu" });
    expect(lire(["ns1.hebergeur.example", "ns2.inconnu.example"])).toMatchObject({
      horsUE: null,
      raison: "exploitant-inconnu",
    });
    // No host measured at all: nothing to read.
    expect(lire([])).toMatchObject({ horsUE: null, raison: "sans-adresse" });
    // Every host silent: counted apart (« does not answer »), written as such in the record (before any bounding of the hosts).
    const muet = new Map([
      ["ns3.muet.example", { ...mesure("ns3.muet.example", []), etat: "echec", echec: "TIMEOUT" } as MesureNom],
    ]);
    expect(coucheHotes(["ns3.muet.example"], muet, new Map(), "État", ctx, "t")).toMatchObject({
      horsUE: null,
      raison: "hotes-muets",
    });
    // A name with one family of addresses in failure: the address layer says so, whatever it saw of the other.
    const famille = coucheAdresses(
      { ...mesure("www.x.example", ["192.0.2.10"]), echecFamille: { famille: "AAAA", code: "SERVFAIL" } } as MesureNom,
      null,
      "État",
      ctx,
      "t",
    );
    expect(famille).toMatchObject({ horsUE: null, raison: "adresse-incomplete" });
  });

  it("leaves a host that did not answer out of the verdict, and says so (D.2, method 0.4)", () => {
    const muet: MesureNom = { ...mesure("ns2.muet.example", []), etat: "echec", echec: "TIMEOUT" };
    const mesures = new Map([
      ["ns1.hebergeur.example", mesure("ns1.hebergeur.example", ["192.0.2.53"])],
      ["ns2.muet.example", muet],
    ]);
    // One host answers and is in France; the other does not answer: the verdict reads the host that answered.
    const c = coucheHotes(["ns1.hebergeur.example", "ns2.muet.example"], mesures, new Map(), "État", contexte, "t");
    expect(c).toMatchObject({ categorie: "France", horsUE: false, muets: ["ns2.muet.example"] });
    // Both hosts stay listed, each with its state: the page says which one did not answer.
    expect(c.hotes.map((h) => [h.hote, h.couche.etat])).toEqual([
      ["ns1.hebergeur.example", "ok"],
      ["ns2.muet.example", "echec"],
    ]);
    // A host outside the EU that answered is still enough, whatever the silent ones.
    const dehors = new Map([...mesures, ["ns3.nuage.example", mesure("ns3.nuage.example", ["203.0.113.53"])]]);
    expect(
      coucheHotes(["ns2.muet.example", "ns3.nuage.example"], dehors, new Map(), "État", contexte, "t"),
    ).toMatchObject({ horsUE: true, muets: ["ns2.muet.example"] });
    // Every host silent: undetermined, none counted as determined by the silent ones; they are all listed apart.
    const tousMuets = coucheHotes(["ns2.muet.example"], mesures, new Map(), "État", contexte, "t");
    expect(tousMuets).toMatchObject({ horsUE: null, niveau: "non déterminé", muets: ["ns2.muet.example"] });
    // A host that answered without an address (no such name) is not « silent »: it is undetermined, as before.
    const sansAdresse = new Map([
      ["ns1.hebergeur.example", mesure("ns1.hebergeur.example", ["192.0.2.53"])],
      ["ns4.inconnu.example", { ...mesure("ns4.inconnu.example", []), etat: "nxdomain" as const }],
    ]);
    expect(
      coucheHotes(["ns1.hebergeur.example", "ns4.inconnu.example"], sansAdresse, new Map(), "État", contexte, "t"),
    ).toMatchObject({ horsUE: null, muets: [] });
  });

  it("never keeps a value of RIS: no AS without IPtoASN, IPtoASN's AS when RIS disagrees", () => {
    const ris = new TableRis([["64511\t192.0.2.0/24\t300", "64499\t198.18.0.0/15\t300"].join("\n")]);
    const desaccord = coucheReseauPubliable("192.0.2.10", contexte.iptoasn, ris);
    expect(desaccord).toMatchObject({ asns: [64496], prefixe: null, niveau: "non déterminé" });
    expect(desaccord.sources.ris).toBeNull();
    expect(coucheReseauPubliable("198.18.0.1", contexte.iptoasn, ris)).toMatchObject({
      asns: [],
      niveau: "non déterminé",
    });
    expect(JSON.stringify(desaccord)).not.toContain("64511");
  });

  it("skips a network that is not an address, and names a CDN's official range, never the address", () => {
    const c = coucheSpf(
      {
        statut: "lu",
        reseaux: [{ reseau: "fe80::%x/128", depuis: "x.example" }],
        inclus: [],
        nonEvalues: [],
        recherches: 0,
      },
      contexte,
    );
    expect(c.reseaux).toEqual([]);
    const avecPlages = {
      ...contexte,
      plages: { "cdn-exemple": { plages: ["198.51.100.0/24"], source: "liste", date: "2026-11-20" } },
    };
    const cdn = coucheAdresses(mesure("www.site.example", ["198.51.100.7"]), null, "hors État", avecPlages, "t");
    expect(cdn.cdn).toMatchObject({ id: "cdn-exemple", methode: "plage" });
    expect(JSON.stringify(cdn)).not.toContain("198.51.100.7");
    // No date in the proof either: the record stays the same from one day to the next (the hysteresis compares them).
    expect(JSON.stringify(cdn)).not.toContain("2026-11-20");
  });

  it("gives the description of an AS", () => {
    expect(contexte.iptoasn.descriptionAs(64496)).toBe("EXEMPLE-HEBERGEUR");
    expect(contexte.iptoasn.descriptionAs(64511)).toBeNull();
  });

  it("reduces the SPF networks to their AS", () => {
    const c = coucheSpf(
      {
        statut: "lu",
        reseaux: [
          { reseau: "192.0.2.0/24", depuis: "mairie.example" },
          { reseau: "203.0.113.8/29", depuis: "spf.nuage.example" },
        ],
        inclus: ["spf.nuage.example"],
        nonEvalues: [],
        recherches: 1,
      },
      contexte,
    );
    expect(c).toEqual({
      statut: "lu",
      inclus: ["spf.nuage.example"],
      reseaux: [{ as: 64496 }, { as: 64501 }],
      reseauxTotal: 2,
      nonEvalues: 0,
    });
  });
});
