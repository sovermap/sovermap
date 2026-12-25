// The replay of a published day with the rules of today (scripts/historique/). Only documentation values: addresses of
// RFC 5737, AS numbers of RFC 5398, names under `.example` (RFC 2606). No network.
// The proof of the replay: a name is classified for real (addresses, tables, control resolver) with the referentials of
// a past day, and published as the collection publishes it; the replay sees only that record. It must give the verdict
// the same name gets with today's referentials, or say that it cannot (never a different one).
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { ReferentielCdn } from "../pipeline/cdn";
import { classer, type Contexte } from "../pipeline/classement";
import { coucheReseauPubliable } from "../pipeline/couches";
import type { ObservationDns } from "../pipeline/dns";
import {
  type EnregistrementDomaine,
  type EnregistrementNom,
  exploitantsDe,
  jsonStable,
  seau,
} from "../pipeline/publication";
import { TableIpToAsn, TableRis } from "../pipeline/reseau";
import { type Niveau, niveauMin } from "../pipeline/types";
import { MERE_INCONNUE, type ReferentielAs, type ReferentielSocietes } from "../pipeline/societes";
import { lireJour } from "../scripts/historique/lire";
import { partDe, type Referentiels, rejouerJour, rejouerNom, verdictDe } from "../scripts/historique/rejouer";

const source = (hote: string) => ({
  titre: hote,
  url: `https://${hote}/fiche`,
  lu_le: "2026-11-19",
  producteur: hote,
});
const deux = [source("registre.example"), source("societes.example")];
const une = [source("registre.example")];

const producteurs = { "registre.example": "Un registre", "societes.example": "Un autre registre" };
const societesDuJour: ReferentielSocietes = {
  version: "jour",
  producteurs,
  societes: {
    "hebergeur-fr": { nom: "Hébergeur Exemple SAS", pays: "FR", mere: null, sources: deux, sources_mere: deux },
    "cdn-filiale-nl": { nom: "CDN Exemple B.V.", pays: "NL", mere: "cdn-us", sources: deux, sources_mere: deux },
    "cdn-us": { nom: "CDN Exemple, Inc.", pays: "US", mere: null, sources: deux, sources_mere: deux },
    // One producer only the day the record was made: its parent is « probable ».
    "cloud-us": { nom: "Cloud Exemple, Inc.", pays: "US", mere: null, sources: une, sources_mere: une },
    "filiale-inconnue": {
      nom: "Filiale Exemple SARL",
      pays: "FR",
      mere: MERE_INCONNUE,
      sources: deux,
      sources_mere: [],
    },
    "hebergeur-ch": { nom: "Hébergeur Exemple AG", pays: "CH", mere: null, sources: une, sources_mere: une },
  },
};
/** Today: the cloud has a second producer, and the Swiss host has none that is not established any more. */
const societesAujourdhui: ReferentielSocietes = {
  version: "aujourdhui",
  producteurs,
  societes: {
    ...societesDuJour.societes,
    "cloud-us": { nom: "Cloud Exemple, Inc.", pays: "US", mere: null, sources: deux, sources_mere: deux },
    "hebergeur-ch": { nom: "Hébergeur Exemple AG", pays: "CH", mere: "groupe-us", sources: deux, sources_mere: deux },
    "groupe-us": { nom: "Groupe Exemple, Inc.", pays: "US", mere: null, sources: deux, sources_mere: deux },
  },
};
const tableAs: ReferentielAs = {
  version: "test",
  as: {
    "64496": { societe: "hebergeur-fr", titulaire_registre: "EXEMPLE-HEBERGEUR", sources: deux },
    "64500": { societe: "cdn-filiale-nl", titulaire_registre: "EXEMPLE-CDN", sources: deux },
    "64501": { societe: "cloud-us", titulaire_registre: "EXEMPLE-CLOUD", sources: une },
    "64502": { societe: "filiale-inconnue", titulaire_registre: "EXEMPLE-FILIALE", sources: deux },
    "64503": { societe: "hebergeur-ch", titulaire_registre: "EXEMPLE-CH", sources: une },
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
      listes_plages: [{ url: "https://cdn.example/ips", format: "texte" }],
    },
  ],
};
/** Today the AS of the cloud has a second source too (the whole chain of its companies is then « confirmé »). */
const tableAsAujourdhui: ReferentielAs = {
  ...tableAs,
  as: { ...tableAs.as, "64501": { societe: "cloud-us", titulaire_registre: "EXEMPLE-CLOUD", sources: deux } },
};
const jour: Referentiels = { cdn, tableAs, societes: societesDuJour };
const aujourdhui: Referentiels = { cdn, tableAs: tableAsAujourdhui, societes: societesAujourdhui };

