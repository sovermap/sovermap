// French dictionary: the one source of every text shown or read aloud by the site, metadata included. No text is
// written in a component: `npm run lint:design` refuses it (DESIGN.md §9). English (plan K)
// follows this file key for key: lib/i18n/en.ts (tests/i18n-parite.test.ts). French typography: a non-breaking space
// before « : ; ! ? » and inside « », compound names never split (DESIGN.md §6). The three sections that the browser
// also needs (globe, atlas, recherche) live in lib/i18n/navigateur.ts, taken here in their place.
import { abrege } from "./format";
import { dansLePays } from "./lieux";
import { NAVIGATEUR_FR } from "./navigateur";
import { LISTES_FR } from "./navigateur-listes";
import { COQUE_FR, NOMS_COURTS } from "./navigateur-coque";
import { ENTETE_FR } from "./navigateur-entete";
import { MORCEAUX_FR } from "./navigateur-morceaux";
import { CARTE_CADRE, CARTE_LIRE_FR, CARTE_TERRITOIRES_FR } from "./navigateur-territoires";
import { REPONSES_FR } from "./reponses";

const NBSP = " ";

export const fr = {
  site: {
    name: "Sovermap",
    question: `Qui héberge l’État${NBSP}?`,
    /** The home's visible heading: the name leads. */
    titreAccueil: `Sovermap${NBSP}— Qui héberge l’État${NBSP}?`,
    description: ENTETE_FR.description,
    /** What Sovermap is, in three sentences: the same words on the About page, in the README, and in llms.txt. */
    definition:
      "Sovermap est un instrument de mesure public. Chaque jour, par le DNS seulement, il relève qui héberge les sites de l’État et des autres organismes publics français, communes comprises. Il montre l’exploitant, sa maison mère et le pays de leurs sièges, avec le niveau de preuve de chaque fait.",
  },
  meta: {
    /** The title of a page, followed by the name of the site. */
    titre: ENTETE_FR.titre,
    accueil: ENTETE_FR.accueil,
    /**
     * The title of the tab and of the results of a search for the pages whose name alone says too little: the page's name,
     * then what the page holds, in the words one types. Keyed by the page's French address.
     */
    titresDePages: {
      "/ministeres": `Ministères${NBSP}: qui héberge leurs sites${NBSP}?`,
      "/societes": `Sociétés et organismes${NBSP}: qui sert quels sites${NBSP}?`,
      "/territoires": `Territoires${NBSP}: qui héberge leurs sites publics${NBSP}?`,
      "/demarches": `Démarches en ligne${NBSP}: qui héberge leurs sites${NBSP}?`,
      "/journal": "Journal des changements d’hébergement",
      "/donnees": `Données ouvertes${NBSP}: qui héberge les sites publics`,
      "/qualite": `Qualité des données${NBSP}: les contrôles du jour`,
      "/methode": `Méthode${NBSP}: mesurer qui héberge un site public`,
      "/pourquoi-ca-compte": `Les enjeux${NBSP}: le pays du siège d’un hébergeur`,
      "/questions-frequentes": `Questions et glossaire${NBSP}: qui héberge l’État${NBSP}?`,
      "/sources": `Sources et licences${NBSP}: d’où viennent les données`,
    } as Readonly<Record<string, string>>,
  },
  coque: COQUE_FR.coque,
  attente: {
    title: "En préparation",
    lead: "Sovermap mesurera chaque jour l’hébergement des sites publics français, couche par couche, avec ses sources et sa méthode.",
    status: "Le site n’est pas encore ouvert. Aucune donnée n’est publiée pour l’instant.",
    /** The text alternative of the waiting page's share image (public/partage.png). */
    partage: ENTETE_FR.attente,
  },
  /**
   * The share images of the full site (D.7, proposal A « la question »: public/partage/<type>.png, drawn by
   * scripts/design/partage.ts), one per kind of page: its kind, its question, one sentence; and their text alternative.
   */
  partage: {
    accueil: {
      ...ENTETE_FR.partage.accueil,
      phrase: `Pour chaque site public mesuré${NBSP}: l’exploitant qui le sert, sa maison mère et les pays de leurs sièges, jour après jour.`,
    },
    radiographie: {
      ...ENTETE_FR.partage.radiographie,
      phrase: "Du nom du site au pays du siège de son exploitant, couche par couche, chacune avec sa source.",
    },
    ministere: {
      ...ENTETE_FR.partage.ministere,
      phrase: `Les sites d’un ministère${NBSP}: l’exploitant de chacun, sa maison mère et les pays de leurs sièges.`,
    },
    societe: {
      ...ENTETE_FR.partage.societe,
      phrase: "Les domaines qu’il sert, sa chaîne de propriété jusqu’à la maison mère, et le pays de son siège.",
    },
    pays: {
      ...ENTETE_FR.partage.pays,
      phrase: "Le pays du siège, jamais l’emplacement des serveurs.",
    },
    alt: ENTETE_FR.alt,
  },
  /** The text pages (part E): their shared words. Each page's own words: lib/i18n/fr-textes.ts. */
  textes: {
    /** On the map of the site, in French: its Radiographies are the ones that the index keeps. */
    autresSites: `Autres sites de l’État${NBSP}:`,
    sources: "Les sources",
    /** The contents of a long text page (F.9): the title of the list above its sections' titles. */
    sommaire: "Sommaire",
    revision: (date: string) => `Dernière modification${NBSP}: ${date}.`,
  },
  footer: COQUE_FR.footer,
  notFound: COQUE_FR.notFound,
  /** « Citer cette page »: the page's title, the date of its data and its address, as plain text. */
  citer: MORCEAUX_FR.citer,
  globe: NAVIGATEUR_FR.globe,
  /** Every page of the full site. */
  fraicheur: {
    derniereCollecte: (date: string) => `Dernière collecte${NBSP}: ${date}`,
    dateHeure: (date: string, heure: string) => `${date}, ${heure}${NBSP}UTC`,
    enRetard: "Données en retard",
    retard: `Aucune collecte depuis plus de 36${NBSP}h.`,
  },
  /** The Quality page (D.2, EX-16): what the day's collection measured and how it was checked. */
  qualite: {
    titre: COQUE_FR.coque.navigation.qualite,
    description:
      "Ce que la collecte du jour a mesuré, ce qui n’a pas répondu, les contrôles passés avant la publication et l’âge de chaque source.",
    nonPublie: "non publié",
    /** The day of the collection and the day it was published, most often the same. */
    entete: (date: string, publiee: string) =>
      date === publiee
        ? `La collecte du ${date} a été publiée le même jour.`
        : `La collecte du ${date} a été publiée le ${publiee}.`,
    /** After the sentence above: for how many days in a row. */
    jours: (n: number, texte: string) =>
      n === 1 ? "C’est le premier jour publié." : `Cela fait ${texte}${NBSP}jours publiés de suite.`,
    sections: {
      collecte: "La collecte",
      echecs: "Les échecs",
      gardeFous: "Les garde-fous",
      sources: "Les sources",
    },
    collecte: {
      methode: "Méthode",
    },
    couverture: {
      noms: "Noms interrogés",
      domaines: "Domaines",
      dontEtat: "dont domaines de l’État, avec ou sans site",
    },
    echecs: {
      noms: "Noms en échec",
      parCode: "Par code",
      /** The codes of a failure, in plain words: the codes themselves stay in the published data. */
      codes: {
        SERVFAIL: "Le serveur de noms n’a pas pu répondre",
        TIMEOUT: "Aucune réponse dans le temps prévu",
        REFUSED: "Le serveur a refusé de répondre",
        ERREUR: "Erreur pendant la mesure",
        ZONE_MUETTE: `La zone ne répondait plus${NBSP}: Sovermap a cessé de l’interroger`,
        SOUS_ZONE_MUETTE: `Une partie de la zone ne répondait plus${NBSP}: Sovermap a cessé de l’interroger`,
      } as Readonly<Record<string, string>>,
      autreCode: "Autre cause",
      pannes: "Domaines en panne confirmée",
    },
    controles: {
      temoins: "Résolveurs de contrôle (Quad9 et Cloudflare)",
      concordants: "concordants",
      discordants: "en désaccord",
    },
    sources: {
      source: "Source",
      date: "Date",
      etat: "État",
      /** What the collection says of a source's file, in words; a source it does not say is shown by its date alone. */
      etats: {
        "du jour": "téléchargement de cette collecte",
        "de la semaine": "de la semaine",
        "de la veille": "de la veille",
        "en échec": "en échec",
      } as Readonly<Record<string, string>>,
      /** The age of a source kept as a dated copy, not downloaded again that day (calculated at the build). */
      age: (jours: number) =>
        jours === 0 ? "copie d’aujourd’hui" : jours === 1 ? "copie d’hier" : `copie datée, il y a ${jours}${NBSP}jours`,
      /** What the status column says of a copy the site holds with its date (the lists and files it is made from). */
      copieEtat: "copie datée",
    },
    /** The guards of the day's collection and their limits (proposals B and C). */
    gardeFous: {
      echecs: "Échecs non confirmés par le résolveur de contrôle",
      pannes: "Domaines en panne confirmée",
      fraicheur: "Âge de la dernière collecte",
      heures: (h: string, min: string) => (min === "00" ? `${h}${NBSP}h` : `${h}${NBSP}h${NBSP}${min}`),
      limite: (s: string) => `limite${NBSP}: ${s}`,
      tenu: "dans la limite",
      depasse: "au-delà de la limite",
      lecture: (libelle: string, valeur: string, limite: string) => `${libelle}${NBSP}: ${valeur}, ${limite}.`,
      colonnes: { controle: "Contrôle", valeur: "Valeur", limite: "Limite", resultat: "Résultat" },
    },
  },
  /** The first words of the record pages and of the lists: the day's answer (lib/i18n/reponses.ts). */
  reponses: REPONSES_FR,
  /** The Radiographie of a domain (D.2; spec R2, R3, R5): its layers, from the site to the country of a seat. */
  radiographie: {
    titre: (domaine: string) => `${domaine}${NBSP}: qui héberge ce site${NBSP}?`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show. */
    ongletPage: (domaine: string) => [`${domaine}${NBSP}: qui héberge ce site${NBSP}?`, domaine] as const,
    description: (domaine: string) =>
      `Qui héberge ${domaine}${NBSP}? Son réseau, son exploitant, sa maison mère et le pays de leurs sièges. Chaque fait a sa source et sa date.`,
    surtitre: "Radiographie",
    /** What « hébergé par » means, and what the page does not say (spec EX-25), under its answer. */
    limites: `«${NBSP}Hébergé par${NBSP}» ou «${NBSP}diffusé par${NBSP}» veut dire que l’adresse du site mène au réseau de cet exploitant. Cette page ne dit pas où sont les serveurs, ni où sont gardées les données des usagers, ni si le site respecte la loi. Voir `,
    limitesLien: "ce que Sovermap montre, et ce qu’il ne montre pas",
    limitesFin: ".",
    indisponible: "Les données de ce domaine n’ont pas pu être lues. Réessayez plus tard.",
    modes: { libelle: "Affichage", simple: "Simple", expert: "Expert" },
    collecte: (date: string) => `Collecte du ${date}`,
    couches: "Les couches",
    chaine: "La chaîne, du site au pays du siège",
    /** The words of the chain's steps, and of its gate. */
    fil: {
      mere: "Maison mère",
      controle: "Contrôlé par",
      possede: "Possédé par",
      cetExploitant: "Cet exploitant",
      serveurs: "Serveurs de noms",
      reseau: "Réseau",
      horsUE: "hors de l’Union",
      celuiDeLExploitant: "celui de l’exploitant",
      resultat: {
        confirmé: "résultat confirmé",
        probable: "résultat probable",
        "non déterminé": "résultat non déterminé",
      },
    },
    source: "Source",
    date: "Date",
    niveau: "Niveau",
    nonDetermine: "non déterminé",
    partiel: `Radiographie réduite ce jour-là${NBSP}: certaines listes peuvent être raccourcies.`,
    categories: {
      France: "France",
      "UE hors France": "reste de l’Union",
      "Europe hors UE": "hors de l’Union, en Europe",
      "hors d'Europe": "hors d’Europe",
      "non déterminé": "non déterminé",
    },
    niveaux: { confirmé: "confirmé", probable: "probable", "non déterminé": "non déterminé" },
    /** A company and its country: « Celeste · France ». */
    societe: (nom: string, pays: string) => `${nom} · ${pays}`,
    /**
     * Beside a company whose parent's country gives its category: « Celeste · France (maison mère aux Pays-Bas) ». A
     * country that the table of places does not know keeps the plain form, « maison mère : … ».
     */
    societeSousMere: (societe: string, codeMere: string, paysMere: string) => {
      const dans = dansLePays(codeMere, "fr");
      return `${societe} (maison mère${dans === null ? `${NBSP}: ${paysMere}` : ` ${dans}`})`;
    },
    /** An AS: « AS34177 », and its holder when the day's index publishes it. */
    as: (numero: number) => `AS${numero}`,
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
      dnssecOui: `DNSSEC${NBSP}: les réponses de la zone ont pu être vérifiées.`,
      dnssecNon: `DNSSEC${NBSP}: aucune signature vérifiable ne garantit que les réponses de la zone n’ont pas été modifiées en route. Sovermap ne juge pas ce point.`,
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
      /** The two sources have two dates: the day's RIS, and the last copy of IPtoASN, read by hand. */
      dates: (ris: string | null, iptoasn: string | null) =>
        [...(ris === null ? [] : [`${ris} (RIS)`]), ...(iptoasn === null ? [] : [`${iptoasn} (IPtoASN)`])].join(", "),
    },
    /** The same reasons in a few words, for a cell of a table (the territories' lists, the démarches). */
    raisonsCourtes: {
      "mere-non-trouvee": "maison mère non trouvée",
      "exploitant-inconnu": "exploitant inconnu",
      "adresse-incomplete": "adresses incomplètes",
      "hotes-muets": "aucun serveur ne répond",
      "sans-adresse": "adresse sans réseau connu",
      desaccord: "deux mesures qui diffèrent",
      "sources-insuffisantes": "sources insuffisantes",
    },
    /** Why a verdict is « non déterminé » (D.7): one line for each reason, never a guess. */
    raisonTitre: `Pourquoi${NBSP}?`,
    raisons: {
      "mere-non-trouvee":
        "L’exploitant est connu, mais sa maison mère n’a pas été trouvée. Sovermap ne devine pas quel siège retenir.",
      "exploitant-inconnu": "L’exploitant de l’un des réseaux n’est pas encore connu.",
      "adresse-incomplete":
        "Une partie des adresses, IPv4 ou IPv6, n’a pas répondu ce jour-là. Sovermap ne conclut pas.",
      "hotes-muets":
        "Aucun des serveurs n’a répondu ce jour-là. Le domaine est compté à part dans le chiffre de cette couche.",
      "sans-adresse":
        "Aucune adresse n’a pu être reliée à un réseau. Le DNS n’en donne pas, ou les listes de réseaux du jour ne la connaissent pas.",
      desaccord: `Une seconde mesure, faite pour contrôler, ne donne pas la même réponse. Le DNS du site peut répondre autrement selon qui l’interroge. Sovermap ne tranche pas${NBSP}: le résultat reste non déterminé.`,
      "sources-insuffisantes": "L’un des faits n’a pas assez de sources.",
    },
    exploitant: {
      titre: "L’exploitant",
      role: { "hébergé par": "Hébergé par", "diffusé par": "Diffusé par" },
      preuve: "Preuve",
      aucune: "Aucun exploitant trouvé",
      /** After « Hébergé par »: a network that no company of the table is linked to (D.2, method 0.4): said, never guessed. */
      sansSociete: "un réseau dont l’exploitant n’est pas connu",
      source: "Les tables de la méthode",
    },
    mere: {
      titre: "La maison mère",
      sommet: (nom: string) => `${nom}, sans maison mère`,
      /** A public body, an association or a foundation: what it is, « DINUM, une administration de l’État ». */
      nature: (nom: string, quoi: string) => `${nom}, ${quoi}`,
      /** The same in the chain, where the operator has just been named. */
      aucune: "aucune",
      nomNonPublie: "nom non publié ce jour-là",
      /** The company is known, its parent was searched for and not found (D.2, method 0.4). */
      nonTrouvee: (date: string | null) => (date === null ? "non trouvée" : `non trouvée (cherchée le ${date})`),
      /** « OVH SAS a pour maison mère OVH Groupe »; one more company, « …, dont la maison mère est… ». Never « appartient à »: a parent company may control another with less than half of it. */
      chaine: ([premier = "", ...suite]: readonly string[]) =>
        `${premier} a pour maison mère ${suite.join(", dont la maison mère est ")}`,
    },
    pays: {
      titre: "Le pays du siège",
      /** « États-Unis · hors d’Europe »; « France » once, never « France · France ». */
      valeur: (pays: string, categorie: string) => (pays === categorie ? pays : `${pays} · ${categorie}`),
      /** Both seats, when the company's and its ultimate parent's differ (rule C2-4: the farther one is retained). */
      deuxSieges: (paysSociete: string, paysMere: string) =>
        `Siège de l’exploitant${NBSP}: ${paysSociete}. Siège de sa maison mère${NBSP}: ${paysMere}.`,
      sansMere: "Maison mère non trouvée.",
      /** A company whose parent was not found: its own country is shown, never ranked as the retained seat. */
      societeSeule: (paysSociete: string, date: string | null) =>
        `Siège de l’exploitant${NBSP}: ${paysSociete}. Maison mère non trouvée${date === null ? "" : ` (cherchée le ${date})`}.`,
    },
    cdn: {
      titre: "Le CDN",
      aucun: "Aucun CDN reconnu",
      methode: {
        cname: "reconnu par l’alias du nom (CNAME)",
        plage: "reconnu par sa plage d’adresses",
        as: "reconnu par son réseau (AS)",
      },
      source: "La table des CDN de la méthode et les listes officielles des fournisseurs",
    },
    secnumcloud: {
      titre: "Les offres SecNumCloud",
      valeur: `Le DNS ne montre pas quelle offre un site utilise${NBSP}: Sovermap ne relie donc aucun site à une offre qualifiée.`,
      source: "Catalogue des services qualifiés de l’ANSSI",
    },
    messagerie: {
      titre: "Le courriel",
      aucun: "Aucun serveur de courriel",
      nul: "Ce domaine ne reçoit pas de courriel",
      echec: "Pas de réponse ce jour-là",
    },
    verifier: MORCEAUX_FR.verifier,
  },
  /** The companies (D.2, R9): who hosts or delivers the measured sites, who owns whom. */
  societes: {
    titre: COQUE_FR.coque.navigation.societes,
    description: `Qui sert les domaines des organismes publics français${NBSP}: la liste des exploitants, avec leur siège, leur maison mère et le nombre de domaines de chacun.`,
    /** The name of the list, under the facts of the page. */
    entete: "La liste des sociétés et organismes",
    domaines: (n: number, texte: string) => (n === 1 ? "1 domaine servi" : `${texte}${NBSP}domaines servis`),
    /** The views and the search of a long list of domains (F.5). */
    filtre: {
      titre: "Voir les domaines",
      tout: (n: string) => `Tous (${n})`,
      etat: (n: string) => `Domaines de l’État (${n})`,
      autres: (n: string) => `Autres domaines (${n})`,
    },
    /** The ministries linked to the « État » perimeter domains of a company's page (F.5): all of them, never a ranking. */
    parMinistere: {
      titre: "Les domaines de l’État, par ministère",
      note: "Dans l’ordre alphabétique, d’après l’annuaire de l’État (le Référentiel de la DILA). Un domaine peut dépendre de plusieurs ministères ou services.",
      /** What the list leaves out: the domains that the Référentiel links to no ministry (shown only when there are some). */
      sansRattachement: (n: number, texte: string, total: string) =>
        n === 1
          ? `Un de ces ${total}${NBSP}domaines ne dépend d’aucun ministère dans cet annuaire.`
          : `${texte} de ces ${total}${NBSP}domaines ne dépendent d’aucun ministère dans cet annuaire.`,
    },
    siegeExplication: `${REPONSES_FR.siegeRetenu} Quand les deux sont dans la même zone, c’est celui de la maison mère.`,
    /** The table's columns; the last one is the second line of a name. */
    colonnes: {
      societe: "Société ou organisme",
      siege: "Siège retenu",
      domaines: "Domaines servis",
      precision: "Maison mère · statut",
    },
    tris: { nom: "Nom", domaines: "Domaines servis" },
    /** What the number of domains of each line counts. */
    baseListe:
      "Quand la maison mère n’a pas été trouvée, la liste donne aussi le siège de l’exploitant. Un même domaine peut compter pour plusieurs exploitants. Les résultats confirmés et probables sont réunis.",
    controleDetail: "Le détail et ses sources",
    controle: (texte: string) => `Qui contrôle cet exploitant${NBSP}: ${texte}`,
    controleDe: (nom: string, texte: string) => `Qui contrôle ${nom}${NBSP}: ${texte}`,
    surtitre: "Exploitant",
    titrePage: (nom: string) => `${nom}${NBSP}: les domaines servis`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show. */
    ongletPage: (nom: string) =>
      [`${nom}${NBSP}: siège et domaines servis`, `${nom}${NBSP}: domaines servis`, nom] as const,
    /** The same for a company that has a parent: tried first. */
    ongletAvecMere: (nom: string) =>
      [
        `${nom}${NBSP}: maison mère, siège et domaines servis`,
        `${nom}${NBSP}: maison mère et domaines servis`,
      ] as const,
    /** A page of the list past the first: its number in its title (RGAA 8.6), never the first page's title twice. */
    titrePageSuite: (nom: string, p: number, n: number) =>
      `${nom}${NBSP}: les domaines servis, page${NBSP}${p} sur${NBSP}${n}`,
    /** A view of the list (F.5): its own title, never the whole list's twice. */
    titrePageVue: (nom: string, vue: "etat" | "autres") =>
      `${nom}${NBSP}: ${vue === "etat" ? "les domaines de l’État servis" : "les autres domaines servis"}`,
    /** The way to the page of the country of its retained headquarters. */
    versPays: (ou: string) => `Les exploitants dont le siège retenu est ${ou}`,
    chaine: "Qui possède qui",
    mereInconnue: `La maison mère n’a pas été trouvée${NBSP}: aucune source utilisable ne la donne.`,
    mereCherchee: (date: string) => `Dernière recherche${NBSP}: ${date}.`,
    chaineNonPubliee: "La chaîne de propriété n’est pas publiée ce jour-là.",
    listeDomaines: "Les domaines servis",
    base: "Cette liste réunit les résultats confirmés et probables.",
    page: (p: number, n: number) => `Page ${p} sur ${n}`,
    precedente: "Page précédente",
    suivante: "Page suivante",
    pagination: "Pages de la liste",
    source: { avant: "Source\u00a0: ", lien: "la méthode de Sovermap", apres: " et la collecte du jour." },
  },
  /** The words that every table says the same way (components/texte/Fiche.tsx). */
  fiche: {
    /** Between a word and its value. */
    deuxPoints: `${NBSP}: `,
    dansUE: "dans l’Union",
    horsUE: "hors de l’Union",
    inconnu: "inconnu",
    /** A seat of which the page knows the zone alone, not the country. */
    zones: {
      France: "France",
      "UE hors France": "reste de l’Union",
      "Europe hors UE": "hors de l’Union, en Europe",
      "hors d'Europe": "hors de l’Union, hors d’Europe",
      "non déterminé": "siège inconnu",
    },
    /** The second line of a company: its parent, or who controls it, or what it is; its own seat when it says more. */
    mere: "Maison mère",
    mereNonTrouvee: "non trouvée",
    mereAucune: "aucune",
    controle: "Contrôlée par",
    statut: "Statut",
    siegePropre: "Siège de l’exploitant",
    siegeMere: "Siège de la maison mère",
  },
  /** The démarches' page (C.8, D.2): the online démarches of the DINUM's Observatoire, the most used first. */
  demarches: {
    titre: COQUE_FR.coque.navigation.demarches,
    description:
      "Les démarches en ligne les plus utilisées de l’État, l’adresse de chacune, l’exploitant qui la sert et le pays de son siège.",
    /** After the day's answer: what the list is. */
    chapo:
      "La liste vient de la DINUM, la direction du numérique de l’État, qui suit ces démarches dans son Observatoire de la qualité des démarches en ligne. Les plus utilisées sont en haut de la liste. Sovermap ne dit rien de la qualité d’une démarche.",
    /** The name of the list, above it. */
    tableau: "La liste des démarches",
    tris: { nom: "Nom de la démarche", volume: "Volume" },
    colonnes: {
      demarche: "Démarche",
      volume: "Volume total",
      servie: "Servie par",
      siege: "Siège retenu",
      /** The second line of a name: the name of its address, then the sector that the source gives. */
      precision: "Adresse · secteur ministériel",
    },
    /** What the volume is, in the words of the source, which writes no unit. */
    noteVolume: `Le volume total est celui que la DINUM publie, sous le nom de «${NBSP}volumétrie totale${NBSP}». La source ne précise ni son unité ni sa période. Les démarches dont elle ne publie pas le volume viennent en dernier.`,
    /** On the English page only: the source gives these names in French alone. */
    traductionNote: "Les noms des démarches et de leurs secteurs restent en français.",
    sansVolume: "non publié",
    sansAdresse: "aucune adresse utilisable",
    nonMesure: "nom non mesuré",
    sansSociete: "exploitant inconnu",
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
      `Source${NBSP}: DINUM, Observatoire de la qualité des démarches en ligne, édition ${edition} (${periode}), Licence Ouverte${NBSP}2.0. Mesure des noms${NBSP}: Sovermap.`,
    /** The link from the ministries' list. */
    lien: "Voir qui sert les démarches en ligne les plus utilisées",
  },
  /** The ministries (D.2, R8): the sites the DILA's Référentiel links to each ministry, and who serves them. */
  ministeres: {
    titre: COQUE_FR.coque.navigation.ministeres,
    description: `Qui héberge les sites de chaque ministère et de chaque service de l’État${NBSP}? Une page pour chacun${NBSP}: ses sites, leurs exploitants et le pays du siège retenu.`,
    /** Under the name of the list: what it is. */
    noteListe:
      "La liste suit l’ordre alphabétique. C’est l’annuaire de l’État (le Référentiel de la DILA) qui rattache les sites aux ministères et aux services. Un site rattaché à plusieurs d’entre eux compte une seule fois dans le total de la page.",
    entete: (n: string) => `${n}${NBSP}ministères et services`,
    /** On the English page only (F.15): the official names stay in French, each with a short descriptive translation. */
    traductionNote:
      "Les noms officiels restent en français. La traduction sous chaque nom est la nôtre, pas un nom officiel.",
    traduction: (en: string) => `En anglais${NBSP}: ${en} (notre traduction, pas un nom officiel).`,
    domaines: (n: number, texte: string) => (n === 1 ? "1 site" : `${texte}${NBSP}sites`),
    /** The table's columns: the sites of each ministry, then the same sites by retained seat. */
    colonnes: {
      ministere: "Ministère ou service",
      domaines: "Sites",
      horsUE: "Hors de l’Union",
      france: "France",
      resteUE: "Reste de l’Union",
      inconnu: "Siège inconnu",
      sansReponse: "Sans réponse",
    },
    /** The same on a phone, where each number is followed by its word. */
    unites: {
      domaines: (n: number) => (n === 1 ? "site" : "sites"),
      horsUE: "hors de l’Union",
      france: "France",
      resteUE: "reste de l’Union",
      inconnu: "au siège inconnu",
      sansReponse: "sans réponse",
    },
    colonnesNote: "Le tableau répartit les sites de chaque ministère selon leur siège retenu.",
    /** The institutions that the directory attaches to no ministry, under the ministries (lib/donnees/institutions.ts). */
    institutions: {
      titre: "Les institutions hors des ministères",
      phrase: `La présidence de la République, les assemblées, les hautes juridictions, les autorités indépendantes${NBSP}: l’annuaire de l’État ne les rattache à aucun ministère. Voici qui sert le site de chacune.`,
      colonnes: { institution: "Institution", exploitant: "Servie par", siege: "Siège retenu", site: "Son site" },
    },
    /**
     * What an entry of the list is when it is no ministry (the SGDSN, the CNCT…): an « administration centrale » of the DILA's
     * Référentiel with no ministry above it (E.1, on the real data). Its own name follows.
     */
    surtitreService: "Administration centrale",
    titrePage: (nom: string) => `${nom}${NBSP}: qui héberge ses sites${NBSP}?`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show. */
    ongletPage: (nom: string, usuel: string) =>
      [
        `${nom}${NBSP}: qui héberge ses sites${NBSP}?`,
        `${usuel}${NBSP}: qui héberge ses sites${NBSP}?`,
        `${usuel}${NBSP}: ses hébergeurs`,
        usuel,
      ] as const,
    /** The name, then the page's first sentence, as it reads after a colon. */
    descriptionPage: (usuel: string, phrase: string) => `${abrege(usuel, 60)}${NBSP}: ${phrase}`,
    repartition: "Le pays du siège retenu",
    repartitionNote: `Chaque site compte pour l’exploitant qui le sert${NBSP}: celui qui le diffuse quand un réseau de diffusion (CDN) s’interpose, sinon celui qui l’héberge. Les résultats confirmés et probables sont réunis. Le chiffre de la page d’accueil, lui, les sépare.`,
    groupes: "Les sites, par exploitant",
    sansSociete: "Exploitant inconnu",
    sansReponse: "Sans réponse ce jour-là",
    /** After the seat of an operator, when it is its parent's: « Luxembourg · dans l’Union, celui de sa maison mère, X ». */
    parSaMere: (mere: string) => `, celui de sa maison mère, ${mere}`,
    /** « Who serves its sites »: one sentence, then the operators in a table (DESIGN.md §5). */
    serveurs: {
      titre: "Qui sert ses sites",
      colonnes: { exploitant: "Exploitant", siege: "Siège retenu", sites: "Sites", part: "Part" },
      /** The line that adds up the operators past the first ten. */
      autres: (n: number) => (n === 1 ? "1 autre exploitant" : `${n}${NBSP}autres exploitants`),
      moinsDeUn: `<${NBSP}1\u202f%`,
    },
    source: `Source${NBSP}: l’annuaire officiel de l’État (Référentiel de l’organisation administrative de l’État, DILA) dit de quel ministère dépend chaque site${NBSP}; un même site peut dépendre de plusieurs. Le reste vient de la collecte du jour.`,
    /** « Comparer deux ministères » (R13): facts side by side, never a ranking. */
    comparer: {
      titre: "Comparer deux ministères",
      description: `Deux ministères ou services de l’État côte${NBSP}à${NBSP}côte${NBSP}: le nombre de leurs sites, le pays du siège retenu pour chacun, et les exploitants qui en servent le plus.`,
      chapo: `Les chiffres du jour de deux ministères ou services de l’État, côte${NBSP}à${NBSP}côte. Cette page ne les classe pas.`,
      // The list holds the Prime Minister and services too (the page of the ministries says « ministères et services »).
      premier: "Premier ministère ou service",
      second: "Second ministère ou service",
      bouton: "Comparer",
      /** The empty choice of each list, before one is made. */
      choixVide: "—",
      choisir: `Choisissez deux ministères ou services différents, puis «${NBSP}Comparer${NBSP}».`,
      tableau: "Les sites de chaque ministère ou service, par pays du siège retenu",
      categorie: "Pays du siège retenu",
      total: "Tous les sites",
      // The ministry's official name stands alone (« Ministère des Transports » takes no article inside a sentence).
      exploitants: (nom: string) => `${nom}${NBSP}: les exploitants qui servent le plus de sites`,
      exploitantsNote: "Cinq exploitants au plus. Celui qui sert le plus de sites vient en premier.",
      lien: "Comparer deux ministères",
      lienDepuis: "Comparer avec un autre ministère ou service",
    },
  },
  /**
   * The territories (D.2, decision C2-2; addresses: spec EX-26): the sites of the local authorities by région,
   * département, commune and group of communes. Facts, never a ranking: lists in the order of their names.
   */
  territoires: {
    titre: COQUE_FR.coque.navigation.territoires,
    description: `Qui héberge les sites des communes, des départements et des régions de France${NBSP}: une carte, puis la page de chaque territoire.`,
    /** After the day's answer (reponses.territoire): how the page is made. */
    chapo: "Choisissez une région sur la carte ou dans la liste, puis un département et une commune.",
    surtitres: {
      region: "Région",
      departement: "Département",
      collectivite: "Collectivité d’outre-mer",
      commune: "Commune",
      groupement: "Groupement de communes",
    },
    titrePage: (nom: string) => `${nom}${NBSP}: qui héberge les sites des collectivités${NBSP}?`,
    titreCommune: (nom: string) => `${nom}${NBSP}: qui héberge les sites de la commune${NBSP}?`,
    titreGroupement: (nom: string) => `${nom}${NBSP}: qui héberge ses sites${NBSP}?`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show. */
    ongletTerritoire: (nom: string) =>
      [
        `${nom}${NBSP}: qui héberge les sites des collectivités${NBSP}?`,
        `${nom}${NBSP}: les sites des collectivités`,
        nom,
      ] as const,
    ongletCommune: (nom: string) =>
      [
        `${nom}${NBSP}: qui héberge les sites de la commune${NBSP}?`,
        `${nom}${NBSP}: qui héberge ses sites${NBSP}?`,
        nom,
      ] as const,
    ongletGroupement: (nom: string) => [`${nom}${NBSP}: qui héberge ses sites${NBSP}?`, nom] as const,
    descriptionPage: (nom: string) =>
      `${nom}${NBSP}: les sites publics locaux mesurés par Sovermap et, pour chacun, où est le siège retenu de son exploitant.`,
    /** A département with its number, as the French know it: a région of the same name (overseas) keeps its own title. */
    departement: (nom: string, code: string) => `${nom} (${code})`,
    regions: "Les régions",
    departements: "Les départements",
    outreMer: CARTE_CADRE.fr.outreMer,
    regionUnique:
      "La région compte aussi les sites de sa collectivité. Son total, celui de la carte, dépasse donc celui du département.",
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
      domaine: "Site",
      exploitant: "Exploitant",
      categorie: "Siège retenu",
      domaines: "Sites",
    },
    aucun: "Ce jour-là, aucun site n’est rattaché à ce territoire.",
    /** The territories above a commune, as links. */
    liens: {
      titre: "Voir aussi",
      departement: (nom: string) => `${nom} (département)`,
      region: (nom: string) => `${nom} (région)`,
      tous: "Tous les territoires",
    },
    /** A site whose web name did not answer that day: counted apart, never « non déterminé » (D.2). */
    neRepondPas: "ne répond pas ce jour-là",
    /** While the local directory has published no office: why, and when it will come. */
    attenteAnnuaire:
      "Aucun site n’est encore rattaché à une collectivité. Sovermap les rattache d’après la base de données locales de l’annuaire de l’administration, qu’il relit chaque lundi.",
    sansSiren: `Un groupement sans numéro SIREN dans l’annuaire n’a pas de page à lui${NBSP}: son nom n’est pas un lien.`,
    source: `Source${NBSP}: annuaire de l’administration, base de données locales (DILA), et Code officiel géographique (INSEE). Le lien entre un site et son territoire n’a qu’une source${NBSP}: il est «${NBSP}probable${NBSP}».`,
    fond: CARTE_CADRE.fr.fond,
  },
  /** The journal (D.2, R10): the changes of hosting confirmed by two successive collections, day by day. */
  journal: {
    titre: COQUE_FR.coque.navigation.journal,
    description: `Quels sites publics français ont changé d’hébergeur${NBSP}? Les changements jour par jour, chacun vu par deux collectes de suite.`,
    /** After the day's answer (reponses.journal): when a change enters it. */
    chapo: "Un changement entre au journal quand deux collectes de suite le voient.",
    etatInitial: `C’est le premier jour publié${NBSP}: il n’y a rien à comparer.`,
    reglesChangees: `Ce jour n’est pas comparé à la veille${NBSP}: rien n’entre au journal.`,
    aucunDemenagement:
      "Une liste ou la méthode a changé ce jour-là. Aucun changement d’exploitant n’est assez sûr pour être montré.",
    seulsCertains:
      "Une liste ou la méthode a changé ce jour-là. Seuls les changements d’exploitant dont nous sommes sûrs sont montrés.",
    /** Said once at the top of the list: the days without a change are said in one sentence under it. */
    noteJours:
      "Quand la méthode ou une liste change, le journal ne garde ce jour-là que les changements d’exploitant dont nous sommes sûrs. Le réseau et l’exploitant doivent alors avoir changé tous les deux, et avoir été vus deux jours de suite.",
    autresJours: (n: number, texte: string) =>
      n === 1
        ? "Un autre jour n’a aucun changement à montrer."
        : `Les ${texte}${NBSP}autres jours n’ont aucun changement à montrer.`,
    changements: (n: number, texte: string) =>
      n === 0 ? "Aucun changement" : n === 1 ? "1 changement" : `${texte}${NBSP}changements`,
    jour: (date: string) => `Le ${date}`,
    titreJour: (date: string) => `Le journal du ${date}`,
    descriptionJour: (date: string) => `Les changements d’hébergement des sites publics entrés au journal le ${date}.`,
    couches: { adresses: "Les adresses", serveursDeNoms: "Les serveurs de noms", messagerie: "Le courriel" },
    /** One change said in a sentence: who served, then who serves, with the seats' countries. */
    phrase: {
      heberge: (qui: string) => `hébergé par ${qui}`,
      diffuse: (qui: string) => `diffusé par ${qui}`,
      noms: (qui: string) => `serveurs de noms tenus par ${qui}`,
      courriel: (qui: string) => `courriel reçu par ${qui}`,
      et: " et ",
      avecLieu: (nom: string, lieux: string) => `${nom} (${lieux})`,
      separateur: ", ",
      horsUE: (pays: string) => `${pays}, hors UE`,
      /** « maison mère aux États-Unis ». */
      mere: (ou: string) => `maison mère ${ou}`,
      mereNonTrouvee: "maison mère non trouvée",
      reseauSeul: (reseau: string) => `un réseau dont l’exploitant n’est pas connu (${reseau})`,
      sansExploitant: "un exploitant qui n’est pas connu",
      muets: (n: number, total: number) =>
        `${n}${NBSP}serveur${n > 1 ? "s" : ""} sur ${total} sans exploitant identifié`,
      /** Operators, then the servers of the same layer that none is known for. */
      avecMuets: (qui: string, muets: string) => `${qui}, avec ${muets}`,
      tousIdentifies: "tous les serveurs sont de nouveau reliés à un exploitant",
      /** Who served, then who serves: « hébergé par A, puis par B »; `role`: said again when it changes. */
      puis: (avant: string, apres: string, role: boolean) => `${avant}, puis ${role ? "" : "par "}${apres}`,
      avantInconnu: "la mesure d’avant ne donnait pas l’exploitant",
      sansDetail: (avant: string) => `avant, ${avant}${NBSP}; ce jour-là, la mesure ne donne pas l’exploitant`,
      serveurs: (avant: number, apres: number) =>
        `${apres}${NBSP}serveur${apres > 1 ? "s" : ""} au lieu ${avant === 1 ? "d’un" : `de ${avant}`}`,
      autreOrdre: "leur ordre a changé",
      autreRepartition: "leur répartition entre les serveurs a changé",
      autreClassement: "le classement du siège retenu a changé",
      autreReseau: "le réseau de diffusion a changé",
      precise: (phrase: string, detail: string) => `${phrase}${NBSP}: ${detail}`,
    },
    retour: "Tous les jours",
    /** The Journal's Atom feed. */
    flux: {
      titre: ENTETE_FR.flux,
      auteur: "Sovermap",
      lien: "Le journal en flux Atom",
    },
  },
  /** A country (D.2, R7): the companies whose ultimate parent has its seat there. */
  pays: {
    /** What the page is about, at the end of its breadcrumb. */
    surtitre: "Pays du siège",
    titrePage: (nom: string) => `${nom}${NBSP}: qui sert des sites publics français${NBSP}?`,
    /** The title of the tab, from the longest wording to the name alone: the first that fits the 70 characters the engines show. */
    ongletPage: (nom: string) =>
      [
        `${nom}${NBSP}: qui sert des sites publics français${NBSP}?`,
        `${nom}${NBSP}: qui sert des sites publics${NBSP}?`,
        nom,
      ] as const,
    /** After the day's answer: which country is meant, and that it is never the servers'. */
    honnetete: `${REPONSES_FR.siegeRetenu} Ce siège ne dit pas où sont les serveurs. Un exploitant dont la maison mère n’est pas trouvée n’est rangé dans aucun pays, même si son propre siège est connu. Sa maison mère pourrait être ailleurs.`,
    societes: "Les exploitants",
    base: `Ces totaux réunissent les résultats confirmés et probables. Le chiffre de la page d’accueil est plus strict${NBSP}: il ne compte que les sites, et seulement les résultats confirmés.`,
    aucune: "Ce jour-là, aucun exploitant n’a son siège retenu dans ce pays.",
    /** The companies tied to the country whose retained seat is elsewhere. */
    liees: "Les exploitants liés à ce pays, dont le siège retenu est ailleurs",
    lieesNote: `Leur siège, ou celui de leur maison mère, est dans ce pays. Mais le siège retenu est l’autre des deux${NBSP}: c’est là que leurs domaines sont comptés.`,
    voirAussi: "Voir aussi",
  },
  /** The Atlas (D.2): the question, the headline figure and its neighbours, the globe and its table. */
  atlas: NAVIGATEUR_FR.atlas,
  /**
   * The home page's way in: three sentences that say what is measured, how, and why it matters,
   * with a link to the stakes and one to the method; and the main entrances, each in one short line.
   */
  accueil: {
    demarche: {
      mesure: `Chaque jour, Sovermap relève qui héberge ou diffuse chaque site de l’État${NBSP}: c’est l’exploitant, la société ou l’organisme qui tient le réseau.`,
      comment:
        "Il interroge le DNS, l’annuaire d’Internet, sans jamais se connecter aux sites. Des sources publiques donnent la maison mère de l’exploitant et le pays des deux sièges.",
      enjeu: "Le pays du siège d’une société peut décider du droit qui s’applique aux données qu’elle détient.",
      lienEnjeux: NOMS_COURTS.fr["/pourquoi-ca-compte"],
      lienMethode: NOMS_COURTS.fr["/methode"],
    },
    /** Under the globe: the countries that it does not name at rest. */
    autresPays: "Les autres pays, en nombre de domaines",
    /** The three other shares of the day: their title says once what is counted. */
    parts: {
      titre: "Part dont le siège est hors de l’Union européenne",
      gouvFr: "Sites en .gouv.fr",
      surSites: (sites: string) => `des ${sites}${NBSP}sites qui répondent`,
      serveursDeNoms: "Serveurs de noms",
      messagerie: "Courriel",
      surDomaines: (domaines: string) => `des ${domaines}${NBSP}domaines qui en ont`,
    },
    entrees: {
      titre: "Explorer",
      nom: { pays: "Pays des sièges" },
      phrase: {
        ministeres: "Qui sert les sites de chaque ministère et de chaque service de l’État.",
        societes: "Les sociétés et organismes qui servent les sites, et leur maison mère.",
        territoires: "Les sites des régions, départements, communes et groupements de communes, sur une carte.",
        demarches: "Les démarches en ligne les plus utilisées, et qui les sert.",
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
  carteLire: CARTE_LIRE_FR,
  /** The field that narrows the domains of a company's page (F.5). */
  filtreListe: LISTES_FR.filtreListe,
  outilsTableau: LISTES_FR.outilsTableau,
  /**
   * The figure's history, a section of the Quality page (nothing on the home page): only
   * days measured with the same method and the same referentials, one bar for each, on a scale that starts at zero.
   */
  historique: {
    titre: "Le chiffre dans le temps",
    /**
     * What the days shown have in common, then what is left out. The method is the one the published file gives (without
     * it, no number); `ecartes`: days before the first one are left out, and the sentence dates them; `autres`: days
     * after the first one are left out too, and the sentence then says so without a date.
     */
    compare: (methode: string, premier: string, ecartes: boolean, autres: boolean) =>
      `Ces jours se comparent${NBSP}: ils suivent tous la même méthode${
        methode === "" ? "" : ` (${methode})`
      } et les mêmes tables de sociétés et de réseaux.${
        autres
          ? " D’autres jours ne les suivent pas et ne sont pas montrés."
          : ecartes
            ? ` Ceux d’avant le ${premier} ne les suivent pas et ne sont pas montrés.`
            : ""
      }`,
    /** The same, while a single day is comparable. */
    compareUn: (methode: string, ecartes: boolean, autres: boolean) =>
      `Un seul jour est comparable pour l’instant${methode === "" ? "" : ` (méthode ${methode})`}.${
        autres
          ? " D’autres jours suivent d’autres règles et ne sont pas montrés."
          : ecartes
            ? " Ceux d’avant suivent d’autres règles et ne sont pas montrés."
            : ""
      }`,
    /** The days recomputed with the rules of today (K.2): the only one, or how many and « du 11 au 23 décembre 2026 ». */
    recalcules: (jours: string | null, quand: string) =>
      `Sovermap a recalculé ${jours === null ? `le ${quand}` : `${jours}${NBSP}jours, ${quand},`} avec la méthode et les tables d’aujourd’hui. Il est parti des données publiées à l’époque. Le chiffre de ${jours === null ? "ce jour" : "ces jours"} peut donc différer de celui que l’accueil affichait alors.`,
    /**
     * A day when the proofs moved the figure of the home page: from how much to how much, and how many sites more or fewer
     * they confirm (those that came in, less those that left). « Surtout »: they make half of the move at least. No date
     * where it is the title.
     */
    effetDesPreuves: (date: string | null, avant: string, apres: string, sites: string, monte: boolean) =>
      `${date === null ? "Ce jour-là" : `Le ${date}`}, le chiffre de l’accueil ${monte ? "est monté" : "a baissé"} de ${avant} à ${apres}, surtout parce que ${sites} sites de ${
        monte ? "plus" : "moins"
      } sont confirmés par deux sources. Aucun de ces sites n’a changé d’exploitant${NBSP}: c’est la preuve qui est ${monte ? "nouvelle" : "tombée"}.`,
    /** The same day with the rules of today, when the figures shown beside the sentence are not the ones of the time. */
    avecLesRegles: (avant: string, apres: string) =>
      avant === apres
        ? `Avec les règles d’aujourd’hui, il n’aurait pas changé ce jour-là${NBSP}: ${apres}.`
        : `Avec les règles d’aujourd’hui, il serait passé ce jour-là de ${avant} à ${apres}.`,
    barres: {
      date: (date: string) => `au moins, le${NBSP}${date}`,
      /** One sentence on how far the figure moved, over the days shown. */
      entre: (jours: string, bas: string, haut: string) =>
        `Sur les ${jours}${NBSP}jours montrés, le chiffre est resté entre ${bas} et ${haut}.`,
      stable: (jours: string, valeur: string) =>
        `Sur les ${jours}${NBSP}jours montrés, le chiffre n’a pas bougé${NBSP}: ${valeur}.`,
      /** The words of a notch: the proofs moved the figure on the last day, or on another one. */
      preuves: (date: string | null, monte: boolean) =>
        `des preuves de ${monte ? "plus" : "moins"} ${date === null ? "ce jour-là" : `le ${date}`}`,
      valeurs: "Les valeurs, jour par jour",
      jour: (date: string, pourcent: string) => `${date}${NBSP}: au moins ${pourcent}`,
      jourRecalcule: (date: string, pourcent: string) => `${date}${NBSP}: au moins ${pourcent} (jour recalculé)`,
    },
  },
} as const;

export type Dictionary = typeof fr;
