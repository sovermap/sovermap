// The texts of a page's head (components/entete/EnTete.tsx), in both languages, in a module of their own: the browser writes
// these tags too, when a click shows a page. lib/i18n/fr.ts and lib/i18n/en.ts take them from here (`site`, `meta`, `partage`,
// `attente`, `journal.flux`), so that each text keeps one source (tests/entete.test.ts).
import type { Langue } from "./langue";

const NBSP = "\u00a0";

/** The longest title that the engines show whole. */
export const TITRE_MAX = 70;
/** What follows the title of a page: the site's name, when there is room for it. */
export const SUITE_DU_TITRE = " · Sovermap";
const titre = (page: string): string =>
  page.length + SUITE_DU_TITRE.length <= TITRE_MAX ? `${page}${SUITE_DU_TITRE}` : page;

export const ENTETE_FR = {
  titre,
  accueil: `Sovermap — Qui héberge l’État${NBSP}?`,
  description: `Sovermap relève chaque jour, par le DNS, qui héberge les sites de l’État et des organismes publics français${NBSP}: l’exploitant, sa maison mère et les pays de leurs sièges.`,
  /** The text alternative of the waiting page's share image (public/partage.png). */
  attente: `Sovermap · Qui héberge l’État${NBSP}? Le site est en préparation.`,
  /** The title of the journal's Atom feed. */
  flux: "Sovermap, le journal",
  /** The share image of each kind of page: its kind and its question, which its text alternative says. */
  partage: {
    accueil: { etiquette: "Mesure quotidienne", question: `Qui héberge l’État${NBSP}?` },
    radiographie: { etiquette: "Radiographie", question: `Qui héberge ce site${NBSP}?` },
    ministere: { etiquette: "Ministère", question: `Qui héberge ses sites${NBSP}?` },
    societe: { etiquette: "Exploitant", question: `Quels sites publics sert-il${NBSP}?` },
    pays: { etiquette: "Pays du siège", question: `Quels exploitants y ont leur siège${NBSP}?` },
  },
  alt: (etiquette: string, question: string) => `Sovermap · ${etiquette}${NBSP}: ${question}`,
} as const;

export const ENTETE_EN: Entete = {
  titre,
  accueil: "Sovermap — Who hosts the French state?",
  description:
    "Sovermap records every day, through the DNS, who hosts the websites of the French state and public bodies: the operator, its parent company and the countries of their headquarters.",
  attente: ENTETE_FR.attente,
  flux: "Sovermap, the change log",
  partage: {
    accueil: { etiquette: "Daily measurement", question: "Who hosts the French state?" },
    radiographie: { etiquette: "Hosting profile", question: "Who hosts this site?" },
    ministere: { etiquette: "Ministry", question: "Who hosts its sites?" },
    societe: { etiquette: "Operator", question: "Which public websites does it serve?" },
    pays: { etiquette: "Country of headquarters", question: "Which operators are headquartered there?" },
  },
  alt: (etiquette: string, question: string) => `Sovermap · ${etiquette}: ${question}`,
};

type Entete = {
  titre: (page: string) => string;
  accueil: string;
  description: string;
  attente: string;
  flux: string;
  partage: Readonly<Record<keyof (typeof ENTETE_FR)["partage"], { etiquette: string; question: string }>>;
  alt: (etiquette: string, question: string) => string;
};

export const ENTETE: Readonly<Record<Langue, Entete>> = { fr: ENTETE_FR, en: ENTETE_EN };
