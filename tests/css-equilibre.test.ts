// The site's stylesheet keeps its braces balanced. A merge of two branches that both add rules at the end of
// app/globals.css once left a media block open around the history's rules: the build failed (« Unclosed block »), and no
// unit test, lint or type check saw it.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** The depth of the blocks at the end of a stylesheet, and the line where it first went below zero (0 when never). */
function profondeur(css: string): { fin: number; negatifLigne: number } {
  const sansCommentaires = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  let [d, ligne, negatifLigne] = [0, 1, 0];
  for (const c of sansCommentaires) {
    if (c === "\n") ligne += 1;
    else if (c === "{") d += 1;
    else if (c === "}") {
      d -= 1;
      if (d < 0 && negatifLigne === 0) negatifLigne = ligne;
    }
  }
  return { fin: d, negatifLigne };
}

describe("app/globals.css", () => {
  it("ouvre et ferme ses blocs autant de fois, sans jamais en fermer un qui n'est pas ouvert", () => {
    const r = profondeur(readFileSync("app/globals.css", "utf8"));
    expect(r.negatifLigne).toBe(0);
    expect(r.fin).toBe(0);
  });
  it("sait voir un bloc resté ouvert (le cas de la fusion)", () => {
    expect(profondeur("@media (a) {\n  .x { a: b; }\n\n.y { c: d; }\n").fin).toBe(1);
    expect(profondeur("a { b: c; }\n}\n").negatifLigne).toBe(2);
    expect(profondeur("/* { pas un bloc */ a { b: c; }").fin).toBe(0);
  });
});
