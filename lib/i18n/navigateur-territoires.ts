// The texts of the territories' map that run in the browser, in both languages, in a module of
// their own: only the map's components import it, so that the Atlas and the other pages never carry them. lib/i18n/fr.ts
// and lib/i18n/en.ts take these sections from here, so that each text keeps one source (tests/i18n-navigateur.test.ts).
// The whole frame of the map is drawn by the browser's components (its legend, its reading help and its credit too): said
// here once, these words are no longer in the navigation data of the 238 pages that show the map.
import type { Dictionnaire, Langue } from "./langue";

/** The narrow no-break space of French percentages (lib/i18n/format.ts). */
const FINE = String.fromCharCode(0x202f);

const NBSP = " ";

export const CARTE_TERRITOIRES_FR = {
  commun: {
    mesure: "Part des sites au siège retenu hors de l’UE",
    definition:
      "Pour chaque territoire, la part de ses sites dont le siège retenu est hors de l’Union européenne, confirmé ou probable. Un site dont le siège n’est pas connu, ou dont le nom ne répond pas, compte dans le total, jamais dans la part.",
    legende: "Légende",
    paliers: [`moins de 5${FINE}%`, `5 à 10${FINE}%`, `10 à 15${FINE}%`, `15 à 20${FINE}%`, `20${FINE}% ou plus`],
    /** The bounds written under the scale, each at the joint of two classes: the first one's start, then the four others'. */
    bornes: ["0", `5${FINE}%`, `10${FINE}%`, `15${FINE}%`, `20${FINE}% ou plus`],
    peu: (seuil: string) => `moins de ${seuil}${NBSP}sites${NBSP}: trop peu pour comparer`,
    domaines: (n: number, texte: string) => (n === 1 ? "1 site" : `${texte}${NBSP}sites`),
    chiffre: (nom: string, domaines: string, pourcent: string) =>
      `${nom}${NBSP}: ${domaines}, dont ${pourcent} hors UE, confirmés ou probables`,
    chiffrePeu: (nom: string, domaines: string) =>
      `${nom}${NBSP}: ${domaines} seulement, la part n’est pas significative`,
    chiffreSansPart: (nom: string, domaines: string) => `${nom}${NBSP}: ${domaines}`,
    /** The bubble under the pointer: the same figures on one line. */
    bulle: (nom: string, domaines: string, pourcent: string) => `${nom}${NBSP}: ${domaines}, ${pourcent} hors UE`,
    partAbsente: `La part hors UE de chaque territoire arrive avec le prochain jour publié${NBSP}: la carte montre pour l’instant le nombre de sites de chacun.`,
    horsUE: "hors UE",
    nonDetermine: "non déterminé",
    repartition: "Répartition des sites",
    categories: {
      france: "France",
      ueHorsFrance: "reste de l’Union",
      horsUE: "hors de l’Union",
      nonDetermine: "siège inconnu",
      neRepondPas: "sans réponse",
    },
    recherche: {
      libelle: "Chercher une commune",
      exemple: "Rennes, Acigné, Saint-Denis…",
      chargement: "Chargement de la liste des communes…",
      erreur: "La recherche n’a pas pu se charger. Réessayez plus tard.",
      reessayer: "Réessayer",
      nombre: (n: number) => (n === 0 ? "Aucune commune" : n === 1 ? "1 commune" : `${n}${NBSP}communes`),
      detail: (departement: string, domaines: string) => `${departement} · ${domaines}`,
    },
  },
  carte: {
    section: "La carte des territoires",
    titre:
      "Carte de France colorée par la part des sites au siège retenu hors de l’Union européenne, avec ses départements",
    invite: "Choisissez un territoire sur la carte ou dans la liste pour voir ses chiffres.",
    commandes: "Commandes de la carte",
    descendre: {
      departements: (n: string) => `Voir les départements (${n})`,
      communes: "Voir les communes",
    },
    zoomer: "Zoomer",
    dezoomer: "Dézoomer",
    recentrer: "Recentrer",
    medaillons: "Métropole et outre-mer",
    metropole: "France métropolitaine",
    racine: "France",
    fil: "Territoire affiché",
    regions: "Les régions",
    departements: "Ses départements",
    communes: (n: string) =>
      n === "1" ? `1${NBSP}commune a un site mesuré` : `${n}${NBSP}communes ont un site mesuré`,
    pageRegion: "Ouvrir la page de la région",
    pageDepartement: "Ouvrir la page du département",
    colonnePart: "Hors UE (confirmé ou probable)",
    sansChiffre: "—",
  },
} as const;

