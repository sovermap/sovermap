// Tests of the publication: fragments, hysteresis, journal, circuit breaker and figures. Made-up records, documentation
// names and AS numbers only (RFC 2606, RFC 5398).
import { describe, expect, it } from "vitest";
import { siegeRetenu } from "./societes";
import {
  bilan,
  chiffres,
  type EnregistrementDomaine,
  type EnregistrementNom,
  type Etat,
  domaineAJour,
  fragments,
  historique,
  historiqueRelu,
  index,
  indexDemarches,
  jsonStable,
  joursDeChangement,
  journal,
  nomAJour,
  parLesPreuves,
  type Part,
  pourComparer,
  seau,
} from "./publication";
import { DOMAINE, NOM, valider } from "./schemas";

const nom = (n: string, domaine: string, societe: string, horsUE: boolean): EnregistrementNom => ({
  nom: n,
  domaine,
  provenances: ["dinum:2026-11-19"],
  types: [],
  etat: "ok",
  echec: null,
  cname: [],
  dnssec: false,
  familleEnEchec: null,
  reseaux: [{ as: horsUE ? 64501 : 64496, plage: null }],
  cdn: null,
  exploitants: [{ role: "hébergé par", societe, preuve: "AS64496", niveau: "confirmé", niveauSociete: "confirmé" }],
  categorie: horsUE ? "hors d'Europe" : "France",
  horsUE,
  niveau: "confirmé",
  controle: { resolveur: "quad9", accord: true },
});

const domaine = (d: string, perimetre: "État" | "hors État" = "État"): EnregistrementDomaine => ({
  domaine: d,
  nomWeb: `www.${d}`,
  perimetre,
  raisons: perimetre === "État" ? ["gouv.fr"] : [],
  plateforme: false,
  organismes: 0,
  ministeres: [],
  noms: 1,
  zone: { etat: "ok", echec: null, ns: [`ns1.${d}`], soa: `ns1.${d}`, ds: false, caa: [] },
  serveursDeNoms: { hotes: [], categorie: "France", horsUE: false, niveau: "probable" },
  messagerie: {
    etat: "aucun",
    mx: [],
    hotes: [],
    categorie: "non déterminé",
    horsUE: null,
    niveau: "non déterminé",
    spf: null,
  },
});

/** A state of `n` domains, the first `horsUE` of them served from outside the EU. */
function etat(n: number, horsUE: number): Etat {
  const noms = new Map<string, EnregistrementNom>();
  const domaines = new Map<string, EnregistrementDomaine>();
  for (let i = 0; i < n; i += 1) {
    const d = `d${i}.example`;
    domaines.set(d, domaine(d));
    noms.set(`www.${d}`, nom(`www.${d}`, d, i < horsUE ? "cloud-us" : "hebergeur-fr", i < horsUE));
  }
  return { noms, domaines };
}

describe("the fragments", () => {
  it("put each record in its own bucket for ever, sorted, with the folder's checksums", () => {
    const e = etat(300, 0);
    const f = fragments("noms", e.noms);
    const [haut, bas] = seau("www.d0.example").split("/");
    const fragment = JSON.parse(f.get(`noms/${haut}/${bas}.json`) ?? "{}") as { noms: EnregistrementNom[] };
    expect(fragment.noms.map((x) => x.nom)).toContain("www.d0.example");
    expect([...f.keys()].filter((k) => k.endsWith("sommes.json")).length).toBeGreaterThan(0);
    for (const [chemin, texte] of f) expect(Buffer.byteLength(texte), chemin).toBeLessThanOrEqual(8 * 1024);
    expect(fragments("noms", [...e.noms.entries()].reverse())).toEqual(f);
  });

  it("cut a heavy bucket into parts of 8 KB at most, the first one saying how many, all in the checksums", () => {
    const lourds = new Map(
      Array.from(
        { length: 6 },
        (_, i) => [`d${i}.example`, { domaine: `d${i}.example`, texte: "x".repeat(1800) }] as const,
      ),
    );
    const f = fragments("domaines", lourds, () => "00/00");
    expect([...f.keys()].filter((k) => k.startsWith("domaines/00/00")).sort()).toEqual([
      "domaines/00/00.1.json",
      "domaines/00/00.json",
    ]);
    for (const [chemin, texte] of f) expect(Buffer.byteLength(texte), chemin).toBeLessThanOrEqual(8 * 1024);
    expect(JSON.parse(f.get("domaines/00/00.json") ?? "{}").parties).toBe(2);
    expect(Object.keys(JSON.parse(f.get("domaines/00/sommes.json") ?? "{}"))).toEqual(["00.1.json", "00.json"]);
    const tous = [...f.entries()]
      .filter(([k]) => !k.endsWith("sommes.json"))
      .flatMap(([, texte]) =>
        (JSON.parse(texte) as { domaines: { domaine: string }[] }).domaines.map((d) => d.domaine),
      );
    expect(tous.sort()).toEqual([...lourds.keys()].sort());
  });

  it("write the same text whatever the order of the keys", () => {
    expect(jsonStable({ b: 1, a: { d: 2, c: 3 } })).toBe('{"a":{"c":3,"d":2},"b":1}');
  });
});

