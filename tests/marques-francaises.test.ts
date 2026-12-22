// The official names of the ministries on the English pages (F.15; WCAG 3.1.2, language of parts): each one stays in
// French and is marked as such wherever it is shown (the list, a ministry's page and its breadcrumb, the comparison's
// columns, options and heading, a company's block, a Radiographie); on a French page, nothing is marked. A made-up day
// (documentation names), the reader of the data and Next's navigation replaced; nothing is read from the network.
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FilAriane } from "@/components/coque/FilAriane";
import { PageComparer } from "@/components/pages/Comparer";
import { PageMinistere } from "@/components/pages/Ministere";
import { PageMinisteres } from "@/components/pages/Ministeres";
import { VueRadiographie } from "@/components/radiographie/Radiographie";
import type * as MinistereLecture from "@/lib/donnees/ministere-lecture";
import type { Ministere } from "@/lib/donnees/ministeres";
import type { Radiographie } from "@/lib/donnees/radiographie";

const NBSP = " ";
const CULTURE = "Ministère de la Culture";
const CNCT = "Centre national de contre-terrorisme (CNCT)";

const jour = vi.hoisted(() => ({
  ministeres: [] as Ministere[],
  fichiers: new Map<string, unknown>(),
}));

vi.mock("@/lib/donnees/lecture", () => ({
  lecteur: {
    etat: async () => ({
      statut: "ok",
      donnees: { date: "2026-12-02", statut: "ok", jours: 1, sommes: {}, brut: {} },
      date: "2026-12-02",
    }),
    fichier: async (chemin: string) => {
      const valeur = jour.fichiers.get(chemin);
      return valeur === undefined ? { statut: "absent" } : { statut: "ok", donnees: valeur, date: "2026-12-02" };
    },
  },
}));
vi.mock("@/lib/donnees/ministere-lecture", async (original) => ({
  ...(await original<typeof MinistereLecture>()),
  listeMinisteres: async () => jour.ministeres,
  ministereDe: async (slug: string) => jour.ministeres.find((m) => m.slug === slug) ?? null,
  domainesServis: async () => [{ domaine: "a.gouv.example", societe: "exemple", categorie: "France" }],
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => undefined, prefetch: () => undefined }),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (adresse: string) => {
    throw new Error(`REDIRECT 307 ${adresse}`);
  },
  permanentRedirect: (adresse: string) => {
    throw new Error(`REDIRECT 308 ${adresse}`);
  },
}));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next/link", async () => {
  const { createElement: element } = await import("react");
  return {
    // A plain anchor with the link's own attributes (its `prefetch` is no attribute of an anchor).
    default: ({ children, ...proprietes }: Record<string, unknown> & { children?: ReactNode }) =>
      element("a", Object.fromEntries(Object.entries(proprietes).filter(([cle]) => cle !== "prefetch")), children),
  };
});
vi.mock("@/components/coque/Coque", async () => {
  const { createElement: element } = await import("react");
  return { Coque: ({ children }: { children?: ReactNode }) => element("div", null, children) };
});

const environnement = { ...process.env };
beforeEach(() => {
  process.env["SITE_PUBLIC"] = "open";
  jour.ministeres = [
    {
      id: "00000000-0000-0000-0000-000000000001",
      nom: CULTURE,
      slug: "ministere-de-la-culture",
      domaines: ["a.gouv.example"],
    },
    {
      id: "00000000-0000-0000-0000-000000000002",
      nom: CNCT,
      slug: "centre-national-de-contre-terrorisme-cnct",
      domaines: [],
    },
    {
      id: "00000000-0000-0000-0000-000000000003",
      nom: "Un service sans traduction",
      slug: "un-service-sans-traduction",
      domaines: [],
    },
  ];
  jour.fichiers.clear();
  jour.fichiers.set("index/exploitants.json", {
    exemple: {
      nom: "Exemple SA",
      pays: "FR",
      mere: "exemple",
      paysMere: "FR",
      paysRetenu: "FR",
      categorie: "France",
      maillons: [],
      controle: null,
      mereCherchee: null,
      domaines: 1,
    },
  });
  jour.fichiers.set("index/domaines.json", { domaines: [["a.gouv.example", 1]] });
});
afterEach(() => {
  process.env = { ...environnement };
});

const rendre = (element: unknown) => renderToStaticMarkup(element as ReactNode);
const marques = (html: string) => [...html.matchAll(/ lang="fr"/g)].length;

