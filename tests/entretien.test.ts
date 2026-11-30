// The maintenance tools run from the PC (scripts/entretien/): what can be proved without Vercel's CLI nor its API.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  adresseDeLaSortie,
  argumentsPreversion,
  cliNonVerifiee,
  environnementCli,
  jsonDeLaSortie,
  porteDesVariables,
  suppressionRefusee,
  VERSION_CLI,
} from "../scripts/lib/vercel-cli.mjs";

const valeur = (texte: string, nom: string) => new RegExp(`^${nom}=(\\S+)$`, "m").exec(texte)?.[1];
const SHA = "0123456789abcdef0123456789abcdef01234567";

describe("the PC's CLI of Vercel (scripts/entretien/cli-vercel-pc.sh)", () => {
  const pc = readFileSync("scripts/entretien/cli-vercel-pc.sh", "utf8");
  const workflow = readFileSync("scripts/deploiement/cli-vercel.sh", "utf8");

  it("is the deployment's version, with the same launcher, as the tools expect it", () => {
    expect(valeur(workflow, "VERSION")).toMatch(/^\d+\.\d+\.\d+$/);
    expect(valeur(pc, "VERSION")).toBe(valeur(workflow, "VERSION"));
    expect(VERSION_CLI).toBe(valeur(workflow, "VERSION"));
    expect(valeur(workflow, "EMPREINTE_LANCEUR")).toMatch(/^[0-9a-f]{128}$/);
    expect(valeur(pc, "EMPREINTE_LANCEUR")).toBe(valeur(workflow, "EMPREINTE_LANCEUR"));
    expect(valeur(pc, "EMPREINTE_BINAIRE")).toMatch(/^[0-9a-f]{128}$/);
  });

  it("checks both files before it unpacks them, with no package manager", () => {
    expect(pc.indexOf("sha512sum -c --strict --quiet")).toBeGreaterThan(0);
    expect(pc.indexOf("sha512sum -c --strict --quiet")).toBeLessThan(pc.indexOf("tar -xzf"));
    expect(pc).toMatch(/^set -euo pipefail$/m);
    expect(pc).not.toMatch(/\bnpx\b|\bnpm (i|install|ci)\b/);
  });
});