describe("a lasting failure (method 0.3.3)", () => {
  /** A copy of a state where the web name of d0.example fails, with a failure code. */
  const enEchec = (base: Etat, code: string): Etat => {
    const noms = new Map(base.noms);
    const web = noms.get("www.d0.example");
    if (web === undefined) throw new Error("www.d0.example manque");
    noms.set("www.d0.example", { ...web, etat: "echec", echec: { code, confirmePar: null } });
    return { noms, domaines: base.domaines };
  };

  it("keeps the published record of a failure that only changes its code from day to day", () => {
    const publie = enEchec(etat(10, 0), "SERVFAIL");
    const b = bilan(enEchec(etat(10, 0), "TIMEOUT"), enEchec(etat(10, 0), "TIMEOUT"), publie, false);
    expect(b.etat.noms.get("www.d0.example")?.echec?.code).toBe("SERVFAIL");
  });

  it("publishes a failure after two failing days, whatever their codes", () => {
    const publie = etat(10, 0);
    const b = bilan(enEchec(etat(10, 0), "TIMEOUT"), enEchec(etat(10, 0), "ZONE_MUETTE"), publie, false);
    expect(b.etat.noms.get("www.d0.example")?.etat).toBe("echec");
    expect(b.etat.noms.get("www.d0.example")?.echec?.code).toBe("TIMEOUT");
  });

  it("still publishes the end of a failure, and a failure that Quad9 now confirms", () => {
    const publie = enEchec(etat(10, 0), "SERVFAIL");
    const fin = bilan(etat(10, 0), etat(10, 0), publie, false);
    expect(fin.etat.noms.get("www.d0.example")?.etat).toBe("ok");
    const confirme = (e: Etat): Etat => {
      const noms = new Map(e.noms);
      const web = noms.get("www.d0.example");
      if (web?.echec) noms.set("www.d0.example", { ...web, echec: { ...web.echec, confirmePar: "quad9" } });
      return { noms, domaines: e.domaines };
    };
    const b = bilan(
      confirme(enEchec(etat(10, 0), "TIMEOUT")),
      confirme(enEchec(etat(10, 0), "TIMEOUT")),
      publie,
      false,
    );
    expect(b.etat.noms.get("www.d0.example")?.echec).toEqual({ code: "TIMEOUT", confirmePar: "quad9" });
  });

  it("leaves a zone's failure code out of the comparison too, and nothing else", () => {
    const d = etat(1, 0).domaines.get("d0.example");
    if (d === undefined) throw new Error("d0.example manque");
    const zone = { ...d, zone: { ...d.zone, etat: "echec", echec: { code: "SERVFAIL", confirmePar: null } } };
    expect(pourComparer(zone).zone.echec?.code).toBe("");
    expect(pourComparer(zone).zone.etat).toBe("echec");
    expect(pourComparer(d)).toBe(d);
  });
});

