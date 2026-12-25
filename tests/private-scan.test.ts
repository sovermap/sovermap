import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { compiler, lireListe } from "../scripts/lib/mots-interdits.mjs";
import {
  DEPENDABOT_SIGNOFF,
  emailAllowed,
  etatListe,
  argsFichiersPoses,
  horsDeLaRacine,
  RENVOIS_INTERNES_PAS_ENCORE_NETTOYES,
  renvoisInternesLus,
  type ScanContext,
  scanCommitMessage,
  scanIdentity,
  scanRenvoisInternes,
  scanText,
} from "../scripts/lib/private-scan";

// Fictitious values only (no real name, no real account). The personal-looking samples are assembled at run time, so
// that this file itself never holds a full pattern and passes `npm run scan:prive`.
const empreinte = "ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12";
const ctx: ScanContext = {
  windowsUser: "jexem",
  liste: compiler(lireListe(["Exemplaire", "Autre Projet", "~Prenomtest", empreinte].join("\n"))),
};
const at = "@";
const mail = (local: string, domain: string) => `${local}${at}${domain}`;
const winPath = ["C:", "Users", "jexem", "x"].join("\\");
const bashPath = ["", "c", "Users", "quelqu-un"].join("/");
const noreply = (id: string, nom: string) => mail(`${id}+${nom}`, "users.noreply.github.com");

describe("emailAllowed", () => {
  it("accepts no-reply addresses, the project domain and examples", () => {
    for (const email of [
      noreply("123", "sovermap[bot]"),
      mail("noreply", "github.com"),
      mail("noreply", "anthropic.com"),
      mail("contact", "sovermap.com"),
      mail("a", "example.com"),
      mail("b", "test.example"),
    ]) {
      expect(emailAllowed(email), email).toBe(true);
    }
  });
  it("refuses any other address", () => {
    for (const email of [mail("jean", "gmail.com"), mail("x", "outlook.fr"), mail("y", "anthropic.com")]) {
      expect(emailAllowed(email), email).toBe(false);
    }
  });
});

