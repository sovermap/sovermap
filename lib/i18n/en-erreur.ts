// The words of the error page in English (app/(en)/en/error.tsx): lib/i18n/fr-erreur.ts, key for key. It is a client
// component: its words are kept apart from the dictionary, so that the browser never loads the whole of it for two
// sentences.
import type * as Francais from "./fr-erreur";

export const erreur = {
  titre: "Data unavailable",
  texte: "The day’s data could not be read. Please try again in a few minutes.",
} as const satisfies Record<keyof typeof Francais.erreur, string>;
