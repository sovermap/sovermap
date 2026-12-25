// The texts that the components running in the browser show (the globe, the Atlas's panel, the
// search), in both languages, in a module of their own: the browser gets these three sections alone, never both whole
// dictionaries (about 74 KB of source). The territories' map and the tools of the long lists have their own modules for
// the same reason: navigateur-territoires.ts, navigateur-listes.ts. lib/i18n/fr.ts and lib/i18n/en.ts take these sections
// from here, in their own place, so that each text keeps one source and tests/i18n-parite.test.ts still compares them.
import type { Dictionnaire, Langue } from "./langue";

const NBSP = " ";

export const NAVIGATEUR_FR = {
  globe: {
    titre: "Les fils de la France vers les pays des sièges",
    honnetete:
      "Chaque fil va vers le pays du siège d’un exploitant ou de sa maison mère. Plus il est épais, plus il compte de domaines : site, serveurs de noms ou courriel.",
    lireTitre: "Comment lire ce globe",
    lire: `L’exploitant et sa maison mère n’ont pas toujours leur siège dans le même pays. Sovermap retient alors le plus lointain, dans cet ordre${NBSP}: France, reste de l’Union européenne, reste de l’Europe, reste du monde. Le globe montre ces pays, jamais l’emplacement des serveurs. L’Union européenne y est plus claire.`,
    descriptionScene: `Globe${NBSP}: des fils partent de la France vers les pays des sièges retenus des exploitants. La liste des pays suit.`,
    etiquettes: "Les pays du globe",
    etiquette: (nom: string, n: string) => `${nom}${NBSP}· ${n}${NBSP}${n === "1" ? "domaine" : "domaines"}`,
    unite: (n: string) => (n === "1" ? "domaine" : "domaines"),
    survol: (nom: string, n: string, ue: string) =>
      `${nom}${NBSP}: ${n}${NBSP}${n === "1" ? "domaine" : "domaines"}, ${ue}`,
    recentrer: "Recentrer",
    zoomPlus: "Zoom avant",
    zoomMoins: "Zoom arrière",
    /** What the zoom buttons show (their names are above). */
    signeZoomPlus: "+",
    signeZoomMoins: "−",
    aideClavier: `Flèches${NBSP}: tourner. Plus et moins${NBSP}: zoomer. Début${NBSP}: recentrer. Tabulation, puis Entrée${NBSP}: ouvrir la page d’un pays.`,
    repli: `Image fixe${NBSP}: la 3D n’est pas affichée ici.`,
  },
  atlas: {
    auMoins: (pourcent: string) => `Au moins ${pourcent}`,
    definition: (domaines: string) =>
      `des ${domaines}${NBSP}sites de l’État qui répondent sont servis par un exploitant dont le siège, ou celui de sa maison mère, est hors de l’Union européenne. Pour chacun, deux sources indépendantes le confirment.`,
    probable: (pourcent: string) => `${pourcent} de plus le sont probablement (une seule source)`,
    mereNonTrouvee: (pourcent: string) => `Maison mère non trouvée${NBSP}: ${pourcent}`,
    nonDetermine: (pourcent: string) => `Non déterminé${NBSP}: ${pourcent}`,
    collecte: (date: string) => `Collecte du ${date}`,
    tableau: "Les pays des sièges, en tableau",
    /** What the table's numbers count, above it: wider than the headline figure, which it must not be read as. */
    tableauBase: `Un domaine compte ici dès que son site, ses serveurs de noms ou son courriel passent par un exploitant dont le siège retenu est dans ce pays. Ce siège est le plus lointain des deux${NBSP}: celui de l’exploitant ou celui de sa maison mère. Un domaine peut donc compter pour plusieurs pays. Un exploitant dont la maison mère n’est pas trouvée n’est rangé dans aucun pays, même si son propre siège est connu. Sa maison mère pourrait être ailleurs. Les résultats confirmés et probables sont réunis. Le chiffre du haut est plus strict${NBSP}: il ne compte que les sites, et seulement les résultats confirmés.`,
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
      montre: `Pour chaque site de la liste, Sovermap montre qui le sert${NBSP}: son réseau, l’exploitant de ce réseau, sa maison mère et les pays de leurs sièges. Il montre aussi ses serveurs de noms et son courriel. Chaque fait a sa source et, selon le cas, sa date ou son niveau de preuve.`,
      neMontrePas:
        "Il ne montre pas où sont les serveurs, ni où sont gardées les données des usagers, ni si un site respecte la loi. Une dépendance n’est pas une faute (voir ",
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
      constitutionnelle: "Autorité constitutionnelle",
      syndicatMixte: "Syndicat mixte",
      syndicatIntercommunal: "Syndicat intercommunal",
      intercommunalite: "Intercommunalité",
      commune: "Commune",
      departement: "Département",
      collectivite: "Collectivité territoriale",
      regie: "Régie locale",
      groupementSante: "Groupement de santé",
      retraite: "Organisme de retraite",
      association: "Association",
      fondation: "Fondation",
      entrepriseEtat: "Entreprise d’État",
      institutionUE: "Institution de l’Union européenne",
      internationale: "Organisation internationale",
    },
    categorieEtat: "Domaine de l’État",
  },
} as const;

