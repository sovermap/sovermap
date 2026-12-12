// Films ONE proposal of a visual change (rule 0.4 of chantier 4: four proposals, one video each) from a route, on the
// local production build (npm run build, then npx next start -p 3101, with SOVERMAP_DONNEES_LOCALES pointing at a copy
// of the published data): a title card, the proposal on a 1920 × 1080 screen, a second card, then the same route on a
// Pixel 7, in one H.264 video. Nothing of a browser, an account or a preview is ever in it: the images are the page's
// own, taken by scripts/design/filmer.ts (a virtual clock, Edge without a window).
//   npx tsx scripts/design/proposition.ts --titre "Globe · proposition B" --parcours <parcours.json> --sortie <film.mp4>
//     [--parcours-telephone <parcours.json>]   a route of its own for the phone (default: the same)
//     [--fond 0x0A0D12] [--texte 0xE6ECF3]     the colours of the cards, and of the band around the phone clip (default: Brume douce)
// The route's format is filmer.ts's. The film ends up about 30 to 60 seconds long: the route decides.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { option } from "./commun";

const titre = option("titre");
const parcours = option("parcours");
const sortie = option("sortie");
if (titre === undefined || parcours === undefined || sortie === undefined) {
  throw new Error('usage : npx tsx scripts/design/proposition.ts --titre "…" --parcours <parcours.json> --sortie <film.mp4>');
}
const parcoursTelephone = option("parcours-telephone") ?? parcours;
const POLICE = "C\\:/Windows/Fonts/segoeui.ttf";
const FOND = option("fond") ?? "0x20252C";
const TEXTE = option("texte") ?? "0xEEF2F6";

const dossier = mkdtempSync(path.join(tmpdir(), "sovermap-proposition-"));
const fichier = (nom: string) => path.join(dossier, nom).replaceAll("\\", "/");
function lancer(commande: string, args: string[], env: NodeJS.ProcessEnv = process.env): void {
  const r = spawnSync(commande, args, { stdio: "inherit", env, shell: process.platform === "win32" && commande === "npx" });
  if (r.status !== 0) throw new Error(`${commande} ${args[0] ?? ""} : code ${String(r.status)}`);
}

try {
  const env = { ...process.env, PROFIL_FILM: "proposition", MSYS_NO_PATHCONV: "1" };
  lancer("npx", ["tsx", "scripts/design/filmer.ts", parcours, "ordinateur", fichier("ordinateur.mp4")], env);
  lancer("npx", ["tsx", "scripts/design/filmer.ts", parcoursTelephone, "telephone", fichier("telephone.mp4")], env);
  // The clips as filmed, before the cards are added: every movement must change the image at every step, with no repeated image.
  for (const clip of ["ordinateur", "telephone"]) lancer("npx", ["tsx", "scripts/design/verifier-film.ts", fichier(`${clip}.mp4`)], env);
  // A card: a plain background and one or two lines of text, centred (the text goes through a file: no quoting trouble).
  const carte = (nom: string, lignes: string[], secondes: number) => {
    const texte = fichier(`${nom}.txt`);
    // drawtext reads a text file: one line per line.
    lancer("node", ["-e", `require("node:fs").writeFileSync(process.argv[1], process.argv.slice(2).join("\\n"))`, texte, ...lignes]);
    const filtre =
      `drawtext=fontfile='${POLICE}':textfile='${texte.replace(":", "\\:")}':fontcolor=${TEXTE}:fontsize=64:line_spacing=24:` +
      `x=(w-text_w)/2:y=(h-text_h)/2`;
    lancer("ffmpeg", [
      "-hide_banner", "-loglevel", "error", "-y",
      "-f", "lavfi", "-i", `color=c=${FOND}:s=1920x1080:d=${secondes}:r=30`,
      "-vf", `${filtre},format=yuv420p`,
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
      fichier(`${nom}.mp4`),
    ]);
  };
  carte("carte-titre", [titre, "", "Ordinateur · 1920 × 1080"], 2.5);
  carte("carte-telephone", [titre, "", "Téléphone · Pixel 7"], 2);
  // Every clip on the same 1920 × 1080 canvas (the phone's portrait clip centred on the background), 30 images a second.
  const cadre = `scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=${FOND},fps=30,format=yuv420p,setsar=1`;
  mkdirSync(path.dirname(path.resolve(sortie)), { recursive: true });
  lancer("ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y",
    "-i", fichier("carte-titre.mp4"),
    "-i", fichier("ordinateur.mp4"),
    "-i", fichier("carte-telephone.mp4"),
    "-i", fichier("telephone.mp4"),
    "-filter_complex",
    `[0:v]${cadre}[a];[1:v]${cadre}[b];[2:v]${cadre}[c];[3:v]${cadre}[d];[a][b][c][d]concat=n=4:v=1:a=0[v]`,
    "-map", "[v]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-movflags", "+faststart",
    path.resolve(sortie),
  ]);
  if (!existsSync(sortie)) throw new Error("le film n'a pas été écrit");
  console.log(`proposition : ${sortie}`);
} finally {
  rmSync(dossier, { recursive: true, force: true });
}