const IPTOASN = [
  "192.0.2.0\t192.0.2.255\t64496\tFR\tEXEMPLE-HEBERGEUR",
  "198.51.100.0\t198.51.100.255\t64500\tUS\tEXEMPLE-CDN",
  "203.0.113.0\t203.0.113.127\t64501\tUS\tEXEMPLE-CLOUD",
  "203.0.113.128\t203.0.113.255\t64503\tCH\tEXEMPLE-CH",
].join("\n");
/** Three RIS tables: it agrees with IPtoASN everywhere; it knows nothing of the cloud's range; it contradicts it. */
const RIS = {
  accord: [
    "64496\t192.0.2.0/24\t300",
    "64500\t198.51.100.0/24\t250",
    "64501\t203.0.113.0/25\t200",
    "64503\t203.0.113.128/25\t200",
  ],
  muet: ["64496\t192.0.2.0/24\t300", "64500\t198.51.100.0/24\t250", "64503\t203.0.113.128/25\t200"],
  contredit: [
    "64496\t192.0.2.0/24\t300",
    "64500\t198.51.100.0/24\t250",
    "64502\t203.0.113.0/25\t200",
    "64503\t203.0.113.128/25\t200",
  ],
};

const observation = (nom: string, a: string[], chaineCname: string[] = []): ObservationDns => ({
  nom,
  resolveur: "knot",
  heure: "",
  statut: "NOERROR",
  chaineCname,
  a,
  aaaa: [],
  zone: null,
  ns: [],
  adressesNs: {},
});

function contexteReel(r: Referentiels, ris: string[]): Contexte {
  return {
    iptoasn: new TableIpToAsn(IPTOASN),
    ris: new TableRis([ris.join("\n")]),
    cdn: r.cdn,
    // The official range list the collection downloads: the CDN's range.
    plages: { "cdn-exemple": { plages: ["198.51.100.0/24"], source: "documentation", date: "2026-11-19" } },
    tableAs: r.tableAs,
    societes: r.societes,
    coucheReseau: coucheReseauPubliable,
  };
}

/**
 * A name as the collection publishes it (etat-du-jour.ts): the networks by AS, the CDN, the companies, the verdict. `schema4`:
 * each network also carries the level of the network layer (the weakest over the addresses of its AS), as schema 4 publishes it.
 */
function publier(
  principale: ObservationDns,
  controle: ObservationDns | null,
  contexte: Contexte,
  schema4 = false,
): EnregistrementNom {
  const c = classer(principale, controle, "État", contexte);
  const niveauDe = (as: number): Niveau =>
    principale.a
      .filter((a) => contexte.iptoasn.chercher(a)?.asn === as)
      .map((a) => (contexte.coucheReseau ?? coucheReseauPubliable)(a, contexte.iptoasn, contexte.ris).niveau)
      .reduce<Niveau>((x, y) => niveauMin(x, y), "confirmé");
  const reseaux = [...new Set([...principale.a].flatMap((a) => contexte.iptoasn.chercher(a)?.asn ?? []))].sort(
    (x, y) => x - y,
  );
  return {
    nom: principale.nom,
    domaine: "exemple.example",
    provenances: [],
    types: [],
    etat: "ok",
    echec: null,
    cname: principale.chaineCname,
    dnssec: false,
    familleEnEchec: null,
    reseaux: reseaux.map((as) => ({
      as,
      plage: c.cdn === null ? "plage" : null,
      ...(schema4 ? { niveau: niveauDe(as) } : {}),
    })),
    cdn: c.cdn === null ? null : { id: c.cdn.id, methode: c.cdn.methode },
    exploitants: exploitantsDe({
      exploitants: c.servants.map((s) => ({
        role: s.role,
        societe: s.chaine.societe?.cle ?? null,
        nom: null,
        pays: null,
        mere: null,
        paysMere: null,
        categorie: "non déterminé" as const,
        preuve: s.preuve,
        niveau: s.niveau,
        niveauSociete: s.niveauSociete,
      })),
    }),
    categorie: c.categorie,
    horsUE: c.horsUE,
    niveau: c.niveau,
    controle: c.controle,
  };
}

