// A company's page, rendered with made-up data (documentation names, RFC 2606): the views of its long list, the
// ministries of its « État » perimeter's domains, the redirect of a view that holds nothing, the field that narrows a
// page, and the page that never depends on the « État » index to be shown. The reader of the data and Next's own
// navigation functions are replaced; nothing is read from the network.
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PageMinistere } from "@/components/pages/Ministere";
import { enTeteDeSociete, PageSociete } from "@/components/pages/Societe";
import { PageSocieteVue } from "@/components/pages/SocieteVue";
import type { IndexSocietes, SocieteIndex } from "@/lib/donnees/radiographie";
import { REMPLACEES } from "@/lib/donnees/societes-remplacees";
import referentiel from "@/referentiels/societes.json";
import { fichiersDesFiches } from "./fiches-essai";
import { rendreServeur, sansAttaches } from "./rendu-serveur";

const NBSP = " ";

/**
 * The files of the made-up day, by path; the word « indisponible » stands for a file that cannot be read. `date`: a test
 * that reads the journal takes a day of its own, as the pages read the last days once for each published day.
 */
const donnees = vi.hoisted(() => ({
  fichiers: new Map<string, unknown>(),
  date: "2026-12-02",
  sommes: {} as Record<string, string>,
}));

vi.mock("@/lib/donnees/lecture", () => ({
  lecteur: {
    etat: async () => ({
      statut: "ok",
      donnees: { date: donnees.date, statut: "ok", jours: 1, sommes: donnees.sommes, brut: {} },
      date: donnees.date,
    }),
    fichier: async (chemin: string) => {
      const valeur = donnees.fichiers.get(chemin);
      if (valeur === undefined) return { statut: "absent" };
      if (valeur === "indisponible") return { statut: "indisponible" };
      return { statut: "ok", donnees: valeur, date: donnees.date };
    },
  },
}));
vi.mock("next/navigation", () => ({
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
vi.mock("@/components/coque/Coque", async () => {
  const { createElement: element } = await import("react");
  return { Coque: ({ children }: { children?: ReactNode }) => element("div", null, children) };
});

const MINISTERE = (n: number) => `00000000-0000-0000-0000-00000000000${n}`;

/** The made-up day: «exemple» serves 3 « État » domains and 2 others; «toutetat» only « État »; «sansetat» none. */
function jourDeLEssai(options: { domainesEtat?: unknown } = {}) {
  const societe = (nom: string, domaines: number) => ({
    nom,
    pays: "FR",
    mere: null,
    paysMere: null,
    categorie: "France",
    maillons: [],
    controle: null,
    mereCherchee: null,
    domaines,
  });
  const grande = [
    ...Array.from({ length: 22 }, (_, i) => `g${i}.gouv.example`),
    ...Array.from({ length: 5 }, (_, i) => `h${i}.example`),
  ];
  donnees.fichiers.clear();
  donnees.date = "2026-12-02";
  donnees.sommes = {};
  donnees.fichiers.set("index/exploitants.json", {
    exemple: societe("Exemple SA", 5),
    toutetat: societe("Tout État SA", 2),
    sansetat: societe("Sans État SA", 2),
    grande: societe("Grande SA", grande.length),
  });
  donnees.fichiers.set("index/exploitants/exemple.json", {
    exploitant: "exemple",
    domaines: ["a.gouv.example", "b.gouv.example", "c.gouv.example", "d.example", "e.example"],
  });
  donnees.fichiers.set("index/exploitants/toutetat.json", {
    exploitant: "toutetat",
    domaines: ["a.gouv.example", "b.gouv.example"],
  });
  donnees.fichiers.set("index/exploitants/sansetat.json", {
    exploitant: "sansetat",
    domaines: ["d.example", "e.example"],
  });
  donnees.fichiers.set("index/exploitants/grande.json", { exploitant: "grande", domaines: grande });
  donnees.fichiers.set(
    "index/domaines.json",
    options.domainesEtat ?? {
      domaines: [
        ...["a.gouv.example", "b.gouv.example", "c.gouv.example", ...grande.slice(0, 22)].map((d) => [d, 1]),
        ...["d.example", "e.example", ...grande.slice(22)].map((d) => [d, 0]),
      ],
    },
  );
  // The Référentiel: Justice has a and b, Culture has a, Armées has b; c has no ministry. The counts (2, 1, 1) and the
  // alphabetical order do not put the ministries in the same order: the page cannot be a ranking.
  donnees.fichiers.set("index/ministeres.json", {
    [MINISTERE(1)]: { nom: "Ministère de la Justice", domaines: ["a.gouv.example", "b.gouv.example"] },
    [MINISTERE(2)]: { nom: "Ministère des Armées", domaines: ["b.gouv.example"] },
    [MINISTERE(3)]: { nom: "Ministère de la Culture", domaines: ["a.gouv.example", "d.example"] },
    [MINISTERE(4)]: { nom: "Ministère sans domaine servi ici", domaines: ["z.gouv.example"] },
  });
}

// The page prepared at build takes no query; an address that carries one is the page of the routing's rewrite
// (lib/vues.ts), which reads it.
const page = async (cle: string, langue: "fr" | "en", requete: Record<string, string> = {}) =>
  rendreServeur(
    Object.keys(requete).length === 0
      ? await PageSociete({ langue, params: Promise.resolve({ cle }) })
      : await PageSocieteVue({ langue, params: Promise.resolve({ cle }), searchParams: Promise.resolve(requete) }),
  );
const echec = async (cle: string, requete: Record<string, string>) => {
  try {
    await page(cle, "fr", requete);
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
  return "aucun échec";
};

const environnement = { ...process.env };
beforeEach(() => {
  process.env["SITE_PUBLIC"] = "open";
  process.env["SITE_INDEXING"] = "open";
  jourDeLEssai();
});
afterEach(() => {
  process.env = { ...environnement };
});

describe("the ministries of a company's « État » perimeter domains", () => {
  it("come before the list, all of them, in alphabetical order, each with its count", async () => {
    const html = await page("exemple", "fr");
    expect(html.indexOf('id="titre-ministeres"')).toBeGreaterThan(0);
    expect(html.indexOf('id="titre-ministeres"')).toBeLessThan(html.indexOf('id="titre-domaines"'));
    expect(html).toContain("Les domaines de l’État, par ministère");
    const bloc = html.slice(html.indexOf('id="titre-ministeres"'), html.indexOf('id="titre-domaines"'));
    const noms = [...bloc.matchAll(/<a [^>]*>([^<]+)<\/a>/g)].map((m) => m[1]);
    const ordre = new Intl.Collator("fr", { sensitivity: "base", numeric: true });
    // Three ministries touched (the fourth holds none of this company's domains), in the list's alphabetical order,
    // which is not the order of their counts (2, 1, 1 would put Justice first).
    expect(noms).toEqual(
      ["Ministère de la Justice", "Ministère des Armées", "Ministère de la Culture"].sort(ordre.compare),
    );
    expect(noms[0]).not.toBe("Ministère de la Justice");
    // Culture links `d.example`, which is outside the perimeter: it counts for its one « État » domain only.
    expect(bloc).toContain("<dd>2</dd>");
    expect([...bloc.matchAll(/<dd>1<\/dd>/g)]).toHaveLength(2);
  });

  it("say how many of the « État » domains have no ministry, with true figures, and nothing when all have one", async () => {
    // a, b and c are « État » domains; c is linked to no ministry.
    expect(await page("exemple", "fr")).toContain(
      `Un de ces 3${NBSP}domaines ne dépend d’aucun ministère dans cet annuaire.`,
    );
    expect(await page("exemple", "en")).toContain("One of these 3 domains belongs to no ministry in that directory.");
    donnees.fichiers.set("index/ministeres.json", {
      [MINISTERE(1)]: {
        nom: "Ministère de la Justice",
        domaines: ["a.gouv.example", "b.gouv.example", "c.gouv.example"],
      },
    });
    expect(await page("exemple", "fr")).not.toContain("d’aucun ministère");
    donnees.fichiers.set("index/ministeres.json", {
      [MINISTERE(1)]: { nom: "Ministère de la Justice", domaines: ["a.gouv.example"] },
    });
    expect(await page("exemple", "fr")).toContain(
      `2 de ces 3${NBSP}domaines ne dépendent d’aucun ministère dans cet annuaire.`,
    );
  });

  it("are drawn as every pair of a name and its value, and have the French name marked as such on an English page only", async () => {
    expect(await page("exemple", "fr")).not.toContain('lang="fr"');
    const en = await page("exemple", "en");
    const bloc = en.slice(en.indexOf('id="titre-ministeres"'), en.indexOf('id="titre-domaines"'));
    expect(bloc).toContain('class="paires"');
    expect([...bloc.matchAll(/<a [^>]*lang="fr"[^>]*>/g)]).toHaveLength(3);
    expect(bloc).toContain("French government domains, by ministry");
  });

  it("are absent for a company with no « État » domain, and when the Référentiel cannot be read", async () => {
    expect(await page("sansetat", "fr")).not.toContain("titre-ministeres");
    donnees.fichiers.set("index/ministeres.json", "indisponible");
    expect(await page("exemple", "fr")).not.toContain("titre-ministeres");
  });
});

describe("the views of a long list", () => {
  it("are three choices in a list, the current one no link, the others not followed by the engines", async () => {
    const html = await page("exemple", "fr", { perimetre: "etat" });
    const debutNav = html.indexOf('<nav class="filtres-perimetre"');
    const nav = html.slice(debutNav, html.indexOf("</nav>", debutNav));
    expect(nav).toContain("<ul>");
    expect([...nav.matchAll(/<li>/g)]).toHaveLength(3);
    expect(nav).toContain(`<span aria-current="page">Domaines de l’État (3)</span>`);
    const liens = [...nav.matchAll(/<a [^>]*>/g)].map((m) => m[0]);
    expect(liens).toHaveLength(2);
    expect(liens.find((l) => l.includes('href="/societes/exemple"'))).not.toContain("nofollow");
    expect(liens.find((l) => l.includes("perimetre=autres"))).toContain('rel="nofollow"');
    // The view holds the « État » domains only.
    expect(html).toContain("a.gouv.example");
    expect(html).not.toContain("d.example");
  });

  it("are not offered by a company whose domains are all of one kind", async () => {
    expect(await page("toutetat", "fr")).not.toContain("filtres-perimetre");
    expect(await page("sansetat", "fr")).not.toContain("filtres-perimetre");
  });

  it("answer a 307 to the address without a view when they hold nothing: tomorrow's list may have one", async () => {
    expect(await echec("toutetat", { perimetre: "etat" })).toBe("REDIRECT 307 /societes/toutetat");
    expect(await echec("toutetat", { perimetre: "autres" })).toBe("REDIRECT 307 /societes/toutetat");
    expect(await echec("sansetat", { perimetre: "etat" })).toBe("REDIRECT 307 /societes/sansetat");
    // A view that holds something is a page.
    expect(await echec("exemple", { perimetre: "etat" })).toBe("aucun échec");
    expect(await echec("exemple", { perimetre: "autres" })).toBe("aucun échec");
  });

  it("answer a 307 when the day's set could not be read, which says nothing about the page", async () => {
    donnees.fichiers.set("index/domaines.json", "indisponible");
    expect(await echec("exemple", { perimetre: "etat" })).toBe("REDIRECT 307 /societes/exemple");
  });

  it("keep a page past the end of a view as a 307 that keeps the view", async () => {
    expect(await echec("exemple", { perimetre: "etat", page: "3" })).toBe(
      "REDIRECT 307 /societes/exemple?perimetre=etat",
    );
  });
});

describe("the page of an operator that the day names differently", () => {
  it("leads to the operator that took its place, in its language, and stays « not found » without it", async () => {
    for (const [langue, vers] of [
      ["fr", "/societes/imperva-inc"],
      ["en", "/en/societes/imperva-inc"],
    ] as const) {
      await expect(page("incapsula-inc", langue)).rejects.toThrow("NOT_FOUND");
      const index = donnees.fichiers.get("index/exploitants.json") as Record<string, unknown>;
      donnees.fichiers.set("index/exploitants.json", { ...index, "imperva-inc": index["exemple"] });
      await expect(page("incapsula-inc", langue)).rejects.toThrow(`REDIRECT 308 ${vers}`);
      jourDeLEssai();
    }
  });

  it("names operators of the table only, none of which was replaced itself", () => {
    for (const [cle, vers] of REMPLACEES) {
      expect(Object.keys(referentiel.societes), vers).toContain(vers);
      expect(REMPLACEES.has(vers), cle).toBe(false);
    }
  });
});

describe("the page of a ministry whose name changed", () => {
  it("leads to the page of its new name, in its language, and stays « not found » for an address never held", async () => {
    donnees.fichiers.set("index/ministeres.json", {
      "da1d6275-6710-485d-a249-282cac69dfe7": { nom: "Ministère de la Culture et du Patrimoine", domaines: [] },
    });
    const ministere = (langue: "fr" | "en", slug: string) =>
      PageMinistere({ langue, params: Promise.resolve({ slug }), searchParams: Promise.resolve({}) });
    const vers = "/ministeres/ministere-de-la-culture-et-du-patrimoine";
    await expect(ministere("fr", "ministere-de-la-culture")).rejects.toThrow(`REDIRECT 308 ${vers}`);
    await expect(ministere("en", "ministere-de-la-culture")).rejects.toThrow(`REDIRECT 308 /en${vers}`);
    await expect(ministere("fr", "ministere-de-la-mer")).rejects.toThrow("NOT_FOUND");
  });
});

describe("a company's page and the « État » index", () => {
  it("is rendered without its views and its ministries when the index cannot be read (too large, unreadable)", async () => {
    donnees.fichiers.set("index/domaines.json", "indisponible");
    for (const langue of ["fr", "en"] as const) {
      const html = await page("exemple", langue);
      expect(html).toContain("a.gouv.example");
      expect(html).not.toContain("filtres-perimetre");
      expect(html).not.toContain("titre-ministeres");
    }
  });

  it("is rendered the same when the index is not published or is not the index", async () => {
    donnees.fichiers.delete("index/domaines.json");
    expect(await page("exemple", "fr")).not.toContain("titre-ministeres");
    donnees.fichiers.set("index/domaines.json", { pas: "l’index" });
    expect(await page("exemple", "fr")).not.toContain("filtres-perimetre");
  });

  it("leads each domain to its French Radiographie, said by its language, in English without the index", async () => {
    donnees.fichiers.set("index/domaines.json", "indisponible");
    const html = await page("exemple", "en");
    expect(html).toContain('href="/radiographie/a.gouv.example"');
    expect(html).toContain('hrefLang="fr"');
    donnees.fichiers.delete("index/domaines.json");
    jourDeLEssai();
    // With the index, an « État » domain has its English Radiographie.
    expect(await page("exemple", "en")).toContain('href="/en/radiographie/a.gouv.example"');
  });
});

describe("what a company's page says first", () => {
  it("says how many domains it serves, how many are the State's, and where its headquarters is", async () => {
    const faits = (html: string) =>
      [...sansAttaches(html).matchAll(/<dt>([^<]*)<\/dt><dd><b class="case-[a-z]+">([^<]*)<\/b>/g)].map(
        ([, mot, valeur]) => `${mot} : ${valeur}`.replaceAll(NBSP, " "),
      );
    expect(faits(await page("exemple", "fr"))).toEqual([
      "Domaines d’organismes publics servis : 5",
      "Dont domaines de l’État : 3",
      "Siège de l’exploitant : France",
    ]);
    expect(faits(await page("exemple", "en"))).toEqual([
      "French public-sector domains served : 5",
      "Of these, government domains : 3",
      "Operator’s headquarters : France",
    ]);
    // Without the « État » index, it does not say « 0 »: it leaves the State out.
    donnees.fichiers.set("index/domaines.json", "indisponible");
    expect(faits(await page("exemple", "fr"))).toEqual([
      "Domaines d’organismes publics servis : 5",
      "Siège de l’exploitant : France",
    ]);
  });

  it("says the last day a domain came to it or left it, on the prepared page only", async () => {
    donnees.date = "2026-12-05";
    donnees.sommes = { "journal/2026/12/2026-12-04.json": "x", "journal/2026/12/2026-12-05.json": "x" };
    const changement = (domaine: string, avant: string, apres: string) => ({
      domaine,
      couche: "adresses",
      avant: `France|false|${avant}|`,
      apres: `France|false|${apres}|`,
    });
    const jour = (date: string, changements: unknown[]) => ({
      date,
      etatInitial: false,
      reglesChangees: false,
      changements,
    });
    donnees.fichiers.set(
      "journal/2026/12/2026-12-04.json",
      jour("2026-12-04", [
        changement("a.gouv.example", "sansetat", "exemple"),
        changement("e.example", "exemple", "grande"),
      ]),
    );
    donnees.fichiers.set("journal/2026/12/2026-12-05.json", jour("2026-12-05", []));
    // The day's records of the two domains: the layers that the journal does not name are read there.
    for (const [chemin, contenu] of fichiersDesFiches([
      ["a.gouv.example", "exemple"],
      ["e.example", "grande"],
    ]))
      donnees.fichiers.set(chemin, contenu);
    const html = (await page("exemple", "fr")).replaceAll(NBSP, " ");
    expect(html).toContain(
      "Derniers changements, notés le 4 décembre 2026 : un domaine a rejoint cet exploitant, un autre l’a quitté.",
    );
    expect(html).toContain('href="/journal/2026-12-04"');
    expect(await page("exemple", "fr", { perimetre: "etat" })).not.toContain("Dernier changement");
    // A company that nothing reached nor left says nothing.
    expect(await page("toutetat", "fr")).not.toContain("Dernier changement");
  });
});

describe("the field that narrows a page of the list", () => {
  it("is offered for a page of more than twenty domains, disabled until the page runs, with its status line and its note without script", async () => {
    const html = await page("grande", "fr");
    expect(html).toContain('class="filtre-liste"');
    expect(html).toMatch(/<input [^>]*disabled=""/);
    expect(html).toContain('role="status"');
    expect(html).toContain("<noscript>");
    expect(html).toContain(
      "Cette recherche demande JavaScript. Sans lui, tous les domaines de la page restent affichés.",
    );
    const en = await page("grande", "en");
    expect(en).toContain("Search this page");
    expect(en).toContain("This search needs JavaScript");
  });

  it("is not offered for a short page", async () => {
    expect(await page("exemple", "fr")).not.toContain("filtre-liste");
  });
});

describe("what a view says of itself in its <head>", () => {
  const fiche = (nom: string, mere: string | null, controle: string | null = null) =>
    ({ nom, pays: "FR", mere, paysMere: "FR", categorie: "France", maillons: [], controle }) as unknown as SocieteIndex;
  const societes: IndexSocietes = new Map([
    ["exemple", fiche("Exemple SA", null)],
    ["fille", fiche("Fille SA", "groupe")],
    ["groupe", fiche("Groupe SA", "groupe")],
    ["controlee", fiche("Contrôlée SA", "caisse", "Établissement public de l’État.")],
    ["caisse", fiche("Caisse des exemples", "caisse", "Établissement public de l’État.")],
  ]);
  const entete = (langue: "fr" | "en", valeurs: Record<string, string>, cle = "exemple") =>
    enTeteDeSociete(langue, cle, societes, { domaines: 5, etat: 3 }, valeurs);

  it("announces a parent company in its tab only when there is one: a public body that controls a company is none", () => {
    expect(entete("fr", {}, "fille").titre).toContain(`Fille SA${NBSP}: maison mère, siège`);
    for (const cle of ["exemple", "groupe", "controlee"])
      expect(entete("fr", {}, cle).titre, cle).not.toContain("maison mère");
  });

  it("gives a view its own title, keeps it out of the index and leads to the whole list as its canonical address", () => {
    const liste = entete("fr", {});
    const vue = entete("fr", { perimetre: "etat" });
    expect(liste.horsIndex).toBe(false);
    expect(vue.horsIndex).toBe(true);
    expect(vue.titre).toBe(`Exemple SA${NBSP}: les domaines de l’État servis`);
    expect(vue.titre).not.toBe(liste.titre);
    expect(entete("fr", { perimetre: "autres" }).titre).toContain("les autres domaines servis");
    expect(vue.adresse).toBe(liste.adresse);
    expect(entete("en", { perimetre: "etat" }).titre).toBe("Exemple SA: French government domains served");
  });

  it("gives a page past the first its own address and its number, out of the index", () => {
    const suite = enTeteDeSociete("fr", "exemple", societes, { domaines: 5000, etat: 3 }, { page: "2" });
    expect(suite.adresse).toBe("/societes/exemple?page=2");
    expect(suite.titre).toContain("2");
    expect(suite.horsIndex).toBe(true);
  });

  it("keeps out of the index a company that serves no site of the State and few others, in both languages", () => {
    const horsIndex = (domaines: number, etat: number | null, langue: "fr" | "en" = "fr") =>
      enTeteDeSociete(langue, "exemple", societes, { domaines, etat }, {}).horsIndex;
    expect(horsIndex(1, 1)).toBe(false);
    expect(horsIndex(14, 0)).toBe(true);
    expect(horsIndex(14, 0, "en")).toBe(true);
    expect(horsIndex(15, 0)).toBe(false);
    // The day's perimeter could not be read: nothing says that the page should leave the index.
    expect(horsIndex(1, null)).toBe(false);
  });
});
