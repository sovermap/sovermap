// The guards of what goes public, run as they run for real, in throwaway Git repositories, with a
// made-up list (never the real words): scripts/garde-envoi.mjs (the local pre-push hook), scripts/mots-interdits-ci.mjs
// (the CI's job) and scripts/scan-prive.ts. The scenarios are here: the old
// « main » pushed by mistake, a robot's commit laid on top of it, a remote renamed with its old remote-tracking
// references, an address with a capital letter.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const GARDE = path.join(racine, "scripts", "garde-envoi.mjs");
const CI = path.join(racine, "scripts", "mots-interdits-ci.mjs");
const SCAN = path.join(racine, "scripts", "scan-prive.ts");
const TSX = path.join(racine, "node_modules", "tsx", "dist", "cli.mjs");
const at = "@";
const ROBOT = { nom: "sovermap[bot]", adresse: `362490283+sovermap[bot]${at}users.noreply.github.com` };
const DEPENDABOT = { nom: "dependabot[bot]", adresse: `49699333+dependabot[bot]${at}users.noreply.github.com` };
const PERSONNE = { nom: "Quelqu Un", adresse: `quelqu-un${at}example.com` };
const ZERO = "0".repeat(40);
const FICTIVE = "f".repeat(40);
const AIDE = '!bash "$USERPROFILE/.config/sovermap-app/git-credential-sovermap.sh"';
const ORGA = "https://github.com/sovermap/sovermap.git";

const dossiers: string[] = [];
afterEach(() => {
  for (const d of dossiers.splice(0)) rmSync(d, { recursive: true, force: true });
});

function depot() {
  const d = mkdtempSync(path.join(tmpdir(), "garde-envoi-"));
  dossiers.push(d);
  const git = (args: string[], qui = ROBOT) =>
    execFileSync("git", ["-c", "commit.gpgsign=false", ...args], {
      cwd: d,
      encoding: "utf8",
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: qui.nom,
        GIT_AUTHOR_EMAIL: qui.adresse,
        GIT_COMMITTER_NAME: qui.nom,
        GIT_COMMITTER_EMAIL: qui.adresse,
      },
    }).trim();
  git(["init", "-q", "-b", "main"]);
  mkdirSync(path.join(d, ".prive"));
  writeFileSync(path.join(d, ".prive", "mots-interdits.txt"), "Exemplaire\n~Prenomtest\n");
  const empreintes = (...shas: string[]) =>
    writeFileSync(path.join(d, ".prive", "empreintes-ancien-depot.txt"), `${[FICTIVE, ...shas].join("\n")}\n`);
  empreintes();
  const commit = (fichier: string, contenu: string, message = "chore: essai", qui = ROBOT) => {
    mkdirSync(path.dirname(path.join(d, fichier)), { recursive: true });
    writeFileSync(path.join(d, fichier), contenu);
    git(["add", "--", fichier], qui);
    git(["commit", "-q", "-m", message], qui);
    return git(["rev-parse", "HEAD"]);
  };
  const aideDuRobot = () => {
    git(["config", "credential.https://github.com/sovermap.helper", ""]);
    git(["config", "--add", "credential.https://github.com/sovermap.helper", AIDE]);
  };
  return { d, git, commit, empreintes, aideDuRobot };
}

