// The one scale of type (DESIGN.md §3) in the stylesheet: every size is a token of the scale, every token is a fixed rem, and
// nothing follows the width of the screen, but the two exceptions' big figure (`--text-chiffre`, the home's and the Quality
// page's). The browser test (e2e-site/echelle.spec.ts) reads the sizes as they are drawn; this one reads the source.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("app/globals.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The `--text-*` tokens of the `@theme` block, name to value. */
function jetons(): Map<string, string> {
  const m = new Map<string, string>();
  for (const [, nom, valeur] of css.matchAll(/^\s*(--text-[a-z0-9-]+):\s*([^;]+);/gm)) m.set(nom!, valeur!.trim());
  return m;
}

describe("l'échelle des tailles de texte (app/globals.css)", () => {
  it("garde exactement les marches de l'échelle, en rem fixes", () => {
    const j = jetons();
    expect(Object.fromEntries(j)).toEqual({
      "--text-xs": "0.75rem",
      "--text-sm": "0.875rem",
      "--text-base": "1rem",
      "--text-lg": "1.125rem",
      "--text-xl": "1.25rem",
      "--text-2xl": "1.5rem",
      "--text-titre-tel": "2rem",
      "--text-titre": "3.25rem",
      "--text-titre-long": "2.375rem",
      "--text-titre-tres-long": "1.875rem",
      "--text-chiffre": "clamp(2rem, 1.4rem + 2.6vw, 3.25rem)",
    });
  });

  it("n'écrit aucune taille de texte qui suive l'écran : chaque font-size est une marche, hors les grands chiffres", () => {
    const tailles = [...css.matchAll(/(?<![-\w])font-size:\s*([^;]+);/g)].map((m) => m[1]!.trim());
    expect(tailles.length).toBeGreaterThan(50);
    for (const t of tailles) {
      expect(t, "une taille hors de l'échelle").toMatch(/^(var\(--text-[a-z0-9-]+\)|0)$/);
    }
    // No size is written with the width of the screen anywhere else than in the big figures' token.
    const largeur = [
      ...css.matchAll(/(?<![-\w])font-size:\s*[^;]*(vw|vh|vmin|vmax|vi|vb|clamp|calc|min\(|max\(|%)[^;]*;/g),
    ];
    expect(largeur.map((m) => m[0])).toEqual([]);
  });

  it("ne donne le jeton des grands chiffres qu'au chiffre de l'accueil et à ceux de la page Qualité", () => {
    const emplois = [...css.matchAll(/([^{}]+)\{[^{}]*font-size:\s*var\(--text-chiffre\)[^{}]*\}/g)].map((m) =>
      m[1]!.trim().replace(/\s+/g, " "),
    );
    expect(emplois).toEqual([".chiffre-titre", ".hist-d .hist-nombre"]);
  });

  it("n'a plus la marche de lecture, qui agrandissait le texte des pages de texte", () => {
    expect(css).not.toContain("--text-lecture");
    expect(css).not.toMatch(/0\.5vw/);
  });
});
