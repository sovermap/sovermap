// The texts of the shell of every page (the header, its menu, the footer, the 404 page), in both languages, in a module
// of their own: the shell is drawn once for all in the browser's own code (components/coque/CoqueVue.tsx), so its words
// are there too, never the whole dictionaries. lib/i18n/fr.ts and lib/i18n/en.ts take these sections from here, in their
// own place, and the text pages their short names: each text keeps one source.
import type { Langue } from "./langue";

export const COQUE_FR = {
  coque: {
    evitement: "Aller au contenu",
    logo: "Sovermap, accueil",
    /** The words that go with the logo's arc when it takes the accent: a thread outside the European Union. */
    filHorsUE: "Siège retenu hors de l’Union européenne",
    /** The same on the page of a site or of an operator: either headquarters is enough. */
    filExploitantHorsUE: "Exploitant ou maison mère hors de l’Union européenne",
    /** The navigation of the full site (DESIGN.md §9), behind an open door only. */
    navigation: {
      libelle: "Navigation principale",
      /** The compact menu's button, on a phone (DESIGN.md § 9), and the word it takes while the menu is open. */
      menu: "Menu",
      fermer: "Fermer",
      /** The search of the header: the word of its key (the lens alone on a phone: its name). */
      rechercher: "Rechercher",
      /** The breadcrumb's first crumb, on every page but the home page itself. */
      accueil: "Accueil",
      /** The three families of the menu: what the site shows, how to read it, the data behind it. */
      familles: { explorer: "Explorer", comprendre: "Comprendre", donnees: "Données" },
      /**
       * The pages of data. Each page has one name, everywhere: the menu, the breadcrumb, its heading, the start of its tab
       * and the site map (tests/noms-des-pages.test.ts); the text pages': NOMS_COURTS, below.
       */
      ministeres: "Ministères",
      societes: "Sociétés et organismes",
      territoires: "Territoires",
      demarches: "Démarches en ligne",
      journal: "Journal des changements",
      donnees: "Données ouvertes",
      qualite: "Qualité des données",
    },
    filAriane: "Fil d’Ariane",
    /**
     * The language switch (plan K; DESIGN.md §9: « FR · EN », the navigation's last item): each language's code, and its
     * name written in that language (the link's title). The same in every language.
     */
    langues: { fr: { code: "FR", nom: "Français" }, en: { code: "EN", nom: "English" } },
  },
  footer: {
    independent: "Site indépendant, sans lien avec l’État.",
    /** The links to the text pages, behind an open door. */
    liens: "Pages du site",
  },
  notFound: {
    code: "404",
    title: "Page introuvable",
    lead: "Cette adresse ne correspond à aucune page de Sovermap.",
    back: "Retour à l’accueil",
  },
};

export const COQUE_EN: typeof COQUE_FR = {
  coque: {
    evitement: "Skip to content",
    logo: "Sovermap, home",
    /** The words that go with the logo's arc when it takes the accent: a thread outside the European Union. */
    filHorsUE: "Reference headquarters outside the European Union",
    /** The same on the page of a site or of an operator: either headquarters is enough. */
    filExploitantHorsUE: "Operator or parent company outside the European Union",
    /** The navigation of the full site (DESIGN.md §9), behind an open door only. */
    navigation: {
      libelle: "Main navigation",
      /** The compact menu's button, on a phone (DESIGN.md § 9), and the word it takes while the menu is open. */
      menu: "Menu",
      fermer: "Close",
      /** The search of the header: the word of its key (the lens alone on a phone: its name). */
      rechercher: "Search",
      /** The breadcrumb's first crumb, on every page but the home page itself. */
      accueil: "Home",
      /** The three families of the menu: what the site shows, how to read it, the data behind it. */
      familles: { explorer: "Explore", comprendre: "Understand", donnees: "Data" },
      ministeres: "Ministries",
      societes: "Companies and public bodies",
      territoires: "Territories",
      demarches: "Government online services",
      journal: "Hosting change log",
      donnees: "Open data",
      qualite: "Data quality",
    },
    filAriane: "Breadcrumb",
    /**
     * The language switch (plan K; DESIGN.md §9: “FR · EN”, the navigation's last item): each language's code, and its
     * name written in that language (the link's title). The same in every language.
     */
    langues: { fr: { code: "FR", nom: "Français" }, en: { code: "EN", nom: "English" } },
  },
  footer: {
    independent: "Independent site, with no connection to the French state.",
    /** The links to the text pages, behind an open door. */
    liens: "Site pages",
  },
  notFound: {
    code: "404",
    title: "Page not found",
    lead: "This address does not match any page on Sovermap.",
    back: "Back to the home page",
  },
};

export const COQUE: Readonly<Record<Langue, typeof COQUE_FR>> = { fr: COQUE_FR, en: COQUE_EN };

/** The names of the text pages, by their French address: their heading, the menu's, the footer's and the site map's. */
export const NOMS_COURTS = {
  fr: {
    "/a-propos": "À propos",
    "/citer": "Citer Sovermap",
    "/confidentialite": "Confidentialité",
    "/corrections": "Signaler une erreur",
    "/mentions-legales": "Mentions légales",
    "/methode": "Méthode",
    "/plan-du-site": "Plan du site",
    "/pourquoi-ca-compte": "Les enjeux",
    "/questions-frequentes": "Questions et glossaire",
    "/radiographie-de-sovermap": "Radiographie de Sovermap",
    "/sources": "Sources et licences",
  },
  en: {
    "/a-propos": "About",
    "/citer": "Cite Sovermap",
    "/confidentialite": "Privacy",
    "/corrections": "Report an error",
    "/mentions-legales": "Legal notice",
    "/methode": "Method",
    "/plan-du-site": "Site map",
    "/pourquoi-ca-compte": "What is at stake",
    "/questions-frequentes": "Questions and glossary",
    "/radiographie-de-sovermap": "Sovermap’s own hosting profile",
    "/sources": "Sources and licences",
  },
} as const satisfies Readonly<Record<Langue, Readonly<Record<string, string>>>>;
