// The clean address of a page (G.9): a made-up key, a value a page does not use, a repeated key, each answers a 308 to
// the page's one address, so that the CDN keeps one entry per page and view, never one per made-up address.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { adressePropre, type Regles } from "@/lib/adresse-propre";
import { A_LA_DEMANDE } from "@/lib/cache";
import { adresseDe, codeDeLaPage, codeDesMetadonnees, fichiers, pageDeLaRoute } from "./pages-du-site";

const MODE: Regles = { mode: (v) => (v === "expert" ? v : null) };

describe("adressePropre", () => {
  it("keeps an address without a query, and the keys a page reads", () => {
    expect(adressePropre("/qualite", {})).toEqual({ adresse: "/qualite", propre: true, valeurs: {} });
    expect(adressePropre("/radiographie/a.fr", { mode: "expert" }, MODE)).toEqual({
      adresse: "/radiographie/a.fr?mode=expert",
      propre: true,
      valeurs: { mode: "expert" },
    });
  });

  it("drops a key the page does not read, a value it does not use, and a repeated key", () => {
    expect(adressePropre("/qualite", { utm_source: "x" })).toMatchObject({ adresse: "/qualite", propre: false });
    expect(adressePropre("/qualite", { n: "1" }).propre).toBe(false);
    expect(adressePropre("/radiographie/a.fr", { mode: "simple" }, MODE)).toMatchObject({
      adresse: "/radiographie/a.fr",
      propre: false,
      valeurs: {},
    });
    expect(adressePropre("/radiographie/a.fr", { mode: ["expert", "expert"] }, MODE)).toMatchObject({
      adresse: "/radiographie/a.fr",
      propre: false,
    });
    expect(adressePropre("/radiographie/a.fr", { mode: "expert", fbclid: "y" }, MODE)).toMatchObject({
      adresse: "/radiographie/a.fr?mode=expert",
      propre: false,
      valeurs: { mode: "expert" },
    });
  });

  it("writes each kept value its one way, and the keys in the order of the rules", () => {
    const page: Regles = { page: (v) => (/^[1-9]\d{0,5}$/.test(v) && v !== "1" ? v : null) };
    expect(adressePropre("/societes/x", { page: "01" }, page)).toMatchObject({ adresse: "/societes/x", propre: false });
    expect(adressePropre("/societes/x", { page: "1" }, page)).toMatchObject({ adresse: "/societes/x", propre: false });
    expect(adressePropre("/societes/x", { page: "2" }, page)).toMatchObject({
      adresse: "/societes/x?page=2",
      propre: true,
    });
    const paire: Regles = { a: (v) => v, b: (v) => v };
    // The keys in another order are another address at the CDN: a 308 to the order of the rules (the review of PR 9).
    expect(adressePropre("/ministeres/comparer", { b: "y", a: "x" }, paire)).toMatchObject({
      adresse: "/ministeres/comparer?a=x&b=y",
      propre: false,
    });
    expect(adressePropre("/ministeres/comparer", { a: "x", b: "y" }, paire)).toMatchObject({
      adresse: "/ministeres/comparer?a=x&b=y",
      propre: true,
    });
    // A value is written encoded in the address, never raw.
    expect(adressePropre("/c", { a: "x y&z" }, { a: (v) => v }).adresse).toBe("/c?a=x+y%26z");
  });
});

/** The first read of the day's data in a file's code. */
const LECTURE =
  /\b(?:lecteur\.\w+\(|listeMinisteres\(|ministereDe\(|domainesServis\(|indexTerritoiresDuJour\(|communeDe\(|groupementDe\()/;

describe("every page rendered on demand (lib/cache.ts)", () => {
  const aLaDemande = () => fichiers("page.tsx").filter((f) => A_LA_DEMANDE.includes(adresseDe(f)));

  // A page's code is its component's (components/pages/), which both its routes render, each with its language.
  it("answers an address that is not clean before its first read", () => {
    const pages = aLaDemande();
    expect(pages.length).toBe(A_LA_DEMANDE.length * 2);
    for (const fichier of pages) {
      const page = codeDeLaPage(fichier);
      const controle = page.search(/exigerAdressePropre\(|adressePropre\(/);
      expect(controle, fichier).toBeGreaterThan(0);
      const lecture = page.search(LECTURE);
      if (lecture >= 0) expect(controle, fichier).toBeLessThan(lecture);
    }
  });

  it("does the same in its metadata, when they read the day's data", () => {
    for (const fichier of aLaDemande()) {
      const metadonnees = codeDesMetadonnees(fichier);
      const lecture = metadonnees.search(LECTURE);
      if (lecture < 0) continue;
      const controle = metadonnees.search(/adressePropre\(/);
      expect(controle, fichier).toBeGreaterThan(0);
      expect(controle, fichier).toBeLessThan(lecture);
    }
  });

  it("gives each page's component its route's language, and nothing more", () => {
    for (const fichier of fichiers("page.tsx")) {
      const langue = fichier.split(path.sep).includes("(en)") ? "en" : "fr";
      const code = readFileSync(fichier, "utf8");
      expect(pageDeLaRoute(fichier), fichier).not.toBeNull();
      expect(code, fichier).toContain(`langue="${langue}"`);
      expect(code, fichier).not.toContain(`langue="${langue === "fr" ? "en" : "fr"}"`);
      // A text page takes its words from its language's texts.
      expect(code, fichier).not.toContain(`@/lib/i18n/${langue === "fr" ? "en" : "fr"}-textes`);
    }
  });
});
