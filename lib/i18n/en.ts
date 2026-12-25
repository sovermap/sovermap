// English dictionary: lib/i18n/fr.ts key for key, in the same order; the one source of
// every English text shown or read aloud by the site, metadata included. No text is written in a component:
// `npm run lint:design` refuses it (DESIGN.md §9). British English. English typography: no space before : ; ! ? or %,
// curly quotes “ ” with no inner space; a non-breaking space still keeps a time with its zone and a number with its unit
// symbol, and compound names are never split (DESIGN.md §6). « l’État » is “the French state”, without a capital, or
// “French government” before a noun. Its shape is checked
// against the French one (Dictionnaire, lib/i18n/langue.ts) and by tests/i18n-parite.test.ts: the same keys, in the
// same order, with the same parameters.
import { abrege } from "./format";
import type { Dictionnaire } from "./langue";
import { dansLePays } from "./lieux";
import { NAVIGATEUR_EN } from "./navigateur";
import { LISTES_EN } from "./navigateur-listes";
import { COQUE_EN, NOMS_COURTS } from "./navigateur-coque";
import { ENTETE_EN } from "./navigateur-entete";
import { MORCEAUX_EN } from "./navigateur-morceaux";
import { CARTE_CADRE, CARTE_LIRE_EN, CARTE_TERRITOIRES_EN } from "./navigateur-territoires";
import { REPONSES_EN } from "./reponses";

const NBSP = " ";

