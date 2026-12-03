// The dictionary of each language (lib/i18n/fr.ts, lib/i18n/en.ts): every text a page shows or reads aloud comes from
// the one of its language. The components that run in the browser (the globe, the search, the time slider) take both:
// the dictionaries hold no sign of data (tests/porte.test.ts, scan:build).
import { en } from "./en";
import { fr } from "./fr";
import type { Dictionnaire, Langue } from "./langue";

const DICTIONNAIRES: Readonly<Record<Langue, Dictionnaire>> = { fr, en };

/** The dictionary of a language. */
export const dictionnaire = (langue: Langue): Dictionnaire => DICTIONNAIRES[langue];