describe("scanText", () => {
  it("finds a personal path, the Windows user, a forbidden word and a personal address, without printing them", () => {
    const text = [winPath, `voir ${bashPath}`, "signé Exemplaire", `écrire à ${mail("jean", "gmail.com")}`].join("\n");
    const findings = scanText(text, "f.md", ctx);
    const kinds = findings.map((f) => f.kind).join(" | ");
    expect(kinds).toContain("dossier d'utilisateur Windows");
    expect(kinds).toContain("nom d'utilisateur Windows");
    expect(kinds).toContain("mot interdit n° 1");
    expect(kinds).toContain("adresse e-mail non autorisée (@gmail.com)");
    for (const finding of findings) expect(finding.kind.toLowerCase()).not.toContain("exemplaire");
  });
  it("finds a private key and the usual tokens, by their kind, without printing them", () => {
    // Assembled at run time: this file never holds a full secret and passes `npm run scan:prive`.
    const cle = ["-----BEGIN", "PRIVATE KEY-----"].join(" ");
    const github = ["ghp", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8"].join("_");
    const aws = ["AKIA", "ABCDEFGHIJKLMNOP"].join("");
    const jwt = [
      "eyJhbGciOiJIUzI1NiIsInR5cCI6",
      "eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6",
      "SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV",
    ].join(".");
    const api = ["sk", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4"].join("-");
    const slack = ["xoxb", "1234567890-abcdefghij"].join("-");
    const trouves = scanText([cle, github, aws, jwt, api, slack, "rien ici"].join("\n"), "f.md", ctx);
    expect(trouves.map((f) => f.kind)).toEqual([
      "clé privée",
      "jeton GitHub",
      "clé AWS",
      "jeton JWT",
      "clé d'API (sk-)",
      "jeton Slack",
    ]);
    expect(trouves.map((f) => f.where)).toEqual(["f.md:1", "f.md:2", "f.md:3", "f.md:4", "f.md:5", "f.md:6"]);
    expect(scanText("un mot-clé ordinaire, une clé étrangère, sk-court", "f.md", ctx)).toEqual([]);
  });
  it("finds an address whose domain is accented, or written with a full-width at sign", () => {
    expect(scanText(`écrire à ${mail("jean", "mairie-évry.fr")}`, "f.md", ctx)).toEqual([
      { where: "f.md:1", kind: "adresse e-mail non autorisée (@mairie-évry.fr)" },
    ]);
    expect(scanText(`écrire à ${["jean", "mairie.fr"].join("＠")}`, "f.md", ctx)).toEqual([
      { where: "f.md:1", kind: "adresse e-mail non autorisée (@mairie.fr)" },
    ]);
    expect(scanText(`écrire à ${mail("contact", "sovermap.com")}`, "f.md", ctx)).toEqual([]);
  });
  it("says where, line by line", () => {
    expect(scanText("rien\nrien\nvu Exemplaire", "x.md", ctx)).toEqual([
      { where: "x.md:3", kind: "mot interdit n° 1" },
    ]);
  });
  it("matches a whole word only, whatever its case, and a phrase across any run of spaces", () => {
    expect(scanText("EXEMPLAIRE.", "x.md", ctx)).toHaveLength(1);
    expect(scanText("un-exemplaire-ici", "x.md", ctx)).toHaveLength(1);
    expect(scanText("exemplaires", "x.md", ctx)).toEqual([]);
    expect(scanText("monexemplaire", "x.md", ctx)).toEqual([]);
    expect(scanText("exemplaire2", "x.md", ctx)).toEqual([]);
    expect(scanText("vu dans AUTRE   PROJET", "x.md", ctx)[0]?.kind).toBe("mot interdit n° 2");
  });
  it("finds a forbidden hash by any prefix of 7 to 40 characters, and nothing shorter or longer", () => {
    for (const texte of [empreinte, empreinte.slice(0, 7), `commit ${empreinte.slice(0, 12).toUpperCase()}.`]) {
      expect(
        scanText(texte, "x.md", ctx).map((f) => f.kind),
        texte,
      ).toEqual(["empreinte interdite"]);
    }
    expect(scanText(empreinte.slice(0, 6), "x.md", ctx)).toEqual([]);
    expect(scanText(`${empreinte}${"0".repeat(24)}`, "x.md", ctx)).toEqual([]);
    expect(scanText("ab12cd34ef56ffff", "x.md", ctx)).toEqual([]);
  });
  it("skips the words marked « ~ » in data, never a hash nor another word", () => {
    expect(scanText("Prenomtest", "x.md", ctx)).toHaveLength(1);
    expect(scanText("Prenomtest", "referentiels/x.csv", ctx, { donnees: true })).toEqual([]);
    expect(scanText(`Exemplaire ${empreinte}`, "referentiels/x.csv", ctx, { donnees: true })).toHaveLength(2);
  });
  it("runs without a list (the CI), still finding paths and addresses", () => {
    const sansListe: ScanContext = { windowsUser: null, liste: null };
    expect(scanText("Exemplaire", "x.md", sansListe)).toEqual([]);
    expect(scanText(winPath, "x.md", sansListe)).toHaveLength(1);
  });
});

describe("scanIdentity", () => {
  const robot = { name: "sovermap[bot]", email: noreply("362490283", "sovermap[bot]") };
  const actions = { name: "github-actions[bot]", email: noreply("41898282", "github-actions[bot]") };
  it("accepts the robot, the GitHub Actions robot, Dependabot and GitHub, each with its own address", () => {
    const ok = [
      { authorName: robot.name, authorEmail: robot.email, committerName: robot.name, committerEmail: robot.email },
      {
        authorName: robot.name,
        authorEmail: robot.email,
        committerName: "GitHub",
        committerEmail: mail("noreply", "github.com"),
      },
      {
        authorName: actions.name,
        authorEmail: actions.email,
        committerName: actions.name,
        committerEmail: actions.email,
      },
      {
        authorName: "dependabot[bot]",
        authorEmail: noreply("49699333", "dependabot[bot]"),
        committerName: "GitHub",
        committerEmail: mail("noreply", "github.com"),
      },
    ];
    for (const identity of ok) expect(scanIdentity(identity, "c")).toEqual([]);
  });
  it("refuses a person's account, a personal address, a real name, or a robot's name with another address", () => {
    const bad = [
      { authorName: "jean-exemple", authorEmail: noreply("1234", "jean-exemple") },
      { authorName: robot.name, authorEmail: mail("jean", "gmail.com") },
      { authorName: "Jean Exemple", authorEmail: robot.email },
      { authorName: actions.name, authorEmail: noreply("99", "evil[bot]") },
      { authorName: "GitHub", authorEmail: robot.email },
    ];
    for (const b of bad) {
      expect(
        scanIdentity({ ...b, committerName: robot.name, committerEmail: robot.email }, "c").length,
        b.authorName,
      ).toBe(1);
    }
  });
});

describe("Dependabot's sign-off line", () => {
  const support = mail("support", "github.com");
  const message = (...lines: string[]) =>
    ["build(deps-dev): Bump eslint from 9.39.5 to 10.15.0", "", "Bumps eslint.", "", ...lines].join("\n");

  it("is the exact line Dependabot writes", () => {
    expect(DEPENDABOT_SIGNOFF).toBe(`Signed-off-by: dependabot[bot] <${support}>`);
  });
  it("passes in a commit message, alone or with Windows line ends", () => {
    expect(scanCommitMessage(message(DEPENDABOT_SIGNOFF), "commit a (message)", ctx)).toEqual([]);
    expect(scanCommitMessage(message(DEPENDABOT_SIGNOFF).replace(/\n/g, "\r\n"), "commit a (message)", ctx)).toEqual(
      [],
    );
  });
  it("still refuses the same address anywhere else: another line of a message, a file, a changed line", () => {
    const kinds = (findings: { kind: string }[]) => findings.map((f) => f.kind);
    for (const line of [
      `Signed-off-by: quelqu-un <${support}>`,
      `${DEPENDABOT_SIGNOFF} et plus`,
      ` ${DEPENDABOT_SIGNOFF}`,
      `écrire à ${support}`,
      `écrire à ${mail("security", "github.com")}`,
    ]) {
      expect(kinds(scanCommitMessage(message(line), "commit a (message)", ctx)), line).toEqual([
        "adresse e-mail non autorisée (@github.com)",
      ]);
    }
    expect(scanText(DEPENDABOT_SIGNOFF, "f.md", ctx)).toHaveLength(1);
  });
});

describe("etatListe", () => {
  it("is closed by default on the PC: a missing list, or one without words or forbidden hashes, fails; the CI says where the list is read", () => {
    expect(etatListe(null, false).ok).toBe(false);
    expect(etatListe({ mots: 0, empreintes: 3 }, false)).toEqual({
      ok: false,
      texte: expect.stringMatching(/sans aucun mot/) as unknown as string,
    });
    expect(etatListe({ mots: 2, empreintes: 0 }, false)).toEqual({
      ok: false,
      texte: expect.stringMatching(/sans aucune empreinte/) as unknown as string,
    });
    expect(etatListe(null, true)).toEqual({
      ok: true,
      texte: expect.stringMatching(/mots-interdits/) as unknown as string,
    });
    expect(etatListe({ mots: 2, empreintes: 5 }, false)).toEqual({
      ok: true,
      texte: "liste locale : 2 mots, 5 empreintes",
    });
  });
});

// The references to internal notes. The phrases are
// assembled at run time, like the personal samples above: this file never holds one, and passes the control it tests.
describe("scanRenvoisInternes", () => {
  const phrases: string[] = [
    ["ME", "GA C3, B.2"].join(""),
    ["(ME", "GA § 0.2)"].join(""),
    ["decision 3 of the ow", "ner's ", "advisor"].join(""),
    ["décision 1 du conseil", "ler du propri", "étaire"].join(""),
    ["le 3100 est à l'", "autre projet du ", "propri", "étaire"].join(""),
    ["a tool of ", "another project of the ow", "ner"].join(""),
    ["(", "point 05 du ", "propri", "étaire", ")"].join(""),
    ["(the ow", "ner's ", "point 05)"].join(""),
    ["(br", "ief of chan", "tier 3, B.2)"].join(""),
    ["(br", "ief B.8)"].join(""),
    ["(point 13", ", § 10)"].join(""),
    ["(point 11", ", Q2 A)"].join(""),
    ["// Br", "ief B.11: a trial"].join(""),
    ["// Po", "int 02, Q2: every domain"].join(""),
    ["the ow", "ner's correction 7"].join(""),
    ["the rule of 09/12/2026, authori", "sation 45"].join(""),
  ];

  it.each(phrases.map((phrase, i) => [i + 1, phrase] as const))(
    "refuses phrase %i, and never shows it",
    (_n, phrase) => {
      const findings = scanRenvoisInternes(["ligne propre", `// ${phrase}`, "autre ligne"].join("\n"), "lib/x.ts");
      expect(findings).toHaveLength(1);
      expect(findings[0]?.where).toBe("lib/x.ts:2");
      expect(findings[0]?.kind).toBe("renvoi à une note interne");
    },
  );

  it("lets a clean file pass, the ordinary words of the project included", () => {
    const propre = [
      ["Sur décision du propri", "étaire, la porte est ouverte."].join(""),
      "Un autre projet Vercel que sovermap est refusé.",
      "MEGA est un préfixe d'unité (mégaoctet).",
      "Voir le point 5 de la méthode.",
      "// Reads the index (point 5 of the method, § 9).",
      ["// According to a br", "ief of November 2025 from a research institute."].join(""),
    ].join("\n");
    expect(scanRenvoisInternes(propre, "docs/x.md")).toEqual([]);
  });

  it("leaves the control itself alone, and reads everything else", () => {
    const sale = ["ME", "GA C3"].join("");
    for (const fichier of ["scripts/lib/private-scan.ts", "tests/private-scan.test.ts"]) {
      expect(renvoisInternesLus(fichier), fichier).toBe(false);
      expect(scanRenvoisInternes(sale, fichier), fichier).toEqual([]);
    }
    for (const fichier of [
      "lib/x.ts",
      "pipeline/source.ts",
      ".github/workflows/collecte.yml",
      "docs/methode.md",
      ".github/workflows/ci.yml",
      "next.config.ts",
      "lib/security/headers.ts",
      "scripts/scan-prive.ts",
    ]) {
      expect(renvoisInternesLus(fichier), fichier).toBe(true);
    }
  });

  it("refuses a file or a folder that the root of the repository does not expect", () => {
    for (const fichier of [
      "NOTES.md",
      ".outil/regles.md",
      ".outil",
      "notes/plan.md",
      "docs/.brouillon.md",
      "tests/.cache/x.json",
      "readme.md",
    ])
      expect(horsDeLaRacine(fichier), fichier).toBe(true);
    for (const fichier of ["README.md", ".github/workflows/ci.yml", "docs/methode.md", "lib/porte.ts", ".gitignore"])
      expect(horsDeLaRacine(fichier), fichier).toBe(false);
    const suivis = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
    expect(suivis.length).toBeGreaterThan(300);
    expect(suivis.filter(horsDeLaRacine)).toEqual([]);
  });

  it("sees such a file in the commit that adds it, even once a later commit removed it", () => {
    const depot = mkdtempSync(path.join(tmpdir(), "sovermap-poses-"));
    const git = (...args: string[]) =>
      execFileSync("git", ["-c", "user.name=essai", "-c", "user.email=essai@service.example", ...args], {
        cwd: depot,
        encoding: "utf8",
      }).trim();
    const pose = (sha: string) =>
      git(...argsFichiersPoses(sha))
        .split("\0")
        .filter((f) => f !== "" && horsDeLaRacine(f));
    try {
      git("init", "-q");
      writeFileSync(path.join(depot, "README.md"), "a\n");
      writeFileSync(path.join(depot, "NOTES.md"), "b\n");
      git("add", "README.md", "NOTES.md");
      git("commit", "-qm", "one");
      const premier = git("rev-parse", "HEAD");
      git("rm", "-q", "NOTES.md");
      git("commit", "-qm", "two");
      expect(pose(premier)).toEqual(["NOTES.md"]);
      // Its removal is what is wanted: never refused.
      expect(pose(git("rev-parse", "HEAD"))).toEqual([]);
    } finally {
      rmSync(depot, { recursive: true, force: true });
    }
  });

  it("exempts no file: the list of files not yet cleaned is empty", () => {
    expect(RENVOIS_INTERNES_PAS_ENCORE_NETTOYES).toHaveLength(0);
  });
});
