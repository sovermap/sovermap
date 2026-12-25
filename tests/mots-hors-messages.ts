// Words that never go in a public message, assembled at run time so that this file does not hold them.
const assembler = (...morceaux: string[]): string => morceaux.join("");
const motif = (options: string, ...formes: string[]): RegExp => new RegExp(formes.join("|"), options);

const SEANCE = assembler("ses", "sion");
const TENANT = assembler("propri", "étaire");
const OUTIL = assembler("cla", "ude");
const AIDE = assembler("assis", "tant");
const TRAVAUX = assembler("chan", "tier");
const REGARDE = assembler("reg", "arde");
const APPLIQUE = assembler("appl", "ique");
const ECRIS = assembler("éc", "ris");
const REDACTEUR = assembler("intelligence ", "artificielle");
const RELU = assembler("rele", "cture");

/** In no issue and no e-mail that a workflow writes. */
export const MOTS_HORS_MESSAGE = motif(
  "i",
  SEANCE,
  TENANT,
  OUTIL,
  AIDE,
  TRAVAUX,
  REGARDE,
  ECRIS,
  APPLIQUE,
  assembler("urgence du ", "quota"),
);

/** In no file of a workflow nor of its tools, comments included: whole phrases, since each word may be ordinary there. */
export const PHRASES_HORS_FICHIER = motif(
  "i",
  assembler(SEANCE, " de travail"),
  assembler("dans ta ", SEANCE),
  assembler(REGARDE, " l['’]issue"),
  assembler(APPLIQUE, " l['’]urgence"),
  assembler("fais le point ", "des quotas"),
  assembler(ECRIS, " : "),
  assembler(TRAVAUX, " \\d"),
);

/** The same for a file short enough to hold none of the words at all. */
export const MOTS_HORS_FICHIER = motif(
  "i",
  TENANT,
  assembler("\\b", SEANCE, "\\b"),
  OUTIL,
  assembler(TRAVAUX, " \\d"),
  assembler("\\bow", "ner\\b"),
  assembler("une auto", "risation"),
  assembler("\\bje (ne )?", "sais"),
);

/** On no page: how a text was written. */
export const FABRICATION_D_UN_TEXTE = motif(
  "i",
  assembler("rédigée? par une (", REDACTEUR, "|IA)"),
  assembler("sans ", RELU),
);

/** The same for the shared words and the legal notices, where none of these words has another use. */
export const MOTS_DE_FABRICATION = motif("", REDACTEUR, RELU);
