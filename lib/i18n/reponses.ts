// The first words of the pages of data: the day's answer to the question each page is about, in plain sentences, in each
// language (lib/donnees/phrases.ts chooses them from the day's data). The answer first, then what it rests on, one idea
// per sentence. Both dictionaries hold them (« reponses »), so the tests of the texts read them too: the same keys and
// parameters in both languages, and the fingerprints of the French.
// Two words, two counts: « sites » when the website alone is looked at (the ministries, the territories, the online
// services), « domaines » when the website, the name servers and the email all count (the companies, the countries).
// « Confirmé » and « probable » say how well a fact is proven, never that a change was seen: that one is « noté ».
import type { Dictionnaire } from "./langue";

const NBSP = "\u00a0";

/** « A », « A et B », « A, B et C ». */
const enumerer = (elements: readonly string[], et: string): string =>
  elements.length < 2 ? elements.join("") : `${elements.slice(0, -1).join(", ")} ${et} ${elements.at(-1)}`;
/** The end of a sentence whose last word may be a company's name that already ends with its own dot (« Inc. »). */
export const point = (phrase: string): string => (phrase.endsWith(".") ? phrase : `${phrase}.`);
const majuscule = (phrase: string): string => `${phrase.charAt(0).toUpperCase()}${phrase.slice(1)}`;
/** « A, dont le siège est ici, et B, dont le siège est là »: elements that hold commas of their own. */
const enumererEnClair = (elements: readonly string[], et: string): string =>
  elements.length < 2 ? elements.join("") : `${elements.slice(0, -1).join(", ")}, ${et} ${elements.at(-1)}`;

/** A number, and the way the sentence writes it: in words up to nine when it holds no larger one (lib/donnees/phrases.ts). */
type Compte = { n: number; texte: string };
/** Operators with what each serves. */
type Servis = readonly (Compte & { nom: string })[];
/** What the numbers beside the operators count. */
type Unite = "domaines" | "sites";
/** Whose sites they are: a ministry's own (« ses »), or those of all of them, named on another page. */
type DeQui = "ses" | "ministeres";
/** Hosted by, or delivered by: what an operator does for a site. */
type Fait = "hébergé" | "diffusé";

/** « A (1 200 domaines), B (40) et C (7) ». */
const servis = (liste: Servis, unite: Unite): string =>
  enumerer(
    liste.map(
      ({ nom, n, texte }, i) => `${nom} (${texte}${i > 0 ? "" : `${NBSP}${n === 1 ? unite.slice(0, -1) : unite}`})`,
    ),
    "et",
  );
/** « dont 216 de l’État », « tous de l’État »; empty without one, or when the State's were not counted. */
const dontEtat = (total: Compte, etat: Compte): string =>
  etat.n === 0
    ? ""
    : etat.n === total.n
      ? `, ${total.n === 2 ? "tous deux" : "tous"} de l’État`
      : `, dont ${etat.n === 1 ? "un" : etat.texte}${NBSP}de l’État`;

