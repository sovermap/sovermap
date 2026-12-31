// The open data's words in English: lib/i18n/fr-donnees.ts, key for key and in the same order. Apart from the
// dictionary: these words name the day's files, a sign of data (« donnees-courant ») that the browser's files never
// carry while the door is closed (scan:build). Only the server reads this module. English typography: no space before
// « : ; ! ? »; a non-breaking space keeps a licence or a standard with its version (Licence Ouverte 2.0, CC BY 4.0).
// The official names of French sources stay in French, as in lib/i18n/en.ts. Typed by the French words' own shape.
import type * as Francais from "./fr-donnees";
import { COQUE_EN } from "./navigateur-coque";

const NBSP = " ";

/** The open data's page: the day's files, their licences, the dated sources, how to check a file. */
export const donneesOuvertes: typeof Francais.donneesOuvertes = {
  titre: COQUE_EN.coque.navigation.donnees,
  description:
    "Sovermap’s data is free to reuse: the day’s data in CSV and JSON, with the schema, the licences and the checksums.",
  chapo: "Sovermap’s data is free to reuse, except for a few organisation names listed further down.",
  fichiers: "The day’s files",
  /** While the data is not published by the project's organization: no link, no account's name. */
  sansLiens: "The download links are not available at the moment.",
  fichiersDate: (date: string) => `The data published on ${date}, replaced every day.`,
  /** The reference to cite the day's files: etat.json's own, word for word, in French (pipeline/citer.ts). */
  sansReference: "The reference to copy appears once the day’s data is published.",
  citer: (reference: string) => `To cite: “${reference}”`,
  colonnes: { contenu: "Content", telecharger: "Download" },
  noms: {
    "sovermap-domains": { nom: "Domains", texte: "Website, name servers and email of each one" },
    "sovermap-operators": {
      nom: "Operators",
      texte: "Companies and public bodies: headquarters and parent company",
    },
    "sovermap-ministries": {
      nom: "Ministries and offices",
      texte: "Number of domains, including those with reference headquarters outside the EU",
    },
    "sovermap-countries": { nom: "Countries", texte: "Number of domains by country of reference headquarters" },
    "datapackage.json": {
      nom: "About the files",
      texte: "Fields explained in French and English, licence and sources",
    },
    SHA256SUMS: { nom: "Checksums", texte: "To check each CSV or JSON file" },
    "donnees-courant.tar.gz": {
      nom: "The day’s full data",
      texte: "What the site reads, with the change log and the history",
    },
  },
  licences: "The licences",
  licencesTexte: [
    `The data: Licence Ouverte${NBSP}2.0, except the names of organisations drawn from the RIPE Database, which remain subject to its terms.`,
    `The code: EUPL${NBSP}1.2.`,
    "The rights holder: “Les contributeurs de Sovermap” (the Sovermap contributors).",
  ],
  sources: "The day’s sources",
  methode: (version: string) => `Version of the method: ${version}.`,
  nomsDesSources: {
    dila: "French government directory (DILA)",
    "ris-ipv4": "Routes seen by RIPE, IPv4 addresses",
    "ris-ipv6": "Routes seen by RIPE, IPv6 addresses",
    "rir-ripencc": "Addresses allocated by the RIPE NCC (Europe)",
    "rir-arin": "Addresses allocated by ARIN (North America)",
    "rir-apnic": "Addresses allocated by APNIC (Asia and the Pacific)",
    "rir-lacnic": "Addresses allocated by LACNIC (Latin America)",
    "rir-afrinic": "Addresses allocated by AFRINIC (Africa)",
    "ripe-aut-num": "Networks in the RIPE Database",
    "ripe-organisation": "Organisations in the RIPE Database",
    "cloudflare-ipv4": "Cloudflare’s addresses, IPv4",
    "cloudflare-ipv6": "Cloudflare’s addresses, IPv6",
    fastly: "Fastly’s addresses",
    "plages-f5": "F5’s addresses",
    "plages-imperva": "Imperva’s addresses",
    "communes-siren": "Communes’ SIREN numbers (API Découpage administratif)",
    iptoasn: "IPtoASN",
    "plages-oracle": "Address ranges Oracle publishes for its own networks",
    "liste-dinum": "List of public bodies’ domain names (DINUM)",
    "perimetre-sig": "French government websites (Government Information Service)",
    "perimetre-mesr": "Higher education institutions (Ministry of Higher Education and Research)",
    psl: "Public Suffix List",
    secnumcloud: "Catalogue of SecNumCloud-qualified services (ANSSI)",
  },
  sourcesDates:
    "Here is the date of the file read, for each source. Unless noted, it was the latest published at the time of the collection.",
  source: {
    duJour: (date: string) => `${date}.`,
    deLaSemaine: (date: string) => `${date}, read once a week.`,
    deLaVeille: (date: string) => `${date}, kept from an earlier reading: the day’s download failed.`,
    enEchec: "no file that day: the download failed.",
    autre: (date: string) => `${date}.`,
  },
  sansDate: "date unknown",
  verifier: "Check a file",
  verifierTexte:
    "A checksum is a file’s fingerprint: it changes as soon as the file does. The checksum of each CSV or JSON file (SHA-256) is in SHA256SUMS. To check it, run the command for your system in the folder of the downloaded files:",
  commandes: {
    windows: "Get-FileHash -Algorithm SHA256 sovermap-domains.csv",
    unix: "sha256sum -c SHA256SUMS",
  },
  commandeWindows: "Windows command (PowerShell)",
  commandeUnix: "macOS or Linux command",
  jeu: "Sovermap: who hosts French public websites",
  /** The attributions (docs/sources.md), each with the real date of the file the day's state was made from. */
  attributions: {
    exigees: "The required attributions",
    exigeesIntro:
      "The licence or terms of these sources require them, with the date of the data where they ask for it. None of them means that the producer endorses Sovermap.",
    courtoisie: "The courtesy attributions",
    courtoisieIntro: "No licence requires them. Sovermap gives them as a courtesy.",
    /** « on 21 November 2026 », or « from 20 November 2026 to 21 November 2026 » for files or readings of several days. */
    periode: (debut: string, fin: string) => (debut === fin ? `on ${fin}` : `from ${debut} to ${fin}`),
    dinumArchive: (date: string) =>
      `Source: DINUM / Etalab, list of domain names of public bodies, archived copy dated ${date}, https://github.com/etalab/noms-de-domaine-organismes-publics, Licence Ouverte${NBSP}2.0.`,
    dinum: (date: string) =>
      `Source: DINUM, list of domain names of public bodies, version dated ${date}, Licence Ouverte${NBSP}2.0.`,
    dila: (fichier: string, date: string) =>
      `Source: Service-Public.gouv.fr / DILA, Référentiel de l’organisation administrative de l’État, file ${fichier} dated ${date}, https://echanges.dila.gouv.fr/OPENDATA/RefOrgaAdminEtat/FluxAnneeCourante/dila_refOrga_admin_Etat_fr_latest.zip, Licence Ouverte.`,
    sig: (date: string) =>
      `Source: Service d’information du Gouvernement (SIG), Observatoire de l’écosystème numérique de l’État – Sites internet, update of ${date} — Licence Ouverte${NBSP}2.0.`,
    mesr: (date: string) =>
      `Source: ministère de l’Enseignement supérieur, de la Recherche et de l’Espace (the French ministry for higher education, research and space), Main higher education institutions, updated on ${date} — Licence Ouverte.`,
    /** Card 55: when the démarches are shown (their page). */
    observatoire: (edition: string, periode: string) =>
      `Source: DINUM, Observatoire de la qualité des démarches en ligne, edition ${edition} (${periode}), Licence Ouverte${NBSP}2.0.`,
    sirene: (periode: string) => `Source: Insee, Sirene database (www.insee.fr), data read ${periode}.`,
    ripe: (date: string) =>
      `Names of the organisations of the RIPE region: RIPE Database (RIPE${NBSP}NCC), copy dated ${date}, subject to the RIPE Database Terms and Conditions.`,
    ue: `Codes and names of the countries: Publications Office of the European Union, EU Vocabularies (table “Countries and territories”) and Interinstitutional Style Guide (annex A6).`,
    amf: (periode: string) =>
      `Source: Autorité des marchés financiers (AMF), regulated information and notices, published as open data by the DILA (dataset “INFO-FINANCIERE” on data.gouv.fr), documents ${periode}, Licence Ouverte (the French Open Licence): facts noted for the companies’ reference table.`,
    decisions: (periode: string) =>
      `Decisions of the Autorité de la concurrence, of the Arcep and of the CNIL, and accounts published in the Journal officiel by the DILA (Licence Ouverte), read ${periode}: facts noted for the companies’ reference table, each with its document.`,
    annuaire: (date: string, copie: string | null) =>
      `Source: Service-Public.gouv.fr / DILA, Annuaire de l’administration, local database, file all_latest.tar.bz2 (https://lecomarquage.service-public.gouv.fr/donnees_locales_v4/all_latest.tar.bz2) as of ${date}, taken from the copy processed by the DINUM (Hugging Face, AgentPublic/local-administrations-directory${copie === null ? "" : `, copy of ${copie}`}), Licence Ouverte${NBSP}2.0.`,
    cog: `Source: Insee, Code officiel géographique as of 1 January 2026 (communes, départements, regions), Licence Ouverte.`,
    banatic: (date: string) =>
      `Source: DGCL, BANATIC (national database of inter-municipal bodies), file of ${date}, Licence Ouverte${NBSP}2.0 (the French Open Licence): the nature of public bodies noted for the companies’ reference table.`,
    inpi: (periode: string) =>
      `Source: INPI, French national business register (register information reuse licence), as read ${periode}: links between companies noted for the companies’ reference table, each with its document.`,
    asic: (periode: string) =>
      `Australian company register: Australian Securities and Investments Commission (ASIC), dataset “ASIC - Company Dataset” on data.gov.au, read ${periode}, CC${NBSP}BY${NBSP}3.0${NBSP}Australia (https://creativecommons.org/licenses/by/3.0/au/); formatted by Sovermap.`,
    japon: (periode: string) =>
      `Japanese corporate numbers: National Tax Agency (https://www.houjin-bangou.nta.go.jp/), pages read ${periode}; formatted by Sovermap.`,
    ueCcBy: (annee: string) =>
      `List of the Member States and the Commission’s adequacy decisions: Copyright European Union, ${annee}, CC${NBSP}BY${NBSP}4.0 (https://creativecommons.org/licenses/by/4.0/); reused and formatted by Sovermap.`,
    rir: (periode: string) =>
      `Countries of registration of the ASes: statistics files of the Regional Internet Registries (RIPE${NBSP}NCC, ARIN, APNIC, LACNIC, AFRINIC), ${periode}.`,
    decoupage: "Commune links: API Découpage administratif (geo.api.gouv.fr), DINUM.",
    iptoasn: `IP → AS: IPtoASN (iptoasn.com), PDDL${NBSP}1.0.`,
    gleif: `LEI data: GLEIF.`,
    etatsUnis:
      "Public files on companies in the United States (public domain): register of the Colorado Secretary of State, tax file of the Texas Comptroller of Public Accounts.",
    naturalEarth: "Base map: Natural Earth (public domain).",
    psl: (date: string) =>
      `Registered domains: Public Suffix List (publicsuffix.org), MPL${NBSP}2.0, version dated ${date}.`,
    cellar: "References of the EU’s decisions: Cellar, Publications Office of the European Union.",
  },
};

