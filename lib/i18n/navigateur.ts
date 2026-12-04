// The texts that the components running in the browser show (the globe, the Atlas's panel and time slider, the
// search), in both languages, in a module of their own: the browser gets these three sections alone, never both whole
// dictionaries (about 74 KB of source; plan of K, point 14). lib/i18n/fr.ts and lib/i18n/en.ts take these sections
// from here, in their own place, so that each text keeps one source and tests/i18n-parite.test.ts still compares them.
import type { Dictionnaire, Langue } from "./langue";

const NBSP = " ";

export const NAVIGATEUR_FR = {
  globe: {
    titre: "Les fils de la France vers les pays des sièges",
    honnetete: `Les fils vont vers le pays du siège retenu, le plus éloigné des deux${NBSP}: celui de la société ou celui de sa maison mère${NBSP}; pas vers l’emplacement d’un serveur.`,
    descriptionScene: `Globe${NBSP}: des fils partent de la France vers les pays des sièges retenus des sociétés. La liste des pays suit.`,
    chargement: "Chargement de la carte en relief",
    recentrer: "Recentrer",
    explorer: "Explorer le globe",
    terminer: "Terminer l’exploration",
    aideTactile: `Glissez pour tourner. Touchez «${NBSP}Terminer l’exploration${NBSP}» pour reprendre le défilement.`,
    repli: `Carte fixe${NBSP}: animations réduites, économie de données ou WebGL indisponible.`,
  },
  atlas: {
    auMoins: (pourcent: string) => `Au moins ${pourcent}`,
    definition: (domaines: string) =>
      `des ${domaines}${NBSP}domaines du périmètre «${NBSP}État${NBSP}» sont servis par au moins une société qui a son siège, ou dont la maison mère a le sien, hors de l’Union européenne${NBSP}; chaque étape est établie par deux sources indépendantes («${NBSP}confirmé${NBSP}»).`,
    probable: (pourcent: string) => `Probable${NBSP}: ${pourcent} de plus`,
    mereNonTrouvee: (pourcent: string) => `Maison mère non trouvée${NBSP}: ${pourcent}`,
    nonDetermine: (pourcent: string) => `Non déterminé${NBSP}: ${pourcent}`,
    collecte: (date: string) => `Collecte du ${date}`,
    sousChiffres: "À côté",
    gouvFr: (pourcent: string, domaines: string) => `Domaines en .gouv.fr${NBSP}: au moins ${pourcent} de ${domaines}`,
    serveursDeNoms: (pourcent: string, domaines: string) =>
      `Serveurs de noms${NBSP}: au moins ${pourcent} de ${domaines}${NBSP}domaines`,
    messagerie: (pourcent: string, domaines: string) =>
      `Messagerie${NBSP}: au moins ${pourcent} de ${domaines}${NBSP}domaines`,
    tableau: "Les pays des sièges, en tableau",
    colonnes: {
      pays: "Pays du siège",
      domaines: `Domaines du périmètre «${NBSP}État${NBSP}»`,
      categorie: "Union européenne",
    },
    horsUE: "hors UE",
    dansUE: "dans l’UE",
    panneau: (n: string) =>
      `${n}${NBSP}domaines du périmètre «${NBSP}État${NBSP}» servis par des exploitants dont le siège retenu est dans ce pays`,
    voirPays: "Voir la page du pays",
    fermer: "Fermer",
    /** What the site shows and does not show (spec EX-25), in short; the whole text is the Method's first section. */
    limites: {
      titre: "Ce que Sovermap montre, et ce qu’il ne montre pas",
      montre: `Pour chaque site public de la liste, Sovermap montre qui le sert, couche par couche${NBSP}: ses serveurs de noms, ses adresses, son réseau, l’exploitant de ce réseau, sa maison mère et les pays de leurs sièges, avec la source, la date et le niveau de confiance de chaque couche.`,
      neMontrePas: `Il ne montre ni où se trouvent les serveurs, ni où sont stockées les données des usagers, ni si un site respecte la loi${NBSP}: une dépendance n’est pas une faute (voir `,
      lien: "la méthode",
      fin: ").",
    },
    /** The time slider (D.2), from two published days. */
    temps: {
      libelle: "Le chiffre, jour après jour",
      jour: (date: string, auMoins: string, probable: string, nonDetermine: string, mere: string | null) =>
        `Le ${date}${NBSP}: au moins ${auMoins}${NBSP}; probable${NBSP}: ${probable} de plus${NBSP}; ${
          mere === null ? "" : `maison mère non trouvée${NBSP}: ${mere}${NBSP}; `
        }non déterminé${NBSP}: ${nonDetermine}.`,
      reglesChangees: (methode: string) =>
        `Règles nouvelles ce jour-là (méthode ${methode})${NBSP}: un écart avec la veille vient des règles, jamais d’un déménagement.`,
      // The method's number is the one of the day only when it changed that day: the rules also move with the
      // referentials and the sources' copies (the figure of the day before a change, F.12).
      reglesChangeesAutres: `Référentiels ou sources mis à jour ce jour-là${NBSP}: un écart avec la veille vient d’eux, jamais d’un déménagement.`,
    },
  },
  recherche: {
    libelle: "Chercher un site, un ministère, une société ou un pays",
    exemple: "impots.gouv.fr, Culture, OVH, États-Unis…",
    chargement: "Chargement de l’index…",
    erreur: "La recherche n’a pas pu se charger. Réessayez plus tard.",
    nombre: (n: number) => (n === 0 ? "Aucun résultat" : n === 1 ? "1 résultat" : `${n}${NBSP}résultats`),
    categories: { d: "Domaine", s: "Exploitant", m: "Ministère ou service de l’État", p: "Pays du siège" },
    /** An operator that is a public body: its nature, never « Exploitant » alone (D.3, correction 1). */
    natures: {
      administration: "Administration de l’État",
      gip: "Groupement d’intérêt public",
      etablissement: "Établissement public",
      securiteSociale: "Organisme de sécurité sociale",
    },
    categorieEtat: `Domaine, périmètre «${NBSP}État${NBSP}»`,
  },
  /** The field that narrows the domains of a company's page (F.5). */
  filtreListe: {
    libelle: "Chercher dans cette page",
    aide: `Cherche parmi les domaines de la page affichée, sans rien envoyer${NBSP}: les autres pages de la liste ne sont pas fouillées.`,
    sansScript: `Cette recherche demande JavaScript${NBSP}: sans lui, tous les domaines de la page restent affichés.`,
    affiches: (n: number, total: number) =>
      `${n === 1 ? "1 domaine affiché" : `${n}${NBSP}domaines affichés`} sur${NBSP}${total}`,
    aucun: (texte: string) => `Aucun domaine ne contient «${NBSP}${texte}${NBSP}» sur cette page.`,
  },
} as const;

