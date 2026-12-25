// The forbidden words and the public identity, as pure functions without any
// dependency, shared by `npm run scan:prive` (on the PC), the CI's job « mots-interdits » and the local pre-push guard.
// The list itself is never in the repository: on the PC, the folder `.prive/` (ignored by Git); in the CI, the secret
// PRIVE_MOTS. A result is a number or a place, never a value.

/** A line of 40 hexadecimal characters is a forbidden hash. */
const EMPREINTE = /^[0-9a-f]{40}$/;
/** A hexadecimal word of 7 to 40 characters, bounded by anything that is neither a letter nor a digit. */
const HEXA = /(?<![\p{L}\p{N}])[0-9a-f]{7,40}(?![\p{L}\p{N}])/giu;
/** Shorter entries are never searched. */
export const LONGUEUR_MIN = 4;

/**
 * Reads a list: one entry per line; blank lines and « # » comments are skipped; « ~ » first marks a first name, a
 * common word or a word of the published data, searched outside the measured data only; a line of 40 hexadecimal
 * characters is a forbidden hash (any case). Entries shorter than 4 characters are dropped.
 * @param {string} texte
 * @returns {{ mots: { valeur: string, horsDonnees: boolean }[], empreintes: string[] }}
 */
export function lireListe(texte) {
  /** @type {{ valeur: string, horsDonnees: boolean }[]} */
  const mots = [];
  /** @type {string[]} */
  const empreintes = [];
  for (const brute of String(texte).split(/\r?\n/)) {
    const ligne = brute.trim();
    if (ligne === "" || ligne.startsWith("#")) continue;
    if (EMPREINTE.test(ligne.toLowerCase())) {
      empreintes.push(ligne.toLowerCase());
      continue;
    }
    const horsDonnees = ligne.startsWith("~");
    const valeur = (horsDonnees ? ligne.slice(1) : ligne).trim();
    if ([...valeur].length >= LONGUEUR_MIN) mots.push({ valeur, horsDonnees });
  }
  return { mots, empreintes };
}

/**
 * Is the list readable? A NUL character or a replacement character (U+FFFD) means a list saved in UTF-16 or in an ANSI
 * code page: its words would be counted but never found, and everything would pass. Such a list closes the check.
 * @param {string} texte
 */
export const listeLisible = (texte) => !/[\u0000\uFFFD]/.test(String(texte));

/** @param {string} valeur */
const echappe = (valeur) => valeur.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Compiles a list once: one regular expression per word (whole word, any case: bounded by anything that is neither a
 * letter nor a digit; a space matches any run of spaces), and every prefix of 7 to 40 characters of every hash.
 * @param {{ mots: { valeur: string, horsDonnees: boolean }[], empreintes: string[] }} liste
 * @returns {{ mots: { motif: RegExp, horsDonnees: boolean }[], prefixes: Set<string> }}
 */
export function compiler(liste) {
  const mots = liste.mots.map((mot) => ({
    horsDonnees: mot.horsDonnees,
    motif: new RegExp(`(?<![\\p{L}\\p{N}])${echappe(mot.valeur).replace(/\s+/g, "\\s+")}(?![\\p{L}\\p{N}])`, "iu"),
  }));
  /** @type {Set<string>} */
  const prefixes = new Set();
  for (const empreinte of liste.empreintes) {
    for (let longueur = 7; longueur <= 40; longueur += 1) prefixes.add(empreinte.slice(0, longueur));
  }
  return { mots, prefixes };
}

/**
 * The forbidden words (their numbers in the list, from 1) and the forbidden hashes found in one text. In
 * measured data (`donnees: true`), the words marked « ~ » are not searched; a hash always is (the rule's exception
 * never holds for a hash). Never a value.
 * @param {string} texte
 * @param {{ mots: { motif: RegExp, horsDonnees: boolean }[], prefixes: Set<string> }} compilee
 * @param {{ donnees?: boolean }} [options]
 * @returns {{ mots: number[], empreintes: number }}
 */
export function chercher(texte, compilee, options = {}) {
  /** @type {number[]} */
  const mots = [];
  compilee.mots.forEach((mot, index) => {
    if (options.donnees === true && mot.horsDonnees) return;
    if (mot.motif.test(texte)) mots.push(index + 1);
  });
  let empreintes = 0;
  for (const trouve of String(texte).matchAll(HEXA)) {
    if (compilee.prefixes.has(trouve[0].toLowerCase())) empreintes += 1;
  }
  return { mots, empreintes };
}

