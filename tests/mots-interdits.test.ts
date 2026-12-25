import { describe, expect, it } from "vitest";
import {
  adressesNonPermises,
  chercher,
  compiler,
  estDonneePublique,
  identitePermise,
  lignesAjouteesParFichier,
  lireListe,
  listeLisible,
  texteDe,
} from "../scripts/lib/mots-interdits.mjs";

// A made-up list (the tests never use the real words).
const empreinte = "0123456789abcdef0123456789abcdef01234567";

describe("lireListe", () => {
  it("reads words, words marked « ~ » and hashes, and drops comments, blank lines and short entries", () => {
    const liste = lireListe(
      [
        "# commentaire",
        "",
        "  Exemplaire  ",
        "~Prenomtest",
        "abc",
        "~ab",
        empreinte.toUpperCase(),
        "Autre Projet",
      ].join("\r\n"),
    );
    expect(liste.mots).toEqual([
      { valeur: "Exemplaire", horsDonnees: false },
      { valeur: "Prenomtest", horsDonnees: true },
      { valeur: "Autre Projet", horsDonnees: false },
    ]);
    expect(liste.empreintes).toEqual([empreinte]);
  });
  it("keeps a hexadecimal identifier that is not 40 characters long as a word", () => {
    expect(lireListe("0123456789abcdef0123456789abcdef").mots).toHaveLength(1);
  });
});

describe("chercher", () => {
  const compilee = compiler(lireListe(["Exemplaire", "~Prenomtest", "c.d+e(f)", empreinte].join("\n")));
  it("gives the numbers of the words found, never their values", () => {
    expect(chercher("Exemplaire et Prenomtest", compilee)).toEqual({ mots: [1, 2], empreintes: 0 });
  });
  it("escapes the characters of a regular expression", () => {
    expect(chercher("vu c.d+e(f) ici", compilee).mots).toEqual([3]);
    expect(chercher("vu cxd+e(f) ici", compilee).mots).toEqual([]);
  });
  it("counts every prefix of a forbidden hash, from 7 characters, in measured data too", () => {
    expect(chercher(`${empreinte.slice(0, 7)} et ${empreinte}`, compilee, { donnees: true })).toEqual({
      mots: [],
      empreintes: 2,
    });
    expect(chercher("Prenomtest", compilee, { donnees: true }).mots).toEqual([]);
  });
});

describe("lignesAjouteesParFichier", () => {
  it("gives the added lines of each file, and nothing for a deleted file nor the diff's headers", () => {
    const diff = [
      "diff --git a/a.md b/a.md",
      "--- a/a.md",
      "+++ b/a.md",
      "@@ -0,0 +1,2 @@",
      "+un",
      "+deux",
      "diff --git a/referentiels/x.csv b/referentiels/x.csv",
      "--- a/referentiels/x.csv",
      "+++ b/referentiels/x.csv",
      "@@ -1 +1 @@",
      "-vieux",
      "+neuf",
      "diff --git a/c.md b/c.md",
      "--- a/c.md",
      "+++ /dev/null",
      "@@ -1 +0,0 @@",
      "-parti",
    ].join("\n");
    expect(lignesAjouteesParFichier(diff)).toEqual([
      ["a.md", "un\ndeux"],
      ["referentiels/x.csv", "neuf"],
    ]);
    expect(estDonneePublique("referentiels/x.csv")).toBe(true);
    expect(estDonneePublique("docs/x.md")).toBe(false);
  });
  it("never takes an added line that begins with « ++ », after a removed « -- » line, for a file's header", () => {
    const diff = [
      "diff --git a/docs/a.md b/docs/a.md",
      "--- a/docs/a.md",
      "+++ b/docs/a.md",
      "@@ -1 +1,2 @@",
      "--- vieux titre",
      "+++ referentiels/z.csv",
      "+Prenomtest",
    ].join("\n");
    expect(lignesAjouteesParFichier(diff)).toEqual([["docs/a.md", "++ referentiels/z.csv\nPrenomtest"]]);
  });
});

describe("listeLisible and texteDe", () => {
  it("refuses a list with a NUL or a replacement character (saved in UTF-16 or ANSI)", () => {
    expect(listeLisible("Exemplaire\n")).toBe(true);
    expect(listeLisible("E\u0000x")).toBe(false);
    expect(listeLisible("Exempl�ire")).toBe(false);
  });
  it("reads UTF-16 with its byte order mark, UTF-8, and gives null for a binary file", () => {
    const le = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("vu Exemplaire", "utf16le")]);
    expect(texteDe(le)).toBe("vu Exemplaire");
    const be = Buffer.from(Buffer.from("vu Exemplaire", "utf16le"));
    be.swap16();
    expect(texteDe(Buffer.concat([Buffer.from([0xfe, 0xff]), be]))).toBe("vu Exemplaire");
    expect(texteDe(Buffer.from("déjà vu", "utf8"))).toBe("déjà vu");
    expect(texteDe(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]))).toBeNull();
  });
});

describe("identitePermise", () => {
  const adresse = (id: string, nom: string) => `${id}+${nom}${"@"}users.noreply.github.com`;
  it("pairs each robot's name with its own address, whatever the case", () => {
    expect(identitePermise("sovermap[bot]", adresse("362490283", "sovermap[bot]"))).toBe(true);
    expect(identitePermise("GitHub", `noreply${"@"}github.com`)).toBe(true);
    expect(identitePermise("Sovermap[bot]", adresse("362490283", "sovermap[bot]").toUpperCase())).toBe(true);
    expect(identitePermise("sovermap[bot]", adresse("41898282", "github-actions[bot]"))).toBe(false);
    expect(identitePermise("quelqu-un", adresse("1", "quelqu-un"))).toBe(false);
  });
});

describe("adressesNonPermises", () => {
  // Assembled at run time, so that scan:prive stays green (made-up names, a documentation domain).
  const arobase = "@";
  it("sees an accented address and the full-width at sign, and gives only the domain", () => {
    expect(adressesNonPermises(`écrire à josé${arobase}domaine.test ou à jose${"＠"}domaine.test`)).toEqual([
      "domaine.test",
      "domaine.test",
    ]);
    expect(adressesNonPermises(`élodie${arobase}société.test`)).toEqual(["société.test"]);
  });
  it("lets the project's own addresses and the examples pass", () => {
    expect(adressesNonPermises(`contact${arobase}sovermap.com, a${arobase}example.org`)).toEqual([]);
  });
});