describe("what the tools read from the CLI (scripts/lib/vercel-cli.mjs)", () => {
  const dossier = mkdtempSync(path.join(tmpdir(), "entretien-"));
  afterAll(() => rmSync(dossier, { recursive: true, force: true }));
  const installe = (nom: string, versionLanceur: string, versionBinaire: string, binaire: boolean) => {
    const modules = path.join(dossier, nom, "node_modules");
    mkdirSync(path.join(modules, "vercel", "dist"), { recursive: true });
    mkdirSync(path.join(modules, "@vercel", "vc-native-win32-x64", "bin"), { recursive: true });
    writeFileSync(path.join(modules, "vercel", "dist", "vc.js"), "");
    writeFileSync(path.join(modules, "vercel", "package.json"), JSON.stringify({ version: versionLanceur }));
    writeFileSync(
      path.join(modules, "@vercel", "vc-native-win32-x64", "package.json"),
      JSON.stringify({ version: versionBinaire }),
    );
    if (binaire) writeFileSync(path.join(modules, "@vercel", "vc-native-win32-x64", "bin", "vercel.exe"), "");
    return path.join(modules, "vercel", "dist", "vc.js");
  };

  it("runs the CLI only beside its verified binary, at the pinned version (the review of PR 12)", () => {
    expect(cliNonVerifiee(installe("bonne", VERSION_CLI, VERSION_CLI, true))).toBeNull();
    expect(cliNonVerifiee(installe("sans-binaire", VERSION_CLI, VERSION_CLI, false))).toMatch(/vercel\.exe/);
    expect(cliNonVerifiee(installe("autre-binaire", VERSION_CLI, "1.0.0", true))).toMatch(/binaire/);
    expect(cliNonVerifiee(installe("autre-lanceur", "1.0.0", VERSION_CLI, true))).toMatch(/lanceur/);
    expect(cliNonVerifiee(path.join(dossier, "absente", "vc.js"))).toMatch(/absente/);
  });

  it("gives the CLI no token and forbids it any download", () => {
    const env = environnementCli({ VERCEL_TOKEN: "jeton", PATH: "p" });
    expect(env).not.toHaveProperty("VERCEL_TOKEN");
    expect(env).toMatchObject({ PATH: "p", __VERCEL_NATIVE_DOWNLOAD: "0", VERCEL_TELEMETRY_DISABLED: "1" });
  });

  it("deploys a preview of one commit, never the production, the door open only when asked", () => {
    const fermee = argumentsPreversion("jeton", SHA, "fermee");
    expect(fermee.slice(0, 4)).toEqual(["deploy", "--yes", "--token", "jeton"]);
    expect(fermee).toContain(`GITHUB_SHA=${SHA}`);
    expect(fermee).toContain("NEXT_PUBLIC_SITE_URL=https://sovermap.com");
    for (const args of [fermee, argumentsPreversion("jeton", SHA, "ouverte")]) {
      expect(args).not.toContain("--prod");
      expect(args).not.toContain("--target");
    }
    expect(fermee.some((a) => a.startsWith("SITE_"))).toBe(false);
    expect(argumentsPreversion("jeton", SHA, "ouverte").filter((a) => a === "SITE_PUBLIC=open")).toHaveLength(2);
    expect(() => argumentsPreversion("jeton", "main", "fermee")).toThrow();
    expect(() => argumentsPreversion("jeton", SHA, "prod")).toThrow();
  });

  it("reads the preview's address, never the production's, and the door of the pulled variables", () => {
    const sortie =
      "Inspect: https://vercel.com/x\nProduction: https://sovermap.vercel.app\nPreview: https://sovermap-abc123-x.vercel.app\n";
    expect(adresseDeLaSortie(sortie)).toBe("https://sovermap-abc123-x.vercel.app");
    expect(adresseDeLaSortie("Production: https://sovermap.vercel.app")).toBeNull();
    expect(porteDesVariables('SITE_PUBLIC="open"\nSITE_INDEXING=""\n')).toEqual({ public: true, indexation: false });
    expect(porteDesVariables("SITE_PUBLIC=open\r\nSITE_INDEXING=open\r\n")).toEqual({ public: true, indexation: true });
    expect(porteDesVariables('SITE_PUBLIC="opened"\n')).toEqual({ public: false, indexation: false });
    expect(porteDesVariables("")).toEqual({ public: false, indexation: false });
  });

  it("deletes a preview of the project only, never the production nor one of its addresses", () => {
    const preview = { projectId: "prj_1", target: null, alias: ["sovermap-abc123-x.vercel.app"] };
    expect(suppressionRefusee(preview, "prj_1")).toBeNull();
    expect(suppressionRefusee({ ...preview, projectId: "prj_2" }, "prj_1")).toBe("autre projet");
    expect(suppressionRefusee({ ...preview, target: "production" }, "prj_1")).toBe("la production");
    expect(suppressionRefusee({ ...preview, alias: ["SOVERMAP.COM"] }, "prj_1")).toBe("une adresse de la production");
    expect(suppressionRefusee({ ...preview, alias: ["sovermap.vercel.app"] }, "prj_1")).toBe(
      "une adresse de la production",
    );
    expect(suppressionRefusee(null, "prj_1")).toBe("lecture impossible");
    expect(suppressionRefusee(preview, "")).toBe("autre projet");
  });

  it("reads the JSON the CLI prints among its own lines", () => {
    expect(jsonDeLaSortie('Vercel CLI 68.0.0\n{"hasDraft":false,"rules":[]}\n')).toEqual({
      hasDraft: false,
      rules: [],
    });
    expect(jsonDeLaSortie("Error: not found")).toBeNull();
    expect(jsonDeLaSortie("{ cassé")).toBeNull();
  });
});

describe("the tools use those checks", () => {
  it("before any call to the CLI or to Vercel", () => {
    const preversion = readFileSync("scripts/entretien/preversion.mjs", "utf8");
    for (const appel of [
      "cliNonVerifiee(",
      "environnementCli(",
      "argumentsPreversion(",
      "porteDesVariables(",
      "adresseDeLaSortie(",
    ]) {
      expect(preversion, appel).toContain(appel);
    }
    expect(readFileSync("scripts/entretien/supprimer-deploiement.mjs", "utf8")).toContain("suppressionRefusee(");
    const pareFeu = readFileSync("scripts/entretien/pare-feu.ts", "utf8");
    expect(pareFeu).toContain("cliNonVerifiee(");
    expect(pareFeu).toContain("environnementCli(");
    expect(pareFeu).not.toMatch(/["'`]--team-level/);
  });
});
