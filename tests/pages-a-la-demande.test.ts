// Every page of a fixed address that reads the day's data is rendered at each request, never at build time: it calls
// connection() before its first read (the review of PR 22). The page « Comparer deux ministères » once forgot it: the
// build read the data, and failed when they could not be read (MEGA C3, E.1, on the real data). A page's code is its
// component's (components/pages/), which its routes render in each language (plan K).
import path from "node:path";
import { describe, expect, it } from "vitest";
import { codeDeLaPage, fichiers } from "./pages-du-site";

/** The page files of the app with a fixed address (a dynamic segment « [x] » is rendered on demand anyway). */
const pages = () => fichiers("page.tsx").filter((f) => !f.split(path.sep).some((s) => s.startsWith("[")));

/** The first read of the day's data in a page's code. */
const LECTURE = /\b(?:lecteur\.\w+\(|listeMinisteres\(|ministereDe\(|domainesServis\()/;

describe("the data pages of a fixed address", () => {
  it("call connection() before their first read of the data", () => {
    const lisent = pages().filter((f) => LECTURE.test(codeDeLaPage(f)));
    expect(lisent.length).toBeGreaterThanOrEqual(16);
    for (const fichier of lisent) {
      const code = codeDeLaPage(fichier);
      const appel = code.indexOf("await connection();");
      expect(appel, fichier).toBeGreaterThan(0);
      expect(appel, fichier).toBeLessThan(code.search(LECTURE));
    }
  });
});