describe("the breadcrumb", () => {
  const miettes = [
    { nom: "Ministères", chemin: "/en/ministeres" },
    { nom: CULTURE, chemin: "/en/ministeres/ministere-de-la-culture", francais: true },
  ];
  it("marks a name of the data in French on an English page, and only on an English page", () => {
    const en = rendre(createElement(FilAriane, { langue: "en", miettes }));
    expect(en).toContain(`<span aria-current="page" lang="fr">${CULTURE}</span>`);
    expect(en).not.toMatch(/<a [^>]*lang="fr"[^>]*>Ministères</);
    const intermediaire = rendre(
      createElement(FilAriane, {
        langue: "en",
        miettes: [
          { ...miettes[1]!, chemin: "/x" },
          { nom: "Fin", chemin: "/y" },
        ],
      }),
    );
    expect(intermediaire).toMatch(new RegExp(`<a [^>]*lang="fr"[^>]*>${CULTURE}</a>`));
    expect(marques(rendre(createElement(FilAriane, { langue: "fr", miettes })))).toBe(0);
  });
});

describe("the list of the ministries", () => {
  const liste = (langue: "fr" | "en") => PageMinisteres({ langue, searchParams: Promise.resolve({}) });

  it("marks each name in French on the English page, with its descriptive translation on a line of its own", async () => {
    jour.fichiers.set("index/ministeres.json", {
      [jour.ministeres[0]!.id]: { nom: CULTURE, domaines: ["a.gouv.example"] },
      [jour.ministeres[1]!.id]: { nom: CNCT, domaines: [] },
      [jour.ministeres[2]!.id]: { nom: "Un service sans traduction", domaines: [] },
    });
    const en = rendre(await liste("en"));
    expect(marques(en)).toBe(3);
    expect(en).toContain('<span class="liste-controle">Ministry of Culture</span>');
    expect(en).toContain('<span class="liste-controle">National Counter-Terrorism Centre</span>');
    // No translation for a name that has none, and never two brackets in a row, nor one inside another.
    expect([...en.matchAll(/liste-controle/g)]).toHaveLength(2);
    expect(en).not.toMatch(/\)\s*\(/);
    expect(en).not.toMatch(/\([^)]*\([^)]*\)/);
    expect(en).toContain("the translation under each name is descriptive, not an official name");
  });

  it("marks and translates nothing on the French page", async () => {
    jour.fichiers.set("index/ministeres.json", {
      [jour.ministeres[0]!.id]: { nom: CULTURE, domaines: ["a.gouv.example"] },
    });
    const fr = rendre(await liste("fr"));
    expect(marques(fr)).toBe(0);
    expect(fr).not.toContain('liste-controle">Ministry');
  });
});

describe("a ministry's page", () => {
  it("marks its name in its heading and its breadcrumb on the English page, and says the translation is no official name", async () => {
    jour.fichiers.set("index/ministeres.json", {
      [jour.ministeres[0]!.id]: { nom: CULTURE, domaines: ["a.gouv.example"] },
    });
    const html = rendre(
      await PageMinistere({
        langue: "en",
        params: Promise.resolve({ slug: "ministere-de-la-culture" }),
        searchParams: Promise.resolve({}),
      }),
    );
    expect(html).toContain(`<span aria-current="page" lang="fr">${CULTURE}</span>`);
    // The landmark of the title (an aria-hidden drawing) comes first in the heading, and the name stays marked French.
    expect(html).toMatch(
      /<h1 lang="fr" data-titre-page="" class="titre-page titre-marque"><svg [^>]*aria-hidden="true"/,
    );
    expect(html).toContain(`</svg><span>${CULTURE}</span></h1>`);
    expect(html).toContain("In English, descriptively: Ministry of Culture. Not an official name.");
    const fr = rendre(
      await PageMinistere({
        langue: "fr",
        params: Promise.resolve({ slug: "ministere-de-la-culture" }),
        searchParams: Promise.resolve({}),
      }),
    );
    expect(marques(fr)).toBe(0);
    // The translation is for the English page: the French page never shows it.
    expect(fr).not.toContain("En anglais, description");
  });
});

