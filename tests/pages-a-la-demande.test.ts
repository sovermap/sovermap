// Every page of a fixed address that reads the day's data is rendered at each request, never at build time: it calls
// connection() before its first read (the review of PR 22). The page « Comparer deux ministères » once forgot it: the
// build read the data, and failed when they could not be read (MEGA C3, E.1, on the real data).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** The page files of the app, with their address (a dynamic segment « [x] » is rendered on demand anyway). */
function pages(dossier = "app"): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = path.join(dossier, e.name);
    if (e.isDirectory()) return e.name.startsWith("[") ? [] : pages(chemin);
    return e.name === "page.tsx" ? [chemin] : [];
  });
}

/** The first read of the day's data in a page's code. */
const LECTURE = /\b(?:lecteur\.\w+\(|listeMinisteres\(|ministereDe\(|domainesServis\()/;

describe("the data pages of a fixed address", () => {
  it("call connection() before their first read of the data", () => {
    const lisent = pages().filter((f) => LECTURE.test(readFileSync(f, "utf8")));
    expect(lisent.length).toBeGreaterThanOrEqual(8);
    for (const fichier of lisent) {
      const code = readFileSync(fichier, "utf8");
      const appel = code.indexOf("await connection();");
      expect(appel, fichier).toBeGreaterThan(0);
      expect(appel, fichier).toBeLessThan(code.search(LECTURE));
    }
  });
});
