// The words of the text pages (part E), page by page: the one source of what they say, with their sources and the day
// of their last revision. French
// typography: a non-breaking space before « : ; ! ? » and inside « » (DESIGN.md §6).
import { CONTACT, CONTACT_SECURITE, HEBERGEUR } from "@/lib/editeur";
import { LOGICIELS } from "@/lib/credits";
import type { Bloc, PageDeTexte, Section, Segment } from "@/lib/textes";

const NBSP = " ";
/** The pages of answers (the frequently asked questions, « Citer Sovermap »; chantier 4, G.2) and the site map that lists them. */
const REVISION_G = "2026-12-04";
/** The pages that chantier 5 changed: the reading dates, the versions and the working files left them (E.3). */
const REVISION_C5 = "2026-12-08";
const REVISION_C8 = "2026-12-17";
/** The privacy and legal pages, corrected on 14/12/2026 (chantier 7, J.4). */
const REVISION_C7 = "2026-12-14";

/**
 * French typography for a text written with plain spaces: a non-breaking space before « : ; ! ? », inside « », and
 * between the groups of a number (1 900); and, after the fresh review of E.11, before « % », after « n° » and « § »,
 * inside a date (21 juin), between a standard and its version (WCAG 2.2) and between a number and its unit or its noun
 * (200 lignes). Applied to every text of every page, so that none can miss it.
 */
const MOIS = "janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre";
const UNITES =
  "lignes|pixels|questions|noms|jours|domaines|sites|secondes|heures|minutes|mois|ans|services|fournisseurs|fichiers|caractères|octets|requêtes|sociétés|ministères|pages|couches";
export function typographie(texte: string): string {
  return texte
    .replace(/\b([nN]°) (?=\d)/g, `$1${NBSP}`)
    .replace(/§ (?=\d)/g, `§${NBSP}`)
    .replace(/ ([:;!?»%])/g, `${NBSP}$1`)
    .replace(/« /g, `«${NBSP}`)
    .replace(/(\d) (?=\d{3}\b)/g, `$1${NBSP}`)
    .replace(new RegExp(`\\b(\\d{1,2}|1er) (${MOIS})\\b`, "g"), `$1${NBSP}$2`)
    .replace(/\b(WCAG|EUPL|RGAA|Licence Ouverte) (?=\d)/g, `$1${NBSP}`)
    .replace(new RegExp(`(\\d) (${UNITES})\\b`, "g"), `$1${NBSP}$2`);
}

const segment = (s: Segment): Segment =>
  typeof s === "string"
    ? typographie(s)
    : "valeur" in s || "donnee" in s
      ? s
      : "citation" in s
        ? { citation: typographie(s.citation) }
        : { ...s, lien: typographie(s.lien) };

/** A page, its typography set. */
function soignee(p: PageDeTexte): PageDeTexte {
  return {
    ...p,
    titre: typographie(p.titre),
    description: typographie(p.description),
    chapo: typographie(p.chapo),
    sections: p.sections.map((s) => ({
      ...s,
      ...(s.titre === undefined ? {} : { titre: typographie(s.titre) }),
      blocs: s.blocs.map((b) =>
        "paragraphe" in b ? { paragraphe: b.paragraphe.map(segment) } : { liste: b.liste.map((e) => e.map(segment)) },
      ),
    })),
    sources: p.sources.map((s) => s.map(segment)),
  };
}

export const aPropos: PageDeTexte = soignee({
  chemin: "/a-propos",
  court: "À propos",
  titre: "À propos de Sovermap",
  description: `Sovermap est un instrument de mesure public${NBSP}: chaque jour, par le DNS, il relève qui sert les sites de l’État et les domaines publics français, avec ses sources et sa méthode.`,
  chapo: "Un site indépendant, sans lien avec l’État.",
  sections: [
    {
      titre: `Qu’est-ce que Sovermap${NBSP}?`,
      blocs: [
        {
          paragraphe: [
            `Sovermap est un instrument de mesure public${NBSP}: chaque jour, par le DNS seulement, il relève qui héberge les sites de l’État et les domaines publics de la liste officielle, communes comprises, et montre la société ou l’organisme, sa maison mère et le pays de leurs sièges, chacun avec son niveau de preuve.`,
          ],
        },
        {
          paragraphe: [
            "Indépendant de l’État, Sovermap n’est pas pour autant sans lien avec les sociétés qu’il décrit : son hébergement, ses données et son nom de domaine dépendent de sociétés qui peuvent figurer parmi celles qu’il mesure (voir ",
            { lien: "Radiographie de Sovermap", vers: "/radiographie-de-sovermap" },
            ").",
          ],
        },
        {
          paragraphe: [
            `Chaque jour, Sovermap mesure par le DNS seulement (l’annuaire d’Internet) les sites publics français de la liste officielle des noms de domaine du secteur public, complétée par d’autres sources ouvertes${NBSP}: des dizaines de milliers de domaines enregistrés, dont une petite part sont des sites de l’État.`,
            " Leurs nombres du jour sont sur la page ",
            { lien: "Qualité", vers: "/qualite" },
            ".",
          ],
        },
        {
          paragraphe: [
            "Pour chacun, il donne la société ou l’organisme qui le sert, et les pays de son siège et de celui de sa maison mère, couche par couche, avec la source et la date de chaque couche.",
          ],
        },
        {
          paragraphe: [
            `Il ne visite jamais les sites mesurés${NBSP}: aucune page n’est téléchargée, aucune connexion n’est ouverte vers eux.`,
          ],
        },
        {
          paragraphe: [
            `Son code (licence EUPL${NBSP}1.2) et ses données (Licence Ouverte${NBSP}2.0) sont publics. Chacun peut refaire la mesure à la main${NBSP}: `,
            { lien: "la méthode", vers: "/methode" },
            " le montre, commande par commande.",
          ],
        },
        { paragraphe: ["Le site n’a pas de compte et ne dépose lui-même aucun cookie ni traceur."] },
        {
          paragraphe: [
            "Pour écrire au site : ",
            { valeur: CONTACT },
            " (voir aussi les ",
            { lien: "mentions légales", vers: "/mentions-legales" },
            ").",
          ],
        },
      ],
    },
    {
      titre: "Ce que Sovermap fait",
      blocs: [
        {
          liste: [
            ["Des faits, sans note ni classement : une dépendance se décrit, personne n’est jugé."],
            [`Un niveau de preuve pour chaque lien${NBSP}: « confirmé » veut dire deux sources indépendantes, « probable » une seule.`],
            ["La chaîne entière : serveurs de noms, adresses, réseau, exploitant, maison mère, et le pays de leurs sièges."],
            ["Chaque jour, les sites de l’État et tous les domaines publics, communes comprises."],
            ["Chaque mesure se refait à la main, avec la commande exacte."],
            ["Le journal des changements, et les données ouvertes du jour, avec leurs sommes de contrôle."],
            [`Ses limites, dites franchement${NBSP}: le pays du siège, pas l’emplacement des serveurs, ni un jugement sur le respect du droit.`],
          ],
        },
      ],
    },
  ],
  sources: [
    [
      "D’après ",
      { lien: "la méthode", vers: "/methode" },
      " et ",
      { lien: "les sources", vers: "/sources" },
      " de Sovermap.",
    ],
  ],
  revision: REVISION_C8,
});

export const corrections: PageDeTexte = soignee({
  chemin: "/corrections",
  court: "Signaler une erreur",
  titre: "Signaler une erreur",
  description: `Une donnée de Sovermap vous semble fausse${NBSP}? Comment la signaler, ce qui se passe ensuite, et le droit de réponse.`,
  chapo: `Sovermap peut se tromper${NBSP}: une source en retard, une société mal rattachée à sa maison mère, un site mal classé. Signalez-le${NBSP}: chaque correction est datée, et aucun délai de réponse n’est garanti.`,
  sections: [
    {
      titre: "Comment signaler",
      blocs: [
        {
          liste: [
            [
              `Par une issue GitHub, avec le modèle «${NBSP}Signaler une erreur${NBSP}». Attention${NBSP}: une issue est publique. N’y écrivez aucune donnée personnelle.`,
            ],
            [
              "Par e-mail, à ",
              { valeur: CONTACT },
              ". Votre adresse n’est jamais publiée ; le message est gardé un an au plus (voir ",
              { lien: "Confidentialité", vers: "/confidentialite" },
              ").",
            ],
          ],
        },
        {
          paragraphe: ["Indiquez l’adresse de la page, ce qui vous semble faux et, si vous l’avez, une source."],
        },
      ],
    },
    {
      titre: "Ce qui se passe ensuite",
      blocs: [
        {
          liste: [
            ["Un signalement attend qu’une personne le lise, sans délai garanti ; il est alors confronté aux sources de la couche concernée."],
            ["Si l’erreur est confirmée, la donnée est corrigée à la collecte suivante, et la correction est datée."],
            [
              `Si la règle elle-même est en cause, la méthode change de version, et ce jour-là est marqué «${NBSP}règles nouvelles${NBSP}».`,
            ],
          ],
        },
      ],
    },
    {
      titre: "Le droit de réponse",
      blocs: [
        {
          paragraphe: [
            "Toute personne nommée ou désignée sur le site dispose d’un droit de réponse. La demande s’adresse au directeur de la publication, à ",
            { valeur: CONTACT },
            ", ou à l’hébergeur du site (voir les ",
            { lien: "mentions légales", vers: "/mentions-legales" },
            "), qui la lui transmet sans délai. Elle se présente dans les trois mois qui suivent la mise en ligne du message en cause.",
          ],
        },
        {
          paragraphe: [
            "Elle se fait par lettre recommandée avec avis de réception, ou par tout autre moyen qui garantit votre identité et prouve sa réception (décret n° 2007-1527, article 1). Elle donne les références du message en cause et la façon d’y accéder sur le site, le nom de son auteur s’il est indiqué, la nature du contenu (un écrit, des sons ou des images), les passages contestés et la teneur de la réponse demandée (article 2).",
          ],
        },
        {
          paragraphe: [
            "La réponse est publiée gratuitement, dans les trois jours de sa réception, à la suite du message en cause ou accessible depuis lui, aussi longtemps que lui. Elle est limitée à la longueur de ce message, et à 200 lignes au plus.",
          ],
        },
      ],
    },
  ],
  sources: [
    [
      `Loi n°${NBSP}2004-575 du 21${NBSP}juin 2004 pour la confiance dans l’économie numérique, article 1-1, III (droit de réponse), sur Légifrance.`,
    ],
    [
      `Décret n°${NBSP}2007-1527 du 24${NBSP}octobre 2007 relatif au droit de réponse applicable aux services de communication au public en ligne, articles 1 à 5.`,
    ],
    ["La méthode de Sovermap et le journal des changements confirmés."],
  ],
  revision: REVISION_C5,
});

