// Rewrites lib/carte/silhouette-metropole.json, the outline of metropolitan France that the map's first medallion draws, from the
// base map (lib/carte/fond-de-carte.json). Run it again when the base map changes: npx tsx scripts/silhouette-metropole.ts
import { readFileSync, writeFileSync } from "node:fs";
import { silhouetteMetropole } from "./lib/silhouette-metropole";

const fond = JSON.parse(readFileSync("lib/carte/fond-de-carte.json", "utf8")) as Parameters<
  typeof silhouetteMetropole
>[0];
const silhouette = silhouetteMetropole(fond);
writeFileSync("lib/carte/silhouette-metropole.json", `${JSON.stringify(silhouette)}\n`);
console.log(`silhouette : ${silhouette.d.length} caractères, boîte ${silhouette.largeur} × ${silhouette.hauteur}`);