describe("the hysteresis, the journal and the circuit breaker", () => {
  it("publishes the initial state on the first day, without changes", () => {
    const b = bilan(etat(10, 2), null, null, false);
    expect(b.etatInitial).toBe(true);
    expect(b.changements).toEqual([]);
    expect(JSON.parse(journal("2026-11-21", b))).toEqual({
      date: "2026-11-21",
      etatInitial: true,
      reglesChangees: false,
      changements: [],
    });
  });

  it("confirms a change only when two collections in a row agree", () => {
    const publie = etat(10, 0);
    const un = etat(10, 1);
    // First day of the move: yesterday did not see it; nothing changes.
    const b1 = bilan(un, publie, publie, false);
    expect(b1.changements).toEqual([]);
    expect(b1.etat.noms.get("www.d0.example")?.horsUE).toBe(false);
    // Second day: today agrees with yesterday; the move is confirmed and enters the journal.
    const b2 = bilan(un, un, publie, false);
    expect(b2.etat.noms.get("www.d0.example")?.horsUE).toBe(true);
    expect(b2.changements).toEqual([
      {
        domaine: "d0.example",
        couche: "adresses",
        avant: "France|false|hebergeur-fr|",
        apres: "hors d'Europe|true|cloud-us|",
      },
    ]);
  });

  it("never journals a change of rules: the state is rebased on yesterday, classified with the new rules", () => {
    const publie = etat(10, 0);
    const nouvellesRegles = etat(10, 3);
    const b = bilan(nouvellesRegles, nouvellesRegles, publie, true);
    expect(b.reglesChangees).toBe(true);
    expect(b.changements).toEqual([]);
    expect(b.etat.noms.get("www.d0.example")?.horsUE).toBe(true);
  });

  it("journals, on a day of new rules, the certain moves only: other networks and other companies, two days running", () => {
    const publie = etat(10, 0);
    const demenage = etat(10, 3);
    const b = bilan(demenage, demenage, publie, true, true);
    expect(b.certainsSeulement).toBe(true);
    expect(b.changements.map((c) => [c.domaine, c.couche])).toEqual([
      ["d0.example", "adresses"],
      ["d1.example", "adresses"],
      ["d2.example", "adresses"],
    ]);
    expect(JSON.parse(journal("2026-11-22", b)).certainsSeulement).toBe(true);
    // Today's table gives the old network to the new company: only its name changed, nothing moved.
    const memeSocieteNommee = bilan(demenage, demenage, publie, true, true, (as) => (as === 64496 ? "cloud-us" : undefined));
    expect(memeSocieteNommee.changements).toEqual([]);
    // New rules and the cache lost: nothing is journalled, the rules' effect would be in it.
    expect(bilan(demenage, null, publie, true, true).changements).toEqual([]);
    // Seen today only: yesterday still said the published hosting.
    expect(bilan(demenage, publie, publie, true, true).changements).toEqual([]);
    // Another network table: nothing is compared, and the day's file does not say it was.
    const autreTable = bilan(demenage, demenage, publie, true);
    expect(autreTable.certainsSeulement).toBe(false);
    expect(autreTable.changements).toEqual([]);
    expect(JSON.parse(journal("2026-11-22", autreTable))).not.toHaveProperty("certainsSeulement");
  });

  it("never takes a new name of the rules for a move: a shared network or a shared company keeps it out", () => {
    const publie = etat(1, 0);
    const changer = (champs: Partial<EnregistrementNom>): Etat => {
      const e = etat(1, 1);
      const web = e.noms.get("www.d0.example");
      if (web === undefined) throw new Error("www.d0.example manque");
      e.noms.set("www.d0.example", { ...web, ...champs });
      return e;
    };
    // The companies are renamed by the rules, the networks are the same.
    const memeReseau = changer({ reseaux: [{ as: 64496, plage: null }] });
    expect(bilan(memeReseau, memeReseau, publie, true, true).changements).toEqual([]);
    // A new network joins the old one.
    const enPlus = changer({
      reseaux: [
        { as: 64496, plage: null },
        { as: 64501, plage: null },
      ],
    });
    expect(bilan(enPlus, enPlus, publie, true, true).changements).toEqual([]);
    // Other networks, the same company.
    const memeSociete = changer({
      exploitants: [
        {
          role: "hébergé par",
          societe: "hebergeur-fr",
          preuve: "AS64501",
          niveau: "confirmé",
          niveauSociete: "confirmé",
        },
      ],
    });
    expect(bilan(memeSociete, memeSociete, publie, true, true).changements).toEqual([]);
    // A name that no longer answers says nothing about a move.
    const muet = changer({ etat: "echec", echec: { code: "SERVFAIL", confirmePar: null } });
    expect(bilan(muet, muet, publie, true, true).changements).toEqual([]);
  });

  it("measures the share of domains whose hosting changed between yesterday and today", () => {
    const b = bilan(etat(100, 3), etat(100, 0), etat(100, 0), false);
    expect(b.disjoncteur).toEqual({ compares: 100, changes: 3, part: 0.03 });
  });

  it("compares layer by layer: a layer that fails on either day is not a change", () => {
    const hier = etat(100, 0);
    const jour = etat(100, 0);
    // Today, the zones of 5 domains fail: their name servers' layer is undetermined, their addresses are compared.
    for (let i = 0; i < 5; i += 1) {
      const d = jour.domaines.get(`d${i}.example`) as EnregistrementDomaine;
      jour.domaines.set(d.domaine, {
        ...d,
        zone: { ...d.zone, etat: "echec", echec: { code: "SERVFAIL", confirmePar: null } },
      });
    }
    expect(bilan(jour, hier, hier, false).disjoncteur).toEqual({ compares: 100, changes: 0, part: 0 });
  });

  it("never compares a layer one of the two days did not determine (a host measured on one family)", () => {
    const hier = etat(10, 0);
    const aujourdhui = etat(10, 0);
    // d0's name servers: a host measured on one family today, its layer « non déterminé ».
    const d = aujourdhui.domaines.get("d0.example") as EnregistrementDomaine;
    aujourdhui.domaines.set(d.domaine, {
      ...d,
      serveursDeNoms: { hotes: [], categorie: "non déterminé", horsUE: null, niveau: "non déterminé" },
    });
    const b = bilan(aujourdhui, hier, hier, false);
    // Its other layer (the addresses) is still compared, and nothing changed: no change, nothing in the journal.
    expect(b.disjoncteur).toEqual({ compares: 10, changes: 0, part: 0 });
    expect(b.changements).toEqual([]);
  });

  it("files a domain under the farther of its serving company's seat and its parent's", () => {
    // d0 is served by an American subsidiary of a French group, d1 by a French subsidiary of an American group: each
    // thread goes to the farther seat. d2's company has no established parent: no thread at all.
    const e = etat(3, 0);
    for (const [i, societe] of ["filiale-us", "filiale-fr", "relais-il"].entries()) {
      const n = e.noms.get(`www.d${i}.example`) as EnregistrementNom;
      e.noms.set(n.nom, { ...n, exploitants: n.exploitants.map((x) => ({ ...x, societe })) });
    }
    const fichiers = index(e, {
      as: new Map(),
      societes: new Map([
        [
          "filiale-us",
          {
            nom: "Filiale, Inc.",
            pays: "US",
            mere: "groupe-fr",
            paysMere: "FR",
            paysRetenu: siegeRetenu("US", "FR").pays,
            categorie: "hors d'Europe",
            maillons: [],
            controle: null,
          },
        ],
        [
          "filiale-fr",
          {
            nom: "Filiale SAS",
            pays: "FR",
            mere: "groupe-us",
            paysMere: "US",
            paysRetenu: siegeRetenu("FR", "US").pays,
            categorie: "hors d'Europe",
            maillons: [],
            controle: null,
          },
        ],
        [
          "relais-il",
          {
            nom: "Relais Ltd",
            pays: "IL",
            mere: null,
            paysMere: null,
            paysRetenu: siegeRetenu("IL", null).pays,
            categorie: "hors d'Europe",
            maillons: [],
            controle: null,
          },
        ],
      ]),
      organismes: new Map(),
      organismesDe: new Map(),
    });
    expect(JSON.parse(fichiers.get("index/pays.json") ?? "{}")).toEqual({ US: { domaines: 2, domainesEtat: 2 } });
  });

  it("compares a layer whose category is not determined but which depends on a seat outside the EU (rule C2-4)", () => {
    const hier = etat(10, 0);
    // Yesterday, d0 was served by a British company whose parent is unknown: outside the EU by its own seat, but its
    // farther seat, so its category, is not known (classer gives « non déterminé » with horsUE true).
    const n = hier.noms.get("www.d0.example") as EnregistrementNom;
    hier.noms.set(n.nom, {
      ...n,
      exploitants: n.exploitants.map((e) => ({ ...e, societe: "societe-gb" })),
      categorie: "non déterminé",
      horsUE: true,
      niveau: "probable",
    });
    // Today, a French host serves it: that move is a change, counted by the circuit breaker.
    expect(bilan(etat(10, 0), hier, hier, false).disjoncteur).toEqual({ compares: 10, changes: 1, part: 0.1 });
  });

  it("reads a record published before schema 3 with each exploitant's level as its own seat's (never higher)", () => {
    // A record of schema 2: no niveauSociete. Kept as published on a day of failed layers or of new rules without
    // yesterday's cache, it must still be valid in today's schema, or that day would stay red.
    const ancien = { role: "hébergé par", societe: "cloud-us", preuve: "AS64496", niveau: "confirmé" as const };
    const n = { ...nom("www.d0.example", "d0.example", "cloud-us", true), exploitants: [ancien] } as EnregistrementNom;
    expect(valider(n, NOM).length).toBeGreaterThan(0);
    const lu = nomAJour(n);
    expect(lu.exploitants[0]?.niveauSociete).toBe(lu.exploitants[0]?.niveau);
    expect(valider(lu, NOM)).toEqual([]);
    const d = domaine("d0.example");
    const hote = {
      hote: "ns1.d0.example",
      etat: "ok" as const,
      as: [64496],
      exploitants: [ancien],
      categorie: "France" as const,
      horsUE: false,
      niveau: "probable" as const,
    };
    const ancienDomaine = { ...d, serveursDeNoms: { ...d.serveursDeNoms, hotes: [hote] } } as EnregistrementDomaine;
    expect(domaineAJour(ancienDomaine).serveursDeNoms.hotes[0]?.exploitants[0]?.niveauSociete).toBe("confirmé");
    expect(valider(domaineAJour(ancienDomaine), DOMAINE)).toEqual([]);
  });

  it("never compares a reduced record, and never publishes it in place of the published one", () => {
    const publie = etat(10, 0);
    const reduire = (e: Etat) => {
      const d = e.domaines.get("d0.example") as EnregistrementDomaine;
      const n = e.noms.get("www.d0.example") as EnregistrementNom;
      e.domaines.set(d.domaine, { ...d, reduit: true });
      e.noms.set(n.nom, {
        ...n,
        exploitants: [],
        categorie: "non déterminé",
        horsUE: null,
        niveau: "non déterminé",
        reduit: true,
      });
      return e;
    };
    // Two days in a row reduced: the published records stay, no change enters the journal, the breaker sees nothing.
    const b = bilan(reduire(etat(10, 0)), reduire(etat(10, 0)), publie, false);
    expect(b.etat.noms.get("www.d0.example")).toEqual(publie.noms.get("www.d0.example"));
    expect(b.etat.domaines.get("d0.example")).toEqual(publie.domaines.get("d0.example"));
    expect(b.changements).toEqual([]);
    expect(b.disjoncteur).toEqual({ compares: 9, changes: 0, part: 0 });
    // On a day of new rules, the base is yesterday reclassified: a record of yesterday that was reduced is replaced by
    // today's (the new rules), never by the published one (the old rules), and nothing enters the journal.
    const nouvelles = etat(10, 1);
    const regles = bilan(nouvelles, reduire(etat(10, 0)), publie, true);
    expect(regles.etat.noms.get("www.d0.example")).toEqual(nouvelles.noms.get("www.d0.example"));
    expect(regles.changements).toEqual([]);
  });
});

