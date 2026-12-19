import { describe, expect, it } from "vitest";
import { llmsTxt } from "../lib/llms";
import { FICHIERS_OUVERTS } from "../lib/donnees/ouvertes";
import { CHEMIN_CLE_INDEXNOW, CLE_INDEXNOW } from "../lib/indexnow";
import { securityTxt } from "../lib/securite-txt";
import { readFileSync } from "node:fs";
import { SIGNES_DE_DONNEES } from "../scripts/lib/porte-controle";

// The small files of the site (C.8, E.4, H.5): security.txt, llms.txt and the IndexNow key.
describe("security.txt (RFC 9116)", () => {
  it("gives the contact, an expiry 360 days after the build, the languages, its canonical address and the policy", () => {
    const texte = securityTxt(new Date("2026-11-29T01:30:00.123Z"));
    expect(texte).toBe(
      [
        "Contact: mailto:security@sovermap.com",
        "Expires: 2027-11-24T01:30:00Z",
        "Preferred-Languages: fr, en",
        "Canonical: https://sovermap.com/.well-known/security.txt",
        "Policy: https://github.com/sovermap/sovermap/blob/main/SECURITY.md",
        "",
      ].join("\n"),
    );
  });

  it("writes each field once (RFC 9116, § 2.5: Expires and Preferred-Languages at most once)", () => {
    const champs = securityTxt(new Date())
      .trim()
      .split("\n")
      .map((l) => l.split(":")[0]);
    expect(new Set(champs).size).toBe(champs.length);
  });
});

describe("llms.txt", () => {
  it("says only one sentence while indexing is closed, and names no data", () => {
    const texte = llmsTxt("https://sovermap.com", false);
    expect(
      texte
        .trim()
        .split("\n")
        .filter((l) => l.trim() !== ""),
    ).toHaveLength(2);
    for (const signe of SIGNES_DE_DONNEES) expect(texte, signe.source).not.toMatch(signe);
  });

  it("points to every file of the day, then to the method, the sources, the data page and the code", () => {
    const texte = llmsTxt("https://sovermap.com", true);
    expect(texte.startsWith("# Sovermap\n\n> ")).toBe(true);
    for (const fichier of FICHIERS_OUVERTS) {
      expect(texte).toContain(
        `[${fichier}](https://github.com/sovermap/sovermap/releases/download/donnees-courant/${fichier})`,
      );
    }
    for (const page of ["methode", "sources", "donnees"]) expect(texte).toContain(`(https://sovermap.com/${page})`);
    expect(texte).toContain("(https://github.com/sovermap/sovermap)");
    // One llms.txt for the site; the English version, one link away.
    expect(texte).toContain("[English](https://sovermap.com/en)");
  });
});

describe("the IndexNow key", () => {
  it("is served by its own file, which holds the key and nothing else", () => {
    expect(CLE_INDEXNOW).toMatch(/^[a-z0-9]{32}$/);
    // Never a word of hexadecimal digits only: scan:prive reads those as possible hashes of an archived repository.
    expect(CLE_INDEXNOW).not.toMatch(/^[0-9a-f]+$/);
    expect(readFileSync(`public${CHEMIN_CLE_INDEXNOW}`, "utf8")).toBe(CLE_INDEXNOW);
  });
});
