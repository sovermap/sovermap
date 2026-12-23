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
    mesure: "Part des domaines servis hors de l’Union européenne",
    definition: `Pour chaque territoire, la part de ses domaines dont le siège retenu est hors de l’Union européenne, confirmé ou probable. Les domaines dont le siège n’est pas déterminé, ou dont le nom ne répond pas, comptent dans le total, jamais dans la part. La part est arrondie à l’unité inférieure.`,
    legende: "Légende",
    paliers: [`moins de 5${FINE}%`, `5 à 10${FINE}%`, `10 à 15${FINE}%`, `15 à 20${FINE}%`, `20${FINE}% ou plus`],
    peu: (seuil: string) => `moins de ${seuil}${NBSP}domaines${NBSP}: part trop fragile pour se comparer`,
    domaines: (n: number, texte: string) => (n === 1 ? "1 domaine" : `${texte}${NBSP}domaines`),
    chiffre: (nom: string, domaines: string, pourcent: string) =>
      `${nom}${NBSP}: ${domaines}, dont ${pourcent} hors UE, confirmés ou probables`,
    chiffrePeu: (nom: string, domaines: string) =>
      `${nom}${NBSP}: ${domaines} seulement, la part n’est pas significative`,
    chiffreSansPart: (nom: string, domaines: string) => `${nom}${NBSP}: ${domaines}`,
    partAbsente: `La part hors UE de chaque territoire arrive avec le prochain jour publié${NBSP}: la carte montre pour l’instant le nombre de domaines de chacun.`,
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
      reessayer: "Réessayer",
      nombre: (n: number) => (n === 0 ? "Aucune commune" : n === 1 ? "1 commune" : `${n}${NBSP}communes`),
      detail: (departement: string, domaines: string) => `${departement} · ${domaines}`,
    },
  },
  carte: {
    section: "La carte des territoires",
    titre: "Carte de France colorée par la part des domaines servis hors de l’Union européenne, avec ses départements",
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
    communes: (n: string) => `Ses ${n}${NBSP}communes`,
    pageRegion: "Ouvrir la page de la région",
    pageDepartement: "Ouvrir la page du département",
    colonnePart: "Hors UE (confirmé ou probable)",
    sansChiffre: "—",
  },
} as const;

export const CARTE_TERRITOIRES_EN = {
  commun: {
    mesure: "Share of domains served outside the European Union",
    definition:
      "For each territory, the share of its domains whose retained headquarters is outside the European Union, confirmed or probable. Domains whose headquarters is not determined, or whose name does not answer, count in the total, never in the share. The share is rounded down to the whole number.",
    legende: "Legend",
    paliers: ["under 5%", "5 to 10%", "10 to 15%", "15 to 20%", "20% or more"],
    peu: (seuil: string) => `fewer than ${seuil} domains: too fragile a share to compare`,
    domaines: (n: number, texte: string) => (n === 1 ? "1 domain" : `${texte} domains`),
    chiffre: (nom: string, domaines: string, pourcent: string) =>
      `${nom}: ${domaines}, ${pourcent} outside the EU, confirmed or probable`,
    chiffrePeu: (nom: string, domaines: string) => `${nom}: only ${domaines}, the share is not significant`,
    chiffreSansPart: (nom: string, domaines: string) => `${nom}: ${domaines}`,
    partAbsente:
      "The share outside the EU of each territory arrives with the next published day: for now the map shows the number of domains of each.",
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
      reessayer: "Try again",
      nombre: (n: number) => (n === 0 ? "No commune" : n === 1 ? "1 commune" : `${n} communes`),
      detail: (departement: string, domaines: string) => `${departement} · ${domaines}`,
    },
  },
  carte: {
    section: "The map of the territories",
    titre: "Map of France coloured by the share of domains served outside the European Union, with its departments",
    invite: "Choose a territory on the map or in the list to see its figures.",
    commandes: "Map controls",
    descendre: {
      departements: (n: string) => `See the departments (${n})`,
      communes: "See the communes",
    },
    zoomer: "Zoom in",
    dezoomer: "Zoom out",
    recentrer: "Recenter",
    medaillons: "Mainland France and overseas",
    metropole: "Metropolitan France",
    racine: "France",
    fil: "Territory shown",
    regions: "The regions",
    departements: "Its departments",
    communes: (n: string) => `Its ${n} communes`,
    pageRegion: "Open the region’s page",
    pageDepartement: "Open the department’s page",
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
  couleur:
    "La couleur dit la part des domaines du territoire dont le siège retenu, celui de la société ou de sa maison mère, est hors de l’Union européenne, confirmé ou probable (l’accueil, plus strict, ne compte que le confirmé).",
  // The threshold is the one of the legend and of the hatching (`SEUIL_PEU_DE_DOMAINES`): given by the page, never written twice.
  hachures: (seuil: string) =>
    `Un territoire hachuré a moins de ${seuil}${NBSP}domaines${NBSP}: sa part n’est pas donnée.`,
  usage: `Choisissez un territoire sur la carte, ou au clavier dans la liste à côté${NBSP}: ses chiffres s’affichent et la carte ne bouge pas. Un clic choisit la région${NBSP}; une fois la carte zoomée, il choisit le département. Pour descendre aux départements, puis aux communes, utilisez le bouton qui le dit. Au téléphone, deux doigts zooment la carte et, une fois zoomée, un doigt la déplace${NBSP}; «${NBSP}Recentrer${NBSP}» la remet à sa place.`,
};

export const CARTE_LIRE_EN: Dictionnaire["carteLire"] = {
  titre: "How to read this map",
  couleur:
    "The colour gives the share of the territory’s domains whose retained headquarters, the company’s or its parent company’s, is outside the European Union, confirmed or probable (the home page is stricter and counts only the confirmed ones).",
  hachures: (seuil: string) => `A hatched territory has fewer than ${seuil} domains: its share is not given.`,
  usage:
    "Choose a territory on the map, or with the keyboard in the list beside it: its figures appear and the map does not move. A click chooses the region; once the map is zoomed, it chooses the department. To go down to the departments, then to the communes, use the button that says so. On a phone, two fingers zoom the map and, once it is zoomed, one finger moves it; “Recenter” puts it back.",
};

export const CARTE_LIRE: Readonly<Record<Langue, Dictionnaire["carteLire"]>> = { fr: CARTE_LIRE_FR, en: CARTE_LIRE_EN };

/** The credit of the base map, and the title of the territories that it does not draw (`territoires` in the dictionaries). */
export const CARTE_CADRE = {
  fr: {
    fond: `Fond de carte${NBSP}: IGN, ADMIN EXPRESS COG CARTO PE, édition novembre 2026, Licence Ouverte 2.0${NBSP}; contours simplifiés par Sovermap.`,
    outreMer: "Les collectivités d’outre-mer",
  },
  en: {
    fond: "Base map: IGN, ADMIN EXPRESS COG CARTO PE, November 2026 edition, Licence Ouverte 2.0; outlines simplified by Sovermap.",
    outreMer: "Overseas collectivities",
  },
} as const;
