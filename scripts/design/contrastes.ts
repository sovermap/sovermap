// WCAG 2.2 contrasts of the design tokens: text 4.5:1, controls and graphical objects 3:1. The text and controls on the
// tokens of app/globals.css (checked on the image by contrastes-image.ts); the 3D on its rendered colours: the globe as
// measured on the image by rendu-globe.ts (--globe <couleur>, or its last measure; else the token, said so), the
// threads in their own colours (every shader converts to the screen), the coasts blended at their opacity over it, the
// leader lines of the plates (ink on a halo of the page's colour, which stands out against the globe).
//   npx tsx scripts/design/contrastes.ts [--globe #05080B]
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { JETONS } from "../../lib/design/tokens";
import { clarte, depuisHex, ecrireMesures, fr, melangeOklab, option, ratio, versHex } from "./commun";

const theme = /@theme\s*\{([\s\S]*?)\n\}/.exec(readFileSync("app/globals.css", "utf8"))?.[1] ?? "";
const jeton = (nom: string) => {
  const valeur = new RegExp(`--color-${nom}:\\s*(#[0-9A-Fa-f]{6});`).exec(theme)?.[1];
  if (!valeur) throw new Error(`jeton absent de @theme : --color-${nom}`);
  return valeur.toUpperCase();
};
const derniere = path.join(process.env["MESURES"] ?? path.join(tmpdir(), "sovermap-mesures"), "rendu-globe.json");
const mesure = existsSync(derniere) ? (JSON.parse(readFileSync(derniere, "utf8")) as { globe: string }).globe : undefined;
const globe = option("globe") ?? mesure ?? JETONS.scene.globe;
const origineGlobe = option("globe") ? "donné" : mesure ? "mesuré sur l'image" : "jeton, non mesuré";
/** A colour drawn at an opacity over another one (the framebuffer blends the sRGB values). */
const melange = (dessus: string, dessous: string, alpha: number) => {
  const [a, b] = [depuisHex(dessus), depuisHex(dessous)];
  return versHex([0, 1, 2].map((i) => alpha * (a[i] ?? 0) + (1 - alpha) * (b[i] ?? 0)) as [number, number, number]);
};
const s = JETONS.scene;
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
  [`fil hors UE ${s.fils.horsUE} / globe`, s.fils.horsUE, globe, "objet graphique, rendu", 3],
  [`fil UE ${s.fils.ue} / globe`, s.fils.ue, globe, "objet graphique, rendu", 3],
  [`côtes ${melange(s.cote, globe, 0.8)} / globe`, melange(s.cote, globe, 0.8), globe, "objet graphique, rendu", 3],
  ["filet de rappel (encre) / son halo (fond de page)", jeton("encre"), jeton("fond"), "objet graphique", 3],
  ["halo du filet (fond de page) / globe", jeton("fond"), globe, "objet graphique, rendu", 3],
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
  paires.push([`échelle, classe ${i} ${versHex(c)} / ${i < 3 ? "encre" : "sur-accent"}`, texte, versHex(c), "texte", 4.5]);
});
const lignes = [`fond ${jeton("fond")}, clarté OKLCH ${fr(clarte(depuisHex(jeton("fond"))), 3)} · globe ${globe}, clarté ${fr(clarte(depuisHex(globe)), 3)} (${origineGlobe})`];
const resultats: Record<string, number> = {};
let echecs = 0;
for (const [nom, a, b, genre, seuil] of paires) {
  const r = ratio(depuisHex(a), depuisHex(b));
  if (r < seuil) echecs += 1;
  resultats[nom] = Number(r.toFixed(2));
  lignes.push(`   ${nom.padEnd(32)} ${fr(r)}:1 ${r >= seuil ? "OK" : "INSUFFISANT"} (${genre}, seuil ${fr(seuil, 1)})`);
}
// The silhouette of the globe on the page is not needed to read anything (the coasts, the threads, the labels and the
// halo carry it): given for information, without a threshold.
const silhouette = ratio(depuisHex(globe), depuisHex(jeton("fond")));
lignes.push(`   ${"globe / fond de page".padEnd(32)} ${fr(silhouette)}:1 (information, sans seuil : le halo, les côtes et les fils dessinent le globe)`);
// The classes against one another and against the page: given for information (the figure is always written beside the
// colour, never carried by it alone: DESIGN.md § 5).
echelle.forEach((c, i) => {
  const voisine = i > 0 ? ` ; contre la classe ${i - 1} ${fr(ratio(c, echelle[i - 1] ?? c))}:1` : "";
  lignes.push(`   échelle, classe ${i} contre le fond ${fr(ratio(c, depuisHex(jeton("fond"))))}:1${voisine} (information, sans seuil)`);
});
ecrireMesures("contrastes.json", { globe, origineGlobe, resultats, silhouette: Number(silhouette.toFixed(2)), echecs });
console.log(lignes.join("\n"));
console.log(echecs === 0 ? "contrastes : tous suffisants" : `contrastes : ${echecs} insuffisant(s)`);