describe("the figures", () => {
  it("say « at least » the confirmed share, over the « État » domains that answer, published with the reference to cite", () => {
    const e = etat(10, 2);
    e.domaines.set("autre.example", domaine("autre.example", "hors État"));
    e.noms.set("www.autre.example", nom("www.autre.example", "autre.example", "cloud-us", true));
    const c = chiffres(e, "0.2", "2026-12-01", true) as {
      statut: string;
      citer: string;
      chiffreTitre: { domaines: number; auMoinsPourcent: number };
    };
    expect(c.statut).toBe("publie");
    expect(c.citer).toBe("Sovermap, état publié du 2026-12-01, https://sovermap.com/donnees, Licence Ouverte 2.0.");
    expect(c).not.toHaveProperty("avertissement");
    expect(c.chiffreTitre).toMatchObject({ domaines: 10, auMoinsPourcent: 20 });
    // Until the door of the site opens (pipeline/citer.ts): « en préparation », with its warning, and no reference.
    const avant = chiffres(e, "0.2", "2026-12-01", false);
    expect(avant).toMatchObject({
      statut: "preparation",
      avertissement: "En préparation : provisoire, à ne pas citer avant l'ouverture du site.",
    });
    expect(avant).not.toHaveProperty("citer");
  });

  it("reads « every host silent » from the layer's reason, not from its list of hosts, which may be cut (D.2)", () => {
    const e = etat(4, 0);
    const hote = (etatHote: "ok" | "echec") =>
      ({
        hote: "ns1.x.example",
        etat: etatHote,
        as: [],
        exploitants: [],
        categorie: "non déterminé",
        horsUE: null,
        niveau: "non déterminé",
      }) as never;
    const indetermine = { categorie: "non déterminé" as const, horsUE: null, niveau: "non déterminé" as const };
    const dom = (d: string) => e.domaines.get(d) as EnregistrementDomaine;
    // d0: the reason says every host was silent, whatever the list shows (it was cut): out of the figures.
    e.domaines.set("d0.example", {
      ...dom("d0.example"),
      serveursDeNoms: { hotes: [hote("ok")], ...indetermine, raison: "hotes-muets" },
    });
    // d1: the first hosts, the only ones kept, are silent, but a later one answered: the reason is its own, it stays in.
    e.domaines.set("d1.example", {
      ...dom("d1.example"),
      serveursDeNoms: { hotes: [hote("echec"), hote("echec")], ...indetermine, raison: "exploitant-inconnu" },
    });
    // d2: no reason (a record before the method 0.4) and every host silent in its list: out, as before.
    e.domaines.set("d2.example", { ...dom("d2.example"), serveursDeNoms: { hotes: [hote("echec")], ...indetermine } });
    // d3: a layer with a verdict, no reason (determined), whose bounded list shows only silent hosts: it answered.
    e.domaines.set("d3.example", {
      ...dom("d3.example"),
      serveursDeNoms: { hotes: [hote("echec")], categorie: "France", horsUE: false, niveau: "confirmé" },
    });
    const c = chiffres(e, "0.4", "2026-12-04", true) as {
      serveursDeNoms: { domaines: number; neRepondentPas: number };
    };
    expect(c.serveursDeNoms).toMatchObject({ domaines: 2, neRepondentPas: 2 });
  });

  it("counts apart the domains whose company is known and whose parent was not found, in every layer (D.2)", () => {
    const e = etat(4, 0);
    const indetermine = (
      n: EnregistrementNom,
      raison: "mere-non-trouvee" | "exploitant-inconnu",
    ): EnregistrementNom => ({
      ...n,
      categorie: "non déterminé",
      horsUE: null,
      niveau: "non déterminé",
      raison,
    });
    const nomDe = (d: string) => e.noms.get("www." + d) as EnregistrementNom;
    e.noms.set("www.d0.example", indetermine(nomDe("d0.example"), "mere-non-trouvee"));
    e.noms.set("www.d1.example", indetermine(nomDe("d1.example"), "mere-non-trouvee"));
    e.noms.set("www.d2.example", indetermine(nomDe("d2.example"), "exploitant-inconnu"));
    const d0 = e.domaines.get("d0.example") as EnregistrementDomaine;
    e.domaines.set("d0.example", {
      ...d0,
      serveursDeNoms: {
        ...d0.serveursDeNoms,
        categorie: "non déterminé",
        horsUE: null,
        niveau: "non déterminé",
        raison: "mere-non-trouvee",
      },
    });
    const c = chiffres(e, "0.4", "2026-12-04", true) as {
      chiffreTitre: {
        domaines: number;
        nonDetermine: number;
        mereNonTrouvee: number;
        mereNonTrouveePourcent: number;
        nonDeterminePourcent: number;
      };
      serveursDeNoms: { nonDetermine: number; mereNonTrouvee: number };
    };
    // Two domains of four: parent not found; one: network without a company; the sum is the old « undetermined » count.
    expect(c.chiffreTitre).toMatchObject({
      domaines: 4,
      nonDetermine: 1,
      mereNonTrouvee: 2,
      mereNonTrouveePourcent: 50,
      nonDeterminePourcent: 25,
    });
    expect(c.serveursDeNoms).toMatchObject({ nonDetermine: 0, mereNonTrouvee: 1 });
  });

  it("counts apart the domains whose name servers (or mail hosts) all stay silent, out of the denominator (D.2)", () => {
    const e = etat(4, 0);
    const hote = (nomHote: string, etatHote: "ok" | "echec") =>
      ({
        hote: nomHote,
        etat: etatHote,
        as: [],
        exploitants: [],
        categorie: "non déterminé",
        horsUE: null,
        niveau: "non déterminé",
      }) as never;
    const indetermine = { categorie: "non déterminé" as const, horsUE: null, niveau: "non déterminé" as const };
    const [d0, d1, d2, d3] = ["d0.example", "d1.example", "d2.example", "d3.example"].map((d) => e.domaines.get(d));
    // d0: its two name servers are silent: out of the figures, counted apart. d1: one silent, one answered (undetermined
    // here: it stays in). d2: no host at all: it stays in, undetermined, as before. d3: the answering hosts, France.
    e.domaines.set("d0.example", {
      ...d0!,
      serveursDeNoms: { hotes: [hote("ns1.d0.example", "echec"), hote("ns2.d0.example", "echec")], ...indetermine },
      messagerie: { ...d0!.messagerie, etat: "ok", hotes: [hote("mx.d0.example", "echec")], ...indetermine },
    });
    e.domaines.set("d1.example", {
      ...d1!,
      serveursDeNoms: { hotes: [hote("ns1.d1.example", "echec"), hote("ns2.d1.example", "ok")], ...indetermine },
    });
    e.domaines.set("d2.example", { ...d2!, serveursDeNoms: { hotes: [], ...indetermine } });
    e.domaines.set("d3.example", d3!);
    const c = chiffres(e, "0.4", "2026-12-04", true) as {
      serveursDeNoms: { domaines: number; nonDetermine: number; neRepondentPas: number };
      messagerie: { domaines: number; neRepondentPas: number };
      chiffreTitre: { neRepondentPas: number };
    };
    expect(c.serveursDeNoms).toMatchObject({ domaines: 3, nonDetermine: 2, neRepondentPas: 1 });
    // The mail figure: only d0 has an « ok » mail layer, and all its hosts are silent: apart, none in the figure.
    expect(c.messagerie).toMatchObject({ domaines: 0, neRepondentPas: 1 });
    // Every web name of the test answers: none apart in the headline.
    expect(c.chiffreTitre.neRepondentPas).toBe(0);
  });
});

