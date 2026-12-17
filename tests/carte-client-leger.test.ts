import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The base map's outlines (about 40 ko of paths) are drawn by the server. A file that the browser loads for the map must not
// import the module that carries them, nor the outlines themselves, except as a type: one such import made the page of a
// région 42 ko heavier (measured on 17/12/2026).
describe("the browser's map", () => {
  const dossier = "components/territoires";
  const fichiers = readdirSync(dossier).filter((f) => /\.tsx?$/.test(f));
  const duNavigateur = fichiers.filter((f) => {
    const texte = readFileSync(`${dossier}/${f}`, "utf8");
    return /^["']use client["']/m.test(texte) || f === "vue-carte.ts" || f === "etat-vue.ts";
  });

  it("has files to check", () => {
    expect(duNavigateur).toContain("CarteDescenteClient.tsx");
  });

  it.each(duNavigateur)("%s does not carry the base map's outlines", (f) => {
    const texte = readFileSync(`${dossier}/${f}`, "utf8");
    const importsDeValeurs = [...texte.matchAll(/^import\s+(?!type\b)[^;]*?from\s+["']([^"']+)["']/gms)].map(
      (m) => m[1] ?? "",
    );
    for (const source of importsDeValeurs) {
      expect(source, `${f} : ${source}`).not.toMatch(/carte-territoires|fond-de-carte/);
    }
  });
});