/** The glossary: a section of the page of the questions since chantier 5 (F), a page of its own before. */
const SECTION_GLOSSAIRE: Section = {
  titre: "Glossaire",
  ancre: "glossaire",
  blocs: [
    { paragraphe: ["Les mots du site, en quelques mots chacun."] },
    {
      liste: [
        [`DNS${NBSP}: l’annuaire d’Internet. Il traduit un nom en adresses de serveurs. Sovermap ne mesure que lui.`],
        ["Domaine : un nom enregistré auprès d’un registre, par exemple ", { valeur: "impots.gouv.fr" }, "."],
        [
          "Nom web : le nom sous lequel le site d’un domaine est servi, souvent ",
          { valeur: "www." },
          " suivi du domaine.",
        ],
        ["Serveurs de noms : les serveurs qui répondent pour un domaine dans le DNS."],
        [
          "DNSSEC : une signature qui permet de vérifier que les réponses du DNS d’une zone n’ont pas été modifiées en route. Sovermap ne juge pas l’absence de signature : il indique si le résolveur a pu vérifier les réponses de la zone.",
        ],
        ["CNAME : un alias. Un nom renvoie vers un autre nom."],
        ["Adresse : une adresse IPv4 ou IPv6, où le nom mène."],
        [
          "AS (système autonome) : un réseau d’Internet, désigné par un numéro, par exemple ",
          { valeur: "AS16276" },
          ". Chaque adresse appartient au réseau qui l’annonce.",
        ],
        ["Exploitant : la société, ou l’organisme public, qui exploite un réseau (AS)."],
        ["Maison mère ultime : la société qui contrôle la société exploitante, en haut de la chaîne de propriété."],
        [
          "Maison mère non trouvée : la société qui sert le site est connue, mais sa maison mère n’a pas été trouvée après recherche. Le site n’est pas rangé dans la catégorie du siège de cette société : ce serait supposer sa maison mère dans le même pays. Il est compté à part, avec le pays de la société et, quand elle est connue, la date de la recherche. Si le siège de la société est lui-même hors de l’Union européenne, le site est compté hors UE.",
        ],
        [
          "Au sommet de sa chaîne : une société qu’aucune autre ne contrôle (elle appartient à des personnes, à ses salariés, à une famille, à une fondation…). Son pays est alors celui retenu. Sovermap ne l’écrit que si une source le dit explicitement, et n’écrit jamais le nom des personnes.",
        ],
        [
          "Ne répond pas : un nom, un serveur de noms ou un serveur de messagerie qui n’a pas répondu ce jour-là. Il n’est jamais « non déterminé » : un serveur muet ne compte pas dans le verdict de sa couche, et un domaine dont aucun serveur n’a répondu est compté à part dans le chiffre de cette couche.",
        ],
        [
          "Pays du siège : le pays où la société qui sert le site a son siège, et celui de sa maison mère ; le plus éloigné des deux, le siège retenu, fait la catégorie. Ce n’est jamais l’emplacement des serveurs.",
        ],
        [
          "CDN (réseau de diffusion) : un réseau placé devant un site, qui le sert aux visiteurs depuis ses propres serveurs.",
        ],
        ["Hébergé par : l’exploitant dont le réseau sert le site quand aucun CDN ne s’interpose."],
        [
          "Diffusé par : la société dont le CDN sert le site aux visiteurs. Derrière un CDN, l’hébergeur d’origine n’est pas observable depuis l’extérieur.",
        ],
        ["Confirmé : pour chaque couche, au moins deux sources indépendantes concordent."],
        [
          "Indépendantes : deux sources qui ne viennent ni du même émetteur ni de la même base. Pour dire à qui appartient une société, elle et son groupe ne comptent qu’une fois, et il faut au moins une source extérieure : la décision d’une autorité, les comptes d’un autre groupe, ou un registre officiel qui constate lui-même la détention. Ce que la société y déclare ne compte pas.",
        ],
        ["Probable : une seule source, cohérente."],
        [
          "Non déterminé : les sources manquent ou se contredisent ; le désaccord est montré. Sovermap ne devine jamais.",
        ],
        [
          "Catégorie : le pays du siège, rangé en quatre catégories, de la plus proche à la plus éloignée. « France » ; « UE hors France » ; « Europe hors UE » (le Royaume-Uni, la Suisse, la Norvège…) ; « hors d’Europe ». Quand le pays est connu, il est toujours écrit avec elle (« États-Unis · hors d’Europe »). Pour un site, c’est la plus éloignée des catégories de la société qui le sert et de sa maison mère.",
        ],
        ["Hors UE : la société qui sert le site, ou sa maison mère, a son siège hors de l’Union européenne."],
        [
          `Périmètre «${NBSP}État${NBSP}» : les domaines en `,
          { valeur: ".gouv.fr" },
          ", plus ceux des services et établissements de l’État recensés par le Référentiel de l’organisation administrative de l’État (DILA) et l’Observatoire du SIG, plus ceux des opérateurs de l’État et des établissements publics d’enseignement supérieur (liste du ministère de l’Enseignement supérieur). Leur nombre du jour est sur la page ",
          { lien: "Qualité", vers: "/qualite" },
          ".",
        ],
        [
          "SecNumCloud : une qualification de l’ANSSI pour des offres de cloud. Qu’une société ait au moins une offre qualifiée ne veut pas dire qu’un site qu’elle sert l’utilise.",
        ],
        ["Radiographie : la page d’un domaine, couche par couche, du nom au pays du siège."],
        ["Journal : les changements d’hébergement confirmés par deux collectes successives, jour par jour."],
      ],
    },
  ],
};

