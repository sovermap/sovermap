// Which record pages the search engines are offered (lib/a-l-index.ts), and that the pages and the sitemaps never say two
// different things: a page announced in a sitemap may be indexed, one that is not says « noindex », language by language.
// The sitemaps are written by their routes, on made-up data; nothing is read from the network.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as planDesPages } from "@/app/plans/pages.xml/route";
import { GET as planDesRadiographies } from "@/app/plans/radiographies.xml/route";
import { enTeteDuDomaine } from "@/components/pages/Radiographie";
import { enTeteDeSociete } from "@/components/pages/Societe";
import { radiographieALIndex, SEUIL_SOCIETE, societeALIndex, territoireALIndex } from "@/lib/a-l-index";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import { SITES_CHERCHES } from "@/lib/donnees/sites-cherches";
import { chemin, LANGUES } from "@/lib/i18n/langue";
import { estPreparee } from "@/lib/vues";
import { FICHE_A_LA_DEMANDE, FICHE_PREPAREE, FICHE_PREPAREE_EN_FRANCAIS } from "../scripts/lib/fiches-controle";

const donnees = vi.hoisted(() => ({ fichiers: new Map<string, unknown>() }));
vi.mock("@/lib/donnees/lecture", () => ({
  lecteur: {
    etat: async () => ({
      statut: "ok",
      donnees: { date: "2026-12-02", statut: "ok", jours: 1, sommes: {}, brut: {} },
      date: "2026-12-02",
    }),
    fichier: async (chemin: string) => {
      const valeur = donnees.fichiers.get(chemin);
      if (valeur === undefined) return { statut: "absent" };
      if (valeur === "indisponible") return { statut: "indisponible" };
      return { statut: "ok", donnees: valeur, date: "2026-12-02" };
    },
  },
}));

const SITE = "https://sovermap.example";
/** The domains each company serves: how many, and how many of them are the State's. */
const SOCIETES = {
  "une-de-l-etat": { domaines: 1, etat: 1 },
  petite: { domaines: SEUIL_SOCIETE - 1, etat: 0 },
  grande: { domaines: SEUIL_SOCIETE, etat: 0 },
} as const;
const domainesDe = (cle: string, { domaines, etat }: { domaines: number; etat: number }) =>
  Array.from({ length: domaines }, (_, i) => `${cle}-${i}.${i < etat ? "gouv.fr" : "example"}`);

beforeEach(() => {
  vi.stubEnv("SITE_PUBLIC", "open");
  vi.stubEnv("SITE_INDEXING", "open");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
  const repartition = { horsUE: 0, france: 1, ueHorsFrance: 0, nonDetermine: 0, neRepondPas: 0 };
  donnees.fichiers = new Map<string, unknown>([
    ["index/ministeres.json", { "00000000-0000-4000-8000-000000000001": { nom: "Ministère A", domaines: ["a.fr"] } }],
    ["index/pays.json", { US: { domaines: 10, domainesEtat: 7 }, DE: { domaines: 0, domainesEtat: 0 } }],
    [
      "index/territoires.json",
      {
        regions: { "53": { nom: "Bretagne", domaines: 1, conseil: [], repartition } },
        departements: { "35": { nom: "Ille-et-Vilaine", region: "53", domaines: 1, conseil: [], repartition } },
        groupements: {},
      },
    ],
    [
      "index/exploitants.json",
      Object.fromEntries(
        Object.entries(SOCIETES).map(([cle, s]) => [
          cle,
          { nom: cle, pays: "FR", mere: null, categorie: "France", maillons: [], domaines: s.domaines },
        ]),
      ),
    ],
    ...Object.entries(SOCIETES).map(
      ([cle, s]) => [`index/exploitants/${cle}.json`, { exploitant: cle, domaines: domainesDe(cle, s) }] as const,
    ),
    [
      "index/domaines.json",
      {
        domaines: [
          ["impots.gouv.fr", 1, "2026-11-21"],
          ["bnf.fr", 1],
          // A site that people look for, whose domain is not in the State's perimeter that day.
          ["urssaf.fr", 0],
          ["inconnu-de-tous.gouv.fr", 1, "2026-11-21"],
          ["mairie.example", 0],
          ...Object.entries(SOCIETES).flatMap(([cle, s]) => domainesDe(cle, s).map((d, i) => [d, i < s.etat ? 1 : 0])),
        ],
      },
    ],
  ]);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

/** The addresses that a sitemap announces, without the site's own. */
const adresses = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]?.replace(SITE, ""));

