// The texts of the two tools that the browser runs above a long list (the field that narrows it, the buttons that sort it),
// in both languages, in a module of their own: a page that holds a list never carries the globe's texts
// (lib/i18n/navigateur.ts). lib/i18n/fr.ts and lib/i18n/en.ts take these sections from here, in their own place.
import type { Dictionnaire, Langue } from "./langue";

const NBSP = " ";

export const LISTES_FR = {
  /** The field that narrows the domains of a company’s page. */
  filtreListe: {
    libelle: "Chercher dans cette page",
    aide: "Cherche parmi les domaines affichés, pas dans les autres pages de la liste. Rien de ce que vous tapez n’est envoyé.",
    sansScript: "Cette recherche demande JavaScript. Sans lui, tous les domaines de la page restent affichés.",
    affiches: (n: number, total: number) =>
      `${n === 1 ? "1 domaine affiché" : `${n}${NBSP}domaines affichés`} sur${NBSP}${total}`,
    aucun: (texte: string) => `Aucun domaine ne contient «${NBSP}${texte}${NBSP}» sur cette page.`,
  },
  /** The tools of a long table: a search of its rows and a choice of sort. */
  outilsTableau: {
    libelle: "Chercher dans le tableau",
    aide: "Cherche dans les lignes de ce tableau. Rien de ce que vous tapez n’est envoyé.",
    sansScript: "Cette recherche et ce tri demandent JavaScript. Sans lui, le tableau garde son ordre de départ.",
    trier: "Trier par",
    affiches: (n: number, total: number) =>
      `${n === 1 ? "1 ligne affichée" : `${n}${NBSP}lignes affichées`} sur${NBSP}${total}`,
    aucun: (texte: string) => `Aucune ligne ne contient «${NBSP}${texte}${NBSP}».`,
  },
} as const;

export const LISTES_EN = {
  /** The field that narrows the domains of a company’s page. */
  filtreListe: {
    libelle: "Search this page",
    aide: "This box searches the domains shown, not the other pages of the list. Nothing you type is sent.",
    sansScript: "This search needs JavaScript. Without it, every domain on the page stays shown.",
    affiches: (n: number, total: number) => `${n === 1 ? "1 domain shown" : `${n} domains shown`} of ${total}`,
    aucun: (texte: string) => `No domain contains “${texte}” on this page.`,
  },
  outilsTableau: {
    libelle: "Search the table",
    aide: "This box searches the rows of this table. Nothing you type is sent.",
    sansScript: "This search and this sort need JavaScript. Without it, the table keeps its original order.",
    trier: "Sort by",
    affiches: (n: number, total: number) => `${n === 1 ? "1 row shown" : `${n} rows shown`} of ${total}`,
    aucun: (texte: string) => `No row contains “${texte}”.`,
  },
} as const;

/** The texts by language, for the components that run in the browser. */
export const LISTES: Readonly<Record<Langue, Pick<Dictionnaire, "filtreListe" | "outilsTableau">>> = {
  fr: LISTES_FR,
  en: LISTES_EN,
};
