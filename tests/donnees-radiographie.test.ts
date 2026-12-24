// Tests of the Radiographie's assembly (D.2): made-up records and indexes, documentation names (RFC 2606) and AS
// numbers (RFC 5398), no network.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VueRadiographie } from "@/components/radiographie/Radiographie";
import type { EtatPublie } from "@/lib/donnees/lecture";
import {
  lireIndexAs,
  lireIndexMinisteres,
  lireIndexSocietes,
  nomPays,
  paysMereQuiClasse,
  provenanceDe,
  radiographieDe,
  societeVue,
  sourcesDe,
} from "@/lib/donnees/radiographie";
import { fr } from "@/lib/i18n/fr";
import type { EnregistrementDomaine, EnregistrementNom } from "@/pipeline/publication";
import { chaineDepuisSociete, type ReferentielSocietes } from "@/pipeline/societes";
import referentiel from "@/referentiels/societes.json";
import { sansAttaches } from "./rendu-serveur";

const MINISTERE = "00000000-0000-4000-8000-000000000001";
const societes = lireIndexSocietes({
  "hebergeur-fr": { nom: "Hébergeur Exemple", pays: "FR", mere: "hebergeur-fr", paysMere: "FR", categorie: "France" },
  "filiale-us": { nom: "Filiale Exemple", pays: "IE", mere: "groupe-us", paysMere: "US", categorie: "hors d'Europe" },
  "groupe-us": { nom: "Groupe Exemple", pays: "US", mere: "groupe-us", paysMere: "US", categorie: "hors d'Europe" },
  "sans-mere": {
    nom: "Société Exemple",
    pays: "FR",
    mere: null,
    paysMere: null,
    categorie: "non déterminé",
    mereCherchee: "2026-12-04",
  },
  // A parent that serves no site: named by the published chain (from 23/11/2026), or not at all before.
  "filiale-groupe": {
    nom: "Filiale de Groupe",
    pays: "FR",
    mere: "groupe-fr",
    paysMere: "FR",
    categorie: "France",
    maillons: [
      { cle: "holding-fr", nom: "Holding Exemple", pays: "FR" },
      { cle: "groupe-fr", nom: "Groupe Français Exemple", pays: "FR" },
      { cle: "MAUVAISE", nom: 3, pays: "FR" },
    ],
  },
  "date-illisible": {
    nom: "Société Datée",
    pays: "FR",
    mere: null,
    paysMere: null,
    categorie: "non déterminé",
    mereCherchee: "4 décembre",
  },
  "filiale-ancienne": { nom: "Filiale Ancienne", pays: "FR", mere: "groupe-fr", paysMere: "FR", categorie: "France" },
  "MAUVAISE CLE": { nom: "x", pays: "FR", mere: null, paysMere: null, categorie: "France" },
  "pays-illisible": { nom: "x", pays: "France", mere: null, paysMere: null, categorie: "France" },
  "categorie-inconnue": { nom: "x", pays: "FR", mere: null, paysMere: null, categorie: "ailleurs" },
});
const as = lireIndexAs({
  "64496": { description: "EXEMPLE-AS", paysEnregistrement: "FR", titulaire: "Hébergeur Exemple SAS" },
  "64497": { description: null, paysEnregistrement: "EU", titulaire: null },
  "pas-un-as": { titulaire: "x" },
});
const ministeres = lireIndexMinisteres({
  [MINISTERE]: { nom: "Ministère de l’Exemple", domaines: [] },
  x: { nom: "y" },
});

const hote = (nomHote: string, societe: string | null): EnregistrementDomaine["serveursDeNoms"]["hotes"][number] => ({
  hote: nomHote,
  etat: "ok",
  as: [64496],
  exploitants: [{ role: "hébergé par", societe, preuve: "AS64496", niveau: "probable", niveauSociete: "probable" }],
  categorie: "France",
  horsUE: false,
  niveau: "probable",
});

const domaine: EnregistrementDomaine = {
  domaine: "service.example",
  nomWeb: "www.service.example",
  perimetre: "État",
  raisons: ["gouv.fr", "dila"],
  plateforme: false,
  organismes: 1,
  ministeres: [MINISTERE, "inconnu"],
  noms: 3,
  zone: { etat: "ok", echec: null, ns: ["ns1.service.example", "ns2.service.example"], soa: null, ds: true, caa: [] },
  serveursDeNoms: {
    hotes: [hote("ns1.service.example", "hebergeur-fr"), hote("ns2.service.example", "hebergeur-fr")],
    categorie: "France",
    horsUE: false,
    niveau: "probable",
  },
  messagerie: {
    etat: "ok",
    mx: [{ preference: 10, hote: "mx.service.example" }],
    hotes: [hote("mx.service.example", "sans-mere")],
    categorie: "non déterminé",
    horsUE: null,
    niveau: "non déterminé",
    spf: null,
  },
};