/**
 * Is this commit itself a forbidden one (its full hash in the list)? A push that carries one would
 * carry that history and its identities.
 * @param {string} sha
 * @param {{ prefixes: Set<string> }} compilee
 */
export const estCommitAncien = (sha, compilee) =>
  /^[0-9a-f]{40}$/i.test(sha) && compilee.prefixes.has(sha.toLowerCase());

/**
 * The one line a commit message may hold with GitHub's support address: Dependabot's sign-off, exactly. Assembled at run time, so that this file itself holds no full address.
 */
export const SIGNATURE_DEPENDABOT = `Signed-off-by: dependabot[bot] <support${"@"}github.com>`;

/**
 * A commit message without Dependabot's exact sign-off line (the same address anywhere else still counts).
 * @param {string} message
 */
export const sansSignatureDependabot = (message) =>
  String(message)
    .split(/\r?\n/)
    .map((ligne) => (ligne === SIGNATURE_DEPENDABOT ? "" : ligne))
    .join("\n");

/** A path to a Windows user's folder: the « Users » folder of a drive, written with either kind of slash. */
export const CHEMIN_PERSONNEL = /[a-z]:[\\/]+users[\\/]|\/c\/users\//i;
/**
 * An e-mail address: any letter, accented or not, and the full-width at sign too (« ＠ »), as in pipeline/personnelles.ts
 * and scripts/lib/private-scan.ts.
 */
