// The maintenance tools run from the PC (scripts/entretien/): what can be proved without Vercel's CLI nor its API.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { afterAll, describe, expect, it } from "vitest";
import { membresTar, texteSur } from "../scripts/lib/fichiers-publies.mjs";
import {
  adresseDeLaSortie,
  aliasDeProduction,
  argumentsPreversion,
  changementsDuBrouillon,
  cliNonVerifiee,
  environnementCli,
  jsonDeLaSortie,
  porteDesVariables,
  prendreVerrou,
  suppressionRefusee,
  VERSION_CLI,
} from "../scripts/lib/vercel-cli.mjs";

const valeur = (texte: string, nom: string) => new RegExp(`^${nom}=(\\S+)$`, "m").exec(texte)?.[1];
const SHA = "0123456789abcdef0123456789abcdef01234567";
const DOSSIER = mkdtempSync(path.join(tmpdir(), "entretien-"));
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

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
  const installe = (nom: string, versionLanceur: string, versionBinaire: string, binaire: boolean) => {
    const modules = path.join(DOSSIER, nom, "node_modules");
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

  it("runs the CLI only beside its verified binary, at the pinned version, with no other before it", () => {
    expect(cliNonVerifiee(installe("bonne", VERSION_CLI, VERSION_CLI, true))).toBeNull();
    expect(cliNonVerifiee(installe("sans-binaire", VERSION_CLI, VERSION_CLI, false))).toMatch(/vercel\.exe/);
    expect(cliNonVerifiee(installe("autre-binaire", VERSION_CLI, "1.0.0", true))).toMatch(/binaire/);
    expect(cliNonVerifiee(installe("autre-lanceur", "1.0.0", VERSION_CLI, true))).toMatch(/lanceur/);
    expect(cliNonVerifiee(path.join(DOSSIER, "absente", "node_modules", "vercel", "dist", "vc.js"))).toMatch(/absente/);
    // Elsewhere than <folder>/node_modules/vercel/dist/vc.js, the check would read a folder the launcher never reads.
    expect(cliNonVerifiee(path.join(DOSSIER, "ailleurs", "vc.js"))).toMatch(/pas à sa place/);
    // A binary in a folder that the launcher reads first (the second review of PR 12).
    const vc = installe("fantome", VERSION_CLI, VERSION_CLI, true);
    mkdirSync(path.join(path.dirname(vc), "..", "node_modules", "@vercel", "vc-native-win32-x64"), { recursive: true });
    expect(cliNonVerifiee(vc)).toMatch(/autre binaire/);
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

  it("reads the preview's address, never the production's", () => {
    const sortie = "Production: https://sovermap.vercel.app\nPreview: https://sovermap-abc123-x.vercel.app\n";
    expect(adresseDeLaSortie(sortie)).toBe("https://sovermap-abc123-x.vercel.app");
    expect(adresseDeLaSortie("Production: https://sovermap.vercel.app")).toBeNull();
  });

  it("reads the door of the pulled variables: open, closed, or unknown when unreadable (a Sensitive variable)", () => {
    expect(porteDesVariables('SITE_PUBLIC="open"\nSITE_INDEXING="closed"\n')).toEqual({
      public: "ouverte",
      indexation: "fermee",
    });
    expect(porteDesVariables("SITE_PUBLIC=open\r\nSITE_INDEXING=open\r\n")).toEqual({
      public: "ouverte",
      indexation: "ouverte",
    });
    expect(porteDesVariables('SITE_PUBLIC="[SENSITIVE]"\n').public).toBe("inconnue");
    expect(porteDesVariables('SITE_PUBLIC=""\n').public).toBe("inconnue");
    expect(porteDesVariables('SITE_PUBLIC="opened"\n').public).toBe("fermee");
    expect(porteDesVariables("AUTRE=1\n")).toEqual({ public: "fermee", indexation: "fermee" });
  });

  it("reads how many changes the draft holds", () => {
    expect(changementsDuBrouillon("Makes 2 draft changes live for sovermap immediately.")).toBe(2);
    expect(changementsDuBrouillon("Makes 1 draft change live for sovermap immediately.")).toBe(1);
    expect(changementsDuBrouillon("Nothing to publish")).toBeNull();
  });

  it("takes one lock at a time, and takes over the lock of a stopped run", () => {
    const verrou = path.join(DOSSIER, "verrou");
    expect(prendreVerrou(verrou, 111, () => true)).toBe(true);
    expect(readFileSync(verrou, "utf8")).toBe("111");
    expect(prendreVerrou(verrou, 222, () => true)).toBe(false);
    expect(prendreVerrou(verrou, 222, () => false)).toBe(true);
    expect(readFileSync(verrou, "utf8")).toBe("222");
  });

  it("deletes a preview of the project only, never the production nor one of its addresses", () => {
    const preview = { projectId: "prj_1", target: null, alias: ["sovermap-abc123-x.vercel.app"] };
    expect(suppressionRefusee(preview, "prj_1")).toBeNull();
    expect(suppressionRefusee({ ...preview, projectId: "prj_2" }, "prj_1")).toBe("autre projet");
    expect(suppressionRefusee({ ...preview, target: "production" }, "prj_1")).toBe("la production");
    expect(suppressionRefusee({ ...preview, alias: ["SOVERMAP.COM"] }, "prj_1")).toBe("une adresse de la production");
    expect(suppressionRefusee(null, "prj_1")).toBe("lecture impossible");
    expect(suppressionRefusee(preview, "")).toBe("autre projet");
    expect(aliasDeProduction(["www.sovermap.com"])).toBe(true);
    expect(aliasDeProduction(["sovermap-abc123-x.vercel.app"])).toBe(false);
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

/** One member of a ustar archive: its header, then its content padded to 512 bytes. */
function entreeTar(nom: string, contenu: string, type = "0", prefixe = ""): Buffer {
  const tete = Buffer.alloc(512);
  const octets = Buffer.from(contenu, "utf8");
  tete.write(nom, 0, "utf8");
  tete.write("0000644\0", 100, "ascii");
  tete.write(`${octets.length.toString(8).padStart(11, "0")}\0`, 124, "ascii");
  tete.write(type, 156, "ascii");
  tete.write("ustar\0", 257, "ascii");
  tete.write("00", 263, "ascii");
  tete.write(prefixe, 345, "utf8");
  return Buffer.concat([tete, octets, Buffer.alloc((512 - (octets.length % 512)) % 512)]);
}
const tar = (...entrees: Buffer[]) => Buffer.concat([...entrees, Buffer.alloc(1024)]);

describe("what is read from a file to be published (scripts/lib/fichiers-publies.mjs)", () => {
  it("reads only a text it can be sure of", () => {
    expect(texteSur(Buffer.from("le texte", "utf8"))).toBe("le texte");
    expect(texteSur(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("texte", "utf16le")]))).toBe("texte");
    // An ANSI « é » (PowerShell 5.1's Set-Content) is not UTF-8: refused, never decoded with U+FFFD.
    expect(texteSur(Buffer.from([0x63, 0x61, 0x66, 0xe9]))).toBeNull();
    expect(texteSur(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]))).toBeNull();
  });

  it("reads a tar archive's members, their long names included, and refuses anything else", () => {
    const membres = [
      ...membresTar(
        tar(
          entreeTar("a.json", "{}"),
          entreeTar("b.csv", "x,y", "0", "dossier"),
          entreeTar("././@LongLink", "long", "L"),
        ),
      ),
    ];
    expect(membres.map((m) => [m.nom, m.type])).toEqual([
      ["a.json", "0"],
      ["dossier/b.csv", "0"],
      ["././@LongLink", "L"],
    ]);
    expect(Buffer.from(membres[1]?.contenu ?? []).toString("utf8")).toBe("x,y");
    expect(() => [...membresTar(Buffer.from("du texte, pas une archive".repeat(40)))]).toThrow();
    expect(() => [...membresTar(Buffer.alloc(1024))]).toThrow();
    expect(() => [...membresTar(Buffer.alloc(10))]).toThrow();
  });
});

describe("the forbidden words in a file (scripts/entretien/mots-fichiers.mjs), with a made-up list", () => {
  const ici = path.join(DOSSIER, "mots");
  mkdirSync(path.join(ici, ".prive"), { recursive: true });
  writeFileSync(path.join(ici, ".prive", "mots-interdits.txt"), "motessai\n~prenomessai\n");
  writeFileSync(path.join(ici, ".prive", "empreintes-ancien-depot.txt"), `${"a".repeat(40)}\n`);
  const fichier = (nom: string, contenu: Buffer | string) => {
    writeFileSync(path.join(ici, nom), contenu);
    return nom;
  };
  const lancer = (...args: string[]) =>
    spawnSync(process.execPath, [path.resolve("scripts/entretien/mots-fichiers.mjs"), ...args], {
      cwd: ici,
      encoding: "utf8",
    });

  it("finds a word, a first name in a text, and nothing in a clean file", () => {
    expect(lancer(fichier("propre.md", "rien ici")).status).toBe(0);
    expect(lancer(fichier("mot.md", "un motessai caché")).status).toBe(1);
    expect(lancer(fichier("prenom.md", "Prenomessai a écrit")).status).toBe(1);
    // In a data file, the first names are skipped, as scan:prive skips them.
    expect(lancer("--donnees", "prenom.md").status).toBe(0);
  });

  it("reads every member of a release archive, and refuses what it cannot read", () => {
    const archive = gzipSync(tar(entreeTar("donnees/a.json", '{"x":"motessai"}')));
    expect(lancer(fichier("jour.tar.gz", archive)).status).toBe(1);
    expect(lancer(fichier("faux.tar.gz", gzipSync(Buffer.from("du texte, pas une archive")))).status).toBe(2);
    expect(lancer(fichier("image.png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]))).status).toBe(2);
    expect(lancer(fichier("ansi.md", Buffer.from([0x63, 0x61, 0x66, 0xe9]))).status).toBe(2);
    expect(lancer("--texte", "propre.md").status).toBe(2);
    const sortie = lancer("mot.md").stdout;
    expect(sortie).toContain("trouvés : 1");
    expect(sortie).not.toContain("motessai");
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
      "prendreVerrou(",
      '"SIGINT"',
    ]) {
      expect(preversion, appel).toContain(appel);
    }
    expect(readFileSync("scripts/entretien/supprimer-deploiement.mjs", "utf8")).toContain("suppressionRefusee(");
    const pareFeu = readFileSync("scripts/entretien/pare-feu.ts", "utf8");
    expect(pareFeu).toContain("cliNonVerifiee(");
    expect(pareFeu).toContain("environnementCli(");
    expect(pareFeu).toContain("hasDraft === true");
    expect(pareFeu).not.toMatch(/["'`]--team-level/);
  });
});
