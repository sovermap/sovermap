// Rewrites lib/carte/cadres.json and lib/carte/contours.json, which the site draws its map of the territories from, from the
// base map (lib/carte/fond-de-carte.json). Run it again when the base map changes, after scripts/silhouette-metropole.ts:
// npx tsx scripts/contours.ts
import { readFileSync, writeFileSync } from "node:fs";
import { contoursDuFond, type Fond } from "./lib/contours";
import type { Silhouette } from "./lib/silhouette-metropole";

const lire = <T>(fichier: string) => JSON.parse(readFileSync(fichier, "utf8")) as T;
const { cadres, contours } = contoursDuFond(
  lire<Fond>("lib/carte/fond-de-carte.json"),
  lire<Silhouette>("lib/carte/silhouette-metropole.json"),
);
for (const [fichier, valeur] of [
  ["lib/carte/cadres.json", cadres],
  ["lib/carte/contours.json", contours],
] as const) {
  const texte = `${JSON.stringify(valeur)}\n`;
  writeFileSync(fichier, texte);
  console.log(`${fichier} : ${texte.length} caractères`);
}
