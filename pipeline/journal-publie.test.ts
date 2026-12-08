// C.1 of chantier 5: every published day of the journal stays listed in the state of the day. Made-up files, in a
// temporary folder removed afterwards.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { journalPublie } from "./journal-publie";

const donnees = mkdtempSync(path.join(tmpdir(), "journal-"));
afterAll(() => rmSync(donnees, { recursive: true, force: true }));
const ecrire = (chemin: string, texte: string) => {
  const fichier = path.join(donnees, chemin);
  mkdirSync(path.dirname(fichier), { recursive: true });
  writeFileSync(fichier, texte);
};
ecrire("journal/2026/11/2026-11-30.json", "a\n");
ecrire("journal/2026/12/2026-12-01.json", "b\n");
ecrire("journal/2026/12/2026-12-02.json", "c\n");
ecrire("journal/2026/12/2026-11-05.json", "misplaced");
ecrire("journal/2026/12/notes.txt", "not a day");
ecrire("journal/README.md", "not a year");

describe("the days of the journal already published", () => {
  it("lists every day before today, with its text, and nothing else", () => {
    expect(journalPublie(donnees, "2026-12-02").sort()).toEqual([
      ["journal/2026/11/2026-11-30.json", "a\n"],
      ["journal/2026/12/2026-12-01.json", "b\n"],
    ]);
  });

  it("is empty with no published data, as on the first day", () => {
    expect(journalPublie(undefined, "2026-12-02")).toEqual([]);
    expect(journalPublie(path.join(donnees, "absent"), "2026-12-02")).toEqual([]);
  });
});