const ADRESSES: Record<string, string[]> = {
  france: ["192.0.2.10"],
  cloud: ["203.0.113.10"],
  suisse: ["203.0.113.200"],
  deux: ["192.0.2.10", "203.0.113.10"],
  cdnPlage: ["198.51.100.9"],
};
const CNAMES: Record<string, string[]> = { aucune: [], cdn: ["site.cdn.example"] };

describe("rejouerNom : la preuve par le vrai classement", () => {
  const verdicts = { rejoue: 0, ambigu: 0 };
  for (const [risNom, ris] of Object.entries(RIS)) {
    for (const [adNom, adresses] of Object.entries(ADRESSES)) {
      for (const [cnNom, cname] of Object.entries(CNAMES)) {
        for (const ctl of ["aucun", "accord", "desaccord"] as const) {
          it(`RIS ${risNom}, adresses ${adNom}, CNAME ${cnNom}, contrôle ${ctl}`, () => {
            const principale = observation("www.exemple.example", adresses, cname);
            const controle =
              ctl === "aucun"
                ? null
                : {
                    ...principale,
                    resolveur: "quad9",
                    a: ctl === "accord" ? adresses : ["192.0.2.77"],
                    chaineCname: ctl === "accord" ? cname : [],
                  };
            const publie = publier(principale, controle, contexteReel(jour, ris));
            const verite = classer(principale, controle, "État", contexteReel(aujourdhui, ris));
            const rejeu = rejouerNom(publie, jour, aujourdhui);
            // The referentials of the day always give back the record they made.
            expect(rejeu.statut).not.toBe("incoherent");
            expect(rejeu.statut).not.toBe("inrejouable");
            if (rejeu.statut === "rejoue") {
              verdicts.rejoue += 1;
              expect(partDe(rejeu.verdict)).toBe(partDe(verite));
              expect(rejeu.verdict.categorie).toBe(verite.categorie);
            } else if (rejeu.statut === "ambigu") {
              verdicts.ambigu += 1;
              // Several values fit: the real one is among them, and the parts really differ.
              expect(rejeu.parts).toContain(partDe(verite));
              expect(new Set(rejeu.parts).size).toBeGreaterThan(1);
            }
            // Schema 4: the record carries the level of its network layer, and the replay is exact: never ambiguous, always the
            // verdict of today's referentials.
            const publie4 = publier(principale, controle, contexteReel(jour, ris), true);
            const exact = rejouerNom(publie4, jour, aujourdhui);
            expect(exact.statut).toBe("rejoue");
            if (exact.statut === "rejoue") {
              expect(partDe(exact.verdict)).toBe(partDe(verite));
              expect(exact.verdict.categorie).toBe(verite.categorie);
              expect(exact.verdict.niveau).toBe(verite.niveau);
            }
            // Read alone, the same record gives the same verdict: it says every one of its levels.
            expect(verdictDe(publie4, aujourdhui)).toMatchObject({
              horsUE: verite.horsUE,
              niveau: verite.niveau,
              categorie: verite.categorie,
            });
            // The same day: the replay gives the published verdict back.
            const memeJour = rejouerNom(publie, jour, jour);
            expect(memeJour.statut).toBe("rejoue");
            if (memeJour.statut === "rejoue") {
              expect(memeJour.verdict.horsUE).toBe(publie.horsUE);
              expect(memeJour.verdict.niveau).toBe(publie.niveau);
              expect(memeJour.verdict.categorie).toBe(publie.categorie);
            }
          });
        }
      }
    }
  }
  it("a des cas rejoués et des cas ambigus (la preuve n'est pas vide)", () => {
    expect(verdicts.rejoue).toBeGreaterThan(20);
    expect(verdicts.ambigu).toBeGreaterThan(0);
  });
});