export const CARTE_TERRITOIRES_EN = {
  commun: {
    mesure: "Share of sites with a reference headquarters outside the EU",
    definition:
      "For each territory, the share of its sites whose reference headquarters is outside the European Union, confirmed or probable. A site whose headquarters is not known, or whose name does not answer, counts in the total, never in the share.",
    legende: "Legend",
    paliers: ["under 5%", "5 to 10%", "10 to 15%", "15 to 20%", "20% or more"],
    bornes: ["0", "5%", "10%", "15%", "20% or more"],
    peu: (seuil: string) => `fewer than ${seuil} sites: too few to compare`,
    domaines: (n: number, texte: string) => (n === 1 ? "1 site" : `${texte} sites`),
    chiffre: (nom: string, domaines: string, pourcent: string) =>
      `${nom}: ${domaines}, ${pourcent} outside the EU, confirmed or probable`,
    chiffrePeu: (nom: string, domaines: string) => `${nom}: only ${domaines}, the share is not significant`,
    chiffreSansPart: (nom: string, domaines: string) => `${nom}: ${domaines}`,
    bulle: (nom: string, domaines: string, pourcent: string) => `${nom}: ${domaines}, ${pourcent} outside the EU`,
    partAbsente:
      "The share outside the EU of each territory arrives with the next published day: for now the map shows the number of sites of each.",
    horsUE: "outside the EU",
    nonDetermine: "undetermined",
    repartition: "Breakdown of the sites",
    categories: {
      france: "France",
      ueHorsFrance: "rest of the EU",
      horsUE: "outside the EU",
      nonDetermine: "headquarters unknown",
      neRepondPas: "no answer",
    },
    recherche: {
      libelle: "Find a commune",
      exemple: "Rennes, Acigné, Saint-Denis…",
      chargement: "Loading the list of communes…",
      erreur: "The search could not load. Try again later.",
      reessayer: "Try again",
      nombre: (n: number) => (n === 0 ? "No commune" : n === 1 ? "1 commune" : `${n} communes`),
      detail: (departement: string, domaines: string) => `${departement} · ${domaines}`,
    },
  },
  carte: {
    section: "The map of the territories",
    titre:
      "Map of France coloured by the share of sites with a reference headquarters outside the European Union, with its départements",
    invite: "Choose a territory on the map or in the list to see its figures.",
    commandes: "Map controls",
    descendre: {
      departements: (n: string) => `See the départements (${n})`,
      communes: "See the communes",
    },
    zoomer: "Zoom in",
    dezoomer: "Zoom out",
    recentrer: "Recentre",
    medaillons: "Mainland France and overseas",
    metropole: "Metropolitan France",
    racine: "France",
    fil: "Territory shown",
    regions: "The regions",
    departements: "Its départements",
    communes: (n: string) => (n === "1" ? "1 commune has a measured site" : `${n} communes have a measured site`),
    pageRegion: "Open the region’s page",
    pageDepartement: "Open the département’s page",
    colonnePart: "Outside the EU (confirmed or probable)",
    sansChiffre: "—",
  },
} as const;

/** The map's texts, by language. */
export const CARTE_TERRITOIRES: Readonly<Record<Langue, Dictionnaire["carteTerritoires"]>> = {
  fr: CARTE_TERRITOIRES_FR,
  en: CARTE_TERRITOIRES_EN,
};

/** « How to read this map » (`carteLire` in the dictionaries). */
export const CARTE_LIRE_FR = {
  titre: "Comment lire cette carte",
  couleur: `La couleur donne la part des sites du territoire dont le siège retenu est hors de l’Union européenne, confirmé ou probable. La page d’accueil est plus stricte${NBSP}: elle ne compte que les résultats confirmés.`,
  // The threshold is the one of the legend and of the hatching (`SEUIL_PEU_DE_DOMAINES`): given by the page, never written twice.
  hachures: (seuil: string) =>
    `Un territoire hachuré a moins de ${seuil}${NBSP}sites${NBSP}: sa part n’est pas donnée.`,
  usage: `Choisissez un territoire sur la carte, ou au clavier dans la liste à côté. Ses chiffres s’affichent et la carte ne bouge pas. À la souris, un clic choisit le département${NBSP}; les régions sont dans la liste. Les boutons + et − zooment la carte, et on la déplace en la faisant glisser. Au téléphone, un appui choisit la région, ou le département une fois la carte zoomée. Deux doigts la zooment, un doigt la déplace ensuite. «${NBSP}Recentrer${NBSP}» la remet à sa place. Un bouton mène aux départements d’une région, puis aux communes.`,
};

export const CARTE_LIRE_EN: Dictionnaire["carteLire"] = {
  titre: "How to read this map",
  couleur:
    "The colour gives the share of the territory’s sites whose reference headquarters is outside the European Union, confirmed or probable. The home page is stricter: it counts confirmed results only.",
  hachures: (seuil: string) => `A hatched territory has fewer than ${seuil} sites: its share is not given.`,
  usage:
    "Choose a territory on the map, or with the keyboard in the list beside it. Its figures appear and the map does not move. With a mouse, a click chooses the département; the regions are in the list. The + and − buttons zoom the map, and dragging moves it. On a phone, a tap chooses the region, or the département once the map is zoomed. Two fingers zoom it, and one finger then moves it. “Recentre” puts it back. A button leads to the départements of a region, then to the communes.",
};

export const CARTE_LIRE: Readonly<Record<Langue, Dictionnaire["carteLire"]>> = { fr: CARTE_LIRE_FR, en: CARTE_LIRE_EN };

/** The credit of the base map, and the title of the territories that it does not draw (`territoires` in the dictionaries). */
export const CARTE_CADRE = {
  fr: {
    fond: `Fond de carte${NBSP}: IGN, ADMIN EXPRESS COG CARTO PE, édition novembre 2026, Licence Ouverte${NBSP}2.0. Contours simplifiés par Sovermap.`,
    outreMer: "Les collectivités d’outre-mer",
  },
  en: {
    fond: "Base map: IGN, ADMIN EXPRESS COG CARTO PE, November 2026 edition, Licence Ouverte 2.0. Outlines simplified by Sovermap.",
    outreMer: "Overseas collectivities",
  },
} as const;