export const REPONSES_FR = {
  /** The pieces that several sentences share: here too, so that the tests of the texts read them with the others. */
  morceaux: { servis, dontEtat },
  /** What « siège retenu » means, once per page, before its lists. */
  siegeRetenu: `Le siège retenu est le plus lointain des deux${NBSP}: celui de l’exploitant ou celui de sa maison mère. Du plus proche au plus lointain${NBSP}: France, reste de l’Union européenne, reste de l’Europe, reste du monde. Une société française d’un groupe étranger compte donc pour l’étranger. Une société étrangère d’un groupe français compte aussi pour l’étranger.`,
  /** What a public body, an association or a foundation is: said in place of « no parent company ». */
  natures: {
    administration: "une administration de l’État",
    gip: "un groupement d’intérêt public",
    etablissement: "un établissement public",
    securiteSociale: "un organisme de la Sécurité sociale",
    constitutionnelle: "une autorité constitutionnelle",
    syndicatMixte: "un syndicat mixte, un organisme public local",
    syndicatIntercommunal: "un syndicat intercommunal, un organisme public local",
    intercommunalite: "une intercommunalité",
    commune: "une commune",
    departement: "un département",
    collectivite: "une collectivité territoriale",
    regie: "une régie, un service public local",
    groupementSante: "un groupement de coopération sanitaire, formé par des établissements de santé",
    retraite: "un organisme de retraite complémentaire",
    association: "une association",
    fondation: "une fondation",
    entrepriseEtat: "une entreprise d’État",
    institutionUE: "une institution de l’Union européenne",
    internationale: "une organisation internationale",
  },
  /** A site: who serves it, who owns that company, and how well it is proven. */
  site: {
    phrase: (domaine: string, roles: readonly string[]) => point(`${domaine} est ${enumererEnClair(roles, "et")}`),
    roles: {
      "hébergé par": (qui: string) => `hébergé par ${qui}`,
      "diffusé par": (qui: string) => `diffusé par ${qui}`,
    },
    /** A company with the country of its own headquarters; several of them, of one country or of several. */
    seule: (nom: string, ou: string | null) => (ou === null ? nom : `${nom}, dont le siège est ${ou}`),
    memePays: (noms: readonly string[], ou: string) => `${enumerer(noms, "et")}, qui ont leur siège ${ou}`,
    chacune: (societes: readonly string[]) => enumererEnClair(societes, "et"),
    /** A public body: what it is, then the country of its headquarters when its nature does not say it. */
    organisme: (nom: string, quoi: string, ou: string | null) =>
      `${nom}, ${quoi}${ou === null ? "" : ` dont le siège est ${ou}`}`,
    sansSociete: (domaine: string) =>
      `${domaine} est hébergé sur un réseau dont l’exploitant n’est pas encore connu${NBSP}: le résultat reste non déterminé.`,
    autreReseau: (indetermine: boolean) =>
      `Le site passe aussi par un réseau dont l’exploitant n’est pas encore connu${
        indetermine ? `${NBSP}: le résultat reste non déterminé` : ""
      }.`,
    /** Said right after the operator that delivers it: what stands behind cannot be observed. */
    cdn: "Ce réseau de diffusion (CDN) se place devant l’hébergeur d’origine, qui n’est pas visible.",
    /** The company that owns the one above; `qui`: its name, once another host was spoken of. */
    mereMemePays: (qui: string | null, mere: string, ou: string) =>
      `${qui ?? "Cet exploitant"} et sa maison mère, ${mere}, ont leur siège ${ou}.`,
    mereAilleurs: (qui: string | null, mere: string, ou: string) =>
      `${qui === null ? "Sa maison mère est" : `${qui} a pour maison mère`} ${mere}, dont le siège est ${ou}.`,
    mereSansNom: (ou: string) => `La maison mère de cet exploitant a son siège ${ou}.`,
    /** The public body, or the foundation, that controls it: never called a parent company. */
    controle: (corps: string) => point(`Cet exploitant est contrôlé par ${corps}`),
    controleMemePays: (ou: string) => `Tous deux ont leur siège ${ou}.`,
    sommet: (qui: string | null) => `${qui ?? "Cet exploitant"} n’a pas de maison mère.`,
    /** Its parent was not found: the result then stays undetermined, unless its own headquarters is enough. */
    sansMere: (indetermine: boolean) =>
      `La maison mère de cet exploitant, s’il y en a une, n’a pas été trouvée${
        indetermine ? `${NBSP}: le résultat reste non déterminé` : ""
      }.`,
    siegeSuffit: `Cela ne change rien au résultat${NBSP}: son propre siège est déjà hors de l’Union européenne.`,
    plusieursMeres: "La maison mère de chacun, quand il y en a une, est donnée plus bas.",
    plusieursSansMere: (noms: readonly string[], indetermine: boolean) =>
      `Pour ${enumerer(noms, "et")}, la maison mère, s’il y en a une, n’a pas été trouvée${
        indetermine ? `${NBSP}: le résultat reste non déterminé` : ""
      }.`,
    /**
     * How well it is proven. A site outside the Union may be « confirmé » by its operator's own headquarters alone, while
     * what stands above that operator rests on one source: the sentences then say so.
     */
    confirme: `Résultat confirmé${NBSP}: deux sources indépendantes donnent chaque fait.`,
    confirmeParLeSiege: `Résultat confirmé${NBSP}: deux sources indépendantes donnent l’exploitant et son siège.`,
    celaSuffit: `Cela suffit${NBSP}: ce siège est déjà hors de l’Union européenne.`,
    uneSource: {
      mere: "Une seule source donne la maison mère.",
      controle: "Une seule source dit qui contrôle cet exploitant.",
      sommet: "Une seule source dit que cet exploitant n’a pas de maison mère.",
      nature: "Une seule source dit ce qu’est cet organisme.",
    },
    /** Several operators: the one whose proof makes the result, by its own headquarters or by its parent's. */
    confirmeParUn: (nom: string, parSaMere: boolean) =>
      `Résultat confirmé${NBSP}: ${nom} a ${
        parSaMere ? "une maison mère dont le siège est" : "son siège"
      } hors de l’Union européenne, d’après deux sources indépendantes.`,
    /** Why it is only probable: the weakest of its facts, by its name. */
    probable: {
      mesure: `Résultat probable${NBSP}: la seconde mesure, faite pour contrôler, manque ce jour-là.`,
      plusieurs: `Résultat probable${NBSP}: au moins un de ces faits n’a qu’une source.`,
      siege: `Résultat probable${NBSP}: une seule source donne l’exploitant ou son siège.`,
      mere: `Résultat probable${NBSP}: une seule source donne la maison mère ou son siège.`,
      controle: `Résultat probable${NBSP}: une seule source dit qui contrôle cet exploitant.`,
      sommet: `Résultat probable${NBSP}: une seule source le dit.`,
      nature: `Résultat probable${NBSP}: une seule source dit ce qu’est cet organisme.`,
    },
    /** The two measurements of the day do not give the same answer: nothing is chosen, nothing is said above. */
    desaccord: (domaine: string, noms: readonly string[]) =>
      point(`Pour ${domaine}, la mesure du jour désigne ${enumerer(noms, "et")}`),
    desaccordSuite: `Une seconde mesure, faite pour contrôler, ne donne pas la même réponse${NBSP}: Sovermap ne tranche pas.`,
    incomplet: (domaine: string) =>
      `Une partie des adresses du site ${domaine} n’a pas répondu le jour de la mesure${NBSP}: Sovermap ne conclut pas.`,
    insuffisant: `L’un de ces faits n’a pas assez de sources${NBSP}: le résultat reste non déterminé.`,
    /** Why no host is named. */
    nxdomain: (nom: string) =>
      `Le nom ${nom} n’existe pas dans le DNS, l’annuaire d’Internet${NBSP}: il ne mène à aucun hébergeur.`,
    nodata: (nom: string) =>
      `Le nom ${nom} existe dans le DNS, l’annuaire d’Internet, mais sans adresse${NBSP}: il ne mène à aucun hébergeur.`,
    echec: (nom: string) =>
      `Le DNS n’a pas répondu pour ${nom} le jour de la mesure${NBSP}: on ne sait pas qui héberge ce site.`,
    sansAdresse: (nom: string) =>
      `On ne sait pas qui héberge ${nom}${NBSP}: ce nom a une adresse, mais les listes de réseaux du jour ne disent pas à qui elle appartient.`,
    sansMesure: (domaine: string) => `La mesure du site ${domaine} n’est pas publiée pour ce jour.`,
    /** The same in few words, for a description: the engines cut it past its length. */
    court: {
      /** « Akamai International B.V. (Pays-Bas) »; a name that ends with a parenthesis takes the country inside it. */
      pays: (nom: string, pays: string) => (nom.endsWith(")") ? `${nom.slice(0, -1)}, ${pays})` : `${nom} (${pays})`),
      mere: (qui: string, mere: string, ou: string) => `${qui}, dont la maison mère, ${mere}, a son siège ${ou}`,
      mereSansNom: (qui: string, ou: string) => `${qui}, dont la maison mère est ${ou}`,
      controle: (qui: string, par: string) => `${qui}, que contrôle ${par}`,
      sansMere: (qui: string) => `${qui}, dont la maison mère n’est pas connue`,
      /** The same on a page, in the words of the others: there may be no parent. */
      mereNonTrouvee: (qui: string) => `${qui}, dont la maison mère, s’il y en a une, n’a pas été trouvée`,
      cdn: "L’hébergeur d’origine n’est pas visible.",
      desaccord: (domaine: string) =>
        `Pour ${domaine}, deux mesures du même jour ne donnent pas la même réponse${NBSP}: Sovermap ne tranche pas.`,
      plusieurs: "La page donne la maison mère de chacun.",
      niveaux: {
        confirmé: "Résultat confirmé.",
        probable: "Résultat probable.",
        "non déterminé": "Résultat non déterminé.",
      },
      /** What the page gives besides. */
      suite: "La page donne aussi ses serveurs de noms et son courriel, avec la source de chaque fait.",
    },
  },
  /**
   * The facts of a page's cartouche, under its title: what each cell is about, and the words beside its figure or its name
   * (lib/donnees/ouvertures.ts). A value that is not known is said in words.
   */
  cases: {
    sites: "Sites mesurés",
    site: "Site mesuré",
    collectivites: "Sites de collectivités mesurés",
    demarches: "Démarches de la liste",
    exploitants: "Exploitants de la liste",
    domaines: "Domaines d’organismes publics servis",
    deLEtat: "Dont domaines de l’État",
    noms: "Noms interrogés, sous-domaines compris",
    sansReponse: "Noms en échec",
    /** The operator that serves the most, the only one, the two that come first together (or that are alone). */
    premier: "Premier exploitant",
    seul: "Seul exploitant",
    egalite: (seuls: boolean) => (seuls ? "Deux exploitants à égalité" : "Premiers exploitants à égalité"),
    aucun: "Aucun",
    plusieurs: "plusieurs à égalité",
    exploitant: "Exploitant",
    nonTrouve: "non trouvé",
    siege: "Siège retenu",
    siegeSansMere: "Siège de l’exploitant",
    sansMere: "maison mère non trouvée",
    nonConnu: "non connu",
    enFrance: "Siège retenu en France",
    horsUE: "Siège hors de l’Union européenne",
    /** Two names in one cell. */
    noms2: (a: string, b: string) => `${a} et ${b}`,
    compte: (texte: string, n: number, quoi: "sites" | "domaines" | "demarches") =>
      `${texte}${NBSP}${{ sites: "site", domaines: "domaine", demarches: "démarche" }[quoi]}${n < 2 ? "" : "s"}`,
    chacun: (nombre: string) => `${nombre} chacun`,
    /** Beside the number of those outside the Union: their share of all the measured sites, when it says something, and how well it is proven. */
    part: (pourcent: string) => `${pourcent} des sites mesurés`,
    preuve: {
      sites: ["confirmé ou probable", `confirmés ou${NBSP}probables`],
      demarches: ["confirmée ou probable", "confirmées ou probables"],
    },
    /** A company alone in its cartouche, its parent not found; `horsUE`: its own headquarters is enough to say the zone. */
    mereNonTrouvee: (horsUE: boolean) =>
      `La maison mère de cet exploitant, s’il y en a une, n’a pas été trouvée${NBSP}: ${
        horsUE ? "le pays de son siège retenu" : "son siège retenu"
      } n’est donc pas connu.`,
    /** A site that does not answer; the sites outside the Union that are in Europe all the same. */
    muet: (domaine: string) =>
      `${domaine} ne répond pas${NBSP}: le DNS, l’annuaire d’Internet, ne lui donne aucune adresse.`,
    enEurope: ({ n, texte }: Compte) =>
      `Hors de l’Union, le siège retenu est en Europe pour ${texte}${NBSP}site${n === 1 ? "" : "s"}.`,
  },
  /**
   * The first sentence under a cartouche: the answer to the page's question, whole, with its subject named, so that it can
   * be read and quoted alone. `quoi`: what is counted, and where.
   */
  tete: {
    territoire: (ou: string) => `sites de collectivités mesurés ${ou}`,
    ministere: (du: string) => `sites mesurés ${du}`,
    pays: (ou: string) => `domaines d’organismes publics dont un exploitant a son siège retenu ${ou}`,
    premier: (nom: string, { n, texte }: Compte, total: string, quoi: string) =>
      `${nom} sert ${n === 1 ? "un" : texte} des ${total}${NBSP}${quoi}.`,
    seul: (nom: string, total: Compte, quoi: string) => `${nom} sert les ${total.texte}${NBSP}${quoi}.`,
    egalite: (noms: readonly string[], { n, texte }: Compte, total: string, quoi: string) =>
      `${enumerer(noms, "et")} servent chacun ${n === 1 ? "un" : texte} des ${total}${NBSP}${quoi}.`,
    plusieurs: (total: string, quoi: string) =>
      `Plusieurs exploitants sont à égalité en tête pour les ${total}${NBSP}${quoi}.`,
    inconnu: (total: string, quoi: string) =>
      `On ne sait pas quel exploitant sert le plus grand nombre des ${total}${NBSP}${quoi}.`,
    muets: (total: string, quoi: string) =>
      `Aucun des ${total}${NBSP}${quoi} ne répond${NBSP}: le DNS, l’annuaire d’Internet, ne leur donne aucune adresse.`,
    /** The only operator of a country; the only site of a ministry. */
    seulDuPays: (nom: string, { n, texte }: Compte, ou: string) =>
      `${nom}, seul exploitant dont le siège retenu est ${ou}, sert ${
        n === 1 ? "un seul domaine d’organisme public" : `${texte}${NBSP}domaines d’organismes publics`
      }.`,
    seulSite: (domaine: string, du: string, nom: string) =>
      point(`${domaine}, seul site mesuré ${du}, est servi par ${nom}`),
  },
  /** A company, or a public body: what it serves, where its headquarters is, who owns it. */
  societe: {
    /** « OVH SAS sert 20 984 domaines d’organismes publics, dont 216 de l’État. » */
    sert: (nom: string, domaines: Compte, etat: Compte) =>
      domaines.n === 1
        ? `${nom} sert un seul domaine d’organisme public${etat.n === 1 ? ", qui relève de l’État français" : ""}.`
        : `${nom} sert ${domaines.texte}${NBSP}domaines d’organismes publics${dontEtat(domaines, etat)}.`,
    couches: "Un domaine compte dès que son site, ses serveurs de noms ou son courriel passent par cet exploitant.",
    siege: (ou: string) => `Le siège de cet exploitant est ${ou}.`,
    mereAilleurs: (mere: string, ou: string) => `Celui de sa maison mère, ${mere}, est ${ou}.`,
    mereSansNom: (ou: string) => `Celui de sa maison mère est ${ou}.`,
    controle: (corps: string) => point(`Il est contrôlé par ${corps}`),
    /** Nobody above it: its headquarters in the same sentence. */
    sommet: (ou: string) => `Cet exploitant, dont le siège est ${ou}, n’a pas de maison mère.`,
    sansMere: `Sa maison mère, s’il y en a une, n’a pas été trouvée${NBSP}: il n’est donc compté dans aucun pays.`,
    organisme: (quoi: string, ou: string | null) =>
      `Cet exploitant est ${quoi}${ou === null ? "" : ` dont le siège est ${ou}`}.`,
    /** The same in few words, for a description: both headquarters, or what is not known of them. */
    court: {
      couches: "Ce compte réunit les sites, les serveurs de noms et le courriel.",
      mereAilleurs: (ou: string, mere: string) => point(`Son siège est ${ou}, celui de sa maison mère ${mere}`),
      sansMere: (ou: string) => `Son siège est ${ou}, et sa maison mère n’est pas connue.`,
    },
  },
  /** A country: the domains that go through an operator whose retained headquarters is there. */
  pays: {
    /** « 366 domaines d’organismes publics, dont 188 de l’État, ont un exploitant dont le siège retenu est… » */
    phrase: (domaines: Compte, etat: Compte, ou: string) =>
      domaines.n === 1
        ? `Un seul domaine ${
            etat.n === 1 ? "mesuré, qui relève de l’État français," : "d’organisme public"
          } a un exploitant dont le siège retenu est ${ou}.`
        : `${majuscule(domaines.texte)}${NBSP}domaines d’organismes publics${dontEtat(domaines, etat)}${
            etat.n === 0 ? "" : ","
          } ont un exploitant dont le siège retenu est ${ou}.`,
    aucun: (ou: string) => `Aucun domaine mesuré ne passe par un exploitant dont le siège retenu est ${ou}.`,
    /** Its operators: the only one, all of them (three at most), or those that serve the most (three, two or one). */
    seul: (nom: string) => point(`Cet exploitant est ${nom}`),
    tousLesNoms: (exploitants: Servis, unite: Unite) => `Ces exploitants sont ${servis(exploitants, unite)}.`,
    premiers: (exploitants: Servis, unite: Unite) =>
      `Les ${exploitants.length === 2 ? "deux" : "trois"} exploitants qui en servent le plus${NBSP}: ${servis(exploitants, unite)}.`,
    premier: (nom: string, n: string) => `${nom} en sert ${n}, plus que tout autre exploitant.`,
    couches: "Ces comptes réunissent les sites, les serveurs de noms et le courriel.",
    /** The operators after the first one; `tous`: there is no other than these. */
    suivants: (exploitants: Servis, unite: Unite, tous: boolean) =>
      `${tous ? (exploitants.length === 1 ? "L’autre est" : "Les autres sont") : exploitants.length === 1 ? "Vient ensuite" : "Viennent ensuite"} ${servis(exploitants, unite)}.`,
    /** Said when the operators' numbers add up to more than the country's. */
    plusieursFois: "Un domaine peut passer par plusieurs exploitants.",
    /** What the page gives besides, at the end of its description. */
    suite: "La page donne la liste de ces exploitants.",
  },
  /** The State's own sites, for a question on them: those whose operator has its retained headquarters in a country. */
  etat: {
    phrase: ({ n, texte }: Compte, total: string, ou: string) =>
      n === 0
        ? `Aucun des ${total}${NBSP}sites de l’État qui répondent n’a un exploitant dont le siège retenu est ${ou}.`
        : `${n === 1 ? "Un seul" : texte} des ${total}${NBSP}sites de l’État qui répondent ${
            n === 1 ? "a" : "ont"
          } un exploitant dont le siège retenu est ${ou}.`,
  },
  /**
   * The sites of a ministry (« ses »), or of all of them, named in full on another page (« des ministères »): who serves
   * the most, then the headquarters, in the headline's own two halves.
   */
  sieges: {
    /** How many there are: said first for all of them; alone when no operator can be named. */
    mesures: (de: DeQui, total: string) =>
      de === "ses"
        ? `Ses ${total}${NBSP}sites sont mesurés chaque jour.`
        : `L’annuaire de l’État rattache ${total}${NBSP}sites mesurés à un ministère ou à un service.`,
    premier: (de: DeQui, total: string, nom: string, n: string) =>
      de === "ses"
        ? `${nom} sert ${n} de ses ${total}${NBSP}sites, plus que tout autre exploitant.`
        : `${nom} en sert ${n}, plus que tout autre exploitant.`,
    /** Two operators that come first together; `seuls`: there is no other. */
    exAequo: (de: DeQui, total: string, noms: readonly string[], n: string, seuls: boolean) =>
      `${enumerer(noms, "et")} ${
        de === "ses" ? `servent chacun ${n} de ses ${total}${NBSP}sites` : `en servent chacun ${n}`
      }${seuls ? "" : ", plus que tout autre exploitant"}.`,
    /** More of them that come first together. */
    aucunPremier: (total: string) =>
      `Plusieurs exploitants servent ses ${total}${NBSP}sites, et aucun n’en sert plus que tous les autres.`,
    /** One operator for them all. */
    seulExploitant: (total: Compte, nom: string) =>
      point(`Ses ${total.texte}${NBSP}sites sont ${total.n === 2 ? "" : "tous "}servis par ${nom}`),
    tousServis: (nom: string) => `${nom} les sert tous.`,
    /** One site alone. */
    unSeul: (nom: string | null) =>
      nom === null ? "Un seul site est mesuré." : point(`Son seul site mesuré est servi par ${nom}`),
    muetSeul: `Il ne répond pas${NBSP}: le DNS, l’annuaire d’Internet, ne lui donne aucune adresse.`,
    /** « Le siège retenu est en France pour 30 sites, dans le reste de l’Union européenne pour 5 et hors de l’Union pour 9. » */
    phrase: (lieux: readonly string[]) => `Le siège retenu est ${enumerer(lieux, "et")}.`,
    lieux: {
      france: "en France",
      ue: "dans le reste de l’Union européenne",
      ueSansLaFrance: "dans l’Union européenne, hors de France,",
      horsUE: "hors de l’Union",
      horsUESeul: "hors de l’Union européenne",
    },
    /** One of those places with its number of sites: the first one says « sites », the last one may give its share. */
    lieu: (ou: string, { n, texte }: Compte, premier: boolean, part: string | null) =>
      `${ou} pour ${texte}${premier ? `${NBSP}site${n === 1 ? "" : "s"}` : ""}${part === null ? "" : ` (${part})`}`,
    /** The same place for them all; two sites in two places; one site. */
    tous: (ou: string, total: number) => `Le siège retenu est ${ou} pour ${total === 2 ? "les deux" : "tous"}.`,
    lUnLAutre: (ou: string, autre: string) => `Pour l’un, le siège retenu est ${ou}. Pour l’autre, il est ${autre}.`,
    un: (ou: string) => `Le siège retenu de cet exploitant est ${ou}.`,
    aucun: `Le siège retenu n’est connu pour aucun${NBSP}: les mesures et les sources ne suffisent pas à le dire.`,
    /** One site alone: the operator or its parent company is said missing only when that is the cause. */
    inconnuSeul: `Le siège retenu n’est pas connu${NBSP}: les mesures et les sources ne suffisent pas à le dire.`,
    inconnu: `Le siège retenu n’est pas connu${NBSP}: l’exploitant n’a pas été trouvé.`,
    inconnuSansMere: `Le siège retenu n’est pas connu${NBSP}: la maison mère de cet exploitant n’a pas été trouvée.`,
    /** `debut`: nothing was said of the other sites before it. */
    inconnus: ({ n, texte }: Compte, debut: boolean) =>
      `Pour ${n === 1 ? (debut ? "un site" : "un autre") : `${texte}${debut ? `${NBSP}sites` : " autres"}`}, ${
        debut ? "le siège retenu" : "ce siège"
      } n’est pas connu${NBSP}: les mesures et les sources ne suffisent pas à le dire.`,
    muets: ({ n, texte }: Compte, tous: boolean, debut: boolean) =>
      n === 1 && !tous
        ? `${debut ? "Un site" : "Le dernier"} ne répond pas${NBSP}: le DNS, l’annuaire d’Internet, ne lui donne aucune adresse.`
        : `${
            tous
              ? "Aucun ne répond"
              : debut
                ? `${majuscule(texte)}${NBSP}sites ne répondent pas`
                : `Les ${texte} autres ne répondent pas`
          }${NBSP}: le DNS, l’annuaire d’Internet, ne leur donne aucune adresse.`,
    /** What a ministry's page gives besides, at the end of its description. */
    suite: "La page donne l’exploitant de chaque site, et le pays de son siège.",
    suiteUn: "La page donne aussi la source de chaque fait.",
  },
  /** The local authorities' sites of a territory; the headquarters are then said as for a ministry. */
  territoire: {
    mesures: (ou: string, total: string) => `${ou}, ${total}${NBSP}sites de collectivités sont mesurés.`,
    unSeul: (ou: string) => `${ou}, un seul site de collectivité est mesuré.`,
    /** The place of the whole country's sentence. */
    france: "En France",
    /** Its description begins with the territory's name, as its title says it. */
    description: (nom: string, { n, texte }: Compte) =>
      `${nom}${NBSP}: ${n === 1 ? "un seul site de collectivité mesuré" : `${texte}${NBSP}sites de collectivités mesurés`}.`,
    zones: (lieux: readonly string[]) => `Siège retenu${NBSP}: ${lieux.join(", ")}.`,
  },
  /** The online services, « elles » in French; the headquarters are said as for a ministry. */
  demarches: {
    lieu: (ou: string, { n, texte }: Compte, premier: boolean) =>
      `${ou} pour ${texte}${premier ? `${NBSP}démarche${n === 1 ? "" : "s"}` : ""}`,
    /** `debut`: nothing was said of the other services before it. */
    inconnues: ({ n, texte }: Compte, debut: boolean) =>
      `Pour ${n === 1 ? (debut ? "une démarche" : "une autre") : `${texte}${NBSP}${debut ? "démarches" : "autres"}`}, ${
        debut ? "le siège retenu" : "ce siège"
      } n’est pas connu${NBSP}: les mesures et les sources ne suffisent pas à le dire.`,
    muettes: ({ n, texte }: Compte, debut: boolean) =>
      `Pour ${n === 1 ? (debut ? "une démarche" : "une autre") : `${texte}${NBSP}${debut ? "démarches" : "autres"}`}, le DNS, l’annuaire d’Internet, ne donne aucune adresse.`,
    /** `sansAdresse`: the list gives no usable web address for any of them, which is why they are not measured. */
    nonMesurees: ({ n, texte }: Compte, toutes: boolean, sansAdresse: boolean) =>
      toutes
        ? "Aucune n’est mesurée ce jour-là."
        : `${n === 1 ? "La dernière n’est pas mesurée" : `Les ${texte} autres ne sont pas mesurées`}${
            sansAdresse ? `${NBSP}: la liste ne donne pas d’adresse web utilisable` : ""
          }.`,
  },
  societes: {
    role: "Tous servent des domaines d’organismes publics mesurés, pour leur site, leurs serveurs de noms ou leur courriel.",
    ue: (n: string) => `Le siège retenu est dans le reste de l’Union européenne pour ${n} d’entre eux.`,
    sansMere: ({ n, texte }: Compte) =>
      `Pour ${n === 1 ? "un autre" : `les ${texte} autres`}, la maison mère, s’il y en a une, n’a pas été trouvée.`,
  },
  journal: {
    phrase: (date: string, { n, texte }: Compte) =>
      n === 1
        ? `Le dernier changement est entré au journal le ${date}.`
        : `Les ${texte}${NBSP}derniers changements sont entrés au journal le ${date}.`,
  },
  qualite: {
    /** `part`: null when the whole list was asked. */
    mesures: (date: string, part: string | null) =>
      `Le ${date}, Sovermap a interrogé ${part === null ? "toute sa liste" : `${part} de sa liste`}.`,
    /** After the day's figures: what the page holds. */
    suite: "Voici comment cette collecte a été contrôlée, et l’âge de chacune de ses sources.",
  },
  /** What changed last, with its day: a line under the answer, only when an operator did change. */
  recent: {
    changement: (date: string, phrase: string) => `Dernier changement d’exploitant, noté le ${date}${NBSP}: ${phrase}`,
    /** Several on the same day: the domains (`un`: all of them of one), or the layers of the page's own domain. */
    changements: (date: string, quoi: string, un: boolean) =>
      `${un ? "Dernier changement d’exploitant, noté" : "Derniers changements d’exploitant, notés"} le ${date}${NBSP}: ${quoi}.`,
    noms: (elements: readonly string[]) => enumerer(elements, "et"),
    plusieursDomaines: (n: string) => `${n}${NBSP}domaines`,
    couches: { adresses: "le site", serveursDeNoms: "les serveurs de noms", messagerie: "le courriel" },
    /** One change, in two sentences: who served, then who serves; `pour`: the domain, on the page of a group. */
    pour: (domaine: string, phrase: string) => `pour ${domaine}, ${phrase}`,
    site: (avant: string, apres: string, [de, a]: readonly [Fait, Fait]) =>
      `${point(`le site était ${de} par ${avant}`)} ${point(
        de === a ? `Il l’est désormais par ${apres}` : `Il est désormais ${a} par ${apres}`,
      )}`,
    serveurs: (avant: string, apres: string) =>
      `${point(`les serveurs de noms étaient tenus par ${avant}`)} ${point(`Ils le sont désormais par ${apres}`)}`,
    courriel: (avant: string, apres: string) =>
      `${point(`le courriel était reçu par ${avant}`)} ${point(`Il l’est désormais par ${apres}`)}`,
    reseauInconnu: "un réseau dont l’exploitant n’est pas connu",
    /** A company's (`seul`), or a country's: the domains that came to its operators, and those that left them. */
    mouvement: (date: string, arrives: Compte, partis: Compte, seul: boolean) => {
      const qui = seul ? "cet exploitant" : "ces exploitants";
      const domaines = ({ n, texte }: Compte) => `${texte}${NBSP}domaine${n === 1 ? " a" : "s ont"}`;
      const autres = ({ n, texte }: Compte) =>
        `${texte}${NBSP}autre${n === 1 ? "" : "s"} ${seul ? "l’" : "les "}${n === 1 ? "a" : "ont"} quitté${seul ? "" : "s"}`;
      return `${arrives.n + partis.n === 1 ? "Dernier changement, noté" : "Derniers changements, notés"} le ${date}${NBSP}: ${
        arrives.n === 0
          ? `${domaines(partis)} quitté ${qui}`
          : `${domaines(arrives)} rejoint ${qui}${partis.n === 0 ? "" : `, ${autres(partis)}`}`
      }.`;
    },
    lien: (date: string) => `Le journal du ${date}`,
  },
};

