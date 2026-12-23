// A company's page (D.2, F.5), rendered with made-up data (documentation names, RFC 2606): the views of its long list, the
// ministries of its « État » perimeter's domains, the redirect of a view that holds nothing, the field that narrows a
// page, and the page that never depends on the « État » index to be shown. The reader of the data and Next's own
// navigation functions are replaced; nothing is read from the network.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enTeteDeSociete, PageSociete } from "@/components/pages/Societe";
import { PageSocieteVue } from "@/components/pages/SocieteVue";

const NBSP = " ";

/** The files of the made-up day, by path; the word « indisponible » stands for a file that cannot be read. */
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
  renderToStaticMarkup(
    (Object.keys(requete).length === 0
      ? await PageSociete({ langue, params: Promise.resolve({ cle }) })
      : await PageSocieteVue({
          langue,
          params: Promise.resolve({ cle }),
          searchParams: Promise.resolve(requete),
        })) as ReactNode,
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

describe("the ministries of a company's « État » perimeter domains (F.5)", () => {
  it("come before the list, all of them, in alphabetical order, each with its count and its unit", async () => {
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
    expect(bloc).toContain(`>2${NBSP}domaines<`);
    expect([...bloc.matchAll(/>1 domaine</g)]).toHaveLength(2);
  });

  it("say how many of the « État » domains have no ministry, with true figures, and nothing when all have one", async () => {
    // a, b and c are « État » domains; c is linked to no ministry.
    expect(await page("exemple", "fr")).toContain(`1 de ces 3${NBSP}domaines n’a aucun rattachement à un ministère.`);
    expect(await page("exemple", "en")).toContain(`1 of these 3 domains has no link to a ministry.`);
    donnees.fichiers.set("index/ministeres.json", {
      [MINISTERE(1)]: {
        nom: "Ministère de la Justice",
        domaines: ["a.gouv.example", "b.gouv.example", "c.gouv.example"],
      },
    });
    expect(await page("exemple", "fr")).not.toContain("aucun rattachement");
    donnees.fichiers.set("index/ministeres.json", {
      [MINISTERE(1)]: { nom: "Ministère de la Justice", domaines: ["a.gouv.example"] },
    });
    expect(await page("exemple", "fr")).toContain(`2 de ces 3${NBSP}domaines n’ont aucun rattachement à un ministère.`);
  });

  it("have a link of 44 px (its own list class), and the French name marked as such on an English page only", async () => {
    expect(await page("exemple", "fr")).not.toContain('lang="fr"');
    const en = await page("exemple", "en");
    const bloc = en.slice(en.indexOf('id="titre-ministeres"'), en.indexOf('id="titre-domaines"'));
    expect(bloc).toContain('class="liste-par-ministere"');
    expect([...bloc.matchAll(/<a [^>]*lang="fr"[^>]*>/g)]).toHaveLength(3);
    expect(bloc).toContain("French government domains, by ministry");
  });

  it("are absent for a company with no « État » domain, and when the Référentiel cannot be read", async () => {
    expect(await page("sansetat", "fr")).not.toContain("titre-ministeres");
    donnees.fichiers.set("index/ministeres.json", "indisponible");
    expect(await page("exemple", "fr")).not.toContain("titre-ministeres");
  });
});

describe("the views of a long list (F.5)", () => {
  it("are three choices in a list, the current one no link, the others not followed by the engines", async () => {
    const html = await page("exemple", "fr", { perimetre: "etat" });
    const debutNav = html.indexOf('<nav class="filtres-perimetre"');
    const nav = html.slice(debutNav, html.indexOf("</nav>", debutNav));
    expect(nav).toContain("<ul>");
    expect([...nav.matchAll(/<li>/g)]).toHaveLength(3);
    expect(nav).toContain(`<span aria-current="page">Sites de l’État (3)</span>`);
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

describe("the field that narrows a page of the list (F.5)", () => {
  it("is offered for a page of more than twenty domains, disabled until the page runs, with its status line and its note without script", async () => {
    const html = await page("grande", "fr");
    expect(html).toContain('class="filtre-liste"');
    expect(html).toMatch(/<input [^>]*disabled=""/);
    expect(html).toContain('role="status"');
    expect(html).toContain("<noscript>");
    expect(html).toContain(
      `Cette recherche demande JavaScript${NBSP}: sans lui, tous les domaines de la page restent affichés.`,
    );
    const en = await page("grande", "en");
    expect(en).toContain("Search this page");
    expect(en).toContain("This search needs JavaScript");
  });

  it("is not offered for a short page", async () => {
    expect(await page("exemple", "fr")).not.toContain("filtre-liste");
  });
});

describe("what a view says of itself in its <head> (F.5)", () => {
  const entete = (langue: "fr" | "en", valeurs: Record<string, string>) =>
    enTeteDeSociete(langue, "exemple", { nom: "Exemple SA", domaines: 5 }, valeurs);

  it("gives a view its own title, keeps it out of the index and leads to the whole list as its canonical address", () => {
    const liste = entete("fr", {});
    const vue = entete("fr", { perimetre: "etat" });
    expect(liste.horsIndex).toBe(false);
    expect(vue.horsIndex).toBe(true);
    expect(vue.titre).toBe(`Exemple SA${NBSP}: les sites de l’État servis`);
    expect(vue.titre).not.toBe(liste.titre);
    expect(entete("fr", { perimetre: "autres" }).titre).toContain("les autres sites publics");
    expect(vue.adresse).toBe(liste.adresse);
    expect(entete("en", { perimetre: "etat" }).titre).toBe("Exemple SA: the French government websites served");
  });

  it("gives a page past the first its own address and its number, out of the index", () => {
    const suite = enTeteDeSociete("fr", "exemple", { nom: "Exemple SA", domaines: 5000 }, { page: "2" });
    expect(suite.adresse).toBe("/societes/exemple?page=2");
    expect(suite.titre).toContain("2");
    expect(suite.horsIndex).toBe(true);
  });
});
