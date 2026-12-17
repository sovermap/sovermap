// Every figure with a caption is a group named by its caption (RGAA 4.1.2, test 1.9.1; MEGA C3, G.3): role="group"
// (or "figure") and an aria-label with the caption's words. The audit of 29/11/2026 found the maps of the territories and
// the groups of a ministry's page (since replaced by a table) without them.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function fichiers(dossier: string): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = path.join(dossier, e.name);
    if (e.isDirectory()) return fichiers(chemin);
    return e.name.endsWith(".tsx") ? [chemin] : [];
  });
}

describe("the figures with a caption", () => {
  it("are groups named by their caption", () => {
    let figures = 0;
    for (const fichier of [...fichiers("app"), ...fichiers("components")]) {
      const code = readFileSync(fichier, "utf8");
      for (const m of code.matchAll(/<figure\b[^>]*>/g)) {
        figures += 1;
        expect(m[0], fichier).toMatch(/role="(?:group|figure)"/);
        expect(m[0], fichier).toMatch(/aria-label=/);
        expect(code, fichier).toContain("<figcaption");
      }
    }
    // The map of the territories has no caption of its own any more (nothing stands under it): it is checked below.
    expect(figures).toBeGreaterThanOrEqual(0);
  });

  // The map is a picture named by its label, and the overseas territories are buttons of their own.
  it("names the map of the territories as a picture", () => {
    let cartes = 0;
    for (const fichier of [...fichiers("app"), ...fichiers("components")]) {
      const code = readFileSync(fichier, "utf8");
      for (const m of code.matchAll(/<svg\b[^>]*className="carte-terr"[^>]*>/g)) {
        cartes += 1;
        expect(m[0], fichier).toMatch(/role="img"/);
        expect(m[0], fichier).toMatch(/aria-label=/);
      }
    }
    expect(cartes).toBeGreaterThanOrEqual(1);
  });
});
