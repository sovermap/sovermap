// Writes lib/donnees/sites-cherches.ts, the sites that people look for (scripts/lib/sites-cherches.ts says which, and why).
// To run when a copy it reads changes (referentiels/perimetre/sig-….csv, referentiels/demarches.json):
//
//   npx tsx scripts/sites-cherches.ts
//
import { writeFileSync } from "node:fs";
import path from "node:path";
import { lireLesSites } from "./lib/sites-cherches-lecture";

const SORTIE = path.join("lib", "donnees", "sites-cherches.ts");

const sites = lireLesSites(process.cwd());
writeFileSync(
  SORTIE,
  `// Written by scripts/sites-cherches.ts: the sites that people look for, whose Radiographie is offered to the search
// engines (scripts/lib/sites-cherches.ts says which, and why). Never edited by hand.
export const SITES_CHERCHES: readonly string[] = [
${sites.map((s) => `  ${JSON.stringify(s)},`).join("\n")}
];
`,
);
console.log(`sites cherchés : ${sites.length} domaines dans ${SORTIE}`);
