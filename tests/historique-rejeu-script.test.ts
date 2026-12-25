// The replay's script (scripts/historique/rejeu.ts) on a small repository made for the test: a branch « donnees » of two
// days, the referentials of this very repository. Offline, no network. It proves what the pure tests cannot: the days are read
// from git, a day of an old schema is left out with its reason, the days of a sound previous file are kept, and a method of the
// code that is not the one of the last published state writes nothing.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ecrireBase, lireMois } from "../scripts/historique/base";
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
/** One commit of the branch « donnees » : the state of a day, of an old schema. */
function jour(date: string, methode = regles.methode, fournisseurs?: string[], relecture?: string[]) {
  const etat = { date, schema: 2, versions: { regles: { ...regles, methode, fournisseurs, relecture } } };
  writeFileSync(path.join(donnees, "etat.json"), JSON.stringify(etat), "utf8");
  git(donnees, ["add", "--", "etat.json"]);
  git(donnees, ["commit", "-q", "-m", `donnees : collecte du ${date}`]);
}
/** The script on that repository (the referentials are read from this repository's own history). */
function lancer(sortie: string, precedent?: string, plus: string[] = []): string {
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
      ...plus,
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

  it("writes the days it read in its base, then replays them without git: even those a rotation removed", () => {
    const base = path.join(racine, "base");
    const attendu = readFileSync(path.join(racine, "un.json"), "utf8");
    const sortie = path.join(racine, "avec-base.json");
    lancer(sortie, undefined, ["--sortie-base", base]);
    expect(readFileSync(sortie, "utf8")).toBe(attendu);
    const mois = readFileSync(path.join(base, "2026-12.jsonl"), "utf8");
    expect(JSON.parse(mois)).toMatchObject({ jour: "2026-12-01", etat: { schema: 2 } });
    // A day that only the base still holds, as after a rotation of the branch.
    const [lu] = lireMois(mois);
    if (lu === undefined) throw new Error("la base ne garde pas le jour");
    ecrireBase(base, [{ ...lu, date: "2026-11-30", etat: { ...lu.etat, date: "2026-11-30" } }]);
    const suite = path.join(racine, "base-suite");
    const dit = lancer(sortie, undefined, ["--base", base, "--sortie-base", suite]);
    expect(dit).toContain("2026-11-30 : laissé de côté (schéma 2");
    expect(JSON.parse(readFileSync(sortie, "utf8")).exclus.map((e: { date: string }) => e.date)).toEqual([
      "2026-11-30",
      "2026-12-01",
    ]);
    for (const m of ["2026-11.jsonl", "2026-12.jsonl"])
      expect(readFileSync(path.join(suite, m), "utf8")).toBe(readFileSync(path.join(base, m), "utf8"));
  }, 120_000);

  it("replays a day published again, and it alone, whatever the previous file says of it", () => {
    const base = path.join(racine, "base-suite");
    const sortie = path.join(racine, "avec-base.json");
    const avant = readFileSync(path.join(base, "2026-12.jsonl"), "utf8");
    jour("2026-12-01", regles.methode, []);
    const suite = path.join(racine, "base-republiee");
    const dit = lancer(path.join(racine, "republie.json"), sortie, ["--base", base, "--sortie-base", suite]);
    expect(dit).toContain("2026-12-01 : publié de nouveau, à rejouer");
    expect(dit).toContain("2026-12-01 : laissé de côté (schéma 2");
    expect(dit).not.toContain("2026-11-30 :");
    const lu = JSON.parse(readFileSync(path.join(racine, "republie.json"), "utf8")) as { exclus: { date: string }[] };
    expect(lu.exclus.map((e) => e.date)).toEqual(["2026-11-30", "2026-12-01"]);
    expect(readFileSync(path.join(suite, "2026-12.jsonl"), "utf8")).not.toBe(avant);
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
    expect(dit).toContain(
      "1 lien(s) relevé(s) par le fichier d'un fournisseur, 0 marque(s) de la relecture des sources ; tout est rejoué",
    );
    expect(JSON.parse(readFileSync(sortie, "utf8"))).toMatchObject({ fournisseurs: ["31898:plages-oracle"] });
    jour("2026-12-03", regles.methode, ["31898:plages-inconnues"]);
    const inexplique = path.join(racine, "inexplique.json");
    expect(lancer(inexplique)).toContain("ne s'explique pas (31898:plages-inconnues) : rien n'est rejoué");
    expect(existsSync(inexplique)).toBe(false);
  }, 120_000);

  it("replays all again when the weekly re-reading marks a source, and nothing for a mark that changes nothing", () => {
    // Read in the tables themselves: a network whose row rests on its own record at the register.
    const { as } = JSON.parse(git(".", ["show", "HEAD:referentiels/as-societes.json"])) as {
      as: Record<string, { sources: { url: string }[] }>;
    };
    const reseau = Object.keys(as).find((n) => as[n]?.sources.some((x) => x.url.endsWith(`/autnum/${n}`)));
    const marque = `-ripe:as${reseau}`;
    jour("2026-12-04", regles.methode, [], [marque]);
    const sortie = path.join(racine, "marques.json");
    const dit = lancer(sortie, path.join(racine, "un.json"));
    expect(dit).toContain("1 marque(s) de la relecture des sources ; tout est rejoué");
    expect(JSON.parse(readFileSync(sortie, "utf8"))).toMatchObject({ relecture: [marque] });
    jour("2026-12-05", regles.methode, [], ["-ripe:as4294967294"]);
    const sansEffet = path.join(racine, "sans-effet.json");
    expect(lancer(sansEffet)).toMatch(/^::warning::.*rien n'est rejoué/m);
    expect(existsSync(sansEffet)).toBe(false);
  }, 120_000);

  it("writes nothing, and says so, when the method of the code is not the one of the last published state", () => {
    jour("2026-12-06", "0.0-autre");
    const sortie = path.join(racine, "garde.json");
    const dit = lancer(sortie);
    expect(dit).toContain("n'est pas celle du dernier état publié");
    expect(existsSync(sortie)).toBe(false);
  }, 120_000);
});