describe("rejouerNom : autant de fournisseurs de CDN que la liste en a", () => {
  // Five CDN with an official list of ranges: the first three stand for « found by range » with the IPv4 documentation
  // ranges, the others with the IPv6 ones. None may be left without a range (the replay would be wrong without a word).
  const fournisseurs = Array.from({ length: 5 }, (_, i) => ({
    id: `cdn${i + 1}`,
    nom: `CDN ${i + 1}`,
    societe: "cdn-filiale-nl",
    suffixes: [],
    as: [],
    listes_plages: [{ url: `https://cdn${i + 1}.example/ips`, format: "texte" as const }],
  }));
  const cinq: Referentiels = { cdn: { version: "test", fournisseurs }, tableAs, societes: societesDuJour };
  it.each([0, 1, 2, 3, 4])("le fournisseur n° %i, trouvé par sa plage, se rejoue", (i) => {
    const principale = observation("www.exemple.example", ["198.51.100.9"]);
    const contexte = {
      ...contexteReel(cinq, RIS.accord),
      plages: { [`cdn${i + 1}`]: { plages: ["198.51.100.0/24"], source: "documentation", date: "" } },
    };
    const publie = publier(principale, null, contexte);
    expect(publie.cdn).toEqual({ id: `cdn${i + 1}`, methode: "plage" });
    const rejeu = rejouerNom(publie, cinq, cinq);
    expect(rejeu.statut).toBe("rejoue");
    if (rejeu.statut === "rejoue")
      expect(partDe(rejeu.verdict)).toBe(partDe(classer(principale, null, "État", contexte)));
  });
  it("un fournisseur absent des référentiels d'aujourd'hui n'est pas deviné : le nom est rejoué sans lui, ou dit incohérent", () => {
    const principale = observation("www.exemple.example", ["198.51.100.9"]);
    const contexte = {
      ...contexteReel(cinq, RIS.accord),
      plages: { cdn5: { plages: ["198.51.100.0/24"], source: "documentation", date: "" } },
    };
    const publie = publier(principale, null, contexte);
    const sansLe5 = { ...cinq, cdn: { version: "test", fournisseurs: fournisseurs.slice(0, 4) } };
    // The day's referentials hold it, today's do not: the CDN is not found by range any more.
    expect(["rejoue", "ambigu", "incoherent"]).toContain(rejouerNom(publie, cinq, sansLe5).statut);
  });
});

