// The texts of a page's head (components/entete/EnTete.tsx), in both languages, in a module of their own: the browser writes
// these tags too, when a click shows a page. lib/i18n/fr.ts and lib/i18n/en.ts take them from here (`site`, `meta`, `partage`,
// `attente`, `journal.flux`), so that each text keeps one source (tests/entete.test.ts).
import type { Langue } from "./langue";

const NBSP = "\u00a0";

export const ENTETE_FR = {
  /** The title of a page, followed by the name of the site. */
  titre: (page: string) => `${page} · Sovermap`,
  accueil: `Sovermap — Qui héberge l’État${NBSP}?`,
  description: `Sovermap relève chaque jour, par le DNS, qui héberge les sites de l’État et les domaines publics français${NBSP}: société, maison mère et pays de leurs sièges.`,
  /** The text alternative of the waiting page's share image (public/partage.png). */
  attente: `Sovermap · Qui héberge l’État${NBSP}? Le site est en préparation.`,
  /** The title of the journal's Atom feed. */
  flux: "Sovermap, le journal",
  /** The share image of each kind of page: its kind and its question, which its text alternative says. */
  partage: {
    accueil: { etiquette: "Atlas", question: `Qui héberge l’État${NBSP}?` },
    radiographie: { etiquette: "Radiographie", question: `Qui héberge ce site${NBSP}?` },
    ministere: { etiquette: "Ministère", question: `Qui héberge ses sites${NBSP}?` },
    societe: { etiquette: "Exploitant", question: `Quels sites publics sert-il${NBSP}?` },
    pays: { etiquette: "Pays du siège", question: `Quels sites publics dépendent de ses exploitants${NBSP}?` },
  },
  alt: (etiquette: string, question: string) => `Sovermap · ${etiquette}${NBSP}: ${question}`,
} as const;

export const ENTETE_EN: Entete = {
  titre: (page: string) => `${page} · Sovermap`,
  accueil: "Sovermap — Who hosts the French State?",
  description:
    "Sovermap records daily, through the DNS, who hosts French government websites and public domains: the company, its parent and the country of their headquarters.",
  attente: ENTETE_FR.attente,
  flux: "Sovermap, the journal",
  partage: {
    accueil: { etiquette: "Atlas", question: "Who hosts the French State?" },
    radiographie: { etiquette: "X-ray", question: "Who hosts this site?" },
    ministere: { etiquette: "Ministry", question: "Who hosts its sites?" },
    societe: { etiquette: "Operator", question: "Which public websites does it serve?" },
    pays: { etiquette: "Country of headquarters", question: "Which public websites depend on its operators?" },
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
