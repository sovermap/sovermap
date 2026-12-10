// Tests of the open data of the day (brief F.1): made-up records, documentation names and AS numbers only (RFC 2606,
// RFC 5398), no network.
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  champCsv,
  fichiersOuverts,
  lignesDomaines,
  niveauReseauDuNom,
  lignesMinisteres,
  lignesPays,
  lignesSocietes,
  type Referentiels,
  verifierOuvertes,
} from "./ouvertes";
import type { EnregistrementDomaine, EnregistrementNom, Etat, Societe } from "./publication";

const nom = (
  n: string,
  domaine: string,
  exploitant: { role: "hébergé par" | "diffusé par"; societe: string } | null,
  categorie: EnregistrementNom["categorie"],
  niveau: EnregistrementNom["niveau"],
): EnregistrementNom => ({
  nom: n,
  domaine,
  provenances: ["dinum:2026-11-19"],
  types: [],
  etat: "ok",
  echec: null,
  cname: [],
  dnssec: false,
  familleEnEchec: null,
  reseaux: [{ as: 64496, plage: "192.0.2.0-192.0.2.255", niveau: "confirmé" }],
  cdn: exploitant?.role === "diffusé par" ? { id: "cdn-exemple", methode: "cname" } : null,
  exploitants: exploitant === null ? [] : [{ ...exploitant, preuve: "AS64496", niveau, niveauSociete: niveau }],
  categorie,
  horsUE: categorie === "non déterminé" ? null : categorie === "hors d'Europe",
  niveau,
  controle: { resolveur: "quad9", accord: true },
});