describe("the sites that the proofs alone take into the headline figure, or out of it", () => {
  /** A copy of a state, the web name of d<i>.example changed. */
  const avec = (base: Etat, i: number, plus: Partial<EnregistrementNom>): Etat => {
    const cle = `www.d${i}.example`;
    const web = base.noms.get(cle);
    if (web === undefined) throw new Error(`${cle} manque`);
    return { ...base, noms: new Map([...base.noms, [cle, { ...web, ...plus }]]) };
  };
  const probables = (base: Etat, ...rangs: number[]) =>
    rangs.reduce((e, i) => avec(e, i, { niveau: "probable" }), base);
  /** Ten sites of the State, the first five at a company outside the EU, all confirmed. */
  const base = etat(10, 5);
  const ailleurs = {
    ...base,
    domaines: new Map([...base.domaines, ["d0.example", domaine("d0.example", "hors État")]]),
  };

  it("are those whose level changed on the same answers, whatever the name the tables give to the company", () => {
    expect(parLesPreuves(probables(base, 0, 1, 2), probables(base, 3), [])).toEqual({ gagnes: 3, perdus: 1 });
    expect(parLesPreuves(base, base, [])).toEqual({ gagnes: 0, perdus: 0 });
    const exploitants: EnregistrementNom["exploitants"] = [
      { role: "diffusé par", societe: "autre-cle", preuve: "AS64501", niveau: "confirmé", niveauSociete: "confirmé" },
    ];
    expect(parLesPreuves(probables(base, 0), avec(base, 0, { exploitants }), [])).toEqual({ gagnes: 1, perdus: 0 });
  });

  it("are never a site whose answers, seat or place in the list changed", () => {
    const avant = probables(base, 0);
    const sans0 = { ...avant, domaines: new Map([...avant.domaines].filter(([d]) => d !== "d0.example")) };
    const autreNom = {
      ...avant,
      domaines: new Map([...avant.domaines, ["d0.example", { ...domaine("d0.example"), nomWeb: "www.d1.example" }]]),
    };
    for (const [cas, a, b] of [
      ["another network", avant, avec(base, 0, { reseaux: [{ as: 64502, plage: null }] })],
      ["a network more", avant, avec(base, 0, { reseaux: [64501, 64502].map((as) => ({ as, plage: null })) })],
      ["another alias", avant, avec(base, 0, { cname: ["www.d0.cdn.example"] })],
      ["a control that answers now", avec(avant, 0, { controle: null }), base],
      ["a site that was down", avec(avant, 0, { etat: "echec", horsUE: null, niveau: "non déterminé" }), base],
      ["a company sold outside the EU", avec(base, 0, { horsUE: false, categorie: "France" }), base],
      ["a site that enters the list", sans0, base],
      ["a site that leaves the State's list", avant, ailleurs],
      ["another web name", autreNom, base],
    ] as const)
      expect(parLesPreuves(a, b, []), cas).toEqual({ gagnes: 0, perdus: 0 });
  });

  it("are told apart from the real move and the end of a failure that a day of new rules publishes with them", () => {
    // Published with the old rules: 0 and 1 are only probable, 2 is down, 6 is in France. Read yesterday and today with the
    // new ones, 0 and 1 are confirmed; 2 answers again, and 6 has moved to a company outside the EU.
    const publie = avec(probables(base, 0, 1), 2, { etat: "echec", horsUE: null, niveau: "non déterminé" });
    const jour = avec(base, 6, nom("www.d6.example", "d6.example", "cloud-us", true));
    const b = bilan(jour, jour, publie, true);
    const comptes = [publie, b.etat].map(
      (e) => (chiffres(e, "0.7", "2026-12-24", false)["chiffreTitre"] as Part).horsUEConfirme,
    );
    expect(comptes).toEqual([2, 6]);
    expect(b.preuves).toEqual({ gagnes: 2, perdus: 0 });
  });

  it("are counted on an ordinary day too, but for a site that the day's journal says has moved", () => {
    // A relay's list read for the first time confirms 0 and 1; 1 has passed to another company's relay on the same network.
    const exploitants: EnregistrementNom["exploitants"] = [
      { role: "diffusé par", societe: "relais-us", preuve: "AS64501", niveau: "confirmé", niveauSociete: "confirmé" },
    ];
    const jour = avec(base, 1, { exploitants });
    const b = bilan(jour, jour, probables(base, 0, 1), false);
    expect(b.reglesChangees).toBe(false);
    expect(b.changements.map((c) => [c.domaine, c.couche])).toEqual([["d1.example", "adresses"]]);
    expect(b.preuves).toEqual({ gagnes: 1, perdus: 0 });
    // A day where nothing moved counts nothing; the first day ever published has nothing to count from.
    expect(bilan(base, base, base, false).preuves).toEqual({ gagnes: 0, perdus: 0 });
    expect(bilan(base, null, null, false).preuves).toBeNull();
  });
});

