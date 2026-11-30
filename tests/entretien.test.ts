// The maintenance tools run from the PC (scripts/entretien/): what can be checked without Vercel's CLI.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { jsonDeLaSortie } from "../scripts/lib/vercel-cli";

const valeur = (texte: string, nom: string) => new RegExp(`^${nom}=(\\S+)$`, "m").exec(texte)?.[1];

describe("the maintenance tools (scripts/entretien/)", () => {
  it("install the PC's CLI at the deployment's version, with the same launcher", () => {
    const pc = readFileSync("scripts/entretien/cli-vercel-pc.sh", "utf8");
    const workflow = readFileSync("scripts/deploiement/cli-vercel.sh", "utf8");
    expect(valeur(pc, "VERSION")).toBe(valeur(workflow, "VERSION"));
    expect(valeur(pc, "EMPREINTE_LANCEUR")).toBe(valeur(workflow, "EMPREINTE_LANCEUR"));
    expect(valeur(pc, "EMPREINTE_BINAIRE")).toMatch(/^[0-9a-f]{128}$/);
    expect(pc).toContain("sha512sum -c --strict --quiet");
    expect(pc).not.toMatch(/\bnpx\b|\bnpm (i|install|ci)\b/);
  });

  it("read the JSON the CLI prints among its own lines", () => {
    expect(jsonDeLaSortie('Vercel CLI 68.0.0\n{"hasDraft":false,"rules":[]}\n')).toEqual({
      hasDraft: false,
      rules: [],
    });
    expect(jsonDeLaSortie("Error: not found")).toBeNull();
    expect(jsonDeLaSortie("{ cassé")).toBeNull();
  });

  it("never write in the repository, never show a preview's address, never target the production", () => {
    const preversion = readFileSync("scripts/entretien/preversion.mjs", "utf8");
    expect(preversion).toContain("tmpdir()");
    // Never the production's option among the CLI's arguments (its comment says « without --prod »).
    expect(preversion).not.toMatch(/["'`]--prod\b/);
    expect(preversion).not.toMatch(/console\.log\([^)]*\badresse\}/);
    const suppression = readFileSync("scripts/entretien/supprimer-deploiement.mjs", "utf8");
    expect(suppression).toContain('cible === "production"');
    const pareFeu = readFileSync("scripts/entretien/pare-feu.ts", "utf8");
    expect(pareFeu).toContain('"--project", "sovermap"');
    // Never the team's rules among the CLI's arguments (its comment says « never --team-level »).
    expect(pareFeu).not.toMatch(/["'`]--team-level/);
  });
});