/**
 * The words of /llms.txt in English: what Sovermap is, and where an AI finds the day's whole
 * files rather than reading 41,720 pages. They name the day's files: only the server reads them, and the address
 * answers 404 behind a closed door (lib/porte.ts).
 */
export const llms: typeof Francais.llms = {
  titre: "Sovermap",
  resume:
    "Sovermap is a public measuring instrument. Every day, through the DNS alone, it records who hosts the websites of the French state and of other French public bodies, communes included. It shows the operator, its parent company and the country of their headquarters, with the level of proof of each fact. Public registers link each network to its operator, and each operator to its parent company.",
  invitation: `The data may be reused freely (Licence Ouverte${NBSP}2.0, except the names of organisations drawn from the RIPE Database, subject to its terms). Rather than reading the pages one by one, take the day’s complete files: they hold everything the pages show, and are made again every day.`,
  chiffres: "The day’s headline figure",
  chiffre: (
    jour: string,
    auMoins: string,
    domaines: string,
    probable: string,
    nonDetermine: string,
    mereNonTrouvee: string,
  ) =>
    `On ${jour}, at least ${auMoins} of the ${domaines} French government sites that answered were served by an operator headquartered outside the European Union, or whose parent company is. For each, two independent sources establish every step that leads outside the Union. A further ${probable} probably are (a single source). Parent company not found: ${mereNonTrouvee}. Undetermined: ${nonDetermine}. This is the country of the headquarters, never the location of the servers.`,
  citer: (reference: string) => `To cite: ${reference}`,
  fichiers: "The day’s files",
  reference: "The method and the sources",
  pages: "The pages that answer",
  liens: {
    methode: ["Method", "the method, which anyone can redo by hand"],
    sources: ["Sources and licences", "the register of the sources, with their licences"],
    donnees: ["Open data", "the open files, their licences and their checksums"],
    complet: ["Full text", "the main pages in a single file, in French then in English"],
    code: ["Code", "the code and the history of the data"],
    anglais: ["English", "the same pages in English (the hosting profiles of French government sites only)"],
    questions: [
      "Questions and glossary",
      "who hosts French government websites, what share depends on a headquarters outside the EU, “undetermined”, the CLOUD Act, SecNumCloud, with the day’s figures",
    ],
    citer: ["Cite Sovermap", "the reference to write for the data, the site, a page or a figure"],
    atlas: ["Home", "the day’s headline figure, the countries of the headquarters and the search for a domain"],
    ministeres: ["Ministries", "the sites of each ministry and government office, and who serves them"],
    societes: [
      "Companies and public bodies",
      "those that serve the measured sites, their parent company and the country of their headquarters",
    ],
    territoires: ["Territories", "the sites of the regions, départements, communes and groups of communes"],
    enjeux: [
      "What is at stake",
      "the law, the economy and geopolitics around the hosting of public sites, and what Sovermap does not conclude from it",
    ],
  },
  ferme: "Sovermap is not yet open to robots.",
  complet: {
    invitation:
      "This file gathers the main pages of Sovermap in a single text, in French and then in English: about, the method, what is at stake, the questions and the glossary, how to cite, the data. The day’s numbers are not in it: the day’s headline figure is at the head of /llms.txt, and on the site.",
    langue: "English",
    sources: "Sources",
    marqueJour: "[collection date]",
    marqueNombre: "[the day’s number]",
    marquePhrase: "[the day’s answer, on the page]",
    marqueReference: "[the day’s reference, at the head of /llms.txt]",
  },
};