describe("the indexes", () => {
  it("counts a country only for an established seat of an ultimate parent, and names each company's owners", () => {
    const e = etat(3, 1);
    // A third company whose parent is not established: never counted in its own country.
    const web = e.noms.get("www.d2.example");
    if (web === undefined) throw new Error("état d'essai incomplet");
    e.noms.set("www.d2.example", {
      ...web,
      exploitants: [{ ...web.exploitants[0], societe: "filiale-inconnue" } as EnregistrementNom["exploitants"][number]],
    });
    const societe = (nom: string, pays: string, mere: string | null, paysMere: string | null) => ({
      nom,
      pays,
      mere,
      paysMere,
      // The retained seat and its category (method 0.3): the parent's here, or none when the parent is unknown.
      paysRetenu: siegeRetenu(pays, paysMere).pays,
      categorie: siegeRetenu(pays, paysMere).categorie,
      maillons: mere === null || mere === nom ? [] : [{ cle: mere, nom: "Groupe Exemple, Inc.", pays: paysMere ?? "" }],
      controle: null,
    });
    const fichiers = index(e, {
      as: new Map(),
      societes: new Map([
        ["cloud-us", societe("Cloud Exemple Europe", "IE", "groupe-us", "US")],
        ["hebergeur-fr", societe("Hébergeur Exemple", "FR", "hebergeur-fr", "FR")],
        ["filiale-inconnue", societe("Filiale Exemple", "NL", null, null)],
      ]),
      organismes: new Map(),
      organismesDe: new Map(),
    });
    expect(JSON.parse(fichiers.get("index/pays.json") ?? "{}")).toEqual({
      FR: { domaines: 1, domainesEtat: 1 },
      US: { domaines: 1, domainesEtat: 1 },
    });
    const exploitants = JSON.parse(fichiers.get("index/exploitants.json") ?? "{}") as Record<
      string,
      { maillons: unknown[] }
    >;
    expect(exploitants["cloud-us"]?.maillons).toEqual([{ cle: "groupe-us", nom: "Groupe Exemple, Inc.", pays: "US" }]);
    expect(exploitants["filiale-inconnue"]?.maillons).toEqual([]);
    // Every registered domain, sorted, with 1 for the « État » perimeter (the site's search).
    expect(JSON.parse(fichiers.get("index/domaines.json") ?? "{}")).toEqual({
      domaines: [
        ["d0.example", 1],
        ["d1.example", 1],
        ["d2.example", 1],
      ],
    });
  });
});