const web: EnregistrementNom = {
  nom: "www.service.example",
  domaine: "service.example",
  provenances: ["dinum:2024-12-11", "dila:dila_refOrga_admin_Etat_fr_20261121.zip", "inconnue:x"],
  types: [],
  etat: "ok",
  echec: null,
  cname: ["service.cdn.example"],
  dnssec: false,
  familleEnEchec: null,
  reseaux: [
    { as: 64496, plage: "192.0.2.0/24" },
    { as: 64497, plage: null },
  ],
  cdn: { id: "cloudflare", methode: "cname" },
  exploitants: [
    {
      role: "diffusé par",
      societe: "filiale-us",
      preuve: "CNAME service.cdn.example",
      niveau: "confirmé",
      niveauSociete: "confirmé",
    },
    {
      role: "hébergé par",
      societe: "inconnue",
      preuve: "AS64497",
      niveau: "non déterminé",
      niveauSociete: "non déterminé",
    },
  ],
  categorie: "hors d'Europe",
  horsUE: true,
  niveau: "probable",
  controle: { resolveur: "quad9", accord: true },
};

describe("the Radiographie of a domain (D.2)", () => {
  it("reads the day's indexes entry by entry, leaving out what is not one", () => {
    expect([...(societes?.keys() ?? [])]).toEqual([
      "hebergeur-fr",
      "filiale-us",
      "groupe-us",
      "sans-mere",
      "filiale-groupe",
      "date-illisible",
      "filiale-ancienne",
    ]);
    expect(as?.get(64496)).toEqual({ titulaire: "Hébergeur Exemple SAS", pays: "FR" });
    // A registry's « EU » is kept as given (no country's name: the page shows the code).
    expect(as?.get(64497)).toEqual({ titulaire: null, pays: "EU" });
    expect(as?.size).toBe(2);
    expect(ministeres?.get(MINISTERE)).toBe("Ministère de l’Exemple");
    expect(ministeres?.size).toBe(1);
    expect(lireIndexSocietes([])).toBeNull();
    expect(lireIndexAs("x")).toBeNull();
  });

  it("names a company, its ultimate parent, or says it is the top of its chain or unknown", () => {
    const index = societes ?? new Map();
    expect(societeVue("hebergeur-fr", index)?.mere).toBe("sommet");
    expect(societeVue("filiale-us", index)?.mere).toEqual({
      cle: "groupe-us",
      nom: "Groupe Exemple",
      pays: "US",
      page: true,
      nature: null,
    });
    expect(societeVue("sans-mere", index)?.mere).toBeNull();
    expect(societeVue("filiale-groupe", index)).toMatchObject({
      mere: { cle: "groupe-fr", nom: "Groupe Français Exemple", pays: "FR", page: false },
      maillons: [
        { cle: "holding-fr", nom: "Holding Exemple", pays: "FR" },
        { cle: "groupe-fr", nom: "Groupe Français Exemple", pays: "FR" },
      ],
    });
    expect(societeVue("filiale-ancienne", index)?.mere).toEqual({
      cle: "groupe-fr",
      nom: null,
      pays: "FR",
      page: false,
      nature: null,
    });
    expect(societeVue("inconnue", index)).toBeNull();
    expect(societeVue(null, index)).toBeNull();
    expect(nomPays("US")).toBe("États-Unis");
    expect(nomPays("EU")).toBeNull();
  });

  it("says beside a company's country that its parent is elsewhere, where the parent changes its category", () => {
    const index = societes ?? new Map();
    // Ireland, in the EU, under a parent of the United States: « hors d'Europe » by the parent.
    expect(paysMereQuiClasse(societeVue("filiale-us", index)!)).toBe("US");
    // Its own parent, a parent not found, and a parent whose country gives the same category: nothing to say.
    for (const cle of ["hebergeur-fr", "groupe-us", "sans-mere", "filiale-groupe"])
      expect(paysMereQuiClasse(societeVue(cle, index)!), cle).toBeNull();
    expect(paysMereQuiClasse({ pays: "DE", paysRetenu: "NL" })).toBeNull();

    const r = radiographieDe(
      { ...domaine, messagerie: { ...domaine.messagerie, hotes: [hote("mx.service.example", "filiale-us")] } },
      null,
      { societes: index, as: new Map(), ministeres: new Map() },
    );
    const etat: EtatPublie = { date: "2026-11-21", statut: "preparation", jours: 1, sommes: {}, brut: {} };
    const rendu = (langue: "fr" | "en") =>
      sansAttaches(
        renderToStaticMarkup(
          createElement(VueRadiographie, {
            r,
            s: sourcesDe(etat),
            dates: { domaine: etat.date, nom: etat.date },
            slugs: new Map(),
            mode: "simple",
            langue,
          }),
        ),
      );
    const NBSP = "\u00a0";
    expect(rendu("fr")).toContain(`<li>Filiale Exemple${NBSP}· Irlande (maison mère aux États-Unis)</li>`);
    expect(rendu("en")).toContain(`<li>Filiale Exemple${NBSP}· Ireland (parent company in the United States)</li>`);
    // The name servers' company is its own parent: its line is left as it was.
    expect(rendu("fr")).toContain(`<li>Hébergeur Exemple${NBSP}· France</li>`);
  });

  it("says how well the operator is proven in its own layer, and the whole chain in its parent's", () => {
    const etat: EtatPublie = { date: "2026-11-21", statut: "preparation", jours: 1, sommes: {}, brut: {} };
    type Servie = [societe: string, niveau: "confirmé" | "probable", niveauSociete?: "confirmé" | "probable"];
    const couches = (...servies: Servie[]) => {
      const exploitants = servies.map(([societe, niveau, niveauSociete = "confirmé"], i) => ({
        role: "hébergé par" as const,
        societe,
        preuve: `AS${64496 + i}`,
        niveau,
        niveauSociete,
      }));
      const html = renderToStaticMarkup(
        createElement(VueRadiographie, {
          r: radiographieDe(
            domaine,
            { ...web, cdn: null, exploitants },
            { societes: societes ?? new Map(), as: as ?? new Map(), ministeres: new Map() },
          ),
          s: sourcesDe(etat),
          dates: { domaine: etat.date, nom: etat.date },
          slugs: new Map(),
          mode: "simple",
          langue: "fr",
        }),
      );
      const couche = (n: number) => html.slice(html.indexOf(`id="couche-${n}"`), html.indexOf(`id="couche-${n + 1}"`));
      // A level at the end of the title of its layer, « titre », or under a line, « ligne ».
      const NIVEAU = /Niveau[\s\u00a0]: (<\/span>)?([^<]+)</g;
      return [couche(5), couche(6)].map((texte) =>
        [...texte.matchAll(NIVEAU)].map((m) => `${m[1] === undefined ? "ligne" : "titre"} : ${m[2]}`),
      );
    };
    // The operator has two sources, the link to its parent only one: each layer says its own.
    expect(couches(["filiale-us", "probable"])).toEqual([["titre : confirmé"], ["titre : probable"]]);
    expect(couches(["filiale-us", "confirmé"])).toEqual([["titre : confirmé"], ["titre : confirmé"]]);
    // A parent not found has no level: the line says that it was not found, and nothing more.
    expect(couches(["sans-mere", "probable"])).toEqual([["titre : confirmé"], []]);
    // Several companies: the level is said once when they share it, under each line when they do not.
    expect(couches(["filiale-us", "confirmé"], ["groupe-us", "confirmé"])).toEqual([
      ["titre : confirmé"],
      ["titre : confirmé"],
    ]);
    expect(couches(["filiale-us", "probable", "probable"], ["groupe-us", "confirmé"])).toEqual([
      ["ligne : probable", "ligne : confirmé"],
      ["ligne : probable", "ligne : confirmé"],
    ]);
    expect(couches(["sans-mere", "probable"], ["groupe-us", "confirmé"])).toEqual([
      ["titre : confirmé"],
      ["ligne : confirmé"],
    ]);
  });

  it("has the French words for the country of every parent company of the tables", () => {
    const tables = referentiel as unknown as ReferentielSocietes;
    for (const cle of Object.keys(tables.societes)) {
      const { societe, mere } = chaineDepuisSociete(cle, tables);
      if (societe === null || mere === null || mere.pays === societe.pays) continue;
      // The plain form « maison mère : … » is the fallback for a country not in the list (lib/i18n/fr.ts).
      expect(fr.radiographie.societeSousMere("", mere.pays, "?"), mere.pays).not.toContain("?");
    }
  });

  it("reads where a name comes from, and when", () => {
    expect(provenanceDe("dinum:2024-12-11")).toEqual({ source: "dinum", date: "2024-12-11" });
    expect(provenanceDe("dila:dila_refOrga_admin_Etat_fr_20261121.zip")).toEqual({
      source: "dila",
      date: "2026-11-21",
    });
    expect(provenanceDe("sig:2026-11-01")).toEqual({ source: "sig", date: "2026-11-01" });
    expect(provenanceDe("domaine")).toEqual({ source: "domaine", date: null });
    expect(provenanceDe("inconnue:2026-11-01")).toBeNull();
  });

  it("takes the sources' dates and the referentials' versions from etat.json, never an odd value", () => {
    const etat: EtatPublie = {
      date: "2026-11-21",
      statut: "preparation",
      jours: 1,
      sommes: {},
      brut: {
        versions: {
          regles: { listes: ["2024-12-11", "pas une date"], as: "0.2", societes: "0.2", cdn: "<b>0.1</b>" },
          dila: "dila_refOrga_admin_Etat_fr_20261122.json",
        },
        sources: [
          { id: "iptoasn", date: "2026-11-20T00:00:00.000Z" },
          { id: "ris-ipv4", date: "2026-11-21T18:08:14.000Z" },
        ],
      },
    };
    expect(sourcesDe(etat)).toEqual({
      collecte: "2026-11-21",
      listes: ["2024-12-11"],
      dila: "2026-11-22",
      iptoasn: "2026-11-20",
      ris: "2026-11-21",
      referentiels: { as: "0.2", societes: "0.2", cdn: null },
    });
  });

  it("reads no DILA day from a file that names none", () => {
    const etat: EtatPublie = {
      date: "2026-11-21",
      statut: "preparation",
      jours: 1,
      sommes: {},
      brut: { versions: { dila: "<b>pas un fichier</b>" } },
    };
    expect(sourcesDe(etat).dila).toBeNull();
  });

  it("assembles the layers from the records and the indexes", () => {
    const r = radiographieDe(domaine, web, {
      societes: societes ?? new Map(),
      as: as ?? new Map(),
      ministeres: ministeres ?? new Map(),
    });
    expect(r).toMatchObject({ domaine: "service.example", nomWeb: "www.service.example", autresNoms: 2 });
    // A ministry the index does not name keeps its identifier.
    expect(r.ministeres).toEqual(["Ministère de l’Exemple", "inconnu"]);
    expect(r.web?.provenances).toEqual([
      { source: "dinum", date: "2024-12-11" },
      { source: "dila", date: "2026-11-21" },
    ]);
    expect(r.web?.reseaux).toEqual([
      { as: 64496, plage: "192.0.2.0/24", titulaire: "Hébergeur Exemple SAS", pays: "FR" },
      { as: 64497, plage: null, titulaire: null, pays: "EU" },
    ]);
    expect(r.web?.cdn).toEqual({ id: "cloudflare", methode: "cname", nom: "Cloudflare" });
    // A company the index does not know is « not determined », never guessed.
    expect(r.web?.exploitants.map((e) => [e.role, e.societe?.nom ?? null, e.niveau])).toEqual([
      ["diffusé par", "Filiale Exemple", "confirmé"],
      ["hébergé par", null, "non déterminé"],
    ]);
    expect(r.serveurs).toMatchObject({ ns: ["ns1.service.example", "ns2.service.example"], dnssec: true });
    expect(r.messagerie.hotes[0]?.exploitants[0]?.societe?.mere).toBeNull();
    // The day a parent was searched for without result is read (D.2): a date, or nothing.
    expect(r.messagerie.hotes[0]?.exploitants[0]?.societe?.mereCherchee).toBe("2026-12-04");
    expect(societeVue("date-illisible", societes ?? new Map())?.mereCherchee).toBeNull();
    expect(societeVue("hebergeur-fr", societes ?? new Map())?.mereCherchee).toBeNull();
    // The reason of an undetermined verdict is carried from the records (absent: null), in each layer.
    expect([r.web?.raison, r.serveurs.raison, r.messagerie.raison]).toEqual([null, null, null]);
    const motive = radiographieDe(
      {
        ...domaine,
        serveursDeNoms: { ...domaine.serveursDeNoms, raison: "exploitant-inconnu" },
        messagerie: { ...domaine.messagerie, raison: "mere-non-trouvee" },
      },
      { ...web, categorie: "non déterminé", horsUE: null, niveau: "non déterminé", raison: "mere-non-trouvee" },
      { societes: societes ?? new Map(), as: as ?? new Map(), ministeres: ministeres ?? new Map() },
    );
    expect([motive.web?.raison, motive.serveurs.raison, motive.messagerie.raison]).toEqual([
      "mere-non-trouvee",
      "exploitant-inconnu",
      "mere-non-trouvee",
    ]);
    // Without the web name's record, its layers are « not determined »; the domain's stay.
    expect(radiographieDe(domaine, null, { societes: new Map(), as: new Map(), ministeres: new Map() }).web).toBeNull();
  });
});