const domaine = (d: string, perimetre: "État" | "hors État", ministeres: string[]): EnregistrementDomaine => ({
  domaine: d,
  nomWeb: `www.${d}`,
  perimetre,
  raisons: perimetre === "État" ? ["gouv.fr"] : [],
  plateforme: false,
  organismes: 0,
  ministeres,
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

const societe = (n: string, pays: string, mere: string | null, categorie: Societe["categorie"]): Societe => ({
  nom: n,
  pays,
  mere,
  paysMere: mere === null ? null : pays,
  paysRetenu: mere === null ? null : pays,
  categorie,
  maillons: [],
  controle: null,
});

const etat: Etat = {
  domaines: new Map([
    ["d0.example", domaine("d0.example", "État", ["m1"])],
    ["d1.example", domaine("d1.example", "État", ["m1"])],
    ["d2.example", domaine("d2.example", "hors État", [])],
    ["d3.example", domaine("d3.example", "hors État", [])],
    ["d4.example", domaine("d4.example", "État", ["m1"])],
  ]),
  noms: new Map([
    [
      "www.d0.example",
      nom("www.d0.example", "d0.example", { role: "diffusé par", societe: "cloud-us" }, "hors d'Europe", "probable"),
    ],
    [
      "www.d1.example",
      nom("www.d1.example", "d1.example", { role: "hébergé par", societe: "hebergeur-fr" }, "France", "confirmé"),
    ],
    ["www.d2.example", nom("www.d2.example", "d2.example", null, "non déterminé", "non déterminé")],
    // Served by two known companies and a network no referential knows.
    [
      "www.d3.example",
      {
        ...nom("www.d3.example", "d3.example", null, "hors d'Europe", "probable"),
        exploitants: [
          { role: "hébergé par", societe: null, preuve: "AS64511", niveau: "probable", niveauSociete: "probable" },
          {
            role: "hébergé par",
            societe: "hebergeur-fr",
            preuve: "AS64496",
            niveau: "probable",
            niveauSociete: "probable",
          },
          {
            role: "hébergé par",
            societe: "cloud-us",
            preuve: "AS64497",
            niveau: "probable",
            niveauSociete: "probable",
          },
        ],
      },
    ],
    // Attached to a ministry, and its web name does not exist: not « non déterminé ».
    [
      "www.d4.example",
      { ...nom("www.d4.example", "d4.example", null, "non déterminé", "non déterminé"), etat: "nxdomain" },
    ],
  ]),
};

const refs: Referentiels = {
  societes: new Map([
    ["cloud-us", societe("Cloud Exemple, Inc.", "US", "cloud-us", "hors d'Europe")],
    ["filiale", societe('Filiale "Exemple"', "NL", null, "non déterminé")],
    ["hebergeur-fr", societe("Hébergeur Exemple", "FR", "hebergeur-fr", "France")],
  ]),
  organismes: new Map([["m1", { nom: "Ministère de l’Exemple", sigle: null, ministere: null }]]),
  jours: new Map([["d0.example", "2026-11-21"]]),
};

const JOUR = {
  date: "2026-11-22",
  heure: "2026-11-22T21:00:00.000Z",
  methode: "0.2.3",
  publiees: true,
  sources: [
    { id: "iptoasn", fiche: 18, etat: "relevé manuel", date: "2026-11-20" },
    { id: "ris-ipv4", fiche: 19, etat: "du jour", date: "2026-11-22" },
  ],
};

describe("the open data of the day (F.1)", () => {
  it("writes a CSV field by RFC 4180", () => {
    expect([null, "a", "a,b", 'a"b', "a\nb", true, false, 3].map(champCsv)).toEqual([
      "",
      "a",
      '"a,b"',
      '"a""b"',
      '"a\nb"',
      "true",
      "false",
      "3",
    ]);
  });

  it("gives each domain all the known operators of its web name, their parents' seats, and its unknown networks", () => {
    const lignes = lignesDomaines(etat, refs);
    expect(lignes.map((l) => l["domain"])).toEqual([
      "d0.example",
      "d1.example",
      "d2.example",
      "d3.example",
      "d4.example",
    ]);
    expect(lignes[0]).toMatchObject({
      state_scope: true,
      roles: "delivered_by",
      operators: "cloud-us",
      operator_names: "Cloud Exemple, Inc.",
      operator_countries: "US",
      parents: "cloud-us",
      parent_countries: "US",
      retained_countries: "US",
      unknown_networks: 0,
      category: "outside_europe",
      outside_eu: true,
      level: "probable",
      cdn: "cdn-exemple",
      ministries: "m1",
      last_change: "2026-11-21",
    });
    expect(lignes[2]).toMatchObject({
      state_scope: false,
      roles: null,
      operators: null,
      unknown_networks: 0,
      category: "undetermined",
      outside_eu: null,
      level: "undetermined",
      last_change: null,
    });
    // Two known companies, in the record's order, and the network no referential knows counted apart.
    expect(lignes[3]).toMatchObject({
      roles: "hosted_by;hosted_by",
      operators: "hebergeur-fr;cloud-us",
      parent_countries: "FR;US",
      retained_countries: "FR;US",
      unknown_networks: 1,
    });
    expect(lignes[4]).toMatchObject({ web_status: "nxdomain" });
  });

  it("says in every row the path of the web name's answer and of the zone's: « knot-local » unless Quad9 answered", () => {
    const lignes = lignesDomaines(etat, refs);
    for (const l of lignes)
      expect(l).toMatchObject({ web_resolution_path: "knot-local", zone_resolution_path: "knot-local" });
    // Records answered by the fallback (methode § 7, 0.4.1): only the name's, only the zone's, and the open files stay valid.
    const repli: Etat = {
      noms: new Map(
        [...etat.noms].map(([n, e]) => [n, n === "www.d0.example" ? { ...e, chemin: "quad9" as const } : e]),
      ),
      domaines: new Map(
        [...etat.domaines].map(([d, e]) => [
          d,
          d === "d1.example" ? { ...e, zone: { ...e.zone, chemin: "quad9" as const } } : e,
        ]),
      ),
    };
    const rangees = lignesDomaines(repli, refs);
    expect(rangees[0]).toMatchObject({ web_resolution_path: "quad9", zone_resolution_path: "knot-local" });
    expect(rangees[1]).toMatchObject({ web_resolution_path: "knot-local", zone_resolution_path: "quad9" });
    const fichiers = fichiersOuverts(repli, refs, { ...JOUR, methode: "0.4.1" });
    expect(verifierOuvertes(fichiers)).toEqual([]);
    const paquet = JSON.parse(fichiers.get("datapackage.json") ?? "{}") as {
      resources: { name: string; schema: { fields: { name: string; description: string }[] } }[];
    };
    const champs = paquet.resources.find((r) => r.name === "domains")?.schema.fields ?? [];
    for (const nom of ["web_resolution_path", "zone_resolution_path"]) {
      expect(champs.find((c) => c.name === nom)?.description).toMatch(/knot-local.*quad9/);
    }
    // The fields added after the first schema stay at the end: a reader that reads the columns by place is not shifted.
    expect(fichiers.get("sovermap-domains.csv")?.split("\r\n")[0]).toMatch(
      /,web_resolution_path,zone_resolution_path,network_level$/,
    );
  });

  it("gives the level of the web name's network layer, the weakest of its networks, and nothing for a record before schema 4", () => {
    const web = etat.noms.get("www.d0.example");
    if (web === undefined) throw new Error("le nom d'essai manque");
    expect(niveauReseauDuNom(web)).toBe("confirmed");
    const reseaux = (r: EnregistrementNom["reseaux"]) => ({ ...web, reseaux: r });
    expect(
      niveauReseauDuNom(
        reseaux([
          { as: 64496, plage: "192.0.2.0-192.0.2.255", niveau: "confirmé" },
          { as: 64501, plage: null, niveau: "probable" },
        ]),
      ),
    ).toBe("probable");
    expect(niveauReseauDuNom(reseaux([{ as: 64496, plage: null, niveau: "non déterminé" }]))).toBe("undetermined");
    // A record published before schema 4 has no level on its networks: none is invented.
    expect(niveauReseauDuNom(reseaux([{ as: 64496, plage: null }]))).toBeNull();
    expect(
      niveauReseauDuNom(
        reseaux([
          { as: 64496, plage: null, niveau: "confirmé" },
          { as: 64501, plage: null },
        ]),
      ),
    ).toBeNull();
    // No network, no name: nothing to say.
    expect(niveauReseauDuNom(reseaux([]))).toBeNull();
    expect(niveauReseauDuNom(undefined)).toBeNull();
    const lignes = lignesDomaines(etat, refs);
    expect(lignes[0]).toMatchObject({ network_level: "confirmed" });
  });

  it("counts each company and each country once a domain, and a ministry's shares among the domains that answer", () => {
    const domaines = lignesDomaines(etat, refs);
    expect(lignesSocietes(domaines, refs).map((l) => [l["operator"], l["domains"], l["state_domains"]])).toEqual([
      ["cloud-us", 2, 1],
      ["filiale", 0, 0],
      ["hebergeur-fr", 2, 1],
    ]);
    expect(lignesMinisteres(etat, refs)).toEqual([
      {
        ministry: "m1",
        name: "Ministère de l’Exemple",
        domains: 3,
        answering: 2,
        outside_eu_confirmed: 0,
        outside_eu_probable: 1,
        undetermined: 0,
      },
    ]);
    expect(lignesPays(domaines)).toEqual([
      { country: "FR", domains: 2, state_domains: 1 },
      { country: "US", domains: 2, state_domains: 1 },
    ]);
  });

  it("counts a domain under its operators' retained seats: an American subsidiary of a French group, the US", () => {
    // ARRÊT 2: the farther of a company's seat and its parent's gives its category and its country; a company whose
    // parent is unknown has none (PR 19's rule: a country only for an established seat).
    const filiale: Societe = {
      nom: "Filiale Exemple, Inc.",
      pays: "US",
      mere: "groupe-fr",
      paysMere: "FR",
      paysRetenu: "US",
      categorie: "hors d'Europe",
      maillons: [{ cle: "groupe-fr", nom: "Groupe Exemple SA", pays: "FR" }],
      controle: null,
    };
    const refsFiliale: Referentiels = { ...refs, societes: new Map([...refs.societes, ["filiale-us", filiale]]) };
    const etatFiliale: Etat = {
      domaines: new Map([["d0.example", domaine("d0.example", "État", [])]]),
      noms: new Map([
        [
          "www.d0.example",
          nom(
            "www.d0.example",
            "d0.example",
            { role: "hébergé par", societe: "filiale-us" },
            "hors d'Europe",
            "probable",
          ),
        ],
      ]),
    };
    const lignes = lignesDomaines(etatFiliale, refsFiliale);
    expect(lignes[0]).toMatchObject({
      operator_countries: "US",
      parent_countries: "FR",
      retained_countries: "US",
      category: "outside_europe",
      outside_eu: true,
    });
    expect(lignesPays(lignes)).toEqual([{ country: "US", domains: 1, state_domains: 1 }]);
    expect(lignesSocietes(lignes, refsFiliale).find((l) => l["operator"] === "filiale-us")).toMatchObject({
      parent_country: "FR",
      retained_country: "US",
      category: "outside_europe",
    });
  });

  it("publishes each table as CSV and JSON, their data package and their checksums, with the reference to cite", () => {
    const fichiers = fichiersOuverts(etat, refs, JOUR);
    expect([...fichiers.keys()].sort()).toEqual([
      "SHA256SUMS",
      "datapackage.json",
      "sovermap-countries.csv",
      "sovermap-countries.json",
      "sovermap-domains.csv",
      "sovermap-domains.json",
      "sovermap-ministries.csv",
      "sovermap-ministries.json",
      "sovermap-operators.csv",
      "sovermap-operators.json",
    ]);
    const operateurs = fichiers.get("sovermap-operators.csv") ?? "";
    expect(operateurs.split("\r\n")[2]).toBe('filiale,"Filiale ""Exemple""",NL,,,,undetermined,,0,0');
    const paquet = JSON.parse(fichiers.get("datapackage.json") ?? "{}") as {
      created: string;
      resources: { path: string; schema: { fields: { name: string; description: string }[] } }[];
      sovermap: { method: string; status: string; cite: string };
      sources: Record<string, unknown>[];
    };
    expect(paquet.created).toBe("2026-11-22T21:00:00.000Z");
    expect(paquet.sovermap).toMatchObject({
      method: "0.2.3",
      status: "published",
      cite: "Sovermap, état publié du 2026-11-22, https://sovermap.com/donnees, Licence Ouverte 2.0.",
    });
    expect(JSON.parse(fichiers.get("sovermap-domains.json") ?? "{}")).toMatchObject({ status: "published" });
    // Published: the warning of the days before the opening is gone, everywhere.
    expect(paquet.sovermap).not.toHaveProperty("warning");
    expect(JSON.parse(fichiers.get("sovermap-domains.json") ?? "{}")).not.toHaveProperty("warning");
    // Until the door of the site opens (pipeline/citer.ts): « en préparation », with its warning, and no reference.
    const avant = fichiersOuverts(etat, refs, { ...JOUR, publiees: false });
    const paquetAvant = JSON.parse(avant.get("datapackage.json") ?? "{}") as { sovermap: Record<string, unknown> };
    expect(paquetAvant.sovermap).toEqual({
      method: "0.2.3",
      status: "preparation",
      warning: "En préparation : le site n'est pas ouvert ; ne pas citer avant l'ouverture.",
    });
    expect(JSON.parse(avant.get("sovermap-domains.json") ?? "{}")).not.toHaveProperty("cite");
    expect(verifierOuvertes(avant)).toEqual([]);
    // The day's sources, dated, never their addresses (one of them names the repository's account); RIS, kept for
    // control only, said to be so.
    expect(paquet.sources[0]).toEqual({
      title: "iptoasn (fiche 18 du registre des sources de Sovermap)",
      date: "2026-11-20",
      state: "relevé manuel",
    });
    expect(String(paquet.sources[1]?.["usage"])).toMatch(/^contrôle seulement/);
    for (const r of paquet.resources) {
      const entete = (fichiers.get(r.path) ?? "").split("\r\n")[0];
      expect(entete, r.path).toBe(r.schema.fields.map((f) => f.name).join(","));
      for (const f of r.schema.fields) expect(f.description.length, `${r.path} ${f.name}`).toBeGreaterThan(10);
    }
    for (const ligne of (fichiers.get("SHA256SUMS") ?? "").trim().split("\n")) {
      const [somme, , fichier = ""] = ligne.split(" ");
      expect(
        createHash("sha256")
          .update(fichiers.get(fichier) ?? "", "utf8")
          .digest("hex"),
        fichier,
      ).toBe(somme);
    }
  });

  it("describes every field in French and in English, and gives the reason of an undetermined web name (F.15, D.7)", () => {
    const fichiers = fichiersOuverts(etat, refs, JOUR);
    const paquet = JSON.parse(fichiers.get("datapackage.json") ?? "{}") as {
      title_en: string;
      description_en: string;
      resources: {
        name: string;
        description_en: string;
        schema: { fields: { name: string; description: string; description_en: string }[] };
      }[];
    };
    expect(paquet.title_en).not.toBe("");
    expect(paquet.description_en).toContain("2026-11-22");
    expect(paquet.resources).toHaveLength(4);
    for (const r of paquet.resources) {
      expect(r.description_en.length).toBeGreaterThan(10);
      // No field without its English description, and none left in French (the words « le », « la », « les » …).
      for (const f of r.schema.fields) {
        expect(f.description.length, `${r.name}.${f.name}`).toBeGreaterThan(0);
        expect(f.description_en.length, `${r.name}.${f.name} (English)`).toBeGreaterThan(5);
        expect(f.description_en, `${r.name}.${f.name} (English)`).not.toMatch(/\b(Le|La|Les|Dont|Vrai)\b/);
      }
    }
    const champs = paquet.resources.find((r) => r.name === "domains")?.schema.fields.map((f) => f.name) ?? [];
    expect(champs).toContain("undetermined_reason");
    // The column is in the CSV header too, and empty when the verdict is determined.
    const entete = (fichiers.get("sovermap-domains.csv") ?? "").split("\r\n")[0] ?? "";
    expect(entete.split(",")).toContain("undetermined_reason");
  });

  it("checks the open files against their own data package, and finds a value of the wrong type", () => {
    const fichiers = fichiersOuverts(etat, refs, JOUR);
    expect(verifierOuvertes(fichiers)).toEqual([]);
    const mauvais = new Map(fichiers);
    mauvais.set(
      "sovermap-domains.json",
      (fichiers.get("sovermap-domains.json") ?? "").replace('"unknown_networks":0', '"unknown_networks":"0"'),
    );
    expect(verifierOuvertes(mauvais)).toEqual(["domains 0 unknown_networks : integer attendu"]);
    // A header changed, a file missing, lists of different lengths: each is seen.
    const casses = new Map(fichiers);
    casses.set("sovermap-countries.csv", (fichiers.get("sovermap-countries.csv") ?? "").replace("country,", "pays,"));
    casses.delete("sovermap-ministries.json");
    casses.set(
      "sovermap-domains.json",
      (fichiers.get("sovermap-domains.json") ?? "").replace('"operators":"hebergeur-fr;cloud-us"', '"operators":"x"'),
    );
    expect(verifierOuvertes(casses)).toEqual([
      "domains 3 : listes d'exploitants de longueurs différentes",
      "sovermap-ministries.json : absent",
      "sovermap-countries.csv : en-tête différent du schéma",
    ]);
    expect(verifierOuvertes(new Map())).toEqual(["datapackage.json : absent"]);
    const court = new Map(fichiers);
    court.set(
      "sovermap-countries.csv",
      (fichiers.get("sovermap-countries.csv") ?? "").replace(/\r\n[^\r\n]+\r\n$/, "\r\n"),
    );
    expect(verifierOuvertes(court)).toEqual(["sovermap-countries.csv : nombre de lignes différent du JSON"]);
  });
});
