// Draws the table of the common gabarits, components/pli/communs.json (components/pli/forme.ts: what a folded page is),
// from the pages of the last build. To run after a build, when the pages have changed much:
//
//   npm run build
//   npx tsx scripts/gabarits.ts
//
// then build again. An old table costs weight, never exactness: a page writes what the table lacks.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { COMMUNS } from "../components/pli/communs";
import type { Forme } from "../components/pli/forme";
import { tableDe } from "./lib/gabarits";

const PAGES = path.join(".next", "server", "app");
const TABLE = path.join("components", "pli", "communs.json");

/** The navigation data of every prepared page (one file a page; its segments say the same again). */
function fichiers(dossier: string): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = path.join(dossier, e.name);
    if (e.isDirectory()) return e.name.endsWith(".segments") ? [] : fichiers(chemin);
    return e.name.endsWith(".rsc") ? [chemin] : [];
  });
}

/** The folded content of a page: what Deplier.tsx is given, at the end of a line (a long text may come before it). */
const PLIEE = /:\["\$","\$L[0-9a-f]+",null,(\{"g":\[.*\})\]$/;

function* formes(): Generator<Forme> {
  for (const fichier of fichiers(PAGES)) {
    for (const ligne of readFileSync(fichier, "utf8").split("\n")) {
      const pliee = PLIEE.exec(ligne)?.[1];
      if (pliee !== undefined) yield JSON.parse(pliee) as Forme;
    }
  }
}

const table = tableDe(formes(), COMMUNS);
if (table.length === 0) throw new Error("gabarits : aucune page pliée dans .next (npm run build d'abord)");
writeFileSync(TABLE, `[\n${table.map((g) => `  ${JSON.stringify(g)}`).join(",\n")}\n]\n`);
console.log(`gabarits : ${table.length} gabarits communs dans ${TABLE}, ${JSON.stringify(table).length} octets`);
