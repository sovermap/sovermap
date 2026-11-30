// Reading the files that will be published or sent, for scripts/entretien/mots-fichiers.mjs: their text, never a guess.
// Plain JavaScript, so that the .mjs tool imports it without a build (types: fichiers-publies.d.mts).
import { texteDe } from "./mots-interdits.mjs";

/**
 * The text of some bytes, or null when they are not text that can be read for sure: a binary, or text in another
 * encoding than UTF-8 or UTF-16 (an ANSI file of PowerShell 5.1 decodes with U+FFFD, and an accented word would then
 * be missed: the review of PR 12).
 * @param {Uint8Array} octets
 * @returns {string | null}
 */
export function texteSur(octets) {
  const texte = texteDe(octets);
  return texte === null || texte.includes("�") ? null : texte;
}

/**
 * The members of an uncompressed tar archive (ustar, with the GNU and pax long-name entries), each with its name, its
 * type and its content. Throws on anything that is not such an archive, so that it is never counted as clean.
 * @param {Uint8Array} tar
 * @returns {Generator<{ nom: string, type: string, contenu: Uint8Array }>}
 */
export function* membresTar(tar) {
  const octets = Buffer.from(tar);
  if (octets.length < 512) throw new Error("pas une archive tar");
  const champ = (tete, debut, longueur) =>
    tete
      .subarray(debut, debut + longueur)
      .toString("utf8")
      .replace(/\0.*$/s, "");
  let pos = 0;
  let entetes = 0;
  while (pos + 512 <= octets.length) {
    const tete = octets.subarray(pos, pos + 512);
    if (tete.every((o) => o === 0)) break;
    if (!champ(tete, 257, 6).startsWith("ustar")) throw new Error("pas une archive tar (ustar)");
    const taille = Number.parseInt(champ(tete, 124, 12).trim() || "0", 8);
    if (!Number.isInteger(taille) || taille < 0 || pos + 512 + taille > octets.length)
      throw new Error("archive tar tronquée");
    const prefixe = champ(tete, 345, 155);
    const nom = prefixe === "" ? champ(tete, 0, 100) : `${prefixe}/${champ(tete, 0, 100)}`;
    const type = String.fromCharCode(tete[156] || 48);
    yield { nom, type, contenu: octets.subarray(pos + 512, pos + 512 + taille) };
    entetes += 1;
    pos += 512 + Math.ceil(taille / 512) * 512;
  }
  if (entetes === 0) throw new Error("archive tar vide");
}
