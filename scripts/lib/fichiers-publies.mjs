// Reading the files that will be published or sent, for scripts/entretien/mots-fichiers.mjs: their text, never a guess.
// Plain JavaScript, so that the .mjs tool imports it without a build (types: fichiers-publies.d.mts).
import { texteDe } from "./mots-interdits.mjs";

const UTF8_STRICT = new TextDecoder("utf-8", { fatal: true });

/**
 * The text of some bytes, or null when they are not text that can be read for sure: a binary (a NUL byte in its first
 * 8,000 bytes), or bytes that are not valid UTF-8 nor UTF-16 with its byte order mark (an ANSI file of PowerShell 5.1
 * would decode with U+FFFD, and an accented word would then be missed: the reviews of PR 12). A real U+FFFD in valid
 * UTF-8 stays readable.
 * @param {Uint8Array} octets
 * @returns {string | null}
 */
export function texteSur(octets) {
  const b = Buffer.from(octets);
  const bom16 = b.length >= 2 && ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff));
  if (bom16) return texteDe(b);
  if (b.subarray(0, 8000).includes(0)) return null;
  try {
    return UTF8_STRICT.decode(b);
  } catch {
    return null;
  }
}

/** The member types a release archive may hold: files and links (0 to 6), GNU long names (L, K), pax headers (x, g). */
const TYPES_CONNUS = new Set(["0", "\0", "1", "2", "3", "4", "5", "6", "L", "K", "x", "g"]);

/**
 * The members of an uncompressed tar archive (ustar), each with its name (its prefix included), its link name, its
 * owner's user and group names, its type and its content. Throws on anything that is not such an archive, on a type it
 * does not know, or on data after its end, so that it is never counted as clean.
 * @param {Uint8Array} tar
 * @returns {Generator<{ nom: string, lien: string, proprietaires: string, type: string, contenu: Uint8Array }>}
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
    const type = String.fromCharCode(tete[156] ?? 48);
    if (!TYPES_CONNUS.has(type)) throw new Error("un membre d'un type inconnu");
    const prefixe = champ(tete, 345, 155);
    const nom = prefixe === "" ? champ(tete, 0, 100) : `${prefixe}/${champ(tete, 0, 100)}`;
    // The owner's names are written in each header by the archiver of the machine (a user's name on a PC).
    const proprietaires = `${champ(tete, 265, 32)} ${champ(tete, 297, 32)}`;
    yield {
      nom,
      lien: champ(tete, 157, 100),
      proprietaires,
      type,
      contenu: octets.subarray(pos + 512, pos + 512 + taille),
    };
    entetes += 1;
    pos += 512 + Math.ceil(taille / 512) * 512;
  }
  if (entetes === 0) throw new Error("archive tar vide");
  if (!octets.subarray(pos).every((o) => o === 0)) throw new Error("des données après la fin de l'archive");
}

/**
 * The text of a GNU long name or long link name (types L and K): it ends with a NUL byte, cut before it is read.
 * @param {Uint8Array} contenu
 */
export function nomLong(contenu) {
  const b = Buffer.from(contenu);
  const fin = b.indexOf(0);
  return fin < 0 ? b : b.subarray(0, fin);
}