export const en = {
  site: {
    name: "Sovermap",
    question: "Who hosts the French state?",
    titreAccueil: "Sovermap — Who hosts the French state?",
    description: ENTETE_EN.description,
    definition:
      "Sovermap is a public measuring instrument. Every day, through the DNS alone, it records who hosts the websites of the French state and of other French public bodies, communes included. It shows the operator, its parent company and the country of their headquarters, with the level of proof of each fact.",
  },
  meta: {
    /** The title of a page, followed by the name of the site. */
    titre: ENTETE_EN.titre,
    accueil: ENTETE_EN.accueil,
    /** The title of the tab and of the search results for the pages whose name alone says too little (as in French). */
    titresDePages: {
      "/ministeres": "Ministries: who hosts their websites?",
      "/societes": "Companies and public bodies: who serves what?",
      "/territoires": "Territories: who hosts their public websites?",
      "/demarches": "Government online services: who hosts them?",
      "/journal": "Hosting change log of French public websites",
      "/donnees": "Open data: who hosts French public websites",
      "/qualite": "Data quality: the day’s checks",
      "/methode": "Method: measuring who hosts a public website",
      "/pourquoi-ca-compte": "What is at stake: where a host is headquartered",
      "/questions-frequentes": "Questions and glossary: French government hosting",
      "/sources": "Sources and licences: where the data comes from",
    } as Readonly<Record<string, string>>,
  },
  coque: COQUE_EN.coque,
  attente: {
    title: "In preparation",
    lead: "Every day, Sovermap will measure the hosting of French public websites, layer by layer, with its sources and its method.",
    status: "The site is not open yet. No data is published for now.",
    /** The text alternative of the waiting page's share image (public/partage.png). */
    partage: "Sovermap · Who hosts the French state? The site is in preparation.",
  },
  /**
   * The share images of the full site (D.7, proposal A « la question »: public/partage/<type>.png, drawn by
   * scripts/design/partage.ts), one per kind of page: its kind, its question, one sentence; and their text alternative.
   */
  partage: {
    accueil: {
      ...ENTETE_EN.partage.accueil,
      phrase:
        "For each public website measured: the operator that serves it, its parent company and the countries of their headquarters, day after day.",
    },
    radiographie: {
      ...ENTETE_EN.partage.radiographie,
      phrase:
        "From the site’s name to the country where its operator is headquartered, layer by layer, each with its source.",
    },
    ministere: {
      ...ENTETE_EN.partage.ministere,
      phrase: "A ministry’s sites: the operator of each, its parent company and the countries of their headquarters.",
    },
    societe: {
      ...ENTETE_EN.partage.societe,
      phrase:
        "The domains it serves, its chain of ownership up to the parent company, and the country of its headquarters.",
    },
    pays: {
      ...ENTETE_EN.partage.pays,
      phrase: "The country of the headquarters, never the location of the servers.",
    },
    alt: ENTETE_EN.alt,
  },
  /** The text pages (part E): their shared words. Each page's own words: lib/i18n/fr-textes.ts. */
  textes: {
    /** On the map of the site, in French: its Radiographies are the ones that the index keeps. */
    autresSites: "Other French government sites:",
    sources: "Sources",
    /** The contents of a long text page (F.9): the title of the list above its sections' titles. */
    sommaire: "Contents",
    revision: (date: string) => `Last updated: ${date}.`,
  },
  footer: COQUE_EN.footer,
  notFound: COQUE_EN.notFound,
  /** “Cite this page”: the page's title, the date of its data and its address, as plain text. */
  citer: MORCEAUX_EN.citer,
  globe: NAVIGATEUR_EN.globe,
  /** Every page of the full site. */
  fraicheur: {
    derniereCollecte: (date: string) => `Last collection: ${date}`,
    dateHeure: (date: string, heure: string) => `${date}, ${heure}${NBSP}UTC`,
    enRetard: "Data overdue",
    retard: "No collection for more than 36 hours.",
  },
  /** The Quality page (D.2, EX-16): what the day's collection measured and how it was checked. */
  qualite: {
    titre: COQUE_EN.coque.navigation.qualite,
    description:
      "What the day’s collection measured, what did not answer, the checks passed before publication and the age of each source.",
    nonPublie: "not published",
    /** The day of the collection and the day it was published, most often the same. */
    entete: (date: string, publiee: string) =>
      date === publiee
        ? `The collection of ${date} was published the same day.`
        : `The collection of ${date} was published on ${publiee}.`,
    /** After the sentence above: for how many days in a row. */
    jours: (n: number, texte: string) =>
      n === 1 ? "This is the first day published." : `That makes ${texte} days published in a row.`,
    sections: {
      collecte: "Collection",
      echecs: "Failures",
      gardeFous: "Safeguards",
      sources: "Sources",
    },
    collecte: {
      methode: "Method",
    },
    couverture: {
      noms: "Names queried",
      domaines: "Domains",
      dontEtat: "including French government domains, with or without a website",
    },
    echecs: {
      noms: "Failed names",
      parCode: "By code",
      codes: {
        SERVFAIL: "The name server could not answer",
        TIMEOUT: "No answer in the time allowed",
        REFUSED: "The server refused to answer",
        ERREUR: "Error during the measurement",
        ZONE_MUETTE: "The zone had stopped answering, so Sovermap stopped asking",
        SOUS_ZONE_MUETTE: "Part of the zone had stopped answering, so Sovermap stopped asking",
      } as Readonly<Record<string, string>>,
      autreCode: "Another cause",
      pannes: "Domains with a confirmed outage",
    },
    controles: {
      temoins: "Control resolvers (Quad9 and Cloudflare)",
      concordants: "in agreement",
      discordants: "in disagreement",
    },
    sources: {
      source: "Source",
      date: "Date",
      etat: "Status",
      etats: {
        "du jour": "downloaded for this collection",
        "de la semaine": "this week",
        "de la veille": "from the day before",
        "en échec": "failed",
      } as Readonly<Record<string, string>>,
      /** The age of a source kept as a dated copy, not downloaded again that day (calculated at the build). */
      age: (jours: number) =>
        jours === 0 ? "today’s copy" : jours === 1 ? "yesterday’s copy" : `dated copy, ${jours}${NBSP}days old`,
      /** What the status column says of a copy the site holds with its date (the lists and files it is made from). */
      copieEtat: "dated copy",
    },
    /** The guards of the day's collection and their limits (proposals B and C). */
    gardeFous: {
      echecs: "Failures not confirmed by the control resolver",
      pannes: "Domains with a confirmed outage",
      fraicheur: "Age of the last collection",
      heures: (h: string, min: string) => (min === "00" ? `${h}${NBSP}h` : `${h}${NBSP}h${NBSP}${min}${NBSP}min`),
      limite: (s: string) => `limit: ${s}`,
      tenu: "within the limit",
      depasse: "beyond the limit",
      lecture: (libelle: string, valeur: string, limite: string) => `${libelle}: ${valeur}, ${limite}.`,
      colonnes: { controle: "Check", valeur: "Value", limite: "Limit", resultat: "Result" },
    },
  },
  /** The Radiographie of a domain (D.2; spec R2, R3, R5): its layers, from the site to the country of a seat. */
  reponses: REPONSES_EN,
  radiographie: {
    titre: (domaine: string) => `${domaine}: who hosts this site?`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show. */
    ongletPage: (domaine: string) => [`${domaine}: who hosts this site?`, domaine] as const,
    description: (domaine: string) =>
      `Who hosts ${domaine}? Its network, its operator, the parent company and where they are headquartered. Each fact has its source.`,
    surtitre: "Hosting profile",
    /** What “hosted by” means, and what the page does not say (spec EX-25), under its answer. */
    limites:
      "“Hosted by” or “delivered by” means that the site’s address leads to this operator’s network. This page does not say where the servers are, where users’ data is kept, or whether the site complies with the law. See ",
    limitesLien: "what Sovermap shows, and what it does not show",
    limitesFin: ".",
    indisponible: "This domain’s data could not be read. Try again later.",
    modes: { libelle: "Display", simple: "Simple", expert: "Expert" },
    collecte: (date: string) => `Collection of ${date}`,
    couches: "Layers",
    chaine: "The chain, from the site to the country of headquarters",
    fil: {
      mere: "Parent company",
      controle: "Controlled by",
      possede: "Owned by",
      cetExploitant: "This operator",
      serveurs: "Name servers",
      reseau: "Network",
      horsUE: "outside the EU",
      celuiDeLExploitant: "the operator’s own",
      resultat: { confirmé: "confirmed result", probable: "probable result", "non déterminé": "undetermined result" },
    },
    source: "Source",
    date: "Date",
    niveau: "Level",
    nonDetermine: "undetermined",
    partiel: "Shortened profile that day: some lists may be cut.",
    categories: {
      France: "France",
      "UE hors France": "rest of the EU",
      "Europe hors UE": "outside the EU, in Europe",
      "hors d'Europe": "outside Europe",
      "non déterminé": "undetermined",
    },
    niveaux: { confirmé: "confirmed", probable: "probable", "non déterminé": "undetermined" },
    /** A company and its country: “Celeste · France”. */
    societe: (nom: string, pays: string) => `${nom} · ${pays}`,
    /** Beside a company whose parent's country gives its category: “Celeste · France (parent company in the Netherlands)”. */
    societeSousMere: (societe: string, codeMere: string, paysMere: string) => {
      const dans = dansLePays(codeMere, "en");
      return `${societe} (parent company${dans === null ? `: ${paysMere}` : ` ${dans}`})`;
    },
    /** An AS: “AS34177”, and its holder when the day's index publishes it. */
    as: (numero: number) => `AS${numero}`,
    liste: (valeurs: readonly string[]) => valeurs.join(", "),
    /** A list whose items hold commas. */
    listeLongue: (valeurs: readonly string[]) => valeurs.join("; "),
    site: "Site",
    resolveurs: { quad9: "Quad9", cloudflare: "Cloudflare" },
    /** “Level: probable”, “Evidence: AS34177”. */
    champ: (libelle: string, valeur: string) => `${libelle}: ${valeur}`,
    /** “In the ‘State’ scope (.gouv.fr domain, DILA’s Référentiel)”. */
    avecRaisons: (perimetre: string, raisons: readonly string[]) =>
      raisons.length === 0 ? perimetre : `${perimetre} (${raisons.join(", ")})`,
    /** “Hosted by Celeste · France”. */
    role: (role: string, societe: string) => `${role} ${societe}`,
    domaine: {
      titre: "Domain",
      nomWeb: "Web name",
      etat: "French government site",
      horsEtat: "Not a French government site",
      raisons: {
        "gouv.fr": ".gouv.fr domain",
        dila: "DILA’s Référentiel",
        sig: "SIG’s Observatoire",
        mesr: "MESR",
      },
      ministeres: "Ministries",
      autresNoms: (n: number) => (n === 1 ? "1 other name measured" : `${n} other names measured`),
      provenances: {
        dinum: "List of domain names of public bodies (DINUM)",
        dila: "Référentiel de l’organisation administrative de l’État (DILA)",
        sig: "Observatoire de l’écosystème numérique de l’État, websites (SIG)",
        mesr: "Main higher education institutions (MESR)",
        domaine: "Added as the web name of its domain",
      },
      copies: (source: string, dates: readonly string[]) =>
        dates.length === 0
          ? source
          : dates.length === 1
            ? `${source}, copy dated ${dates[0]}`
            : `${source}, copies dated ${dates.slice(0, -1).join(", ")} and ${dates.at(-1)}`,
    },
    serveurs: {
      titre: "Name servers",
      valeur: (n: number) => (n === 1 ? "1 name server" : `${n} name servers`),
      /** D.7: a sentence that explains, never a bare “answers not validated” (the glossary says what DNSSEC is). */
      dnssecOui: "DNSSEC: the zone’s answers could be verified.",
      dnssecNon:
        "DNSSEC: no verifiable signature guarantees that the zone’s answers were not altered on the way. Sovermap does not judge this point.",
      dnssecLien: "What is DNSSEC?",
      source: "DNS, the collection’s resolver",
    },
    adresses: {
      titre: "Addresses",
      ok: "The web name answers",
      nxdomain: "The web name does not exist",
      nodata: "The web name exists, with no address",
      echec: "The web name did not answer that day",
      echecConfirme: (par: string) => `The web name did not answer that day, as ${par} confirms`,
      familleEnEchec: (famille: string) => `${famille} addresses: no answer that day`,
      cname: "CNAME chain",
      plages: "Address ranges",
      plage: (debut: string, fin: string) => `${debut} to ${fin}`,
      controle: (resolveur: string, accord: boolean) =>
        accord ? `Checked against ${resolveur}: same answer` : `Checked against ${resolveur}: different answer`,
      source: "DNS, the collection’s resolver, and the control resolver",
    },
    reseau: {
      titre: "Network",
      aucun: "No network",
      enregistre: (pays: string) => `registered: ${pays}`,
      source: "IPtoASN and the RIPE NCC’s RIS",
      dates: (ris: string | null, iptoasn: string | null) =>
        [...(ris === null ? [] : [`${ris} (RIS)`]), ...(iptoasn === null ? [] : [`${iptoasn} (IPtoASN)`])].join(", "),
    },
    /** The same reasons in a few words, for a cell of a table (the territories' lists, the démarches). */
    raisonsCourtes: {
      "mere-non-trouvee": "parent company not found",
      "exploitant-inconnu": "operator unknown",
      "adresse-incomplete": "addresses incomplete",
      "hotes-muets": "no server answers",
      "sans-adresse": "address on no known network",
      desaccord: "two measurements differ",
      "sources-insuffisantes": "too few sources",
    },
    /** Why a verdict is “undetermined” (D.7): one line for each reason, never a guess. */
    raisonTitre: "Why?",
    raisons: {
      "mere-non-trouvee":
        "The operator is known, but its parent company has not been found. Sovermap does not guess which headquarters to use.",
      "exploitant-inconnu": "The operator of one of the networks is not known yet.",
      "adresse-incomplete":
        "Some of the addresses, IPv4 or IPv6, did not answer that day. Sovermap draws no conclusion.",
      "hotes-muets": "None of the servers answered that day. The domain is counted separately in this layer’s figure.",
      "sans-adresse":
        "No address could be linked to a network. The DNS gives none, or the day’s network lists do not know it.",
      desaccord:
        "A second measurement, made as a check, does not give the same answer. The site’s DNS may answer differently depending on who asks. Sovermap does not choose between them: the result stays undetermined.",
      "sources-insuffisantes": "One of the facts does not have enough sources.",
    },
    exploitant: {
      titre: "Operator",
      role: { "hébergé par": "Hosted by", "diffusé par": "Delivered by" },
      preuve: "Evidence",
      aucune: "No operator found",
      /** After “Hosted by”: a network that no company of the table is linked to (D.2, method 0.4): said, never guessed. */
      sansSociete: "a network whose operator is not known",
      source: "The method’s tables",
    },
    mere: {
      titre: "Parent company",
      sommet: (nom: string) => `${nom}, no parent company`,
      /** A public body, an association or a foundation: what it is, “DINUM, a French government body”. */
      nature: (nom: string, quoi: string) => `${nom}, ${quoi}`,
      /** The same in the chain, where the operator has just been named. */
      aucune: "none",
      nomNonPublie: "name not published that day",
      /** The company is known, its parent was searched for and not found (D.2, method 0.4). */
      nonTrouvee: (date: string | null) => (date === null ? "not found" : `not found (searched on ${date})`),
      /** “The parent company of OVH SAS is OVH Groupe”; one more company, “…, whose parent company is…”. */
      chaine: ([premier = "", ...suite]: readonly string[]) =>
        `The parent company of ${premier} is ${suite.join(", whose parent company is ")}`,
    },
    pays: {
      titre: "Country of headquarters",
      /** “United States · outside Europe”; “France” once, never “France · France”. */
      valeur: (pays: string, categorie: string) => (pays === categorie ? pays : `${pays} · ${categorie}`),
      /** Both seats, when the company's and its ultimate parent's differ (rule C2-4: the farther one is retained). */
      deuxSieges: (paysSociete: string, paysMere: string) =>
        `Operator’s headquarters: ${paysSociete}. Parent company’s headquarters: ${paysMere}.`,
      sansMere: "Parent company not found.",
      /** A company whose parent was not found: its own country is shown, never ranked as the retained seat. */
      societeSeule: (paysSociete: string, date: string | null) =>
        `Operator’s headquarters: ${paysSociete}. Parent company not found${date === null ? "" : ` (searched on ${date})`}.`,
    },
    cdn: {
      titre: "CDN",
      aucun: "No CDN recognised",
      methode: {
        cname: "recognised by the name’s alias (CNAME)",
        plage: "recognised by its address range",
        as: "recognised by its network (AS)",
      },
      source: "The method’s table of CDNs and the providers’ official lists",
    },
    secnumcloud: {
      titre: "SecNumCloud services",
      valeur: "The DNS does not show which service a site uses, so Sovermap links no site to a qualified service.",
      source: "ANSSI’s catalogue of qualified services",
    },
    messagerie: {
      titre: "Email",
      aucun: "No mail server",
      nul: "This domain does not receive email",
      echec: "No answer that day",
    },
    verifier: MORCEAUX_EN.verifier,
  },
  /** The companies (D.2, R9): who hosts or delivers the measured sites, who owns whom. */
  societes: {
    titre: COQUE_EN.coque.navigation.societes,
    description:
      "Who serves the domains of French public bodies: the list of operators, with their headquarters, their parent company and the number of domains of each.",
    entete: "The list of companies and public bodies",
    domaines: (n: number, texte: string) => (n === 1 ? "1 domain served" : `${texte} domains served`),
    /** The views and the search of a long list of domains (F.5). */
    filtre: {
      titre: "View the domains",
      tout: (n: string) => `All (${n})`,
      etat: (n: string) => `French government domains (${n})`,
      autres: (n: string) => `Other domains (${n})`,
    },
    /** The ministries linked to the French government domains of a company's page (F.5): all of them, never a ranking. */
    parMinistere: {
      titre: "French government domains, by ministry",
      note: "In alphabetical order, from the state’s directory (DILA’s Référentiel). A domain can belong to several ministries or offices.",
      /** What the list leaves out: the domains that the Référentiel links to no ministry (shown only when there are some). */
      sansRattachement: (n: number, texte: string, total: string) =>
        n === 1
          ? `One of these ${total} domains belongs to no ministry in that directory.`
          : `${texte} of these ${total} domains belong to no ministry in that directory.`,
    },
    siegeExplication: `${REPONSES_EN.siegeRetenu} If both are in the same area, the parent company’s is used.`,
    /** The table's columns. */
    colonnes: {
      societe: "Company or public body",
      siege: "Reference headquarters",
      domaines: "Domains served",
      precision: "Parent company · status",
    },
    tris: { nom: "Name", domaines: "Domains served" },
    baseListe:
      "When the parent company has not been found, the list also gives the operator’s own headquarters. The same domain can count for several operators. Confirmed and probable results are counted together.",
    controleDetail: "The details and their sources",
    controle: (texte: string) => `Who controls this operator: ${texte}`,
    controleDe: (nom: string, texte: string) => `Who controls ${nom}: ${texte}`,
    surtitre: "Operator",
    titrePage: (nom: string) => `${nom}: domains served`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show. */
    ongletPage: (nom: string) => [`${nom}: headquarters and domains served`, `${nom}: domains served`, nom] as const,
    ongletAvecMere: (nom: string) =>
      [`${nom}: parent company, headquarters and domains served`, `${nom}: parent company and domains served`] as const,
    /** A page of the list past the first: its number in its title (RGAA 8.6), never the first page's title twice. */
    titrePageSuite: (nom: string, p: number, n: number) => `${nom}: domains served, page${NBSP}${p} of${NBSP}${n}`,
    /** A view of the list (F.5): its own title, never the whole list's twice. */
    titrePageVue: (nom: string, vue: "etat" | "autres") =>
      `${nom}: ${vue === "etat" ? "French government domains served" : "other domains served"}`,
    versPays: (ou: string) => `The operators whose reference headquarters is ${ou}`,
    chaine: "Who owns whom",
    mereInconnue: "The parent company has not been found: no usable source gives it.",
    mereCherchee: (date: string) => `Last searched: ${date}.`,
    chaineNonPubliee: "The chain of ownership is not published for that day.",
    listeDomaines: "Domains served",
    base: "This list includes confirmed and probable results.",
    page: (p: number, n: number) => `Page ${p} of ${n}`,
    precedente: "Previous page",
    suivante: "Next page",
    pagination: "Pages of the list",
    source: { avant: "Source: ", lien: "Sovermap’s method", apres: " and the day’s collection." },
  },
  /** The words that every table says the same way (components/texte/Fiche.tsx). */
  fiche: {
    /** Between a word and its value. */
    deuxPoints: ": ",
    dansUE: "in the EU",
    horsUE: "outside the EU",
    inconnu: "not known",
    zones: {
      France: "France",
      "UE hors France": "rest of the EU",
      "Europe hors UE": "outside the EU, in Europe",
      "hors d'Europe": "outside the EU, outside Europe",
      "non déterminé": "headquarters not known",
    },
    mere: "Parent company",
    mereNonTrouvee: "not found",
    mereAucune: "none",
    controle: "Controlled by",
    statut: "Status",
    siegePropre: "Operator’s headquarters",
    siegeMere: "Parent’s headquarters",
  },
  /** The démarches' page (C.8, D.2): the online démarches of the DINUM's Observatoire, the most used first. */
  demarches: {
    titre: COQUE_EN.coque.navigation.demarches,
    description:
      "The most used online services of the French state, the address of each, the operator that serves it and the country of its headquarters.",
    chapo:
      "The list comes from DINUM, the French government’s digital directorate, which tracks these services in its Observatoire de la qualité des démarches en ligne. The most used are at the top of the list. Sovermap says nothing about the quality of a service.",
    /** The name of the list, above it. */
    tableau: "The list of online services",
    tris: { nom: "Name of the service", volume: "Volume" },
    colonnes: {
      demarche: "Online service",
      volume: "Total volume",
      servie: "Served by",
      siege: "Reference headquarters",
      precision: "Address · ministerial sector",
    },
    noteVolume:
      "The total volume is the one DINUM publishes, under the name “volumétrie totale”. The source gives neither its unit nor its period. Services without a published volume come last.",
    traductionNote: "The names of the services and of their sectors stay in French.",
    sansVolume: "not published",
    sansAdresse: "no usable address",
    nonMesure: "name not measured",
    sansSociete: "operator unknown",
    /** The state of the name of its address, when it does not answer with addresses. */
    etats: {
      nxdomain: "the name does not exist",
      nodata: "the name exists, with no address",
      echec: "did not answer that day",
    },
    partiel: "shortened profile that day",
    /** Between two companies that serve one name. */
    separateur: ", ",
    /** A note after a value: “(name not measured)”. */
    note: (texte: string) => `(${texte})`,
    source: (edition: string, periode: string) =>
      `Source: DINUM, Observatoire de la qualité des démarches en ligne, edition ${edition} (${periode}), Licence Ouverte${NBSP}2.0. Measurement of the names: Sovermap.`,
    /** The link from the ministries' list. */
    lien: "See who serves the most used online services",
  },
  /** The ministries (D.2, R8): the sites the DILA's Référentiel links to each ministry, and who serves them. */
  ministeres: {
    titre: COQUE_EN.coque.navigation.ministeres,
    description:
      "Who hosts the websites of each French ministry and government office? One page for each: its sites, their operators and the country of the reference headquarters.",
    noteListe:
      "The list is alphabetical. The state’s directory, DILA’s Référentiel, shows which sites belong to which ministry or office. A site linked to several of them counts only once in the page’s total.",
    entete: (n: string) => `${n} ministries and government offices`,
    /** On the English page only (F.15): the official names stay in French, each with a short descriptive translation. */
    traductionNote: "Official names stay in French. The translation under each name is ours, not an official name.",
    traduction: (en: string) => `In English: ${en} (our translation, not an official name).`,
    domaines: (n: number, texte: string) => (n === 1 ? "1 site" : `${texte} sites`),
    /** The table's columns. */
    colonnes: {
      ministere: "Ministry or office",
      domaines: "Sites",
      horsUE: "Outside the EU",
      france: "France",
      resteUE: "Rest of the EU",
      inconnu: "Not known",
      sansReponse: "No answer",
    },
    unites: {
      domaines: (n: number) => (n === 1 ? "site" : "sites"),
      horsUE: "outside the EU",
      france: "France",
      resteUE: "rest of the EU",
      inconnu: "not known",
      sansReponse: "no answer",
    },
    colonnesNote: "The table splits the sites of each ministry by their reference headquarters.",
    /** The institutions that the directory attaches to no ministry, under the ministries (lib/donnees/institutions.ts). */
    institutions: {
      titre: "Institutions outside the ministries",
      phrase:
        "The Presidency, the two houses of Parliament, the highest courts, the independent authorities: the state’s directory attaches them to no ministry. Here is who serves the site of each.",
      colonnes: {
        institution: "Institution",
        exploitant: "Served by",
        siege: "Reference headquarters",
        site: "Its site",
      },
    },
    /**
     * Above an entry of the list that is no ministry (the SGDSN, the CNCT…): an « administration centrale » of the DILA's
     * Référentiel with no ministry above it (E.1, on the real data). Its own name follows.
     */
    surtitreService: "Central administration",
    titrePage: (nom: string) => `${nom}: who hosts its sites?`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show. */
    ongletPage: (nom: string, usuel: string) =>
      [`${nom}: who hosts its sites?`, `${usuel}: who hosts its sites?`, `${usuel}: its hosts`, usuel] as const,
    descriptionPage: (usuel: string, phrase: string) => `${abrege(usuel, 60)}: ${phrase}`,
    repartition: "Country of reference headquarters",
    repartitionNote:
      "Each site counts for the operator that serves it: the one that delivers it when a content delivery network (CDN) stands in between, otherwise the one that hosts it. Confirmed and probable results are counted together. The figure on the home page keeps them apart.",
    groupes: "Sites, by operator",
    sansSociete: "Operator unknown",
    sansReponse: "No answer that day",
    parSaMere: (mere: string) => `, that of its parent company, ${mere}`,
    /** “Who serves its sites”: one sentence, then the operators in a table (DESIGN.md §5). */
    serveurs: {
      titre: "Who serves its sites",
      colonnes: { exploitant: "Operator", siege: "Reference headquarters", sites: "Sites", part: "Share" },
      /** The line that adds up the operators past the first ten. */
      autres: (n: number) => (n === 1 ? "1 other operator" : `${n} other operators`),
      moinsDeUn: "<1%",
    },
    source:
      "Source: the state’s official directory (Référentiel de l’organisation administrative de l’État, DILA) says which ministry each site belongs to; one site can belong to several. The rest comes from the day’s collection.",
    /** “Compare two ministries” (R13): facts side by side, never a ranking. */
    comparer: {
      titre: "Compare two ministries",
      description:
        "Two ministries or government offices side by side: the number of their sites, the country of the reference headquarters for each, and their main operators.",
      chapo: "The day’s figures for two ministries or government offices, side by side. This page does not rank them.",
      premier: "First ministry or office",
      second: "Second ministry or office",
      bouton: "Compare",
      /** The empty choice of each list, before one is made. */
      choixVide: "—",
      choisir: "Choose two different ministries or offices, then “Compare”.",
      tableau: "The sites of each ministry or office, by country of the reference headquarters",
      categorie: "Country of reference headquarters",
      total: "All sites",
      // The ministry's official name stands alone (« Ministère des Transports » takes no article inside a sentence).
      exploitants: (nom: string) => `${nom}: the operators that serve the most sites`,
      exploitantsNote: "Five operators at most. The one that serves the most sites comes first.",
      lien: "Compare two ministries",
      lienDepuis: "Compare with another ministry or office",
    },
  },
  /**
   * The territories (D.2, decision C2-2; addresses: spec EX-26): the sites of the local authorities by région,
   * département, commune and group of communes. Facts, never a ranking: lists in the order of their names.
   */
  territoires: {
    titre: COQUE_EN.coque.navigation.territoires,
    description:
      "Who hosts the websites of France’s communes, départements and regions: a map, then the page of each territory.",
    chapo: "Choose a region on the map or in the list, then a département and a commune.",
    surtitres: {
      region: "Region",
      departement: "Département",
      collectivite: "Overseas collectivity",
      commune: "Commune",
      groupement: "Group of communes",
    },
    titrePage: (nom: string) => `${nom}: who hosts the local authorities’ sites?`,
    titreCommune: (nom: string) => `${nom}: who hosts the commune’s sites?`,
    titreGroupement: (nom: string) => `${nom}: who hosts its sites?`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show. */
    ongletTerritoire: (nom: string) =>
      [`${nom}: who hosts the local authorities’ sites?`, `${nom}: the local authorities’ sites`, nom] as const,
    ongletCommune: (nom: string) =>
      [`${nom}: who hosts the commune’s sites?`, `${nom}: who hosts its sites?`, nom] as const,
    ongletGroupement: (nom: string) => [`${nom}: who hosts its sites?`, nom] as const,
    descriptionPage: (nom: string) =>
      `${nom}: the local public sites measured by Sovermap and, for each, where its operator’s reference headquarters is.`,
    departement: (nom: string, code: string) => `${nom} (${code})`,
    regions: "Regions",
    departements: "Départements",
    outreMer: CARTE_CADRE.en.outreMer,
    regionUnique:
      "The region also counts its council’s own websites. Its total, the one on the map, is therefore higher than the département’s.",
    conseilRegional: "Sites of the regional council",
    conseilDepartemental: "Sites of the département council",
    conseilCollectivite: "Sites of the local authority",
    communes: "Communes",
    groupements: "Groups of communes",
    sites: "Sites",
    colonnes: {
      region: "Region",
      departement: "Département",
      commune: "Commune",
      groupement: "Group of communes",
      domaine: "Site",
      exploitant: "Operator",
      categorie: "Reference headquarters",
      domaines: "Sites",
    },
    aucun: "No site is linked to this territory that day.",
    /** The territories above a commune, as links. */
    liens: {
      titre: "See also",
      departement: (nom: string) => `${nom} (département)`,
      region: (nom: string) => `${nom} (region)`,
      tous: "All territories",
    },
    /** A site whose web name did not answer that day: counted apart, never « undetermined » (D.2). */
    neRepondPas: "did not answer that day",
    /** While the local directory has published no office: why, and when it will come. */
    attenteAnnuaire:
      "No site is linked to a local authority yet. Sovermap links them from the local database of the administration directory, which it reads again every Monday.",
    sansSiren: "A group with no SIREN number in the directory has no page of its own: its name is not a link.",
    source:
      "Source: administration directory, local database (DILA), and Code officiel géographique (INSEE). The link between a site and its territory has a single source: it is “probable”.",
    fond: CARTE_CADRE.en.fond,
  },
  /** The journal (D.2, R10): the changes of hosting confirmed by two successive collections, day by day. */
  journal: {
    titre: COQUE_EN.coque.navigation.journal,
    description:
      "Which French public websites have changed hosts? The changes day by day, each seen by two collections in a row.",
    chapo: "A change enters the log when two collections in a row see it.",
    etatInitial: "This is the first day published: there is nothing to compare.",
    reglesChangees: "This day is not compared with the previous one: nothing enters the log.",
    aucunDemenagement:
      "A list or the method changed that day. We are not sure enough of any change of operator to show it.",
    seulsCertains: "A list or the method changed that day. Only the changes of operator that we are sure of are shown.",
    noteJours:
      "When the method or a list changes, the log keeps only the changes of operator that we are sure of that day: both the network and the operator changed, and the new ones were seen two days running.",
    autresJours: (n: number, texte: string) =>
      n === 1 ? "One other day has no change to show." : `The other ${texte} days have no change to show.`,
    changements: (n: number, texte: string) => (n === 0 ? "No changes" : n === 1 ? "1 change" : `${texte} changes`),
    jour: (date: string) => date,
    titreJour: (date: string) => `Hosting changes of ${date}`,
    descriptionJour: (date: string) => `Changes in the hosting of French public websites, recorded on ${date}.`,
    couches: { adresses: "Addresses", serveursDeNoms: "Name servers", messagerie: "Email" },
    phrase: {
      heberge: (qui: string) => `hosted by ${qui}`,
      diffuse: (qui: string) => `delivered by ${qui}`,
      noms: (qui: string) => `name servers run by ${qui}`,
      courriel: (qui: string) => `email received by ${qui}`,
      et: " and ",
      avecLieu: (nom: string, lieux: string) => `${nom} (${lieux})`,
      separateur: ", ",
      horsUE: (pays: string) => `${pays}, outside the EU`,
      mere: (ou: string) => `parent company ${ou}`,
      mereNonTrouvee: "parent company not found",
      reseauSeul: (reseau: string) => `a network whose operator is not known (${reseau})`,
      sansExploitant: "an operator that is not known",
      muets: (n: number, total: number) => `${n} of ${total} servers with no identified operator`,
      avecMuets: (qui: string, muets: string) => `${qui}, with ${muets}`,
      tousIdentifies: "every server is linked to an operator again",
      puis: (avant: string, apres: string, role: boolean) => `${avant}, then ${role ? "" : "by "}${apres}`,
      avantInconnu: "the earlier measurement did not give the operator",
      sansDetail: (avant: string) => `previously, ${avant}; that day, the measurement does not give the operator`,
      serveurs: (avant: number, apres: number) =>
        `${apres} server${apres === 1 ? "" : "s"} instead of ${avant === 1 ? "one" : avant}`,
      autreOrdre: "their order has changed",
      autreRepartition: "the way they share the servers has changed",
      autreClassement: "the classification of the reference headquarters has changed",
      autreReseau: "the delivery network has changed",
      precise: (phrase: string, detail: string) => `${phrase}: ${detail}`,
    },
    retour: "All days",
    /** The Journal's Atom feed. */
    flux: {
      titre: ENTETE_EN.flux,
      auteur: "Sovermap",
      lien: "The change log as an Atom feed",
    },
  },
  /** A country (D.2, R7): the companies whose ultimate parent has its seat there. */
  pays: {
    surtitre: "Country of headquarters",
    titrePage: (nom: string) => `${nom}: who serves French public websites?`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show. */
    ongletPage: (nom: string) =>
      [`${nom}: who serves French public websites?`, `${nom}: who serves public websites?`, nom] as const,
    honnetete: `${REPONSES_EN.siegeRetenu} That headquarters does not say where the servers are. An operator whose parent company has not been found is placed in no country, even if its own headquarters is known. Its parent company could be elsewhere.`,
    societes: "Operators",
    base: "These totals include confirmed and probable results. The figure on the home page is stricter: it counts websites only, and confirmed results only.",
    aucune: "That day, no operator has its reference headquarters in this country.",
    /** The companies tied to the country whose retained seat is elsewhere. */
    liees: "Operators tied to this country, whose reference headquarters is elsewhere",
    lieesNote:
      "Their headquarters, or their parent company’s, is in this country. But the reference headquarters is the other one: that is where their domains are counted.",
    voirAussi: "See also",
  },
  /** The Atlas (D.2): the question, the headline figure and its neighbours, the globe and its table. */
  atlas: NAVIGATEUR_EN.atlas,
  /**
   * The home page's way in: three sentences that say what is measured, how, and why it matters,
   * with a link to the stakes and one to the method; and the main entrances, each in one short line.
   */
  accueil: {
    demarche: {
      mesure:
        "Every day, Sovermap records who hosts or delivers each French government website: this is the operator, the company or public body that runs the network.",
      comment:
        "It queries the DNS, the internet’s directory, and never connects to the websites. Public sources give the operator’s parent company and the country of both headquarters.",
      enjeu: "The country where a company is headquartered can decide which law applies to the data it holds.",
      lienEnjeux: NOMS_COURTS.en["/pourquoi-ca-compte"],
      lienMethode: NOMS_COURTS.en["/methode"],
    },
    autresPays: "Other countries, by number of domains",
    parts: {
      titre: "Share with a headquarters outside the European Union",
      gouvFr: ".gouv.fr sites",
      surSites: (sites: string) => `of the ${sites} sites that answer`,
      serveursDeNoms: "Name servers",
      messagerie: "Email",
      surDomaines: (domaines: string) => `of the ${domaines} domains that have any`,
    },
    entrees: {
      titre: "Explore",
      nom: { pays: "Countries of headquarters" },
      phrase: {
        ministeres: "Who serves the websites of each ministry and government office.",
        societes: "The companies and public bodies that serve the websites, and their parent companies.",
        territoires: "The websites of regions, départements, communes and groups of communes, on a map.",
        demarches: "The most used online services, and who serves them.",
        pays: "The globe, and the table of the countries where the headquarters are.",
        donnees: "The day’s files, to download and reuse freely.",
      },
    },
  },
  /** The search (D.2, R4). */
  recherche: NAVIGATEUR_EN.recherche,
  /** The map of the territories, in its proposals. */
  carteTerritoires: CARTE_TERRITOIRES_EN,
  carteLire: CARTE_LIRE_EN,
  /** The field that narrows the domains of a company's page (F.5). */
  filtreListe: LISTES_EN.filtreListe,
  outilsTableau: LISTES_EN.outilsTableau,
  /**
   * The figure's history, a section of the Quality page (nothing on the home page): only
   * days measured with the same method and the same referentials, one bar for each, on a scale that starts at zero.
   */
  historique: {
    titre: "The figure over time",
    compare: (methode: string, premier: string, ecartes: boolean, autres: boolean) =>
      `These days can be compared: they all follow the same method${
        methode === "" ? "" : ` (${methode})`
      } and the same tables of companies and networks.${
        autres
          ? " Other days do not follow them and are not shown."
          : ecartes
            ? ` The days before ${premier} do not follow them and are not shown.`
            : ""
      }`,
    compareUn: (methode: string, ecartes: boolean, autres: boolean) =>
      `Only one day can be compared for now${methode === "" ? "" : ` (method ${methode})`}.${
        autres
          ? " Other days follow other rules and are not shown."
          : ecartes
            ? " The days before it follow other rules and are not shown."
            : ""
      }`,
    recalcules: (jours: string | null, quand: string) =>
      `Sovermap has recomputed ${jours === null ? quand : `${jours} days, ${quand},`} with today’s method and tables. It started from the data published at the time. The figure for ${jours === null ? "that day" : "those days"} may therefore differ from the one the home page showed then.`,
    effetDesPreuves: (date: string | null, avant: string, apres: string, sites: string, monte: boolean) =>
      `${date === null ? "That day" : `On ${date}`}, the home page’s figure ${monte ? "rose" : "fell"} from ${avant} to ${apres}, mainly because ${sites} ${
        monte ? "more" : "fewer"
      } sites are confirmed by two sources. None of these sites changed operator: it is the evidence that ${monte ? "is new" : "was lost"}.`,
    avecLesRegles: (avant: string, apres: string) =>
      avant === apres
        ? `Under today’s rules, it would not have moved that day: ${apres}.`
        : `Under today’s rules, it would have moved from ${avant} to ${apres} that day.`,
    barres: {
      date: (date: string) => `at least, on ${date}`,
      entre: (jours: string, bas: string, haut: string) =>
        `Over the ${jours} days shown, the figure stayed between ${bas} and ${haut}.`,
      stable: (jours: string, valeur: string) => `Over the ${jours} days shown, the figure did not move: ${valeur}.`,
      preuves: (date: string | null, monte: boolean) =>
        `${monte ? "more" : "less"} evidence ${date === null ? "that day" : `on ${date}`}`,
      valeurs: "The values, day by day",
      jour: (date: string, pourcent: string) => `${date}: at least ${pourcent}`,
      jourRecalcule: (date: string, pourcent: string) => `${date}: at least ${pourcent} (recomputed day)`,
    },
  },
} as const satisfies Dictionnaire;
