// The open data's words, apart from the dictionary (lib/i18n/fr.ts): the globe, the atlas and the search take
// the dictionary to the browser, and these words name the day's files, a sign of data (« donnees-courant ») that the
// browser's files never carry while the door is closed (scan:build). Only the server reads this module.
import { COQUE_FR } from "./navigateur-coque";

const NBSP = " ";

/** The open data's page: the day's files, their licences, the dated sources, how to check a file. */
export const donneesOuvertes = {
  titre: COQUE_FR.coque.navigation.donnees,
  description: `Les données de Sovermap se réutilisent librement${NBSP}: l’état du jour en CSV et en JSON, avec le schéma, les licences et les sommes de contrôle.`,
  chapo: "Les données de Sovermap se réutilisent librement, sauf quelques noms d’organisations signalés plus bas.",
  fichiers: "Les fichiers du jour",
  /** While the data is not published by the project's organization: no link, no account's name. */
  sansLiens: "Les liens de téléchargement ne sont pas disponibles pour le moment.",
  fichiersDate: (date: string) => `L’état publié du ${date}, remplacé chaque jour.`,
  /** « Citer Sovermap » on a day whose state is not published (a trial, a day « en préparation »): no reference to give. */
  sansReference: "La référence à écrire paraît quand l’état du jour est publié.",
  /** The reference to cite the day's files: etat.json's own, word for word (pipeline/citer.ts). */
  citer: (reference: string) => `À citer${NBSP}: «${NBSP}${reference}${NBSP}»`,
  /** The two columns of the table of the files. */
  colonnes: { contenu: "Contenu", telecharger: "Télécharger" },
  /** What each file holds: its short name, then what is really in it (pipeline/ouvertes.ts writes them). */
  noms: {
    "sovermap-domains": {
      nom: "Domaines",
      texte: "Site, serveurs de noms et courriel de chacun",
    },
    "sovermap-operators": {
      nom: "Exploitants",
      texte: `Sociétés et organismes publics${NBSP}: siège et maison mère`,
    },
    "sovermap-ministries": {
      nom: "Ministères et services",
      texte: "Nombre de domaines, dont ceux au siège retenu hors de l’Union",
    },
    "sovermap-countries": { nom: "Pays des sièges", texte: "Nombre de domaines par pays du siège retenu" },
    "datapackage.json": {
      nom: "Description des fichiers",
      texte: "Champs expliqués en français et en anglais, licence et sources",
    },
    SHA256SUMS: { nom: "Sommes de contrôle", texte: "Pour vérifier chaque fichier CSV ou JSON" },
    "donnees-courant.tar.gz": {
      nom: "État complet du jour",
      texte: "Ce que le site lit, avec le journal et l’historique",
    },
  },
  licences: "Les licences",
  licencesTexte: [
    `Les données${NBSP}: Licence Ouverte${NBSP}2.0, sauf les noms d’organisations tirés de la base du RIPE, qui restent soumis à ses conditions.`,
    `Le code${NBSP}: EUPL${NBSP}1.2.`,
    `Le titulaire des droits${NBSP}: «${NBSP}Les contributeurs de Sovermap${NBSP}».`,
  ],
  sources: "Les sources du jour",
  methode: (version: string) => `Version de la méthode${NBSP}: ${version}.`,
  /** One line per source of the day: its name, then what its file's date means. */
  nomsDesSources: {
    dila: "Annuaire des administrations (DILA)",
    "ris-ipv4": "Routes vues par le RIPE, adresses IPv4",
    "ris-ipv6": "Routes vues par le RIPE, adresses IPv6",
    "rir-ripencc": "Adresses attribuées par le RIPE NCC (Europe)",
    "rir-arin": "Adresses attribuées par l’ARIN (Amérique du Nord)",
    "rir-apnic": "Adresses attribuées par l’APNIC (Asie et Pacifique)",
    "rir-lacnic": "Adresses attribuées par le LACNIC (Amérique latine)",
    "rir-afrinic": "Adresses attribuées par l’AFRINIC (Afrique)",
    "ripe-aut-num": "Réseaux de la base du RIPE",
    "ripe-organisation": "Organisations de la base du RIPE",
    "cloudflare-ipv4": "Adresses de Cloudflare, IPv4",
    "cloudflare-ipv6": "Adresses de Cloudflare, IPv6",
    fastly: "Adresses de Fastly",
    "plages-f5": "Adresses de F5",
    "plages-imperva": "Adresses d’Imperva",
    "communes-siren": "Numéros SIREN des communes (API Découpage administratif)",
    iptoasn: "IPtoASN",
    "plages-oracle": "Plages d’adresses publiées par Oracle pour ses réseaux",
    "liste-dinum": "Liste des noms de domaine des organismes publics (DINUM)",
    "perimetre-sig": "Sites internet de l’État (Service d’information du Gouvernement)",
    "perimetre-mesr":
      "Établissements d’enseignement supérieur (ministère de l’Enseignement supérieur et de la Recherche)",
    psl: "Liste des suffixes publics (Public Suffix List)",
    secnumcloud: "Catalogue des offres qualifiées SecNumCloud (ANSSI)",
  },
  sourcesDates:
    "Voici la date du fichier lu, pour chaque source. Sauf mention contraire, c’était le plus récent publié au moment de la collecte.",
  source: {
    duJour: (date: string) => `${date}.`,
    deLaSemaine: (date: string) => `${date}, relu une fois par semaine.`,
    deLaVeille: (date: string) => `${date}, gardé d’une lecture précédente${NBSP}: le téléchargement du jour a échoué.`,
    enEchec: "aucun fichier ce jour-là\u00a0: le téléchargement a échoué.",
    autre: (date: string) => `${date}.`,
  },
  sansDate: "date inconnue",
  verifier: "Vérifier un fichier",
  verifierTexte: `Une somme de contrôle est l’empreinte d’un fichier${NBSP}: elle change dès que le fichier change. Celle de chaque fichier CSV ou JSON (SHA-256) est dans SHA256SUMS. Pour la vérifier, lancez la commande de votre système dans le dossier des fichiers téléchargés${NBSP}:`,
  commandes: {
    windows: "Get-FileHash -Algorithm SHA256 sovermap-domains.csv",
    unix: "sha256sum -c SHA256SUMS",
  },
  commandeWindows: "Commande Windows (PowerShell)",
  commandeUnix: "Commande macOS ou Linux",
  jeu: `Sovermap${NBSP}: qui héberge les sites publics français`,
  /** The attributions (docs/sources.md), each with the real date of the file the day's state was made from. */
  attributions: {
    exigees: "Les attributions exigées",
    exigeesIntro:
      "La licence ou les conditions de ces sources les exigent, avec la date de la donnée quand elles la demandent. Aucune ne veut dire que le producteur approuve Sovermap.",
    courtoisie: "Les attributions de courtoisie",
    courtoisieIntro: "Aucune licence ne les exige. Sovermap les donne par courtoisie.",
    /** « du 21 novembre 2026 », or both days for files or readings of several days. */
    periode: (debut: string, fin: string) => (debut === fin ? `du ${fin}` : `du ${debut} au ${fin}`),
    dinumArchive: (date: string) =>
      `Source${NBSP}: DINUM / Etalab, liste des noms de domaine des organismes publics, copie archivée du ${date}, https://github.com/etalab/noms-de-domaine-organismes-publics, Licence Ouverte${NBSP}2.0.`,
    dinum: (date: string) =>
      `Source${NBSP}: DINUM, liste des noms de domaine des organismes publics, version du ${date}, Licence Ouverte${NBSP}2.0.`,
    dila: (fichier: string, date: string) =>
      `Source${NBSP}: Service-Public.gouv.fr / DILA, Référentiel de l’organisation administrative de l’État, fichier ${fichier} du ${date}, https://echanges.dila.gouv.fr/OPENDATA/RefOrgaAdminEtat/FluxAnneeCourante/dila_refOrga_admin_Etat_fr_latest.zip, Licence Ouverte.`,
    sig: (date: string) =>
      `Source${NBSP}: Service d’information du Gouvernement (SIG), Observatoire de l’écosystème numérique de l’État – Sites internet, mise à jour du ${date} — Licence Ouverte${NBSP}2.0.`,
    mesr: (date: string) =>
      `Source${NBSP}: ministère de l’Enseignement supérieur, de la Recherche et de l’Espace, Principaux établissements d’enseignement supérieur, mis à jour le ${date} — Licence Ouverte.`,
    /** Card 55: when the démarches are shown (their page). */
    observatoire: (edition: string, periode: string) =>
      `Source${NBSP}: DINUM, Observatoire de la qualité des démarches en ligne, édition ${edition} (${periode}), Licence Ouverte${NBSP}2.0.`,
    sirene: (periode: string) => `Source${NBSP}: Insee, base Sirene (www.insee.fr), données lues ${periode}.`,
    ripe: (date: string) =>
      `Noms des organisations de la région du RIPE${NBSP}: RIPE Database (RIPE NCC), copie du ${date}, soumise aux RIPE Database Terms and Conditions.`,
    ue: `Codes et noms des pays${NBSP}: Office des publications de l’Union européenne, EU Vocabularies (table «${NBSP}Countries and territories${NBSP}») et Code de rédaction interinstitutionnel (annexe A6).`,
    /** Card 67: documents of the AMF, spread by the DILA; their facts serve the companies' referential (never read by the collection). */
    amf: (periode: string) =>
      `Source${NBSP}: Autorité des marchés financiers (AMF), informations réglementées et avis, diffusés en données ouvertes par la DILA (jeu «${NBSP}INFO-FINANCIERE${NBSP}» de data.gouv.fr), documents ${periode}, Licence Ouverte${NBSP}: faits relevés pour le référentiel des sociétés.`,
    /** Cards 71 to 73 and 99: the decisions and the filed accounts, each quoted beside the fact it gives. */
    decisions: (periode: string) =>
      `Décisions de l’Autorité de la concurrence, de l’Arcep et de la CNIL, et comptes publiés au Journal officiel par la DILA (Licence Ouverte), lecture ${periode}${NBSP}: faits relevés pour le référentiel des sociétés, chacun avec son document.`,
    /** Card 50: the local directory the territories come from, with the date of its state. */
    annuaire: (date: string, copie: string | null) =>
      `Source${NBSP}: Service-Public.gouv.fr / DILA, Annuaire de l’administration, base de données locales, fichier all_latest.tar.bz2 (https://lecomarquage.service-public.gouv.fr/donnees_locales_v4/all_latest.tar.bz2) dans son état du ${date}, repris dans la copie retraitée par la DINUM (Hugging Face, AgentPublic/local-administrations-directory${copie === null ? "" : `, copie du ${copie}`}), Licence Ouverte${NBSP}2.0.`,
    /** Card 52: the official communes, departments and regions. */
    cog: `Source${NBSP}: Insee, Code officiel géographique au 1er janvier 2026 (communes, départements, régions), Licence Ouverte.`,
    /** Fiche 10: the nature of a public grouping, read for the companies' referential. */
    banatic: (date: string) =>
      `Source${NBSP}: DGCL, BANATIC (base nationale sur l’intercommunalité), fichier du ${date}, Licence Ouverte${NBSP}2.0${NBSP}: nature de groupements relevée pour le référentiel des sociétés.`,
    /** Card 35: the national business register, read for the companies' referential. */
    inpi: (periode: string) =>
      `Source${NBSP}: INPI, registre national des entreprises (Licence de réutilisation des informations du registre national des entreprises), dans son état ${periode}${NBSP}: liens entre sociétés relevés pour le référentiel, chacun avec son document.`,
    /** Cards 97 and 98: the registers of companies of Australia and Japan, whose terms ask for these words. */
    asic: (periode: string) =>
      `Registre des sociétés d’Australie${NBSP}: Australian Securities and Investments Commission (ASIC), jeu «${NBSP}ASIC - Company Dataset${NBSP}» de data.gov.au, lecture ${periode}, CC${NBSP}BY${NBSP}3.0${NBSP}Australie (https://creativecommons.org/licenses/by/3.0/au/)${NBSP}; mis en forme par Sovermap.`,
    japon: (periode: string) =>
      `Numéros d’entreprise du Japon${NBSP}: Agence nationale des impôts (https://www.houjin-bangou.nta.go.jp/), lecture ${periode}${NBSP}; mis en forme par Sovermap.`,
    ueCcBy: (annee: string) =>
      `Liste des États membres et décisions d’adéquation de la Commission${NBSP}: Copyright Union européenne, ${annee}, CC${NBSP}BY${NBSP}4.0 (https://creativecommons.org/licenses/by/4.0/)${NBSP}; reprises et mises en forme par Sovermap.`,
    rir: (periode: string) =>
      `Pays d’enregistrement des AS${NBSP}: fichiers statistiques des registres Internet régionaux (RIPE NCC, ARIN, APNIC, LACNIC, AFRINIC), ${periode}.`,
    /** Card 51: the communes' SIREN numbers, by which a town hall is linked to its commune. */
    decoupage: `Rattachements${NBSP}: API Découpage administratif (geo.api.gouv.fr), DINUM.`,
    iptoasn: `IP → AS${NBSP}: IPtoASN (iptoasn.com), PDDL${NBSP}1.0.`,
    gleif: `Données LEI${NBSP}: GLEIF.`,
    /** Card 96: public domain, named by courtesy. */
    etatsUnis: `Fichiers publics de sociétés des États-Unis (domaine public)${NBSP}: registre du secrétaire d’État du Colorado, fichier fiscal du Contrôleur des comptes publics du Texas.`,
    naturalEarth: `Fond de carte${NBSP}: Natural Earth (domaine public).`,
    psl: (date: string) =>
      `Domaines enregistrés${NBSP}: Public Suffix List (publicsuffix.org), MPL${NBSP}2.0, version du ${date}.`,
    cellar: `Références des décisions de l’UE${NBSP}: Cellar, Office des publications de l’Union européenne.`,
  },
};

