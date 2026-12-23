// The words of the site that are always translated the same way. tests/i18n-empreintes.test.ts reads
// it: a French text that holds one of these French words must hold its English word in the English text of the same
// place, and no English text may hold a word that is refused. To add a word: write it here, run the test, fix the
// texts it names.
export interface MotDuGlossaire {
  /** The French word, in lower case; the text is searched without its case. */
  readonly fr: string;
  /**
   * The English word, or its beginning when the plural changes it (« public bod » for « body » and « bodies »); several
   * when English says it in more than one way.
   */
  readonly en: string | readonly string[];
}

export const GLOSSAIRE: readonly MotDuGlossaire[] = [
  { fr: "société mère", en: "parent company" },
  { fr: "serveur de noms", en: "name server" },
  { fr: "serveurs de noms", en: "name server" },
  { fr: "exploitant", en: "operator" },
  { fr: "indéterminé", en: "undetermined" },
  // « Domaines d'organismes publics » are « public-sector domains ».
  { fr: "organisme public", en: ["public bod", "public-sector"] },
  { fr: "organismes publics", en: ["public bod", "public-sector"] },
  { fr: "siège retenu", en: "reference headquarters" },
  { fr: "journal des changements", en: "change log" },
  { fr: "radiographie", en: "profile" },
];

/** English words that stand for a word of the glossary and are never written. */
export const MOTS_REFUSES_EN: readonly string[] = [
  "nameserver",
  "name-server",
  "hoster",
  "hosting provider",
  "head office",
  "parent group",
  "public entity",
  "retained headquarters",
  "x-ray",
];