describe("the pages offered to an index", () => {
  it("are, among the radiographies, the State's sites that people look for, in French only", () => {
    expect(SITES_CHERCHES).toContain("impots.gouv.fr");
    expect(radiographieALIndex("fr", "impots.gouv.fr", true)).toBe(true);
    expect(radiographieALIndex("en", "impots.gouv.fr", true)).toBe(false);
    expect(radiographieALIndex("fr", "impots.gouv.fr", false)).toBe(false);
    expect(radiographieALIndex("fr", "inconnu-de-tous.gouv.fr", true)).toBe(false);
  });

  it("are, among the companies, those that serve a site of the State, or enough public sites", () => {
    expect(societeALIndex({ domaines: 1, etat: 1 })).toBe(true);
    expect(societeALIndex({ domaines: SEUIL_SOCIETE - 1, etat: 0 })).toBe(false);
    expect(societeALIndex({ domaines: SEUIL_SOCIETE, etat: 0 })).toBe(true);
    expect(societeALIndex({ domaines: 1, etat: null })).toBe(true);
  });
});

describe("the sitemaps and the pages", () => {
  it("announce the same radiographies: those that may be indexed, each with the day of its last change", async () => {
    const xml = await (await planDesRadiographies()).text();
    expect(adresses(xml)).toEqual(["/radiographie/impots.gouv.fr", "/radiographie/bnf.fr"]);
    expect(xml).toContain(
      "<loc>https://sovermap.example/radiographie/impots.gouv.fr</loc><lastmod>2026-11-21</lastmod>",
    );
    expect(xml).not.toContain("hreflang");
    const etat = new Set(["impots.gouv.fr", "bnf.fr", "inconnu-de-tous.gouv.fr"]);
    for (const langue of LANGUES) {
      for (const domaine of ["impots.gouv.fr", "bnf.fr", "urssaf.fr", "inconnu-de-tous.gouv.fr", "mairie.example"]) {
        const page = enTeteDuDomaine(langue, { domaine, nomWeb: domaine, web: null }, etat.has(domaine));
        expect(page.horsIndex, `${langue} : ${domaine}`).toBe(
          !adresses(xml).includes(chemin(langue, `/radiographie/${domaine}`)),
        );
      }
    }
  });

  it("announce the same companies, régions and départements, in the languages where they may be indexed", async () => {
    const plan = adresses(await (await planDesPages()).text());
    const societes = lireIndexSocietes(donnees.fichiers.get("index/exploitants.json"));
    if (societes === null) throw new Error("index des sociétés");
    for (const langue of LANGUES) {
      for (const [cle, { domaines, etat }] of Object.entries(SOCIETES)) {
        const page = enTeteDeSociete(langue, cle, societes, { domaines, etat }, {});
        expect(page.horsIndex, `${langue} : ${cle}`).toBe(!plan.includes(chemin(langue, `/societes/${cle}`)));
      }
      for (const territoire of ["/regions/53-bretagne", "/departements/35-ille-et-vilaine"])
        expect(plan.includes(chemin(langue, territoire)), `${langue} : ${territoire}`).toBe(territoireALIndex(langue));
      // The lists, a ministry, a country that serves at least one domain: in both languages.
      for (const adresse of ["/", "/societes", "/ministeres/ministere-a", "/pays/etats-unis", "/methode"])
        expect(plan, langue).toContain(chemin(langue, adresse));
    }
    expect(plan.filter((a) => a?.includes("/societes/")).sort()).toEqual([
      "/en/societes/grande",
      "/en/societes/une-de-l-etat",
      "/societes/grande",
      "/societes/une-de-l-etat",
    ]);
    expect(plan).not.toContain("/pays/allemagne");
    expect(plan).not.toContain("/mentions-legales");
  });

  it("are an error, never a shorter plan, when a file they need cannot be read", async () => {
    for (const fichier of ["index/exploitants/petite.json", "index/pays.json", "index/ministeres.json"]) {
      const garde = donnees.fichiers.get(fichier);
      donnees.fichiers.set(fichier, "indisponible");
      expect((await planDesPages()).status, fichier).toBe(503);
      donnees.fichiers.set(fichier, garde);
    }
    expect((await planDesPages()).status).toBe(200);
    donnees.fichiers.set("index/domaines.json", "indisponible");
    expect((await planDesRadiographies()).status).toBe(503);
    // The day's perimeter unread: every company keeps its place, as its page does.
    const plan = adresses(await (await planDesPages()).text());
    expect(plan).toContain("/societes/petite");
  });
});

describe("the Radiographies that the control of the production reads", () => {
  it("are each what the control expects: prepared in both languages, in French only, in none", () => {
    const preparees = (domaine: string) => LANGUES.filter((langue) => estPreparee(langue, domaine));
    expect(preparees(FICHE_PREPAREE)).toEqual(["fr", "en"]);
    expect(preparees(FICHE_PREPAREE_EN_FRANCAIS)).toEqual(["fr"]);
    expect(preparees(FICHE_A_LA_DEMANDE)).toEqual([]);
  });
});