const garde = (d: string, args: string[], lignes: string, env: Record<string, string> = {}) =>
  spawnSync(process.execPath, [GARDE, ...args], {
    cwd: d,
    input: lignes,
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
const ligne = (sha: string, ref = "refs/heads/main") => `${ref} ${sha} ${ref} ${ZERO}\n`;
const LOCAL = ["", "un-dossier-local"];

// Real pushes to bare repositories: 30 seconds each, since a loaded PC once took more than the default 5 (29/11/2026).
describe("garde-envoi (the pre-push hook)", { timeout: 30_000 }, () => {
  it("lets a clean history of the robot go, and says so in numbers", () => {
    const { d, commit } = depot();
    const sha = commit("a.md", "bonjour\n");
    const r = garde(d, LOCAL, ligne(sha));
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain("1 commit(s) atteints");
  });
  it("refuses a person's identity, a forbidden word in a message or in an added line, and a branch proto/*", () => {
    const a = depot();
    expect(garde(a.d, LOCAL, ligne(a.commit("a.md", "x\n", "chore: x", PERSONNE))).status).toBe(1);
    const b = depot();
    expect(garde(b.d, LOCAL, ligne(b.commit("a.md", "x\n", "chore: Exemplaire"))).status).toBe(1);
    const c = depot();
    expect(garde(c.d, LOCAL, ligne(c.commit("docs/a.md", "vu Exemplaire\n"))).status).toBe(1);
    const e = depot();
    expect(garde(e.d, LOCAL, ligne(e.commit("a.md", "x\n"), "refs/heads/proto/x")).status).toBe(1);
  });
  it("refuses a personal path or an address that is not allowed in an added line, and keeps Dependabot's sign-off", () => {
    const a = depot();
    const chemin = ["C:", "Users", "quelqu-un", "x"].join("\\");
    expect(garde(a.d, LOCAL, ligne(a.commit("docs/a.md", `${chemin}\n`))).status).toBe(1);
    const b = depot();
    expect(garde(b.d, LOCAL, ligne(b.commit("docs/a.md", `écrire à quelqu-un${at}gmail.com\n`))).status).toBe(1);
    const c = depot();
    const signature = `Signed-off-by: dependabot[bot] <support${at}github.com>`;
    expect(garde(c.d, LOCAL, ligne(c.commit("a.md", "x\n", `build(deps): x\n\n${signature}`))).status).toBe(0);
  });
  it("reads the copies of public referentials as data: a word marked « ~ » passes there, and only there", () => {
    const a = depot();
    expect(garde(a.d, LOCAL, ligne(a.commit("referentiels/x.csv", "Prenomtest\n"))).status).toBe(0);
    const b = depot();
    expect(garde(b.d, LOCAL, ligne(b.commit("docs/x.md", "Prenomtest\n"))).status).toBe(1);
  });
  it("refuses an archived history pushed by mistake, and a robot's commit laid on top of it, by its hashes", () => {
    const { d, commit, empreintes } = depot();
    const vieux = commit("a.md", "x\n", "chore: ancien");
    empreintes(vieux);
    const r1 = garde(d, LOCAL, ligne(vieux));
    expect(r1.status).toBe(1);
    expect(r1.stderr).toContain(" 1 commit(s) interdit(s)");
    expect(r1.stderr).toContain(" 0 identité(s) non permise(s)");
    const dessus = commit("b.md", "y\n", "chore: initial public release");
    const r2 = garde(d, LOCAL, ligne(dessus));
    expect(r2.status).toBe(1);
    expect(r2.stderr).toContain(" 1 commit(s) interdit(s)");
  });
  it("never reads fewer commits because a remote-tracking reference knows them (another name, or the same renamed)", () => {
    const autre = depot();
    const sha = autre.commit("a.md", "x\n", "chore: x", PERSONNE);
    autre.git(["update-ref", "refs/remotes/ancien/main", sha]);
    const nu = depot().d;
    autre.git(["remote", "add", "nouveau", nu]);
    const r0 = garde(autre.d, ["nouveau", nu], ligne(sha));
    expect(r0.status).toBe(1);
    expect(r0.stderr).toContain(" 1 identité(s) non permise(s)");
    const meme = depot();
    const vieux = meme.commit("a.md", "x\n", "chore: x", PERSONNE);
    meme.git(["remote", "add", "origin", "https://example.invalid/ancien.git"]);
    meme.git(["update-ref", "refs/remotes/origin/main", vieux]);
    meme.git(["remote", "set-url", "origin", ORGA]);
    meme.aideDuRobot();
    const r = garde(meme.d, ["origin", ORGA], ligne(vieux));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(" 1 identité(s) non permise(s)");
  });
  it("aims at the organization only through « https://github.com/sovermap/ », exactly, and the robot's helper, with one root", () => {
    const { d, git, commit, aideDuRobot } = depot();
    const sha = commit("README.md", "x\n");
    for (const adresse of [
      `git${at}github.com:sovermap/sovermap.git`,
      "https://github.com/Sovermap/sovermap.git",
      "https://github.com:443/sovermap/sovermap.git",
      `ssh://git${at}ssh.github.com:443/sovermap/sovermap.git`,
      "https://github.com./sovermap/sovermap.git",
      "https://github.com/%73overmap/sovermap.git",
      "https://github.com/sovermap/../x/sovermap.git",
      "gh-perso:sovermap/sovermap.git",
      "https://example.invalid/sovermap.git",
    ]) {
      expect(garde(d, ["x", adresse], ligne(sha)).status, adresse).toBe(1);
    }
    expect(garde(d, ["x", ORGA], ligne(sha)).status).toBe(1);
    git(["config", "credential.https://github.com/sovermap.helper", AIDE]);
    expect(garde(d, ["x", ORGA], ligne(sha)).status).toBe(1);
    git(["config", "--unset-all", "credential.https://github.com/sovermap.helper"]);
    aideDuRobot();
    expect(garde(d, ["x", ORGA], ligne(sha)).status).toBe(0);
    // A second root (an unrelated history merged in) is refused.
    git(["checkout", "-q", "--orphan", "autre"]);
    git(["rm", "-q", "-rf", "."]);
    const autre = commit("SECURITY.md", "y\n");
    git(["checkout", "-q", "main"]);
    git(["merge", "-q", "--allow-unrelated-histories", "-m", "chore: deux racines", autre]);
    expect(garde(d, ["x", ORGA], ligne(git(["rev-parse", "HEAD"]))).status).toBe(1);
  });
  it("refuses, toward the organization, a file the root does not expect, even removed since, whatever branch is checked out", () => {
    const { d, git, commit, aideDuRobot } = depot();
    aideDuRobot();
    const propre = commit("README.md", "x\n");
    git(["checkout", "-q", "-b", "autre"]);
    commit("NOTES.md", "y\n");
    git(["rm", "-q", "NOTES.md"]);
    git(["commit", "-q", "-m", "chore: retrait"]);
    const autre = git(["rev-parse", "HEAD"]);
    git(["checkout", "-q", "main"]);
    expect(garde(d, ["x", ORGA], ligne(propre)).status).toBe(0);
    const r = garde(d, ["x", ORGA], ligne(autre, "refs/heads/autre"));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(" 1 commit(s) avec un fichier que la racine du dépôt n'attend pas");
    // The branch of the data has a root of its own.
    expect(garde(d, ["x", ORGA], ligne(autre, "refs/heads/donnees")).status).toBe(0);
  });
  it("refuses Git configuration given on the command line, and Git's object replacements", () => {
    const a = depot();
    const sha = a.commit("a.md", "x\n");
    expect(garde(a.d, LOCAL, ligne(sha), { GIT_CONFIG_PARAMETERS: "'credential.helper='" }).status).toBe(1);
    expect(garde(a.d, LOCAL, ligne(sha), { GIT_CONFIG_COUNT: "1" }).status).toBe(1);
    const b = depot();
    b.commit("a.md", "x\n", "chore: x", PERSONNE);
    const second = b.commit("b.md", "y\n");
    // The robot's commit shown as a root: « git log » would no longer reach the person's commit, the push still would.
    b.git(["replace", "--graft", second]);
    expect(garde(b.d, LOCAL, ligne(second)).status).toBe(1);
  });
  it("reads an annotated tag's tagger and message, and refuses what is neither a commit nor a tag", () => {
    const a = depot();
    a.commit("a.md", "x\n");
    a.git(["tag", "-a", "v1", "-m", "version 1"]);
    expect(garde(a.d, LOCAL, ligne(a.git(["rev-parse", "v1"]), "refs/tags/v1")).status).toBe(0);
    a.git(["tag", "-a", "v2", "-m", "version 2"], PERSONNE);
    expect(garde(a.d, LOCAL, ligne(a.git(["rev-parse", "v2"]), "refs/tags/v2")).status).toBe(1);
    a.git(["tag", "-a", "v3", "-m", "vu Exemplaire"]);
    expect(garde(a.d, LOCAL, ligne(a.git(["rev-parse", "v3"]), "refs/tags/v3")).status).toBe(1);
    const blob = a.git(["rev-parse", "HEAD:a.md"]);
    expect(garde(a.d, LOCAL, ligne(blob, "refs/tags/b")).status).toBe(1);
  });
  it("refuses a list it cannot read (UTF-16), or one without any forbidden hash", () => {
    const a = depot();
    const sha = a.commit("a.md", "x\n");
    writeFileSync(path.join(a.d, ".prive", "mots-interdits.txt"), Buffer.from("Exemplaire\n", "utf16le"));
    expect(garde(a.d, LOCAL, ligne(sha)).status).toBe(1);
    const b = depot();
    const sha2 = b.commit("a.md", "x\n");
    writeFileSync(path.join(b.d, ".prive", "empreintes-ancien-depot.txt"), "");
    expect(garde(b.d, LOCAL, ligne(sha2)).status).toBe(1);
  });
});

const ci = (d: string, env: Record<string, string>) =>
  spawnSync(process.execPath, [CI], {
    cwd: d,
    encoding: "utf8",
    env: {
      ...process.env,
      PRIVE_MOTS: "",
      EVENEMENT: "pull_request",
      BASE: "",
      TETE: "HEAD",
      AUTEUR: "",
      TITRE: "",
      TEXTE: "",
      BRANCHE: "",
      ...env,
    },
  });
const SECRET = `Exemplaire\n${FICTIVE}`;

describe("mots-interdits-ci (the CI's job)", () => {
  it("skips a pull request without the secret, and refuses a push without it", () => {
    const { d, commit } = depot();
    commit("a.md", "Exemplaire\n");
    const r = ci(d, {});
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("sauté");
    expect(ci(d, { EVENEMENT: "push" }).status).toBe(1);
  });
  it("finds a word in the tree, a title or a commit message, and passes a clean tree", () => {
    const propre = depot();
    propre.commit("a.md", "bonjour\n");
    expect(ci(propre.d, { PRIVE_MOTS: SECRET }).status).toBe(0);
    expect(ci(propre.d, { PRIVE_MOTS: SECRET, TITRE: "feat: Exemplaire" }).status).toBe(1);
    const sale = depot();
    sale.commit("a.md", "vu Exemplaire\n");
    expect(ci(sale.d, { PRIVE_MOTS: SECRET }).status).toBe(1);
    const message = depot();
    message.commit("a.md", "x\n", "chore: Exemplaire");
    expect(ci(message.d, { PRIVE_MOTS: SECRET }).stdout).toContain("1 message(s) de commit");
  });
  it("never compares the texts of a pull request of Dependabot with the list (a third party's words, a public verdict), and still reads its files", () => {
    const textes = depot();
    textes.commit("a.md", "x\n", "chore: Exemplaire", DEPENDABOT);
    const dependabot = {
      PRIVE_MOTS: SECRET,
      AUTEUR: "dependabot[bot]",
      TITRE: "Bump Exemplaire",
      TEXTE: "Exemplaire",
      BRANCHE: "dependabot/npm_and_yarn/Exemplaire",
    };
    const r = ci(textes.d, dependabot);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("PR de Dependabot");
    // The same texts from anyone else are still refused (a commit of another author on its branch included), and so are
    // the files of a Dependabot pull request.
    const autre = depot();
    autre.commit("a.md", "x\n", "chore: Exemplaire");
    expect(ci(autre.d, dependabot).status).toBe(1);
    expect(ci(textes.d, { ...dependabot, AUTEUR: "sovermap[bot]" }).status).toBe(1);
    const fichier = depot();
    fichier.commit("a.md", "vu Exemplaire\n");
    expect(ci(fichier.d, dependabot).status).toBe(1);
    // Only a pull request: a push by that name is read in full.
    expect(ci(textes.d, { ...dependabot, EVENEMENT: "push" }).status).toBe(1);
  });
  it("reads a new branch's whole history, its identities and its forbidden hashes, never its head alone", () => {
    const a = depot();
    a.commit("a.md", "x\n", "chore: x", PERSONNE);
    a.commit("b.md", "y\n");
    expect(ci(a.d, { PRIVE_MOTS: SECRET, BASE: ZERO }).status).toBe(1);
    const b = depot();
    const vieux = b.commit("a.md", "x\n");
    b.commit("b.md", "y\n");
    const r = ci(b.d, { PRIVE_MOTS: `${SECRET}\n${vieux}`, BASE: ZERO });
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("1 commit(s) interdit(s)");
  });
  it("reads the referentials as data, and refuses a list it cannot read or without forbidden hashes", () => {
    const { d, commit } = depot();
    commit("referentiels/x.csv", "Prenomtest\n");
    expect(ci(d, { PRIVE_MOTS: `${SECRET}\n~Prenomtest` }).status).toBe(0);
    expect(ci(d, { PRIVE_MOTS: `${SECRET}�` }).status).toBe(1);
    expect(ci(d, { PRIVE_MOTS: "Exemplaire" }).status).toBe(1);
  });
});

const scan = (d: string) => spawnSync(process.execPath, [TSX, SCAN], { cwd: d, encoding: "utf8" });

describe("scan:prive (on the PC)", () => {
  it("refuses a forbidden commit anywhere in HEAD's history, and a list it cannot read", () => {
    const a = depot();
    const vieux = a.commit("docs/a.md", "x\n");
    a.commit("docs/b.md", "y\n");
    expect(scan(a.d).status, scan(a.d).stderr).toBe(0);
    a.empreintes(vieux);
    const r = scan(a.d);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("1 commit(s) interdit(s) dans l'historique");
    const b = depot();
    b.commit("docs/a.md", "x\n");
    writeFileSync(path.join(b.d, ".prive", "mots-interdits.txt"), Buffer.from("Exemplaire\n", "utf16le"));
    expect(scan(b.d).status).toBe(1);
  });
});