export const NAVIGATEUR_EN = {
  globe: {
    titre: "Threads from France to the countries of headquarters",
    honnetete:
      "Each line runs to the country where an operator or its parent company is headquartered. The thicker it is, the more domains it counts: website, name servers or email.",
    lireTitre: "How to read this globe",
    lire: "An operator and its parent company are not always headquartered in the same country. Sovermap then keeps the farther one, in this order: France, the rest of the European Union, the rest of Europe, the rest of the world. The globe shows these countries, never the location of the servers. The European Union is lighter on it.",
    descriptionScene:
      "Globe: threads run from France to the countries of the operators’ reference headquarters. The list of countries follows.",
    etiquettes: "Countries of the globe",
    etiquette: (nom: string, n: string) => `${nom} · ${n} ${n === "1" ? "domain" : "domains"}`,
    unite: (n: string) => (n === "1" ? "domain" : "domains"),
    survol: (nom: string, n: string, ue: string) => `${nom}: ${n} ${n === "1" ? "domain" : "domains"}, ${ue}`,
    recentrer: "Recentre",
    zoomPlus: "Zoom in",
    zoomMoins: "Zoom out",
    signeZoomPlus: "+",
    signeZoomMoins: "−",
    aideClavier: "Arrow keys: rotate. Plus and minus: zoom. Home: recentre. Tab, then Enter: open a country’s page.",
    repli: "Still image: the 3D view is not shown here.",
  },
  atlas: {
    auMoins: (pourcent: string) => `At least ${pourcent}`,
    definition: (domaines: string) =>
      `of the ${domaines} French government sites that answer are served by an operator headquartered outside the European Union, or whose parent company is. For each, two independent sources confirm it.`,
    probable: (pourcent: string) => `A further ${pourcent} probably are (a single source)`,
    mereNonTrouvee: (pourcent: string) => `Parent company not found: ${pourcent}`,
    nonDetermine: (pourcent: string) => `Undetermined: ${pourcent}`,
    collecte: (date: string) => `Collection of ${date}`,
    tableau: "Countries of headquarters, as a table",
    tableauBase:
      "A French government domain counts here if its site, its name servers or its email use an operator whose reference headquarters is in that country. That is the farther from France of two: the operator’s or its parent company’s. A domain can therefore count for several countries. An operator whose parent company has not been found is placed in no country, even if its own headquarters is known. Its parent company could be elsewhere. Confirmed and probable results are counted together. The figure at the top is stricter: it counts websites only, and confirmed results only.",
    colonnes: {
      pays: "Country of headquarters",
      domaines: "Domains",
      categorie: "European Union",
    },
    horsUE: "outside the EU",
    dansUE: "in the EU",
    /** What the site shows and does not show (spec EX-25), in short; the whole text is the Method's first section. */
    limites: {
      titre: "What Sovermap shows, and what it does not show",
      montre:
        "For each site on the list, Sovermap shows who serves it: its network, the operator of that network, its parent company and the countries of their headquarters. It also shows its name servers and its email. Each fact has its source and, where it applies, its date or its level of proof.",
      neMontrePas:
        "It does not show where the servers are, where users’ data is kept, or whether a site complies with the law. A dependency is not a fault (see ",
      lien: "the method",
      fin: ").",
    },
  },
  recherche: {
    libelle: "Search for a site, a ministry, a company or a country",
    exemple: "impots.gouv.fr, Culture, OVH, United States…",
    erreur: "The search could not load. Try again later.",
    nombre: (n: number) => (n === 0 ? "No results" : n === 1 ? "1 result" : `${n} results`),
    categories: { d: "Domain", s: "Operator", m: "Ministry or government office", p: "Country of headquarters" },
    /** An operator that is a public body: its nature, never “Operator” alone (D.3, correction 1). */
    natures: {
      administration: "Government body",
      gip: "Public consortium (GIP)",
      etablissement: "Public body",
      securiteSociale: "Social security body",
      constitutionnelle: "Constitutional body",
      syndicatMixte: "Joint public body",
      syndicatIntercommunal: "Joint body of communes",
      intercommunalite: "Group of communes",
      commune: "Commune",
      departement: "Department",
      collectivite: "Territorial authority",
      regie: "Local public service",
      groupementSante: "Health consortium",
      retraite: "Pension body",
      association: "Non-profit association",
      fondation: "Foundation",
      entrepriseEtat: "State-owned company",
      institutionUE: "Institution of the European Union",
      internationale: "International organisation",
    },
    categorieEtat: "French government domain",
  },
} as const;

/** The browser's sections of a language. */
export type TextesNavigateur = Pick<Dictionnaire, "globe" | "atlas" | "recherche">;

/** The browser's sections, by language. */
export const NAVIGATEUR: Readonly<Record<Langue, TextesNavigateur>> = { fr: NAVIGATEUR_FR, en: NAVIGATEUR_EN };