const servisEn = (liste: Servis, unite: Unite): string =>
  enumerer(
    liste.map(({ nom, n, texte }, i) => {
      const quoi = unite === "sites" ? "site" : "domain";
      return `${nom} (${texte}${i > 0 ? "" : `${NBSP}${quoi}${n === 1 ? "" : "s"}`})`;
    }),
    "and",
  );
const dontEtatEn = (total: Compte, etat: Compte): string =>
  etat.n === 0
    ? ""
    : etat.n === total.n
      ? `, ${total.n === 2 ? "both" : "all"} of them government domains`
      : `, including ${etat.n === 1 ? "one government domain" : `${etat.texte} government domains`}`;

export const REPONSES_EN: Dictionnaire["reponses"] = {
  morceaux: { servis: servisEn, dontEtat: dontEtatEn },
  siegeRetenu:
    "The reference headquarters is the farther from France of two: the operator’s or its parent company’s. From nearest to farthest: France, the rest of the European Union, the rest of Europe, the rest of the world. A French company in a foreign group therefore counts as foreign. So does a foreign company in a French group.",
  natures: {
    administration: "a French government body",
    gip: "a French public consortium (groupement d’intérêt public, GIP)",
    etablissement: "a public body",
    securiteSociale: "a body of the French social security system",
    constitutionnelle: "a French constitutional body",
    syndicatMixte: "a joint public body of French local authorities",
    syndicatIntercommunal: "a joint public body of French communes",
    intercommunalite: "a group of French communes",
    commune: "a French commune",
    departement: "a French department, a local authority",
    collectivite: "a French territorial authority",
    regie: "a local public service run by a French local authority",
    groupementSante: "a consortium of French health institutions",
    retraite: "a French supplementary pension body",
    association: "a non-profit association",
    fondation: "a foundation",
    entrepriseEtat: "a state-owned company",
    institutionUE: "an institution of the European Union",
    internationale: "an international organisation",
  },
  site: {
    phrase: (domaine: string, roles: readonly string[]) => point(`${domaine} is ${enumererEnClair(roles, "and")}`),
    roles: {
      "hébergé par": (qui: string) => `hosted by ${qui}`,
      "diffusé par": (qui: string) => `delivered by ${qui}`,
    },
    seule: (nom: string, ou: string | null) => (ou === null ? nom : `${nom}, headquartered ${ou}`),
    memePays: (noms: readonly string[], ou: string) =>
      `${enumerer(noms, "and")}, ${noms.length === 2 ? "both" : "all"} headquartered ${ou}`,
    chacune: (societes: readonly string[]) => enumererEnClair(societes, "and"),
    organisme: (nom: string, quoi: string, ou: string | null) =>
      `${nom}, ${quoi}${ou === null ? "" : ` headquartered ${ou}`}`,
    sansSociete: (domaine: string) =>
      `${domaine} is hosted on a network whose operator is not known yet, so the result stays undetermined.`,
    autreReseau: (indetermine: boolean) =>
      `The site also uses a network whose operator is not known yet${
        indetermine ? ", so the result stays undetermined" : ""
      }.`,
    cdn: "This content delivery network (CDN) stands in front of the origin host, which cannot be seen.",
    mereMemePays: (qui: string | null, mere: string, ou: string) =>
      `${qui ?? "This operator"} and its parent company, ${mere}, are both headquartered ${ou}.`,
    mereAilleurs: (qui: string | null, mere: string, ou: string) =>
      `${qui === null ? "Its parent company" : `The parent company of ${qui}`} is ${mere}, headquartered ${ou}.`,
    mereSansNom: (ou: string) => `This operator’s parent company is headquartered ${ou}.`,
    controle: (corps: string) => point(`This operator is controlled by ${corps}`),
    controleMemePays: (ou: string) => `Both are headquartered ${ou}.`,
    sommet: (qui: string | null) => `${qui ?? "This operator"} has no parent company.`,
    sansMere: (indetermine: boolean) =>
      `This operator’s parent company, if there is one, has not been found${
        indetermine ? ", so the result stays undetermined" : ""
      }.`,
    siegeSuffit: "That does not change the result: its own headquarters is already outside the European Union.",
    plusieursMeres: "The parent company of each, when there is one, is given below.",
    plusieursSansMere: (noms: readonly string[], indetermine: boolean) =>
      `For ${enumerer(noms, "and")}, the parent company, if there is one, has not been found${
        indetermine ? ", so the result stays undetermined" : ""
      }.`,
    confirme: "Confirmed: two independent sources give each fact.",
    confirmeParLeSiege: "Confirmed: two independent sources give the operator and its headquarters.",
    celaSuffit: "That is enough: this headquarters is already outside the European Union.",
    uneSource: {
      mere: "Only one source gives the parent company.",
      controle: "Only one source says who controls this operator.",
      sommet: "Only one source says that this operator has no parent company.",
      nature: "Only one source says what this body is.",
    },
    confirmeParUn: (nom: string, parSaMere: boolean) =>
      `Confirmed: ${nom} ${
        parSaMere ? "has a parent company headquartered" : "is headquartered"
      } outside the European Union, according to two independent sources.`,
    probable: {
      mesure: "Probable: the second measurement, made as a check, is missing that day.",
      plusieurs: "Probable: at least one of these facts has only one source.",
      siege: "Probable: only one source gives the operator or its headquarters.",
      mere: "Probable: only one source gives the parent company or its headquarters.",
      controle: "Probable: only one source says who controls this operator.",
      sommet: "Probable: only one source says so.",
      nature: "Probable: only one source says what this body is.",
    },
    desaccord: (domaine: string, noms: readonly string[]) =>
      point(`For ${domaine}, the day’s measurement points to ${enumerer(noms, "and")}`),
    desaccordSuite:
      "A second measurement, made as a check, does not give the same answer: Sovermap does not choose between them.",
    incomplet: (domaine: string) =>
      `Some addresses of ${domaine} did not answer on the day of the measurement: Sovermap draws no conclusion.`,
    insuffisant: "One of these facts does not have enough sources, so the result stays undetermined.",
    nxdomain: (nom: string) =>
      `The name ${nom} does not exist in the DNS, the internet’s directory, so it leads to no host.`,
    nodata: (nom: string) =>
      `The name ${nom} exists in the DNS, the internet’s directory, but without an address, so it leads to no host.`,
    echec: (nom: string) =>
      `The DNS did not answer for ${nom} on the day of the measurement, so it is not known who hosts this site.`,
    sansAdresse: (nom: string) =>
      `It is not known who hosts ${nom}: the name has an address, but the day’s network lists do not say whose it is.`,
    sansMesure: (domaine: string) => `The measurement of ${domaine} is not published for that day.`,
    court: {
      pays: (nom: string, pays: string) => (nom.endsWith(")") ? `${nom.slice(0, -1)}, ${pays})` : `${nom} (${pays})`),
      mere: (qui: string, mere: string, ou: string) => `${qui}, whose parent company, ${mere}, is headquartered ${ou}`,
      mereSansNom: (qui: string, ou: string) => `${qui}, whose parent company is ${ou}`,
      controle: (qui: string, par: string) => `${qui}, controlled by ${par}`,
      sansMere: (qui: string) => `${qui}, whose parent company is not known`,
      mereNonTrouvee: (qui: string) => `${qui}, whose parent company, if there is one, has not been found`,
      cdn: "The origin host cannot be seen.",
      desaccord: (domaine: string) =>
        `For ${domaine}, two measurements of the same day do not give the same answer: Sovermap does not choose between them.`,
      plusieurs: "The page gives the parent company of each.",
      niveaux: {
        confirmé: "Result: confirmed.",
        probable: "Result: probable.",
        "non déterminé": "Result: undetermined.",
      },
      suite: "The page also gives its name servers and email, with the source of each fact.",
    },
  },
  cases: {
    sites: "Measured sites",
    site: "Measured site",
    collectivites: "Local authority sites measured",
    demarches: "Services in the list",
    exploitants: "Operators in the list",
    domaines: "French public-sector domains served",
    deLEtat: "Of these, government domains",
    noms: "Names queried, subdomains included",
    sansReponse: "Failed names",
    premier: "Main operator",
    seul: "Only operator",
    egalite: (seuls: boolean) => (seuls ? "Two operators, tied" : "Main operators, tied"),
    aucun: "None",
    plusieurs: "several are tied",
    exploitant: "Operator",
    nonTrouve: "not found",
    siege: "Reference headquarters",
    siegeSansMere: "Operator’s headquarters",
    sansMere: "parent company not found",
    nonConnu: "not known",
    enFrance: "Reference headquarters in France",
    horsUE: "Headquarters outside the European Union",
    noms2: (a: string, b: string) => `${a} and ${b}`,
    compte: (texte: string, n: number, quoi: "sites" | "domaines" | "demarches") =>
      `${texte}${NBSP}${{ sites: "site", domaines: "domain", demarches: "service" }[quoi]}${n === 1 ? "" : "s"}`,
    chacun: (nombre: string) => `${nombre} each`,
    part: (pourcent: string) => `${pourcent} of the measured sites`,
    preuve: {
      sites: ["confirmed or probable", "confirmed or probable"],
      demarches: ["confirmed or probable", "confirmed or probable"],
    },
    mereNonTrouvee: (horsUE: boolean) =>
      `This operator’s parent company, if there is one, has not been found, so ${
        horsUE ? "the country of its reference headquarters" : "its reference headquarters"
      } is not known.`,
    muet: (domaine: string) => `${domaine} did not answer: the DNS, the internet’s directory, gives no address for it.`,
    enEurope: ({ n, texte }: Compte) =>
      `Outside the EU, the reference headquarters is in Europe for ${texte} site${n === 1 ? "" : "s"}.`,
  },
  tete: {
    territoire: (ou: string) => `local authority sites measured ${ou}`,
    ministere: (du: string) => `measured sites ${du}`,
    pays: (ou: string) => `French public-sector domains with an operator whose reference headquarters is ${ou}`,
    premier: (nom: string, { n, texte }: Compte, total: string, quoi: string) =>
      `${nom} serves ${n === 1 ? "one" : texte} of the ${total} ${quoi}.`,
    seul: (nom: string, total: Compte, quoi: string) =>
      `${nom} serves ${total.n === 2 ? "both" : `all ${total.texte}`} ${quoi}.`,
    egalite: (noms: readonly string[], { n, texte }: Compte, total: string, quoi: string) =>
      `${enumerer(noms, "and")} each serve ${n === 1 ? "one" : texte} of the ${total} ${quoi}.`,
    plusieurs: (total: string, quoi: string) =>
      `Several operators are tied for first place among the ${total} ${quoi}.`,
    inconnu: (total: string, quoi: string) => `It is not known which operator serves the most of the ${total} ${quoi}.`,
    muets: (total: string, quoi: string) =>
      `None of the ${total} ${quoi} answered: the DNS, the internet’s directory, gives no address for them.`,
    seulDuPays: (nom: string, { n, texte }: Compte, ou: string) =>
      `${nom}, the only operator whose reference headquarters is ${ou}, serves ${
        n === 1 ? "a single French public-sector domain" : `${texte} French public-sector domains`
      }.`,
    seulSite: (domaine: string, du: string, nom: string) =>
      point(`${domaine}, the only measured site ${du}, is served by ${nom}`),
  },
  societe: {
    sert: (nom: string, domaines: Compte, etat: Compte) =>
      domaines.n === 1
        ? `${nom} serves a single French public-sector domain${etat.n === 1 ? ", a government one" : ""}.`
        : `${nom} serves ${domaines.texte} French public-sector domains${dontEtatEn(domaines, etat)}.`,
    couches: "A domain counts if its website, its name servers or its email use this operator.",
    siege: (ou: string) => `This operator is headquartered ${ou}.`,
    mereAilleurs: (mere: string, ou: string) => `Its parent company, ${mere}, is headquartered ${ou}.`,
    mereSansNom: (ou: string) => `Its parent company is headquartered ${ou}.`,
    controle: (corps: string) => point(`It is controlled by ${corps}`),
    sommet: (ou: string) => `This operator is headquartered ${ou} and has no parent company.`,
    sansMere: "Its parent company, if there is one, has not been found, so this operator is counted under no country.",
    organisme: (quoi: string, ou: string | null) =>
      `This operator is ${quoi}${ou === null ? "" : ` headquartered ${ou}`}.`,
    court: {
      couches: "This count covers websites, name servers and email.",
      mereAilleurs: (ou: string, mere: string) => point(`It is headquartered ${ou}, its parent company ${mere}`),
      sansMere: (ou: string) => `It is headquartered ${ou}, and its parent company is not known.`,
    },
  },
  pays: {
    phrase: (domaines: Compte, etat: Compte, ou: string) =>
      domaines.n === 1
        ? `A single French public-sector domain${
            etat.n === 1 ? ", a government one," : ""
          } uses an operator whose reference headquarters is ${ou}.`
        : `${majuscule(domaines.texte)} French public-sector domains${dontEtatEn(domaines, etat)}${
            etat.n === 0 ? "" : ","
          } use an operator whose reference headquarters is ${ou}.`,
    aucun: (ou: string) => `No measured domain uses an operator whose reference headquarters is ${ou}.`,
    seul: (nom: string) => point(`This operator is ${nom}`),
    tousLesNoms: (exploitants: Servis, unite: Unite) => `These operators are ${servisEn(exploitants, unite)}.`,
    premiers: (exploitants: Servis, unite: Unite) =>
      `The ${exploitants.length === 2 ? "two" : "three"} main operators are ${servisEn(exploitants, unite)}.`,
    premier: (nom: string, n: string) => `${nom} serves ${n} of them, more than any other operator.`,
    couches: "These counts cover websites, name servers and email.",
    suivants: (exploitants: Servis, unite: Unite, tous: boolean) =>
      `${tous ? (exploitants.length === 1 ? "The other is" : "The others are") : exploitants.length === 1 ? "Next comes" : "Next come"} ${servisEn(exploitants, unite)}.`,
    plusieursFois: "One domain can use several operators.",
    suite: "The page lists these operators.",
  },
  etat: {
    phrase: ({ n, texte }: Compte, total: string, ou: string) =>
      `${n === 0 ? "None" : n === 1 ? "Only one" : texte} of the ${total} French government sites that answer ${
        n < 2 ? "uses" : "use"
      } an operator whose reference headquarters is ${ou}.`,
  },
  sieges: {
    mesures: (de: DeQui, total: string) =>
      de === "ses"
        ? `Its ${total} sites are measured every day.`
        : `The state’s directory links ${total} measured sites to a ministry or a government office.`,
    premier: (de: DeQui, total: string, nom: string, n: string) =>
      de === "ses"
        ? `${nom} serves ${n} of its ${total} sites, more than any other operator.`
        : `${nom} serves ${n} of them, more than any other operator.`,
    exAequo: (de: DeQui, total: string, noms: readonly string[], n: string, seuls: boolean) =>
      `${enumerer(noms, "and")} each serve ${n} of ${de === "ses" ? `its ${total} sites` : "them"}${
        seuls ? "" : ", more than any other operator"
      }.`,
    aucunPremier: (total: string) =>
      `Several operators serve its ${total} sites, and none serves more than all the others.`,
    seulExploitant: (total: Compte, nom: string) =>
      point(
        total.n === 2 ? `Both of its sites are served by ${nom}` : `Its ${total.texte} sites are all served by ${nom}`,
      ),
    tousServis: (nom: string) => `${nom} serves all of them.`,
    unSeul: (nom: string | null) =>
      nom === null ? "Only one site is measured." : point(`Its only measured site is served by ${nom}`),
    muetSeul: "It did not answer: the DNS, the internet’s directory, gives no address for it.",
    phrase: (lieux: readonly string[]) => `The reference headquarters is ${enumerer(lieux, "and")}.`,
    lieux: {
      france: "in France",
      ue: "in the rest of the European Union",
      ueSansLaFrance: "in the European Union, outside France,",
      horsUE: "outside the EU",
      horsUESeul: "outside the European Union",
    },
    lieu: (ou: string, { n, texte }: Compte, premier: boolean, part: string | null) =>
      `${ou} for ${texte}${premier ? ` site${n === 1 ? "" : "s"}` : ""}${part === null ? "" : ` (${part})`}`,
    tous: (ou: string, total: number) =>
      `The reference headquarters is ${ou} for ${total === 2 ? "both" : "all of them"}.`,
    lUnLAutre: (ou: string, autre: string) =>
      `For one, the reference headquarters is ${ou}. For the other, it is ${autre}.`,
    un: (ou: string) => `This operator’s reference headquarters is ${ou}.`,
    aucun:
      "The reference headquarters is not known for any of them: the measurements and the sources are not enough to tell.",
    inconnuSeul: "The reference headquarters is not known: the measurements and the sources are not enough to tell.",
    inconnu: "The reference headquarters is not known: the operator has not been found.",
    inconnuSansMere: "The reference headquarters is not known: this operator’s parent company has not been found.",
    inconnus: ({ n, texte }: Compte, debut: boolean) =>
      `For ${n === 1 ? (debut ? "one site" : "one other") : `${texte} ${debut ? "sites" : "others"}`}, ${
        debut ? "the reference headquarters" : "that headquarters"
      } is not known: the measurements and the sources are not enough to tell.`,
    muets: ({ n, texte }: Compte, tous: boolean, debut: boolean) =>
      n === 1 && !tous
        ? `${debut ? "One site" : "The last one"} did not answer: the DNS, the internet’s directory, gives no address for it.`
        : `${
            tous
              ? "None of them answered"
              : debut
                ? `${majuscule(texte)} sites did not answer`
                : `The other ${texte} did not answer`
          }: the DNS, the internet’s directory, gives no address for them.`,
    suite: "The page gives the operator of each site, and the country of its headquarters.",
    suiteUn: "The page also gives the source of each fact.",
  },
  territoire: {
    mesures: (ou: string, total: string) => `${ou}, ${total} local authority sites are measured.`,
    unSeul: (ou: string) => `${ou}, only one local authority site is measured.`,
    france: "In France",
    description: (nom: string, { n, texte }: Compte) =>
      `${nom}: ${n === 1 ? "only one local authority site" : `${texte} local authority sites`} measured.`,
    zones: (lieux: readonly string[]) => `Reference headquarters: ${lieux.join(", ")}.`,
  },
  demarches: {
    lieu: (ou: string, { n, texte }: Compte, premier: boolean) =>
      `${ou} for ${texte}${premier ? ` service${n === 1 ? "" : "s"}` : ""}`,
    inconnues: ({ n, texte }: Compte, debut: boolean) =>
      `For ${n === 1 ? (debut ? "one service" : "one other") : `${texte} ${debut ? "services" : "others"}`}, ${
        debut ? "the reference headquarters" : "that headquarters"
      } is not known: the measurements and the sources are not enough to tell.`,
    muettes: ({ n, texte }: Compte, debut: boolean) =>
      `For ${n === 1 ? (debut ? "one service" : "one other") : `${texte} ${debut ? "services" : "others"}`}, the DNS, the internet’s directory, gives no address.`,
    nonMesurees: ({ n, texte }: Compte, toutes: boolean, sansAdresse: boolean) =>
      toutes
        ? "None of them is measured that day."
        : `The ${n === 1 ? "last one is" : `other ${texte} are`} not measured${
            sansAdresse ? ": the list gives no usable web address" : ""
          }.`,
  },
  societes: {
    role: "All of them serve measured French public-sector domains, for their website, name servers or email.",
    ue: (n: string) => `The reference headquarters is in the rest of the European Union for ${n} of them.`,
    sansMere: ({ n, texte }: Compte) =>
      `For ${n === 1 ? "one other" : `the other ${texte}`}, the parent company, if there is one, has not been found.`,
  },
  journal: {
    phrase: (date: string, { n, texte }: Compte) =>
      n === 1
        ? `The latest change entered the log on ${date}.`
        : `The latest ${texte} changes entered the log on ${date}.`,
  },
  qualite: {
    mesures: (date: string, part: string | null) =>
      `On ${date}, Sovermap queried ${part === null ? "its whole list" : `${part} of its list`}.`,
    suite: "Here is how this collection was checked, and the age of each of its sources.",
  },
  recent: {
    changement: (date: string, phrase: string) => `Latest change of operator, recorded on ${date}: ${phrase}`,
    changements: (date: string, quoi: string, un: boolean) =>
      `Latest change${un ? "" : "s"} of operator, recorded on ${date}: ${quoi}.`,
    noms: (elements: readonly string[]) => enumerer(elements, "and"),
    plusieursDomaines: (n: string) => `${n} domains`,
    couches: { adresses: "the site", serveursDeNoms: "the name servers", messagerie: "email" },
    pour: (domaine: string, phrase: string) => `for ${domaine}, ${phrase}`,
    site: (avant: string, apres: string, [de, a]: readonly [Fait, Fait]) => {
      const fait = (f: Fait) => (f === "hébergé" ? "hosted" : "delivered");
      return `${point(`the site was ${fait(de)} by ${avant}`)} ${point(`It is now ${fait(a)} by ${apres}`)}`;
    },
    serveurs: (avant: string, apres: string) =>
      `${point(`the name servers were run by ${avant}`)} ${point(`They are now run by ${apres}`)}`,
    courriel: (avant: string, apres: string) =>
      `${point(`email was received by ${avant}`)} ${point(`It is now received by ${apres}`)}`,
    reseauInconnu: "a network whose operator is not known",
    mouvement: (date: string, arrives: Compte, partis: Compte, seul: boolean) => {
      const qui = seul ? "this operator" : "these operators";
      const domaines = ({ n, texte }: Compte) => `${texte} domain${n === 1 ? "" : "s"}`;
      const autres = ({ n, texte }: Compte) =>
        `${n === 1 ? "another" : `${texte} others`} left ${seul ? "it" : "them"}`;
      return `Latest change${arrives.n + partis.n === 1 ? "" : "s"}, recorded on ${date}: ${
        arrives.n === 0
          ? `${domaines(partis)} left ${qui}`
          : `${domaines(arrives)} moved to ${qui}${partis.n === 0 ? "" : `, ${autres(partis)}`}`
      }.`;
    },
    lien: (date: string) => `Change log of ${date}`,
  },
};
