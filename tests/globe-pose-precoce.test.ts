import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { composer, fichierDe, SORTIE } from "../scripts/globe-pose-precoce";
import { lireFils } from "../components/globe/pose-precoce";
import { POSE_PRECOCE } from "../components/globe/pose-precoce.gen";

const fil = { code: "US", nom: "États-Unis", lat: 39, lon: -98, sites: 12, horsUE: true };
const origine = { code: "FR", nom: "France", lat: 46.6, lon: 2.4, sites: 30, horsUE: false };

describe("la pose précoce du globe (le script intégré à la page)", () => {
  it("le fichier généré est à jour : il se refait avec `npm run globe:pose`", async () => {
    const attendu = fichierDe(await composer());
    expect(readFileSync(SORTIE, "utf8")).toBe(attendu);
  });

  it("reste petit : un script intégré à chaque accueil, sans importation ni module", () => {
    expect(POSE_PRECOCE.length).toBeLessThan(10_500);
    expect(POSE_PRECOCE).not.toMatch(/\bimport\b|\bexport\b/);
    expect(POSE_PRECOCE).not.toContain("</script");
    // Aucun code de la 3D : le script regarde si le navigateur l'a, et demande sa carte, rien d'autre.
    expect(POSE_PRECOCE).not.toMatch(/webgl2"|shader|gl_Position/i);
    expect(POSE_PRECOCE.match(/fetch\([^)]*\)/g)).toEqual(['fetch("/globe/carte.json",{priority:"low"})']);
  });

  it("lit l'origine et les fils de la boîte, et refuse ce qui n'en est pas", () => {
    const texte = JSON.stringify({ origine, fils: [fil] });
    expect(lireFils(texte)).toEqual({ origine, fils: [fil] });
    expect(lireFils(undefined)).toBeNull();
    expect(lireFils("pas du JSON")).toBeNull();
    expect(lireFils(JSON.stringify({ origine, fils: [] }))).toBeNull();
    expect(lireFils(JSON.stringify({ origine, fils: [{ code: "US", lat: "39", lon: -98, sites: 12 }] }))).toBeNull();
    expect(lireFils(JSON.stringify({ fils: [fil] }))).toBeNull();
  });
});
