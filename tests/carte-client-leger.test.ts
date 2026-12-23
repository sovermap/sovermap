import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The base map's outlines weigh far more than everything else the map needs. A file that the browser loads for the map must
// not import them with itself, except as a type: one such import made the page of a région 42 ko heavier (measured on
// 17/12/2026). They are asked for apart, once (charger-carte.ts), by a map that the browser draws alone (FondDeCarte.tsx)
// or by the click that opens its page.
describe("the browser's map", () => {
  const dossier = "components/territoires";
  const fichiers = readdirSync(dossier).filter((f) => /\.tsx?$/.test(f));
  const duNavigateur = [
    ...fichiers
      .filter((f) => {
        const texte = readFileSync(`${dossier}/${f}`, "utf8");
        return (
          /^["']use client["']/m.test(texte) ||
          ["vue-carte.ts", "etat-vue.ts", "charger-carte.ts", "Legende.tsx", "CommentLire.tsx"].includes(f)
        );
      })
      .map((f) => `${dossier}/${f}`),
    "lib/donnees/carte-territoires.ts",
  ];
  const importsDeValeurs = (texte: string) =>
    [...texte.matchAll(/^import\s+(?!type\b)[^;]*?from\s+["']([^"']+)["']/gms)].map((m) => m[1] ?? "");

  it("has files to check", () => {
    expect(duNavigateur).toContain(`${dossier}/CarteDescenteClient.tsx`);
    expect(duNavigateur).toContain(`${dossier}/FondDeCarte.tsx`);
  });

  it.each(duNavigateur)("%s does not carry the base map's outlines", (f) => {
    for (const source of importsDeValeurs(readFileSync(f, "utf8"))) {
      expect(source, `${f} : ${source}`).not.toMatch(/fond-de-carte|contours|silhouette/);
    }
  });

  it("asks for the outlines apart, in one place", () => {
    const demandes = duNavigateur.filter((f) =>
      readFileSync(f, "utf8").includes('import("@/lib/carte/contours.json")'),
    );
    expect(demandes).toEqual([`${dossier}/charger-carte.ts`]);
  });

  it("reads frames that stay small", () => {
    expect(readFileSync("lib/carte/cadres.json", "utf8").length).toBeLessThan(4_000);
  });
});
