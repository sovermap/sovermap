// The browser gets only the texts it shows: the components that run there import
// lib/i18n/navigateur.ts, never the whole dictionaries; and the dictionaries take these sections from it, so each text
// keeps one source. Measured on 30/11/2026: about 40 KB less sent to the browser (11 KB compressed).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { en } from "../lib/i18n/en";
import { fr } from "../lib/i18n/fr";
import { NAVIGATEUR, NAVIGATEUR_EN, NAVIGATEUR_FR } from "../lib/i18n/navigateur";
import { LISTES } from "../lib/i18n/navigateur-listes";
import {
  CARTE_CADRE,
  CARTE_LIRE,
  CARTE_TERRITOIRES,
  CARTE_TERRITOIRES_EN,
  CARTE_TERRITOIRES_FR,
} from "../lib/i18n/navigateur-territoires";

const fichiers = (dossier: string): string[] =>
  readdirSync(dossier, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? fichiers(path.join(dossier, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(dossier, e.name)] : [],
  );

const RACINE = process.cwd();
/** The whole dictionaries: never in the browser (the error pages' own small modules, fr-erreur and en-erreur, may be). */
const DICTIONNAIRES = new Set(
  ["dictionnaire", "fr", "en", "fr-textes", "en-textes", "fr-donnees", "en-donnees"].map((n) =>
    path.join(RACINE, "lib", "i18n", `${n}.ts`),
  ),
);

/** A module of the repository that an import names (« @/… » or relative), or null for a package. */
function resoudre(depuis: string, nom: string): string | null {
  const base = nom.startsWith("@/")
    ? path.join(RACINE, nom.slice(2))
    : nom.startsWith(".")
      ? path.resolve(path.dirname(depuis), nom)
      : null;
  if (base === null) return null;
  for (const f of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")]) {
    if (/\.tsx?$/.test(f) && existsSync(f) && statSync(f).isFile()) return f;
  }
  return null;
}

/** The modules a module imports for their values: « import type » and « export type » send nothing to the browser. */
function importsDe(fichier: string): string[] {
  const texte = readFileSync(fichier, "utf8");
  const noms = [
    ...texte.matchAll(/^\s*(?:import|export)\s+(?!type\s)[^;]*?\sfrom\s+["']([^"']+)["']/gms),
    ...texte.matchAll(/^\s*import\s+["']([^"']+)["']/gm),
    ...texte.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g),
  ].map((m) => m[1] ?? "");
  return noms.flatMap((n) => {
    const f = resoudre(fichier, n);
    return f === null ? [] : [f];
  });
}

/** Every module of the repository a module reaches through any chain of imports. */
function atteints(depart: string): Set<string> {
  const vus = new Set<string>([depart]);
  const aVoir = [depart];
  for (let f = aVoir.pop(); f !== undefined; f = aVoir.pop()) {
    for (const i of importsDe(f)) {
      if (!vus.has(i)) {
        vus.add(i);
        aVoir.push(i);
      }
    }
  }
  return vus;
}

describe("the texts the browser gets (lib/i18n/navigateur.ts)", () => {
  it("are the dictionaries' own sections, one source for each text", () => {
    expect(fr.globe).toBe(NAVIGATEUR_FR.globe);
    expect(fr.atlas).toBe(NAVIGATEUR_FR.atlas);
    expect(fr.recherche).toBe(NAVIGATEUR_FR.recherche);
    expect(en.globe).toBe(NAVIGATEUR_EN.globe);
    expect(en.atlas).toBe(NAVIGATEUR_EN.atlas);
    expect(en.recherche).toBe(NAVIGATEUR_EN.recherche);
    expect(NAVIGATEUR.fr.globe).toBe(fr.globe);
    expect(NAVIGATEUR.en.recherche).toBe(en.recherche);
  });

  it("give the tools of a long list their own module, so that a page with a list never carries the globe's texts", () => {
    for (const [langue, d] of [
      ["fr", fr],
      ["en", en],
    ] as const) {
      expect(LISTES[langue].filtreListe).toBe(d.filtreListe);
      expect(LISTES[langue].outilsTableau).toBe(d.outilsTableau);
    }
    for (const outil of ["FiltreListe", "OutilsTableau"]) {
      const atteint = atteints(path.join(RACINE, "components", "societes", `${outil}.tsx`));
      expect(atteint, outil).not.toContain(path.join(RACINE, "lib", "i18n", "navigateur.ts"));
    }
  });

  it("give the territories' map its own module, so that the Atlas never carries its texts", () => {
    expect(fr.carteTerritoires).toBe(CARTE_TERRITOIRES_FR);
    expect(en.carteTerritoires).toBe(CARTE_TERRITOIRES_EN);
    expect(CARTE_TERRITOIRES.fr).toBe(fr.carteTerritoires);
    expect(CARTE_TERRITOIRES.en).toBe(en.carteTerritoires);
    // The reading help, the credit and the overseas title are drawn with the map, by the browser's components too.
    expect(CARTE_LIRE.fr).toBe(fr.carteLire);
    expect(CARTE_LIRE.en).toBe(en.carteLire);
    for (const [langue, d] of [
      ["fr", fr],
      ["en", en],
    ] as const) {
      expect(CARTE_CADRE[langue]).toEqual({ fond: d.territoires.fond, outreMer: d.territoires.outreMer });
    }
    expect(JSON.stringify(NAVIGATEUR_FR)).not.toContain("carteTerritoires");
  });

  it("are all a component running in the browser may import: never the whole dictionaries", () => {
    const clients = [...fichiers("components"), ...fichiers("app")].filter((f) =>
      /^["']use client["'];?/m.test(readFileSync(f, "utf8")),
    );
    expect(clients.length).toBeGreaterThan(0);
    for (const f of clients) {
      const texte = readFileSync(f, "utf8");
      // The error pages' own small modules (fr-erreur, en-erreur) are allowed: they hold those pages' texts alone.
      expect(texte, f).not.toMatch(
        /from ["']@\/lib\/i18n\/(dictionnaire|fr|en|fr-textes|en-textes|fr-donnees|en-donnees)["']/,
      );
    }
  });

  it("never reach the whole dictionaries through a chain of imports either (a module between them)", () => {
    const clients = [...fichiers("components"), ...fichiers("app")].filter((f) =>
      /^["']use client["'];?/m.test(readFileSync(f, "utf8")),
    );
    for (const f of clients) {
      const atteint = [...atteints(path.resolve(f))].filter((m) => DICTIONNAIRES.has(m));
      expect(
        atteint.map((m) => path.relative(RACINE, m)),
        f,
      ).toEqual([]);
    }
  });

  it("follows « @/ » and relative imports, and leaves « import type » aside (the walk itself, checked)", () => {
    // A page on the server reaches the dictionaries through « @/lib/i18n/dictionnaire », which imports « ./fr ».
    const page = [...atteints(path.join(RACINE, "components", "pages", "Comparer.tsx"))];
    expect(page).toContain(path.join(RACINE, "lib", "i18n", "dictionnaire.ts"));
    expect(page).toContain(path.join(RACINE, "lib", "i18n", "fr.ts"));
    // lib/i18n/langue.ts is imported by the dictionary with « import type » only: it is not reached through it.
    expect(importsDe(path.join(RACINE, "lib", "i18n", "dictionnaire.ts"))).not.toContain(
      path.join(RACINE, "lib", "i18n", "langue.ts"),
    );
  });
});