describe("rejouerNom : ce qui ne se rejoue pas", () => {
  const principale = observation("www.exemple.example", ["192.0.2.10"]);
  const publie = publier(principale, null, contexteReel(jour, RIS.accord));
  it("une fiche réduite ou tronquée n'est jamais rejouée", () => {
    expect(rejouerNom({ ...publie, reduit: true }, jour, aujourdhui)).toEqual({
      statut: "inrejouable",
      pourquoi: "reduit",
    });
    expect(rejouerNom({ ...publie, tronque: true }, jour, aujourdhui)).toEqual({
      statut: "inrejouable",
      pourquoi: "tronque",
    });
    for (const incomplet of [{ reduit: true }, { tronque: true }] as const)
      expect(verdictDe({ ...publie, ...incomplet }, aujourdhui)).toBeNull();
  });
  it("une fiche à vingt réseaux a pu être coupée sans le dire : elle n'est jamais rejouée", () => {
    const reseau = publie.reseaux[0];
    if (reseau === undefined) throw new Error("la fiche d'essai n'a aucun réseau");
    const vingt = { ...publie, reseaux: Array.from({ length: 20 }, () => reseau) };
    expect(rejouerNom(vingt, jour, aujourdhui)).toEqual({ statut: "inrejouable", pourquoi: "reseaux" });
  });
  it("une fiche que les référentiels du jour n'expliquent pas est incohérente, jamais devinée", () => {
    // The record says a company that the day's table does not give to this AS.
    const faux = { ...publie, exploitants: publie.exploitants.map((e) => ({ ...e, societe: "cloud-us" })) };
    expect(rejouerNom(faux, jour, aujourdhui)).toEqual({ statut: "incoherent" });
  });
  it("un nom web dont la fiche manque n'est jamais sauté : il rend le jour non rejouable", () => {
    const d = {
      domaine: "a.example",
      nomWeb: "www.a.example",
      perimetre: "État",
      raisons: [],
      noms: 1,
    } as unknown as EnregistrementDomaine;
    const r = rejouerJour("2026-12-04", [d], new Map(), jour, jour, "0.4");
    expect(r.chiffreTitre).toBeNull();
    expect(r.sousChiffreGouvFr).toBeNull();
    expect(r.noms).toEqual({ repondent: 1, rejoues: 0, ambigus: 0, incoherents: 0, inrejouables: 1 });
    expect(r.exemples).toEqual([{ nom: "www.a.example", rejeu: { statut: "inrejouable", pourquoi: "absent" } }]);
  });
  it("trop de réseaux : non rejouée", () => {
    const reseaux = [64496, 64500, 64501, 64502, 64503].map((as) => ({ as, plage: null }));
    expect(rejouerNom({ ...publie, reseaux }, jour, aujourdhui)).toEqual({
      statut: "inrejouable",
      pourquoi: "reseaux",
    });
  });
  it("une famille d'adresses en échec garde son verdict : il ne dépend d'aucun référentiel", () => {
    const r = rejouerNom({ ...publie, familleEnEchec: "AAAA" }, jour, aujourdhui);
    expect(r).toEqual({
      statut: "rejoue",
      verdict: { horsUE: null, niveau: "non déterminé", raison: "adresse-incomplete", categorie: "non déterminé" },
    });
  });
});

describe("rejouerJour", () => {
  const domaine = (nom: string): EnregistrementDomaine =>
    ({
      domaine: nom.replace(/^www\./, ""),
      nomWeb: nom,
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
    }) as EnregistrementDomaine;
  const fiche = (nom: string, adresses: string[], controle = false) => {
    const principale = observation(nom, adresses);
    return {
      ...publier(principale, controle ? { ...principale, resolveur: "quad9" } : null, contexteReel(jour, RIS.accord)),
      nom,
    };
  };

  it("donne le chiffre du jour quand tous les noms se rejouent, comme la collecte le compte", () => {
    const noms = new Map([
      ["www.a.example", fiche("www.a.example", ["192.0.2.10"])],
      ["www.b.example", fiche("www.b.example", ["198.51.100.9"])],
      ["www.c.example", fiche("www.c.example", ["192.0.2.11"])],
    ]);
    const domaines = [...noms.keys()].map(domaine);
    const r = rejouerJour("2026-12-04", domaines, noms, jour, jour, "0.4");
    expect(r.noms).toEqual({ repondent: 3, rejoues: 3, ambigus: 0, incoherents: 0, inrejouables: 0 });
    // The CDN's company (Netherlands, its parent American) puts the site outside the EU; without a control resolver, « probable ».
    expect(r.chiffreTitre).toMatchObject({
      domaines: 3,
      horsUEConfirme: 0,
      horsUEProbable: 1,
      auMoinsPourcent: 0,
      probablePourcent: 33.3,
      neRepondentPas: 0,
    });
    expect(r.horsUEConfirmeBornes).toEqual([0, 0]);
  });
  it("laisse le jour de côté (aucun chiffre) dès qu'un nom est ambigu, et dit les bornes", () => {
    const ambigu = fiche("www.n.example", ["203.0.113.10"], true);
    expect(rejouerNom(ambigu, jour, aujourdhui).statut).toBe("ambigu");
    const noms = new Map([
      ["www.n.example", ambigu],
      ["www.a.example", fiche("www.a.example", ["192.0.2.10"])],
    ]);
    const r = rejouerJour("2026-12-04", [...noms.keys()].map(domaine), noms, jour, aujourdhui, "0.4");
    expect(r.chiffreTitre).toBeNull();
    expect(r.sousChiffreGouvFr).toBeNull();
    expect(r.noms.ambigus).toBe(1);
    expect(r.horsUEConfirmeBornes).toEqual([0, 1]);
  });
  it("un nom qui ne répond pas n'est pas rejoué : il sort du dénominateur, comme à la collecte", () => {
    const muet = { ...fiche("www.m.example", ["192.0.2.10"]), etat: "echec" as const, exploitants: [], reseaux: [] };
    const noms = new Map([
      ["www.m.example", muet],
      ["www.a.example", fiche("www.a.example", ["192.0.2.10"])],
    ]);
    const r = rejouerJour("2026-12-04", [...noms.keys()].map(domaine), noms, jour, jour, "0.4");
    expect(r.chiffreTitre).toMatchObject({ domaines: 1, neRepondentPas: 1 });
  });
});

