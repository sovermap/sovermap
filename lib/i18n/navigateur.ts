// The texts that the components running in the browser show (the globe, the Atlas's panel and time slider, the
// search), in both languages, in a module of their own: the browser gets these three sections alone, never both whole
// dictionaries (about 74 KB of source; plan of K, point 14). lib/i18n/fr.ts and lib/i18n/en.ts take these sections
// from here, in their own place, so that each text keeps one source and tests/i18n-parite.test.ts still compares them.
import type { Dictionnaire, Langue } from "./langue";

/** The narrow no-break space of French percentages (lib/i18n/format.ts). */
const FINE = String.fromCharCode(0x202f);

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
  /** The map of the territories (chantier 4, 04/12/2026): what the pages and the browser's parts say. */
  carteTerritoires: {
    commun: {
      mesure: "Part des domaines servis hors de l’Union européenne",
      definition: `Pour chaque territoire, la part de ses domaines dont le siège retenu est hors de l’Union européenne. Les domaines dont le siège n’est pas déterminé, ou dont le nom ne répond pas, comptent dans le total, jamais dans la part${NBSP}: c’est un minimum.`,
      legende: "Légende",
      paliers: [`moins de 5${FINE}%`, `5 à 10${FINE}%`, `10 à 15${FINE}%`, `15 à 20${FINE}%`, `20${FINE}% ou plus`],
      peu: (seuil: string) => `moins de ${seuil}${NBSP}domaines${NBSP}: part trop fragile pour se comparer`,
      domaines: (n: number, texte: string) => (n === 1 ? "1 domaine" : `${texte}${NBSP}domaines`),
      chiffre: (nom: string, domaines: string, pourcent: string) =>
        `${nom}${NBSP}: ${domaines}, dont au moins ${pourcent} hors UE`,
      chiffrePeu: (nom: string, domaines: string) =>
        `${nom}${NBSP}: ${domaines} seulement, la part n’est pas significative`,
      horsUE: "hors UE",
      nonDetermine: "non déterminé",
      repartition: "Répartition des domaines",
      categories: {
        france: "France",
        ueHorsFrance: "UE hors France",
        horsUE: "hors UE",
        nonDetermine: "non déterminé",
        neRepondPas: "ne répond pas",
      },
      recherche: {
        libelle: "Chercher une commune",
        exemple: "Rennes, Acigné, Saint-Denis…",
        chargement: "Chargement de la liste des communes…",
        erreur: "La recherche n’a pas pu se charger. Réessayez plus tard.",
        nombre: (n: number) => (n === 0 ? "Aucune commune" : n === 1 ? "1 commune" : `${n}${NBSP}communes`),
        detail: (departement: string, domaines: string) => `${departement} · ${domaines}`,
      },
    },
    carte: {
      section: "La carte des territoires",
      titre:
        "Carte de France colorée par la part des domaines servis hors de l’Union européenne, avec ses départements et les encarts de l’outre-mer",
      aide: "Cliquez une région pour voir ses départements, puis un département pour voir ses communes. Molette ou boutons pour zoomer, glisser pour déplacer, double clic pour s’approcher.",
      aideTactile:
        "Touchez un territoire pour voir ses chiffres et descendre. Pincez avec deux doigts pour zoomer et déplacer la carte.",
      zoomer: "Zoomer",
      dezoomer: "Dézoomer",
      recentrer: "Recentrer",
      outreMer: "Outre-mer",
      racine: "France",
      fil: "Territoire affiché",
      regions: "Les régions",
      departements: "Ses départements",
      communes: (n: string) => `Ses ${n}${NBSP}communes`,
      pageRegion: "Ouvrir la page de la région",
      pageDepartement: "Ouvrir la page du département",
      colonnePart: "Part hors UE",
      sansChiffre: "—",
    },
    lire: {
      titre: "Comment lire cette carte",
      couleur: `La couleur dit la part des domaines du territoire dont le siège retenu est hors de l’Union européenne. C’est un minimum, arrondi vers le bas${NBSP}: «${NBSP}au moins 11${FINE}%${NBSP}» veut dire de 11 à moins de 12${FINE}%.`,
      jamaisSeule: `La couleur n’est jamais seule${NBSP}: les chiffres de chaque territoire sont dans la bulle, dans la liste à côté de la carte et dans les tableaux de la page.`,
      hachures: `Un territoire hachuré a moins de 20${NBSP}domaines${NBSP}: un seul site ferait bouger sa part de plusieurs points, elle n’est pas donnée.`,
      clavier: `Au clavier, les formes de la carte ne prennent pas le focus${NBSP}: la liste à côté fait la même chose. Un bouton par région, puis par département, le fil pour remonter, les liens des communes et le champ de recherche d’une commune.`,
      telephone: `Au téléphone, un doigt fait défiler la page, deux doigts zooment et déplacent la carte. Touchez un territoire pour voir ses chiffres et descendre${NBSP}; l’outre-mer a ses boutons sous la carte.`,
    },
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
  /** The map of the territories (chantier 4, 04/12/2026): what the pages and the browser's parts say. */
  carteTerritoires: {
    commun: {
      mesure: "Share of domains served outside the European Union",
      definition:
        "For each territory, the share of its domains whose retained headquarters is outside the European Union. Domains whose headquarters is not determined, or whose name does not answer, count in the total, never in the share: it is a minimum.",
      legende: "Legend",
      paliers: ["under 5%", "5 to 10%", "10 to 15%", "15 to 20%", "20% or more"],
      peu: (seuil: string) => `fewer than ${seuil} domains: too fragile a share to compare`,
      domaines: (n: number, texte: string) => (n === 1 ? "1 domain" : `${texte} domains`),
      chiffre: (nom: string, domaines: string, pourcent: string) =>
        `${nom}: ${domaines}, at least ${pourcent} outside the EU`,
      chiffrePeu: (nom: string, domaines: string) => `${nom}: only ${domaines}, the share is not significant`,
      horsUE: "outside the EU",
      nonDetermine: "not determined",
      repartition: "Breakdown of the domains",
      categories: {
        france: "France",
        ueHorsFrance: "EU outside France",
        horsUE: "outside the EU",
        nonDetermine: "not determined",
        neRepondPas: "does not answer",
      },
      recherche: {
        libelle: "Find a commune",
        exemple: "Rennes, Acigné, Saint-Denis…",
        chargement: "Loading the list of communes…",
        erreur: "The search could not load. Try again later.",
        nombre: (n: number) => (n === 0 ? "No commune" : n === 1 ? "1 commune" : `${n} communes`),
        detail: (departement: string, domaines: string) => `${departement} · ${domaines}`,
      },
    },
    carte: {
      section: "The map of the territories",
      titre:
        "Map of France coloured by the share of domains served outside the European Union, with its departments and the overseas insets",
      aide: "Click a region to see its departments, then a department to see its communes. Wheel or buttons to zoom, drag to move, double click to get closer.",
      aideTactile: "Tap a territory to see its figures and go down. Pinch with two fingers to zoom and move the map.",
      zoomer: "Zoom in",
      dezoomer: "Zoom out",
      recentrer: "Recenter",
      outreMer: "Overseas",
      racine: "France",
      fil: "Territory shown",
      regions: "The regions",
      departements: "Its departments",
      communes: (n: string) => `Its ${n} communes`,
      pageRegion: "Open the region’s page",
      pageDepartement: "Open the department’s page",
      colonnePart: "Share outside the EU",
      sansChiffre: "—",
    },
    lire: {
      titre: "How to read this map",
      couleur:
        "The colour tells the share of the territory’s domains whose retained headquarters is outside the European Union. It is a minimum, rounded down: “at least 11%” means from 11% to under 12%.",
      jamaisSeule:
        "The colour is never alone: the figures of each territory are in the bubble, in the list beside the map and in the tables of the page.",
      hachures:
        "A hatched territory has fewer than 20 domains: a single site would move its share by several points, so no share is given.",
      clavier:
        "By keyboard, the shapes of the map do not take focus: the list beside it does the same. One button per region, then per department, the trail to go back up, the links of the communes and the field to find a commune.",
      telephone:
        "On a phone, one finger scrolls the page, two fingers zoom and move the map. Tap a territory to see its figures and go down; the overseas territories have their buttons under the map.",
    },
  },
} as const;

/** The browser's sections of a language. */
export type TextesNavigateur = Pick<Dictionnaire, "globe" | "atlas" | "recherche" | "carteTerritoires">;

/** The browser's sections, by language. */
export const NAVIGATEUR: Readonly<Record<Langue, TextesNavigateur>> = { fr: NAVIGATEUR_FR, en: NAVIGATEUR_EN };
