// The forbidden words of the local list (never shown) and the old repository's hashes, searched in given files that
// will be published or sent: a PR's text, a point, a workflow's log, the files of a Release (plain, .gz, and each
// member of a .tar.gz). Counts per file and its SHA-256 only, never a value. « --texte »: a text, every word counts;
// without it, a data file (the words marked « ~ » in the list are skipped, as scan:prive does for the data).
// From the repository's root:
//   node scripts/entretien/mots-fichiers.mjs [--texte] <file>...
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";

const { chercher, compiler, lireListe } = await import(
  pathToFileURL(path.resolve("scripts/lib/mots-interdits.mjs")).href
);
const compilee = compiler(
  lireListe(
    ["mots-interdits.txt", "empreintes-ancien-depot.txt"]
      .map((f) => readFileSync(path.join(".prive", f), "utf8"))
      .join("\n"),
  ),
);
const texte = process.argv.includes("--texte");
const compte = (contenu) => {
  const r = chercher(contenu, compilee, { donnees: !texte });
  return r.mots.length + r.empreintes;
};
/** Members of an uncompressed tar archive (ustar), with their contents. */
function* membres(tar) {
  let pos = 0;
  while (pos + 512 <= tar.length) {
    const tete = tar.subarray(pos, pos + 512);
    if (tete.every((o) => o === 0)) break;
    const nom = tete.subarray(0, 100).toString("utf8").replace(/\0.*$/s, "");
    const taille = parseInt(tete.subarray(124, 136).toString("utf8").replace(/\0.*$/s, "").trim() || "0", 8);
    const type = String.fromCharCode(tete[156] || 48);
    yield { nom, type, contenu: tar.subarray(pos + 512, pos + 512 + taille) };
    pos += 512 + Math.ceil(taille / 512) * 512;
  }
}
const fichiers = process.argv.slice(2).filter((a) => a !== "--texte");
if (fichiers.length === 0) {
  console.log("mots-fichiers : [--texte] <fichier>... attendus");
  process.exit(2);
}
let total = 0;
for (const fichier of fichiers) {
  const brut = readFileSync(fichier);
  const sha = createHash("sha256").update(brut).digest("hex");
  let trouves = 0;
  let lus = 1;
  if (fichier.endsWith(".tar.gz")) {
    lus = 0;
    for (const m of membres(gunzipSync(brut))) {
      if (m.type !== "0" && m.type !== "\0") continue;
      lus += 1;
      trouves += compte(m.contenu.toString("utf8"));
    }
  } else if (fichier.endsWith(".gz")) {
    trouves = compte(gunzipSync(brut).toString("utf8"));
  } else {
    trouves = compte(brut.toString("utf8"));
  }
  total += trouves;
  console.log(
    `${path.basename(fichier)} : ${brut.length} octets ; sha256 ${sha.slice(0, 16)}… ; ${lus} fichier(s) lu(s) ; trouvés : ${trouves}`,
  );
}
process.exit(total === 0 ? 0 : 1);