describe("lireJour : les fragments d'un jour publié", () => {
  const racine = mkdtempSync(path.join(tmpdir(), "rejeu-"));
  afterAll(() => rmSync(racine, { recursive: true, force: true }));

  it("lit le périmètre dans l'index, les fiches dans leurs fragments, et suit les parties d'un fragment", () => {
    // Two names of the same bucket: the first fragment says it has two parts.
    let [x, y] = ["", ""];
    const vus = new Map<string, string>();
    for (let i = 0; y === ""; i += 1) {
      const nom = `www.n${i}.example`;
      const deja = vus.get(seau(nom));
      if (deja !== undefined) [x, y] = [deja, nom];
      else vus.set(seau(nom), nom);
    }
    const fiche = (nom: string) => ({
      nom,
      etat: "ok",
      cname: [],
      reseaux: [],
      exploitants: [],
      controle: null,
      familleEnEchec: null,
      cdn: null,
    });
    const dom = (nom: string) => ({ domaine: nom.replace(/^www\./, ""), nomWeb: nom, perimetre: "État", raisons: [] });
    const [haut = "", bas = ""] = seau(x).split("/");
    mkdirSync(path.join(racine, "noms", haut), { recursive: true });
    writeFileSync(path.join(racine, "noms", haut, `${bas}.json`), jsonStable({ noms: [fiche(x)], parties: 2 }));
    writeFileSync(path.join(racine, "noms", haut, `${bas}.1.json`), jsonStable({ noms: [fiche(y)] }));
    for (const nom of [x, y]) {
      const d = dom(nom);
      const [h = "", b = ""] = seau(d.domaine).split("/");
      mkdirSync(path.join(racine, "domaines", h), { recursive: true });
      writeFileSync(path.join(racine, "domaines", h, `${b}.json`), jsonStable({ domaines: [d] }));
    }
    const domainesBas = ["www.hors.example"];
    mkdirSync(path.join(racine, "index"), { recursive: true });
    writeFileSync(
      path.join(racine, "index", "domaines.json"),
      jsonStable({
        domaines: [
          [x.replace(/^www\./, ""), 1, "2026-12-04"],
          [y.replace(/^www\./, ""), 1, "2026-12-04"],
          [domainesBas[0], 0, "2026-12-04"],
        ],
      }),
    );
    writeFileSync(
      path.join(racine, "etat.json"),
      jsonStable({
        date: "2026-12-04",
        schema: 3,
        versions: { regles: { cdn: "0.2", as: "0.4", societes: "0.6", methode: "0.3.3" } },
      }),
    );
    const j = lireJour(racine);
    expect(j.date).toBe("2026-12-04");
    expect(j.versions?.societes).toBe("0.6");
    expect(j.domaines.map((d) => d.nomWeb).sort()).toEqual([x, y].sort());
    expect([...j.noms.keys()].sort()).toEqual([x, y].sort());
  });
});
