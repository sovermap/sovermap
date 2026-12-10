// Bundles the early pose of the globe (components/globe/pose-precoce-entree.ts) into the string the page inlines
// (components/globe/pose-precoce.gen.ts): one small classic script, no import, minified. The unit test
// (tests/globe-pose-precoce.test.ts) fails when the file is out of date; run `npm run globe:pose` to write it again.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ENTREE = path.join(RACINE, "components/globe/pose-precoce-entree.ts");
export const SORTIE = path.join(RACINE, "components/globe/pose-precoce.gen.ts");

/** The bundle, as a string. */
export async function composer(): Promise<string> {
  const r = await build({
    entryPoints: [ENTREE],
    bundle: true,
    write: false,
    minify: true,
    format: "iife",
    target: "es2020",
    legalComments: "none",
  });
  const sortie = r.outputFiles[0];
  if (sortie === undefined) throw new Error("esbuild n'a rien produit");
  return sortie.text.trim();
}

/** The file written from a bundle. */
export const fichierDe = (code: string): string =>
  `// Written by scripts/globe-pose-precoce.ts (npm run globe:pose): do not edit by hand.\nexport const POSE_PRECOCE = ${JSON.stringify(code)};\n`;

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const code = await composer();
  writeFileSync(SORTIE, fichierDe(code));
  console.log(`pose précoce : ${code.length} octets écrits dans components/globe/pose-precoce.gen.ts`);
}
