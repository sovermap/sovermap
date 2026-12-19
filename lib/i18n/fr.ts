// French dictionary: the one source of every text shown or read aloud by the site, metadata included. No text is
// written in a component: `npm run lint:design` refuses it (DESIGN.md §9). English (decision D5, chantier T11; plan K)
// follows this file key for key: lib/i18n/en.ts (tests/i18n-parite.test.ts). French typography: a non-breaking space
// before « : ; ! ? » and inside « », compound names never split (DESIGN.md §6). The three sections that the browser
// also needs (globe, atlas, recherche) live in lib/i18n/navigateur.ts, taken here in their place.
import { abrege } from "./format";
import { NAVIGATEUR_FR } from "./navigateur";
import { CARTE_TERRITOIRES_FR } from "./navigateur-territoires";

const NBSP = " ";

/** « in » before a country's name, for the countries of the parent companies of the tables (a test holds the list). */
const DANS_LE_PAYS: Readonly<Record<string, string>> = {
  AT: "en Autriche",
  CA: "au Canada",
  CH: "en Suisse",
  CZ: "en Tchéquie",
  DE: "en Allemagne",
  FR: "en France",
  GB: "au Royaume-Uni",
  HU: "en Hongrie",
  IT: "en Italie",
  JE: "à Jersey",
  JP: "au Japon",
  LT: "en Lituanie",
  LU: "au Luxembourg",
  NL: "aux Pays-Bas",
  SE: "en Suède",
  US: "aux États-Unis",
};

