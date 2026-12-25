// WCAG 2.2 contrasts of the design tokens: text 4.5:1, controls and graphical objects 3:1. The text and controls on the
// tokens of app/globals.css (checked on the image by contrastes-image.ts); the globe on its own colours, which are drawn as
// they are written (components/globe/style.ts), at the brightest place of its light, where a thread stands out the least.
//   npx tsx scripts/design/contrastes.ts
import { readFileSync } from "node:fs";
import { JETONS } from "../../lib/design/tokens";
import { depuisHex, ecrireMesures, fr, melangeOklab, ratio, versHex } from "./commun";

const theme = /@theme[^{]*\{([\s\S]*?)\n\}/.exec(readFileSync("app/globals.css", "utf8"))?.[1] ?? "";
const jeton = (nom: string) => {
  const valeur = new RegExp(`--color-${nom}:\\s*(#[0-9A-Fa-f]{6});`).exec(theme)?.[1];
  if (!valeur) throw new Error(`jeton absent de @theme : --color-${nom}`);
  return valeur.toUpperCase();
};
const { terre } = JETONS;
const [mer, sol, union] = [terre.mer[0], terre.sol[0], terre.union[0]];
/** A colour drawn at an opacity over another one (the framebuffer blends the sRGB values). */
const melange = (dessus: string, dessous: string, alpha: number) => {
  const [a, b] = [depuisHex(dessus), depuisHex(dessous)];
  return versHex([0, 1, 2].map((i) => alpha * (a[i] ?? 0) + (1 - alpha) * (b[i] ?? 0)) as [number, number, number]);
};
// The quiet tint of a row or a link under the pointer: the ink at the alpha written in --color-survol, over the page.
const alphaSurvol = Number(/--color-survol:\s*rgb\(\d+ \d+ \d+ \/ ([\d.]+)\);/.exec(theme)?.[1] ?? Number.NaN);
if (Number.isNaN(alphaSurvol)) throw new Error("jeton absent de @theme : --color-survol");
const rangeeSurvolee = melange(jeton("encre"), jeton("fond"), alphaSurvol);
const paires: [string, string, string, string, number][] = [
  ["encre / fond", jeton("encre"), jeton("fond"), "texte", 4.5],
  ["discret / fond", jeton("discret"), jeton("fond"), "texte", 4.5],
  ["accent / fond", jeton("accent"), jeton("fond"), "texte", 4.5],
  ["encre / surface", jeton("encre"), jeton("surface"), "texte", 4.5],
  ["discret / surface", jeton("discret"), jeton("surface"), "texte", 4.5],
  ["encre / surface-2", jeton("encre"), jeton("surface-2"), "texte", 4.5],
  ["discret / surface-2", jeton("discret"), jeton("surface-2"), "texte", 4.5],
  ["accent / surface", jeton("accent"), jeton("surface"), "texte", 4.5],
  ["sur-accent / accent", jeton("sur-accent"), jeton("accent"), "texte", 4.5],
  ["arc du repère des titres (accent) / fond", jeton("accent"), jeton("fond"), "objet graphique", 3],
  ["arc du repère des titres (accent) / surface", jeton("accent"), jeton("surface"), "objet graphique", 3],
  ["controle / fond", jeton("controle"), jeton("fond"), "contrôle", 3],
  ["controle / surface", jeton("controle"), jeton("surface"), "contrôle", 3],
  // Brume geste (DESIGN.md § 3): the plates, the keys and the fields, a step lighter than the page, and the row under the pointer.
  ["encre / plaque", jeton("encre"), jeton("plaque"), "texte", 4.5],
  ["discret / plaque", jeton("discret"), jeton("plaque"), "texte", 4.5],
  ["accent / plaque", jeton("accent"), jeton("plaque"), "texte", 4.5],
  ["encre / touche", jeton("encre"), jeton("touche"), "texte", 4.5],
  ["controle / touche", jeton("controle"), jeton("touche"), "contrôle", 3],
  ["encre / champ", jeton("encre"), jeton("champ"), "texte", 4.5],
  ["discret / champ", jeton("discret"), jeton("champ"), "texte", 4.5],
  ["controle / champ", jeton("controle"), jeton("champ"), "contrôle", 3],
  ["encre / rangée survolée", jeton("encre"), rangeeSurvolee, "texte", 4.5],
  ["discret / rangée survolée", jeton("discret"), rangeeSurvolee, "texte", 4.5],
  ["accent / rangée survolée", jeton("accent"), rangeeSurvolee, "texte", 4.5],
  // The globe: the threads and the coasts on the sea; the words on it (a name has an edge of the colour of the sea).
  ["fil hors UE / mer", terre.filHorsUE, mer, "objet graphique", 3],
  ["fil UE / mer", terre.filUE, mer, "objet graphique", 3],
  ["fil UE / terre de l'UE", terre.filUE, union, "objet graphique", 3],
  ["côtes / mer", terre.cotes[0], mer, "objet graphique", 3],
  ["nom sur la Terre / son liseré", jeton("sur-terre"), jeton("mer"), "texte", 4.5],
  ["nombre hors UE sur la Terre / son liseré", jeton("accent-sur-terre"), jeton("mer"), "texte", 4.5],
  ["mots sur la Terre / mer", jeton("sur-terre"), mer, "texte", 4.5],
  ["mots sur la Terre / terre", jeton("sur-terre"), sol, "texte", 4.5],
];
// The scale of the territories' map (--part-0 to --part-4 of app/globals.css): the accent mixed in OKLab into surface-2
// by the percentages written there, the last class being the accent itself. The text on a class is the ink on the first
// three and the text-on-accent colour on the last two (the .part-N rules of the same file).
const css = readFileSync("app/globals.css", "utf8");
const parts = [0, 1, 2, 3].map((i) => {
  const motif = String.raw`:\s*color-mix\(in oklab, var\(--color-accent\) (\d+)%, var\(--color-surface-2\)\);`;
  const pourcent = new RegExp(`--part-${i}${motif}`).exec(css)?.[1];
  if (pourcent === undefined) throw new Error(`--part-${i} absent de app/globals.css`);
  return melangeOklab(depuisHex(jeton("accent")), depuisHex(jeton("surface-2")), Number(pourcent));
});
const echelle = [...parts, depuisHex(jeton("accent"))];
echelle.forEach((c, i) => {
  const texte = jeton(i < 3 ? "encre" : "sur-accent");
  paires.push([
    `échelle, classe ${i} ${versHex(c)} / ${i < 3 ? "encre" : "sur-accent"}`,
    texte,
    versHex(c),
    "texte",
    4.5,
  ]);
});
const lignes = [`fond ${jeton("fond")} · mer ${mer} · terre ${sol} · Union européenne ${union}`];
const resultats: Record<string, number> = {};
let echecs = 0;
for (const [nom, a, b, genre, seuil] of paires) {
  const r = ratio(depuisHex(a), depuisHex(b));
  if (r < seuil) echecs += 1;
  resultats[nom] = Number(r.toFixed(2));
  lignes.push(`   ${nom.padEnd(32)} ${fr(r)}:1 ${r >= seuil ? "OK" : "INSUFFISANT"} (${genre}, seuil ${fr(seuil, 1)})`);
}
// What the drawing does not carry alone is given for information, without a threshold: a thread over a land (its country and
// its number are in the names, in the list under the globe and in the table), a land against another.
for (const [nom, a, b] of [
  ["fil hors UE / terre de l'UE", terre.filHorsUE, union],
  ["terre de l'UE / autre terre", union, sol],
  ["terre / mer", sol, mer],
  ["mer / fond de page", mer, jeton("fond")],
] as const)
  lignes.push(`   ${nom.padEnd(32)} ${fr(ratio(depuisHex(a), depuisHex(b)))}:1 (information, sans seuil)`);
// The classes against one another and against the page: given for information (the figure is always written beside the
// colour, never carried by it alone: DESIGN.md § 5).
echelle.forEach((c, i) => {
  const voisine = i > 0 ? ` ; contre la classe ${i - 1} ${fr(ratio(c, echelle[i - 1] ?? c))}:1` : "";
  lignes.push(
    `   échelle, classe ${i} contre le fond ${fr(ratio(c, depuisHex(jeton("fond"))))}:1${voisine} (information, sans seuil)`,
  );
});
ecrireMesures("contrastes.json", { resultats, echecs });
console.log(lignes.join("\n"));
console.log(echecs === 0 ? "contrastes : tous suffisants" : `contrastes : ${echecs} insuffisant(s)`);
