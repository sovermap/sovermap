// Tests of the companies' pages' data (D.2): made-up indexes, documentation names (RFC 2606), no network.
import { describe, expect, it } from "vitest";
import { adressePropre } from "@/lib/adresse-propre";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import {
  aDesVues,
  adresseSociete,
  estCleSociete,
  filtreDe,
  filtrerPerimetre,
  lireDomainesSociete,
  PAR_PAGE,
  pageDe,
  parMinistere,
  REGLES_SOCIETE,
  societesTriees,
} from "@/lib/donnees/societes";

describe("the companies' pages (D.2)", () => {
  it("accepts a referential key only, as the address of a company", () => {
    expect(estCleSociete("ovh-sas")).toBe(true);
    expect(estCleSociete("OVH")).toBe(false);
    expect(estCleSociete("../etat")).toBe(false);
    expect(estCleSociete("")).toBe(false);
  });

  it("reads a company's domains, checked: the file must be that company's", () => {
    expect(
      lireDomainesSociete({ exploitant: "hebergeur", domaines: ["b.example", "a.example", 3, "<b>"] }, "hebergeur"),
    ).toEqual(["b.example", "a.example"]);
    expect(lireDomainesSociete({ exploitant: "autre", domaines: [] }, "hebergeur")).toBeNull();
    expect(lireDomainesSociete([], "hebergeur")).toBeNull();
  });

  it("lists the companies in alphabetical order of their names, never by their number of sites", () => {
    const index = lireIndexSocietes({
      zeta: {
        nom: "Zêta Hébergement",
        pays: "FR",
        mere: null,
        paysMere: null,
        categorie: "non déterminé",
        domaines: 900,
      },
      alpha: { nom: "Étoile Réseau", pays: "FR", mere: "alpha", paysMere: "FR", categorie: "France", domaines: 2 },
      beta: { nom: "Bêta Cloud", pays: "US", mere: "beta", paysMere: "US", categorie: "hors d'Europe", domaines: 50 },
    });
    expect(societesTriees(index ?? new Map()).map(([cle]) => cle)).toEqual(["beta", "alpha", "zeta"]);
  });

  it("cuts a long list into pages, and falls back to the first page on an odd page number", () => {
    const liste = Array.from({ length: PAR_PAGE * 2 + 5 }, (_, i) => `d${i}.example`);
    expect(pageDe(liste, 3)).toMatchObject({ page: 3, pages: 3, elements: liste.slice(PAR_PAGE * 2) });
    expect(pageDe(liste, 9).page).toBe(1);
    expect(pageDe(liste, Number.NaN).page).toBe(1);
    expect(pageDe([], 1)).toEqual({ elements: [], page: 1, pages: 1 });
  });

  it("narrows a long list to the « État » perimeter's domains or to the others, keeping the order (F.5)", () => {
    const liste = ["a.gouv.example", "b.example", "c.gouv.example", "d.example"];
    const etat = new Set(["a.gouv.example", "c.gouv.example", "z.gouv.example"]);
    expect(filtrerPerimetre(liste, etat, "tout")).toEqual(liste);
    expect(filtrerPerimetre(liste, etat, "etat")).toEqual(["a.gouv.example", "c.gouv.example"]);
    expect(filtrerPerimetre(liste, etat, "autres")).toEqual(["b.example", "d.example"]);
    expect(filtrerPerimetre([], etat, "etat")).toEqual([]);
  });

  it("says when a list has views: some domains of the « État » perimeter, and some that are not (F.5)", () => {
    expect(aDesVues(5, 3)).toBe(true);
    expect(aDesVues(5, 0)).toBe(false);
    expect(aDesVues(5, 5)).toBe(false);
    expect(aDesVues(0, 0)).toBe(false);
  });

  it("counts a list's domains by ministry: every one that holds a domain, in alphabetical order, never ranked (F.5)", () => {
    const ministere = (nom: string, domaines: string[]) => ({ id: nom, nom, slug: nom.toLowerCase(), domaines });
    const ministeres = [
      ministere("Ministère D", ["c.example"]),
      ministere("Ministère B", ["a.example", "b.example"]),
      ministere("Ministère A", ["a.example", "b.example", "x.example"]),
      ministere("Ministère C", ["x.example"]),
      ministere("Ministère É", ["a.example"]),
    ];
    const { ministeres: comptes } = parMinistere(["a.example", "b.example", "c.example"], ministeres);
    // The counts are 2, 2, 1, 1 in the order of the names: no ranking by count, and none without a domain here (C).
    expect(comptes.map((x) => [x.ministere.nom, x.nombre])).toEqual([
      ["Ministère A", 2],
      ["Ministère B", 2],
      ["Ministère D", 1],
      ["Ministère É", 1],
    ]);
  });

  it("keeps every ministry, with no cap: a list of 30 ministries shows 30 (F.5)", () => {
    const trente = Array.from({ length: 30 }, (_, i) => ({
      id: `m${i}`,
      nom: `Ministère ${String(i).padStart(2, "0")}`,
      slug: `m${i}`,
      domaines: ["a.example"],
    }));
    const { ministeres } = parMinistere(["a.example"], trente);
    expect(ministeres).toHaveLength(30);
    expect(ministeres.map((x) => x.ministere.nom)).toEqual(trente.map((x) => x.nom));
  });

  it("says how many domains have no ministry, counted from the data and never from a figure written elsewhere (F.5)", () => {
    const ministere = (nom: string, domaines: string[]) => ({ id: nom, nom, slug: nom.toLowerCase(), domaines });
    const ministeres = [
      ministere("Ministère A", ["a.example", "b.example", "elsewhere.example"]),
      ministere("Ministère B", ["b.example"]),
    ];
    // c and d are linked to no ministry; b counts under two ministries without being counted twice as attached.
    expect(parMinistere(["a.example", "b.example", "c.example", "d.example"], ministeres)).toMatchObject({
      sansRattachement: 2,
      total: 4,
    });
    expect(parMinistere(["a.example", "b.example"], ministeres)).toMatchObject({ sansRattachement: 0, total: 2 });
    expect(parMinistere(["c.example"], ministeres)).toEqual({ ministeres: [], sansRattachement: 1, total: 1 });
    expect(parMinistere([], ministeres)).toEqual({ ministeres: [], sansRattachement: 0, total: 0 });
    // A domain listed twice is one domain.
    expect(parMinistere(["a.example", "a.example"], ministeres).total).toBe(1);
  });

  it("writes the address of a page by its own keys, the view first and the page past the first only (G.9)", () => {
    expect(adresseSociete("ovh", 1)).toBe("/societes/ovh");
    expect(adresseSociete("ovh", 2)).toBe("/societes/ovh?page=2");
    expect(adresseSociete("ovh", 1, "etat")).toBe("/societes/ovh?perimetre=etat");
    expect(adresseSociete("ovh", 3, "autres")).toBe("/societes/ovh?perimetre=autres&page=3");
    expect(adresseSociete("ovh", 1, "tout")).toBe("/societes/ovh");
  });

  it("keeps in the address the view and the page it names, in the order of its rules, and drops the rest (G.9)", () => {
    const adresse = (requete: Record<string, string | string[] | undefined>) =>
      adressePropre("/societes/ovh", requete, REGLES_SOCIETE);
    expect(adresse({})).toMatchObject({ adresse: "/societes/ovh", propre: true });
    expect(adresse({ perimetre: "etat", page: "2" })).toMatchObject({
      adresse: "/societes/ovh?perimetre=etat&page=2",
      propre: true,
      valeurs: { perimetre: "etat", page: "2" },
    });
    // The page before the view: the address is rewritten in the order of the rules.
    expect(adresse({ page: "2", perimetre: "autres" })).toMatchObject({
      adresse: "/societes/ovh?perimetre=autres&page=2",
      propre: false,
    });
    // A view that does not exist, the first page written out, a page written another way, a repeated key.
    expect(adresse({ perimetre: "tout" })).toMatchObject({ adresse: "/societes/ovh", propre: false });
    expect(adresse({ perimetre: "ETAT" })).toMatchObject({ adresse: "/societes/ovh", propre: false });
    expect(adresse({ page: "1" })).toMatchObject({ adresse: "/societes/ovh", propre: false });
    expect(adresse({ page: "02" })).toMatchObject({ adresse: "/societes/ovh", propre: false });
    expect(adresse({ page: "1234567" })).toMatchObject({ adresse: "/societes/ovh", propre: false });
    expect(adresse({ perimetre: ["etat", "autres"] })).toMatchObject({ adresse: "/societes/ovh", propre: false });
    expect(adresse({ utm_source: "x", perimetre: "etat" })).toMatchObject({
      adresse: "/societes/ovh?perimetre=etat",
      propre: false,
    });
  });

  it("reads the view of an address from the values its rules kept, every domain when it names none", () => {
    expect(filtreDe({})).toBe("tout");
    expect(filtreDe({ perimetre: "etat" })).toBe("etat");
    expect(filtreDe({ perimetre: "autres", page: "2" })).toBe("autres");
    expect(filtreDe({ perimetre: "autre chose" })).toBe("tout");
  });
});