export const fr = {
  site: {
    name: "Sovermap",
    question: `Qui héberge l’État${NBSP}?`,
    /** The home's visible heading: the name leads (chantier 6, H.1). */
    titreAccueil: `Sovermap${NBSP}— Qui héberge l’État${NBSP}?`,
    description: `Sovermap relève chaque jour, par le DNS, qui héberge les sites de l’État et les domaines publics français${NBSP}: société, maison mère et pays de leurs sièges.`,
    /** What Sovermap is, in one sentence: the same words on the About page, in the README, and in llms.txt. */
    definition: `Sovermap est un instrument de mesure public${NBSP}: chaque jour, par le DNS seulement, il relève qui héberge les sites de l’État et les domaines publics de la liste officielle, communes comprises, et montre la société ou l’organisme, sa maison mère et le pays de leurs sièges, chacun avec son niveau de preuve.`,
  },
  meta: {
    /** The title of a page, followed by the name of the site. */
    titre: (page: string) => `${page} · Sovermap`,
    accueil: `Sovermap — Qui héberge l’État${NBSP}?`,
    /**
     * The title of the tab and of the results of a search for the pages whose name alone says too little: it says what
     * the page holds, in the words one types. Keyed by the page's French address; the page's own title (its heading)
     * is unchanged.
     */
    titresDePages: {
      "/territoires": `Qui héberge les sites des collectivités${NBSP}?`,
      "/journal": `Le journal${NBSP}: changements d’hébergement des sites`,
      "/donnees": `Données ouvertes${NBSP}: hébergement des sites publics`,
      "/methode": `La méthode${NBSP}: mesurer qui héberge un site public`,
      "/demarches": `Démarches en ligne${NBSP}: qui héberge leurs sites${NBSP}?`,
      "/pourquoi-ca-compte": `Les enjeux${NBSP}: le pays du siège d’un hébergeur`,
    } as Readonly<Record<string, string>>,
  },
  coque: {
    evitement: "Aller au contenu",
    logo: "Sovermap, accueil",
    /** The words that go with the logo's arc when it takes the accent: a thread outside the European Union. */
    filHorsUE: "Siège retenu hors de l’Union européenne",
    /** The navigation of the full site (DESIGN.md §9), behind an open door only. */
    navigation: {
      libelle: "Navigation principale",
      /** The compact menu's button, on a phone (DESIGN.md § 9), and the word it takes while the menu is open. */
      menu: "Menu",
      fermer: "Fermer",
      /** The search of the header: the word of its key (the lens alone on a phone: its name). */
      rechercher: "Rechercher",
      /** The breadcrumb's first crumb, on every page but the home page itself. */
      accueil: "Accueil",
      /** The three families of the menu (chantier 5, F): what the site shows, how to read it, the data behind it. */
      familles: { explorer: "Explorer", comprendre: "Comprendre", donnees: "Données" },
      ministeres: "Ministères",
      societes: "Sociétés",
      territoires: "Territoires",
      demarches: "Démarches",
      journal: "Journal",
      donnees: "Données ouvertes",
      qualite: "Qualité",
    },
    filAriane: "Fil d’Ariane",
    /**
     * The language switch (plan K; DESIGN.md §9: « FR · EN », the navigation's last item): each language's code, and its
     * name written in that language (the link's title). The same in every language.
     */
    langues: { fr: { code: "FR", nom: "Français" }, en: { code: "EN", nom: "English" } },
  },
  attente: {
    title: "En préparation",
    lead: "Sovermap mesurera chaque jour l’hébergement des sites publics français, couche par couche, avec ses sources et sa méthode.",
    status: "Le site n’est pas encore ouvert. Aucune donnée n’est publiée pour l’instant.",
    /** The text alternative of the waiting page's share image (public/partage.png). */
    partage: `Sovermap · Qui héberge l’État${NBSP}? Le site est en préparation.`,
  },
  /**
   * The share images of the full site (D.7, proposal A « la question »: public/partage/<type>.png, drawn by
   * scripts/design/partage.ts), one per kind of page: its kind, its question, one sentence; and their text alternative.
   */
  partage: {
    accueil: {
      etiquette: "Atlas",
      question: `Qui héberge l’État${NBSP}?`,
      phrase: `Chaque site public français${NBSP}: la société qui le sert, sa maison mère et les pays de leurs sièges, jour après jour.`,
    },
    radiographie: {
      etiquette: "Radiographie",
      question: `Qui héberge ce site${NBSP}?`,
      phrase: "Du nom du site au pays du siège de la société qui le sert, couche par couche, chacune avec sa source.",
    },
    ministere: {
      etiquette: "Ministère",
      question: `Qui héberge ses sites${NBSP}?`,
      phrase: `Les sites d’un ministère${NBSP}: l’exploitant de chacun, sa maison mère et les pays de leurs sièges.`,
    },
    societe: {
      etiquette: "Exploitant",
      question: `Quels sites publics sert-il${NBSP}?`,
      phrase: "Les domaines qu’il sert, sa chaîne de propriété jusqu’à la maison mère, et le pays de son siège.",
    },
    pays: {
      etiquette: "Pays du siège",
      question: `Quels sites publics dépendent de ses exploitants${NBSP}?`,
      phrase: "Le pays du siège, jamais l’emplacement des serveurs.",
    },
    alt: (etiquette: string, question: string) => `Sovermap · ${etiquette}${NBSP}: ${question}`,
  },
  /** The text pages (part E): their shared words. Each page's own words: lib/i18n/fr-textes.ts. */
  textes: {
    sources: "Les sources",
    /** The contents of a long text page (F.9): the title of the list above its sections' titles. */
    sommaire: "Sommaire",
    revision: (date: string) => `Dernière modification${NBSP}: ${date}.`,
  },
  footer: {
    independent: "Site indépendant, sans lien avec l’État.",
    /** The links to the text pages, behind an open door. */
    liens: "Pages du site",
  },
  notFound: {
    code: "404",
    title: "Page introuvable",
    lead: "Cette adresse ne correspond à aucune page de Sovermap.",
    back: "Retour à l’accueil",
  },
  /** « Citer cette page » (point 13, § 10): the page's title, the date of its data and its address, as plain text. */
  citer: {
    titre: "Citer cette page",
    /** Before the address, which follows in its own element (it may wrap anywhere), then a full stop. */
    modele: (titre: string, date: string) => `Sovermap, «${NBSP}${titre}${NBSP}», données du ${date}, `,
    fin: ".",
    /** The browser's own share sheet, when it has one (point 13, § 10). */
    partager: "Partager",
  },
  globe: NAVIGATEUR_FR.globe,
  /** Every page of the full site (plan § 6, point 2). */
  fraicheur: {
    derniereCollecte: (date: string) => `Dernière collecte${NBSP}: ${date}`,
    dateHeure: (date: string, heure: string) => `${date}, ${heure}${NBSP}UTC`,
    enRetard: "Données en retard",
    retard: `Aucune collecte depuis plus de 36${NBSP}h.`,
  },
  /** The Quality page (D.2, EX-16): what the day's collection measured and how it was checked. */
  qualite: {
    titre: "Qualité et fraîcheur",
    description: `La qualité des données du jour${NBSP}: la date de la dernière collecte, l’âge de chaque source, la couverture, les échecs et les contrôles qui ont validé la collecte.`,
    chapo: "Ce que la collecte du jour a mesuré, comment elle a été contrôlée, et l’âge de chacune de ses sources.",
    nonPublie: "non publié",
    /** The day and the end of the collection (the day's state says when it ended, not when it was published). */
    entete: (date: string, heure: string) => `Collecte du ${date}, finie à ${heure}${NBSP}UTC`,
    /** A time in UTC, never cut from its zone. */
    heureUtc: (heure: string) => `${heure}${NBSP}UTC`,
    jours: (n: number) => (n === 1 ? "1er jour publié" : `${n}${NBSP}jours publiés de suite`),
    sections: {
      collecte: "La collecte",
      couverture: "La couverture",
      echecs: "Les échecs",
      controles: "Les contrôles",
      gardeFous: "Les garde-fous",
      sources: "Les sources",
      jours: `Les 7${NBSP}derniers jours`,
    },
    /** The last seven days (B.4): one row a day; a day without a published collection is marked as such. */
    jours7: {
      intro: `Une ligne par jour${NBSP}: la collecte publiée ce jour-là, son heure de fin et sa durée. Un jour sans collecte publiée est marqué comme tel. La durée va du début de la collecte à la publication, les attentes entre deux départs comprises.`,
      jour: "Jour",
      etat: "État",
      fin: "Fin de la collecte",
      duree: "Durée",
      publiee: "publiée",
      nonPublie: "non publiée",
    },
    collecte: {
      debut: "Début",
      fin: "Fin",
      duree: "Durée",
      point: "Point de mesure",
      /** What the data call « serveur de GitHub Actions (…) », said in plain words (chantier 6, F.4). */
      pointGithub: "Un serveur de GitHub, qui lance la mesure tout seul",
      methode: "Méthode",
    },
    couverture: {
      noms: "Noms mesurés",
      surListe: (n: string) => `sur ${n}${NBSP}noms de la liste`,
      domaines: "Domaines",
      dontEtat: "dont domaines de l’État, avec ou sans site",
    },
    echecs: {
      noms: "Noms en échec",
      repliDomaines: "Domaines auxquels Quad9 a répondu après un échec",
      repliNoms: "Noms de sites auxquels Quad9 a répondu après un échec",
      parCode: "Par code",
      /** The codes of a failure, in plain words: the codes themselves stay in the published data (chantier 6, F.4). */
      codes: {
        SERVFAIL: "Le serveur de noms n’a pas pu répondre",
        TIMEOUT: "Aucune réponse dans le temps prévu",
        REFUSED: "Le serveur a refusé de répondre",
        ERREUR: "Erreur pendant la mesure",
        ZONE_MUETTE: "Zone qui ne répond plus, questions suivantes non envoyées",
        SOUS_ZONE_MUETTE: "Partie de zone qui ne répond plus, questions suivantes non envoyées",
      } as Readonly<Record<string, string>>,
      autreCode: "Autre cause",
      pannes: "Domaines en panne confirmée",
    },
    controles: {
      temoins: "Résolveurs de contrôle (Quad9 et Cloudflare)",
      concordants: "concordants",
      discordants: "en désaccord",
      regle: `Règle «${NBSP}sous-zone interne${NBSP}»`,
      nomsEcartes: (n: string) => `${n}${NBSP}noms écartés`,
      controleRegle: (date: string, poses: string, avecAdresse: string) =>
        `${poses}${NBSP}noms soumis de nouveau à Quad9 le ${date}${NBSP}; ${avecAdresse} avec une adresse`,
    },
    sources: {
      source: "Source",
      date: "Date",
      etat: "État",
      /** A source kept as a dated copy, not downloaded again that day: its date and its age in words (calculated at the build). */
      copie: (date: string, jours: number) =>
        jours === 0
          ? `copie du ${date}, d’aujourd’hui`
          : jours === 1
            ? `copie du ${date}, d’hier`
            : `copie du ${date}, il y a ${jours}${NBSP}jours`,
      /** What the status column says of a copy the site holds with its date (the lists and files it is made from). */
      copieEtat: "copie datée",
    },
    /** The guards of the day's collection and their limits (proposals B and C). */
    gardeFous: {
      echecs: "Échecs non confirmés par le résolveur de contrôle",
      pannes: "Domaines en panne confirmée",
      fraicheur: "Âge de la dernière collecte",
      heures: (h: string) => `${h}${NBSP}h`,
      limite: (s: string) => `limite${NBSP}: ${s}`,
      tenu: "dans la limite",
      depasse: "au-delà de la limite",
      lecture: (libelle: string, valeur: string, limite: string) => `${libelle}${NBSP}: ${valeur}, ${limite}.`,
      colonnes: { controle: "Contrôle", valeur: "Valeur", limite: "Limite", resultat: "Résultat" },
    },
  },
  /** The Radiographie of a domain (D.2; spec R2, R3, R5): its layers, from the site to the country of a seat. */
  radiographie: {
    titre: (domaine: string) => `${domaine}${NBSP}: qui héberge ce site${NBSP}?`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show (chantier 6, F.2). */
    ongletPage: (domaine: string) => [`${domaine}${NBSP}: qui héberge ce site${NBSP}?`, domaine] as const,
    description: (domaine: string) =>
      `Qui héberge ${domaine}${NBSP}? Son réseau, sa société, sa maison mère et leurs pays de siège${NBSP}: chaque couche avec sa source et sa date.`,
    surtitre: "Radiographie",
    chapo:
      "Les couches du site, de son nom au pays du siège de la société qui le sert. Chaque couche donne sa source, sa date et son niveau de confiance.",
    /** What the page does not show (spec EX-25), under its chapô, which says what it shows. */
    limites: `Cette fiche ne montre ni où se trouvent les serveurs, ni où sont stockées les données des usagers, ni si ce site respecte la loi${NBSP}; derrière un CDN, l’hébergeur d’origine n’est pas observable (voir `,
    limitesLien: "ce que Sovermap montre, et ce qu’il ne montre pas",
    limitesFin: ").",
    indisponible: "Les données de ce domaine n’ont pas pu être lues. Réessayez plus tard.",
    modes: { libelle: "Affichage", simple: "Simple", expert: "Expert" },
    collecte: (date: string) => `Collecte du ${date}`,
    couches: "Les couches",
    chaine: "La chaîne, du site au pays du siège",
    source: "Source",
    date: "Date",
    niveau: "Niveau",
    nonDetermine: "non déterminé",
    partiel: `Radiographie réduite ce jour-là${NBSP}: certaines listes peuvent être raccourcies.`,
    categories: {
      France: "France",
      "UE hors France": "UE hors France",
      "Europe hors UE": "Europe hors UE",
      "hors d'Europe": "hors d’Europe",
      "non déterminé": "non déterminé",
    },
    niveaux: { confirmé: "confirmé", probable: "probable", "non déterminé": "non déterminé" },
    /** A company and its country: « Celeste · France ». */
    societe: (nom: string, pays: string) => `${nom} · ${pays}`,
    /**
     * Beside a company whose parent's country gives its category: « Celeste · France (maison mère aux Pays-Bas) ». A
     * country not listed above keeps the plain form, « maison mère : … ».
     */
    societeSousMere: (societe: string, codeMere: string, paysMere: string) => {
      const dans = DANS_LE_PAYS[codeMere];
      return `${societe} (maison mère${dans === undefined ? `${NBSP}: ${paysMere}` : ` ${dans}`})`;
    },
    /** An AS: « AS34177 », and its holder when the day's index publishes it. */
    as: (numero: number, titulaire: string | null) =>
      titulaire === null ? `AS${numero}` : `AS${numero} · ${titulaire}`,
    liste: (valeurs: readonly string[]) => valeurs.join(", "),
    /** A list whose items hold commas. */
    listeLongue: (valeurs: readonly string[]) => valeurs.join(`${NBSP}; `),
    site: "Le site",
    resolveurs: { quad9: "Quad9", cloudflare: "Cloudflare" },
    /** « Niveau : probable », « Preuve : AS34177 ». */
    champ: (libelle: string, valeur: string) => `${libelle}${NBSP}: ${valeur}`,
    /** « Périmètre « État » (domaine en .gouv.fr, Référentiel de la DILA) ». */
    avecRaisons: (perimetre: string, raisons: readonly string[]) =>
      raisons.length === 0 ? perimetre : `${perimetre} (${raisons.join(", ")})`,
    /** « Hébergé par Celeste · France ». */
    role: (role: string, societe: string) => `${role} ${societe}`,
    domaine: {
      titre: "Le domaine",
      nomWeb: "Nom web",
      etat: "Site de l’État",
      horsEtat: "N’est pas un site de l’État",
      raisons: {
        "gouv.fr": "domaine en .gouv.fr",
        dila: "Référentiel de la DILA",
        sig: "Observatoire du SIG",
        mesr: "MESR",
      },
      ministeres: "Ministères",
      autresNoms: (n: number) => (n === 1 ? "1 autre nom mesuré" : `${n}${NBSP}autres noms mesurés`),
      provenances: {
        dinum: "Liste des noms de domaine des organismes publics (DINUM)",
        dila: "Référentiel de l’organisation administrative de l’État (DILA)",
        sig: "Observatoire de l’écosystème numérique de l’État, sites internet (SIG)",
        mesr: "Principaux établissements d’enseignement supérieur (MESR)",
        domaine: "Ajouté comme nom web de son domaine",
      },
      copies: (source: string, dates: readonly string[]) =>
        dates.length === 0
          ? source
          : dates.length === 1
            ? `${source}, copie du ${dates[0]}`
            : `${source}, copies du ${dates.slice(0, -1).join(", du ")} et du ${dates.at(-1)}`,
    },
    serveurs: {
      titre: "Les serveurs de noms",
      valeur: (n: number) => (n === 1 ? "1 serveur de noms" : `${n}${NBSP}serveurs de noms`),
      /** D.7: a sentence that explains, never a bare « réponses non validées » (the glossary says what DNSSEC is). */
      dnssecOui: `DNSSEC${NBSP}: le résolveur a pu vérifier les réponses de la zone.`,
      dnssecNon: `DNSSEC${NBSP}: le résolveur n’a pas pu vérifier les réponses de la zone (pas de signature publiée, ou signature non vérifiable). Sovermap ne juge pas ce point, il le décrit.`,
      dnssecLien: `Qu’est-ce que DNSSEC${NBSP}?`,
      source: "DNS, résolveur de la collecte",
    },
    adresses: {
      titre: "Les adresses",
      ok: "Le nom web répond",
      nxdomain: "Le nom web n’existe pas",
      nodata: "Le nom web existe, sans adresse",
      echec: "Le nom web ne répond pas ce jour-là",
      echecConfirme: (par: string) => `Le nom web ne répond pas ce jour-là, ce que ${par} confirme`,
      familleEnEchec: (famille: string) => `Adresses ${famille}${NBSP}: pas de réponse ce jour-là`,
      cname: "Chaîne CNAME",
      plages: "Plages d’adresses",
      plage: (debut: string, fin: string) => `${debut} à ${fin}`,
      controle: (resolveur: string, accord: boolean) =>
        accord
          ? `Contrôle par ${resolveur}${NBSP}: même réponse`
          : `Contrôle par ${resolveur}${NBSP}: réponse différente`,
      source: "DNS, résolveur de la collecte, et résolveur de contrôle",
    },
    reseau: {
      titre: "Le réseau",
      aucun: "Aucun réseau",
      enregistre: (pays: string) => `enregistré${NBSP}: ${pays}`,
      source: "IPtoASN et RIS du RIPE\u00a0NCC",
    },
    /** The same reasons in a few words, for a cell of a table (the territories' lists, the démarches). */
    raisonsCourtes: {
      "mere-non-trouvee": "maison mère non trouvée",
      "exploitant-inconnu": "réseau sans société reliée",
      "adresse-incomplete": "adresses incomplètes",
      "hotes-muets": "aucun serveur ne répond",
      "sans-adresse": "aucune adresse",
      desaccord: "résolveurs en désaccord",
      "sources-insuffisantes": "sources insuffisantes",
    },
    /** Why a verdict is « non déterminé » (D.7): one line for each reason, never a guess. */
    raisonTitre: "Pourquoi",
    raisons: {
      "mere-non-trouvee": `La société est connue, mais sa maison mère n’a pas été trouvée${NBSP}: on ne devine pas le pays à retenir.`,
      "exploitant-inconnu": `Un réseau n’est relié à aucune société${NBSP}: on ne sait pas encore qui l’exploite.`,
      "adresse-incomplete": `Une famille d’adresses (IPv4 ou IPv6) n’a pas répondu ce jour-là${NBSP}: rien n’est conclu.`,
      "hotes-muets": `Aucun des serveurs n’a répondu ce jour-là${NBSP}: le domaine est compté à part dans le chiffre de cette couche.`,
      "sans-adresse": `Aucune adresse à examiner${NBSP}: le serveur n’existe pas dans le DNS, ou il n’a pas d’adresse. C’est l’état du DNS du site, pas une mesure manquée.`,
      desaccord: `Le résolveur de contrôle ne voit pas les mêmes sociétés que le premier${NBSP}: on ne tranche pas, et le niveau reste non déterminé. Le DNS du site répond différemment selon qui le demande.`,
      "sources-insuffisantes": "Un maillon de la chaîne n’a pas assez de sources.",
    },
    exploitant: {
      titre: "L’exploitant",
      role: { "hébergé par": "Hébergé par", "diffusé par": "Diffusé par" },
      preuve: "Preuve",
      aucune: "Aucun exploitant établi",
      /** A network that no company of the table is linked to (D.2, method 0.4): said, never guessed. */
      sansSociete: "Aucune société reliée à ce réseau",
      source: "Les tables de la méthode",
    },
    mere: {
      titre: "La maison mère",
      sommet: (nom: string) => `${nom}, au sommet de sa chaîne`,
      nomNonPublie: "nom non publié ce jour-là",
      /** The company is known, its parent was searched for and not found (D.2, method 0.4). */
      nonTrouvee: (date: string | null) => (date === null ? "non trouvée" : `non trouvée au ${date}`),
      /** « qui possède qui »: « OVH SAS → OVH Groupe ». */
      chaine: (noms: readonly string[]) => noms.join(" → "),
    },
    pays: {
      titre: "Le pays du siège",
      /** « États-Unis · hors d’Europe »; « France » once, never « France · France ». */
      valeur: (pays: string, categorie: string) => (pays === categorie ? pays : `${pays} · ${categorie}`),
      /** Both seats, when the company's and its ultimate parent's differ (rule C2-4: the farther one is retained). */
      deuxSieges: (paysSociete: string, paysMere: string) =>
        `Siège de la société${NBSP}: ${paysSociete}${NBSP}; de sa maison mère${NBSP}: ${paysMere}.`,
      sansMere: "Maison mère non trouvée.",
      /** The chain's summary: the company's country, its parent company not found. */
      valeurSansMere: (pays: string) => `${pays} (maison mère non trouvée)`,
      /** A company whose parent was not found: its own country is shown, never ranked as the retained seat. */
      societeSeule: (paysSociete: string, date: string | null) =>
        `Siège de la société${NBSP}: ${paysSociete}${NBSP}; maison mère non trouvée${date === null ? "" : ` au ${date}`}.`,
    },
    cdn: {
      titre: "Le CDN",
      aucun: "Aucun CDN reconnu",
      methode: { cname: "reconnu par son CNAME", plage: "reconnu par sa plage d’adresses", as: "reconnu par son AS" },
      source: "La table des CDN de la méthode et les listes officielles des fournisseurs",
    },
    secnumcloud: {
      titre: "Les offres SecNumCloud",
      valeur: "Les qualifications ne sont pas reliées aux sociétés dans les données publiées.",
      source: "Catalogue des services qualifiés de l’ANSSI",
    },
    messagerie: {
      titre: "La messagerie",
      aucun: "Aucun serveur de messagerie",
      nul: "Ce domaine ne reçoit pas de courriel",
      echec: "Pas de réponse ce jour-là",
    },
    verifier: {
      titre: "Vérifiez vous-même",
      chapo: "Les mêmes questions DNS, posées depuis votre ordinateur au résolveur public Quad9.",
      windows: "Windows (PowerShell)",
      macLinux: "macOS et Linux",
      /** The commands: values, never translated. */
      commandeWindows: (type: string, nom: string) => `Resolve-DnsName -Name ${nom} -Type ${type} -Server 9.9.9.9`,
      commandeDig: (type: string, nom: string) => `dig ${type} ${nom} @9.9.9.9`,
    },
  },
  /** The companies (D.2, R9): who hosts or delivers the measured sites, who owns whom. */
  societes: {
    titre: "Les sociétés et organismes",
    /** The title of the list's page for the engines; its heading stays « Les sociétés et organismes ». */
    titreMeta: "Les sociétés et organismes qui servent les sites publics",
    /** The breadcrumb of the list and of each operator's page (the navigation keeps « Sociétés », DESIGN.md §8). */
    miette: "Sociétés et organismes",
    description: `Les sociétés et organismes publics qui hébergent ou diffusent les sites publics mesurés par Sovermap${NBSP}: qui possède qui, et les pays de leur siège et de celui de leur maison mère.`,
    chapo:
      "Les sociétés et les organismes publics qui hébergent ou diffusent les sites mesurés, dans l’ordre alphabétique.",
    entete: (n: string) => `${n}${NBSP}sociétés et organismes`,
    domaines: (n: number, texte: string) => (n === 1 ? "1 domaine servi" : `${texte}${NBSP}domaines servis`),
    /** The views and the search of a long list of domains (F.5). */
    filtre: {
      titre: "Voir les domaines",
      tout: (n: string) => `Tous (${n})`,
      etat: (n: string) => `Sites de l’État (${n})`,
      autres: (n: string) => `Autres sites publics (${n})`,
    },
    /** The ministries linked to the « État » perimeter domains of a company's page (F.5): all of them, never a ranking. */
    parMinistere: {
      titre: "Les domaines de l’État, par ministère",
      note: (n: string) =>
        `Parmi les ${n}${NBSP}domaines de l’État servis, les ministères ou services auxquels le Référentiel de la DILA les rattache, dans l’ordre alphabétique, sans classement. Un domaine peut compter pour plusieurs.`,
      /** What the list leaves out: the domains that the Référentiel links to no ministry (shown only when there are some). */
      sansRattachement: (n: number, texte: string, total: string) =>
        n === 1
          ? `1 de ces ${total}${NBSP}domaines n’a aucun rattachement à un ministère.`
          : `${texte} de ces ${total}${NBSP}domaines n’ont aucun rattachement à un ministère.`,
    },
    siege: (pays: string, categorie: string) =>
      `Siège retenu${NBSP}: ${pays === categorie ? pays : `${pays} · ${categorie}`}`,
    siegeExplication: `Le siège retenu est celui de la société ou celui de sa maison mère, selon le plus éloigné de la France${NBSP}: hors de l’Union européenne avant l’Union, l’Union avant la France. C’est lui qui fait la catégorie.`,
    /** The company's own country, its parent company not found (D.7: a company's country is always shown). */
    siegeSansMere: (pays: string) => `${pays} (maison mère non trouvée)`,
    /** The table's columns (point 11, Q2 A). */
    colonnes: { societe: "Société ou organisme", siege: "Siège retenu", domaines: "Domaines servis" },
    /** The seat in the table's column, whose header already names it. */
    siegeCourt: (pays: string, categorie: string) => (pays === categorie ? pays : `${pays} · ${categorie}`),
    /** The mark drawn before the seat in the list (chantier 6, F.6), and said in words to the readers who do not see it. */
    preuve: { trouvee: "siège retenu établi", sans: "maison mère non trouvée", inconnue: "siège non déterminé" },
    /** The same, under the seat on each line, with what the country is the country of. */
    preuveLigne: {
      trouvee: "siège retenu établi",
      sans: "pays de la société, maison mère non trouvée",
      inconnue: "maison mère non trouvée, siège retenu non déterminé",
    },
    legendePreuve: "Repères du siège",
    tris: { nom: "Nom", domaines: "Domaines servis" },
    /** What the number of domains of each line counts (chantier 6, F.1). */
    baseListe: `Un domaine compte pour une société ou un organisme dès que son site, ses serveurs de noms ou son courriel passent par elle, quel que soit le niveau de confiance${NBSP}: un même domaine peut donc compter pour plusieurs d’entre eux.`,
    controleDetail: "Le détail et ses sources",
    controle: (texte: string) => `Contrôle${NBSP}: ${texte}`,
    controleDe: (nom: string, texte: string) => `Contrôle de ${nom}${NBSP}: ${texte}`,
    surtitre: "Exploitant",
    titrePage: (nom: string) => `${nom}${NBSP}: les sites publics servis`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show (chantier 6, F.2). */
    ongletPage: (nom: string) => [`${nom}${NBSP}: les sites publics servis`, nom] as const,
    /** A page of the list past the first: its number in its title (RGAA 8.6), never the first page's title twice. */
    titrePageSuite: (nom: string, p: number, n: number) =>
      `${nom}${NBSP}: les sites publics servis, page${NBSP}${p} sur${NBSP}${n}`,
    /** A view of the list (F.5): its own title, never the whole list's twice. */
    titrePageVue: (nom: string, vue: "etat" | "autres") =>
      `${nom}${NBSP}: ${vue === "etat" ? "les sites de l’État servis" : "les autres sites publics servis"}`,
    descriptionPage: (nom: string) =>
      `Les sites publics servis par ${abrege(nom, 45)}${NBSP}: les domaines, la chaîne de propriété, et les pays du siège et de celui de la maison mère.`,
    pays: (pays: string) => `Pays${NBSP}: ${pays}`,
    chaine: "Qui possède qui",
    sommet: "Au sommet de sa chaîne.",
    mereInconnue: `Maison mère non trouvée${NBSP}: aucune source permise ne l’établit.`,
    mereCherchee: (date: string) => `Maison mère cherchée sans résultat au ${date}.`,
    chaineNonPubliee: "Chaîne de propriété non publiée ce jour-là.",
    listeDomaines: "Les domaines servis",
    base: "Un domaine compte ici dès que son site, ses serveurs de noms ou son courriel passent par cet exploitant, quel que soit le niveau de confiance.",
    page: (p: number, n: number) => `Page ${p} sur ${n}`,
    precedente: "Page précédente",
    suivante: "Page suivante",
    pagination: "Pages de la liste",
    source: { avant: "Source\u00a0: ", lien: "la méthode de Sovermap", apres: " et la collecte du jour." },
  },
  /** The démarches' page (C.8, D.2): the online démarches of the DINUM's Observatoire, the most used first. */
  demarches: {
    titre: "Les démarches en ligne",
    description: `Les démarches en ligne les plus utilisées, suivies par l’Observatoire de la DINUM${NBSP}: le nom de leur adresse, et qui le sert ce jour-là.`,
    chapo:
      "Les démarches en ligne que suit l’Observatoire de la qualité des démarches en ligne de la DINUM, les plus utilisées d’abord, d’après la volumétrie de l’édition. Pour chacune, le nom de son adresse et l’exploitant qui le sert le jour de la collecte. Sovermap ne dit rien de la qualité d’une démarche.",
    entete: (n: string, edition: string, periode: string) =>
      `${n}${NBSP}démarches, d’après l’édition ${edition} (${periode})`,
    /** The name of the table's frame, which scrolls sideways when the table is wider than the page. */
    tableau: "Tableau des démarches en ligne",
    tris: { nom: "Nom de la démarche", volume: "Volumétrie" },
    colonnes: {
      demarche: "Démarche",
      perimetre: "Ce que couvre l’Observatoire",
      volume: "Volumétrie",
      adresse: "Nom de son adresse",
      servie: "Servie par",
      siege: "Siège retenu",
    },
    sansVolume: "non publiée",
    sansAdresse: "aucune adresse utilisable",
    nonMesure: "nom non mesuré",
    sansSociete: "exploitant non déterminé",
    /** The state of the name of its address, when it does not answer with addresses. */
    etats: {
      nxdomain: "le nom n’existe pas",
      nodata: "le nom existe, sans adresse",
      echec: "ne répond pas ce jour-là",
    },
    partiel: "radiographie réduite ce jour-là",
    /** Between two companies that serve one name. */
    separateur: ", ",
    /** A note after a value: « (nom non mesuré) ». */
    note: (texte: string) => `(${texte})`,
    source: (edition: string, periode: string) =>
      `Source${NBSP}: DINUM, Observatoire de la qualité des démarches en ligne, édition ${edition} (${periode}), Licence Ouverte 2.0${NBSP}; la mesure des noms, Sovermap.`,
    /** The link from the ministries' list. */
    lien: "Voir aussi les démarches en ligne les plus utilisées, et qui sert chacune.",
  },
  /** The ministries (D.2, R8): the sites the DILA's Référentiel links to each ministry, and who serves them. */
  ministeres: {
    titre: "Les ministères",
    /** The title of the list's page for the engines, which takes the words searched; its heading stays « Les ministères ». */
    titreMeta: `Les ministères${NBSP}: qui héberge leurs sites${NBSP}?`,
    description: `Les ministères et les services de l’État auxquels le Référentiel de la DILA rattache des sites${NBSP}: qui les héberge ou les diffuse, et le pays de son siège ou de sa maison mère.`,
    chapo:
      "Les ministères et les services de l’État auxquels le Référentiel de l’organisation administrative de l’État (DILA) rattache des sites mesurés, dans l’ordre alphabétique.",
    entete: (n: string) => `${n}${NBSP}ministères et services`,
    /** On the English page only (F.15): the official names stay in French, each with a short descriptive translation. */
    traductionNote: `Les noms officiels restent en français${NBSP}; la traduction sous chaque nom est descriptive, ce n’est pas un nom officiel.`,
    traduction: (en: string) => `En anglais, description${NBSP}: ${en}. Ce n’est pas un nom officiel.`,
    domaines: (n: number, texte: string) => (n === 1 ? "1 domaine" : `${texte}${NBSP}domaines`),
    /** The table's columns (point 11, Q2 A). */
    colonnes: { ministere: "Ministère ou service", domaines: "Domaines" },
    surtitre: "Ministère",
    /**
     * Above an entry of the list that is no ministry (the SGDSN, the CNCT…): an « administration centrale » of the DILA's
     * Référentiel with no ministry above it (E.1, on the real data). Its own name follows.
     */
    surtitreService: "Administration centrale",
    titrePage: (nom: string) => `${nom}${NBSP}: qui héberge ses sites${NBSP}?`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show (chantier 6, F.2). */
    ongletPage: (nom: string) => [`${nom}${NBSP}: qui héberge ses sites${NBSP}?`, nom] as const,
    descriptionPage: (nom: string) =>
      `${abrege(nom, 45)}${NBSP}: l’hébergement de ses sites, la société ou l’organisme qui sert chacun d’eux, et le pays de son siège ou de celui de sa maison mère.`,
    repartition: "Le pays du siège retenu",
    repartitionNote:
      "Pour chaque domaine, l’exploitant qui sert son nom web (celui qui le diffuse quand un CDN s’interpose, sinon celui qui l’héberge), quel que soit le niveau de confiance. Le chiffre de l’accueil, lui, sépare le confirmé du probable.",
    groupes: "Les domaines, par exploitant",
    sansSociete: "Exploitant non déterminé",
    ligne: (categorie: string, n: string) => `${categorie}${NBSP}: ${n}`,
    /** « Who serves its sites, and from where »: one sentence, then the operators in a table (chantier 5, G; DESIGN.md §5). */
    serveurs: {
      titre: "Qui sert ses sites, et d’où",
      colonnes: { exploitant: "Exploitant", siege: "Siège retenu", sites: "Sites", part: "Part" },
      /** The line that adds up the operators past the first ten. */
      autres: (n: number) => (n === 1 ? "1 autre exploitant" : `${n}${NBSP}autres exploitants`),
      moinsDeUn: `<${NBSP}1${NBSP}%`,
      /** The reading sentence: the sites by seat, then the operator that serves the most. */
      phrase: (total: number, texte: string, parties: string, premier: string | null) =>
        `Sur ${texte}${NBSP}${total === 1 ? "site" : "sites"}${NBSP}: ${parties}.${premier === null ? "" : ` ${premier}`}`,
      parties: {
        france: (n: string) => `${n} servis depuis la France`,
        /** The singular agrees: one site, « servi ». */
        franceUn: "1 servi depuis la France",
        ue: (n: string) => `${n} depuis le reste de l’Union européenne`,
        europe: (n: string) => `${n} depuis le reste de l’Europe`,
        monde: (n: string) => `${n} depuis le reste du monde`,
        inconnu: (n: string) => `${n} sans siège déterminé`,
      },
      premier: (nom: string, n: number, texte: string) =>
        `Premier exploitant${NBSP}: ${nom}, ${n === 1 ? "1 site" : `${texte}${NBSP}sites`}.`,
    },
    source: `Source${NBSP}: Référentiel de l’organisation administrative de l’État (DILA), et collecte du jour.`,
    /** « Comparer deux ministères » (R13; brief of chantier 3, E.3): facts side by side, never a ranking. */
    comparer: {
      titre: "Comparer deux ministères",
      description: `Deux ministères ou services de l’État côte à côte${NBSP}: le nombre de leurs domaines, le pays du siège retenu pour chacun, et les exploitants qui en servent le plus.`,
      chapo:
        "Deux ministères ou services de l’État côte à côte, d’après la collecte du jour. Des faits, jamais un classement.",
      // The list holds the Prime Minister and services too (the page of the ministries says « ministères et services »).
      premier: "Premier ministère ou service",
      second: "Second ministère ou service",
      bouton: "Comparer",
      /** The empty choice of each list, before one is made. */
      choixVide: "—",
      /** Between a company and its number of domains. */
      separateur: `${NBSP}: `,
      choisir: `Choisissez deux ministères ou services différents, puis «${NBSP}Comparer${NBSP}».`,
      tableau: "Les domaines de chaque ministère ou service, par pays du siège retenu",
      categorie: "Pays du siège retenu",
      total: "Tous les domaines",
      // The ministry's official name stands alone (« Ministère des Transports » takes no article inside a sentence).
      exploitants: (nom: string) => `${nom}${NBSP}: les exploitants qui servent le plus de domaines`,
      exploitantsNote: `Au plus cinq, du plus grand nombre de domaines au plus petit${NBSP}; l’exploitant qui sert le nom web de chaque domaine.`,
      domaines: (n: number) => (n === 1 ? "1 domaine" : `${n}${NBSP}domaines`),
      lien: "Comparer deux ministères",
      lienDepuis: "Comparer avec un autre ministère ou service",
    },
  },
  /**
   * The territories (D.2, decision C2-2; addresses: spec EX-26): the sites of the local authorities by région,
   * département, commune and group of communes. Facts, never a ranking: lists in the order of their names.
   */
  territoires: {
    titre: "Les territoires",
    description: `Les sites des collectivités territoriales, par région, département, commune et groupement de communes${NBSP}: qui les sert, et les pays des sièges.`,
    chapo:
      "Les sites des collectivités mesurés par Sovermap, rangés par région, département, commune et groupement de communes, d’après l’annuaire de l’administration. Des faits, jamais un classement.",
    surtitres: {
      region: "Région",
      departement: "Département",
      collectivite: "Collectivité d’outre-mer",
      commune: "Commune",
      groupement: "Groupement de communes",
    },
    titrePage: (nom: string) => `${nom}${NBSP}: qui héberge les sites de ses collectivités${NBSP}?`,
    titreCommune: (nom: string) => `${nom}${NBSP}: qui héberge les sites de la commune${NBSP}?`,
    titreGroupement: (nom: string) => `${nom}${NBSP}: qui héberge ses sites${NBSP}?`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show (chantier 6, F.2). */
    ongletRegion: (nom: string) =>
      [
        `${nom} (région)${NBSP}: qui héberge les sites de ses collectivités${NBSP}?`,
        `${nom} (région)${NBSP}: qui héberge ses sites${NBSP}?`,
        `${nom} (région)`,
      ] as const,
    ongletDepartement: (nom: string) =>
      [
        `${nom} (département)${NBSP}: qui héberge les sites de ses collectivités${NBSP}?`,
        `${nom} (département)${NBSP}: qui héberge ses sites${NBSP}?`,
        `${nom} (département)`,
      ] as const,
    ongletCommune: (nom: string) =>
      [
        `${nom}${NBSP}: qui héberge les sites de la commune${NBSP}?`,
        `${nom}${NBSP}: qui héberge ses sites${NBSP}?`,
        nom,
      ] as const,
    ongletGroupement: (nom: string) => [`${nom}${NBSP}: qui héberge ses sites${NBSP}?`, nom] as const,
    descriptionPage: (nom: string) =>
      `${nom}${NBSP}: les sites de ses collectivités mesurés par Sovermap, l’exploitant qui sert chacun et la catégorie du pays des sièges.`,
    regions: "Les régions",
    departements: "Les départements",
    outreMer: "Les collectivités d’outre-mer",
    regionUnique: `La région compte aussi les sites de sa collectivité${NBSP}: son total, celui de la carte, dépasse celui du département.`,
    conseilRegional: "Les sites du conseil régional",
    conseilDepartemental: "Les sites du conseil départemental",
    conseilCollectivite: "Les sites de la collectivité",
    communes: "Les communes",
    groupements: "Les groupements de communes",
    sites: "Les sites",
    colonnes: {
      region: "Région",
      departement: "Département",
      commune: "Commune",
      groupement: "Groupement de communes",
      domaine: "Domaine",
      categorie: "Siège retenu",
      domaines: "Domaines",
    },
    aucun: "Aucun site rattaché à ce territoire ce jour-là.",
    /** What a commune's page says first (chantier 8, E.1): how many sites, then how the retained seats divide. */
    resume: {
      sites: (n: number, texte: string) => (n === 1 ? "1 site mesuré" : `${texte} sites mesurés`),
      /** The sentence: « 3 sites mesurés. Siège retenu : 2 en France, 1 hors d’Europe. » */
      phrase: (sites: string, parts: string) => `${sites}. Siège retenu${NBSP}: ${parts}.`,
      parts: {
        France: (n: string) => `${n}${NBSP}en France`,
        "UE hors France": (n: string) => `${n}${NBSP}dans l’Union européenne hors France`,
        "Europe hors UE": (n: string) => `${n}${NBSP}en Europe hors Union européenne`,
        "hors d'Europe": (n: string) => `${n}${NBSP}hors d’Europe`,
        "non déterminé": (n: string) => `${n}${NBSP}non déterminé${n === "1" ? "" : "s"}`,
        "ne répond pas": (n: string) => `${n}${NBSP}${n === "1" ? "ne répond" : "ne répondent"} pas ce jour-là`,
      },
    },
    /** The territories above a commune, as links (chantier 8, E.1). */
    liens: {
      titre: "Voir aussi",
      departement: (nom: string) => `${nom} (département)`,
      region: (nom: string) => `${nom} (région)`,
      tous: "Tous les territoires",
    },
    /** A site whose web name did not answer that day: counted apart, never « non déterminé » (D.2). */
    neRepondPas: "ne répond pas ce jour-là",
    /** While the local directory has published no office (brief of chantier 3, E.1): why, and when it will come. */
    attenteAnnuaire: `Aucun site n’est encore rattaché à une collectivité${NBSP}: Sovermap rattache les sites aux collectivités par la base de données locales de l’annuaire de l’administration, qu’il relit chaque lundi.`,
    sansSiren: `Un groupement sans numéro SIREN dans l’annuaire n’a pas de page à lui${NBSP}: son nom n’est pas un lien.`,
    source: `Source${NBSP}: annuaire de l’administration, base de données locales (DILA), et Code officiel géographique (INSEE)${NBSP}; chaque rattachement est «${NBSP}probable${NBSP}» (une seule source).`,
    fond: `Fond de carte${NBSP}: IGN, ADMIN EXPRESS COG CARTO PE, édition novembre 2026, Licence Ouverte 2.0${NBSP}; contours simplifiés par Sovermap.`,
  },
  /** The journal (D.2, R10): the changes of hosting confirmed by two successive collections, day by day. */
  journal: {
    titre: "Le journal",
    description: `Les changements d’hébergement des sites publics, confirmés par deux collectes successives, jour par jour.`,
    chapo: "Les changements d’hébergement confirmés par deux collectes successives, jour par jour.",
    etatInitial: `État initial${NBSP}: le premier jour publié, rien à comparer.`,
    reglesChangees: `Ce jour n’est pas comparé à la veille${NBSP}: rien n’entre au journal.`,
    aucunDemenagement: `Une liste ou la méthode a changé ce jour-là${NBSP}: aucun déménagement sûr à signaler.`,
    seulsCertains: `Une liste ou la méthode a changé ce jour-là${NBSP}: seuls les déménagements sûrs sont montrés.`,
    /** Said once at the top of the list: the days without a change are said in one sentence under it (chantier 8, E.1). */
    noteJours: `Un jour où la méthode ou une liste change, le journal ne montre que les déménagements sûrs${NBSP}: un autre réseau et une autre société, vus deux jours de suite.`,
    autresJours: (n: number, texte: string) =>
      n === 1 ? "1 autre jour, sans changement à montrer." : `${texte}${NBSP}autres jours, sans changement à montrer.`,
    changements: (n: number, texte: string) =>
      n === 0
        ? "Aucun changement confirmé"
        : n === 1
          ? "1 changement confirmé"
          : `${texte}${NBSP}changements confirmés`,
    jour: (date: string) => `Le ${date}`,
    titreJour: (date: string) => `Le journal du ${date}`,
    descriptionJour: (date: string) => `Les changements d’hébergement des sites publics, confirmés le ${date}.`,
    couches: { adresses: "Les adresses", serveursDeNoms: "Les serveurs de noms", messagerie: "La messagerie" },
    /** One change said in a sentence (C.1 of chantier 5): who served, then who serves, with the seats' countries. */
    phrase: {
      heberge: (qui: string) => `hébergé par ${qui}`,
      diffuse: (qui: string) => `diffusé par ${qui}`,
      noms: (qui: string) => `noms gérés par ${qui}`,
      courriel: (qui: string) => `courriel reçu par ${qui}`,
      et: " et ",
      avecLieu: (nom: string, lieux: string) => `${nom} (${lieux})`,
      separateur: `${NBSP}; `,
      horsUE: (pays: string) => `${pays}, hors UE`,
      mere: (pays: string) => `maison mère${NBSP}: ${pays}`,
      mereNonTrouvee: "maison mère non trouvée",
      reseauSeul: (reseau: string) => `un réseau sans société reliée (${reseau})`,
      sansExploitant: "un exploitant non déterminé",
      muets: (n: number, total: number) =>
        `${n}${NBSP}serveur${n > 1 ? "s" : ""} sur ${total} sans exploitant identifié`,
      tousIdentifies: "tous les serveurs de nouveau identifiés",
      avantInconnu: "détail d’avant non disponible",
      sansDetail: "détail non disponible ce jour-là",
      serveurs: (n: number) => (n === 1 ? "1 serveur" : `${n}${NBSP}serveurs`),
      autreOrdre: "mêmes exploitants, dans un autre ordre",
      autreRepartition: "mêmes exploitants, répartis autrement entre les serveurs",
      autreClassement: "mêmes exploitants, classement différent",
      autreReseau: "mêmes exploitants, autre réseau de diffusion",
      precise: (phrase: string, detail: string) => `${phrase}${NBSP}: ${detail}`,
    },
    retour: "Tous les jours",
    /** The Journal's Atom feed (point 13, § 10). */
    flux: {
      titre: "Sovermap, le journal",
      auteur: "Sovermap",
      lien: "Le journal en flux Atom",
    },
  },
  /** A country (D.2, R7): the companies whose ultimate parent has its seat there. */
  pays: {
    surtitre: "Pays du siège",
    titrePage: (nom: string) => `${nom}${NBSP}: les sites publics servis par les exploitants de ce pays`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show (chantier 6, F.2). */
    ongletPage: (nom: string) =>
      [
        `${nom}${NBSP}: les sites publics servis par les exploitants de ce pays`,
        `${nom}${NBSP}: les sites publics servis`,
        nom,
      ] as const,
    descriptionPage: (nom: string) =>
      `${nom}${NBSP}: les exploitants dont le siège retenu y est (le leur ou celui de leur maison mère, le plus éloigné), et les domaines des sites publics qu’ils servent.`,
    honnetete:
      "Le pays du siège retenu (celui de l’exploitant ou de sa maison mère, le plus éloigné), pas l’emplacement des serveurs.",
    domaines: (n: string, etat: string) =>
      `${n}${NBSP}${n === "1" ? "domaine servi" : "domaines servis"}, dont ${etat}${NBSP}de l’État`,
    societes: "Les exploitants",
    base: `Un domaine compte ici dès que son site, ses serveurs de noms ou son courriel passent par l’un de ces exploitants, quel que soit le niveau de confiance. Le chiffre de l’accueil est plus étroit${NBSP}: il ne regarde que le site, et seulement ce qui est confirmé.`,
    aucune: "Aucun exploitant dont le siège retenu est dans ce pays, ce jour-là.",
    /** The companies tied to the country whose retained seat is elsewhere (chantier 8, E.1). */
    liees: "Les exploitants liés à ce pays, dont le siège retenu est ailleurs",
    lieesNote: `Leur siège, ou celui de leur maison mère, est dans ce pays${NBSP}; le siège retenu est le plus éloigné des deux, donc un autre. Leurs domaines sont comptés dans l’autre pays.`,
    voirAussi: "Voir aussi",
  },
  /** The Atlas (D.2): the question, the headline figure and its neighbours, the globe and its table. */
  atlas: NAVIGATEUR_FR.atlas,
  /**
   * The home page's way in (chantier 8, E.3 and H.2): three sentences that say what is measured, how, and why it matters,
   * with a link to the stakes and one to the method; and the main entrances, each in one short line.
   */
  accueil: {
    demarche: {
      mesure:
        "Chaque jour, Sovermap relève, pour chaque site de l’État, qui l’héberge ou le diffuse, de quelle maison mère dépend cet exploitant et le pays des deux sièges.",
      comment:
        "Il interroge le DNS public et relie chaque exploitant à sa maison mère à partir de sources publiques, sans jamais se connecter aux sites.",
      enjeu: "Le pays du siège d’une société peut décider du droit qui s’applique aux données qu’elle détient.",
      lienEnjeux: "Les enjeux",
      lienMethode: "La méthode",
    },
    entrees: {
      titre: "Explorer",
      nom: { pays: "Pays des sièges" },
      phrase: {
        ministeres: "Qui sert les sites de chaque ministère et de chaque service de l’État.",
        societes: "Les sociétés et organismes qui servent les sites, et leur maison mère.",
        territoires: "Les sites des régions, départements, communes et groupements de communes, sur une carte.",
        demarches: "Les démarches en ligne les plus utilisées, et qui sert leur adresse.",
        pays: "Le globe, et le tableau des pays où sont les sièges.",
        donnees: "Les fichiers du jour, à télécharger et à réutiliser librement.",
      },
    },
  },
  /** The search (D.2, R4). */
  recherche: NAVIGATEUR_FR.recherche,
  /** The map of the territories (chantier 4): the texts the browser also needs, in lib/i18n/navigateur-territoires.ts. */
  carteTerritoires: CARTE_TERRITOIRES_FR,
  /** How to read the territories' map, under it: shown by the server alone, so not in the browser's module. */
  carteLire: {
    titre: "Comment lire cette carte",
    couleur:
      "La couleur dit la part des domaines du territoire dont le siège retenu, celui de la société ou de sa maison mère, est hors de l’Union européenne, confirmé ou probable (l’accueil, plus strict, ne compte que le confirmé).",
    // The threshold is the one of the legend and of the hatching (`SEUIL_PEU_DE_DOMAINES`): given by the page, never written twice.
    hachures: (seuil: string) =>
      `Un territoire hachuré a moins de ${seuil}${NBSP}domaines${NBSP}: sa part n’est pas donnée.`,
    usage: `Choisissez un territoire sur la carte, ou au clavier dans la liste à côté${NBSP}: ses chiffres s’affichent et la carte ne bouge pas. Pour descendre aux départements, puis aux communes, utilisez le bouton qui le dit. Au téléphone, deux doigts zooment et déplacent la carte${NBSP}; «${NBSP}Recentrer${NBSP}» la remet à sa place.`,
  },
  /** The field that narrows the domains of a company's page (F.5). */
  filtreListe: NAVIGATEUR_FR.filtreListe,
  outilsTableau: NAVIGATEUR_FR.outilsTableau,
  /**
   * The figure's history, a section of the Quality page (owner's decision of 04/12/2026: nothing on the home page): only
   * days measured with the same method and the same referentials, one bar for each, on a scale that starts at zero.
   */
  historique: {
    titre: "Le chiffre dans le temps",
    /**
     * What the series compares, in one sentence. The method is the one the published file gives (without it, no
     * parenthesis); `ecartes`: days before the first one are left out, and the sentence dates them; `autres`: days after
     * the first one are left out too, and the sentence then says so without a date.
     */
    compare: (methode: string, premier: string, ecartes: boolean, autres: boolean, recalcules = false) =>
      `${
        recalcules
          ? `Jours comparables${NBSP}: même méthode${methode === "" ? "" : ` (${methode})`} et mêmes référentiels`
          : `Jours mesurés avec la même méthode${methode === "" ? "" : ` (${methode})`} et les mêmes référentiels`
      }${
        autres
          ? `${NBSP}; des jours ne sont pas comparables et ne sont pas montrés`
          : ecartes
            ? `${NBSP}; ceux d’avant le ${premier} ne sont pas comparables et ne sont pas montrés`
            : ""
      }.`,
    /** The same, while a single day is comparable. */
    compareUn: (methode: string, ecartes: boolean, autres: boolean) =>
      `Un seul jour est comparable pour l’instant${methode === "" ? "" : ` (méthode ${methode})`}${
        autres
          ? `${NBSP}; des jours ne sont pas comparables et ne sont pas montrés`
          : ecartes
            ? `${NBSP}; ceux d’avant ne sont pas comparables et ne sont pas montrés`
            : ""
      }.`,
    /** The days recomputed with the rules of today (K.2): how many, and from which day to which. */
    recalcules: (nombre: number, premier: string, dernier: string) =>
      nombre === 1
        ? `Le ${premier} est un jour recalculé${NBSP}: refait avec la méthode et les référentiels d’aujourd’hui, à partir des données publiées ce jour-là.`
        : `${nombre} jours, du ${premier} au ${dernier}, sont recalculés${NBSP}: refaits avec la méthode et les référentiels d’aujourd’hui, à partir des données publiées ce jour-là.`,
    barres: {
      date: (date: string) => `au moins, le${NBSP}${date}`,
      /** One sentence on how far the figure moved, over the days shown. */
      entre: (jours: number, bas: string, haut: string) =>
        `Sur les ${jours}${NBSP}jours montrés, le chiffre est resté entre ${bas} et ${haut}.`,
      stable: (jours: number, valeur: string) =>
        `Sur les ${jours}${NBSP}jours montrés, le chiffre n’a pas bougé${NBSP}: ${valeur}.`,
      valeurs: "Les valeurs, jour par jour",
      jour: (date: string, pourcent: string) => `${date}${NBSP}: au moins ${pourcent}`,
      jourRecalcule: (date: string, pourcent: string) => `${date}${NBSP}: au moins ${pourcent} (jour recalculé)`,
    },
  },
} as const;

export type Dictionary = typeof fr;