/**
 * The words of /llms.txt: what Sovermap is, and where an AI finds the day's whole files
 * rather than reading 41,720 pages. They name the day's files: only the server reads them, and the address answers 404
 * behind a closed door (lib/porte.ts).
 */
export const llms = {
  titre: "Sovermap",
  resume:
    "Sovermap est un instrument de mesure public. Chaque jour, par le DNS seulement, il relève qui héberge les sites de l’État et des autres organismes publics français, communes comprises. Il montre l’exploitant, sa maison mère et le pays de leurs sièges, avec le niveau de preuve de chaque fait. Des registres publics relient chaque réseau à son exploitant, et chaque exploitant à sa maison mère.",
  invitation: `Les données se réutilisent librement (Licence Ouverte${NBSP}2.0, sauf les noms d’organisations tirés de la base du RIPE, soumis à ses conditions). Plutôt que de lire les pages une à une, prenez les fichiers complets du jour${NBSP}: ils contiennent tout ce que montrent les pages, et sont refaits chaque jour.`,
  /** The day's headline figure, written from the day's data (lib/llms.ts): never by hand. */
  chiffres: "Le chiffre du jour",
  chiffre: (
    jour: string,
    auMoins: string,
    domaines: string,
    probable: string,
    nonDetermine: string,
    mereNonTrouvee: string,
  ) =>
    `Le ${jour}, au moins ${auMoins} des ${domaines}${NBSP}sites de l’État qui répondent sont servis par un exploitant dont le siège, ou celui de sa maison mère, est hors de l’Union européenne. Pour chacun, deux sources indépendantes établissent chaque étape qui mène hors de l’Union. ${probable} de plus le sont probablement (une seule source). Maison mère non trouvée${NBSP}: ${mereNonTrouvee}. Non déterminé${NBSP}: ${nonDetermine}. C’est le pays du siège, jamais l’emplacement des serveurs.`,
  citer: (reference: string) => `À citer${NBSP}: ${reference}`,
  fichiers: "Les fichiers du jour",
  reference: "La méthode et les sources",
  pages: "Les pages qui répondent",
  liens: {
    methode: ["Méthode", "la méthode, refaisable à la main"],
    sources: ["Sources et licences", "le registre des sources, avec leurs licences"],
    donnees: ["Données ouvertes", "les fichiers ouverts, leurs licences et leurs sommes de contrôle"],
    complet: ["Texte complet", "les pages de fond en un seul fichier, en français puis en anglais"],
    code: ["Code", "le code et l’historique des données"],
    anglais: ["English", "les mêmes pages en anglais (les radiographies des sites de l’État seulement)"],
    questions: [
      "Questions et glossaire",
      `qui héberge les sites de l’État, quelle part dépend d’un siège hors de l’Union européenne, «${NBSP}non déterminé${NBSP}», CLOUD Act, SecNumCloud, avec les chiffres du jour`,
    ],
    citer: ["Citer Sovermap", "la référence à écrire pour les données, le site, une page ou un chiffre"],
    atlas: ["Accueil", "le chiffre du jour, les pays des sièges et la recherche d’un domaine"],
    ministeres: ["Ministères", "les sites de chaque ministère et de chaque service de l’État, et qui les sert"],
    societes: [
      "Sociétés et organismes",
      "ceux qui servent les sites mesurés, leur maison mère et le pays de leur siège",
    ],
    territoires: ["Territoires", "les sites des régions, des départements, des communes et de leurs groupements"],
    enjeux: [
      "Les enjeux",
      "le droit, l’économie et la géopolitique autour de l’hébergement des sites publics, et ce que Sovermap n’en conclut pas",
    ],
  },
  ferme: "Sovermap n’est pas encore ouvert aux robots.",
  /** /llms-full.txt: the main pages in one text; it holds no figure of the day, and says where it is. */
  complet: {
    invitation: `Ce fichier réunit en un seul texte les pages de fond de Sovermap, en français puis en anglais${NBSP}: à propos, la méthode, les enjeux, les questions et le glossaire, comment citer, les données. Les nombres du jour n’y sont pas${NBSP}: le chiffre du jour est en tête de /llms.txt, et sur le site.`,
    langue: "Français",
    sources: "Sources",
    marqueJour: "[date de la collecte]",
    marqueNombre: "[nombre du jour]",
    marquePhrase: "[la réponse du jour, sur la page]",
    marqueReference: "[référence du jour, en tête de /llms.txt]",
  },
};
