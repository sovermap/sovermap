// Every data table of the site is tied to its title (RGAA 4.1.2, criterion 5.4): « aria-labelledby »
// naming the heading or the line that introduces it, « aria-label », or a caption. Three
// tables once had a title that was only placed before them.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function fichiers(dossier: string): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = path.join(dossier, e.name);
    if (e.isDirectory()) return fichiers(chemin);
    return e.name.endsWith(".tsx") ? [chemin] : [];
  });
}

describe("the data tables", () => {
  it("are each tied to their title", () => {
    let tableaux = 0;
    for (const fichier of [...fichiers("app"), ...fichiers("components")]) {
      const code = readFileSync(fichier, "utf8");
      for (const m of code.matchAll(/<(?:table|Fiche)\b[^>]*>(\s*<caption)?/g)) {
        tableaux += 1;
        const balise = m[0];
        // The shared table takes its title as a prop that it cannot go without (components/texte/Fiche.tsx).
        const lie =
          /<Fiche\b/.test(balise) ||
          /aria-labelledby=/.test(balise) ||
          /aria-label=/.test(balise) ||
          m[1] !== undefined;
        expect(lie, `${fichier} : ${balise.slice(0, 80)}`).toBe(true);
        // A title named by its id exists in the same file (or is passed in by the caller).
        const id = /(?:aria-labelledby|titre)="([^"]+)"/.exec(balise)?.[1];
        if (id !== undefined) expect(code, `${fichier} : ${id}`).toContain(`id="${id}"`);
      }
    }
    expect(tableaux).toBeGreaterThanOrEqual(10);
  });
});