/** The stakes page (« Les enjeux »): every factual sentence ends with its dated source, read at the source. */
export const pourquoi: PageDeTexte = soignee({
  chemin: "/pourquoi-ca-compte",
  court: "Les enjeux",
  titre: "Les enjeux",
  description:
    "Droit, économie, géopolitique et débat : ce qui est en jeu quand un site de l’État dépend d’un hébergeur dont le siège est à l’étranger. Chaque fait a sa source.",
  chapo:
    "Où est le siège de la société ou de l’organisme qui héberge un site ? Cela peut jouer sur le droit qui s’applique aux données. Cette page expose le droit, l’économie, la géopolitique et le débat, dans cet ordre. Chaque fait a sa source. Sovermap décrit des dépendances ; il ne dit jamais qu’un site est en faute.",
  sections: [
    {
      titre: "Le droit : les États-Unis",
      blocs: [
        {
          paragraphe: [
            "Une loi des États-Unis dit que les fournisseurs de services de communication et de stockage soumis à ce droit doivent respecter les obligations du chapitre du code des États-Unis sur l’accès aux communications stockées : conserver, sauvegarder ou communiquer, quand une procédure légale le demande, les données de leurs clients qu’ils détiennent ou contrôlent, même stockées hors des États-Unis (18 U.S.C. § 2713, ajouté par la loi publique 115-141 du 23 mars 2018, dite CLOUD Act).",
          ],
        },
        {
          paragraphe: [
            "La section 702 de la loi américaine sur la surveillance du renseignement étranger (FISA) permettait de viser des personnes non américaines que l’on pense hors des États-Unis, et d’adresser des ordres aux fournisseurs de services de communication (Congressional Research Service, note LSB11444, 22 juin 2026).",
          ],
        },
        {
          paragraphe: [
            "Cette section a pris fin le 12 juin 2026 : la loi publique 119-87 du 30 avril 2026 avait reporté cette fin du 30 avril au 12 juin, en modifiant la section 403 de la loi de 2008 (loi publique 119-87, art. 1 ; Congressional Research Service, 22 juin 2026).",
          ],
        },
        {
          paragraphe: [
            "Les ordres et les autorisations en vigueur le 12 juin 2026 restent valables jusqu’à leur terme, au plus un an après leur délivrance, et les protections juridiques des fournisseurs qui s’y conforment continuent de s’appliquer (Congressional Research Service, 22 juin 2026).",
          ],
        },
        {
          paragraphe: [
            "Une décision de la cour de surveillance du renseignement étranger (FISC) datée du 17 mars 2026 a permis à la collecte de continuer un an de plus ; au 16 décembre 2026, les approbations de la cour devaient arriver à échéance le 17 mars 2027 (Nextgov, 16 décembre 2026).",
          ],
        },
        {
          paragraphe: [
            "Le 16 décembre 2026, la Chambre des représentants a voté, par 333 voix contre 88, un texte prévoyant de prolonger la section 702 jusqu’au 17 juin 2027 ; ce texte devait ensuite être examiné par le Sénat (Associated Press et Nextgov, 16 décembre 2026).",
          ],
        },
        {
          paragraphe: [
            "Selon ce texte, toute autorisation encore en vigueur au 17 juin 2027 prendrait fin ce jour-là (Nextgov, 16 décembre 2026).",
          ],
        },
      ],
    },
    {
      titre: "Le droit : l’Union européenne",
      blocs: [
        {
          paragraphe: [
            "Le jugement d’un tribunal ou la décision d’une autorité d’un pays tiers qui demande de transférer ou de communiquer des données personnelles ne peut être reconnu ou rendu exécutoire que s’il repose sur un accord international en vigueur, comme un traité d’entraide judiciaire (règlement (UE) 2016/679, article 48).",
          ],
        },
        {
          paragraphe: [
            "Le comité européen de la protection des données précise que, si un responsable du traitement ou un sous-traitant établi dans l’Union répond à la demande d’une autorité d’un pays tiers, cet envoi de données est un transfert : il doit respecter l’article 6 et le chapitre V du règlement, qu’un accord international existe ou non (lignes directrices 02/2024, version adoptée le 4 juin 2025).",
          ],
        },
        {
          paragraphe: [
            "Sans accord international, d’autres bases juridiques et d’autres motifs de transfert peuvent s’appliquer, dont les dérogations de l’article 49 (lignes directrices 02/2024, 4 juin 2025).",
          ],
        },
        {
          paragraphe: [
            "Le règlement européen sur les données (Data Act) est entré en vigueur le 11 janvier 2024 et s’applique depuis le 12 septembre 2025 (Commission européenne, pages sur le règlement sur les données, mises à jour le 27 novembre 2026).",
          ],
        },
        {
          paragraphe: [
            "Il permet à un client de changer de fournisseur de services de cloud ; à compter du 12 janvier 2027, les frais de changement, frais de sortie des données compris, sont supprimés, après une période de transition qui a commencé le 11 janvier 2024 (Commission européenne, 27 novembre 2026 ; Arcep, 24 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "Selon la Commission, son chapitre VII protège les données non personnelles contre l’accès illicite de gouvernements de pays tiers (Commission européenne, pages sur le règlement sur les données, 27 novembre 2026).",
          ],
        },
      ],
    },
    {
      titre: "Le droit : l’Union et les États-Unis",
      blocs: [
        {
          paragraphe: [
            "La Cour de justice de l’Union européenne a invalidé deux décisions précédentes de la Commission sur les transferts de données vers les États-Unis, par l’arrêt du 6 octobre 2015 (affaire C-362/14) et par celui du 16 juillet 2020 (affaire C-311/18), parce qu’elles n’assuraient pas une protection essentiellement équivalente à celle du droit de l’Union (Cour de justice, communiqué de presse n° 106/25, 3 septembre 2025).",
          ],
        },
        {
          paragraphe: [
            "Le 10 juillet 2023, la Commission a adopté une nouvelle décision d’adéquation, pour le cadre de protection des données entre l’Union et les États-Unis (décision d’exécution (UE) 2023/1795), après un décret présidentiel américain du 7 octobre 2022 (Executive Order 14086) qui ajoute des garanties encadrant les services de renseignement (Cour de justice, communiqué de presse n° 106/25, 3 septembre 2025).",
          ],
        },
        {
          paragraphe: [
            "Le 3 septembre 2025, le Tribunal de l’Union européenne a rejeté le recours en annulation de cette décision (affaire T-553/23) : il juge qu’à la date de son adoption, les États-Unis assuraient un niveau de protection adéquat aux données transférées vers des organisations de ce pays (Cour de justice, communiqué de presse n° 106/25, 3 septembre 2025).",
          ],
        },
        {
          paragraphe: [
            "Le Tribunal rappelle que la Commission doit suivre en continu le droit américain et qu’elle peut suspendre, modifier ou abroger sa décision si ce droit change (Cour de justice, communiqué de presse n° 106/25, 3 septembre 2025).",
          ],
        },
        {
          paragraphe: [
            "Un pourvoi a été formé le 31 octobre 2025 devant la Cour de justice sous le numéro C-703/25 P (WilmerHale, note du 1er décembre 2025) ; un pourvoi ne peut porter que sur des points de droit (Cour de justice, communiqué de presse n° 106/25, 3 septembre 2025).",
          ],
        },
      ],
    },
    {
      titre: "Le droit : la France",
      blocs: [
        {
          paragraphe: [
            "L’article 31 de la loi n° 2024-449 du 21 mai 2024 demande à l’administration de l’État, à ses opérateurs et à certains groupements de veiller, pour des données d’une sensibilité particulière, à ce que le service de cloud protège ces données contre tout accès par des autorités publiques d’États tiers que ne permet pas le droit de l’Union ou d’un État membre (rapport n° 3054 de l’Assemblée nationale, 8 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "Le décret n° 2026-272 du 14 avril 2026 rend cette obligation applicable et y soumet six groupements d’intérêt public (Banque des Territoires, 16 avril 2026).",
          ],
        },
        {
          paragraphe: [
            "Les administrations qui avaient lancé une migration vers le cloud avant ce décret peuvent demander au ministre une dérogation : dix-huit mois au plus si une offre acceptable existe en France, un an renouvelable tant qu’il n’en existe pas (rapport n° 3054 de l’Assemblée nationale, 8 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "La doctrine Cloud au centre (circulaire du 5 juillet 2021, mise à jour par la circulaire du 31 mai 2023) ne demande une offre qualifiée SecNumCloud que pour des données d’une sensibilité particulière, dont la violation pourrait porter atteinte à l’ordre public, à la sécurité publique, à la santé ou à la vie des personnes, ou à la propriété intellectuelle (DINUM, règle R9 ; rapport n° 3054, 8 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "Une qualification SecNumCloud de l’ANSSI porte sur un service désigné, pas sur une société ; une décision du 31 juillet 2026 constate, pour un service d’infrastructure, que ce service offre notamment une protection vis-à-vis du droit extra-européen (décision de qualification n° 3395/ANSSI/SDE/NP, 31 juillet 2026, référentiel SecNumCloud 3.2).",
          ],
        },
        {
          paragraphe: [
            "Le référentiel demande un siège dans l’Union européenne et limite le capital détenu par des entités dont le siège est hors de l’Union : au plus 24 % pour une seule, 39 % pour toutes ensemble, sans droit de veto ni droit de nommer la majorité des organes de direction (rapport n° 3054, 8 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "Il demande aussi que le prestataire soit autonome dans l’exploitation du service et qu’aucun sous-traitant hors de l’Union n’ait la possibilité technique d’accéder aux données (rapport n° 3054, 8 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "La commission d’enquête relève que ces critères n’excluent pas une offre bâtie sur une technologie venue de l’extérieur de l’Europe si le prestataire européen montre qu’il maîtrise l’exploitation et que le fournisseur de la technologie n’a pas accès aux données ; l’offre S3NS, de Thales avec Google Cloud, a été qualifiée en décembre 2025 (rapport n° 3054, 8 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "En juin 2026, 17 offres de service avaient la qualification SecNumCloud, portées par 10 opérateurs (rapport n° 3054, 8 juillet 2026, d’après l’ANSSI).",
          ],
        },
        {
          paragraphe: [
            "Le directeur général de l’ANSSI précise que SecNumCloud ne garantit pas la protection des données contre l’opérateur de cloud lui-même, mais par celui-ci contre des tiers (rapport n° 3054, 8 juillet 2026).",
          ],
        },
      ],
    },
    {
      titre: "L’économie",
      blocs: [
        {
          paragraphe: [
            "Selon le cabinet privé d’études de marché Synergy Research Group, le marché européen du cloud a atteint 61 milliards d’euros en 2024, six fois son niveau de 2017 (communiqué du 24 juillet 2025).",
          ],
        },
        {
          paragraphe: [
            "Selon le même cabinet, la part des fournisseurs européens sur leur marché est passée de 29 % en 2017 à 15 % en 2022 et reste d’environ 15 % depuis ; Amazon, Microsoft et Google en détenaient ensemble 70 % (communiqué du 24 juillet 2025).",
          ],
        },
        {
          paragraphe: [
            "Les commandes de services cloud sur le marché Nuage public de l’Ugap, la centrale d’achat publique, ont été multipliées par quatre entre 2022 et 2025, de 20 à 84 millions d’euros (rapport n° 3054 de l’Assemblée nationale, 8 juillet 2026, d’après la DINUM, février 2026).",
          ],
        },
        {
          paragraphe: [
            "À propos de l’hébergement des données dans le cloud, la DINUM a dit à la commission d’enquête qu’en 2025, sur le périmètre strict des administrations centrales, 99 % de leur commande de cloud allait à des acteurs européens, surtout français ; selon le rapport, c’est 89 % en ajoutant les opérateurs de l’État et 70 % sur l’ensemble du marché de l’Ugap (rapport n° 3054, 8 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "Les très grands fournisseurs mondiaux de cloud (les hyperscalers) représentaient 45 % des commandes cloud du marché de l’Ugap en 2022 et 25 % en 2025 ; leurs montants ont augmenté, de 12,9 millions d’euros en 2024 à 21,7 millions en 2025 (rapport n° 3054, 8 juillet 2026, d’après la DINUM).",
          ],
        },
        {
          paragraphe: [
            "En 2025, les offres qualifiées SecNumCloud ont reçu 49,7 % des commandes des administrations centrales sur le marché Nuage public (rapport n° 3054, 8 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "La commission d’enquête relève des pratiques commerciales qui tendent à enfermer les clients dans des architectures propriétaires, ce qui rend difficiles la portabilité et l’usage de plusieurs clouds, et des ventes couplées (rapport n° 3054, 8 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "Le règlement sur les données interdit les frais de changement de fournisseur de cloud à compter du 12 janvier 2027 ; avant cette date, ils pouvaient être facturés (Arcep, communiqué du 2 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "Pour les frais de transfert de données lors d’un changement de fournisseur, le montant maximal est fixé à zéro euro par un arrêté du 17 novembre 2025, publié le 30 novembre 2025, sur proposition de l’Arcep (Arcep, communiqué du 2 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "Le 18 novembre 2025, la Commission européenne a lancé trois enquêtes de marché sur le cloud au titre de la loi sur les marchés numériques, pour examiner si Amazon Web Services et Microsoft Azure doivent être désignés contrôleurs d’accès, et si les obligations de cette loi conviennent au cloud (Commission européenne, page du 18 novembre 2025).",
          ],
        },
        {
          paragraphe: [
            "Le 25 juin 2026, la Commission a indiqué à Amazon et à Microsoft que, selon sa position préliminaire, ces deux services devraient être désignés contrôleurs d’accès ; elle cite parmi ses raisons des effets d’enfermement des clients et des frais de changement élevés (Commission européenne, page du 25 juin 2026).",
          ],
        },
        {
          paragraphe: [
            "Le 8 décembre 2026, la Commission a désigné Amazon Web Services et Microsoft Azure contrôleurs d’accès au titre de la loi sur les marchés numériques ; elle écrit que ce sont les deux plus grands fournisseurs de cloud de l’Union et que des fonctions techniques propriétaires rendent difficile le changement de fournisseur ; les deux entreprises avaient six mois pour mettre leurs services en conformité avec les obligations de cette loi (Commission européenne, communiqué de presse IP/26/2704, 8 décembre 2026).",
          ],
        },
      ],
    },
    {
      titre: "La géopolitique",
      blocs: [
        {
          paragraphe: [
            "La commission d’enquête de l’Assemblée nationale décrit le risque d’une coupure : une décision du président des États-Unis pourrait interrompre des services numériques fournis à l’Union, en général ou pour certaines personnes (rapport n° 3054, 8 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "Le décret présidentiel américain n° 14203, signé le 6 février 2025, permet de sanctionner des personnes liées à la Cour pénale internationale ; il interdit notamment de fournir des fonds, des biens ou des services aux personnes visées, et, selon le rapport, cette interdiction pèse sur les personnes et les entreprises américaines, filiales comprises (Federal Register, 12 février 2025 ; rapport n° 3054, 8 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "Selon le rapport, deux magistrats sanctionnés ont témoigné qu’ils avaient perdu l’accès à des services numériques américains, parfois sans avertissement (rapport n° 3054, 8 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "Selon la commission d’enquête, la Commission européenne n’avait pas ajouté ces sanctions au règlement de blocage, qui protège les opérateurs européens contre l’effet de certaines sanctions étrangères, faute de consensus entre les États membres (rapport n° 3054, 8 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "Le représentant américain au commerce dit avoir présenté les préoccupations des États-Unis sur la certification européenne du cloud au comité de l’OMC sur les marchés publics et dans des échanges avec des responsables de l’Union (représentant américain au commerce, rapport du 31 mars 2026).",
          ],
        },
        {
          paragraphe: [
            "Au sommet franco-allemand sur la souveraineté numérique européenne, à Berlin le 18 novembre 2025, la France et l’Allemagne ont annoncé une équipe de travail commune, une définition commune d’un service numérique européen et des indicateurs de souveraineté pour le cloud (Élysée, 18 novembre 2025).",
          ],
        },
        {
          paragraphe: [
            "Elles ont demandé à la Commission le plus haut niveau de protection pour les données les plus sensibles, en tenant compte des effets des lois extraterritoriales de pays hors de l’Union (Élysée, 18 novembre 2025).",
          ],
        },
        {
          paragraphe: [
            "Le 3 juin 2026, la Commission européenne a proposé une loi sur le cloud et l’IA (Cloud and AI Development Act, proposition COM(2026) 502) qui prévoit quatre niveaux de garantie pour les services de cloud : le niveau 1 repose sur une auto-évaluation, les niveaux 2 à 4 sur un audit par un tiers (Commission européenne, 3 juin 2026 ; Parlement européen, Legislative Train, 20 novembre 2026).",
          ],
        },
        {
          paragraphe: [
            "La proposition prévoit que les acheteurs publics qui ont besoin de protéger l’ordre public recourent aux niveaux 2, 3 ou 4, et les autres au niveau 1 ; le Parlement européen suit cette proposition sous la référence 2026/0138(COD), avec les commissions de l’industrie et du marché intérieur (Parlement européen, Legislative Train, 20 novembre 2026).",
          ],
        },
        {
          paragraphe: [
            "Selon une note de l’Institut d’études de sécurité de l’Union européenne, qui donne les vues de ses auteurs, le schéma européen de certification de cybersécurité pour les services de cloud (EUCS) n’était pas adopté en novembre 2025 : des États membres divergeaient sur des critères de souveraineté (siège en Europe, propriété majoritairement européenne, données dans l’Union), qui ont disparu d’une version de mars 2024 (Institut d’études de sécurité de l’Union européenne, note de novembre 2025 ; représentant américain au commerce, 31 mars 2026).",
          ],
        },
      ],
    },
    {
      titre: "Le débat",
      blocs: [
        {
          paragraphe: [
            "Des institutions, des organisations professionnelles et des fournisseurs prennent des positions différentes. Voici ce que chacun dit, avec son nom.",
          ],
        },
        {
          paragraphe: [
            "Positions qui retiennent le pays du siège du fournisseur, ou le droit auquel il est soumis, comme critère.",
          ],
        },
        {
          liste: [
            [
              "Le Sénat recommande de rendre obligatoire, dans les marchés publics de cloud, une clause de non-soumission aux lois extraterritoriales étrangères (recommandation 24), et de faire respecter le recours à des offres qualifiées SecNumCloud pour les données publiques d’une sensibilité particulière (recommandation 25) (Sénat, rapport n° 830, tome I, commission d’enquête sur la commande publique, 8 juillet 2025).",
            ],
            [
              "La commission d’enquête de l’Assemblée nationale écrit qu’une coupure aurait des répercussions techniques, économiques et sociales massives, et recommande de faire évaluer par un comité d’économistes l’état des dépendances et l’effet d’une coupure généralisée (rapport n° 3054, recommandation n° 6, 8 juillet 2026).",
            ],
            [
              "La même commission relève que les offres dites hybrides, qui associent un opérateur européen à la technologie d’un fournisseur étranger, rendent leur client vulnérable à une absence de mise à jour de la part du fournisseur principal de technologies (rapport n° 3054, 8 juillet 2026).",
            ],
            [
              "Le directeur général de l’ANSSI a dit à cette commission qu’aucune réponse purement technologique ne permet de faire face à ces risques : le chiffrement ne protège ni du CLOUD Act ni d’une coupure, ce qui conduit à s’interroger sur la nationalité des fournisseurs, sans s’en tenir à une lecture binaire ; il juge insuffisant l’argument, souvent avancé par certains acteurs du cloud, du chiffrement des données, car leur traitement exige que la clé de déchiffrement soit présente dans le cloud, aux côtés des données, ce qui permet au prestataire d’y accéder (rapport n° 3054, 8 juillet 2026).",
            ],
            [
              "L’organisation CISPE, qui se présente comme la voix des fournisseurs d’infrastructures cloud en Europe, voit dans la proposition de la Commission un pas vers l’autonomie stratégique de l’Europe, tout en relevant des défauts de fond et des omissions importantes dans les marchés publics ; elle demande que les acheteurs publics étudient au moins les offres européennes, et que les niveaux 1 et 2 ne soient pas appelés souverains (CISPE, communiqué du 4 juin 2026).",
            ],
          ],
        },
        {
          paragraphe: ["Positions qui préfèrent des garanties techniques et contractuelles à ce critère."],
        },
        {
          liste: [
            [
              "L’association professionnelle CCIA, qui se présente comme une association internationale à but non lucratif, juge la proposition de la Commission discriminatoire : elle écarterait des fournisseurs internationaux qu’elle dit « de confiance » selon le lieu de leur siège ou leur organisation, ce qui limiterait le choix des utilisateurs et risquerait de fragmenter le marché unique ; elle demande d’abandonner cette proposition et de remplacer les exclusions fondées sur l’origine par des critères techniques de sécurité vérifiables (CCIA, communiqué du 3 juin 2026).",
            ],
            [
              "AmCham EU, qui dit parler pour des entreprises américaines engagées en Europe, estime que la souveraineté devrait se définir par le contrôle du client sur ses données et ses systèmes plutôt que par le lieu du siège ; que des barrières fondées sur l’origine augmentent les coûts, ralentissent les déploiements et réduisent l’innovation ; et que des garanties techniques, contractuelles et opérationnelles sont préférables à des exclusions générales (AmCham EU, position du 7 octobre 2026).",
            ],
            [
              "Le représentant américain au commerce dit que la définition des données sensibles dans la circulaire française du 31 mai 2023 est vague et pourrait écarter de plus en plus les fournisseurs de cloud étrangers des achats publics français (rapport du représentant américain au commerce, 31 mars 2026).",
            ],
            [
              "Les trois grands fournisseurs américains de cloud entendus par la commission d’enquête de l’Assemblée nationale disent avoir mis en place des protections techniques (clés de chiffrement gardées par le client, informatique confidentielle) qui empêchent leur personnel d’accéder aux données ; l’un dit aussi s’être engagé par contrat à contester systématiquement les demandes des autorités américaines devant les tribunaux, un autre dit chercher à les rediriger vers ses clients (rapport n° 3054, 8 juillet 2026).",
            ],
          ],
        },
      ],
    },
    {
      titre: "Ce que Sovermap n’en conclut pas",
      blocs: [
        {
          paragraphe: [
            "Sovermap décrit des dépendances, avec leurs sources. Il ne dit jamais qu’un site est « conforme » ou « non conforme », ni qu’un hébergeur est dangereux ou souverain, et il ne classe pas les hébergeurs. Il ne prend parti dans aucune des positions du débat.",
          ],
        },
        {
          paragraphe: [
            "Le pays du siège d’une société mère est un fait de propriété. Ce n’est pas un jugement sur la société, sur la qualité de son service ni sur ce qu’elle a transmis ou transmettrait.",
          ],
        },
        {
          paragraphe: [
            "Ce que ces règles impliquent pour un site précis dépend de la nature de ses données, des contrats de son éditeur et du lien de l’hébergeur avec le droit en cause. Sovermap n’en voit rien.",
          ],
        },
        {
          paragraphe: [
            "Qu’une société ait au moins une offre qualifiée SecNumCloud ne veut pas dire que ce site l’utilise : la qualification porte sur un service.",
          ],
        },
        {
          paragraphe: [
            "Chaque fait de cette page est écrit à la date de sa source. Le site ne suit pas la suite des textes cités, comme celle du texte voté par la Chambre des représentants le 16 décembre 2026 : ce qui a changé depuis ne s’y lit pas.",
          ],
        },
        {
          paragraphe: [
            "Sovermap ne tient pas une dépendance pour une faute. Pour savoir comment Sovermap mesure, et ce que chaque mot veut dire, voir ",
            { lien: "La méthode", vers: "/methode" },
            " et le ",
            { lien: "glossaire", vers: "/questions-frequentes#glossaire" },
            ".",
          ],
        },
      ],
    },
  ],
  sources: [
    [
      "18 U.S.C. § 2713 (loi publique 115-141, division V, 23 mars 2018), sur law.cornell.edu ; loi publique 119-87 du 30 avril 2026, sur govinfo.gov ; 50 U.S.C. § 1881a, note, sur law.cornell.edu.",
    ],
    [
      "Congressional Research Service, note LSB11444 « The Impact of FISA Section 702’s Repeal », 22 juin 2026 (reprise sur everycrsreport.com).",
    ],
    [
      "Nextgov, « House passes bill to extend key FISA program through June », 16 décembre 2026 ; Associated Press, « House approves short-term extension of divisive national security surveillance measure », 16 décembre 2026 (reprise sur wsls.com).",
    ],
    [
      "Règlement (UE) 2016/679 (RGPD), article 48 ; comité européen de la protection des données, lignes directrices 02/2024 sur l’article 48, version 2.1, adoptée le 4 juin 2025, sur edpb.europa.eu.",
    ],
    [
      "Commission européenne, « Data Act explained » et page sur le règlement sur les données, mises à jour le 27 novembre 2026, sur digital-strategy.ec.europa.eu ; Arcep, « Le cadre réglementaire », 24 juillet 2026, et communiqué « Liberté de choix des services cloud pour les entreprises clientes », 2 juillet 2026, sur arcep.fr.",
    ],
    [
      "Cour de justice de l’Union européenne, communiqué de presse n° 106/25 du 3 septembre 2025 (arrêt du Tribunal dans l’affaire T-553/23), sur curia.europa.eu ; décision d’exécution (UE) 2023/1795 de la Commission, 10 juillet 2023, citée par ce communiqué.",
    ],
    [
      "WilmerHale, « European Court of Justice to Review Challenge to EU-U.S. Data Privacy Framework », 1er décembre 2025, sur wilmerhale.com (pourvoi C-703/25 P).",
    ],
    [
      "Assemblée nationale, rapport n° 3054 de la commission d’enquête sur les dépendances structurelles et les vulnérabilités systémiques dans le secteur du numérique, tome I, déposé le 8 juillet 2026, sur assemblee-nationale.fr.",
    ],
    [
      "Banque des Territoires, « SecNumCloud : 6 GIP assujettis, les données sensibles enfin définies », 16 avril 2026, sur banquedesterritoires.fr.",
    ],
    [
      "DINUM, doctrine Cloud au centre, règle R9, sur numerique.gouv.fr ; ANSSI, décision de qualification n° 3395/ANSSI/SDE/NP du 31 juillet 2026, sur messervices.cyber.gouv.fr.",
    ],
    [
      "Sénat, rapport n° 830 (2024-2025), tome I, commission d’enquête sur la commande publique, 8 juillet 2025, sur senat.fr.",
    ],
    [
      "Synergy Research Group, « European Cloud Providers’ Local Market Share Now Holds Steady at 15% », 24 juillet 2025, sur srgresearch.com.",
    ],
    [
      "Commission européenne, pages sur les enquêtes de marché sur le cloud au titre de la loi sur les marchés numériques, 18 novembre 2025 et 25 juin 2026, sur digital-markets-act.ec.europa.eu ; communiqué de presse IP/26/2704, 8 décembre 2026, sur europa.eu.",
    ],
    [
      "Federal Register, volume 90, n° 28, 12 février 2025, pages 9369 à 9373 (décret présidentiel n° 14203 du 6 février 2025), sur govinfo.gov.",
    ],
    [
      "Représentant des États-Unis pour le commerce (USTR), 2026 National Trade Estimate Report on Foreign Trade Barriers, 31 mars 2026, chapitre sur l’Union européenne, sur ustr.gov.",
    ],
    [
      "Présidence de la République, sommet franco-allemand sur la souveraineté numérique européenne, Berlin, 18 novembre 2025, sur elysee.fr.",
    ],
    [
      "Commission européenne, proposition COM(2026) 502 sur le cloud et l’IA, 3 juin 2026, sur digital-strategy.ec.europa.eu ; Parlement européen, Legislative Train, dossier 2026/0138(COD), état au 20 novembre 2026, sur europarl.europa.eu.",
    ],
    [
      "Institut d’études de sécurité de l’Union européenne, note « Technical is political », novembre 2025 (les vues sont celles de ses auteurs), sur iss.europa.eu.",
    ],
    [
      "CISPE, « Europe Takes a Tentative Step Towards Strategic Autonomy », 4 juin 2026, sur cispe.cloud ; CCIA, « Discriminatory EU Cloud and AI Development Act Risks Severe Market Fragmentation », 3 juin 2026, sur ccianet.org ; AmCham EU, « Cloud and AI Development Act », position du 7 octobre 2026.",
    ],
  ],
  revision: REVISION_C8,
});

/** The credits: sections of the page of the sources since chantier 5 (F), a page of its own before. */
const SECTIONS_CREDITS: readonly Section[] = [
  {
    titre: "Crédits",
    ancre: "credits",
    blocs: [{ paragraphe: ["Les polices, les logiciels et les données dont Sovermap est fait."] }],
  },
  {
    titre: "Le code",
    blocs: [{ paragraphe: ["Le code est publié sous licence EUPL 1.2."] }],
  },
  {
    titre: "Les polices",
    blocs: [
      {
        paragraphe: [
          "Les polices sont servies par le site lui-même, sous licence SIL Open Font License 1.1 ; leurs licences sont servies avec elles.",
        ],
      },
      {
        liste: [
          ["Chakra Petch : Copyright 2018 The Chakra Petch Project Authors."],
          ["Manrope : Copyright 2019 The Manrope Project Authors."],
          ["IBM Plex Mono : Copyright 2017 IBM Corp."],
        ],
      },
    ],
  },
  {
    titre: "Les logiciels libres",
    blocs: [
      {
        paragraphe: [
          "Les logiciels libres du site et de la collecte, tirés de leurs dépendances, chacun avec sa version et sa licence :",
        ],
      },
      // lib/credits.ts, written by scripts/credits.ts; tests/credits.test.ts fails when it no longer matches.
      {
        liste: LOGICIELS.map((l) => [`${l.nom}${l.version === null ? "" : ` ${l.version}`} (licence ${l.licence}).`]),
      },
    ],
  },
  {
    titre: "Les données",
    blocs: [
      { paragraphe: ["Le fond de carte du globe : Natural Earth (domaine public)."] },
      {
        paragraphe: [
          "Le fond de carte des territoires : IGN, ADMIN EXPRESS COG CARTO PE, édition novembre 2026, Licence Ouverte 2.0 ; contours simplifiés par Sovermap.",
        ],
      },
    ],
  },
];

export const radiographieDeSovermap: PageDeTexte = soignee({
  chemin: "/radiographie-de-sovermap",
  court: "Radiographie de Sovermap",
  titre: "Radiographie de Sovermap",
  description:
    "Sovermap dépend lui aussi de sociétés dont la maison mère a son siège hors de l’Union européenne : son hébergement, ses données, sa collecte.",
  chapo:
    "Sovermap dépend lui aussi de sociétés dont la maison mère a son siège hors de l’Union européenne. Il le dit, avec les mêmes mots que pour les sites qu’il mesure.",
  sections: [
    {
      titre: "La chaîne de sovermap.com",
      ancre: "chaine-mesuree",
      blocs: [
        {
          paragraphe: [
            "Mesurée comme chaque site public : par le DNS seulement, puis avec les tables de la méthode (le réseau de chaque adresse d’après IPtoASN, la société de chaque réseau, le siège de chaque société).",
          ],
        },
        {
          liste: [
            [
              "Serveurs de noms : deux serveurs de Cloudflare (",
              { valeur: "addyson.ns.cloudflare.com" },
              ", ",
              { valeur: "ned.ns.cloudflare.com" },
              "), sur le réseau AS13335 de Cloudflare, Inc., dont le siège est aux États-Unis. La zone est signée (DNSSEC).",
            ],
            [
              "Site : sovermap.com et www.sovermap.com répondent depuis deux adresses (",
              { valeur: "216.198.79.1" },
              ", ",
              { valeur: "64.29.17.1" },
              ") qu’IPtoASN rattache au réseau AS16509 d’Amazon.com, Inc., dont le siège est aux États-Unis : la méthode classe donc le site chez Amazon. Elle ne voit pas Vercel Inc., qui l’héberge et le sert depuis ces adresses (siège aux États-Unis) ; le droit des États-Unis (18 U.S.C. § 2713, CLOUD Act) peut l’obliger à communiquer des données qu’elle détient, même hors des États-Unis. Ses fonctions serveur tournent dans la région de Paris (",
              { valeur: "cdg1" },
              ").",
            ],
            [
              "Courrier : les messages écrits aux adresses du site sont routés par Cloudflare (",
              { valeur: "route1.mx.cloudflare.net" },
              " à ",
              { valeur: "route3.mx.cloudflare.net" },
              "), sur le même réseau AS13335. Ceux que le site envoie partent par Brevo SAS, dont le siège est en France : la zone publie ses deux clés de signature (DKIM), des alias vers Brevo (",
              { valeur: "brevo1._domainkey" },
              " et ",
              { valeur: "brevo2._domainkey" },
              ").",
            ],
            [
              "Certificats : seule l’autorité nommée dans la zone (enregistrements CAA) est autorisée à en émettre pour sovermap.com : Let’s Encrypt (",
              { valeur: "letsencrypt.org" },
              ").",
            ],
            ["Nom de domaine : enregistré chez Cloudflare, Inc., son bureau d’enregistrement."],
            [
              "Données et collecte, hors de cette chaîne : les données sont publiées sur GitHub, et la collecte tourne sur les serveurs de GitHub Actions ; GitHub appartient à Microsoft Corporation, dont le siège est aux États-Unis.",
            ],
            [
              "Dans votre navigateur : rien d’autre que le site lui-même. Aucune police, aucun script, aucune image ne vient d’un autre domaine.",
            ],
          ],
        },
      ],
    },
  ],
  sources: [
    [
      "La mesure : les réponses DNS de deux résolveurs, validées par DNSSEC (1.1.1.1 et 8.8.8.8) ; IPtoASN ; les tables des réseaux et des sociétés de la méthode (Amazon.com, Inc. et Cloudflare, Inc. : leur registre et leurs documents, cités dans ces tables).",
    ],
    ["Brevo : ses mentions légales et ses conditions générales (version du 1er octobre 2025)."],
    ["En-têtes de sécurité du site (aucun domaine tiers autorisé)."],
  ],
  revision: REVISION_C5,
});

export const methode: PageDeTexte = soignee({
  chemin: "/methode",
  court: "Méthode",
  titre: "La méthode",
  description:
    "Comment Sovermap mesure chaque site public par le DNS, couche par couche, avec deux sources pour le « confirmé », et comment refaire chaque mesure à la main.",
  chapo: "Comment Sovermap mesure chaque site public, couche par couche, et comment refaire chaque mesure à la main.",
  sections: [
    {
      titre: "Ce que Sovermap montre, et ce qu’il ne montre pas",
      ancre: "ce-que-sovermap-montre",
      blocs: [
        { paragraphe: ["Il montre, pour chaque domaine de la liste de référence :"] },
        {
          liste: [
            ["s’il répond, et ses serveurs de noms ;"],
            [
              "ses adresses, son réseau, l’exploitant de ce réseau (une société ou un organisme public), sa maison mère ultime et le pays du siège de chacun ;",
            ],
            ["si un réseau de diffusion (CDN) est placé devant le site ;"],
            [
              "si la société a au moins une offre qualifiée SecNumCloud (les qualifications ne sont pas reliées aux sociétés dans les données publiées) ;",
            ],
            ["des agrégats, et les changements confirmés jour après jour."],
          ],
        },
        { paragraphe: ["Il ne montre pas :"] },
        {
          liste: [
            ["où se trouvent physiquement les serveurs ;"],
            ["où sont stockées les données des usagers ;"],
            ["les systèmes internes de l’État ;"],
            ["si un site respecte la loi ;"],
            ["l’hébergeur d’origine caché derrière un CDN (« non observable »)."],
          ],
        },
        {
          paragraphe: [
            "La question du site, « Qui héberge l’État ? », se lit au sens courant : qui sert ses sites aux visiteurs. Quand un réseau de diffusion (CDN) est placé devant un site, Sovermap écrit « diffusé par », et non « hébergé par » : le CDN sert le site, mais l’hébergeur d’origine, derrière lui, n’est pas observable depuis l’extérieur.",
          ],
        },
        {
          paragraphe: [
            "Une dépendance n’est pas une faute, et Sovermap ne juge jamais la légalité d’un choix : les règles dépendent de la sensibilité des données, qu’il ne voit pas (voir ",
            { lien: "Les enjeux", vers: "/pourquoi-ca-compte" },
            ").",
          ],
        },
        {
          paragraphe: [
            "Le bleu veut dire une seule chose : le siège retenu est hors de l’Union européenne. La couleur n’est jamais seule : une ligne en toutes lettres le redit.",
          ],
        },
      ],
    },
    {
      titre: "Ce qui est mesuré",
      blocs: [
        {
          paragraphe: [
            "La liste officielle des noms de domaine du secteur public (DINUM), complétée par d’autres sources ouvertes. Les noms internes ou techniques (réseau interministériel, préproduction, recette, outils) ne sont ni mesurés ni affichés. Le chiffre compte une seule fois chaque domaine enregistré, par son nom web : ",
            { valeur: "www." },
            " s’il répond, sinon le domaine lui-même.",
          ],
        },
        {
          paragraphe: [
            "Le chiffre-titre porte sur le périmètre « État » : les domaines en ",
            { valeur: ".gouv.fr" },
            ", plus ceux des services et établissements de l’État recensés par le Référentiel de la DILA et l’Observatoire du SIG, plus ceux des opérateurs de l’État et des établissements publics d’enseignement supérieur (liste du ministère de l’Enseignement supérieur). Leur nombre du jour est sur la page Qualité. Le chiffre limité aux domaines en ",
            { valeur: ".gouv.fr" },
            " est publié à côté.",
          ],
        },
      ],
    },
    {
      titre: "La chaîne des couches",
      blocs: [
        {
          liste: [
            ["Le domaine."],
            ["Ses serveurs de noms."],
            ["Ses adresses, et la chaîne de ses alias."],
            ["Le réseau qui annonce chaque adresse, établi par deux sources indépendantes."],
            [
              "L’exploitant de ce réseau, société ou organisme public. Le registre des adresses nomme son titulaire ; il faut une seconde source pour que le lien soit confirmé, par exemple un registre d’entreprises ou les adresses que la société publie elle-même.",
            ],
            ["Sa maison mère ultime (GLEIF, puis un registre officiel ou le rapport annuel du groupe)."],
            [
              "Le pays du siège de chacun : un site dépend d’un siège hors de l’Union européenne dès que la société qui le sert, ou sa maison mère ultime, y a le sien ; sa catégorie suit le plus éloigné des deux.",
            ],
            [
              "SecNumCloud : la société a-t-elle au moins une offre qualifiée ? Cela ne veut pas dire que le site l’utilise.",
            ],
            ["Le CDN placé devant le site, reconnu par un alias ou par son réseau."],
            ["La messagerie du domaine, hors du chiffre-titre."],
          ],
        },
      ],
    },
    {
      titre: "Les niveaux de confiance",
      blocs: [
        {
          liste: [
            [
              "Confirmé : pour chaque couche, au moins deux sources indépendantes concordent. Chaque jour, tous les domaines du périmètre « État » sont soumis de nouveau à un résolveur européen de contrôle (Quad9). Les autres sites reçoivent un second avis d’un autre résolveur public (Cloudflare) : un nom est « confirmé » dès que les deux résolveurs voient les mêmes sociétés. Un nom dont la réponse vient de Quad9 lui-même (le repli, plus bas) n’a pas ce second avis ce jour-là.",
            ],
            [
              "Indépendantes : deux sources qui ne viennent ni du même émetteur ni de la même base. Pour dire à qui appartient une société, elle et son groupe ne comptent qu’une fois, et il faut au moins une source extérieure : la décision d’une autorité, les comptes d’un autre groupe, ou un registre officiel qui constate lui-même la détention. Ce que la société y déclare ne compte pas.",
            ],
            ["Probable : une seule source, cohérente."],
            [
              "Non déterminé : les sources manquent ou se contredisent ; le désaccord est montré. Un « non déterminé » dit sa raison quand la collecte la connaît. La part du « non déterminé » est publiée chaque jour.",
            ],
            [
              "Maison mère non trouvée : la société qui sert le site est connue, mais sa maison mère n’a pas été trouvée après recherche. Le pays de la société est montré, avec la date de la recherche quand elle est connue ; le site n’est jamais rangé dans la catégorie du siège de cette société, et cette part est comptée à part du « non déterminé ». Si le siège de la société est lui-même hors de l’Union européenne, le site est compté hors UE.",
            ],
            [
              "Ne répond pas : un nom, un serveur de noms ou un serveur de messagerie qui n’a pas répondu ce jour-là n’est jamais « non déterminé ». Un nom web qui ne répond pas est compté à part, hors du total qui sert de base au chiffre de l’accueil. Un serveur qui ne répond pas ne pèse pas sur le résultat de sa couche. Un domaine dont aucun serveur n’a répondu est compté à part dans cette couche.",
            ],
          ],
        },
      ],
    },
    {
      titre: "Avant de publier",
      blocs: [
        {
          liste: [
            ["Un changement n’est publié qu’après deux collectes successives concordantes."],
            [
              "Un jour où une liste ou la méthode change, le journal ne garde que les déménagements sûrs : le site, ses serveurs de noms ou son courriel ont changé à la fois de réseau et de société, et la nouvelle réponse a été vue deux jours de suite.",
            ],
            [
              "Si une collecte change plus de 2 % des classements, rien n’est publié, et l’état de la veille reste affiché.",
            ],
            ["Des domaines témoins, au comportement connu, sont contrôlés à chaque collecte."],
            ["Au-delà de 2 % de domaines dont le résolveur de contrôle ne confirme pas l’échec, rien n’est publié."],
            [
              "Quand le résolveur de la collecte ne répond pas pour un domaine, la collecte pose les mêmes questions à Quad9, un résolveur public, avant de le compter en échec. La réponse de Quad9 est gardée, avec son chemin (« quad9 » sur la radiographie et dans les données ouvertes, au lieu de « knot-local », le résolveur de la collecte). Une réponse « le nom n’existe pas » de Quad9 n’est jamais gardée : il bloque ainsi certains domaines. Ce repli est limité : par moitié de la collecte, au plus 800 de ces domaines sont reposés à Quad9, et il s’arrête dix minutes quand dix domaines de suite restent sans réponse. Au-delà, un domaine en échec est compté tout de suite. La collecte ne s’arrête que si 15 % des domaines échouent encore après ce repli.",
            ],
            [
              "La mesure est polie : un agent utilisateur qui s’identifie, aucune requête vers les sites mesurés, et un débit limité. L’objectif est de ne jamais dépasser 10 questions par seconde vers un même serveur. Une limite plus large est publiée : jamais plus de 15 questions en une seconde vers un même serveur, et au plus une seconde au-delà de 10 (ou 0,1 % des secondes, si c’est plus). Chaque jour, les dépassements de la collecte, questions propres du résolveur comprises (sa validation DNSSEC, par exemple), sont publiés dans les données ouvertes, puis étudiés.",
            ],
          ],
        },
      ],
    },
    {
      titre: "Refaire une mesure à la main",
      blocs: [
        {
          paragraphe: [
            "Sous Windows : ",
            { valeur: "Resolve-DnsName -Name www.impots.gouv.fr -Server 9.9.9.9" },
            ". Sous macOS ou Linux : ",
            { valeur: "dig www.impots.gouv.fr @9.9.9.9" },
            ". Chaque Radiographie donne, en mode expert, les commandes de chacune de ses couches.",
          ],
        },
      ],
    },
    {
      blocs: [{ paragraphe: ["Version de la méthode : 0.6."] }],
    },
  ],
  sources: [
    ["La méthode détaillée, dans le dépôt public de Sovermap."],
  ],
  // The page's last change: chantier 5 (its texts; method 0.5, of 08/12/2026).
  revision: REVISION_C5,
});

export const confidentialite: PageDeTexte = soignee({
  chemin: "/confidentialite",
  datee: true,
  court: "Confidentialité",
  titre: "Confidentialité",
  description:
    "Ce que Sovermap sait de ses visiteurs : aucun cookie ni traceur de sa part ; les journaux de son hébergeur ; les messages qu’on lui écrit ; vos droits.",
  chapo:
    "Sovermap n’a ni compte, ni cookie, ni traceur. Il ne reste que les journaux techniques de son hébergeur, les messages que vous lui écrivez et, rarement, une vérification de son pare-feu.",
  sections: [
    {
      titre: "Le responsable du traitement",
      blocs: [
        {
          paragraphe: [
            "Le responsable du traitement est l’éditeur de Sovermap, un particulier, à titre non professionnel (voir les ",
            { lien: "mentions légales", vers: "/mentions-legales" },
            "). Il est joignable à ",
            { valeur: CONTACT },
            ".",
          ],
        },
      ],
    },
    {
      titre: "Aucun cookie, aucun traceur",
      blocs: [
        {
          paragraphe: [
            "Sovermap ne dépose lui-même aucun cookie et n’écrit rien dans votre navigateur. Il ne charge rien d’un autre domaine : ni police, ni script, ni image, ni mesure d’audience. Il n’y a donc aucun bandeau à accepter. Quand vous suivez un lien vers un autre site, votre navigateur ne lui dit pas que vous venez de Sovermap.",
          ],
        },
        {
          paragraphe: [
            "Une exception vient de son hébergeur, Vercel : un visiteur pris pour un robot peut recevoir une vérification. Après une vérification réussie, Vercel garde dans ce navigateur un cookie technique de sécurité, une « session de défi », valable une heure et liée à ce navigateur (documentation de Vercel sur les notions de son pare-feu) ; Sovermap ne le lit pas.",
          ],
        },
        {
          paragraphe: [
            "La règle qui s’applique est l’article 82 de la loi Informatique et Libertés : il exempte de consentement ce qui est strictement nécessaire à un service de communication en ligne expressément demandé par l’utilisateur. Parmi ses exemples, la CNIL cite les traceurs qui assurent la sécurité d’un mécanisme d’authentification, ",
            { citation: "par exemple en limitant les tentatives d’accès robotisées ou inattendues" },
            " (page « Cookies et traceurs : que dit la loi ? »).",
          ],
        },
      ],
    },
    {
      titre: "Les journaux techniques de l’hébergeur",
      blocs: [
        {
          paragraphe: [
            "Comme tout hébergeur, Vercel Inc. note, pour chaque requête, l’adresse IP du visiteur, son navigateur et l’heure. Ces journaux servent à faire fonctionner et à protéger le site. L’éditeur en est responsable ; Vercel agit pour lui, comme sous-traitant (au sens du RGPD).",
          ],
        },
        {
          paragraphe: [
            "Ses conditions l’autorisent aussi, pendant et après le contrat, à utiliser les données nées de son service, dont ses journaux, à toute fin commerciale, à sa discrétion, et à n’en divulguer que des formes agrégées ou dépersonnalisées ; elles disent qu’il traite les données personnelles comme responsable du traitement ou comme sous-traitant, selon les cas. Sa politique de confidentialité vaut pour ce qu’il traite comme responsable ; elle cite l’adresse IP des visiteurs des sites de ses clients parmi les informations qu’il reçoit d’eux, et exclut ce qu’il traite pour le compte d’un client, que régit la politique de ce client : pour ce site, la présente page.",
          ],
        },
        {
          liste: [
            [
              "Base juridique : l’intérêt légitime de l’éditeur à faire fonctionner et à protéger le site (RGPD, article 6, paragraphe 1, f).",
            ],
            [
              "Durée : le tableau de bord de Vercel montre une heure de journaux d’exécution pour ce site (sa documentation, mise à jour le 28/08/2026). Ni ses conditions, ni sa politique de confidentialité, ni son accord de traitement des données (mis à jour le 17 mars 2026, qui dit s’appliquer aux offres Pro et Enterprise) ne chiffrent la durée de conservation de ces journaux.",
            ],
            [
              "Transfert : Vercel Inc. a son siège aux États-Unis (440 N Barranca Avenue #4133, Covina, CA 91723). Sa politique de confidentialité déclare qu’il respecte le Data Privacy Framework UE–États-Unis, objet de la décision d’adéquation (UE) 2023/1795 de la Commission européenne. Un pourvoi a été formé devant la Cour de justice contre l’arrêt du Tribunal de l’Union qui a validé cette décision (affaire C-703/25 P). Le droit des États-Unis (18 U.S.C. § 2713, CLOUD Act) peut obliger Vercel Inc. à communiquer des données qu’elle détient, même hors des États-Unis.",
            ],
          ],
        },
      ],
    },
    {
      titre: "Les signalements",
      blocs: [
        {
          liste: [
            [
              "Une issue GitHub est publique : tout le monde peut la lire. La politique de confidentialité de GitHub, Inc. s’y applique ; elle déclare que GitHub respecte le Data Privacy Framework UE–États-Unis. N’y écrivez aucune donnée personnelle. Les issues servent à corriger le site (intérêt légitime, RGPD, article 6, 1, f) et restent publiques tant qu’elles ne sont pas supprimées ; vous pouvez demander leur suppression à ",
              { valeur: CONTACT },
              ".",
            ],
            [
              "Les messages écrits à ",
              { valeur: CONTACT },
              " ou à ",
              { valeur: CONTACT_SECURITE },
              " passent par le routage du courrier de Cloudflare, Inc., qui les transmet à la boîte de l’éditeur, chez un fournisseur de messagerie établi aux États-Unis. Ils ne servent qu’à traiter la demande (une correction, une faille), au titre de l’intérêt légitime de l’éditeur à tenir le site exact et sûr (RGPD, article 6, 1, f), et sont gardés un an au plus. Cloudflare et ce fournisseur déclarent respecter le Data Privacy Framework UE–États-Unis.",
            ],
            [
              "Les réponses du site partent de ",
              { valeur: CONTACT },
              " par Brevo SAS, une société établie à Paris, qui les envoie pour l’éditeur, comme sous-traitant (au sens du RGPD) : l’adresse du destinataire et le message passent par elle. Ses conditions disent qu’elle héberge les données chez OVH, en France, et chez Google Cloud, dans l’Union européenne, et qu’elle passe par Cloudflare (réseau de diffusion et pare-feu), en s’appuyant pour ce transfert sur le cadre UE–États-Unis et des clauses contractuelles types ; elles ne chiffrent pas la durée de conservation des journaux d’envoi.",
            ],
          ],
        },
      ],
    },
    {
      titre: "Ce que Sovermap mesure",
      blocs: [
        {
          paragraphe: [
            "Les données mesurées concernent des organismes et des sociétés, pas des personnes. Les rares champs du DNS qui peuvent contenir une donnée personnelle (l’adresse e-mail d’un administrateur dans un enregistrement SOA, les contacts des registres) ne sont jamais gardés.",
          ],
        },
      ],
    },
    {
      titre: "Vos droits",
      blocs: [
        {
          paragraphe: [
            "Vous pouvez demander l’accès à vos données, leur rectification, leur effacement, la limitation de leur traitement, ou vous y opposer (RGPD, articles 15 à 21), en écrivant à ",
            { valeur: CONTACT },
            ". Vous pouvez aussi adresser une réclamation à la CNIL (RGPD, article 77).",
          ],
        },
      ],
    },
  ],
  sources: [
    [
      "Règlement (UE) 2016/679 (RGPD) : articles 6, 13, 15 à 21, 28 et 77, et chapitre V ; décision d’exécution (UE) 2023/1795.",
    ],
    [
      "Loi n° 78-17, article 82 (cookies et traceurs) ; lignes directrices de la CNIL, délibération n° 2020-091 du 17 septembre 2020.",
    ],
    [
      "Pages de Vercel : ses conditions (mise à jour du 19 octobre 2026 ; § 4, § 11.1 et § 11.4), sa politique de confidentialité (« Privacy Notice », mise à jour du 1er juin 2026) et son accord de traitement des données (mis à jour le 17 mars 2026) ; sa documentation des journaux (mise à jour le 28/08/2026).",
    ],
    [
      "Politique de confidentialité de Cloudflare (en vigueur le 4 novembre 2025) et déclaration de confidentialité de GitHub (en vigueur le 27 avril 2026).",
    ],
    [
      "Avis du pourvoi C-703/25 P, Journal officiel de l’Union européenne, C/2025/6610 du 22 décembre 2025 (contre l’arrêt T-553/23 du Tribunal, 3 septembre 2025).",
    ],
    [
      "Brevo : ses mentions légales, sa politique de confidentialité et ses conditions générales (version du 1er octobre 2025), dont son accord de traitement des données et la liste de ses sous-traitants.",
    ],
  ],
  // 30/11/2026: what Vercel's documents say of the logs (its terms let it also use them for its own account, under its
  // privacy policy; none gives a retention period; the two reviews of PR 11). 01/12/2026: the publisher named on the
  // legal notices; Brevo, read that day. 03/12/2026: rule 0.7 (the firewall's settings and the plan's budget leave the
  // page).
  revision: REVISION_C7,
});

/** Every text page, in the order of the site's footer. */
export const sources: PageDeTexte = soignee({
  chemin: "/sources",
  court: "Sources et licences",
  titre: "Sources et attributions",
  description:
    "Les sources de Sovermap : leur registre public, ses décisions, les téléchargements du jour et les attributions, avec la date réelle de chaque fichier.",
  chapo:
    "Sovermap ne publie que ce que ses sources permettent de republier. Chacune a sa fiche dans un registre public, avant tout usage.",
  sections: [
    {
      titre: "Le registre",
      blocs: [
        {
          paragraphe: [
            "Chaque source est décrite dans un registre public, dans le dépôt de Sovermap : son producteur, son adresse, ce que Sovermap en tire, sa licence ou ses conditions citées mot pour mot avec leur date de lecture, son fichier robots.txt, ses limites, son attribution et la décision prise.",
          ],
        },
        {
          paragraphe: [
            "Une source nouvelle, ou un changement de décision, entre d’abord au registre, avant tout usage. Le fichier robots.txt d’un site se lit avant toute autre requête vers lui. Une protection anti-robots n’est jamais contournée : un fichier fermé aux robots est relevé à la main, dans un navigateur ordinaire, et daté.",
          ],
        },
      ],
    },
    {
      titre: "Les décisions",
      blocs: [
        {
          liste: [
            ["Retenue : la source établit des faits que Sovermap publie, dans le respect de ses conditions."],
            ["Retenue en contrôle seulement : elle sert à vérifier, jamais à classer seule ; rien n’en est republié."],
            [
              "Écartée, parfois pour l’instant : elle n’est pas employée ; sa fiche dit pourquoi, et ce qu’il faudrait pour la rouvrir.",
            ],
            ["En attente : elle demande une adresse de contact ou un relevé manuel."],
          ],
        },
      ],
    },
    ...SECTIONS_CREDITS,
  ],
  sources: [
    ["Le registre des sources de Sovermap : ses règles et ses décisions possibles."],
    ["Les licences des dépendances et des polices du site."],
  ],
  revision: REVISION_C5,
});

/**
 * The legal notices: the publisher and director of the
 * publication, a private individual publishing as a non-professional, named here only (the name comes from the server's
 * environment, lib/editeur-nom.ts, never from the repository); their address and telephone private (LCEN, article 1-1,
 * II), their identity held by the host (C.11, done); the host, the other services, the right of reply. Without a name, the
 * page says « un particulier »: the lists of pages (footer, plan, sitemap) use that version, which names no one.
 */
export function mentionsLegalesAvec(nom: string | null): PageDeTexte {
  return soignee({
    chemin: "/mentions-legales",
    datee: true,
    court: "Mentions légales",
    titre: "Mentions légales",
    description:
      "L’éditeur de Sovermap, son hébergeur, ses autres services et le droit de réponse, selon l’article 1-1 de la loi pour la confiance dans l’économie numérique.",
    chapo: "Qui édite Sovermap, qui l’héberge, et comment écrire au site.",
    sections: [
      {
        titre: "L’éditeur",
        blocs: [
          {
            paragraphe: [
              `Éditeur et directeur de la publication : ${nom === null ? "un particulier" : `${nom}, particulier`}, à titre non professionnel.`,
            ],
          },
          {
            paragraphe: [
              `${nom === null ? "Son nom, son adresse et son numéro de téléphone ne sont pas publiés" : "Son adresse et son numéro de téléphone ne sont pas publiés"} : l’article 1-1, II, de la loi pour la confiance dans l’économie numérique le permet à une personne qui édite un site à titre non professionnel, à condition d’avoir donné à son hébergeur ses éléments d’identification personnelle. Ses éléments d’identification (nom, prénoms, domicile et numéro de téléphone) ont été communiqués à l’hébergeur, Vercel : ils sont enregistrés dans le compte qui héberge le site.`,
            ],
          },
          { paragraphe: ["Pour écrire au site et à son directeur de la publication : ", { valeur: CONTACT }, "."] },
        ],
      },
      {
        titre: "L’hébergeur",
        blocs: [
          {
            paragraphe: [
              `${HEBERGEUR.nom}, ${HEBERGEUR.adresse}. Téléphone\u00a0: ${HEBERGEUR.telephone}, le numéro que Vercel publie sur sa page consacrée aux droits d’auteur.`,
            ],
          },
        ],
      },
      {
        titre: "Les autres services",
        blocs: [
          {
            liste: [
              ["Le nom de domaine, son DNS et le routage du courrier : Cloudflare, Inc., San Francisco, États-Unis."],
              ["L’envoi du courrier du site : Brevo SAS, Paris, France."],
              [
                "Le code et les fichiers de données : GitHub, Inc., San Francisco, États-Unis, filiale de Microsoft Corporation.",
              ],
            ],
          },
        ],
      },
      {
        titre: "Le droit de réponse",
        blocs: [
          {
            paragraphe: [
              "Toute personne nommée ou désignée sur le site dispose d’un droit de réponse. La demande s’adresse au directeur de la publication, à ",
              { valeur: CONTACT },
              ", ou à l’hébergeur, qui la lui transmet sans délai. Elle se présente dans les trois mois qui suivent la mise en ligne du message en cause. La réponse est publiée dans les trois jours de sa réception, à la suite de ce message ou accessible depuis lui (voir ",
              { lien: "Signaler une erreur", vers: "/corrections" },
              ").",
            ],
          },
        ],
      },
    ],
    sources: [
      [
        `Loi n°${NBSP}2004-575 du 21${NBSP}juin 2004 pour la confiance dans l’économie numérique, article 1-1 (I, II et III), version en vigueur, sur Légifrance ; décret n°${NBSP}2007-1527 du 24${NBSP}octobre 2007 (droit de réponse en ligne).`,
      ],
      [
        "Vercel, politique de confidentialité (mise à jour du 1er juin 2026), conditions (mise à jour du 19 octobre 2026) et page des droits d’auteur (vercel.com/legal/dmca-policy).",
      ],
      ["Brevo : ses mentions légales et ses conditions générales (version du 1er octobre 2025)."],
    ],
    revision: REVISION_C7,
    horsIndex: true,
  });
}

/** The legal notices without the publisher's name: for the lists of pages, the sitemap's filter and the tests. */
export const mentionsLegales: PageDeTexte = mentionsLegalesAvec(null);

/**
 * The site map (RGAA 4.1.2, criterion 12.1): with the main menu, the second way to every page. The search
 * of the Atlas finds the domains, not the pages: a map, linked from the footer of every page, finds the pages.
 */
export const planDuSite: PageDeTexte = soignee({
  chemin: "/plan-du-site",
  court: "Plan du site",
  titre: "Plan du site",
  description:
    "Toutes les pages de Sovermap : les données (l’Atlas, les ministères, les sociétés et organismes, les territoires, les démarches, le journal), la méthode et le site.",
  chapo: "Toutes les pages de Sovermap, par rubrique.",
  sections: [
    {
      titre: "Explorer",
      blocs: [
        {
          liste: [
            [
              { lien: "L’Atlas", vers: "/" },
              " : la part des sites de l’État qui dépendent d’un siège hors de l’Union européenne, les pays des sièges, et la recherche d’un domaine.",
            ],
            [
              { lien: "Les ministères", vers: "/ministeres" },
              " et les services de l’État, chacun avec ses domaines ; ",
              { lien: "Comparer deux ministères", vers: "/ministeres/comparer" },
              ".",
            ],
            [
              { lien: "Les sociétés et organismes", vers: "/societes" },
              " qui hébergent ou diffusent les sites mesurés, chacun avec ses domaines.",
            ],
            [
              { lien: "Les territoires", vers: "/territoires" },
              " : les régions, les départements, les communes et leurs groupements.",
            ],
            [{ lien: "Les démarches en ligne", vers: "/demarches" }, " et ce qui sert chacune d’elles."],
            [
              "Une radiographie par domaine mesuré, et une page par pays des sièges : la recherche de l’Atlas trouve chaque domaine, et les pages des ministères, des sociétés et des pays y mènent.",
            ],
          ],
        },
      ],
    },
    {
      titre: "Comprendre",
      blocs: [
        {
          liste: [
            [{ lien: "La méthode", vers: "/methode" }, ", refaisable à la main."],
            [{ lien: "Les enjeux", vers: "/pourquoi-ca-compte" }, "."],
            [
              { lien: "Questions et glossaire", vers: "/questions-frequentes" },
              " : qui héberge les sites de l’État, en chiffres du jour, et le sens des mots.",
            ],
            [
              { lien: "La radiographie de Sovermap", vers: "/radiographie-de-sovermap" },
              " : le site passé à sa propre mesure.",
            ],
          ],
        },
      ],
    },
    {
      titre: "Données",
      blocs: [
        {
          liste: [
            [
              { lien: "Les données ouvertes", vers: "/donnees" },
              " : les fichiers du jour, leurs licences et leurs sommes de contrôle.",
            ],
            [{ lien: "Qualité et fraîcheur", vers: "/qualite" }, " de la collecte du jour."],
            [{ lien: "Le journal", vers: "/journal" }, " des changements confirmés, jour par jour."],
            [{ lien: "Les sources", vers: "/sources" }, ", leurs licences et leurs limites."],
            [{ lien: "Citer Sovermap", vers: "/citer" }, " : la référence à écrire, avec la date."],
          ],
        },
      ],
    },
    {
      titre: "Le site",
      blocs: [
        {
          liste: [
            [{ lien: "À propos", vers: "/a-propos" }, "."],
            [{ lien: "Signaler une erreur", vers: "/corrections" }, "."],
            [{ lien: "Confidentialité", vers: "/confidentialite" }, "."],
            [{ lien: "Mentions légales", vers: "/mentions-legales" }, "."],
          ],
        },
      ],
    },
  ],
  sources: [["Les pages du site, rangées comme le menu les range."]],
  revision: REVISION_G,
});

/**
 * The frequently asked questions (chantier 4, G.2): the questions people ask about who hosts the State's websites, each
 * answered in a few sentences, with the day's figure when one answers it (a « donnee » segment, read from the data when
 * the page is rendered: never written by hand) and the page that shows it. The list of its questions is its first
 * section, each question a section of its own with an anchor.
 */
const QUESTIONS: readonly { ancre: string; question: string; blocs: readonly Bloc[] }[] = [
  {
    ancre: "quest-ce-que-sovermap",
    question: "Qu’est-ce que Sovermap ?",
    blocs: [
      {
        paragraphe: [
          `Sovermap est un instrument de mesure public${NBSP}: chaque jour, par le DNS seulement, il relève qui héberge les sites de l’État et les domaines publics de la liste officielle, communes comprises, et montre la société ou l’organisme, sa maison mère et le pays de leurs sièges, chacun avec son niveau de preuve.`,
        ],
      },
      {
        paragraphe: [
          "C’est un site indépendant, sans lien avec l’État. La page ",
          { lien: "À propos", vers: "/a-propos" },
          " dit ce qu’il fait et ce qu’il ne fait pas ; la ",
          { lien: "méthode", vers: "/methode" },
          " montre comment refaire chaque mesure à la main.",
        ],
      },
    ],
  },
  {
    ancre: "qui-heberge",
    question: "Qui héberge les sites de l’État français ?",
    blocs: [
      {
        paragraphe: [
          "Cela dépend du site. Chaque site public est servi par une société ou un organisme public, qui change d’un site à l’autre : un hébergeur ou, devant lui, un réseau de diffusion (CDN). Sovermap cherche chaque jour qui sert chaque site mesuré, par le DNS seulement, et n’écrit que ce que ses sources établissent : « confirmé » quand deux sources indépendantes concordent, « probable » quand une seule le dit, « non déterminé » sinon.",
        ],
      },
      {
        paragraphe: [
          "Le ",
          { donnee: "jour" },
          ", le chiffre du jour porte sur ",
          { donnee: "domaines" },
          `${NBSP}domaines de l’État dont le site répond. `,
          { lien: "L’Atlas", vers: "/" },
          " donne ce chiffre et cherche un domaine ; la page ",
          { lien: "Les sociétés et organismes", vers: "/societes" },
          " liste ceux qui servent les sites, chacun avec ses domaines.",
        ],
      },
    ],
  },
  {
    ancre: "en-france",
    question: "Les sites de l’État sont-ils hébergés en France ?",
    blocs: [
      {
        paragraphe: [
          "Sovermap ne dit pas où se trouvent les serveurs : il ne géolocalise aucune adresse. Il dit le pays du siège de la société qui sert chaque site, et celui du siège de sa maison mère. Un site peut donc être servi depuis la France par une société dont le siège est dans un autre pays, et l’inverse.",
        ],
      },
      {
        paragraphe: [
          "Les pays du jour sont dans le tableau de ",
          { lien: "l’Atlas", vers: "/" },
          ", et chaque pays a sa page, dont celle de ",
          { lien: "la France", vers: "/pays/france" },
          ".",
        ],
      },
    ],
  },
  {
    ancre: "hors-ue",
    question: "Quelle part des sites de l’État dépend d’un siège hors de l’Union européenne ?",
    blocs: [
      {
        paragraphe: [
          "Le ",
          { donnee: "jour" },
          ", au moins ",
          { donnee: "auMoins" },
          " des ",
          { donnee: "domaines" },
          `${NBSP}domaines de l’État dont le site répond sont servis par une société dont le siège, ou celui de sa maison mère, est hors de l’Union européenne. Chacun de ces liens est vérifié par deux sources indépendantes. `,
          { donnee: "probable" },
          " de plus le sont probablement (une seule source). Pour ",
          { donnee: "mereNonTrouvee" },
          ", la maison mère n’a pas été trouvée. Pour ",
          { donnee: "nonDetermine" },
          ", la mesure ne permet pas de conclure.",
        ],
      },
      {
        paragraphe: [
          "Ces parts sont des seuils, pas un jugement : une dépendance n’est pas une faute. La définition complète est dans ",
          { lien: "la méthode", vers: "/methode" },
          ", et chaque pays des sièges a sa page, par exemple celle des ",
          { lien: "États-Unis", vers: "/pays/etats-unis" },
          ".",
        ],
      },
    ],
  },
  {
    ancre: "non-determine",
    question: "Que veut dire « non déterminé » ?",
    blocs: [
      {
        paragraphe: [
          "Une couche est « non déterminée » quand les sources manquent ou se contredisent : Sovermap ne devine jamais, et montre le désaccord. Le ",
          { donnee: "jour" },
          ", pour ",
          { donnee: "nonDetermine" },
          " des domaines du chiffre du jour, la mesure ne permet pas de conclure, et pour ",
          { donnee: "mereNonTrouvee" },
          ", la maison mère n’a pas été trouvée. Cela ne dit rien du site lui-même : c’est une limite de ce qu’on peut établir de l’extérieur. Les autres mots de la mesure sont dans le ",
          { lien: "glossaire", vers: "/questions-frequentes#glossaire" },
          ".",
        ],
      },
    ],
  },
  {
    ancre: "cloud-act",
    question: "Que dit le CLOUD Act des sites publics servis par un exploitant dont le siège retenu est aux États-Unis ?",
    blocs: [
      {
        paragraphe: [
          "Une loi des États-Unis prévoit que les fournisseurs soumis à ce droit communiquent, sur demande légale, les données qu’ils détiennent, même stockées hors des États-Unis (18 U.S.C. § 2713, issu du CLOUD Act de 2018). Sovermap ne voit ni les données d’un site ni leur sensibilité : il ne dit donc jamais qu’un site y est soumis, ni qu’il est en faute.",
        ],
      },
      {
        paragraphe: [
          "Le ",
          { donnee: "jour" },
          ", ",
          { donnee: "etatsUnis" },
          `${NBSP}domaines de l’État ont leur site, leurs serveurs de noms ou leur courriel chez un exploitant dont le siège retenu est aux États-Unis, quel que soit le niveau de confiance ; la page des `,
          { lien: "États-Unis", vers: "/pays/etats-unis" },
          " liste ces exploitants. Les textes, cités et datés, sont dans ",
          { lien: "Les enjeux", vers: "/pourquoi-ca-compte" },
          ".",
        ],
      },
    ],
  },
  {
    ancre: "secnumcloud",
    question: "Que veut dire SecNumCloud pour un site public ?",
    blocs: [
      {
        paragraphe: [
          "SecNumCloud est une qualification de l’ANSSI pour des offres de cloud. Elle porte sur un service désigné, pas sur une société ; elle atteste notamment que ce service offre une protection vis-à-vis du droit extra-européen.",
        ],
      },
      {
        paragraphe: [
          "La doctrine « Cloud au centre » (règle R9 de la DINUM) demande une offre qualifiée SecNumCloud pour les données d’une sensibilité particulière, que Sovermap ne voit pas. Une radiographie a sa couche SecNumCloud : qu’une société ait au moins une offre qualifiée ne veut pas dire que le site qu’elle sert l’utilise. Aujourd’hui, les données publiées ne relient pas la qualification à la société : la couche le précise. Les textes sont dans ",
          { lien: "Les enjeux", vers: "/pourquoi-ca-compte" },
          ".",
        ],
      },
    ],
  },
  {
    ancre: "cloud-souverain",
    question: "Qu’appelle-t-on un cloud souverain ?",
    blocs: [
      {
        paragraphe: [
          "Il n’y a pas de définition unique, et Sovermap n’en retient aucune : il ne dit jamais qu’un hébergement est souverain ou ne l’est pas. Le plus souvent, le mot désigne un cloud dont le fournisseur n’est soumis qu’au droit européen, ou français, et non à une loi étrangère qui pourrait lui imposer de communiquer des données.",
        ],
      },
      {
        paragraphe: [
          "Ce que Sovermap mesure aide à en juger : le pays du siège de la société qui sert chaque site, et celui de sa maison mère, avec la source de chaque lien. Les deux questions qui précèdent en parlent : le CLOUD Act et SecNumCloud (la qualification de l’ANSSI). Les textes, cités et datés, sont dans ",
          { lien: "Les enjeux", vers: "/pourquoi-ca-compte" },
          ".",
        ],
      },
    ],
  },
  {
    ancre: "hebergeurs-francais",
    question: "Quels hébergeurs français servent les sites de l’État ?",
    blocs: [
      {
        paragraphe: [
          "Le ",
          { donnee: "jour" },
          ", ",
          { donnee: "france" },
          `${NBSP}domaines de l’État ont leur site, leurs serveurs de noms ou leur courriel chez un exploitant dont le siège retenu est en France, quel que soit le niveau de confiance. La page de `,
          { lien: "la France", vers: "/pays/france" },
          " liste ces exploitants, chacun avec ses domaines.",
        ],
      },
      {
        paragraphe: [
          "Le siège retenu est le plus éloigné des deux : celui de la société, ou celui de sa maison mère. Une société française dont la maison mère est à l’étranger compte donc pour l’étranger. Sovermap ne recommande aucun hébergeur.",
        ],
      },
    ],
  },
  {
    ancre: "societes",
    question: "Quelles sociétés ou quels organismes servent les sites de l’État ?",
    blocs: [
      {
        paragraphe: [
          "Le ",
          { donnee: "jour" },
          ", ",
          { donnee: "exploitants" },
          `${NBSP}sociétés et organismes publics servent des domaines mesurés par Sovermap, pas seulement ceux de l’État. La page `,
          { lien: "Les sociétés et organismes", vers: "/societes" },
          " donne, pour chacun, les domaines qu’il sert, sa chaîne de propriété et le pays de son siège. Sovermap ne les classe pas et n’en recommande aucun.",
        ],
      },
    ],
  },
  {
    ancre: "ministere",
    question: "Comment savoir qui héberge les sites d’un ministère ?",
    blocs: [
      {
        paragraphe: [
          "Le ",
          { donnee: "jour" },
          ", ",
          { donnee: "ministeres" },
          `${NBSP}ministères et services de l’État ont leur page dans `,
          { lien: "Les ministères", vers: "/ministeres" },
          " : pour chacun, ses sites, la société ou l’organisme qui sert chacun d’eux, et le pays de son siège ou de celui de sa maison mère. ",
          { lien: "Comparer deux ministères", vers: "/ministeres/comparer" },
          " les met côte à côte.",
        ],
      },
    ],
  },
  {
    ancre: "commune",
    question: "Comment savoir qui héberge le site d’une commune ou d’un département ?",
    blocs: [
      {
        paragraphe: [
          "La page ",
          { lien: "Les territoires", vers: "/territoires" },
          " donne, par région, département, commune et groupement de communes, qui sert leurs sites et les pays des sièges.",
        ],
      },
    ],
  },
  {
    ancre: "site-precis",
    question: "Comment savoir qui héberge un site précis ?",
    blocs: [
      {
        paragraphe: [
          "Chaque domaine mesuré a sa radiographie. La recherche de ",
          { lien: "l’Atlas", vers: "/" },
          " la trouve par le nom du domaine, par exemple ",
          { valeur: "impots.gouv.fr" },
          ". Elle montre, couche par couche, du nom au pays du siège, la source, la date et le niveau de confiance de chaque couche, et de quoi refaire la mesure à la main. Un site absent de la liste officielle des noms de domaine du secteur public et des autres sources ouvertes de Sovermap n’a pas de radiographie.",
        ],
      },
    ],
  },
  {
    ancre: "mesure",
    question: "Comment Sovermap mesure-t-il, et visite-t-il les sites ?",
    blocs: [
      {
        paragraphe: [
          "Sovermap ne mesure que le DNS, l’annuaire d’Internet : il ne visite jamais les sites mesurés (aucune page n’est téléchargée, aucune connexion n’est ouverte vers eux) et ne géolocalise aucune adresse. Il relie ensuite chaque réseau à sa société et à son pays par des registres ouverts. Pour qu’une couche soit « confirmée », deux sources indépendantes doivent concorder.",
        ],
      },
      {
        paragraphe: [
          "La ",
          { lien: "méthode", vers: "/methode" },
          " est refaisable à la main, commande par commande, et le code est public.",
        ],
      },
    ],
  },
  {
    ancre: "juge",
    question: "Sovermap juge-t-il un hébergeur ou un site ?",
    blocs: [
      {
        paragraphe: [
          "Non. Sovermap décrit des dépendances, sourcées et datées : il ne dit jamais qu’un site est « conforme » ou « non conforme », ni qu’un hébergeur est « souverain » ou ne l’est pas. Il ne voit ni les données d’un site, ni leur sensibilité, ni les contrats de son éditeur : une dépendance n’est pas une faute. Voir ",
          { lien: "Les enjeux", vers: "/pourquoi-ca-compte" },
          ".",
        ],
      },
    ],
  },
  {
    ancre: "a-jour",
    question: "Les chiffres sont-ils à jour ?",
    blocs: [
      {
        paragraphe: [
          "Ceux de cette page sont ceux de la collecte du ",
          { donnee: "jour" },
          ". La mesure est refaite chaque jour, et chaque jour remplace le précédent. La page ",
          { lien: "Qualité", vers: "/qualite" },
          " dit l’âge de chaque source et les contrôles qui ont validé la collecte, et ",
          { lien: "le journal", vers: "/journal" },
          " les changements d’hébergement confirmés.",
        ],
      },
    ],
  },
  {
    ancre: "sources-des-donnees",
    question: "D’où viennent les données de Sovermap ?",
    blocs: [
      {
        paragraphe: [
          "Du DNS public, qui est l’annuaire ouvert d’Internet, et de listes et de registres publics : les listes officielles des domaines publics et de leur rattachement, les registres des réseaux et des sociétés. Sovermap ne visite aucun des sites mesurés. La page ",
          { lien: "Sources et licences", vers: "/sources" },
          " donne chaque source et sa licence ; la page ",
          { lien: "La méthode", vers: "/methode" },
          " dit comment elles servent.",
        ],
      },
    ],
  },
  {
    ancre: "donnees",
    question: "Les données sont-elles libres, et comment les citer ?",
    blocs: [
      {
        paragraphe: [
          "Oui : les données se réutilisent librement (Licence Ouverte 2.0, sauf les noms d’organisations tirés de la base du RIPE, soumis à ses conditions) et le code est sous licence EUPL 1.2. La page ",
          { lien: "Données ouvertes", vers: "/donnees" },
          " donne les fichiers du jour en CSV et en JSON, avec leurs sommes de contrôle. La page ",
          { lien: "Citer Sovermap", vers: "/citer" },
          " donne la référence à écrire, pour le site, pour un chiffre et pour les données.",
        ],
      },
    ],
  },
  {
    ancre: "donnee-fausse",
    question: "Une donnée me semble fausse : que faire ?",
    blocs: [
      {
        paragraphe: [
          "La signaler. La page ",
          { lien: "Signaler une erreur", vers: "/corrections" },
          " dit comment le faire, ce qui se passe ensuite et le droit de réponse. Si l’erreur est confirmée, la donnée est corrigée à la collecte suivante, et la correction est datée.",
        ],
      },
    ],
  },
  {
    ancre: "officiel",
    question: "Sovermap est-il un site de l’État ?",
    blocs: [
      {
        paragraphe: [
          "Non. Sovermap est un site indépendant, sans lien avec l’État : il mesure les sites publics de l’extérieur, par le DNS, avec des sources ouvertes. Voir ",
          { lien: "À propos", vers: "/a-propos" },
          ".",
        ],
      },
    ],
  },
];

export const questionsFrequentes: PageDeTexte = soignee({
  chemin: "/questions-frequentes",
  court: "Questions et glossaire",
  titre: "Questions fréquentes : qui héberge les sites de l’État ?",
  description:
    "Qui héberge les sites de l’État, quelle part dépend d’un siège hors de l’UE, que veut dire « non déterminé » : les réponses, avec les chiffres du jour.",
  chapo:
    "Les réponses aux questions les plus posées sur l’hébergement des sites publics français. Chaque chiffre est celui du jour, lu dans les données, avec la page qui le montre.",
  sections: [
    {
      titre: "Les questions",
      ancre: "questions",
      blocs: [{ liste: QUESTIONS.map((q) => [{ lien: q.question, vers: `/questions-frequentes#${q.ancre}` }]) }],
    },
    ...QUESTIONS.map((q) => ({ titre: q.question, ancre: q.ancre, blocs: q.blocs })),
    SECTION_GLOSSAIRE,
  ],
  sources: [
    [
      "Les données publiées de Sovermap, état du ",
      { donnee: "jour" },
      " (",
      { lien: "Données ouvertes", vers: "/donnees" },
      ").",
    ],
    [
      "La ",
      { lien: "méthode", vers: "/methode" },
      " et le ",
      { lien: "glossaire", vers: "/questions-frequentes#glossaire" },
      " de Sovermap.",
    ],
    ["Pour les textes de droit : ", { lien: "Les enjeux", vers: "/pourquoi-ca-compte" }, " et ses sources."],
  ],
  revision: REVISION_C8,
});

/**
 * « Citer Sovermap » (chantier 4, G.4): the forms of citation that the open files and the pages already carry, gathered
 * and linked: the reference of the day's state (etat.json's own, a « donnee » segment), the site, a page, a figure.
 */
export const citer: PageDeTexte = soignee({
  chemin: "/citer",
  court: "Citer Sovermap",
  titre: "Citer le site, ses chiffres et ses données",
  description:
    "Comment citer Sovermap : la référence des données du jour, du site, d’une page ou d’un chiffre, avec la licence et la date à indiquer.",
  chapo:
    "Comment citer le site, un chiffre ou les données, avec la date à donner. Chaque jour remplace le précédent : la date compte.",
  sections: [
    {
      titre: "Citer les données du jour",
      ancre: "donnees",
      blocs: [
        { paragraphe: ["La référence à écrire est celle du fichier d’état du jour, mot pour mot :"] },
        { liste: [[{ donnee: "reference" }]] },
        {
          paragraphe: [
            "Elle donne la source, la date de l’état publié et la licence, comme la Licence Ouverte 2.0 le demande. Elle ne doit pas laisser croire que Sovermap, ou les producteurs de ses sources, approuvent votre travail. Les fichiers eux-mêmes sont sur la page ",
            { lien: "Données ouvertes", vers: "/donnees" },
            ".",
          ],
        },
      ],
    },
    {
      titre: "Citer le site ou une page",
      ancre: "site",
      blocs: [
        {
          paragraphe: [
            "Le site : Sovermap, « Qui héberge l’État ? », ",
            { valeur: "https://sovermap.com" },
            ", puis la date de votre consultation.",
          ],
        },
        {
          paragraphe: [
            "Une page : son titre, « Sovermap », la date des données qu’elle montre et son adresse. En bas de chaque page de données, « Citer cette page » donne cette forme toute faite.",
          ],
        },
      ],
    },
    {
      titre: "Citer un chiffre",
      ancre: "chiffre",
      blocs: [
        {
          paragraphe: [
            "Un chiffre change chaque jour : donnez-le avec sa date et ce qu’il couvre. Par exemple : le ",
            { donnee: "jour" },
            ", au moins ",
            { donnee: "auMoins" },
            " des ",
            { donnee: "domaines" },
            `${NBSP}domaines de l’État dont le site répond sont servis par une société dont le siège, ou celui de sa maison mère, est hors de l’Union européenne (chaque lien vérifié par deux sources indépendantes).`,
          ],
        },
        {
          paragraphe: [
            "« Au moins » est le chiffre confirmé : le « probable » et le « non déterminé » se citent à part. La définition complète est dans ",
            { lien: "la méthode", vers: "/methode" },
            ", et les réponses aux questions les plus posées dans les ",
            { lien: "questions fréquentes", vers: "/questions-frequentes" },
            ".",
          ],
        },
      ],
    },
    {
      titre: "Dire le pays du siège, pas celui des serveurs",
      ancre: "siege",
      blocs: [
        {
          paragraphe: [
            "Sovermap donne le pays du siège de la société qui sert un site, et celui de sa maison mère, jamais l’emplacement des serveurs. Écrivez « servi par une société ou un organisme dont le siège est dans tel pays », pas « hébergé dans tel pays ».",
          ],
        },
      ],
    },
    {
      titre: "Pour les logiciels et les robots",
      ancre: "robots",
      blocs: [
        {
          paragraphe: [
            "Le fichier ",
            { valeur: "/llms.txt" },
            " résume le site et renvoie aux fichiers complets du jour, qu’il vaut mieux prendre que de lire les pages une à une. Le fichier ",
            { valeur: "/llms-full.txt" },
            " réunit les pages de fond en un seul texte.",
          ],
        },
      ],
    },
  ],
  sources: [
    ["La Licence Ouverte 2.0 (Etalab) : la source et la date de dernière mise à jour de l’information réutilisée."],
    [
      "Le fichier d’état du jour, ",
      { valeur: "etat.json" },
      ", champ ",
      { valeur: "citer" },
      ", et la page ",
      { lien: "Données ouvertes", vers: "/donnees" },
      ".",
    ],
  ],
  revision: REVISION_G,
});

export const PAGES_DE_TEXTE: readonly PageDeTexte[] = [
  aPropos,
  methode,
  pourquoi,
  questionsFrequentes,
  sources,
  citer,
  radiographieDeSovermap,
  corrections,
  confidentialite,
  mentionsLegales,
  planDuSite,
];