describe("the day of each domain's last change (D.7)", () => {
  it("is today for a new or changed domain, otherwise yesterday's, and the day of yesterday's state the first time", () => {
    const hier = etat(4, 1);
    const aujourdhui = etat(5, 1);
    aujourdhui.domaines.set("d1.example", { ...domaine("d1.example"), noms: 3 });
    const web = aujourdhui.noms.get("www.d2.example");
    if (web !== undefined) aujourdhui.noms.set("www.d2.example", { ...web, dnssec: true });
    const indexHier = {
      domaines: [
        ["d0.example", 1, "2026-11-20"],
        ["d1.example", 1, "2026-11-20"],
        ["d2.example", 1],
        ["d3.example", 1],
      ],
    };
    expect(Object.fromEntries(joursDeChangement(aujourdhui, hier, "2026-11-22", indexHier, "2026-11-21"))).toEqual({
      "d0.example": "2026-11-20",
      "d1.example": "2026-11-22",
      "d2.example": "2026-11-22",
      "d3.example": "2026-11-21",
      "d4.example": "2026-11-22",
    });
    expect(joursDeChangement(aujourdhui, null, "2026-11-22", null, null).get("d0.example")).toBe("2026-11-22");
  });

  it("is published as the third value of each domain's line, when it is known", () => {
    const fichiers = index(etat(2, 0), {
      as: new Map(),
      societes: new Map(),
      organismes: new Map(),
      organismesDe: new Map(),
      jours: new Map([["d0.example", "2026-11-20"]]),
    });
    expect(JSON.parse(fichiers.get("index/domaines.json") ?? "{}")).toEqual({
      domaines: [
        ["d0.example", 1, "2026-11-20"],
        ["d1.example", 1],
      ],
    });
  });
});

describe("the figures' history", () => {
  const figures = (pourcent: number) => ({
    statut: "preparation",
    methode: "0.2.1",
    chiffreTitre: { perimetre: "État", auMoinsPourcent: pourcent, domaines: 1000 },
    messagerie: { perimetre: "État", auMoinsPourcent: 0.3, domaines: 900 },
  });
  const lire = (texte: string) => JSON.parse(texte) as { jours: Record<string, unknown>[] };

  it("tells a published history that reads again from one that does not (the collection holds the day then)", () => {
    expect(historiqueRelu(lire(historique(null, "2026-11-22", "0.2.3", false, figures(4.9), null)))).toBe(true);
    expect(historiqueRelu(null)).toBe(false);
    expect(historiqueRelu("pas un objet")).toBe(false);
    expect(historiqueRelu({ jours: [{ date: "pas une date" }] })).toBe(false);
    // Only in full: one unreadable day, or none at all, holds the day.
    const jour = { date: "2026-11-21", methode: "0.2.1", reglesChangees: false };
    expect(historiqueRelu({ jours: [jour, { date: "pas une date" }] })).toBe(false);
    expect(historiqueRelu({ jours: [] })).toBe(false);
    // A history frozen in the format published since 22/11/2026: if the reading ever asks for more, the CI says so
    // before the guard turns red on the day after a merge.
    expect(
      historiqueRelu({
        jours: [
          {
            ...jour,
            chiffreTitre: { perimetre: "État", auMoinsPourcent: 5.3, domaines: 1424, nonDeterminePourcent: 41.4 },
            messagerie: { perimetre: "État", auMoinsPourcent: 0.3, domaines: 1218 },
          },
          { date: "2026-11-22", methode: "0.2.3", reglesChangees: true },
        ],
      }),
    ).toBe(true);
  });

  it("starts from the day before, taken from the published figures, so that two days show from the first run", () => {
    const h = lire(
      historique(
        { historique: null, chiffres: figures(5.3), etat: { date: "2026-11-21", journal: { reglesChangees: false } } },
        "2026-11-22",
        "0.2.2",
        true,
        figures(5.1),
        null,
      ),
    );
    expect(h.jours.map((j) => [j["date"], j["methode"], j["reglesChangees"]])).toEqual([
      ["2026-11-21", "0.2.1", false],
      ["2026-11-22", "0.2.2", true],
    ]);
    expect(h.jours[1]?.["chiffreTitre"]).toEqual({ perimetre: "État", auMoinsPourcent: 5.1, domaines: 1000 });
  });

  it("keeps, for each day, the sites that the proofs alone moved", () => {
    const preuves = { gagnes: 21, perdus: 2 };
    const publie = { historique: null, chiffres: figures(5.3), etat: { date: "2026-11-21", journal: {} } };
    const premier = lire(historique(publie, "2026-11-22", "0.2.2", true, figures(7.1), preuves));
    expect(premier.jours.map((j) => j["parLesPreuves"])).toEqual([undefined, preuves]);
    // The next day's run reads it back and keeps it; a day that does not count them has none, and a broken one is left out.
    const suivant = lire(
      historique({ historique: premier, chiffres: null, etat: null }, "2026-11-23", "0.2.2", false, figures(7.1), null),
    );
    expect(suivant.jours.map((j) => j["parLesPreuves"])).toEqual([undefined, preuves, undefined]);
    for (const casse of [{ gagnes: 21 }, { gagnes: -1, perdus: 0 }, { gagnes: 1.5, perdus: 0 }, "21"]) {
      const lu = { jours: [{ date: "2026-11-22", methode: "0.2.2", reglesChangees: true, parLesPreuves: casse }] };
      const h = lire(
        historique({ historique: lu, chiffres: null, etat: null }, "2026-11-23", "0.2.2", false, {}, null),
      );
      expect(h.jours.map((j) => "parLesPreuves" in j)).toEqual([false, false]);
    }
  });

  it("adds a day to the published history, replaces the same day run again, keeps the date order, drops what is not a day", () => {
    const publie = {
      historique: {
        jours: [
          { date: "2026-11-22", methode: "0.2.2", reglesChangees: true, chiffreTitre: { auMoinsPourcent: 5.1 } },
          { date: "2026-11-21", methode: "0.2.1", reglesChangees: false },
          { date: "hier", methode: "x", reglesChangees: false },
        ],
      },
      chiffres: null,
      etat: null,
    };
    const h = lire(historique(publie, "2026-11-22", "0.2.3", false, figures(4.9), null));
    expect(h.jours.map((j) => [j["date"], j["methode"]])).toEqual([
      ["2026-11-21", "0.2.1"],
      ["2026-11-22", "0.2.3"],
    ]);
    expect(lire(historique(null, "2026-11-23", "0.2.3", false, figures(4.9), null)).jours).toHaveLength(1);
  });
});

