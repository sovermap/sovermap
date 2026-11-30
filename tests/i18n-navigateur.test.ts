// The browser gets only the texts it shows (plan of K, point 14): the components that run there import
// lib/i18n/navigateur.ts, never the whole dictionaries; and the dictionaries take these sections from it, so each text
// keeps one source. Measured on 30/11/2026: about 40 KB less sent to the browser (11 KB compressed).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { en } from "../lib/i18n/en";
import { fr } from "../lib/i18n/fr";
import { NAVIGATEUR, NAVIGATEUR_EN, NAVIGATEUR_FR } from "../lib/i18n/navigateur";

const fichiers = (dossier: string): string[] =>
  readdirSync(dossier, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? fichiers(path.join(dossier, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(dossier, e.name)] : [],
  );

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
});