export const NAVIGATEUR_EN = {
  globe: {
    titre: "Threads from France to the countries of headquarters",
    honnetete:
      "The threads go to the country of the retained headquarters, the farther of the two: the company’s or its parent company’s; not to the location of a server.",
    descriptionScene:
      "Globe: threads run from France to the countries of the companies’ retained headquarters. The list of countries follows.",
    chargement: "Loading the 3D map",
    recentrer: "Recentre",
    explorer: "Explore the globe",
    terminer: "Stop exploring",
    aideTactile: "Swipe to rotate. Tap “Stop exploring” to resume scrolling.",
    repli: "Static map: reduced motion, data saver or WebGL unavailable.",
  },
  atlas: {
    auMoins: (pourcent: string) => `At least ${pourcent}`,
    definition: (domaines: string) =>
      `of the ${domaines} domains in the ‘State’ scope are served by at least one company that has its headquarters, or whose parent company has its own, outside the European Union; each step is established by two independent sources (“confirmed”).`,
    probable: (pourcent: string) => `Probable: ${pourcent} more`,
    mereNonTrouvee: (pourcent: string) => `Parent company not found: ${pourcent}`,
    nonDetermine: (pourcent: string) => `Undetermined: ${pourcent}`,
    collecte: (date: string) => `Collection of ${date}`,
    sousChiffres: "Alongside",
    gouvFr: (pourcent: string, domaines: string) => `.gouv.fr domains: at least ${pourcent} of ${domaines}`,
    serveursDeNoms: (pourcent: string, domaines: string) => `Name servers: at least ${pourcent} of ${domaines} domains`,
    messagerie: (pourcent: string, domaines: string) => `Email: at least ${pourcent} of ${domaines} domains`,
    tableau: "Countries of headquarters, as a table",
    colonnes: {
      pays: "Country of headquarters",
      domaines: "Domains in the ‘State’ scope",
      categorie: "European Union",
    },
    horsUE: "outside the EU",
    dansUE: "in the EU",
    panneau: (n: string) =>
      `${n} domains in the ‘State’ scope served by operators whose retained headquarters is in this country`,
    voirPays: "See the country’s page",
    fermer: "Close",
    /** What the site shows and does not show (spec EX-25), in short; the whole text is the Method's first section. */
    limites: {
      titre: "What Sovermap shows, and what it does not show",
      montre:
        "For each public website on the list, Sovermap shows who serves it, layer by layer: its name servers, its addresses, its network, the operator of that network, its parent company and the countries of their headquarters, with the source, the date and the confidence level of each layer.",
      neMontrePas:
        "It shows neither where the servers are, nor where users’ data is stored, nor whether a site respects the law: a dependency is not a fault (see ",
      lien: "the method",
      fin: ").",
    },
    /** The time slider (D.2), from two published days. */
    temps: {
      libelle: "The figure, day after day",
      jour: (date: string, auMoins: string, probable: string, nonDetermine: string, mere: string | null) =>
        `On ${date}: at least ${auMoins}; probable: ${probable} more; ${
          mere === null ? "" : `parent company not found: ${mere}; `
        }undetermined: ${nonDetermine}.`,
      reglesChangees: (methode: string) =>
        `New rules that day (method ${methode}): a difference from the previous day comes from the rules, never from a move.`,
      // The method's number is the one of the day only when it changed that day: the rules also move with the
      // referentials and the sources' copies (the figure of the day before a change, F.12).
      reglesChangeesAutres:
        "Referentials or sources updated that day: a difference from the previous day comes from them, never from a move.",
    },
  },
  recherche: {
    libelle: "Search for a site, a ministry, a company or a country",
    exemple: "impots.gouv.fr, Culture, OVH, United States…",
    chargement: "Loading the index…",
    erreur: "The search could not load. Try again later.",
    nombre: (n: number) => (n === 0 ? "No results" : n === 1 ? "1 result" : `${n} results`),
    categories: { d: "Domain", s: "Operator", m: "Ministry or State service", p: "Country of headquarters" },
    /** An operator that is a public body: its nature, never “Operator” alone (D.3, correction 1). */
    natures: {
      administration: "State administration",
      gip: "Public interest group",
      etablissement: "Public establishment",
      securiteSociale: "Social security body",
    },
    categorieEtat: "Domain, ‘State’ scope",
  },
  /** The field that narrows the domains of a company's page (F.5). */
  filtreListe: {
    libelle: "Search this page",
    aide: "Searches among the domains of the page shown, without sending anything: the other pages of the list are not searched.",
    sansScript: "This search needs JavaScript: without it, every domain of the page stays shown.",
    affiches: (n: number, total: number) => `${n === 1 ? "1 domain shown" : `${n} domains shown`} of ${total}`,
    aucun: (texte: string) => `No domain contains “${texte}” on this page.`,
  },
} as const;

/** The browser's sections of a language. */
export type TextesNavigateur = Pick<Dictionnaire, "globe" | "atlas" | "recherche" | "filtreListe">;

/** The browser's sections, by language. */
export const NAVIGATEUR: Readonly<Record<Langue, TextesNavigateur>> = { fr: NAVIGATEUR_FR, en: NAVIGATEUR_EN };
