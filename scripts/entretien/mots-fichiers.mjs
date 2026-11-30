// The checks of scan:prive and of the push guard (scripts/lib/mots-interdits.mjs), on given files that will be
// published or sent: a PR's text, a point, a workflow's log, the files of a Release (plain, .gz, and each member of a
// .tar.gz or .tgz, its name and its long names included). The local list's forbidden words (never shown) and the old
// repository's hashes, a personal path, the Windows user's name, an e-mail address that is not allowed. Counts per file
// and its SHA-256 only, never a value. By default a text, where every word counts; « --donnees »: a data file, where
// the list's words marked « ~ » are skipped, as scan:prive skips them in the published data. What it cannot read for
// sure (a binary, another encoding, an archive of another kind, a list badly encoded or empty, an unknown option) is
// refused, never counted as clean; an error is shown by its code only (never a path).
// From the repository's root:
//   node scripts/entretien/mots-fichiers.mjs [--donnees] <file>...
// Exit code: 0 nothing found, 1 something found, 2 refused.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { userInfo } from "node:os";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { membresTar, nomLong, texteSur } from "../lib/fichiers-publies.mjs";
import {
  adressesNonPermises,
  CHEMIN_PERSONNEL,
  chercher,
  compiler,
  lireListe,
  listeLisible,
} from "../lib/mots-interdits.mjs";

class Refus extends Error {}
const refuse = (message) => {
  throw new Refus(message);
};

function principal() {
  const options = process.argv.slice(2).filter((a) => a.startsWith("--"));
  if (options.some((o) => o !== "--donnees")) refuse("seule l'option --donnees existe");
  const donnees = options.includes("--donnees");
  const fichiers = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (fichiers.length === 0) refuse("[--donnees] <fichier>... attendus");

  const fichiersListe = ["mots-interdits.txt", "empreintes-ancien-depot.txt"].map((nom) => path.join(".prive", nom));
  if (!fichiersListe.every((f) => existsSync(f))) refuse("la liste locale manque");
  const texteListe = fichiersListe.map((f) => readFileSync(f, "utf8")).join("\n");
  if (!listeLisible(texteListe)) refuse("la liste locale est mal encodée (UTF-8 attendu)");
  const liste = lireListe(texteListe);
  if (liste.mots.length === 0) refuse("la liste locale des mots interdits est vide");
  if (liste.empreintes.length === 0) refuse("la liste locale n'a aucune empreinte de l'ancien dépôt");
  const compilee = compiler(liste);
  const utilisateur = process.platform === "win32" ? userInfo().username.toLowerCase() : "";

  /** What one text holds that may not be published: words, hashes, a personal path, the user's name, addresses. */
  const compte = (texte) => {
    const r = chercher(texte, compilee, { donnees });
    return (
      r.mots.length +
      r.empreintes +
      (CHEMIN_PERSONNEL.test(texte) ? 1 : 0) +
      (utilisateur.length >= 3 && texte.toLowerCase().includes(utilisateur) ? 1 : 0) +
      adressesNonPermises(texte).length
    );
  };
  const texteOuRefus = (octets, ou) => texteSur(octets) ?? refuse(`${ou} : illisible comme texte sûr`);

  let total = 0;
  for (const fichier of fichiers) {
    const brut = readFileSync(fichier);
    const sha = createHash("sha256").update(brut).digest("hex");
    const base = path.basename(fichier);
    let trouves = 0;
    let lus = 1;
    if (/\.(tar\.gz|tgz)$/i.test(fichier)) {
      lus = 0;
      let membres;
      try {
        membres = [...membresTar(gunzipSync(brut))];
      } catch {
        refuse(`${base} : pas une archive tar lisible`);
      }
      for (const m of membres) {
        // Every header's names: the member's, its link's, its owner's user and group (a user's name on a PC).
        trouves += compte(`${m.nom}\n${m.lien}\n${m.proprietaires}`);
        // A file's content, the GNU long names (L, K: cut at their NUL) and the pax headers (x, g) are read as text.
        if (m.type === "L" || m.type === "K") {
          trouves += compte(texteOuRefus(nomLong(m.contenu), `${base}, un nom long`));
        } else if (["0", "\0", "x", "g"].includes(m.type)) {
          lus += 1;
          trouves += compte(texteOuRefus(m.contenu, `${base}, un membre`));
        }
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
  return total === 0 ? 0 : 1;
}

try {
  process.exit(principal());
} catch (e) {
  console.log(
    e instanceof Refus
      ? `mots-fichiers : ${e.message}`
      : `mots-fichiers : erreur (${e?.code ?? e?.name ?? "inconnue"})`,
  );
  process.exit(2);
}
