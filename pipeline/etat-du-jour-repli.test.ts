// The records of a day whose answers came from the fallback resolver (Quad9; docs/methode.md § 7, 0.4.1): the path is
// written on the record, and the control resolver, which is Quad9, is no second source for what Quad9 itself answered.
// A made-up collection, documentation names, addresses and AS numbers only (RFC 2606, RFC 5737, RFC 5398).
import { describe, expect, it } from "vitest";
import { collecter, POLITESSE } from "./collecte";
import { contexteEssai } from "./essai-contexte";
import { accordsDuJour, construireEtat } from "./etat-du-jour";
import type { ListeReference } from "./perimetre";
import { fragments } from "./publication";
import { ResolveurSimule } from "./resolveur-simule";
import { schemaDe, valider } from "./schemas";

const zoneDe = (nom: string) => nom.split(".").slice(-2).join(".");

const liste: ListeReference = {
  noms: new Map([
    [
      "www.ministere.example",
      {
        nom: "www.ministere.example",
        domaine: "ministere.example",
        provenances: ["dinum:2026-11-19"],
        types: ["Gouvernement"],
        organismes: [],
      },
    ],
  ]),
  domaines: new Map([
    [
      "ministere.example",
      {
        domaine: "ministere.example",
        noms: ["www.ministere.example"],
        nomWeb: "www.ministere.example",
        perimetre: "État",
        raisons: ["gouv.fr"],
        plateforme: false,
        organismes: [],
        ministeres: [],
      },
    ],
  ]),
  exclus: new Map(),
  ecartes: new Map(),
};

const zone = {
  "www.ministere.example": { A: [{ type: "A" as const, adresse: "192.0.2.10" }] },
  "ministere.example": {
    NS: [{ type: "NS" as const, cible: "ns1.nuage.example" }],
    SOA: [{ type: "SOA" as const, mname: "ns1.nuage.example", serial: 1 }],
    MX: [{ type: "MX" as const, preference: 10, hote: "mx.nuage.example" }],
    TXT: [{ type: "TXT" as const, spf: "v=spf1 ip4:203.0.113.0/24 -all" }],
  },
  "ns1.nuage.example": { A: [{ type: "A" as const, adresse: "203.0.113.53" }] },
  "mx.nuage.example": { A: [{ type: "A" as const, adresse: "203.0.113.25" }] },
};

/** The day's measurement, then the same with the web name's answer and the zone's marked as the fallback's. */
async function mesures() {
  let t = 0;
  const knot = await collecter(
    new Map([["www.ministere.example", "ministere.example"]]),
    new ResolveurSimule(zone, zoneDe),
    { ...POLITESSE, zoneDe, horloge: { maintenant: () => t, dormir: async (ms) => void (t += ms) } },
  );
  const nom = knot.noms.get("www.ministere.example");
  const z = knot.domaines.get("ministere.example");
  if (nom === undefined || z === undefined) throw new Error("mesure manquante");
  const quad9 = {
    ...knot,
    noms: new Map([["www.ministere.example", { ...nom, chemin: "quad9" as const }]]),
    domaines: new Map([["ministere.example", { ...z, chemin: "quad9" as const }]]),
  };
  return { knot, quad9, nom };
}

describe("the records of a day with answers of the fallback", () => {
  it("write the path « quad9 » on the name and on the zone, and nothing on the others (both pass their schemas)", async () => {
    const { knot, quad9 } = await mesures();
    const aucun = { noms: new Map(), mx: new Map<string, string[] | null>() };
    const normal = construireEtat(liste, knot, aucun, contexteEssai(), "t");
    expect(normal.noms.get("www.ministere.example")).not.toHaveProperty("chemin");
    expect(normal.domaines.get("ministere.example")?.zone).not.toHaveProperty("chemin");
    const repli = construireEtat(liste, quad9, aucun, contexteEssai(), "t");
    expect(repli.noms.get("www.ministere.example")).toMatchObject({ etat: "ok", chemin: "quad9" });
    expect(repli.domaines.get("ministere.example")?.zone).toMatchObject({ etat: "ok", chemin: "quad9" });
    for (const [chemin, texte] of [...fragments("noms", repli.noms), ...fragments("domaines", repli.domaines)]) {
      const schema = schemaDe(chemin);
      if (schema !== null) expect(valider(JSON.parse(texte), schema), chemin).toEqual([]);
    }
  });

  it("never take the control resolver for a second source of what that resolver answered itself", async () => {
    const { knot, quad9, nom } = await mesures();
    // Quad9 controls the web name and agrees.
    const controles = {
      noms: new Map([["www.ministere.example", { resolveur: "quad9", mesure: nom }]]),
      mx: new Map<string, string[] | null>(),
      jour: "2026-12-05",
    };
    const parKnot = construireEtat(liste, knot, controles, contexteEssai(), "t").noms.get("www.ministere.example");
    expect(parKnot).toMatchObject({ controle: { resolveur: "quad9", accord: true }, niveau: "confirmé" });
    const parQuad9 = construireEtat(liste, quad9, controles, contexteEssai(), "t").noms.get("www.ministere.example");
    expect(parQuad9).toMatchObject({ controle: null, niveau: "probable", chemin: "quad9" });
  });

  it("keep an earlier agreement of two resolvers while what serves the name is the same, and never renew its day", async () => {
    const { knot, quad9, nom } = await mesures();
    const controles1 = {
      noms: new Map([["www.ministere.example", { resolveur: "quad9", mesure: nom }]]),
      mx: new Map<string, string[] | null>(),
      jour: "2026-12-03",
    };
    const jour1 = construireEtat(liste, knot, controles1, contexteEssai(), "t");
    const reports = accordsDuJour(jour1, controles1, "2026-12-03");
    expect(reports.get("www.ministere.example")?.le).toBe("2026-12-03");
    // Two days later the name is answered by Quad9, which controls it too: the carried agreement holds, its day stays.
    const controles3 = { ...controles1, jour: "2026-12-05", reports };
    const jour3 = construireEtat(liste, quad9, controles3, contexteEssai(), "t");
    expect(jour3.noms.get("www.ministere.example")).toMatchObject({
      controle: { resolveur: "quad9", accord: true },
      niveau: "confirmé",
      chemin: "quad9",
    });
    expect(accordsDuJour(jour3, controles3, "2026-12-05").get("www.ministere.example")?.le).toBe("2026-12-03");
  });

  it("compare the mail exchangers of a zone with the control resolver's only when the zone is not its own answer", async () => {
    const { knot, quad9 } = await mesures();
    const autresMx = new Map<string, string[] | null>([["ministere.example", ["mx.autre.example"]]]);
    const controles = { noms: new Map(), mx: autresMx, jour: "2026-12-05" };
    // Another resolver saw other exchangers: a disagreement, shown.
    expect(
      construireEtat(liste, knot, controles, contexteEssai(), "t").domaines.get("ministere.example")?.messagerie.niveau,
    ).toBe("non déterminé");
    // The zone is Quad9's own answer: the same resolver is no witness against it.
    expect(
      construireEtat(liste, quad9, controles, contexteEssai(), "t").domaines.get("ministere.example")?.messagerie
        .niveau,
    ).not.toBe("non déterminé");
  });
});
