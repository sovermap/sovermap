// Rewrites the maps that the browser takes: lib/carte/cadres.json and lib/carte/contours.json, which the site draws its map
// of the territories from, made from the base map (lib/carte/fond-de-carte.json), and public/globe/carte.json, the globe's,
// made from lib/carte/monde.json. Run it again when one of the two changes, after scripts/silhouette-metropole.ts:
// npx tsx scripts/contours.ts
import { readFileSync, writeFileSync } from "node:fs";
import { carteDuGlobe, contoursDuFond, type Fond, type MondeEcrit } from "./lib/contours";
import type { Silhouette } from "./lib/silhouette-metropole";

const lire = <T>(fichier: string) => JSON.parse(readFileSync(fichier, "utf8")) as T;
const { cadres, contours } = contoursDuFond(
  lire<Fond>("lib/carte/fond-de-carte.json"),
  lire<Silhouette>("lib/carte/silhouette-metropole.json"),
);
for (const [fichier, valeur] of [
  ["lib/carte/cadres.json", cadres],
  ["lib/carte/contours.json", contours],
  ["public/globe/carte.json", carteDuGlobe(lire<MondeEcrit>("lib/carte/monde.json"))],
] as const) {
  const texte = `${JSON.stringify(valeur)}\n`;
  writeFileSync(fichier, texte);
  console.log(`${fichier} : ${texte.length} caractères`);
}