describe("the comparison of two ministries", () => {
  const comparer = (langue: "fr" | "en") =>
    PageComparer({
      langue,
      a: "ministere-de-la-culture",
      b: "un-service-sans-traduction",
    });

  it("marks the names of its options, its column headings and its operators heading on the English page", async () => {
    jour.fichiers.set("index/ministeres.json", {});
    const html = rendre(await comparer("en"));
    // Two selects of three options each, two column headings, two sentences: every name is marked.
    expect([...html.matchAll(/<option [^>]*lang="fr"[^>]*>/g)]).toHaveLength(6);
    expect([...html.matchAll(/<th [^>]*><a [^>]*lang="fr"[^>]*>/g)]).toHaveLength(2);
    expect(html).toContain(`<span lang="fr">${CULTURE}</span>: the operators that serve the most domains`);
    expect(marques(html)).toBe(6 + 2 + 2);
    // The names are the only parts marked: the sentence around them is English.
    expect(html).not.toContain(`lang="fr">${CULTURE}: the operators`);
  });

  it("has no page for a pair out of order, nor for a ministry the day's list does not have", async () => {
    jour.fichiers.set("index/ministeres.json", {});
    const page = (a: string, b: string) => PageComparer({ langue: "fr", a, b });
    await expect(page("un-service-sans-traduction", "ministere-de-la-culture")).rejects.toThrow("NOT_FOUND");
    await expect(page("ministere-de-la-culture", "ministere-de-la-culture")).rejects.toThrow("NOT_FOUND");
    await expect(page("ministere-de-la-culture", "inconnu")).rejects.toThrow("NOT_FOUND");
  });

  it("marks nothing on the French page", async () => {
    jour.fichiers.set("index/ministeres.json", {});
    const html = rendre(await comparer("fr"));
    expect(marques(html)).toBe(0);
    expect(html).toContain(`${CULTURE}${NBSP}: les exploitants`);
  });
});

describe("a layer's verdict with no category", () => {
  it("says the reason once, never « non déterminé » twice", () => {
    const couche = { etat: "ok", mx: [], hotes: [], categorie: "non déterminé", niveau: "non déterminé" };
    const html = rendre(
      createElement(VueRadiographie, {
        r: {
          domaine: "mairie.example",
          nomWeb: "mairie.example",
          perimetre: "État",
          raisons: [],
          ministeres: [],
          autresNoms: 0,
          web: null,
          serveurs: {
            ns: [],
            hotes: [],
            categorie: "non déterminé",
            niveau: "non déterminé",
            raison: null,
            dnssec: null,
          },
          messagerie: { ...couche, raison: "mere-non-trouvee" },
        } as unknown as Radiographie,
        s: {
          collecte: "2026-12-02",
          listes: [],
          dila: null,
          iptoasn: null,
          ris: null,
          referentiels: { as: null, societes: null, cdn: null },
        },
        dates: { domaine: "2026-12-02", nom: "2026-12-02" },
        slugs: new Map(),
        mode: "simple",
        langue: "fr",
      }),
    );
    expect(html).toContain("Maison mère non trouvée</p>");
    expect(html).not.toMatch(/non déterminé, non déterminé/);
  });
});

describe("a Radiographie", () => {
  const radiographie = {
    domaine: "a.gouv.example",
    nomWeb: "a.gouv.example",
    perimetre: "État",
    raisons: [],
    ministeres: [CULTURE],
    autresNoms: 0,
    web: null,
    serveurs: { ns: [], hotes: [], categorie: "non déterminé", niveau: "non déterminé", raison: null, dnssec: null },
    messagerie: {
      etat: "absent",
      mx: [],
      hotes: [],
      categorie: "non déterminé",
      niveau: "non déterminé",
      raison: null,
    },
  } as unknown as Radiographie;
  const vue = (langue: "fr" | "en") =>
    rendre(
      createElement(VueRadiographie, {
        r: radiographie,
        s: {
          collecte: "2026-12-02",
          listes: [],
          dila: null,
          iptoasn: null,
          ris: null,
          referentiels: { as: null, societes: null, cdn: null },
        },
        dates: { domaine: "2026-12-02", nom: "2026-12-02" },
        slugs: new Map([[CULTURE, "ministere-de-la-culture"]]),
        mode: "simple",
        langue,
      }),
    );

  it("marks the ministry's name as French on the English page only", () => {
    expect(vue("en")).toMatch(new RegExp(`<a [^>]*lang="fr"[^>]*>${CULTURE}</a>`));
    expect(vue("fr")).not.toContain('lang="fr"');
  });
});
