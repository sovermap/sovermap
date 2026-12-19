// English dictionary (decision D5, chantier T11): lib/i18n/fr.ts key for key, in the same order; the one source of
// every English text shown or read aloud by the site, metadata included. No text is written in a component:
// `npm run lint:design` refuses it (DESIGN.md §9). British English. English typography: no space before : ; ! ? or %,
// curly quotes “ ” with no inner space (‘ ’ in the ‘State’ scope); a non-breaking space still keeps a time with its
// zone and a number with its unit symbol, and compound names are never split (DESIGN.md §6). Its shape is checked
// against the French one (Dictionnaire, lib/i18n/langue.ts) and by tests/i18n-parite.test.ts: the same keys, in the
// same order, with the same parameters.
import { abrege } from "./format";
import type { Dictionnaire } from "./langue";
import { NAVIGATEUR_EN } from "./navigateur";
import { CARTE_TERRITOIRES_EN } from "./navigateur-territoires";

const NBSP = " ";

/** The countries whose English name takes « the » after « in ». */
const AVEC_ARTICLE: ReadonlySet<string> = new Set(["AE", "BS", "GB", "IM", "KY", "MV", "NL", "PH", "US", "VG"]);

export const en = {
  site: {
    name: "Sovermap",
    question: "Who hosts the French State?",
    titreAccueil: "Sovermap — Who hosts the French State?",
    description:
      "Sovermap records daily, through the DNS, who hosts French government websites and public domains: the company, its parent and the country of their headquarters.",
    definition:
      "Sovermap is a public measuring instrument: every day, through the DNS alone, it records who hosts French government websites and the public domains of the official list, communes included, and shows the company or body, its parent company and the country of their headquarters, each with its level of proof.",
  },
  meta: {
    /** The title of a page, followed by the name of the site. */
    titre: (page: string) => `${page} · Sovermap`,
    accueil: "Sovermap — Who hosts the French State?",
    /** The title of the tab and of the search results for the pages whose name alone says too little (as in French). */
    titresDePages: {
      "/territoires": "Territories: who hosts local authority sites?",
      "/journal": "The journal: changes in public sites’ hosting",
      "/donnees": "Open data: the hosting of public websites",
      "/methode": "The method: measuring who hosts a public site",
      "/demarches": "Online procedures: who hosts their websites?",
      "/pourquoi-ca-compte": "What is at stake: where a host is headquartered",
    } as Readonly<Record<string, string>>,
  },
  coque: {
    evitement: "Skip to content",
    logo: "Sovermap, home",
    /** The words that go with the logo's arc when it takes the accent: a thread outside the European Union. */
    filHorsUE: "Retained headquarters outside the European Union",
    /** The navigation of the full site (DESIGN.md §9), behind an open door only. */
    navigation: {
      libelle: "Main navigation",
      /** The compact menu's button, on a phone (DESIGN.md § 9), and the word it takes while the menu is open. */
      menu: "Menu",
      fermer: "Close",
      /** The search of the header: the word of its key (the lens alone on a phone: its name). */
      rechercher: "Search",
      /** The breadcrumb's first crumb, on every page but the home page itself. */
      accueil: "Home",
      /** The three families of the menu (chantier 5, F): what the site shows, how to read it, the data behind it. */
      familles: { explorer: "Explore", comprendre: "Understand", donnees: "Data" },
      ministeres: "Ministries",
      societes: "Companies",
      territoires: "Territories",
      demarches: "Procedures",
      journal: "Journal",
      donnees: "Open data",
      qualite: "Quality",
    },
    filAriane: "Breadcrumb",
    /**
     * The language switch (plan K; DESIGN.md §9: “FR · EN”, the navigation's last item): each language's code, and its
     * name written in that language (the link's title). The same in every language.
     */
    langues: { fr: { code: "FR", nom: "Français" }, en: { code: "EN", nom: "English" } },
  },
  attente: {
    title: "In preparation",
    lead: "Every day, Sovermap will measure the hosting of French public websites, layer by layer, with its sources and its method.",
    status: "The site is not open yet. No data is published for now.",
    /** The text alternative of the waiting page's share image (public/partage.png). */
    partage: "Sovermap · Who hosts the French State? The site is in preparation.",
  },
  /**
   * The share images of the full site (D.7, proposal A « la question »: public/partage/<type>.png, drawn by
   * scripts/design/partage.ts), one per kind of page: its kind, its question, one sentence; and their text alternative.
   */
  partage: {
    accueil: {
      etiquette: "Atlas",
      question: "Who hosts the French State?",
      phrase:
        "Every French public website: the company that serves it, its parent company and the countries of their headquarters, day after day.",
    },
    radiographie: {
      etiquette: "X-ray",
      question: "Who hosts this site?",
      phrase:
        "From the site’s name to the country of the headquarters of the company that serves it, layer by layer, each with its source.",
    },
    ministere: {
      etiquette: "Ministry",
      question: "Who hosts its sites?",
      phrase: "A ministry’s sites: the operator of each, its parent company and the countries of their headquarters.",
    },
    societe: {
      etiquette: "Operator",
      question: "Which public websites does it serve?",
      phrase:
        "The domains it serves, its chain of ownership up to the parent company, and the country of its headquarters.",
    },
    pays: {
      etiquette: "Country of headquarters",
      question: "Which public websites depend on its operators?",
      phrase: "The country of the headquarters, never the location of the servers.",
    },
    alt: (etiquette: string, question: string) => `Sovermap · ${etiquette}: ${question}`,
  },
  /** The text pages (part E): their shared words. Each page's own words: lib/i18n/fr-textes.ts. */
  textes: {
    sources: "Sources",
    /** The contents of a long text page (F.9): the title of the list above its sections' titles. */
    sommaire: "Contents",
    revision: (date: string) => `Last updated: ${date}.`,
  },
  footer: {
    independent: "Independent site, with no connection to the French State.",
    /** The links to the text pages, behind an open door. */
    liens: "Site pages",
  },
  notFound: {
    code: "404",
    title: "Page not found",
    lead: "This address does not match any page on Sovermap.",
    back: "Back to the home page",
  },
  /** “Cite this page” (point 13, § 10): the page's title, the date of its data and its address, as plain text. */
  citer: {
    titre: "Cite this page",
    /** Before the address, which follows in its own element (it may wrap anywhere), then a full stop. */
    modele: (titre: string, date: string) => `Sovermap, “${titre}”, data of ${date}, `,
    fin: ".",
    /** The browser's own share sheet, when it has one (point 13, § 10). */
    partager: "Share",
  },
  globe: NAVIGATEUR_EN.globe,
  /** Every page of the full site (plan § 6, point 2). */
  fraicheur: {
    derniereCollecte: (date: string) => `Last collection: ${date}`,
    dateHeure: (date: string, heure: string) => `${date}, ${heure}${NBSP}UTC`,
    enRetard: "Data overdue",
    retard: "No collection for more than 36 hours.",
  },
  /** The Quality page (D.2, EX-16): what the day's collection measured and how it was checked. */
  qualite: {
    titre: "Quality and freshness",
    description:
      "The quality of the day’s data: the date of the last collection, the age of each source, the coverage, the failures and the checks that validated the collection.",
    chapo: "What the day’s collection measured, how it was checked, and the age of each of its sources.",
    nonPublie: "not published",
    /** The day and the end of the collection (the day's state says when it ended, not when it was published). */
    entete: (date: string, heure: string) => `Collection of ${date}, ended at ${heure}${NBSP}UTC`,
    /** A time in UTC, never cut from its zone. */
    heureUtc: (heure: string) => `${heure}${NBSP}UTC`,
    jours: (n: number) => (n === 1 ? "First day published" : `${n} consecutive days published`),
    sections: {
      collecte: "Collection",
      couverture: "Coverage",
      echecs: "Failures",
      controles: "Checks",
      gardeFous: "Safeguards",
      sources: "Sources",
      jours: "The last 7 days",
    },
    /** The last seven days (B.4): one row a day; a day without a published collection is marked as such. */
    jours7: {
      intro:
        "One row a day: the collection published that day, the time it ended and how long it took. A day with no collection published is marked as such. The duration runs from the start of the collection to its publication, the waits between two starts included.",
      jour: "Day",
      etat: "Status",
      fin: "Collection ended",
      duree: "Duration",
      publiee: "published",
      nonPublie: "not published",
    },
    collecte: {
      debut: "Start",
      fin: "End",
      duree: "Duration",
      point: "Measurement point",
      pointGithub: "A GitHub server that runs the measurement on its own",
      methode: "Method",
    },
    couverture: {
      noms: "Names measured",
      surListe: (n: string) => `out of ${n} names on the list`,
      domaines: "Domains",
      dontEtat: "of which French government domains, with or without a website",
    },
    echecs: {
      noms: "Failed names",
      repliDomaines: "Domains answered by Quad9 after a failure",
      repliNoms: "Website names answered by Quad9 after a failure",
      parCode: "By code",
      codes: {
        SERVFAIL: "The name server could not answer",
        TIMEOUT: "No answer in the time allowed",
        REFUSED: "The server refused to answer",
        ERREUR: "Error during the measurement",
        ZONE_MUETTE: "Zone that no longer answers, the next questions were not sent",
        SOUS_ZONE_MUETTE: "Part of a zone that no longer answers, the next questions were not sent",
      } as Readonly<Record<string, string>>,
      autreCode: "Another cause",
      pannes: "Domains with a confirmed outage",
    },
    controles: {
      temoins: "Control resolvers (Quad9 and Cloudflare)",
      concordants: "in agreement",
      discordants: "in disagreement",
      regle: "“Internal subzone” rule",
      nomsEcartes: (n: string) => `${n} names excluded`,
      controleRegle: (date: string, poses: string, avecAdresse: string) =>
        `${poses} names submitted again to Quad9 on ${date}; ${avecAdresse} with an address`,
    },
    sources: {
      source: "Source",
      date: "Date",
      etat: "Status",
      /** A source kept as a dated copy, not downloaded again that day: its date and its age in words (calculated at the build). */
      copie: (date: string, jours: number) =>
        jours === 0
          ? `copy of ${date}, from today`
          : jours === 1
            ? `copy of ${date}, from yesterday`
            : `copy of ${date}, ${jours}${NBSP}days old`,
      /** What the status column says of a copy the site holds with its date (the lists and files it is made from). */
      copieEtat: "dated copy",
    },
    /** The guards of the day's collection and their limits (proposals B and C). */
    gardeFous: {
      echecs: "Failures not confirmed by the control resolver",
      pannes: "Domains with a confirmed outage",
      fraicheur: "Age of the last collection",
      heures: (h: string) => `${h}${NBSP}h`,
      limite: (s: string) => `limit: ${s}`,
      tenu: "within the limit",
      depasse: "beyond the limit",
      lecture: (libelle: string, valeur: string, limite: string) => `${libelle}: ${valeur}, ${limite}.`,
      colonnes: { controle: "Check", valeur: "Value", limite: "Limit", resultat: "Result" },
    },
  },
  /** The Radiographie of a domain (D.2; spec R2, R3, R5): its layers, from the site to the country of a seat. */
  radiographie: {
    titre: (domaine: string) => `${domaine}: who hosts this site?`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show (chantier 6, F.2). */
    ongletPage: (domaine: string) => [`${domaine}: who hosts this site?`, domaine] as const,
    description: (domaine: string) =>
      `Who hosts ${domaine}? Network, company, parent company and countries of headquarters: each layer with its source and date.`,
    surtitre: "X-ray",
    chapo:
      "The site’s layers, from its name to the country of the headquarters of the company that serves it. Each layer gives its source, its date and its confidence level.",
    /** What the page does not show (spec EX-25), under its chapô, which says what it shows. */
    limites:
      "This record shows neither where the servers are, nor where users’ data is stored, nor whether this site respects the law; behind a CDN, the origin host is not observable (see ",
    limitesLien: "what Sovermap shows, and what it does not show",
    limitesFin: ").",
    indisponible: "This domain’s data could not be read. Try again later.",
    modes: { libelle: "Display", simple: "Simple", expert: "Expert" },
    collecte: (date: string) => `Collection of ${date}`,
    couches: "Layers",
    chaine: "The chain, from the site to the country of headquarters",
    source: "Source",
    date: "Date",
    niveau: "Level",
    nonDetermine: "undetermined",
    partiel: "Reduced X-ray that day: some lists may be shortened.",
    categories: {
      France: "France",
      "UE hors France": "EU outside France",
      "Europe hors UE": "Europe outside the EU",
      "hors d'Europe": "outside Europe",
      "non déterminé": "undetermined",
    },
    niveaux: { confirmé: "confirmed", probable: "probable", "non déterminé": "undetermined" },
    /** A company and its country: “Celeste · France”. */
    societe: (nom: string, pays: string) => `${nom} · ${pays}`,
    /** Beside a company whose parent's country gives its category: “Celeste · France (parent company in the Netherlands)”. */
    societeSousMere: (societe: string, codeMere: string, paysMere: string) =>
      `${societe} (parent company in ${AVEC_ARTICLE.has(codeMere) ? "the " : ""}${paysMere})`,
    /** An AS: “AS34177”, and its holder when the day's index publishes it. */
    as: (numero: number, titulaire: string | null) =>
      titulaire === null ? `AS${numero}` : `AS${numero} · ${titulaire}`,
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
      dnssecOui: "DNSSEC: the resolver could verify the zone’s answers.",
      dnssecNon:
        "DNSSEC: the resolver could not verify the zone’s answers (no signature published, or a signature that cannot be checked). Sovermap does not judge this point, it describes it.",
      dnssecLien: "What is DNSSEC?",
      source: "DNS, the collection’s resolver",
    },
    adresses: {
      titre: "Addresses",
      ok: "The web name responds",
      nxdomain: "The web name does not exist",
      nodata: "The web name exists, with no address",
      echec: "The web name does not answer that day",
      echecConfirme: (par: string) => `The web name does not answer that day, as ${par} confirms`,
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
    },
    /** The same reasons in a few words, for a cell of a table (the territories' lists, the démarches). */
    raisonsCourtes: {
      "mere-non-trouvee": "parent company not found",
      "exploitant-inconnu": "network with no company linked",
      "adresse-incomplete": "addresses incomplete",
      "hotes-muets": "no server answers",
      "sans-adresse": "no address",
      desaccord: "resolvers disagree",
      "sources-insuffisantes": "too few sources",
    },
    /** Why a verdict is “undetermined” (D.7): one line for each reason, never a guess. */
    raisonTitre: "Why",
    raisons: {
      "mere-non-trouvee":
        "The company is known, but its parent company was not found: the country to retain is not guessed.",
      "exploitant-inconnu": "A network is linked to no company: who operates it is not yet known.",
      "adresse-incomplete": "One family of addresses (IPv4 or IPv6) did not answer that day: nothing is concluded.",
      "hotes-muets": "None of the servers answered that day: the domain is counted apart in that layer's figure.",
      "sans-adresse":
        "No address to examine: the server does not exist in the DNS, or it has no address. This is the state of the site’s DNS, not a missed measurement.",
      desaccord:
        "The control resolver does not see the same companies as the first one: nothing is decided, and the level stays undetermined. The site’s DNS answers differently depending on who asks.",
      "sources-insuffisantes": "A link of the chain does not have enough sources.",
    },
    exploitant: {
      titre: "Operator",
      role: { "hébergé par": "Hosted by", "diffusé par": "Delivered by" },
      preuve: "Evidence",
      aucune: "No operator established",
      /** A network that no company of the table is linked to (D.2, method 0.4): said, never guessed. */
      sansSociete: "No company linked to this network",
      source: "The method’s tables",
    },
    mere: {
      titre: "Parent company",
      sommet: (nom: string) => `${nom}, at the top of its chain`,
      nomNonPublie: "name not published that day",
      /** The company is known, its parent was searched for and not found (D.2, method 0.4). */
      nonTrouvee: (date: string | null) => (date === null ? "not found" : `not found on ${date}`),
      /** “who owns whom”: “OVH SAS → OVH Groupe”. */
      chaine: (noms: readonly string[]) => noms.join(" → "),
    },
    pays: {
      titre: "Country of headquarters",
      /** “United States · outside Europe”; “France” once, never “France · France”. */
      valeur: (pays: string, categorie: string) => (pays === categorie ? pays : `${pays} · ${categorie}`),
      /** Both seats, when the company's and its ultimate parent's differ (rule C2-4: the farther one is retained). */
      deuxSieges: (paysSociete: string, paysMere: string) =>
        `Headquarters of the company: ${paysSociete}; of its parent company: ${paysMere}.`,
      sansMere: "Parent company not found.",
      /** The chain's summary: the company's country, its parent company not found. */
      valeurSansMere: (pays: string) => `${pays} (parent company not found)`,
      /** A company whose parent was not found: its own country is shown, never ranked as the retained seat. */
      societeSeule: (paysSociete: string, date: string | null) =>
        `Headquarters of the company: ${paysSociete}; parent company not found${date === null ? "" : ` on ${date}`}.`,
    },
    cdn: {
      titre: "CDN",
      aucun: "No CDN recognised",
      methode: {
        cname: "recognised by its CNAME",
        plage: "recognised by its address range",
        as: "recognised by its AS",
      },
      source: "The method’s table of CDNs and the providers’ official lists",
    },
    secnumcloud: {
      titre: "SecNumCloud offerings",
      valeur: "In the published data, the qualifications are not linked to the companies.",
      source: "ANSSI’s catalogue of qualified services",
    },
    messagerie: {
      titre: "Email",
      aucun: "No mail server",
      nul: "This domain does not receive email",
      echec: "No answer that day",
    },
    verifier: {
      titre: "Check for yourself",
      chapo: "The same DNS queries, sent from your computer to the public resolver Quad9.",
      windows: "Windows (PowerShell)",
      macLinux: "macOS and Linux",
      /** The commands: values, never translated. */
      commandeWindows: (type: string, nom: string) => `Resolve-DnsName -Name ${nom} -Type ${type} -Server 9.9.9.9`,
      commandeDig: (type: string, nom: string) => `dig ${type} ${nom} @9.9.9.9`,
    },
  },
  /** The companies (D.2, R9): who hosts or delivers the measured sites, who owns whom. */
  societes: {
    titre: "Companies and organisations",
    /** The title of the list's page for the engines; its heading stays “Companies and organisations”. */
    titreMeta: "The companies and organisations that serve public websites",
    /** The breadcrumb of the list and of each operator's page (the navigation keeps “Companies”, DESIGN.md §8). */
    miette: "Companies and organisations",
    description:
      "The companies and public bodies that host or deliver the public websites measured by Sovermap: who owns whom, and the countries of their headquarters and of their parent company’s.",
    chapo: "The companies and public bodies that host or deliver the measured sites, in alphabetical order.",
    entete: (n: string) => `${n} companies and organisations`,
    domaines: (n: number, texte: string) => (n === 1 ? "1 domain served" : `${texte} domains served`),
    /** The views and the search of a long list of domains (F.5). */
    filtre: {
      titre: "View the domains",
      tout: (n: string) => `All (${n})`,
      etat: (n: string) => `French government (${n})`,
      autres: (n: string) => `Other public sites (${n})`,
    },
    /** The ministries linked to the ‘State’ scope domains of a company's page (F.5): all of them, never a ranking. */
    parMinistere: {
      titre: "French government domains, by ministry",
      note: (n: string) =>
        `Among the ${n} French government domains served here, the ministries or services that the DILA’s Référentiel links them to, in alphabetical order, with no ranking. A domain may count under several.`,
      /** What the list leaves out: the domains that the Référentiel links to no ministry (shown only when there are some). */
      sansRattachement: (n: number, texte: string, total: string) =>
        n === 1
          ? `1 of these ${total} domains has no link to a ministry.`
          : `${texte} of these ${total} domains have no link to a ministry.`,
    },
    siege: (pays: string, categorie: string) =>
      `Retained headquarters: ${pays === categorie ? pays : `${pays} · ${categorie}`}`,
    siegeExplication:
      "The retained headquarters is the company’s or its parent company’s, whichever is farther from France: outside the European Union before the Union, the Union before France. It is the one that sets the category.",
    /** The company's own country, its parent company not found (D.7: a company's country is always shown). */
    siegeSansMere: (pays: string) => `${pays} (parent company not found)`,
    /** The table's columns (point 11, Q2 A). */
    colonnes: { societe: "Company or organisation", siege: "Retained headquarters", domaines: "Domains served" },
    /** The seat in the table's column, whose header already names it. */
    siegeCourt: (pays: string, categorie: string) => (pays === categorie ? pays : `${pays} · ${categorie}`),
    preuve: {
      trouvee: "retained headquarters established",
      sans: "parent company not found",
      inconnue: "headquarters not determined",
    },
    preuveLigne: {
      trouvee: "headquarters established",
      sans: "company’s own country, parent company not found",
      inconnue: "parent company not found, headquarters undetermined",
    },
    legendePreuve: "Marks of the headquarters",
    tris: { nom: "Name", domaines: "Domains served" },
    baseListe:
      "A domain counts for a company or organisation as soon as its site, its name servers or its email go through it, whatever the confidence level: the same domain can therefore count for several of them.",
    controleDetail: "The details and their sources",
    controle: (texte: string) => `Control: ${texte}`,
    controleDe: (nom: string, texte: string) => `Control of ${nom}: ${texte}`,
    surtitre: "Operator",
    titrePage: (nom: string) => `${nom}: the public websites served`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show (chantier 6, F.2). */
    ongletPage: (nom: string) => [`${nom}: the public websites served`, nom] as const,
    /** A page of the list past the first: its number in its title (RGAA 8.6), never the first page's title twice. */
    titrePageSuite: (nom: string, p: number, n: number) =>
      `${nom}: the public websites served, page${NBSP}${p} of${NBSP}${n}`,
    /** A view of the list (F.5): its own title, never the whole list's twice. */
    titrePageVue: (nom: string, vue: "etat" | "autres") =>
      `${nom}: ${vue === "etat" ? "the French government websites served" : "the other public websites served"}`,
    descriptionPage: (nom: string) =>
      `The public websites served by ${abrege(nom, 45)}: the domains, the chain of ownership, and the countries of its headquarters and of its parent company’s.`,
    pays: (pays: string) => `Country: ${pays}`,
    chaine: "Who owns whom",
    sommet: "At the top of its chain.",
    mereInconnue: "Parent company not found: no permitted source establishes it.",
    mereCherchee: (date: string) => `Parent company searched for without result on ${date}.`,
    chaineNonPubliee: "Chain of ownership not published that day.",
    listeDomaines: "Domains served",
    base: "A domain counts here as soon as its website, its name servers or its email go through this operator, whatever the confidence level.",
    page: (p: number, n: number) => `Page ${p} of ${n}`,
    precedente: "Previous page",
    suivante: "Next page",
    pagination: "Pages of the list",
    source: { avant: "Source: ", lien: "Sovermap’s method", apres: " and the day’s collection." },
  },
  /** The démarches' page (C.8, D.2): the online démarches of the DINUM's Observatoire, the most used first. */
  demarches: {
    titre: "Online procedures",
    description:
      "The most used online procedures, tracked by DINUM’s Observatoire: the name of their address, and who serves it that day.",
    chapo:
      "The online procedures tracked by DINUM’s Observatoire de la qualité des démarches en ligne, the most used first, according to the edition’s usage volumes. For each, the name of its address and the operator that serves it on the day of the collection. Sovermap says nothing about the quality of a procedure.",
    entete: (n: string, edition: string, periode: string) =>
      `${n} procedures, according to edition ${edition} (${periode})`,
    /** The name of the table's frame, which scrolls sideways when the table is wider than the page. */
    tableau: "Table of online procedures",
    tris: { nom: "Name of the procedure", volume: "Volume" },
    colonnes: {
      demarche: "Procedure",
      perimetre: "What the Observatoire covers",
      volume: "Volume",
      adresse: "Name of its address",
      servie: "Served by",
      siege: "Retained headquarters",
    },
    sansVolume: "not published",
    sansAdresse: "no usable address",
    nonMesure: "name not measured",
    sansSociete: "operator undetermined",
    /** The state of the name of its address, when it does not answer with addresses. */
    etats: {
      nxdomain: "the name does not exist",
      nodata: "the name exists, with no address",
      echec: "does not answer that day",
    },
    partiel: "reduced X-ray that day",
    /** Between two companies that serve one name. */
    separateur: ", ",
    /** A note after a value: “(name not measured)”. */
    note: (texte: string) => `(${texte})`,
    source: (edition: string, periode: string) =>
      `Source: DINUM, Observatoire de la qualité des démarches en ligne, edition ${edition} (${periode}), Licence Ouverte 2.0; the measurement of the names, Sovermap.`,
    /** The link from the ministries' list. */
    lien: "See also the most used online procedures, and who serves each one.",
  },
  /** The ministries (D.2, R8): the sites the DILA's Référentiel links to each ministry, and who serves them. */
  ministeres: {
    titre: "Ministries",
    /** The title of the list's page for the engines, which takes the words searched; its heading stays “Ministries”. */
    titreMeta: "The ministries: who hosts their websites?",
    description:
      "The ministries and government services to which DILA’s Référentiel links sites: who hosts or delivers them, and the country of its headquarters or of its parent company.",
    chapo:
      "The ministries and government services to which the Référentiel de l’organisation administrative de l’État (DILA) links measured sites, in alphabetical order.",
    entete: (n: string) => `${n} ministries and services`,
    /** On the English page only (F.15): the official names stay in French, each with a short descriptive translation. */
    traductionNote:
      "Official names stay in French; the translation under each name is descriptive, not an official name.",
    traduction: (en: string) => `In English, descriptively: ${en}. Not an official name.`,
    domaines: (n: number, texte: string) => (n === 1 ? "1 domain" : `${texte} domains`),
    /** The table's columns (point 11, Q2 A). */
    colonnes: { ministere: "Ministry or service", domaines: "Domains" },
    surtitre: "Ministry",
    /**
     * Above an entry of the list that is no ministry (the SGDSN, the CNCT…): an « administration centrale » of the DILA's
     * Référentiel with no ministry above it (E.1, on the real data). Its own name follows.
     */
    surtitreService: "Central administration",
    titrePage: (nom: string) => `${nom}: who hosts its sites?`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show (chantier 6, F.2). */
    ongletPage: (nom: string) => [`${nom}: who hosts its sites?`, nom] as const,
    descriptionPage: (nom: string) =>
      `${abrege(nom, 45)}: the hosting of its sites, the operator of each, and the country of its headquarters or of its parent company’s.`,
    repartition: "Country of retained headquarters",
    repartitionNote:
      "For each domain, the operator that serves its web name (the one that delivers it when a CDN sits in between, otherwise the one that hosts it), whatever the confidence level. The headline figure keeps what is confirmed apart from what is probable.",
    groupes: "Domains, by operator",
    sansSociete: "Operator undetermined",
    ligne: (categorie: string, n: string) => `${categorie}: ${n}`,
    /** “Who serves its sites, and from where”: one sentence, then the operators in a table (chantier 5, G; DESIGN.md §5). */
    serveurs: {
      titre: "Who serves its sites, and from where",
      colonnes: { exploitant: "Operator", siege: "Retained headquarters", sites: "Sites", part: "Share" },
      /** The line that adds up the operators past the first ten. */
      autres: (n: number) => (n === 1 ? "1 other operator" : `${n} other operators`),
      moinsDeUn: "<1%",
      /** The reading sentence: the sites by seat, then the operator that serves the most. */
      phrase: (total: number, texte: string, parties: string, premier: string | null) =>
        `Out of ${texte} ${total === 1 ? "site" : "sites"}: ${parties}.${premier === null ? "" : ` ${premier}`}`,
      parties: {
        france: (n: string) => `${n} served from France`,
        franceUn: "1 served from France",
        ue: (n: string) => `${n} from the rest of the European Union`,
        europe: (n: string) => `${n} from the rest of Europe`,
        monde: (n: string) => `${n} from the rest of the world`,
        inconnu: (n: string) => `${n} with no headquarters determined`,
      },
      premier: (nom: string, n: number, texte: string) =>
        `Largest operator: ${nom}, ${n === 1 ? "1 site" : `${texte} sites`}.`,
    },
    source: "Source: Référentiel de l’organisation administrative de l’État (DILA), and the day’s collection.",
    /** “Compare two ministries” (R13; brief of chantier 3, E.3): facts side by side, never a ranking. */
    comparer: {
      titre: "Compare two ministries",
      description:
        "Two ministries or government services side by side: the number of their domains, the country of the retained headquarters for each, and the operators that serve the most of them.",
      chapo:
        "Two ministries or government services side by side, according to the day’s collection. Facts, never a ranking.",
      premier: "First ministry or service",
      second: "Second ministry or service",
      bouton: "Compare",
      /** The empty choice of each list, before one is made. */
      choixVide: "—",
      /** Between a company and its number of domains. */
      separateur: ": ",
      choisir: "Choose two different ministries or services, then “Compare”.",
      tableau: "The domains of each ministry or service, by country of the retained headquarters",
      categorie: "Country of retained headquarters",
      total: "All domains",
      // The ministry's official name stands alone (« Ministère des Transports » takes no article inside a sentence).
      exploitants: (nom: string) => `${nom}: the operators that serve the most domains`,
      exploitantsNote:
        "At most five, from the largest number of domains to the smallest; the operator that serves each domain’s web name.",
      domaines: (n: number) => (n === 1 ? "1 domain" : `${n} domains`),
      lien: "Compare two ministries",
      lienDepuis: "Compare with another ministry or service",
    },
  },
  /**
   * The territories (D.2, decision C2-2; addresses: spec EX-26): the sites of the local authorities by région,
   * département, commune and group of communes. Facts, never a ranking: lists in the order of their names.
   */
  territoires: {
    titre: "Territories",
    description:
      "The sites of local authorities, by region, department, commune and group of communes: who serves them, and the countries of the headquarters.",
    chapo:
      "The sites of local authorities measured by Sovermap, arranged by region, department, commune and group of communes, according to the administration directory. Facts, never a ranking.",
    surtitres: {
      region: "Region",
      departement: "Department",
      collectivite: "Overseas collectivity",
      commune: "Commune",
      groupement: "Group of communes",
    },
    titrePage: (nom: string) => `${nom}: who hosts the sites of its local authorities?`,
    titreCommune: (nom: string) => `${nom}: who hosts the commune’s sites?`,
    titreGroupement: (nom: string) => `${nom}: who hosts its sites?`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show (chantier 6, F.2). */
    ongletRegion: (nom: string) =>
      [
        `${nom} (region): who hosts the sites of its local authorities?`,
        `${nom} (region): who hosts its sites?`,
        `${nom} (region)`,
      ] as const,
    ongletDepartement: (nom: string) =>
      [
        `${nom} (department): who hosts the sites of its local authorities?`,
        `${nom} (department): who hosts its sites?`,
        `${nom} (department)`,
      ] as const,
    ongletCommune: (nom: string) =>
      [`${nom}: who hosts the commune’s sites?`, `${nom}: who hosts its sites?`, nom] as const,
    ongletGroupement: (nom: string) => [`${nom}: who hosts its sites?`, nom] as const,
    descriptionPage: (nom: string) =>
      `${nom}: the sites of its local authorities measured by Sovermap, the operator that serves each one and the category of the country of the headquarters.`,
    regions: "Regions",
    departements: "Departments",
    outreMer: "Overseas collectivities",
    regionUnique:
      "The region also counts its council’s own websites: its total, the one on the map, is higher than the département’s.",
    conseilRegional: "Sites of the regional council",
    conseilDepartemental: "Sites of the departmental council",
    conseilCollectivite: "Sites of the local authority",
    communes: "Communes",
    groupements: "Groups of communes",
    sites: "Sites",
    colonnes: {
      region: "Region",
      departement: "Department",
      commune: "Commune",
      groupement: "Group of communes",
      domaine: "Domain",
      categorie: "Retained headquarters",
      domaines: "Domains",
    },
    aucun: "No site attached to this territory that day.",
    /** What a commune's page says first (chantier 8, E.1): how many sites, then how the retained seats divide. */
    resume: {
      sites: (n: number, texte: string) => (n === 1 ? "1 site measured" : `${texte} sites measured`),
      /** The sentence: “3 sites measured. Retained headquarters: 2 in France, 1 outside Europe.” */
      phrase: (sites: string, parts: string) => `${sites}. Retained headquarters: ${parts}.`,
      parts: {
        France: (n: string) => `${n} in France`,
        "UE hors France": (n: string) => `${n} in the European Union outside France`,
        "Europe hors UE": (n: string) => `${n} in Europe outside the European Union`,
        "hors d'Europe": (n: string) => `${n} outside Europe`,
        "non déterminé": (n: string) => `${n} undetermined`,
        "ne répond pas": (n: string) => `${n} did not answer that day`,
      },
    },
    /** The territories above a commune, as links (chantier 8, E.1). */
    liens: {
      titre: "See also",
      departement: (nom: string) => `${nom} (département)`,
      region: (nom: string) => `${nom} (region)`,
      tous: "All territories",
    },
    /** A site whose web name did not answer that day: counted apart, never « undetermined » (D.2). */
    neRepondPas: "does not answer that day",
    /** While the local directory has published no office (brief of chantier 3, E.1): why, and when it will come. */
    attenteAnnuaire:
      "No site is linked to a local authority yet: Sovermap links sites to local authorities through the local database of the administration directory, which it reads again every Monday.",
    sansSiren: "A group with no SIREN number in the directory has no page of its own: its name is not a link.",
    source:
      "Source: administration directory, local database (DILA), and Code officiel géographique (INSEE); each link is “probable” (a single source).",
    fond: "Base map: IGN, ADMIN EXPRESS COG CARTO PE, November 2026 edition, Licence Ouverte 2.0; outlines simplified by Sovermap.",
  },
  /** The journal (D.2, R10): the changes of hosting confirmed by two successive collections, day by day. */
  journal: {
    titre: "Journal",
    description: "Changes in the hosting of public websites, confirmed by two successive collections, day by day.",
    chapo: "Changes in hosting confirmed by two successive collections, day by day.",
    etatInitial: "Initial state: the first day published, nothing to compare.",
    reglesChangees: "This day is not compared with the previous one: nothing enters the journal.",
    aucunDemenagement: "A list or the method changed that day: no certain move to report.",
    seulsCertains: "A list or the method changed that day: only certain moves are shown.",
    noteJours:
      "On a day when the method or a list changes, the journal shows only certain moves: another network and another company, seen two days running.",
    autresJours: (n: number, texte: string) =>
      n === 1 ? "1 other day, no change to show." : `${texte} other days, no change to show.`,
    changements: (n: number, texte: string) =>
      n === 0 ? "No confirmed changes" : n === 1 ? "1 confirmed change" : `${texte} confirmed changes`,
    jour: (date: string) => date,
    titreJour: (date: string) => `Journal for ${date}`,
    descriptionJour: (date: string) => `Changes in the hosting of public websites, confirmed on ${date}.`,
    couches: { adresses: "Addresses", serveursDeNoms: "Name servers", messagerie: "Email" },
    phrase: {
      heberge: (qui: string) => `hosted by ${qui}`,
      diffuse: (qui: string) => `delivered by ${qui}`,
      noms: (qui: string) => `domain names run by ${qui}`,
      courriel: (qui: string) => `email received by ${qui}`,
      et: " and ",
      avecLieu: (nom: string, lieux: string) => `${nom} (${lieux})`,
      separateur: "; ",
      horsUE: (pays: string) => `${pays}, outside the EU`,
      mere: (pays: string) => `parent company: ${pays}`,
      mereNonTrouvee: "parent company not found",
      reseauSeul: (reseau: string) => `a network with no company linked to it (${reseau})`,
      sansExploitant: "an operator we could not determine",
      muets: (n: number, total: number) => `${n} of ${total} servers with no identified operator`,
      tousIdentifies: "every server identified again",
      avantInconnu: "earlier detail not available",
      sansDetail: "detail not available that day",
      serveurs: (n: number) => (n === 1 ? "1 server" : `${n} servers`),
      autreOrdre: "same operators, in another order",
      autreRepartition: "same operators, spread differently across the servers",
      autreClassement: "same operators, classed differently",
      autreReseau: "same operators, another delivery network",
      precise: (phrase: string, detail: string) => `${phrase}: ${detail}`,
    },
    retour: "All days",
    /** The Journal's Atom feed (point 13, § 10). */
    flux: {
      titre: "Sovermap, the journal",
      auteur: "Sovermap",
      lien: "The journal as an Atom feed",
    },
  },
  /** A country (D.2, R7): the companies whose ultimate parent has its seat there. */
  pays: {
    surtitre: "Country of headquarters",
    titrePage: (nom: string) => `${nom}: the public websites served by this country’s operators`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show (chantier 6, F.2). */
    ongletPage: (nom: string) =>
      [
        `${nom}: the public websites served by this country’s operators`,
        `${nom}: the public websites served`,
        nom,
      ] as const,
    descriptionPage: (nom: string) =>
      `${nom}: the operators whose retained headquarters is there (their own or their parent company’s, the farther one), and the domains of the public websites they serve.`,
    honnetete:
      "The country of the retained headquarters (the operator’s or its parent company’s, the farther one), not the location of the servers.",
    domaines: (n: string, etat: string) =>
      `${n} ${n === "1" ? "domain" : "domains"} served, including ${etat} French government domains`,
    societes: "Operators",
    base: "A domain counts here as soon as its website, its name servers or its email go through one of these operators, whatever the confidence level. The headline figure is narrower: it looks only at the website, and only at what is confirmed.",
    aucune: "No operator whose retained headquarters is in this country, that day.",
    /** The companies tied to the country whose retained seat is elsewhere (chantier 8, E.1). */
    liees: "Operators tied to this country, whose retained headquarters is elsewhere",
    lieesNote:
      "Their headquarters, or their parent company’s, is in this country; the retained headquarters is the farther of the two, so another country. Their domains are counted in that other country.",
    voirAussi: "See also",
  },
  /** The Atlas (D.2): the question, the headline figure and its neighbours, the globe and its table. */
  atlas: NAVIGATEUR_EN.atlas,
  /**
   * The home page's way in (chantier 8, E.3 and H.2): three sentences that say what is measured, how, and why it matters,
   * with a link to the stakes and one to the method; and the main entrances, each in one short line.
   */
  accueil: {
    demarche: {
      mesure:
        "Every day, Sovermap records, for each French government website, who hosts or delivers it, which parent company that operator depends on, and the country of both headquarters.",
      comment:
        "It queries the public DNS and links each operator to its parent company from public sources, and never connects to the websites.",
      enjeu: "The country where a company is headquartered can decide which law applies to the data it holds.",
      lienEnjeux: "The stakes",
      lienMethode: "The method",
    },
    entrees: {
      titre: "Explore",
      nom: { pays: "Countries of headquarters" },
      phrase: {
        ministeres: "Who serves the websites of each ministry and each State service.",
        societes: "The companies and bodies that serve the websites, and their parent companies.",
        territoires: "The websites of regions, departments, communes and groups of communes, on a map.",
        demarches: "The most used online procedures, and who serves their address.",
        pays: "The globe, and the table of the countries where the headquarters are.",
        donnees: "The day’s files, to download and reuse freely.",
      },
    },
  },
  /** The search (D.2, R4). */
  recherche: NAVIGATEUR_EN.recherche,
  /** The map of the territories, in its proposals (rule 0.4 of chantier 4). */
  carteTerritoires: CARTE_TERRITOIRES_EN,
  carteLire: {
    titre: "How to read this map",
    couleur:
      "The colour gives the share of the territory’s domains whose retained headquarters, the company’s or its parent company’s, is outside the European Union, confirmed or probable (the home page is stricter and counts only the confirmed ones).",
    hachures: (seuil: string) => `A hatched territory has fewer than ${seuil} domains: its share is not given.`,
    usage:
      "Choose a territory on the map, or with the keyboard in the list beside it: its figures appear and the map does not move. To go down to the departments, then to the communes, use the button that says so. On a phone, two fingers zoom and move the map; “Recenter” puts it back.",
  },
  /** The field that narrows the domains of a company's page (F.5). */
  filtreListe: NAVIGATEUR_EN.filtreListe,
  outilsTableau: NAVIGATEUR_EN.outilsTableau,
  /**
   * The figure's history, a section of the Quality page (owner's decision of 04/12/2026: nothing on the home page): only
   * days measured with the same method and the same referentials, one bar for each, on a scale that starts at zero.
   */
  historique: {
    titre: "The figure over time",
    compare: (methode: string, premier: string, ecartes: boolean, autres: boolean, recalcules = false) =>
      `${
        recalcules
          ? `Comparable days: same method${methode === "" ? "" : ` (${methode})`} and same referentials`
          : `Days measured with the same method${methode === "" ? "" : ` (${methode})`} and the same referentials`
      }${
        autres
          ? "; some days are not comparable and are not shown"
          : ecartes
            ? `; those before ${premier} are not comparable and are not shown`
            : ""
      }.`,
    compareUn: (methode: string, ecartes: boolean, autres: boolean) =>
      `Only one day is comparable for now${methode === "" ? "" : ` (method ${methode})`}${
        autres
          ? "; some days are not comparable and are not shown"
          : ecartes
            ? "; those before it are not comparable and are not shown"
            : ""
      }.`,
    recalcules: (nombre: number, premier: string, dernier: string) =>
      nombre === 1
        ? `${premier} is a recomputed day: redone with today’s method and referentials, from the data published that day.`
        : `${nombre} days, from ${premier} to ${dernier}, are recomputed: redone with today’s method and referentials, from the data published that day.`,
    barres: {
      date: (date: string) => `at least, on ${date}`,
      entre: (jours: number, bas: string, haut: string) =>
        `Over the ${jours} days shown, the figure stayed between ${bas} and ${haut}.`,
      stable: (jours: number, valeur: string) => `Over the ${jours} days shown, the figure did not move: ${valeur}.`,
      valeurs: "The values, day by day",
      jour: (date: string, pourcent: string) => `${date}: at least ${pourcent}`,
      jourRecalcule: (date: string, pourcent: string) => `${date}: at least ${pourcent} (recomputed day)`,
    },
  },
} as const satisfies Dictionnaire;
