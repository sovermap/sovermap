// The texts that the components running in the browser show (the globe, the Atlas's panel, the
// search), in both languages, in a module of their own: the browser gets these three sections alone, never both whole
// dictionaries (about 74 KB of source; plan of K, point 14). The territories' map has its own module for the same
// reason: navigateur-territoires.ts. lib/i18n/fr.ts and lib/i18n/en.ts take these sections
// from here, in their own place, so that each text keeps one source and tests/i18n-parite.test.ts still compares them.
import type { Dictionnaire, Langue } from "./langue";

const NBSP = " ";

export const NAVIGATEUR_FR = {
  globe: {
    titre: "Les fils de la France vers les pays des sièges",
    honnetete: `Chaque fil va de la France vers le pays où est le siège de la société qui sert des sites de l’État${NBSP}; plus il est épais, plus il y a de domaines.`,
    lireTitre: "Comment lire ce globe",
    lire: `Si la société et sa maison mère n’ont pas leur siège dans le même pays, on retient le pays du siège le plus éloigné de la France. Le globe montre des pays de sièges, pas l’emplacement des serveurs.`,
    descriptionScene: `Globe${NBSP}: des fils partent de la France vers les pays des sièges retenus des sociétés. La liste des pays suit.`,
    etiquettes: "Les pays du globe",
    etiquette: (nom: string, n: string) => `${nom}${NBSP}· ${n}${NBSP}${n === "1" ? "domaine" : "domaines"}`,
    survol: (nom: string, n: string, ue: string) =>
      `${nom}${NBSP}: ${n}${NBSP}${n === "1" ? "domaine" : "domaines"}, ${ue}`,
    recentrer: "Recentrer",
    zoomPlus: "Zoom avant",
    zoomMoins: "Zoom arrière",
    /** What the zoom buttons show (their names are above); what separates a country from its figure on a plate. */
    signeZoomPlus: "+",
    signeZoomMoins: "−",
    separateurPlaque: `${NBSP}· `,
    explorer: "Explorer le globe",
    terminer: "Terminer l’exploration",
    aideClavier: `Flèches${NBSP}: tourner. Plus et moins${NBSP}: zoomer. Début${NBSP}: recentrer. Tabulation, puis Entrée${NBSP}: ouvrir la page d’un pays.`,
    aideTactile: `Glissez pour tourner, pincez pour zoomer. Touchez «${NBSP}Terminer l’exploration${NBSP}» pour reprendre le défilement.`,
    repli: `Image fixe${NBSP}: la 3D n’est pas affichée (économie de données, appareil modeste ou navigateur trop ancien).`,
  },
  atlas: {
    auMoins: (pourcent: string) => `Au moins ${pourcent}`,
    definition: (domaines: string) =>
      `des ${domaines}${NBSP}domaines de l’État dont le site répond sont servis par une société dont le siège, ou celui de sa maison mère, est hors de l’Union européenne. Chacun de ces liens est vérifié par deux sources indépendantes.`,
    probable: (pourcent: string) => `${pourcent} de plus le sont probablement (une seule source)`,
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
    /** What the table's numbers count, above it (chantier 6, F.1): wider than the headline figure, which it must not be read as. */
    tableauBase: `Un domaine compte ici dès que son site, ses serveurs de noms ou son courriel passent par un exploitant de ce pays, quel que soit le niveau de confiance${NBSP}: un même domaine peut donc compter pour plusieurs pays. Le chiffre du haut est plus étroit${NBSP}: il ne regarde que le site, et seulement ce qui est confirmé.`,
    colonnes: {
      pays: "Pays du siège",
      domaines: "Domaines de l’État",
      categorie: "Union européenne",
    },
    horsUE: "hors UE",
    dansUE: "dans l’UE",
    /** What the site shows and does not show (spec EX-25), in short; the whole text is the Method's first section. */
    limites: {
      titre: "Ce que Sovermap montre, et ce qu’il ne montre pas",
      montre: `Pour chaque site public de la liste, Sovermap montre qui le sert, couche par couche${NBSP}: ses serveurs de noms, ses adresses, son réseau, l’exploitant de ce réseau, sa maison mère et les pays de leurs sièges, avec la source, la date et le niveau de confiance de chaque couche.`,
      neMontrePas: `Il ne montre ni où se trouvent les serveurs, ni où sont stockées les données des usagers, ni si un site respecte la loi${NBSP}: une dépendance n’est pas une faute (voir `,
      lien: "la méthode",
      fin: ").",
    },
  },
  recherche: {
    libelle: "Chercher un site, un ministère, une société ou un pays",
    exemple: "impots.gouv.fr, Culture, OVH, États-Unis…",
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
    categorieEtat: "Domaine de l’État",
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
  /** The tools of a long table (chantier 6, F.5, F.6): a search of its rows and a choice of sort. */
  outilsTableau: {
    libelle: "Chercher dans le tableau",
    aide: `Cherche parmi les lignes du tableau, sans rien envoyer${NBSP}: il est tout entier sur cette page.`,
    sansScript: `Cette recherche et ce tri demandent JavaScript${NBSP}: sans lui, le tableau reste tel qu’il est écrit.`,
    trier: "Trier par",
    affiches: (n: number, total: number) =>
      `${n === 1 ? "1 ligne affichée" : `${n}${NBSP}lignes affichées`} sur${NBSP}${total}`,
    aucun: (texte: string) => `Aucune ligne ne contient «${NBSP}${texte}${NBSP}».`,
  },
} as const;

export const NAVIGATEUR_EN = {
  globe: {
    titre: "Threads from France to the countries of headquarters",
    honnetete:
      "Each thread runs from France to the country where the company that serves French government websites has its headquarters; the thicker it is, the more domains it carries.",
    lireTitre: "How to read this globe",
    lire: "When a company and its parent company are headquartered in different countries, the one farther from France is retained. The globe shows countries of headquarters, not the location of servers.",
    descriptionScene:
      "Globe: threads run from France to the countries of the companies’ retained headquarters. The list of countries follows.",
    etiquettes: "Countries of the globe",
    etiquette: (nom: string, n: string) => `${nom} · ${n} ${n === "1" ? "domain" : "domains"}`,
    survol: (nom: string, n: string, ue: string) => `${nom}: ${n} ${n === "1" ? "domain" : "domains"}, ${ue}`,
    recentrer: "Recentre",
    zoomPlus: "Zoom in",
    zoomMoins: "Zoom out",
    signeZoomPlus: "+",
    signeZoomMoins: "−",
    separateurPlaque: " · ",
    explorer: "Explore the globe",
    terminer: "Stop exploring",
    aideClavier: "Arrow keys: rotate. Plus and minus: zoom. Home: recentre. Tab, then Enter: open a country’s page.",
    aideTactile: "Swipe to rotate, pinch to zoom. Tap “Stop exploring” to resume scrolling.",
    repli: "Still image: the 3D view is not shown (data saver, modest device or older browser).",
  },
  atlas: {
    auMoins: (pourcent: string) => `At least ${pourcent}`,
    definition: (domaines: string) =>
      `of the ${domaines} French government domains whose website answers are served by a company whose headquarters, or its parent company’s, is outside the European Union. Each of these links is checked against two independent sources.`,
    probable: (pourcent: string) => `${pourcent} more probably are (a single source)`,
    mereNonTrouvee: (pourcent: string) => `Parent company not found: ${pourcent}`,
    nonDetermine: (pourcent: string) => `Undetermined: ${pourcent}`,
    collecte: (date: string) => `Collection of ${date}`,
    sousChiffres: "Alongside",
    gouvFr: (pourcent: string, domaines: string) => `.gouv.fr domains: at least ${pourcent} of ${domaines}`,
    serveursDeNoms: (pourcent: string, domaines: string) => `Name servers: at least ${pourcent} of ${domaines} domains`,
    messagerie: (pourcent: string, domaines: string) => `Email: at least ${pourcent} of ${domaines} domains`,
    tableau: "Countries of headquarters, as a table",
    tableauBase:
      "A domain counts here as soon as its site, its name servers or its email go through an operator of that country, whatever the confidence level: the same domain can therefore count for several countries. The figure at the top is narrower: it looks only at the site, and only at what is confirmed.",
    colonnes: {
      pays: "Country of headquarters",
      domaines: "French government domains",
      categorie: "European Union",
    },
    horsUE: "outside the EU",
    dansUE: "in the EU",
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
  },
  recherche: {
    libelle: "Search for a site, a ministry, a company or a country",
    exemple: "impots.gouv.fr, Culture, OVH, United States…",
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
    categorieEtat: "French government domain",
  },
  /** The field that narrows the domains of a company's page (F.5). */
  filtreListe: {
    libelle: "Search this page",
    aide: "Searches among the domains of the page shown, without sending anything: the other pages of the list are not searched.",
    sansScript: "This search needs JavaScript: without it, every domain of the page stays shown.",
    affiches: (n: number, total: number) => `${n === 1 ? "1 domain shown" : `${n} domains shown`} of ${total}`,
    aucun: (texte: string) => `No domain contains “${texte}” on this page.`,
  },
  outilsTableau: {
    libelle: "Search the table",
    aide: "Searches among the rows of the table, without sending anything: it is all on this page.",
    sansScript: "This search and this sort need JavaScript: without it, the table stays as written.",
    trier: "Sort by",
    affiches: (n: number, total: number) => `${n === 1 ? "1 row shown" : `${n} rows shown`} of ${total}`,
    aucun: (texte: string) => `No row contains “${texte}”.`,
  },
} as const;

/** The browser's sections of a language. */
export type TextesNavigateur = Pick<Dictionnaire, "globe" | "atlas" | "recherche" | "filtreListe" | "outilsTableau">;

/** The browser's sections, by language. */
export const NAVIGATEUR: Readonly<Record<Langue, TextesNavigateur>> = { fr: NAVIGATEUR_FR, en: NAVIGATEUR_EN };
