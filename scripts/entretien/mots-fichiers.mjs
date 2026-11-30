// The checks of scan:prive and of the push guard (scripts/lib/mots-interdits.mjs), on given files that will be
// published or sent: a PR's text, a point, a workflow's log, the files of a Release (plain, .gz, and each member of a
// .tar.gz or .tgz, its name included). The local list's forbidden words (never shown) and the old repository's hashes,
// a personal path, and, in a text, an e-mail address that is not allowed. Counts per file and its SHA-256 only, never a
// value. By default a text, where every word counts; « --donnees »: a data file, where the list's words marked « ~ »
// are skipped, as scan:prive skips them in the published data. A file it cannot read as text (binary, an archive of
// another kind, a list badly encoded or empty) is refused, never counted as clean.
// From the repository's root:
//   node scripts/entretien/mots-fichiers.mjs [--donnees] <file>...
// Exit code: 0 nothing found, 1 something found, 2 refused.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import {
  adressesNonPermises,
  CHEMIN_PERSONNEL,
  chercher,
  compiler,
  lireListe,
  listeLisible,
  texteDe,
} from "../lib/mots-interdits.mjs";

const refuse = (message) => {
  console.log(`mots-fichiers : ${message}`);
  process.exit(2);
};
const fichiersListe = ["mots-interdits.txt", "empreintes-ancien-depot.txt"].map((nom) => path.join(".prive", nom));
if (!fichiersListe.every((f) => existsSync(f))) refuse("la liste locale manque");
const texteListe = fichiersListe.map((f) => readFileSync(f, "utf8")).join("\n");
if (!listeLisible(texteListe)) refuse("la liste locale est mal encodée (UTF-8 attendu)");
const liste = lireListe(texteListe);
if (liste.mots.length === 0) refuse("la liste locale des mots interdits est vide");
if (liste.empreintes.length === 0) refuse("la liste locale n'a aucune empreinte de l'ancien dépôt");
const compilee = compiler(liste);
const donnees = process.argv.includes("--donnees");

/** What one text holds that may not be published: words, hashes, a personal path, addresses (in a text). */
const compte = (texte) => {
  const r = chercher(texte, compilee, { donnees });
  return (
    r.mots.length +
    r.empreintes +
    (CHEMIN_PERSONNEL.test(texte) ? 1 : 0) +
    (donnees ? 0 : adressesNonPermises(texte).length)
  );
};
/** The text of some bytes, or a refusal: never a binary read as clean. */
const texteOuRefus = (octets, ou) => texteDe(octets) ?? refuse(`${ou} : illisible comme texte`);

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

const fichiers = process.argv.slice(2).filter((a) => a !== "--donnees");
if (fichiers.length === 0) refuse("[--donnees] <fichier>... attendus");
let total = 0;
for (const fichier of fichiers) {
  const brut = readFileSync(fichier);
  const sha = createHash("sha256").update(brut).digest("hex");
  const base = path.basename(fichier);
  let trouves = 0;
  let lus = 1;
  if (/\.(tar\.gz|tgz)$/i.test(fichier)) {
    lus = 0;
    for (const m of membres(gunzipSync(brut))) {
      trouves += compte(m.nom);
      if (m.type !== "0" && m.type !== "\0") continue;
      lus += 1;
      trouves += compte(texteOuRefus(m.contenu, `${base}, un membre`));
    }
  } else if (/\.gz$/i.test(fichier)) {
    trouves = compte(texteOuRefus(gunzipSync(brut), base));
  } else if (/\.(zip|7z|rar|tar|bz2|xz|zst)$/i.test(fichier)) {
    refuse(`${base} : une archive que cet outil ne lit pas`);
  } else {
    trouves = compte(texteOuRefus(brut, base));
  }
  total += trouves;
  console.log(
    `${base} : ${brut.length} octets ; sha256 ${sha.slice(0, 16)}… ; ${lus} fichier(s) lu(s) ; trouvés : ${trouves}`,
  );
}
process.exit(total === 0 ? 0 : 1);