const ADRESSE = /[\p{L}\p{N}._%+-]+[@＠][\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/gu;

/**
 * Addresses that may appear anywhere: no-reply addresses, the project's own domain, examples.
 * @param {string} adresse
 */
export function adressePermise(adresse) {
  const e = adresse.toLowerCase();
  const domaine = e.slice(e.lastIndexOf("@") + 1);
  return (
    domaine === "users.noreply.github.com" ||
    e === `noreply@github${"."}com` ||
    e === `noreply@anthropic${"."}com` ||
    domaine === "sovermap.com" ||
    domaine.endsWith(".sovermap.com") ||
    ["example.com", "example.org", "example.net"].includes(domaine) ||
    domaine.endsWith(".example")
  );
}

/**
 * The e-mail addresses of a text that are not allowed (their domains only, never the whole address).
 * @param {string} texte
 * @returns {string[]}
 */
export function adressesNonPermises(texte) {
  return [...String(texte).matchAll(ADRESSE)]
    .map((m) => m[0])
    .filter((a) => !adressePermise(a))
    .map((a) => a.split(/[@＠]/)[1] ?? "?");
}

/**
 * The lines a commit adds, file by file, read from a patch (« git diff-tree --root -p -U0 »): a file begins with its
 * « diff --git » line, then its headers until the first « @@ » hunk; only lines of a hunk are content, so an added line
 * that begins with « ++ » is never taken for a header. A deleted file (« +++ /dev/null ») adds nothing.
 * @param {string} diff
 * @returns {[string, string][]}
 */
export function lignesAjouteesParFichier(diff) {
  /** @type {Map<string, string[]>} */
  const parFichier = new Map();
  let courant = "";
  let dansMorceau = false;
  for (const ligne of String(diff).split("\n")) {
    if (ligne.startsWith("diff --git ")) {
      courant = "";
      dansMorceau = false;
    } else if (!dansMorceau && ligne.startsWith("+++ ")) {
      const brut = ligne
        .slice(4)
        .trim()
        .replace(/^"(.*)"$/, "$1");
      courant = brut === "/dev/null" ? "" : brut.replace(/^b\//, "");
    } else if (ligne.startsWith("@@")) {
      dansMorceau = true;
    } else if (dansMorceau && courant !== "" && ligne.startsWith("+")) {
      let lignes = parFichier.get(courant);
      if (lignes === undefined) {
        lignes = [];
        parFichier.set(courant, lignes);
      }
      lignes.push(ligne.slice(1));
    }
  }
  return [...parFichier.entries()].map(([fichier, lignes]) => [fichier, lignes.join("\n")]);
}

/** The copies of public referentials (DINUM's lists, the COG, the PSL…) are data. */
export const estDonneePublique = (/** @type {string} */ fichier) => fichier.startsWith("referentiels/");

/**
 * The text of a file: UTF-16 with its byte order mark (Windows PowerShell 5.1 writes it), else UTF-8; null for a binary
 * file (a NUL byte in its first 8,000 bytes).
 * @param {Uint8Array} octets
 * @returns {string | null}
 */
export function texteDe(octets) {
  const b = Buffer.from(octets);
  if (b.length >= 2 && b[0] === 0xff && b[1] === 0xfe) return b.subarray(2).toString("utf16le");
  if (b.length >= 2 && b[0] === 0xfe && b[1] === 0xff) {
    const inverse = Buffer.from(b.subarray(2));
    inverse.swap16();
    return inverse.toString("utf16le");
  }
  return b.subarray(0, 8000).includes(0) ? null : b.toString("utf8");
}

/**
 * The only identities allowed to sign a public commit: the robot, the GitHub Actions robot,
 * Dependabot and GitHub itself, each with its own no-reply address. A name and an address that do not belong together
 * are refused. Assembled at run time, so that the file holds no full address.
 */
const NOREPLY = `users.noreply.github${"."}com`;
export const IDENTITES_PERMISES = new Map([
  ["sovermap[bot]", `362490283+sovermap[bot]@${NOREPLY}`],
  ["github-actions[bot]", `41898282+github-actions[bot]@${NOREPLY}`],
  ["dependabot[bot]", `49699333+dependabot[bot]@${NOREPLY}`],
  ["github", `noreply@github${"."}com`],
]);

/**
 * @param {string} nom
 * @param {string} adresse
 */
export function identitePermise(nom, adresse) {
  return IDENTITES_PERMISES.get(nom.trim().toLowerCase()) === adresse.trim().toLowerCase();
}

/**
 * The patch of a commit, independent of the user's configuration (« log.showRoot », renames, colors): its parent's
 * tree against its own, or the whole tree for a root commit.
 * @param {string} sha
 */
export const argsPatch = (sha) => [
  "diff-tree",
  "--root",
  "-p",
  "-U0",
  "--no-commit-id",
  "--no-renames",
  "--no-color",
  "--no-ext-diff",
  sha,
];

/**
 * What the repository holds at its root, and nothing else: a file or a folder that is not on this list is a local file
 * added by mistake. A new one enters here first, in the same change.
 */
const RACINE_DU_DEPOT = new Set([
  ".env.example",
  ".gitattributes",
  ".github/",
  ".gitignore",
  ".nvmrc",
  ".prettierignore",
  ".prettierrc.json",
  ".vercelignore",
  "CONTRIBUTING.md",
  "DESIGN.md",
  "LICENCE-DONNEES.md",
  "LICENSE",
  "README.md",
  "SECURITY.md",
  "app/",
  "components/",
  "docs/",
  "e2e-site/",
  "e2e/",
  "eslint.config.mjs",
  "horloge/",
  "lib/",
  "next.config.ts",
  "package-lock.json",
  "package.json",
  "pipeline/",
  "playwright.config.ts",
  "playwright.site.config.ts",
  "postcss.config.mjs",
  "public/",
  "referentiels/",
  "scripts/",
  "tests/",
  "tsconfig.json",
  "vercel.json",
  "vitest.config.mts",
]);

/**
 * A tracked file (its path from the root, with « / ») that the root of the repository does not expect.
 * @param {string} fichier
 */
export function horsDeLaRacine(fichier) {
  const barre = fichier.indexOf("/");
  if (!RACINE_DU_DEPOT.has(barre === -1 ? fichier : fichier.slice(0, barre + 1))) return true;
  // Deeper down, no hidden file nor folder either, but the address that a standard asks for (RFC 8615).
  const dessous = barre === -1 ? [] : fichier.slice(barre + 1).split("/");
  return dessous.some((morceau) => morceau.startsWith(".") && morceau !== ".well-known");
}

/**
 * The arguments of git that list the files a commit adds or changes (a merge: those that differ from every parent). A file
 * added then removed before the push would still be read in the public history: every commit is looked at, not the last one.
 * @param {string} sha
 */
export const argsFichiersPoses = (sha) => [
  ...["diff-tree", "--no-commit-id", "--root", "-r", "-c", "-z", "--no-renames", "--name-only", "--diff-filter=d"],
  sha,
];
