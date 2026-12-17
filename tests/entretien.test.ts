// The maintenance tools run from the PC (scripts/entretien/): what can be proved without Vercel's CLI nor its API.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir, userInfo } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { afterAll, describe, expect, it } from "vitest";
import { REGLE_URGENCE_PORTE } from "../lib/pare-feu";
import { membresTar, nomLong, texteSur } from "../scripts/lib/fichiers-publies.mjs";
import {
  adresseDeLaSortie,
  aliasDeProduction,
  argumentsPreversion,
  argumentsRefuses,
  changementsDuBrouillon,
  cheminCli,
  cibleRefusee,
  cliNonVerifiee,
  environnementCli,
  ID_REGLE_PERMANENTE,
  INSTALLER_CLI,
  jsonDeLaSortie,
  porteDesVariables,
  prendreVerrou,
  processusVivant,
  PRODUCTIONS_GARDEES,
  productionsGardees,
  suppressionAncienneRefusee,
  suppressionRefusee,
  VERROU_PERIME_MS,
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

  // The PC's platform, given: the CI runs these tests on Linux.
  const verifiee = (vc: string) => cliNonVerifiee(vc, "win32-x64");

  it("runs the CLI only beside its verified binary, at the pinned version, with no other before it", () => {
    expect(verifiee(installe("bonne", VERSION_CLI, VERSION_CLI, true))).toBeNull();
    expect(verifiee(installe("sans-binaire", VERSION_CLI, VERSION_CLI, false))).toMatch(/vercel\.exe/);
    expect(verifiee(installe("autre-binaire", VERSION_CLI, "1.0.0", true))).toMatch(/binaire/);
    expect(verifiee(installe("autre-lanceur", "1.0.0", VERSION_CLI, true))).toMatch(/lanceur/);
    expect(verifiee(path.join(DOSSIER, "absente", "node_modules", "vercel", "dist", "vc.js"))).toMatch(/absente/);
    // Elsewhere than <folder>/node_modules/vercel/dist/vc.js, the check would read a folder the launcher never reads.
    expect(verifiee(path.join(DOSSIER, "ailleurs", "vc.js"))).toMatch(/pas à sa place/);
    // Another platform than the verified binary's.
    expect(cliNonVerifiee(installe("linux", VERSION_CLI, VERSION_CLI, true), "linux-x64")).toMatch(/Windows/);
  });

  it("looks for the CLI in an absolute folder only, never one read from the repository (the fresh review of PR 19)", () => {
    const temporaire = path.join(DOSSIER, "temporaire");
    const local = path.join(DOSSIER, "local");
    const dans = (...morceaux: string[]) => path.join(...morceaux, "node_modules", "vercel", "dist", "vc.js");
    expect(cheminCli({ LOCALAPPDATA: local }, temporaire)).toBe(dans(local, "sovermap", "cli-vercel"));
    // A relative or empty LOCALAPPDATA: the temporary folder, never the current one.
    for (const relatif of ["AppData", "", "."]) {
      expect(cheminCli({ LOCALAPPDATA: relatif }, temporaire), relatif).toBe(dans(temporaire, "sovermap-cli-vercel"));
    }
    expect(cheminCli({}, temporaire)).toBe(dans(temporaire, "sovermap-cli-vercel"));
    // SOVERMAP_CLI_VERCEL: taken when absolute; refused (null) when relative.
    const donne = path.join(DOSSIER, "ailleurs", "vc.js");
    expect(cheminCli({ SOVERMAP_CLI_VERCEL: donne, LOCALAPPDATA: local }, temporaire)).toBe(donne);
    expect(cheminCli({ SOVERMAP_CLI_VERCEL: "node_modules/vercel/dist/vc.js" }, temporaire)).toBeNull();
    expect(INSTALLER_CLI).toContain('"$LOCALAPPDATA/sovermap/cli-vercel"');
  });

  it("lets only the shapes of the emergencies' commands reach the verified CLI (scripts/entretien/vercel.mjs)", () => {
    const json = '{"type":"path","op":"pre","value":"/"}';
    for (const permis of [
      ["env", "ls"],
      ["env", "update", "SITE_PUBLIC", "--environment", "production", "--value", "closed", "--yes"],
      ["env", "update", "SITE_INDEXING", "--environment=production", "--value=closed", "--yes"],
      ["firewall", "rules", "list", "--project", "sovermap"],
      ["firewall", "rules", "enable", "rule_urgence_a_exemple", "--project", "sovermap", "--yes"],
      ["firewall", "rules", "disable", "rule_urgence_a_exemple", "--project", "sovermap", "--yes"],
      ["firewall", "rules", "update", "rule_urgence_b_exemple", "--project", "sovermap", "--condition", json, "--yes"],
      ["firewall", "publish", "--project", "sovermap"],
      [
        "firewall",
        "publish",
        "--project",
        "sovermap",
        "--confirm-name",
        "sovermap",
        "--effects-digest",
        "abc123def456",
      ],
      ["rollback", "dpl_ExempleDe1Deploiement", "--yes"],
      ["promote", "dpl_ExempleDe1Deploiement"],
    ]) {
      expect(argumentsRefuses(permis), permis.join(" ")).toBeNull();
    }
    // The second fresh review's attacks: an option the CLI hides, « -- », short forms, another project or folder, a
    // preview promoted again into production, the door opened, the firewall's other parts, a raw output.
    for (const refuse of [
      [],
      ["deploy"],
      ["deploy", "--prod"],
      ["remove", "sovermap"],
      ["link"],
      ["pull"],
      ["env", "pull"],
      ["env", "add", "SITE_PUBLIC"],
      ["env", "rm", "SITE_PUBLIC"],
      ["whoami"],
      ["env", "ls", "--api", "https://exemple.invalid"],
      ["env", "ls", "--api=https://exemple.invalid"],
      ["--api", "https://exemple.invalid", "env", "ls"],
      ["env", "ls", "-Q", "dossier"],
      ["env", "ls", "--"],
      ["env", "ls", "-t", "x"],
      ["env", "ls", "-tx"],
      ["env", "ls", "-dt", "x"],
      ["env", "ls", "--scope", "autre"],
      ["env", "ls", "--cwd", "ailleurs"],
      ["env", "ls", "--json"],
      ["env", "update", "AUTRE", "--environment", "production", "--value", "closed", "--yes"],
      ["env", "update", "SITE_PUBLIC", "--environment", "preview", "--value", "closed", "--yes"],
      ["env", "update", "SITE_PUBLIC", "--environment", "production", "--value", "open", "--yes"],
      ["env", "update", "SITE_PUBLIC", "--environment", "production", "--value", "closed", "--sensitive"],
      ["env", "update", "SITE_PUBLIC", "--value", "closed"],
      ["firewall", "rules", "list", "--project", "autre"],
      ["firewall", "rules", "list"],
      ["firewall", "rules", "remove", "rule_urgence_a_exemple", "--project", "sovermap"],
      ["firewall", "system-mitigations", "--project", "sovermap"],
      ["firewall", "attack-mode", "--project", "sovermap"],
      ["firewall", "rules", "list", "--project", "sovermap", "--team-level"],
      ["firewall", "rules", "update", "rule_urgence_b_exemple", "--project", "sovermap", "--condition", "pas du json"],
      ["firewall", "rules", "enable", "rule_urgence_a_exemple", "rule_urgence_b_exemple", "--project", "sovermap"],
      ["rollback", "https://exemple.vercel.app", "--yes"],
      ["promote", "dpl_ExempleDe1Deploiement", "--yes"],
      ["promote", "dpl_ExempleDe1Deploiement", "-y"],
      ["rollback", "dpl_ExempleDe1Deploiement", "--yes", "--yes"],
    ]) {
      expect(argumentsRefuses(refuse), refuse.join(" ")).not.toBeNull();
    }
    // The door opens only with the tool's own « --ouverture » (the owner's « ouvre »), and only on its two variables.
    const ouvrir = ["env", "update", "SITE_PUBLIC", "--environment", "production", "--value", "open", "--yes"];
    expect(argumentsRefuses(ouvrir, { ouverture: true })).toBeNull();
    expect(
      argumentsRefuses(["env", "update", "AUTRE", "--environment", "production", "--value", "open"], {
        ouverture: true,
      }),
    ).not.toBeNull();
    // A value given by mistake is never repeated, wherever it stands.
    const secret = ["valeur", "exemple", "du", "jeton"].join("-");
    for (const avecSecret of [
      ["env", "ls", `--token=${secret}`],
      [`--token=${secret}`, "env", "ls"],
      ["env", `--token=${secret}`, "ls"],
      [`-t${secret}`, "env", "ls"],
      [secret, "env", "ls"],
      ["env", "ls", secret],
      ["env", "update", "SITE_PUBLIC", "--environment", "production", "--value", secret],
    ]) {
      expect(argumentsRefuses(avecSecret) ?? "", avecSecret.join(" ")).not.toContain(secret);
      expect(argumentsRefuses(avecSecret), avecSecret.join(" ")).not.toBeNull();
    }
  });

  it("lets a rule be replaced only by one that refuses, and never touches the permanent rule (the second fresh review of PR 22)", () => {
    const mettre = (regle: string, ...options: string[]) => [
      "firewall",
      "rules",
      "update",
      regle,
      "--project",
      "sovermap",
      ...options,
      "--yes",
    ];
    const refuse = {
      name: "Urgence (b) : seulement la page d'attente",
      description: "exemple",
      conditionGroup: [{ conditions: [{ type: "path", op: "re", value: "^/(?!attente)", neg: true }] }],
      action: { mitigate: { action: "deny" } },
    };
    expect(argumentsRefuses(mettre("rule_urgence_b_exemple", "--data", JSON.stringify(refuse)))).toBeNull();
    // The rule (b) of the code, as docs/urgence.md, section 3.1, restores it (it spares Google's robots by agent and network).
    expect(
      argumentsRefuses(mettre("rule_urgence_b_exemple", "--data", JSON.stringify(REGLE_URGENCE_PORTE))),
    ).toBeNull();
    expect(
      argumentsRefuses(
        mettre("rule_urgence_b_exemple", "--condition", '{ "value": "/", "op": "pre", "type": "path" }'),
      ),
    ).toBeNull();
    for (const autre of [
      { ...refuse, action: { mitigate: { action: "redirect", redirect: { location: "https://exemple.invalid" } } } },
      { ...refuse, action: { mitigate: { action: "bypass" } } },
      { ...refuse, action: { mitigate: { action: "challenge" } } },
      { ...refuse, autre: true },
      { ...refuse, conditionGroup: [{ conditions: [{ type: "header", op: "eq", key: "x", value: "y" }] }] },
      { ...refuse, conditionGroup: [] },
    ]) {
      expect(argumentsRefuses(mettre("rule_urgence_b_exemple", "--data", JSON.stringify(autre)))).not.toBeNull();
    }
    for (const condition of [
      '{"type":"path","op":"pre","value":"/radiographie"}',
      '{"type":"host","op":"pre","value":"/"}',
      "[]",
    ]) {
      expect(argumentsRefuses(mettre("rule_urgence_b_exemple", "--condition", condition)), condition).not.toBeNull();
    }
    for (const commande of ["enable", "disable"]) {
      const permanente = ["firewall", "rules", commande, ID_REGLE_PERMANENTE, "--project", "sovermap", "--yes"];
      expect(argumentsRefuses(permanente), commande).not.toBeNull();
    }
    expect(argumentsRefuses(mettre(ID_REGLE_PERMANENTE, "--data", JSON.stringify(refuse)))).not.toBeNull();
    // The CLI finds a rule by any piece of its identifier or its name, whatever the case: only « rule_urgence_a_… » and
    // « rule_urgence_b_… » pass (the third fresh review of PR 22).
    for (const morceau of [
      "rule_robots_d",
      "RULE_URGENCE_A_EXEMPLE",
      "rule_urgence_c_exemple",
      "rule_exemple",
      "Urgence (b)",
    ]) {
      const commande = ["firewall", "rules", "disable", morceau, "--project", "sovermap", "--yes"];
      expect(argumentsRefuses(commande), morceau).not.toBeNull();
    }
    // The effects' digest never starts with a dash, which the CLI would read as an option.
    const publier = ["firewall", "publish", "--project", "sovermap", "--confirm-name", "sovermap", "--effects-digest"];
    expect(argumentsRefuses([...publier, "abc123def456"])).toBeNull();
    expect(argumentsRefuses([...publier, "--global-config"])).not.toBeNull();
    // The publication takes its confirmation and its digest together, or neither (a look at the draft).
    expect(argumentsRefuses(["firewall", "publish", "--project", "sovermap"])).toBeNull();
    expect(
      argumentsRefuses(["firewall", "publish", "--project", "sovermap", "--confirm-name", "sovermap"]),
    ).not.toBeNull();
    expect(
      argumentsRefuses(["firewall", "publish", "--project", "sovermap", "--effects-digest", "abc123def456"]),
    ).not.toBeNull();
  });

  it("rolls back or promotes only a production deployment of the linked project, read from Vercel", () => {
    expect(cibleRefusee({ projectId: "prj_exemple", target: "production" }, "prj_exemple")).toBeNull();
    expect(cibleRefusee({ projectId: "prj_autre", target: "production" }, "prj_exemple")).toMatch(/autre projet/);
    expect(cibleRefusee({ projectId: "prj_exemple", target: null }, "prj_exemple")).toMatch(/production/);
    expect(cibleRefusee({ projectId: "prj_exemple" }, "prj_exemple")).toMatch(/production/);
    expect(cibleRefusee(null, "prj_exemple")).toMatch(/ne se lit pas/);
    expect(cibleRefusee({ projectId: "prj_exemple", target: "production" }, "")).toMatch(/autre projet/);
  });

  it("gives the CLI none of the secrets of .env.local, nor the token", () => {
    const env = environnementCli({
      PATH: "C:/exemple",
      VERCEL_TOKEN: "a",
      BREVO_API_KEY: "b",
      CLOUDFLARE_API_TOKEN: "c",
      CLOUDFLARE_WORKERS_TOKEN: "d",
      ALERTE_DESTINATION: "e",
      EDITEUR_NOM: "f",
    });
    expect(Object.keys(env).sort()).toEqual([
      "AI_AGENT",
      "PATH",
      "VERCEL_TELEMETRY_DISABLED",
      "__VERCEL_NATIVE_DOWNLOAD",
    ]);
    // A list of the system's variables, never of the secrets' names: a name it does not know stays out, NODE_OPTIONS too,
    // and CLAUDECODE (the CLI would suggest a third-party plugin): AI_AGENT says that an agent runs it (the fourth review).
    const systeme = environnementCli({
      APPDATA: "a",
      Path: "b",
      CLAUDECODE: "1",
      BREVO_CLE: "c",
      ALERTE_ADRESSE: "d",
      NODE_OPTIONS: "e",
    });
    expect(Object.keys(systeme).sort()).toEqual([
      "AI_AGENT",
      "APPDATA",
      "Path",
      "VERCEL_TELEMETRY_DISABLED",
      "__VERCEL_NATIVE_DOWNLOAD",
    ]);
  });

  it("refuses a binary in each folder that the launcher reads before the verified one (the reviews of PR 12)", () => {
    for (const [nom, avant] of [
      ["fantome-dist", ["vercel", "dist", "node_modules"]],
      ["fantome-lanceur", ["vercel", "node_modules"]],
      ["fantome-modules", ["node_modules"]],
    ] as const) {
      const vc = installe(nom, VERSION_CLI, VERSION_CLI, true);
      const modules = path.resolve(path.dirname(vc), "..", "..");
      mkdirSync(path.join(modules, ...avant, "@vercel", "vc-native-win32-x64"), { recursive: true });
      expect(verifiee(vc), nom).toMatch(/autre binaire/);
    }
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
    // The publication the pages are prepared from, when it is a commit.
    expect(argumentsPreversion("jeton", SHA, "ouverte", SHA)).toContain(`SOVERMAP_DONNEES_REVISION=${SHA}`);
    expect(argumentsPreversion("jeton", SHA, "ouverte", "donnees").join(" ")).not.toContain("SOVERMAP_DONNEES");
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

  it("takes one lock at a time, and takes over the lock of a stopped run or a stale one", () => {
    const verrou = path.join(DOSSIER, "verrou");
    expect(prendreVerrou(verrou, 111, () => true)).toBe(true);
    expect(readFileSync(verrou, "utf8")).toBe("111");
    expect(prendreVerrou(verrou, 222, () => true)).toBe(false);
    // Its process is gone (Ctrl+C, a timeout).
    expect(prendreVerrou(verrou, 222, () => false)).toBe(true);
    expect(readFileSync(verrou, "utf8")).toBe("222");
    // More than two hours old: stale, even if Windows gave its id to a live process since.
    expect(prendreVerrou(verrou, 333, () => true, Date.now() + VERROU_PERIME_MS + 1000)).toBe(true);
    expect(readFileSync(verrou, "utf8")).toBe("333");
    // The real check of a process: this one runs.
    expect(processusVivant(process.pid)).toBe(true);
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
    // Any domain that is not one of Vercel's own preview addresses.
    expect(aliasDeProduction(["essai.example"])).toBe(true);
  });

  it("keeps the current production and the three before it, and never deletes one that carries an address", () => {
    const prod = (uid: string, created: number, state = "READY", target: string | null = "production") => ({
      uid,
      created,
      state,
      target,
    });
    const liste = {
      deployments: [
        prod("dpl_a1", 100),
        prod("dpl_e5", 500),
        prod("dpl_c3", 300),
        prod("dpl_b2", 200),
        prod("dpl_d4", 400),
        prod("dpl_err", 600, "ERROR"),
        prod("dpl_prev", 700, "READY", null),
      ],
    };
    // Only the successful productions count, the newest first: the current one and the three before it.
    expect(PRODUCTIONS_GARDEES).toBe(4);
    expect(productionsGardees(liste)).toEqual(["dpl_e5", "dpl_d4", "dpl_c3", "dpl_b2"]);
    expect(productionsGardees(null)).toBeNull();
    expect(productionsGardees({})).toBeNull();
    expect(productionsGardees({ deployments: [prod("dpl_x", 1, "ERROR")] })).toBeNull();

    const garde = ["dpl_e5", "dpl_d4", "dpl_c3", "dpl_b2"];
    const vieille = { id: "dpl_a1", projectId: "prj_1", target: "production", alias: [], readyState: "READY" };
    expect(suppressionAncienneRefusee(vieille, "prj_1", garde, [])).toBeNull();
    expect(suppressionAncienneRefusee({ ...vieille, id: "dpl_e5" }, "prj_1", garde, [])).toBe("à garder");
    expect(suppressionAncienneRefusee({ ...vieille, id: "dpl_b2" }, "prj_1", garde, [])).toBe("à garder");
    expect(suppressionAncienneRefusee({ ...vieille, id: "" }, "prj_1", garde, [])).toBe("à garder");
    // The addresses the record keeps are history (the production's own, moved on since): only the current ones count.
    expect(
      suppressionAncienneRefusee({ ...vieille, alias: ["sovermap.com", "www.sovermap.com"] }, "prj_1", garde, []),
    ).toBeNull();
    expect(suppressionAncienneRefusee(vieille, "prj_1", garde, ["www.sovermap.com"])).toBe("porte une adresse");
    expect(suppressionAncienneRefusee(vieille, "prj_1", garde, ["sovermap-abc123-x.vercel.app"])).toBe(
      "porte une adresse",
    );
    expect(suppressionAncienneRefusee({ ...vieille, projectId: "prj_2" }, "prj_1", garde, [])).toBe("autre projet");
    expect(suppressionAncienneRefusee({ ...vieille, target: null }, "prj_1", garde, [])).toBe("pas une production");
    expect(suppressionAncienneRefusee(null, "prj_1", garde, [])).toBe("lecture impossible");
    // One that is still being built (or whose state is unread) is never deleted; a failed or cancelled one may be.
    expect(suppressionAncienneRefusee({ ...vieille, readyState: "BUILDING" }, "prj_1", garde, [])).toBe("pas fini");
    expect(suppressionAncienneRefusee({ ...vieille, readyState: "QUEUED" }, "prj_1", garde, [])).toBe("pas fini");
    expect(suppressionAncienneRefusee({ ...vieille, readyState: undefined }, "prj_1", garde, [])).toBe("pas fini");
    expect(suppressionAncienneRefusee({ ...vieille, readyState: "ERROR" }, "prj_1", garde, [])).toBeNull();
    expect(suppressionAncienneRefusee({ ...vieille, readyState: "CANCELED" }, "prj_1", garde, [])).toBeNull();
    // Unreadable lists refuse everything.
    expect(suppressionAncienneRefusee(vieille, "prj_1", null, [])).toBe("liste des productions illisible");
    expect(suppressionAncienneRefusee(vieille, "prj_1", garde, null)).toBe("adresses illisibles");
    expect(suppressionAncienneRefusee(vieille, "", garde, [])).toBe("autre projet");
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
    // A real U+FFFD in valid UTF-8 (a workflow's log may hold one) stays readable.
    expect(texteSur(Buffer.from("un � dans un journal", "utf8"))).toBe("un � dans un journal");
  });

  it("reads a tar archive's members, their long names and owners included, and refuses anything else", () => {
    const membres = [
      ...membresTar(
        tar(
          entreeTar("a.json", "{}"),
          entreeTar("b.csv", "x,y", "0", "dossier"),
          // A GNU long name ends with a NUL byte, as GNU tar, libarchive and Python write it.
          entreeTar("././@LongLink", "donnees/un-nom-long.json\0", "L"),
        ),
      ),
    ];
    expect(membres.map((m) => [m.nom, m.type])).toEqual([
      ["a.json", "0"],
      ["dossier/b.csv", "0"],
      ["././@LongLink", "L"],
    ]);
    expect(Buffer.from(membres[1]?.contenu ?? []).toString("utf8")).toBe("x,y");
    expect(Buffer.from(nomLong(membres[2]?.contenu ?? new Uint8Array())).toString("utf8")).toBe(
      "donnees/un-nom-long.json",
    );
    // The owner's names, written in each header by the archiver of a PC.
    const proprietaire = entreeTar("c.json", "{}");
    proprietaire.write("quelquun", 265, "utf8");
    expect([...membresTar(tar(proprietaire))][0]?.proprietaires).toContain("quelquun");
    expect(() => [...membresTar(Buffer.from("du texte, pas une archive".repeat(40)))]).toThrow();
    expect(() => [...membresTar(Buffer.alloc(1024))]).toThrow();
    expect(() => [...membresTar(Buffer.alloc(10))]).toThrow();
    expect(() => [...membresTar(tar(entreeTar("d", "x", "7")))]).toThrow(/type inconnu/);
    expect(() => [...membresTar(Buffer.concat([tar(entreeTar("e", "x")), Buffer.from("cache")]))]).toThrow(
      /après la fin/,
    );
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
    const nomLongCache = gzipSync(
      tar(entreeTar("././@LongLink", "donnees/motessai.json\0", "L"), entreeTar("x", "{}")),
    );
    expect(lancer(fichier("long.tar.gz", nomLongCache)).status).toBe(1);
    expect(lancer(fichier("faux.tar.gz", gzipSync(Buffer.from("du texte, pas une archive")))).status).toBe(2);
    expect(lancer(fichier("image.png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]))).status).toBe(2);
    expect(lancer(fichier("ansi.md", Buffer.from([0x63, 0x61, 0x66, 0xe9]))).status).toBe(2);
    expect(lancer("--texte", fichier("propre2.md", "rien")).status).toBe(2);
    const sortie = lancer(fichier("mot2.md", "un motessai caché")).stdout;
    expect(sortie).toContain("trouvés : 1");
    expect(sortie).not.toContain("motessai");
  });

  it("finds an e-mail address in data too, assembled here (scan:prive reads this file)", () => {
    const adresse = ["quelquun", "exemple.org"].join("@");
    expect(lancer("--donnees", fichier("donnees.json", `{"contact":"${adresse}"}`)).status).toBe(1);
  });

  it.skipIf(process.platform !== "win32")("finds the Windows user's name, read here at run time", () => {
    expect(lancer(fichier("utilisateur.md", `dossier de ${userInfo().username} ici`)).status).toBe(1);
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
    const urgence = readFileSync("scripts/entretien/vercel.mjs", "utf8");
    for (const appel of ["argumentsRefuses(", "cheminCli()", "cliNonVerifiee(", "environnementCli("]) {
      expect(urgence, appel).toContain(appel);
    }
    // The token in the CLI's own environment, never on its command line (a « -- » would turn it into a plain word).
    expect(urgence).toContain("VERCEL_TOKEN: jeton");
    expect(urgence).not.toMatch(/["'`]--token["'`]/);
    expect(urgence).toContain("projet?.projectName !== PROJET");
    expect(urgence).toContain("cibleRefusee(");
    expect(urgence).toContain("VERCEL_PROJECT_ID: projectId");
    // Never the standard input: « env update » reads it before « --value ».
    expect(urgence).toContain('stdio: ["ignore", "inherit", "inherit"]');
    for (const outil of [preversion, pareFeu, urgence]) {
      expect(outil).toContain("cheminCli()");
      expect(outil).not.toMatch(/process\.env\.?\[?["']?(?:LOCALAPPDATA|SOVERMAP_CLI_VERCEL)/);
    }
    expect(pareFeu).toContain("hasDraft !== false");
    expect(pareFeu).not.toMatch(/["'`]--team-level/);
  });
});
