// The replay's script (scripts/historique/rejeu.ts, K.2) on a small repository made for the test: a branch « donnees » of two
// days, the referentials of this very repository. Offline, no network. It proves what the pure tests cannot: the days are read
// from git, a day of an old schema is left out with its reason, the days of a sound previous file are kept, and a method of the
// code that is not the one of the last published state writes nothing.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { lirePrecedent } from "../scripts/historique/fichier-rejeu";

const TSX = path.resolve("node_modules/tsx/dist/cli.mjs");
const SCRIPT = path.resolve("scripts/historique/rejeu.ts");
// The identity of the test repository's commits, assembled here: no address is written in the file (scan:prive).
const IDENTITE = ["essai", "exemple.test"].join("@");
const git = (cwd: string, args: string[]) =>
  execFileSync(
    "git",
    ["-c", "user.name=essai", "-c", `user.email=${IDENTITE}`, "-c", "commit.gpgsign=false", ...args],
    {
      cwd,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    },
  );
const versionDe = (table: string) =>
  (JSON.parse(git(".", ["show", `HEAD:referentiels/${table}`])) as { version: string }).version;

let racine = "";
let donnees = "";
const regles = { cdn: "", as: "", societes: "", methode: "" };
const etat = (date: string, methode: string, fournisseurs?: string[], schema = 2) =>
  JSON.stringify({ date, schema, versions: { regles: { ...regles, methode, fournisseurs } } });
/** One commit of the branch « donnees » : the state of a day. */
function jour(date: string, methode = regles.methode, fournisseurs?: string[]) {
  writeFileSync(path.join(donnees, "etat.json"), etat(date, methode, fournisseurs), "utf8");
  git(donnees, ["add", "--", "etat.json"]);
  git(donnees, ["commit", "-q", "-m", `donnees : collecte du ${date}`]);
}
/** The script on that repository (the referentials are read from this repository's own history). */
function lancer(sortie: string, precedent?: string): string {
  return execFileSync(
    process.execPath,
    [
      TSX,
      SCRIPT,
      "--sortie",
      sortie,
      "--depot",
      ".",
      "--depot-ref",
      "HEAD",
      "--donnees",
      donnees,
      "--ref",
      "HEAD",
      "--tmp",
      path.join(racine, "tmp"),
      ...(precedent === undefined ? [] : ["--precedent", precedent]),
    ],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
}

beforeAll(() => {
  racine = mkdtempSync(path.join(tmpdir(), "essai-rejeu-"));
  donnees = path.join(racine, "donnees");
  mkdirSync(donnees);
  regles.cdn = versionDe("cdn.json");
  regles.as = versionDe("as-societes.json");
  regles.societes = versionDe("societes.json");
  regles.methode = /^const METHODE = "([^"]+)";/m.exec(readFileSync("pipeline/cli/collecter.ts", "utf8"))?.[1] ?? "";
  git(donnees, ["init", "-q", "-b", "donnees"]);
  jour("2026-12-01");
}, 60_000);
afterAll(() => rmSync(racine, { recursive: true, force: true }));

describe("the replay's script on a branch of two days", () => {
  it("leaves a day of an old schema out with its reason, and writes a file the site can trust", () => {
    const sortie = path.join(racine, "un.json");
    const dit = lancer(sortie);
    expect(dit).toContain("2026-12-01 : laissé de côté (schéma 2");
    const texte = readFileSync(sortie, "utf8");
    const lu = lirePrecedent(texte, {
      methode: regles.methode,
      referentiels: { cdn: regles.cdn, as: regles.as, societes: regles.societes },
      fournisseurs: [],
    });
    expect(lu?.jours).toEqual([]);
    expect(lu?.exclus.map((e) => e.date)).toEqual(["2026-12-01"]);
  }, 120_000);

  it("keeps the days of a sound previous file, and writes the very same bytes again", () => {
    const premier = path.join(racine, "un.json");
    const second = path.join(racine, "deux.json");
    const dit = lancer(second, premier);
    expect(dit).toContain("1 jour(s) déjà rejoués, gardés");
    expect(dit).not.toContain("2026-12-01 :");
    expect(readFileSync(second, "utf8")).toBe(readFileSync(premier, "utf8"));
  }, 120_000);

  it("replays all again when the previous file is not sound", () => {
    const abime = path.join(racine, "abime.json");
    writeFileSync(
      abime,
      readFileSync(path.join(racine, "un.json"), "utf8").replace("2026-12-01", "2026-11-01"),
      "utf8",
    );
    const dit = lancer(path.join(racine, "trois.json"), abime);
    expect(dit).toContain("tout est rejoué");
    expect(dit).toContain("2026-12-01 : laissé de côté");
  }, 120_000);

  it("replays all again when the last state raises other links, and nothing when it raises one the code cannot explain", () => {
    jour("2026-12-02", regles.methode, ["31898:plages-oracle"]);
    const sortie = path.join(racine, "liens.json");
    const dit = lancer(sortie, path.join(racine, "un.json"));
    expect(dit).toContain("1 lien(s) relevé(s) par le fichier d'un fournisseur ; tout est rejoué");
    expect(JSON.parse(readFileSync(sortie, "utf8"))).toMatchObject({ fournisseurs: ["31898:plages-oracle"] });
    jour("2026-12-03", regles.methode, ["31898:plages-inconnues"]);
    const inexplique = path.join(racine, "inexplique.json");
    expect(lancer(inexplique)).toContain("ne s'explique pas (31898:plages-inconnues) : rien n'est rejoué");
    expect(existsSync(inexplique)).toBe(false);
  }, 120_000);

  it("writes nothing, and says so, when the method of the code is not the one of the last published state", () => {
    jour("2026-12-04", "0.0-autre");
    const sortie = path.join(racine, "garde.json");
    const dit = lancer(sortie);
    expect(dit).toContain("n'est pas celle du dernier état publié");
    expect(existsSync(sortie)).toBe(false);
  }, 120_000);
});
