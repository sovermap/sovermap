// The texts of the territories' map that run in the browser (chantier 4, 04/12/2026), in both languages, in a module of
// their own: only the map's components import it, so that the Atlas and the other pages never carry them. lib/i18n/fr.ts
// and lib/i18n/en.ts take this section from here, so that each text keeps one source (tests/i18n-navigateur.test.ts).
// The reading help under the map (`carteLire`) is shown by the server alone: it is in the dictionaries.
import type { Dictionnaire, Langue } from "./langue";

/** The narrow no-break space of French percentages (lib/i18n/format.ts). */
const FINE = String.fromCharCode(0x202f);

const NBSP = " ";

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
    colonnePart: "Outside the EU (confirmed or probable)",
    sansChiffre: "—",
  },
} as const;

/** The map's texts, by language. */
export const CARTE_TERRITOIRES: Readonly<Record<Langue, Dictionnaire["carteTerritoires"]>> = {
  fr: CARTE_TERRITOIRES_FR,
  en: CARTE_TERRITOIRES_EN,
};
