// The English pages (plan K): their addresses, the French ones after /en; their links to a Radiographie, English for the
// « État » perimeter only; the countries' names in English.
import { describe, expect, it } from "vitest";
import { filsDe, origineDe } from "@/lib/donnees/atlas";
import { paysDuSlug } from "@/lib/donnees/pays";
import { nomPays } from "@/lib/donnees/radiographie";
import { planDuSite as planDuSiteEn } from "@/lib/i18n/en-textes";
import { planDuSite as planDuSiteFr } from "@/lib/i18n/fr-textes";
import { autreLangue, chemin, cheminFrancais } from "@/lib/i18n/langue";
import { lienRadiographie } from "@/lib/liens";
import { chercher, type Entree } from "@/lib/recherche";
import type { PageDeTexte } from "@/lib/textes";

describe("the addresses of each language", () => {
  it("are the French ones after /en, the same segments, the query and the anchor kept", () => {
    expect(chemin("fr", "/ministeres")).toBe("/ministeres");
    expect(chemin("en", "/")).toBe("/en");
    expect(chemin("en", "/ministeres")).toBe("/en/ministeres");
    expect(chemin("en", "/radiographie/impots.gouv.fr")).toBe("/en/radiographie/impots.gouv.fr");
    expect(chemin("en", "/ministeres/comparer?a=x&b=y")).toBe("/en/ministeres/comparer?a=x&b=y");
    expect(chemin("en", "/methode#ce-que-sovermap-montre")).toBe("/en/methode#ce-que-sovermap-montre");
    expect(chemin("en", "/?a=1")).toBe("/en?a=1");
    expect(autreLangue("fr")).toBe("en");
    expect(autreLangue("en")).toBe("fr");
  });

  it("give back the French address of an English one, and leave the others", () => {
    expect(cheminFrancais("/en")).toBe("/");
    expect(cheminFrancais("/en/ministeres")).toBe("/ministeres");
    expect(cheminFrancais("/en?a=1")).toBe("/?a=1");
    expect(cheminFrancais("/ministeres")).toBe("/ministeres");
    expect(cheminFrancais("/entreprises")).toBe("/entreprises");
    for (const c of ["/", "/pays/etats-unis", "/societes/x?page=2"]) expect(cheminFrancais(chemin("en", c))).toBe(c);
  });
});

describe("the links to a Radiographie", () => {
  const etat = new Set(["impots.gouv.fr"]);

  it("lead in French to the French one, always", () => {
    expect(lienRadiographie("fr", "mairie.example", etat)).toEqual({ href: "/radiographie/mairie.example" });
  });

  it("lead in English to the English one for the « État » perimeter, to the French one, said so, beyond it", () => {
    expect(lienRadiographie("en", "impots.gouv.fr", etat)).toEqual({ href: "/en/radiographie/impots.gouv.fr" });
    expect(lienRadiographie("en", "mairie.example", etat)).toEqual({
      href: "/radiographie/mairie.example",
      hrefLang: "fr",
    });
  });
});

describe("the countries in English", () => {
  it("have their English names, their address keeping the French one", () => {
    expect(nomPays("US")).toBe("États-Unis");
    expect(nomPays("US", "en")).toBe("United States");
    expect(paysDuSlug("etats-unis", "en")).toEqual({ code: "US", nom: "United States" });
    expect(paysDuSlug("united-states", "en")).toBeNull();
    const index = new Map([
      ["US", { domainesEtat: 2 }],
      ["FR", { domainesEtat: 5 }],
    ]);
    expect(filsDe(index, "en").map((f) => f.nom)).toEqual(["United States"]);
    expect(origineDe(index, "en").nom).toBe("France");
  });

  it("are searched in English, each result leading to its English page", () => {
    const entrees: Entree[] = [
      ["p", "United States", "etats-unis"],
      ["d", "impots.gouv.fr", 1],
    ];
    expect(chercher(entrees, "united", 20, "en").map((r) => r.adresse)).toEqual(["/en/pays/etats-unis"]);
    expect(chercher(entrees, "impots", 20, "en").map((r) => r.adresse)).toEqual(["/en/radiographie/impots.gouv.fr"]);
    expect(chercher(entrees, "impots").map((r) => r.adresse)).toEqual(["/radiographie/impots.gouv.fr"]);
  });
});

/** The whole text of a text page, its spaces made plain. */
const texteDe = (p: PageDeTexte): string =>
  p.sections
    .flatMap((s) => s.blocs.flatMap((b) => ("paragraphe" in b ? [b.paragraphe] : b.liste)))
    .map((segments) => segments.map((s) => (typeof s === "string" ? s : "lien" in s ? s.lien : "")).join(""))
    .join(" ")
    .replace(/\s/g, " ");

describe("the English site map (plan K)", () => {
  it("says that the English profiles and the English search keep to the « État » perimeter, the French one unchanged", () => {
    expect(texteDe(planDuSiteEn)).toContain("One hosting profile in English for each French government domain");
    expect(texteDe(planDuSiteEn)).toContain("The profiles of the other measured domains are in French only");
    expect(texteDe(planDuSiteFr)).toContain("Une radiographie par domaine mesuré");
  });
});