describe("the index of the démarches (C.8, D.2)", () => {
  it("gives each démarche what the edition says of it and, when its address was measured, what serves it", () => {
    const e: Etat = {
      noms: new Map([["www.service.example", nom("www.service.example", "service.example", "hebergeur-fr", false)]]),
      domaines: new Map(),
    };
    const demarche = (id: string, hote: string | null) => ({
      id,
      nom: `Démarche ${id}`,
      perimetre: "Ministère de l’Exemple",
      administration: null,
      volumeTotal: 100,
      volumeEnLigne: null,
      hote,
      domaine: hote === null ? null : hote.split(".").slice(-2).join("."),
    });
    const lu = JSON.parse(
      indexDemarches(e, {
        edition: 15,
        periode: "octobre 2026",
        publiee: "2026-10-20",
        demarches: [
          demarche("115", null),
          demarche("1764", "www.service.example"),
          demarche("2000", "x.autre.example"),
          demarche("2001", "recette.service.example"),
        ],
      }),
    ) as { source: unknown; demarches: { id: string; hote: unknown; domaine: unknown; mesure: unknown }[] };
    expect(lu.source).toEqual({ fiche: 55, edition: 15, periode: "octobre 2026", publiee: "2026-10-20" });
    expect(lu.demarches.map((d) => d.id)).toEqual(["115", "1764", "2000", "2001"]);
    expect(lu.demarches[0]?.mesure).toBeNull();
    // An address the method calls internal or technical (a test environment) is never published (methode § 3).
    expect(lu.demarches[3]).toMatchObject({ hote: null, domaine: null, mesure: null });
    // The day's list decides, with its own rules: a name it set aside is never
    // published, one it kept is (a site the SIG lists, a suspended fourth rule).
    const avecListe = (ecartes: string[]) =>
      (
        JSON.parse(
          indexDemarches(
            e,
            {
              edition: 15,
              periode: "octobre 2026",
              publiee: "2026-10-20",
              demarches: [demarche("1764", "www.service.example"), demarche("2001", "recette.service.example")],
            },
            new Set(ecartes),
          ),
        ) as { demarches: { hote: unknown }[] }
      ).demarches.map((d) => d.hote);
    expect(avecListe(["www.service.example"])).toEqual([null, "recette.service.example"]);
    expect(avecListe([])).toEqual(["www.service.example", "recette.service.example"]);
    expect(lu.demarches[1]?.mesure).toEqual({
      etat: "ok",
      categorie: "France",
      horsUE: false,
      niveau: "confirmé",
      societes: ["hebergeur-fr"],
      cdn: null,
      partiel: false,
    });
    // An address the day's list does not hold (set aside by a rule, or no record that day): nothing measured.
    expect(lu.demarches[2]?.mesure).toBeNull();
    // A whole entry, each field with its own value: none renamed, dropped or added.
    const reduit = { ...nom("www.cdn.example", "cdn.example", "cdn-us", true), reduit: true as const };
    const entiere = JSON.parse(
      indexDemarches(
        {
          noms: new Map([["www.cdn.example", { ...reduit, cdn: { id: "cloudflare", methode: "cname" } }]]),
          domaines: new Map(),
        },
        {
          edition: 16,
          periode: "janvier 2027",
          publiee: "2027-01-20",
          demarches: [
            {
              id: "42",
              nom: "Une démarche",
              perimetre: "Un ministère",
              administration: "UNE ADMINISTRATION",
              volumeTotal: 7,
              volumeEnLigne: 5,
              hote: "www.cdn.example",
              domaine: "cdn.example",
            },
          ],
        },
      ),
    ) as { demarches: unknown[] };
    expect(entiere.demarches).toEqual([
      {
        id: "42",
        nom: "Une démarche",
        perimetre: "Un ministère",
        administration: "UNE ADMINISTRATION",
        volumeTotal: 7,
        volumeEnLigne: 5,
        hote: "www.cdn.example",
        domaine: "cdn.example",
        mesure: {
          etat: "ok",
          categorie: "hors d'Europe",
          horsUE: true,
          niveau: "confirmé",
          societes: ["cdn-us"],
          cdn: "cloudflare",
          partiel: true,
        },
      },
    ]);
    // Written only when the démarches are given.
    expect(
      index(e, { as: new Map(), societes: new Map(), organismes: new Map(), organismesDe: new Map() }).has(
        "index/demarches.json",
      ),
    ).toBe(false);
  });
});
