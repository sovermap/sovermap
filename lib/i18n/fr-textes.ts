// The words of the text pages, page by page: the one source of what they say, with their sources and the day
// of their last revision. French
// typography: a non-breaking space before « : ; ! ? » and inside « » (DESIGN.md §6).
import { CONTACT, CONTACT_SECURITE, HEBERGEUR } from "@/lib/editeur";
import { LOGICIELS } from "@/lib/credits";
import { DEPOT } from "@/lib/llms";
import type { Bloc, PageDeTexte, Section, Segment } from "@/lib/textes";
import { NOMS_COURTS } from "./navigateur-coque";
import { REPONSES_FR } from "./reponses";

const NBSP = " ";
/** The day the pages were last rewritten, in one of their two languages: the site maps give it, so it is a true one. */
const REVISION = "2026-12-25";
/** The privacy and legal pages: a day of their own, for their words move less often. */
const REVISION_LEGALE = "2026-12-25";

/**
 * French typography for a text written with plain spaces: a non-breaking space before « : ; ! ? », inside « », and
 * between the groups of a number (1 900); and before « % », after « n° » and « § »,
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
        "paragraphe" in b
          ? { paragraphe: b.paragraphe.map(segment) }
          : { ...b, liste: b.liste.map((e) => e.map(segment)) },
      ),
    })),
    sources: p.sources.map((s) => s.map(segment)),
  };
}

export const aPropos: PageDeTexte = soignee({
  chemin: "/a-propos",
  titre: NOMS_COURTS.fr["/a-propos"],
  description:
    "Sovermap est un instrument de mesure public et indépendant. Chaque jour, par le DNS, il relève qui héberge les sites de l’État et des collectivités.",
  chapo:
    "Sovermap mesure chaque jour qui héberge les sites de l’État et des collectivités. C’est un site indépendant, sans lien avec l’État.",
  sections: [
    {
      titre: `Qu’est-ce que Sovermap${NBSP}?`,
      blocs: [
        {
          paragraphe: [
            "Sovermap est un instrument de mesure public. Chaque jour, par le DNS seulement, il relève qui héberge les sites de l’État et des autres organismes publics français, communes comprises. Il montre l’exploitant, sa maison mère et le pays de leurs sièges, avec le niveau de preuve de chaque fait.",
          ],
        },
        {
          paragraphe: [
            "Le DNS est l’annuaire d’Internet. Sovermap ne visite jamais les sites qu’il mesure : il ne télécharge aucune page et n’ouvre aucune connexion vers eux.",
          ],
        },
        {
          paragraphe: [
            "Les domaines viennent de la liste officielle des noms de domaine du secteur public, complétée par d’autres sources ouvertes. Il y en a des dizaines de milliers, et ceux de l’État n’en sont qu’une petite part. Leurs nombres du jour sont sur la page ",
            { lien: "Qualité des données", vers: "/qualite" },
            ".",
          ],
        },
        {
          paragraphe: [
            "Sovermap est indépendant de l’État. Il a en revanche des liens avec des sociétés qu’il décrit. Son hébergement, ses données et son nom de domaine dépendent de sociétés qui peuvent figurer dans ses mesures. La page ",
            { lien: "Radiographie de Sovermap", vers: "/radiographie-de-sovermap" },
            " les nomme.",
          ],
        },
        {
          paragraphe: [
            "Son code (licence EUPL 1.2) et ses données (Licence Ouverte 2.0) sont publics. Chacun peut refaire la mesure à la main : la ",
            { lien: "méthode", vers: "/methode" },
            " dit comment.",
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
            ["Des faits, sans note ni classement. Une dépendance se décrit, personne n’est jugé."],
            ["Toute la chaîne : serveurs de noms, adresses, réseau, exploitant, maison mère et pays de leurs sièges."],
            [
              "Un niveau de preuve pour chaque fait : « confirmé » pour deux sources indépendantes, « probable » pour une seule.",
            ],
            [
              "Une mesure chaque jour, des sites de l’État et de ceux des autres organismes publics, communes comprises.",
            ],
            [
              "Les trois commandes pour refaire la mesure d’un domaine à la main : le site, les serveurs de noms et le courriel.",
            ],
            ["Le journal des changements, et les données ouvertes du jour avec leurs sommes de contrôle."],
            [
              "Ses limites : Sovermap donne le pays du siège, jamais l’emplacement des serveurs, ni un avis sur le respect du droit.",
            ],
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
  revision: REVISION,
});

export const corrections: PageDeTexte = soignee({
  chemin: "/corrections",
  titre: NOMS_COURTS.fr["/corrections"],
  description:
    "Une donnée de Sovermap vous semble fausse ? Voici comment la signaler, ce qui se passe ensuite, et comment exercer votre droit de réponse.",
  chapo:
    "Une donnée vous semble fausse ? Signalez-la. Sovermap peut se tromper : une source en retard, une société mal reliée à sa maison mère, un site mal classé. Chaque correction est datée. Aucun délai de réponse n’est garanti.",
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
              ". Votre adresse n’est jamais publiée. Le message est gardé un an au plus (voir ",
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
            [
              "Votre signalement attend qu’une personne le lise, sans délai garanti. Elle le compare alors aux sources de la couche en cause : l’étape de la mesure où l’erreur se trouverait.",
            ],
            ["Si l’erreur est confirmée, la donnée est corrigée à la collecte suivante, et la correction est datée."],
            [
              `Si la règle elle-même est en cause, la méthode change de version. Ce jour-là est marqué «${NBSP}règles nouvelles${NBSP}».`,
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
            "Elle se fait par lettre recommandée avec avis de réception, ou par tout autre moyen qui garantit votre identité et prouve sa réception (décret n° 2007-1527, article 1). Elle donne (article 2) :",
          ],
        },
        {
          liste: [
            ["Les références du message en cause, et la façon d’y accéder sur le site."],
            ["Le nom de son auteur, s’il est indiqué."],
            ["La nature du contenu : un écrit, des sons ou des images."],
            ["Les passages contestés."],
            ["La teneur de la réponse demandée."],
          ],
        },
        {
          paragraphe: [
            "La réponse est publiée gratuitement, dans les trois jours de sa réception. Elle paraît à la suite du message en cause, ou accessible depuis lui, aussi longtemps que lui. Elle est limitée à la longueur de ce message, et à 200 lignes au plus.",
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
  revision: REVISION,
});

/** The glossary: a section of the page of the questions. */
const SECTION_GLOSSAIRE: Section = {
  titre: "Glossaire",
  ancre: "glossaire",
  blocs: [
    { paragraphe: ["Les mots du site, en quelques mots chacun."] },
    {
      termes: true,
      liste: [
        ["DNS : l’annuaire d’Internet. Il donne les adresses qui correspondent à un nom. Sovermap ne mesure que lui."],
        ["Domaine : un nom enregistré auprès d’un registre, par exemple ", { valeur: "impots.gouv.fr" }, "."],
        ["Nom web : le nom qui mène au site d’un domaine, souvent ", { valeur: "www." }, " suivi du domaine."],
        ["Serveurs de noms : les serveurs qui répondent, dans le DNS, pour un domaine."],
        [
          "DNSSEC : une signature des réponses du DNS. Elle permet de vérifier qu’elles n’ont pas été modifiées en route. Sovermap indique si ces réponses ont pu être vérifiées. Il ne juge pas l’absence de signature.",
        ],
        [
          "Résolveur : un serveur qui cherche les réponses dans le DNS. Sovermap a le sien, et en interroge d’autres pour contrôler ses mesures.",
        ],
        ["CNAME : un alias, c’est-à-dire un nom qui renvoie vers un autre nom."],
        ["Adresse : une adresse IPv4 ou IPv6, le numéro où mène un nom."],
        [
          "AS (système autonome) : un réseau d’Internet, désigné par un numéro, par exemple ",
          { valeur: "AS16276" },
          ". Chaque adresse appartient au réseau qui l’annonce.",
        ],
        ["Exploitant : la société, ou l’organisme public, qui tient un réseau."],
        [
          "Maison mère : la société, ou l’organisme public, qui contrôle l’exploitant, tout en haut de la chaîne de propriété.",
        ],
        [
          "Sans maison mère : aucune société ne contrôle cet exploitant. Il appartient par exemple à des personnes, à ses salariés, à des fonds ou à de nombreux actionnaires. Sovermap ne l’écrit que si une source le dit, et ne nomme jamais ces personnes.",
        ],
        [
          "Maison mère non trouvée : l’exploitant est connu, mais Sovermap n’a pas trouvé sa maison mère. Le site est alors compté à part, car le pays de l’exploitant ne dit pas celui de sa maison mère. Une exception : si l’exploitant a lui-même son siège hors de l’Union européenne, le site est compté hors de l’Union. Mais cet exploitant n’est rangé dans aucun pays : sa maison mère pourrait être ailleurs.",
        ],
        [
          "Siège retenu : le plus lointain des deux, celui de l’exploitant ou celui de sa maison mère. Du plus proche au plus lointain : France, reste de l’Union européenne, reste de l’Europe, reste du monde. Ce n’est jamais l’emplacement des serveurs.",
        ],
        [
          "CDN (réseau de diffusion) : un réseau placé devant un site, qui le sert aux visiteurs depuis ses propres serveurs.",
        ],
        ["Hébergé par : l’adresse du site mène au réseau de cet exploitant."],
        [
          "Diffusé par : l’adresse du site mène à un CDN, tenu par cette société. De l’extérieur, on ne voit pas l’hébergeur placé derrière.",
        ],
        ["Confirmé : au moins deux sources indépendantes disent la même chose."],
        ["Probable : une seule source le dit, et aucune autre ne dit le contraire."],
        [
          "Sources indépendantes : deux sources qui n’ont ni le même auteur, ni la même base de données. Pour dire à qui appartient une société, elle et son groupe ne comptent que pour une source. Il en faut alors une autre, extérieure : la décision d’une autorité, les comptes d’un autre groupe, ou un registre officiel qui constate lui-même la détention. Ce que la société déclare à un registre ne compte pas. Des comptes certifiés non plus : l’auditeur juge les comptes dans leur ensemble, pas ce lien.",
        ],
        ["Non déterminé : les sources manquent, ou se contredisent. Sovermap montre le désaccord et ne devine jamais."],
        [
          "Ne répond pas : un nom ou un serveur qui n’a pas répondu ce jour-là. Il est compté à part, jamais parmi les non déterminés.",
        ],
        [
          "Catégorie : la zone du pays du siège, de la plus proche à la plus lointaine. Ce sont « France », « reste de l’Union », « hors de l’Union, en Europe » (le Royaume-Uni, la Suisse, la Norvège…) et « hors d’Europe ».",
        ],
        ["Hors UE : l’exploitant du site, ou sa maison mère, a son siège hors de l’Union européenne."],
        [
          "Sites de l’État : ceux en ",
          { valeur: ".gouv.fr" },
          ", et ceux des services et établissements que recensent l’annuaire de l’État (le Référentiel de la DILA) et l’Observatoire du SIG. S’y ajoutent ceux des opérateurs de l’État et des établissements publics d’enseignement supérieur. Leur nombre du jour est sur la page ",
          { lien: "Qualité des données", vers: "/qualite" },
          ".",
        ],
        [
          "SecNumCloud : une qualification que l’ANSSI donne à des offres de cloud. Une société peut avoir une offre qualifiée sans que le site qu’elle sert l’utilise.",
        ],
        ["Couche : une étape de la mesure, par exemple les adresses, le réseau ou l’exploitant."],
        [
          "Radiographie : la page d’un domaine. Elle montre qui sert son site, étape par étape, du nom au pays du siège.",
        ],
        [
          "Journal des changements : les changements d’hébergement, jour par jour. Un changement y entre seulement après avoir été vu par deux collectes de suite.",
        ],
      ],
    },
  ],
};

/** The stakes page (« Les enjeux »): every factual paragraph ends with its dated source, read at the source. */
export const pourquoi: PageDeTexte = soignee({
  chemin: "/pourquoi-ca-compte",
  titre: NOMS_COURTS.fr["/pourquoi-ca-compte"],
  description:
    "Droit, économie, géopolitique, débat : ce qui est en jeu quand un site de l’État dépend d’une société dont le siège est à l’étranger. Chaque fait a sa source.",
  chapo:
    "Le pays du siège d’un hébergeur peut décider du droit qui s’applique aux données. Cette page présente le droit, l’économie, la géopolitique et le débat, dans cet ordre. Chaque fait a sa source. Sovermap décrit des dépendances. Il ne dit jamais qu’un site est en faute.",
  sections: [
    {
      titre: "Le droit : ce que les États-Unis peuvent demander",
      blocs: [
        {
          paragraphe: [
            "Un fournisseur de services de communication ou de stockage soumis au droit des États-Unis peut devoir communiquer les données de ses clients, même stockées hors de ce pays. Quand une procédure légale le demande, il doit conserver, sauvegarder ou communiquer celles qu’il détient ou contrôle. Cette règle, issue du CLOUD Act, renvoie au chapitre du code des États-Unis sur l’accès aux communications stockées (18 U.S.C. § 2713, loi publique 115-141 du 23 mars 2018).",
          ],
        },
        {
          paragraphe: [
            "La section 702 de la loi FISA, sur la surveillance du renseignement étranger, permettait de viser des personnes non américaines que l’on pense hors des États-Unis. Les fournisseurs de services de communication pouvaient recevoir des ordres (Congressional Research Service, note LSB11444, 22 juin 2026).",
          ],
        },
        {
          paragraphe: [
            "Cette section a pris fin le 12 juin 2026. Elle devait s’arrêter le 30 avril, mais une loi avait repoussé cette date (loi publique 119-87 du 30 avril 2026). Les ordres et les autorisations déjà donnés restent pourtant valables jusqu’à leur terme, au plus un an après leur délivrance. Les fournisseurs qui s’y conforment gardent leurs protections juridiques (Congressional Research Service, 2026).",
          ],
        },
        {
          paragraphe: [
            "Le 17 mars 2026, avant cette fin, la cour de surveillance du renseignement étranger, la FISC, avait permis à cette collecte de continuer un an de plus. Au 16 décembre, ses approbations devaient arriver à échéance le 17 mars 2027 (Nextgov, 16 décembre 2026).",
          ],
        },
        {
          paragraphe: [
            "Le Congrès a ensuite voté un texte qui prolonge la section 702 jusqu’au 17 juin 2027 : la Chambre des représentants le 16 décembre 2026, par 333 voix contre 88, puis le Sénat le 20 décembre, par 73 voix contre 25. Le président des États-Unis l’a signé le 30 décembre. La prolongation ne prend effet que si plusieurs démarches sont faites. La décision de la FISC du 17 mars 2026 doit être publiée ; le renseignement américain l’a publiée le 21 décembre, avant la signature. Le Trésor doit remettre au Congrès les comptes complets du Judgment Fund, le fonds qui paie les condamnations de l’État fédéral. Le directeur du renseignement national doit ensuite certifier que tout cela est fait, et l’annoncer sur son site. Au 31 décembre, Sovermap n’a pas trouvé cette annonce. Si la prolongation prend effet, elle s’applique comme si elle datait du 11 juin 2026, et toute autorisation encore en vigueur à la nouvelle échéance prend fin (texte S. 1353 et son état, sur govinfo.gov ; renseignement américain, 21 décembre 2026 ; Maison-Blanche, 30 décembre 2026 ; Associated Press, 16 décembre 2026, pour le vote de la Chambre).",
          ],
        },
      ],
    },
    {
      titre: "Le droit : ce que l’Union européenne exige",
      blocs: [
        {
          paragraphe: [
            "Un tribunal ou une autorité d’un pays tiers, hors de l’Union, peut demander de transférer ou de communiquer des données personnelles. Sa décision ne peut être reconnue ou rendue exécutoire que si elle repose sur un accord international en vigueur, comme un traité d’entraide judiciaire (RGPD, règlement 2016/679, article 48).",
          ],
        },
        {
          paragraphe: [
            "Répondre à une telle demande, c’est transférer des données, précise le comité européen de la protection des données. Cela vaut pour le responsable du traitement, qui décide de l’usage des données, et pour son sous-traitant, s’ils sont établis dans l’Union. Accord international ou non, l’envoi doit respecter l’article 6 et le chapitre V du règlement. Sans accord, d’autres bases juridiques et d’autres motifs de transfert peuvent s’appliquer, dont les dérogations de l’article 49 (lignes directrices 02/2024, 4 juin 2025).",
          ],
        },
        {
          paragraphe: [
            "Le cloud, ce sont des services informatiques loués à distance. Le Data Act, règlement européen sur les données, permet à un client de changer de fournisseur. Selon la Commission européenne, son chapitre VII protège les données non personnelles contre l’accès illicite de gouvernements de pays tiers. Le Data Act est entré en vigueur le 11 janvier 2024 et s’applique depuis le 12 septembre 2025 (Commission européenne, 27 novembre 2026).",
          ],
        },
      ],
    },
    {
      titre: "Le droit : envoyer des données aux États-Unis",
      blocs: [
        {
          paragraphe: [
            "La Cour de justice de l’Union européenne a invalidé deux décisions de la Commission sur l’envoi de données aux États-Unis : l’une le 6 octobre 2015, l’autre le 16 juillet 2020. Ces deux décisions n’assuraient pas une protection essentiellement équivalente à celle du droit de l’Union (Cour de justice, communiqué n° 106/25, 3 septembre 2025).",
          ],
        },
        {
          paragraphe: [
            "Le 10 juillet 2023, la Commission a adopté une nouvelle décision, dite d’adéquation, pour le cadre de protection des données entre l’Union et les États-Unis. Un décret présidentiel américain du 7 octobre 2022 avait ajouté des garanties encadrant les services de renseignement (communiqué n° 106/25, 2025).",
          ],
        },
        {
          paragraphe: [
            "Le 3 septembre 2025, le Tribunal de l’Union européenne a rejeté un recours en annulation de cette décision. Il juge qu’à la date de son adoption, les États-Unis assuraient un niveau de protection adéquat aux données transférées vers des organisations de ce pays. Il rappelle que la Commission doit suivre en continu le droit américain. S’il change, elle peut suspendre, modifier ou abroger sa décision (communiqué n° 106/25, 2025).",
          ],
        },
        {
          paragraphe: [
            "Un pourvoi contre cet arrêt a été formé le 31 octobre 2025 devant la Cour de justice (WilmerHale, 1er décembre 2025). Il ne peut porter que sur des points de droit (communiqué n° 106/25, 2025).",
          ],
        },
      ],
    },
    {
      titre: "Le droit : les règles de la France pour le cloud de l’État",
      blocs: [
        {
          paragraphe: [
            "L’article 31 de la loi n° 2024-449 du 21 mai 2024 protège des données d’une sensibilité particulière. L’administration de l’État, ses opérateurs et certains groupements doivent veiller à ce que le service de cloud les protège contre tout accès par des autorités publiques d’États tiers. Seule exception : l’accès que permet le droit de l’Union ou d’un État membre (rapport n° 3054 de l’Assemblée nationale, 8 juillet 2026). Cet article ne vise pas les collectivités territoriales. Une proposition de loi l’étendrait notamment aux régions, aux départements et aux communes de plus de 30 000 habitants (rapport n° 2522 de l’Assemblée nationale, 25 février 2026).",
          ],
        },
        {
          paragraphe: [
            "Le décret n° 2026-272 du 14 avril 2026 rend cette obligation applicable et y soumet six groupements d’intérêt public (Banque des Territoires, 16 avril 2026). Une administration qui avait lancé avant lui sa migration vers le cloud peut demander une dérogation au ministre. Si une offre acceptable existe en France, la dérogation dure dix-huit mois au plus. Tant qu’il n’en existe pas, elle est d’un an, renouvelable (rapport n° 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "La doctrine de l’État, dite Cloud au centre, ne demande une offre qualifiée SecNumCloud que pour certaines données d’une sensibilité particulière. Leur violation pourrait porter atteinte à l’ordre public, à la sécurité publique, à la santé ou à la vie des personnes, ou à la propriété intellectuelle. Une qualification européenne d’un niveau au moins équivalent convient aussi. Cette doctrine vient d’une circulaire du 5 juillet 2021, mise à jour par celle du 31 mai 2023 (DINUM, règle R9, et rapport n° 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "Une qualification SecNumCloud de l’ANSSI, l’agence de l’État pour la sécurité informatique, porte sur un service désigné, pas sur une société. Une décision constate ainsi, pour un service d’infrastructure, qu’il offre notamment une protection vis-à-vis du droit extra-européen (décision n° 3395/ANSSI/SDE/NP du 31 juillet 2026, référentiel SecNumCloud 3.2).",
          ],
        },
        {
          paragraphe: [
            "Le référentiel, qui fixe les exigences, demande que le prestataire ait son siège dans l’Union européenne. Une entité dont le siège est hors de l’Union peut détenir 24 % du capital au plus, et toutes ensemble 39 %. Elles ne doivent avoir ni droit de veto, ni droit de nommer la majorité des organes de direction. Le prestataire doit être autonome dans l’exploitation du service. Aucun sous-traitant hors de l’Union ne doit avoir la possibilité technique d’accéder aux données (rapport n° 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "Une technologie venue de l’extérieur de l’Europe n’est pas exclue, relève la commission d’enquête de l’Assemblée nationale sur les dépendances numériques. Le prestataire européen doit montrer qu’il maîtrise l’exploitation. Il doit montrer aussi que le fournisseur de la technologie n’a pas accès aux données. L’offre S3NS, de Thales avec Google Cloud, a été qualifiée en décembre 2025 (rapport n° 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "Au 17 décembre 2026, le catalogue de l’ANSSI comptait 32 services qualifiés, de 15 fournisseurs (catalogue des produits et services certifiés, qualifiés ou agréés, § 3.3.1). Selon le directeur général de l’ANSSI, SecNumCloud garantit que l’opérateur de cloud protège les données contre des tiers. Cette qualification ne garantit pas leur protection contre l’opérateur lui-même (rapport n° 3054, 2026).",
          ],
        },
      ],
    },
    {
      titre: "L’économie : qui fournit le cloud, et comment en changer",
      blocs: [
        {
          paragraphe: [
            "Amazon, Microsoft et Google détenaient ensemble 70 % du marché européen du cloud, selon le cabinet privé d’études de marché Synergy Research Group. La part des fournisseurs européens est passée de 29 % en 2017 à 15 % en 2022, et reste d’environ 15 % depuis. En 2024, ce marché a atteint 61 milliards d’euros, six fois son niveau de 2017 (communiqué du 24 juillet 2025).",
          ],
        },
        {
          paragraphe: [
            "Les commandes de cloud ont été multipliées par quatre entre 2022 et 2025 sur le marché Nuage public de l’Ugap, la centrale d’achat publique. Elles sont passées de 20 à 84 millions d’euros (rapport n° 3054, 2026, d’après la DINUM, février 2026).",
          ],
        },
        {
          paragraphe: [
            "En 2022, les très grands fournisseurs mondiaux de cloud, dits hyperscalers, représentaient 45 % des commandes de cloud du marché de l’Ugap. En 2025, leur part était de 25 %, mais leurs montants avaient augmenté, de 12,9 millions d’euros en 2024 à 21,7 millions (rapport n° 3054, 2026, d’après la DINUM).",
          ],
        },
        {
          paragraphe: [
            "Selon la DINUM, alors direction du numérique de l’État, 99 % des commandes de cloud des administrations centrales, au sens strict, allaient en 2025 à des acteurs européens, surtout français. Elle l’a dit à la commission d’enquête à propos de l’hébergement des données. Selon le rapport, c’est 89 % en ajoutant les opérateurs de l’État. Sur l’ensemble du marché de l’Ugap, c’est 70 %. La même année, les offres qualifiées SecNumCloud ont reçu 49,7 % des commandes des administrations centrales sur le marché Nuage public (rapport n° 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "Des pratiques commerciales tendent à enfermer les clients dans des techniques propres à un seul fournisseur, relève la commission d’enquête. Il devient alors difficile de passer d’un cloud à un autre, ou d’en utiliser plusieurs. Elle relève aussi des ventes couplées (rapport n° 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "Le Data Act supprime les frais de changement de fournisseur à compter du 12 janvier 2027, frais de sortie des données compris. Cette règle ne vise pas un service conçu pour l’essentiel sur mesure pour un client et qui n’est pas vendu à grande échelle. Une transition, du 11 janvier 2024 au 12 janvier 2027, limite ces frais aux coûts directs du fournisseur (règlement 2023/2854, articles 29 et 31 ; Commission européenne, 27 novembre 2026). En France, un arrêté du 17 novembre 2025 a fixé à zéro euro le montant maximal des frais de transfert de données lors d’un changement. Proposé par l’Arcep, qui régule les télécoms, il a été publié le 30 novembre 2025 (Arcep, 2 juillet 2026).",
          ],
        },
        {
          paragraphe: [
            "Le 8 décembre 2026, la Commission a désigné Amazon Web Services et Microsoft Azure « contrôleurs d’accès », des entreprises par lesquelles les autres doivent passer, au titre de la loi sur les marchés numériques. Ce sont, écrit-elle, les deux plus grands fournisseurs de cloud de l’Union. Selon elle, des fonctions techniques propriétaires rendent difficile le changement de fournisseur. Les deux entreprises ont six mois, à partir de cette date, pour mettre leurs services en conformité avec les obligations de cette loi (Commission européenne, 8 décembre 2026).",
          ],
        },
        {
          paragraphe: [
            "Trois enquêtes de marché, lancées le 18 novembre 2025, avaient précédé cette décision. Elles examinaient aussi si les obligations de la loi conviennent au cloud (Commission européenne, 18 novembre 2025). Le 25 juin 2026, la Commission avait déjà indiqué aux deux entreprises sa position préliminaire, en faveur de cette désignation. Parmi ses raisons, elle citait des effets d’enfermement des clients et des frais de changement élevés (Commission européenne, 25 juin 2026).",
          ],
        },
      ],
    },
    {
      titre: "La géopolitique : les sanctions et la certification du cloud",
      blocs: [
        {
          paragraphe: [
            "La commission d’enquête de l’Assemblée nationale décrit le risque d’une coupure. Une décision du président des États-Unis pourrait interrompre des services numériques fournis à l’Union, en général ou pour certaines personnes (rapport n° 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "Un décret présidentiel américain du 6 février 2025 permet de sanctionner des personnes liées à la Cour pénale internationale. Il interdit notamment de fournir des fonds, des biens ou des services aux personnes visées (décret n° 14203, Federal Register, 12 février 2025). Le 9 octobre 2026, la Cour elle-même a été ajoutée à la liste des sanctions, avec des autorisations pour certaines opérations (Trésor des États-Unis, OFAC). Selon le rapport, l’interdiction du décret pèse sur les personnes et les entreprises américaines, filiales comprises (rapport n° 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "Deux magistrats sanctionnés ont témoigné avoir perdu l’accès à des services numériques américains, parfois sans avertissement. Un règlement de blocage protège les opérateurs européens contre l’effet de certaines sanctions étrangères. Selon le rapport, la Commission européenne n’y avait pas ajouté ces sanctions américaines, faute de consensus entre les États membres (rapport n° 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "Le 18 novembre 2025, à Berlin, la France et l’Allemagne ont tenu un sommet sur la souveraineté numérique européenne. Elles y ont annoncé une équipe de travail commune, une définition commune d’un service numérique européen et des indicateurs de souveraineté pour le cloud. Pour les données les plus sensibles, elles ont demandé à la Commission le plus haut niveau de protection. Il tiendrait compte des effets des lois extraterritoriales, celles de pays hors de l’Union qui s’appliquent au-delà de leurs frontières (Élysée, 18 novembre 2025).",
          ],
        },
        {
          paragraphe: [
            "Le 3 juin 2026, la Commission européenne a proposé une loi sur le cloud et l’IA, avec quatre niveaux de garantie. Le niveau 1 repose sur une auto-évaluation, les niveaux 2 à 4 sur un audit par un tiers (Commission européenne, 3 juin 2026). Les acheteurs publics recourraient au premier, sauf s’ils ont besoin de protéger l’ordre public. Dans ce cas, ce serait l’un des trois autres. Le Parlement européen suit ce texte avec ses commissions de l’industrie et du marché intérieur (Parlement européen, 20 novembre 2026).",
          ],
        },
        {
          paragraphe: [
            "Un projet européen de certification de cybersécurité pour le cloud, l’EUCS, n’était pas adopté en novembre 2025, selon une note de l’Institut d’études de sécurité de l’Union européenne. Cette note donne les vues de ses auteurs. Des États membres divergeaient sur des critères de souveraineté : un siège en Europe, une propriété majoritairement européenne, des données dans l’Union. Ces critères ont disparu d’une version de mars 2024 (note de novembre 2025, et représentant américain au commerce, 31 mars 2026).",
          ],
        },
        {
          paragraphe: [
            "Le représentant américain au commerce dit avoir présenté à l’OMC, au comité sur les marchés publics, les préoccupations des États-Unis sur la certification européenne du cloud. Il dit en avoir aussi parlé avec des responsables de l’Union (rapport du 31 mars 2026).",
          ],
        },
      ],
    },
    {
      titre: "Le débat : le pays du siège doit-il compter ?",
      blocs: [
        {
          paragraphe: [
            "Des institutions, des organisations professionnelles et des fournisseurs prennent des positions différentes. Voici ce que chacun dit, avec son nom.",
          ],
        },
        {
          paragraphe: [
            "Pour certains, le pays du siège du fournisseur, ou le droit auquel il est soumis, est un critère.",
          ],
        },
        {
          liste: [
            [
              "La commission d’enquête du Sénat sur la commande publique recommande de rendre obligatoire, dans les marchés publics de cloud, une clause de non-soumission aux lois extraterritoriales étrangères. Elle recommande aussi de faire respecter, pour les données publiques d’une sensibilité particulière, le recours à des offres qualifiées SecNumCloud (rapport n° 830, recommandations 24 et 25, 8 juillet 2025).",
            ],
            [
              "La commission d’enquête de l’Assemblée nationale écrit qu’une coupure aurait des répercussions techniques, économiques et sociales massives. Elle recommande qu’un comité d’économistes évalue l’état des dépendances et l’effet d’une coupure généralisée (rapport n° 3054, recommandation n° 6, 2026).",
            ],
            [
              "La même commission parle des offres dites hybrides, qui associent un opérateur européen à la technologie d’un fournisseur étranger. Selon elle, leur client est vulnérable à une absence de mise à jour de la part du fournisseur principal de technologies (rapport n° 3054, 2026).",
            ],
            [
              "Pour le directeur général de l’ANSSI, aucune réponse purement technologique ne permet de faire face à ces risques. Le chiffrement, argument souvent avancé par certains acteurs du cloud, ne protège ni du CLOUD Act ni d’une coupure. Il le juge insuffisant : pour traiter les données, la clé qui les déchiffre doit être dans le cloud, à côté d’elles, et le prestataire peut y accéder. Cela conduit à s’interroger sur la nationalité des fournisseurs, sans s’en tenir à un simple oui ou non (rapport n° 3054, 2026).",
            ],
            [
              "CISPE se présente comme la voix des fournisseurs d’infrastructures cloud en Europe. Elle voit dans la proposition de la Commission un pas vers l’autonomie stratégique de l’Europe, mais y relève des défauts de fond et des omissions importantes dans les marchés publics. Elle demande que les acheteurs publics étudient au moins les offres européennes. Les niveaux 1 et 2, selon elle, ne doivent pas être appelés souverains (communiqué du 4 juin 2026).",
            ],
          ],
        },
        { paragraphe: ["D’autres préfèrent à ce critère des garanties techniques et contractuelles."] },
        {
          liste: [
            [
              "CCIA, une association professionnelle, se présente comme internationale et à but non lucratif. Elle juge cette proposition discriminatoire. Des fournisseurs internationaux qu’elle dit « de confiance » seraient écartés selon le lieu de leur siège ou leur organisation. Les utilisateurs auraient moins de choix, et le marché unique risquerait de se fragmenter. CCIA demande d’abandonner la proposition. Elle veut remplacer les exclusions fondées sur l’origine par des critères techniques de sécurité vérifiables (communiqué du 3 juin 2026).",
            ],
            [
              "AmCham EU dit parler pour des entreprises américaines engagées en Europe. Pour elle, la souveraineté devrait se définir par le contrôle du client sur ses données et ses systèmes, plutôt que par le lieu du siège. Des barrières fondées sur l’origine augmentent, selon elle, les coûts, ralentissent les déploiements et réduisent l’innovation. Elle préfère des garanties techniques, contractuelles et opérationnelles à des exclusions générales (position du 7 octobre 2026).",
            ],
            [
              "Le représentant américain au commerce dit que la définition des données sensibles, dans la circulaire française du 31 mai 2023, est vague. Elle pourrait, selon lui, écarter de plus en plus les fournisseurs de cloud étrangers des achats publics français (rapport du 31 mars 2026).",
            ],
            [
              "Les trois grands fournisseurs américains de cloud entendus par la commission d’enquête de l’Assemblée nationale disent avoir mis en place des protections techniques. Selon eux, des clés de chiffrement gardées par le client et l’informatique confidentielle empêchent leur personnel d’accéder aux données. L’un dit aussi s’être engagé par contrat à contester systématiquement les demandes des autorités américaines devant les tribunaux. Un autre dit chercher à les rediriger vers ses clients (rapport n° 3054, 2026).",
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
            "Sovermap décrit des dépendances, avec leurs sources. Il ne dit jamais qu’un site est « conforme » ou « non conforme », ni qu’un hébergeur est dangereux ou souverain. Il ne classe pas les hébergeurs. Il ne prend parti pour aucune des positions du débat.",
          ],
        },
        {
          paragraphe: [
            "Le pays du siège d’une société mère est un fait de propriété. Ce n’est pas un jugement sur la société, sur la qualité de son service, ni sur ce qu’elle a transmis ou transmettrait.",
          ],
        },
        {
          paragraphe: [
            "Ce que ces règles impliquent pour un site dépend de la nature de ses données, des contrats de son éditeur et du lien de l’hébergeur avec le droit en cause. Sovermap n’en voit rien.",
          ],
        },
        {
          paragraphe: [
            "Une société peut avoir au moins une offre qualifiée SecNumCloud. Cela ne veut pas dire que le site qu’elle héberge l’utilise : la qualification porte sur un service.",
          ],
        },
        {
          paragraphe: [
            "Chaque fait de cette page est écrit à la date de sa source. Le site ne suit pas ce que deviennent les textes cités, comme celui que le Congrès des États-Unis a voté en décembre 2026. Ce qui a changé depuis ne s’y lit pas.",
          ],
        },
        {
          paragraphe: [
            "Une dépendance n’est pas une faute. Pour savoir comment Sovermap mesure, et ce que chaque mot veut dire, voir ",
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
      "18 U.S.C. § 2713, ajouté par la loi publique 115-141, division V, 23 mars 2018, sur law.cornell.edu. Loi publique 119-87 du 30 avril 2026, art. 1, qui modifie la section 403 de la loi de 2008, sur govinfo.gov. 50 U.S.C. § 1881a, note, sur law.cornell.edu.",
    ],
    [
      "Congressional Research Service, note LSB11444 « The Impact of FISA Section 702’s Repeal », 22 juin 2026, reprise sur everycrsreport.com.",
    ],
    [
      "Nextgov, 16 décembre 2026, « House passes bill to extend key FISA program through June ». Associated Press, 16 décembre 2026, « House approves short-term extension of divisive national security surveillance measure », reprise sur wsls.com. ",
      "Congrès des États-Unis, texte S. 1353 voté par les deux chambres, section 2, et son état au 31 décembre 2026 (votes, signature), sur govinfo.gov. Maison-Blanche, annonce des textes signés, 30 décembre 2026, sur whitehouse.gov. Direction du renseignement national, communiqué du 21 décembre 2026 sur la décision de la FISC, sur intelligence.gov. Trésor des États-Unis, page « Judgment Fund », sur fiscal.treasury.gov.",
    ],
    [
      "Règlement (UE) 2016/679, dit RGPD, article 48. Comité européen de la protection des données, lignes directrices 02/2024 sur l’article 48, version 2.1, adoptée le 4 juin 2025, sur edpb.europa.eu.",
    ],
    [
      "Règlement (UE) 2023/2854, dit Data Act, articles 29 et 31, sur eur-lex.europa.eu. Commission européenne, « Data Act explained » et page sur le règlement sur les données, mises à jour le 27 novembre 2026, sur digital-strategy.ec.europa.eu. Arcep, communiqué « Liberté de choix des services cloud pour les entreprises clientes », 2 juillet 2026, sur arcep.fr.",
    ],
    [
      "Cour de justice de l’Union européenne, communiqué de presse n° 106/25 du 3 septembre 2025 sur l’arrêt du Tribunal dans l’affaire T-553/23, sur curia.europa.eu. Il cite les arrêts C-362/14 de 2015 et C-311/18 de 2020 qui ont invalidé les deux décisions d’avant. Il cite aussi la décision d’exécution (UE) 2023/1795 de la Commission, du 10 juillet 2023, et l’Executive Order 14086 du 7 octobre 2022.",
    ],
    [
      "WilmerHale, « European Court of Justice to Review Challenge to EU-U.S. Data Privacy Framework », 1er décembre 2025, sur wilmerhale.com, pour le pourvoi C-703/25 P.",
    ],
    [
      "Assemblée nationale, rapport n° 3054 du 8 juillet 2026, tome I, commission d’enquête sur les dépendances structurelles et les vulnérabilités systémiques dans le secteur du numérique, sur assemblee-nationale.fr.",
    ],
    [
      "Assemblée nationale, rapport n° 2522 du 25 février 2026, commission des lois, sur la proposition de loi qui ajouterait un article 31-1 à la loi n° 2024-449, sur assemblee-nationale.fr.",
    ],
    [
      "Banque des Territoires, « SecNumCloud : 6 GIP assujettis, les données sensibles enfin définies », 16 avril 2026, sur banquedesterritoires.fr.",
    ],
    [
      "DINUM, doctrine Cloud au centre, règle R9, sur numerique.gouv.fr. ANSSI, décision de qualification n° 3395/ANSSI/SDE/NP du 31 juillet 2026, et « Catalogue des produits et services certifiés, qualifiés ou agréés », édition du 17 décembre 2026, sur messervices.cyber.gouv.fr.",
    ],
    [
      "Sénat, rapport n° 830, session 2024-2025, tome I, commission d’enquête sur la commande publique, 8 juillet 2025, sur senat.fr.",
    ],
    [
      "Synergy Research Group, « European Cloud Providers’ Local Market Share Now Holds Steady at 15% », 24 juillet 2025, sur srgresearch.com.",
    ],
    [
      "Commission européenne, enquêtes de marché sur le cloud au titre de la loi sur les marchés numériques, pages du 18 novembre 2025 et du 25 juin 2026, sur digital-markets-act.ec.europa.eu. Communiqué de presse IP/26/2704, 8 décembre 2026, sur europa.eu.",
    ],
    [
      "Federal Register, volume 90, n° 28, 12 février 2025, pages 9369 à 9373, décret présidentiel n° 14203 du 6 février 2025, sur govinfo.gov. ",
      "Trésor des États-Unis, OFAC, annonce du 9 octobre 2026, « International Criminal Court Designation and General Licenses », sur ofac.treasury.gov.",
    ],
    [
      "Représentant des États-Unis pour le commerce, dit USTR, 2026 National Trade Estimate Report on Foreign Trade Barriers, 31 mars 2026, chapitre sur l’Union européenne, sur ustr.gov.",
    ],
    [
      "Présidence de la République, sommet franco-allemand sur la souveraineté numérique européenne, Berlin, 18 novembre 2025, sur elysee.fr.",
    ],
    [
      "Commission européenne, proposition COM(2026) 502, Cloud and AI Development Act, 3 juin 2026, sur digital-strategy.ec.europa.eu. Parlement européen, Legislative Train, dossier 2026/0138(COD), état au 20 novembre 2026, sur europarl.europa.eu.",
    ],
    [
      "Institut d’études de sécurité de l’Union européenne, note « Technical is political », novembre 2025, sur iss.europa.eu.",
    ],
    [
      "CISPE, « Europe Takes a Tentative Step Towards Strategic Autonomy », 4 juin 2026, sur cispe.cloud. CCIA, « Discriminatory EU Cloud and AI Development Act Risks Severe Market Fragmentation », 3 juin 2026, sur ccianet.org. AmCham EU, « Cloud and AI Development Act », position du 7 octobre 2026.",
    ],
  ],
  revision: REVISION,
});

/** The credits: sections of the page of the sources. */
const SECTIONS_CREDITS: readonly Section[] = [
  {
    titre: "Le code",
    ancre: "credits",
    blocs: [{ paragraphe: ["Le code est publié sous licence EUPL 1.2."] }],
  },
  {
    titre: "Les polices",
    blocs: [
      {
        paragraphe: [
          "Les polices sont servies par le site lui-même, avec leurs licences. Elles sont toutes sous licence SIL Open Font License 1.1.",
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
        paragraphe: ["Voici les logiciels libres dont dépendent le site et la collecte, chacun avec sa licence :"],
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
  titre: NOMS_COURTS.fr["/radiographie-de-sovermap"],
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
            "Elle est mesurée comme celle de chaque site public : par le DNS seulement, puis avec les tables de la méthode. Ces tables donnent le réseau de chaque adresse, d’après IPtoASN, la société de chaque réseau et le siège de chaque société.",
          ],
        },
        {
          termes: true,
          liste: [
            [
              "Serveurs de noms : deux serveurs de Cloudflare, ",
              { valeur: "addyson.ns.cloudflare.com" },
              " et ",
              { valeur: "ned.ns.cloudflare.com" },
              ". Ils sont sur le réseau AS13335 de Cloudflare, Inc., dont le siège est aux États-Unis. La zone est signée (DNSSEC).",
            ],
            [
              "Site : sovermap.com et www.sovermap.com répondent depuis deux adresses, ",
              { valeur: "216.198.79.1" },
              " et ",
              { valeur: "64.29.17.1" },
              ". IPtoASN les rattache au réseau AS16509 d’Amazon.com, Inc., dont le siège est aux États-Unis. La méthode classe donc le site chez Amazon.",
            ],
            [
              "Hébergeur du site : Vercel Inc., dont le siège est aux États-Unis. Il héberge le site et le sert depuis ces adresses, mais la méthode ne le voit pas. Le droit des États-Unis (18 U.S.C. § 2713, CLOUD Act) peut l’obliger à communiquer des données qu’il détient, même hors des États-Unis. Les fonctions serveur du site tournent à Paris.",
            ],
            [
              "Courrier reçu : Cloudflare achemine les messages écrits aux adresses du site (de ",
              { valeur: "route1.mx.cloudflare.net" },
              " à ",
              { valeur: "route3.mx.cloudflare.net" },
              "), sur le même réseau AS13335.",
            ],
            [
              "Courrier envoyé : il part par Brevo SAS, dont le siège est en France. La zone publie ses deux clés de signature (DKIM). Ce sont des alias vers Brevo : ",
              { valeur: "brevo1._domainkey" },
              " et ",
              { valeur: "brevo2._domainkey" },
              ".",
            ],
            [
              "Certificats : une seule autorité a le droit d’en émettre pour sovermap.com, celle que nomment les enregistrements CAA de la zone. C’est Let’s Encrypt (",
              { valeur: "letsencrypt.org" },
              ").",
            ],
            ["Nom de domaine : enregistré chez Cloudflare, Inc., son bureau d’enregistrement."],
            [
              "Données et collecte, hors de cette chaîne : elles sont chez GitHub, qui appartient à Microsoft Corporation, dont le siège est aux États-Unis.",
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
    ["La mesure : les réponses DNS de deux résolveurs, 1.1.1.1 et 8.8.8.8, validées par DNSSEC, et IPtoASN."],
    [
      "Les tables des réseaux et des sociétés de la méthode. Pour Amazon.com, Inc. et Cloudflare, Inc., elles citent leur registre et leurs documents.",
    ],
    ["Brevo : ses mentions légales et ses conditions générales (version du 1er octobre 2025)."],
    ["En-têtes de sécurité du site (aucun domaine tiers autorisé)."],
  ],
  revision: REVISION,
});

export const methode: PageDeTexte = soignee({
  chemin: "/methode",
  titre: NOMS_COURTS.fr["/methode"],
  description:
    "Comment Sovermap mesure qui héberge un site public : par le DNS, couche par couche, avec deux sources pour chaque résultat confirmé. Tout peut se refaire à la main.",
  chapo:
    "Sovermap interroge chaque jour le DNS, l’annuaire public des noms d’Internet. Il va du nom d’un site à son adresse, puis au réseau, à la société et à sa maison mère. Chaque mesure peut se refaire à la main.",
  sections: [
    {
      titre: "Ce que Sovermap montre, et ce qu’il ne montre pas",
      ancre: "ce-que-sovermap-montre",
      blocs: [
        { paragraphe: ["Pour chaque domaine de la liste de référence, Sovermap montre :"] },
        {
          liste: [
            ["S’il répond, et ses serveurs de noms."],
            ["Ses adresses, et le réseau auquel elles appartiennent."],
            [
              "L’exploitant de ce réseau (une société ou un organisme public), sa maison mère ultime et le pays du siège de chacun.",
            ],
            ["Si un réseau de diffusion (CDN) est placé devant le site, pour le servir depuis ses propres serveurs."],
            ["Des chiffres d’ensemble, et les changements confirmés jour après jour."],
          ],
        },
        { paragraphe: ["Il ne montre pas :"] },
        {
          liste: [
            ["Où se trouvent physiquement les serveurs."],
            ["Où sont stockées les données des usagers."],
            ["Les systèmes internes de l’État."],
            ["Si un site respecte la loi."],
            ["Quelle offre de cloud un site utilise, ni si elle est qualifiée SecNumCloud : le DNS ne le montre pas."],
            ["L’hébergeur d’origine d’un site placé derrière un CDN. Il est dit « non observable »."],
          ],
        },
        {
          paragraphe: [
            "La question du site, « Qui héberge l’État ? », se lit au sens courant : qui sert ses sites aux visiteurs. Quand un CDN est placé devant un site, c’est lui qui le sert. L’hébergeur d’origine, derrière lui, ne s’observe pas depuis l’extérieur. Sovermap écrit donc « diffusé par », et non « hébergé par ».",
          ],
        },
        {
          paragraphe: [
            "Une dépendance n’est pas une faute. Sovermap ne juge jamais la légalité d’un choix, car les règles dépendent de la sensibilité des données, et il ne voit pas ces données. La page ",
            { lien: "Les enjeux", vers: "/pourquoi-ca-compte" },
            " cite les textes.",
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
            "Sovermap part de la liste officielle des noms de domaine du secteur public, que publie l’administration. D’autres sources ouvertes la complètent. Les noms internes ou techniques (réseau interministériel, préproduction, recette, outils) ne sont ni mesurés ni affichés.",
          ],
        },
        {
          paragraphe: [
            "Dans le chiffre, chaque domaine enregistré compte une seule fois, par son nom web : ",
            { valeur: "www." },
            " s’il répond, sinon le domaine lui-même.",
          ],
        },
        { paragraphe: ["Le chiffre de l’accueil porte sur les sites de l’État. Il réunit trois groupes :"] },
        {
          liste: [
            ["Les domaines en ", { valeur: ".gouv.fr" }, "."],
            [
              "Ceux des services et établissements de l’État que recensent le Référentiel de la DILA et l’Observatoire du SIG.",
            ],
            [
              "Ceux des opérateurs de l’État et des établissements publics d’enseignement supérieur (liste du ministère de l’Enseignement supérieur).",
            ],
          ],
        },
        {
          paragraphe: [
            "Leur nombre du jour est sur la page ",
            { lien: "Qualité des données", vers: "/qualite" },
            ". Tous n’ont pas un site qui répond, leurs propres serveurs de noms ou un courriel : chaque chiffre dit donc sur combien de domaines il porte. Le chiffre limité aux domaines en ",
            { valeur: ".gouv.fr" },
            " est publié à côté de celui de l’accueil.",
          ],
        },
      ],
    },
    {
      titre: "La chaîne des couches",
      blocs: [
        {
          paragraphe: [
            "La mesure remonte une chaîne, du nom d’un site au pays d’un siège. Chaque étape est une couche.",
          ],
        },
        {
          liste: [
            ["Le domaine."],
            ["Ses serveurs de noms, qui répondent pour lui dans le DNS."],
            ["Ses adresses, et la chaîne de ses alias. Un alias est un nom qui renvoie vers un autre nom."],
            ["Le réseau qui annonce chaque adresse, établi par deux sources indépendantes."],
            [
              "L’exploitant de ce réseau, société ou organisme public. Le registre des adresses nomme son titulaire. Pour que le lien soit confirmé, il faut une seconde source : un registre d’entreprises, une page où la société dit elle-même qui elle est, ou les adresses qu’elle publie.",
            ],
            [
              "Sa maison mère ultime, tout en haut de la chaîne de propriété. Elle est cherchée chez GLEIF, qui gère les identifiants mondiaux des sociétés (LEI), puis dans un registre officiel ou le rapport annuel du groupe.",
            ],
            [
              "Le pays du siège de chacun. Un site dépend d’un siège hors de l’Union européenne dès que la société qui le sert, ou sa maison mère ultime, y a le sien. Sa catégorie suit le plus éloigné des deux : c’est le siège retenu.",
            ],
            [
              "SecNumCloud : la société a-t-elle au moins une offre qualifiée ? Cela ne veut pas dire que le site l’utilise.",
            ],
            [
              "Le CDN placé devant le site. Il se reconnaît à un alias, à sa liste officielle d’adresses ou à son réseau. Son exploitant est la société que ses documents nomment. Là aussi, il faut une seconde source pour confirmer.",
            ],
            ["Le courriel du domaine. Il ne compte pas dans le chiffre de l’accueil."],
          ],
        },
      ],
    },
    {
      titre: "Les niveaux de preuve",
      blocs: [
        {
          termes: true,
          liste: [
            ["Confirmé : pour chaque couche, au moins deux sources indépendantes concordent."],
            ["Indépendantes : deux sources qui ne viennent ni du même émetteur ni de la même base."],
            ["Probable : une seule source le dit, et aucune autre ne dit le contraire."],
            [
              "Non déterminé : les sources manquent ou se contredisent. Le désaccord est montré, et la raison aussi, quand la collecte la connaît. La part du « non déterminé » est publiée chaque jour.",
            ],
            [
              "Maison mère non trouvée : la société qui sert le site est connue, mais sa maison mère n’a pas été trouvée après recherche.",
            ],
            ["Ne répond pas : un nom, un serveur de noms ou un serveur de courriel n’a pas répondu ce jour-là."],
          ],
        },
        {
          paragraphe: [
            "Un résolveur est un serveur qui cherche les réponses dans le DNS. Chaque jour, tous les domaines de l’État sont mesurés une seconde fois par un résolveur européen de contrôle, Quad9. Les autres le sont à tour de rôle, une fois tous les 33 jours. Entre deux tours, un autre résolveur public, Cloudflare, peut donner un second avis. La mesure d’un nom est « confirmée » quand les deux résolveurs voient les mêmes sociétés. Quand la réponse vient déjà de Quad9 (le repli, plus bas), le nom n’a pas ce second avis ce jour-là.",
          ],
        },
        {
          paragraphe: [
            "Pour dire à qui appartient une société, elle et son groupe ne comptent que pour une source. Il en faut au moins une autre, extérieure : la décision d’une autorité, les comptes d’un autre groupe, ou un registre officiel qui constate lui-même la détention. Ce que la société déclare à ce registre ne compte pas. Des comptes certifiés non plus : l’auditeur juge les comptes dans leur ensemble, pas ce lien.",
          ],
        },
        {
          paragraphe: [
            "Quand la maison mère n’est pas trouvée, Sovermap montre le pays de la société, et la date de la recherche si elle est connue. Le site est alors compté à part, sans être mêlé au « non déterminé ». Une exception : si la société a elle-même son siège hors de l’Union européenne, le site est compté hors UE. Mais la société n’est rangée dans aucun pays, même si son siège est connu : sa maison mère pourrait être ailleurs.",
          ],
        },
        {
          paragraphe: [
            "Ce qui ne répond pas n’est jamais « non déterminé ». Un nom web sans réponse est compté à part, hors du total qui sert de base au chiffre de l’accueil. Un serveur qui ne répond pas ne pèse pas sur le résultat de sa couche. Si aucun serveur d’un domaine n’a répondu, le domaine est compté à part dans cette couche.",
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
              "Un jour où une liste ou la méthode change, le journal ne garde que les changements d’exploitant dont nous sommes sûrs. Le site, ses serveurs de noms ou son courriel doivent avoir changé à la fois de réseau et de société. La nouvelle réponse doit aussi avoir été vue deux jours de suite.",
            ],
            [
              "Si, d’un jour à l’autre, plus de 2 % des domaines mesurés changent de résultat, rien n’est publié. L’état de la veille reste affiché.",
            ],
            ["Des domaines témoins, au comportement connu, sont contrôlés à chaque collecte."],
            [
              "Si plus de 2 % des domaines sont en échec sans que le résolveur de contrôle le confirme, rien n’est publié.",
            ],
          ],
        },
        {
          paragraphe: [
            "La collecte a son propre résolveur. Quand il ne répond pas pour un domaine, elle pose les mêmes questions à Quad9 avant de compter un échec. C’est le repli. La réponse de Quad9 est gardée, avec son chemin : « quad9 » sur la radiographie et dans les données ouvertes, au lieu de « knot-local », le résolveur de la collecte. Mais quand Quad9 répond que le nom n’existe pas, sa réponse n’est jamais gardée : il bloque ainsi certains domaines.",
          ],
        },
        {
          paragraphe: [
            "Ce repli est limité. Au plus 800 de ces domaines sont reposés à Quad9 par moitié de la collecte. Le repli s’arrête aussi dix minutes quand dix domaines de suite restent sans réponse. Au-delà, un domaine en échec est compté tout de suite. Si 15 % des 1 000 derniers domaines mesurés échouent encore après ce repli, la collecte fait une pause de dix minutes. À la troisième fois de suite, ou au premier dépassement qui suit trois pauses dans la journée, elle s’arrête. Ses mesures ne sont alors pas publiées.",
          ],
        },
        {
          paragraphe: [
            "La mesure est polie : son débit est limité, et elle n’envoie aucune requête aux sites mesurés. Quand Sovermap télécharge ses sources, il dit qui il est. L’objectif est de ne jamais dépasser 10 questions par seconde vers un même serveur. Une version de la collecte n’est acceptée que si elle tient, à l’essai, une limite un peu plus large. Un serveur n’y reçoit jamais plus de 15 questions en une seconde, et une seconde au plus dépasse 10 (ou 0,1 % des secondes, si c’est plus).",
          ],
        },
        {
          paragraphe: [
            "Certains jours dépassent cette limite. Chaque jour, les dépassements de la collecte sont publiés dans les données ouvertes, puis étudiés. Ils comprennent les questions que le résolveur pose de lui-même, pour sa validation DNSSEC par exemple.",
          ],
        },
      ],
    },
    {
      titre: "Refaire une mesure à la main",
      blocs: [
        { paragraphe: ["Une seule commande donne l’adresse d’un site :"] },
        {
          liste: [
            ["Sous Windows : ", { valeur: "Resolve-DnsName -Name www.impots.gouv.fr -Server 9.9.9.9" }],
            ["Sous macOS ou Linux : ", { valeur: "dig www.impots.gouv.fr @9.9.9.9" }],
          ],
        },
        {
          paragraphe: [
            "En mode expert, chaque radiographie donne les trois commandes de son domaine : le site, les serveurs de noms et le courriel.",
          ],
        },
      ],
    },
    {
      blocs: [{ paragraphe: ["Version de la méthode : 0.7."] }],
    },
  ],
  sources: [
    [
      "La méthode détaillée, dans ",
      { lien: "le dépôt public de Sovermap", vers: `${DEPOT}/blob/main/docs/methode.md` },
      ".",
    ],
  ],
  // The page's last change (its texts; method 0.5, of 08/12/2026).
  revision: REVISION,
});

export const confidentialite: PageDeTexte = soignee({
  chemin: "/confidentialite",
  datee: true,
  titre: NOMS_COURTS.fr["/confidentialite"],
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
            "). Vous pouvez le joindre à ",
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
            "Une exception vient de son hébergeur, Vercel : un visiteur pris pour un robot peut recevoir une vérification. S’il la réussit, Vercel garde dans ce navigateur un cookie technique de sécurité, une « session de défi ». D’après la documentation du pare-feu de Vercel, elle est valable une heure et liée à ce navigateur. Sovermap ne lit pas ce cookie.",
          ],
        },
        {
          paragraphe: [
            "La règle qui s’applique est l’article 82 de la loi Informatique et Libertés. Il exempte de consentement ce qui est strictement nécessaire à un service de communication en ligne expressément demandé par l’utilisateur. La CNIL donne des exemples sur sa page « Cookies et traceurs : que dit la loi ? ». Elle y cite les traceurs qui assurent la sécurité d’un mécanisme d’authentification, ",
            { citation: "par exemple en limitant les tentatives d’accès robotisées ou inattendues" },
            ".",
          ],
        },
      ],
    },
    {
      titre: "Les journaux techniques de l’hébergeur",
      blocs: [
        {
          paragraphe: [
            "Comme tout hébergeur, Vercel Inc. note, pour chaque requête, l’adresse IP du visiteur, son navigateur et l’heure. Ces journaux servent à faire fonctionner et à protéger le site. L’éditeur en est responsable. Vercel agit pour lui, comme sous-traitant au sens du RGPD.",
          ],
        },
        {
          paragraphe: [
            "Les conditions de Vercel l’autorisent aussi à utiliser les données nées de son service, dont ses journaux. Il peut le faire pendant et après le contrat, à toute fin commerciale, à sa discrétion. Il ne peut en divulguer que des formes agrégées ou dépersonnalisées. Ces conditions disent qu’il traite les données personnelles comme responsable du traitement ou comme sous-traitant, selon les cas.",
          ],
        },
        {
          paragraphe: [
            "Sa politique de confidentialité vaut pour ce qu’il traite comme responsable. Parmi les informations qu’il reçoit de ses clients, elle cite l’adresse IP des visiteurs de leurs sites. Elle exclut ce qu’il traite pour le compte d’un client : la politique de ce client s’applique alors. Pour ce site, c’est la présente page.",
          ],
        },
        {
          termes: true,
          liste: [
            [
              "Base juridique : l’intérêt légitime de l’éditeur à faire fonctionner et à protéger le site (RGPD, article 6, paragraphe 1, f).",
            ],
            [
              "Durée : selon la documentation de Vercel, mise à jour le 28 août 2026, son tableau de bord montre une heure de journaux d’exécution pour ce site. Ni ses conditions, ni sa politique de confidentialité, ni son accord de traitement des données ne chiffrent la durée de conservation de ces journaux. Cet accord, mis à jour le 17 mars 2026, dit s’appliquer aux offres Pro et Enterprise.",
            ],
            [
              "Transfert : Vercel Inc. a son siège aux États-Unis (440 N Barranca Avenue #4133, Covina, CA 91723). Sa politique de confidentialité déclare qu’il respecte le Data Privacy Framework UE–États-Unis, objet de la décision d’adéquation (UE) 2023/1795 de la Commission européenne. Le Tribunal de l’Union a validé cette décision. Un pourvoi contre son arrêt a été formé devant la Cour de justice (affaire C-703/25 P). Le droit des États-Unis (18 U.S.C. § 2713, CLOUD Act) peut obliger Vercel Inc. à communiquer des données qu’il détient, même hors des États-Unis.",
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
              "Une issue GitHub est publique : tout le monde peut la lire. N’y écrivez aucune donnée personnelle. La politique de confidentialité de GitHub, Inc. s’y applique, et déclare que GitHub respecte le Data Privacy Framework UE–États-Unis. Les issues servent à corriger le site (intérêt légitime, RGPD, article 6, 1, f). Elles restent publiques tant qu’elles ne sont pas supprimées. Vous pouvez demander leur suppression à ",
              { valeur: CONTACT },
              ".",
            ],
            [
              "Les messages écrits à ",
              { valeur: CONTACT },
              " ou à ",
              { valeur: CONTACT_SECURITE },
              " passent par Cloudflare, Inc., qui assure le routage du courrier. Cette société les transmet à la boîte de l’éditeur, chez un fournisseur de messagerie établi aux États-Unis. Ils ne servent qu’à traiter la demande : une correction, une faille. La base juridique est l’intérêt légitime de l’éditeur à tenir le site exact et sûr (RGPD, article 6, 1, f). Ces messages sont gardés un an au plus. Cloudflare et ce fournisseur déclarent respecter le Data Privacy Framework UE–États-Unis.",
            ],
            [
              "Les réponses du site partent de ",
              { valeur: CONTACT },
              " par Brevo SAS, une société établie à Paris. Elle les envoie pour l’éditeur, comme sous-traitant au sens du RGPD : l’adresse du destinataire et le message passent par elle. Ses conditions disent qu’elle héberge les données chez OVH, en France, et chez Google Cloud, dans l’Union européenne. Elles disent aussi qu’elle passe par Cloudflare, comme réseau de diffusion et pare-feu. Ce transfert s’appuie, selon elles, sur le cadre UE–États-Unis et des clauses contractuelles types. Elles ne chiffrent pas la durée de conservation des journaux d’envoi.",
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
            "Les données mesurées concernent des organismes et des sociétés, pas des personnes. De rares champs peuvent contenir une donnée personnelle : dans le DNS, l’adresse e-mail d’un administrateur (enregistrement SOA), et dans les registres d’adresses, les contacts. Ils ne sont jamais gardés.",
          ],
        },
      ],
    },
    {
      titre: "Vos droits",
      blocs: [
        {
          paragraphe: [
            "Vous pouvez demander l’accès à vos données, leur rectification, leur effacement ou la limitation de leur traitement. Vous pouvez aussi vous opposer à ce traitement. Ces droits viennent du RGPD (articles 15 à 21). Pour les exercer, écrivez à ",
            { valeur: CONTACT },
            ". Vous pouvez aussi adresser une réclamation à la CNIL (RGPD, article 77).",
          ],
        },
      ],
    },
  ],
  sources: [
    [
      "Règlement (UE) 2016/679 (RGPD) : articles 6, 13, 15 à 21, 28 et 77, et chapitre V. Décision d’exécution (UE) 2023/1795.",
    ],
    [
      "Loi n° 78-17, article 82 (cookies et traceurs). Lignes directrices de la CNIL, délibération n° 2020-091 du 17 septembre 2020.",
    ],
    [
      "Vercel : ses conditions (mises à jour le 19 octobre 2026, § 4, § 11.1 et § 11.4) et sa politique de confidentialité (« Privacy Notice », mise à jour le 1er juin 2026).",
    ],
    [
      "Vercel : son accord de traitement des données (mis à jour le 17 mars 2026) et sa documentation des journaux (mise à jour le 28 août 2026).",
    ],
    [
      "Politique de confidentialité de Cloudflare (en vigueur le 4 novembre 2025) et déclaration de confidentialité de GitHub (en vigueur le 27 avril 2026).",
    ],
    [
      "Avis du pourvoi C-703/25 P, Journal officiel de l’Union européenne, C/2025/6610 du 22 décembre 2025 (contre l’arrêt T-553/23 du Tribunal, 3 septembre 2025).",
    ],
    [
      "Brevo : ses mentions légales, sa politique de confidentialité et ses conditions générales (version du 1er octobre 2025). Ces conditions comprennent son accord de traitement des données et la liste de ses sous-traitants.",
    ],
  ],
  // 30/11/2026: what Vercel's documents say of the logs (its terms let it also use them for its own account, under its
  // privacy policy; none gives a retention period). 01/12/2026: the publisher named on the legal notices; Brevo, read
  // that day. 03/12/2026: the firewall's settings and the plan's budget leave the page.
  revision: REVISION_LEGALE,
});

/** Every text page, in the order of the site's footer. */
export const sources: PageDeTexte = soignee({
  chemin: "/sources",
  titre: NOMS_COURTS.fr["/sources"],
  description:
    "D’où viennent les données de Sovermap : le registre public de ses sources, leurs licences, les téléchargements du jour et les attributions.",
  chapo:
    "Chaque source a sa fiche dans un registre public, avant tout usage. Sovermap ne publie que ce que ses sources permettent de republier.",
  sections: [
    {
      titre: "Le registre",
      blocs: [
        {
          paragraphe: [
            "Le registre est dans ",
            { lien: "le dépôt public de Sovermap", vers: `${DEPOT}/blob/main/docs/sources.md` },
            ". Chaque fiche décrit une source : son producteur, son adresse et ce que Sovermap en tire. Elle cite mot pour mot sa licence ou ses conditions. Elle donne aussi ses limites, son attribution, son fichier robots.txt et la décision prise.",
          ],
        },
        {
          paragraphe: [
            "Une source nouvelle, ou un changement de décision, entre d’abord au registre, avant tout usage. Le fichier robots.txt dit aux robots ce qu’un site leur permet de lire. Il est lu avant toute autre requête vers ce site. Sovermap ne contourne jamais une protection anti-robots : un fichier fermé aux robots n’est jamais téléchargé par un programme.",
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
            ["Retenue en contrôle seulement : elle sert à vérifier, jamais à classer seule. Rien n’en est republié."],
            [
              "Écartée, parfois pour l’instant : elle n’est pas employée. Sa fiche dit pourquoi, et ce qu’il faudrait pour la rouvrir.",
            ],
            ["En attente : elle demande une adresse de contact ou une autre démarche avant tout usage."],
          ],
        },
      ],
    },
    {
      titre: "Les sources du jour et les attributions",
      blocs: [
        {
          paragraphe: [
            "La page ",
            { lien: "Données ouvertes", vers: "/donnees#sources-du-jour" },
            " donne la date de chaque téléchargement, puis les attributions que les licences exigent.",
          ],
        },
      ],
    },
    ...SECTIONS_CREDITS,
  ],
  sources: [["Le registre des sources de Sovermap, et les licences des dépendances et des polices du site."]],
  revision: REVISION,
});

/**
 * The legal notices: the publisher and director of the
 * publication, a private individual publishing as a non-professional, named here only (the name comes from the server's
 * environment, lib/editeur-nom.ts, never from the repository); their address and telephone private (LCEN, article 1-1,
 * II), their identity held by the host; the host, the other services, the right of reply. Without a name, the
 * page says « un particulier »: the lists of pages (footer, plan, sitemap) use that version, which names no one.
 */
export function mentionsLegalesAvec(nom: string | null): PageDeTexte {
  return soignee({
    chemin: "/mentions-legales",
    datee: true,
    titre: NOMS_COURTS.fr["/mentions-legales"],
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
              `${nom === null ? "Son nom, son adresse et son numéro de téléphone ne sont pas publiés" : "Son adresse et son numéro de téléphone ne sont pas publiés"}. L’article 1-1, II, de la loi pour la confiance dans l’économie numérique le permet à une personne qui édite un site à titre non professionnel. Une condition : elle doit avoir donné à son hébergeur ses éléments d’identification personnelle. Ceux de l’éditeur (nom, prénoms, domicile et numéro de téléphone) ont été communiqués à l’hébergeur, Vercel. Ils sont enregistrés dans le compte qui héberge le site.`,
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
              `${HEBERGEUR.nom}, ${HEBERGEUR.adresse}. Téléphone\u00a0: ${HEBERGEUR.telephone}. C’est le numéro que Vercel publie sur sa page consacrée aux droits d’auteur.`,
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
              ", ou à l’hébergeur, qui la lui transmet sans délai. Elle se présente dans les trois mois qui suivent la mise en ligne du message en cause. La réponse est publiée dans les trois jours de sa réception, à la suite de ce message ou accessible depuis lui. La page ",
              { lien: "Signaler une erreur", vers: "/corrections" },
              " dit comment faire la demande.",
            ],
          },
        ],
      },
    ],
    sources: [
      [
        `Loi n°${NBSP}2004-575 du 21${NBSP}juin 2004 pour la confiance dans l’économie numérique, article 1-1 (I, II et III), version en vigueur, sur Légifrance.`,
      ],
      [`Décret n°${NBSP}2007-1527 du 24${NBSP}octobre 2007 (droit de réponse en ligne).`],
      [
        "Vercel : sa politique de confidentialité (mise à jour le 1er juin 2026), ses conditions (mises à jour le 19 octobre 2026) et sa page des droits d’auteur (vercel.com/legal/dmca-policy).",
      ],
      ["Brevo : ses mentions légales et ses conditions générales (version du 1er octobre 2025)."],
    ],
    revision: REVISION_LEGALE,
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
  titre: NOMS_COURTS.fr["/plan-du-site"],
  description:
    "Toutes les pages de Sovermap : les ministères, les sociétés et organismes, les territoires, les démarches en ligne, les données, la méthode et le site.",
  chapo: "Toutes les pages de Sovermap, par rubrique.",
  sections: [
    {
      titre: "Explorer",
      blocs: [
        {
          liste: [
            [
              { lien: "Accueil", vers: "/" },
              " : la part des sites de l’État qui dépendent d’un siège hors de l’Union européenne, le globe des sièges, et la recherche d’un domaine.",
            ],
            [
              { lien: "Ministères", vers: "/ministeres" },
              " : chaque ministère et chaque service de l’État avec ses sites, puis les autres institutions.",
            ],
            [
              { lien: "Comparer deux ministères", vers: "/ministeres/comparer" },
              ` : leurs sites et leurs exploitants, côte${NBSP}à${NBSP}côte.`,
            ],
            [
              { lien: "Sociétés et organismes", vers: "/societes" },
              " : ceux qui servent les sites mesurés, chacun avec ses domaines.",
            ],
            [
              { lien: "Territoires", vers: "/territoires" },
              " : les régions, les départements, les communes et leurs groupements.",
            ],
            [{ lien: "Démarches en ligne", vers: "/demarches" }, " : les plus utilisées, et qui sert chacune."],
            [
              "Une radiographie par domaine mesuré, et une page par pays des sièges. La recherche trouve chaque domaine, et les pages des ministères, des sociétés et des pays y mènent.",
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
            [{ lien: "Méthode", vers: "/methode" }, " : comment chaque site est mesuré, et comment refaire la mesure."],
            [{ lien: "Les enjeux", vers: "/pourquoi-ca-compte" }, " : pourquoi le pays du siège compte."],
            [
              { lien: "Questions et glossaire", vers: "/questions-frequentes" },
              " : qui héberge les sites de l’État, en chiffres du jour, et le sens des mots.",
            ],
            [
              { lien: "Radiographie de Sovermap", vers: "/radiographie-de-sovermap" },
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
              { lien: "Données ouvertes", vers: "/donnees" },
              " : les fichiers du jour, leurs licences et leurs sommes de contrôle.",
            ],
            [
              { lien: "Qualité des données", vers: "/qualite" },
              " : ce que la collecte du jour a mesuré, et ses contrôles.",
            ],
            [{ lien: "Journal des changements", vers: "/journal" }, " : qui a changé d’hébergeur, jour par jour."],
            [{ lien: "Sources et licences", vers: "/sources" }, " : d’où viennent les données."],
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
  revision: REVISION,
});

/**
 * The questions people ask about who hosts the State's websites. The first words of each answer are the answer, with the
 * day's figures when they give it: a « donnee » segment is a figure, or a whole sentence, read from the data when the
 * page is rendered (lib/donnees/reponses.ts), never written by hand. Each question is a section with an anchor of its own.
 */
const QUESTIONS: readonly { ancre: string; question: string; blocs: readonly Bloc[] }[] = [
  {
    ancre: "impots",
    question: "Qui héberge le site des impôts ?",
    blocs: [
      { paragraphe: [{ donnee: "impots" }] },
      {
        paragraphe: [
          "C’est la mesure du ",
          { donnee: "jour" },
          ". ",
          { lien: "La radiographie d’impots.gouv.fr", vers: "/radiographie/impots.gouv.fr" },
          " donne la source de chaque étape.",
        ],
      },
    ],
  },
  {
    ancre: "qui-heberge",
    question: "Qui héberge les sites de l’État français ?",
    blocs: [
      { paragraphe: [{ donnee: "sitesDesMinisteres" }] },
      {
        paragraphe: [
          `Un exploitant est la société, ou l’organisme public, qui tient le réseau où mène l’adresse du site. ${REPONSES_FR.siegeRetenu}`,
        ],
      },
      {
        paragraphe: [
          "Les questions suivantes comptent tous les sites de l’État qui répondent : ils sont plus nombreux. La page ",
          { lien: "Sociétés et organismes", vers: "/societes" },
          " donne tous les exploitants des domaines mesurés. La page ",
          { lien: "Ministères", vers: "/ministeres" },
          " donne les sites de chaque ministère.",
        ],
      },
    ],
  },
  {
    ancre: "etats-unis",
    question: "Quels sites de l’État dépendent d’une société américaine ?",
    blocs: [
      { paragraphe: [{ donnee: "paysEtatsUnis" }] },
      {
        paragraphe: [
          "Ce compte réunit les résultats confirmés et les résultats probables. La page des ",
          { lien: "États-Unis", vers: "/pays/etats-unis" },
          " compte aussi les serveurs de noms et le courriel, pour tous les organismes publics : ses totaux sont donc plus grands. Elle donne la liste de ces exploitants. La page de chacun donne ses domaines.",
        ],
      },
    ],
  },
  {
    ancre: "hors-ue",
    question: "Quelle part des sites de l’État dépend d’une société établie hors de l’Union européenne ?",
    blocs: [
      {
        paragraphe: [
          "Au moins ",
          { donnee: "auMoins" },
          ", le ",
          { donnee: "jour" },
          ". Sur les ",
          { donnee: "domaines" },
          `${NBSP}sites de l’État qui répondent, c’est la part de ceux dont l’exploitant, ou sa maison mère, a son siège hors de l’Union. Pour chacun, chaque étape qui mène hors de l’Union a deux sources indépendantes.`,
        ],
      },
      {
        paragraphe: [
          "Pour ",
          { donnee: "probable" },
          " de plus, c’est probable : une étape n’a qu’une seule source. Pour ",
          { donnee: "mereNonTrouvee" },
          ", la maison mère n’a pas été trouvée. Pour ",
          { donnee: "nonDetermine" },
          ", la mesure ne permet pas de conclure. Pour tous les autres, soit ",
          { donnee: "dansLUnion" },
          ", le siège retenu est dans l’Union, France comprise.",
        ],
      },
      {
        paragraphe: [
          "Ce chiffre ne regarde que le site. Les pages des pays comptent aussi les serveurs de noms et le courriel : leurs totaux sont donc plus grands. La ",
          { lien: "méthode", vers: "/methode" },
          " donne la définition complète.",
        ],
      },
    ],
  },
  {
    ancre: "hebergeurs-francais",
    question: "Quels hébergeurs français servent les sites de l’État ?",
    blocs: [
      { paragraphe: [{ donnee: "paysFrance" }] },
      {
        paragraphe: [
          "Une société française dont la maison mère est à l’étranger compte pour l’étranger. La page de la ",
          { lien: "France", vers: "/pays/france" },
          " donne la liste de tous ces exploitants, chacun avec ses domaines. Sovermap n’en recommande aucun.",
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
          "Sovermap ne le mesure pas : il ne localise aucun serveur. Il donne le pays du siège de l’exploitant de chaque site, et celui de sa maison mère. Une société étrangère peut servir un site depuis la France, et une société française depuis l’étranger. Le tableau de ",
          { lien: "la page d’accueil", vers: "/" },
          " donne les pays du dernier jour mesuré.",
        ],
      },
    ],
  },
  {
    ancre: "commune",
    question: "Qui possède l’hébergeur du site de ma mairie ?",
    blocs: [
      {
        paragraphe: [
          "Partez de la page ",
          { lien: "Territoires", vers: "/territoires" },
          " : choisissez la région, le département, puis la commune. Sa page donne ses sites. La radiographie de chaque site dit quel exploitant le sert, et qui possède cet exploitant.",
        ],
      },
      { paragraphe: [{ donnee: "collectivites" }] },
    ],
  },
  {
    ancre: "ministere",
    question: "Comment savoir qui héberge les sites d’un ministère ?",
    blocs: [
      {
        paragraphe: [
          "Chacun des ",
          { donnee: "ministeres" },
          `${NBSP}ministères et services de `,
          { lien: "la liste", vers: "/ministeres" },
          " a sa page. Elle donne ses sites, l’exploitant de chacun et le pays du siège retenu. La page ",
          { lien: "Comparer deux ministères", vers: "/ministeres/comparer" },
          ` les met côte${NBSP}à${NBSP}côte.`,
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
          "Tapez son nom dans la recherche de ",
          { lien: "la page d’accueil", vers: "/" },
          ", par exemple ",
          { valeur: "impots.gouv.fr" },
          ". Chaque domaine mesuré a sa page, sa radiographie. Elle dit quel exploitant le sert, qui possède cet exploitant, et dans quels pays sont leurs sièges. Chaque fait y a sa source et, selon le cas, sa date ou son niveau de preuve. Un site absent des listes ouvertes que Sovermap utilise n’a pas de radiographie.",
        ],
      },
    ],
  },
  {
    ancre: "cloud-act",
    question: "Que change le CLOUD Act pour un site public ?",
    blocs: [
      {
        paragraphe: [
          "Une loi des États-Unis prévoit que les fournisseurs soumis au droit de ce pays communiquent, sur demande légale, les données qu’ils détiennent. Cela vaut même pour des données stockées hors des États-Unis (18 U.S.C. § 2713, issu du CLOUD Act de 2018).",
        ],
      },
      {
        paragraphe: [
          "Ce que cela change pour un site dépend donc des données que son exploitant détient. Sovermap ne les voit pas : il ne peut donc pas dire si un site est concerné. La page ",
          { lien: "Les enjeux", vers: "/pourquoi-ca-compte" },
          " cite les textes, avec leurs dates.",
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
          "C’est une qualification que l’ANSSI, l’agence de l’État pour la sécurité informatique, donne à des offres de cloud. Elle porte sur un service désigné, jamais sur toute une société. Elle atteste notamment que ce service offre une protection vis-à-vis du droit extra-européen.",
        ],
      },
      {
        paragraphe: [
          "La doctrine de l’État, « Cloud au centre », demande une offre qualifiée pour les données d’une sensibilité particulière. Sovermap ne voit pas ces données. Une société peut avoir une offre qualifiée sans que le site qu’elle sert l’utilise. Le DNS ne montre pas quelle offre un site utilise : Sovermap ne relie donc aucun site à une offre qualifiée. La page ",
          { lien: "Les enjeux", vers: "/pourquoi-ca-compte" },
          " cite les textes.",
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
          "Il n’y a pas de définition unique, et Sovermap n’en retient aucune. Le plus souvent, le mot désigne un cloud dont le fournisseur n’est soumis qu’au droit européen, ou français. L’idée est qu’aucune loi étrangère ne puisse l’obliger à communiquer des données.",
        ],
      },
      {
        paragraphe: [
          "Sovermap donne des faits, chacun avec sa source : le pays du siège de chaque exploitant, et celui de sa maison mère. La page ",
          { lien: "Les enjeux", vers: "/pourquoi-ca-compte" },
          " cite les textes de loi et leurs dates.",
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
          "Les sources manquent, ou se contredisent, et Sovermap ne devine jamais. Le ",
          { donnee: "jour" },
          ", c’est le cas de ",
          { donnee: "nonDetermine" },
          " des ",
          { donnee: "domaines" },
          `${NBSP}sites de l’État qui répondent. Pour `,
          { donnee: "mereNonTrouvee" },
          " de plus, l’exploitant est connu, mais sa maison mère n’a pas été trouvée. Cela ne dit rien du site lui-même : c’est la limite de ce qu’on peut établir de l’extérieur. Le ",
          { lien: "glossaire", vers: "/questions-frequentes#glossaire" },
          " explique les autres mots.",
        ],
      },
    ],
  },
  {
    ancre: "quest-ce-que-sovermap",
    question: "Qu’est-ce que Sovermap ?",
    blocs: [
      {
        paragraphe: [
          "Un instrument de mesure indépendant, ouvert à tous, sans lien avec l’État. Chaque jour, il relève qui héberge les sites de l’État et des autres organismes publics français, communes comprises. Il montre l’exploitant, sa maison mère et le pays du siège de chacun, avec le niveau de preuve de chaque fait. La page ",
          { lien: "À propos", vers: "/a-propos" },
          " dit ce qu’il fait, et ce qu’il ne fait pas.",
        ],
      },
    ],
  },
  {
    ancre: "mesure",
    question: "Comment Sovermap mesure-t-il l’hébergement d’un site ?",
    blocs: [
      {
        paragraphe: [
          "Seulement par le DNS, l’annuaire d’Internet. Sovermap ne visite jamais les sites mesurés, et ne cherche pas où sont les serveurs. Des registres publics relient ensuite chaque réseau à son exploitant, et chaque exploitant à sa maison mère. Un fait est « confirmé » quand deux sources indépendantes le donnent. Il est « probable » quand une seule le donne.",
        ],
      },
      {
        paragraphe: [
          "Chacun peut refaire la mesure à la main : la ",
          { lien: "méthode", vers: "/methode" },
          " dit comment. Le code est public.",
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
          "Non. Il décrit des dépendances, avec leurs sources et leurs dates. Il ne dit jamais qu’un site est « conforme » ou « non conforme », ni qu’un hébergement est « souverain » ou ne l’est pas. Il ne voit ni les données d’un site, ni les contrats de son éditeur. Une dépendance n’est pas une faute. La page ",
          { lien: "Les enjeux", vers: "/pourquoi-ca-compte" },
          " cite les textes.",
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
          "Oui. La mesure est refaite chaque jour, et les chiffres de cette page sont ceux du ",
          { donnee: "jour" },
          ". La page ",
          { lien: "Qualité des données", vers: "/qualite" },
          " dit l’âge de chaque source et les contrôles passés avant la publication. Le ",
          { lien: "journal des changements", vers: "/journal" },
          " donne les derniers changements d’hébergement.",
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
          "Du DNS, l’annuaire ouvert d’Internet, puis de listes et de registres publics. Les listes officielles donnent les domaines des organismes publics, et l’organisme de chacun. Les registres donnent les réseaux et les sociétés. La page ",
          { lien: "Sources et licences", vers: "/sources" },
          " donne chaque source et sa licence. La ",
          { lien: "méthode", vers: "/methode" },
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
          "Oui, elles se réutilisent librement, sous Licence Ouverte 2.0. Une exception : les noms d’organisations tirés de la base du RIPE restent soumis à ses conditions. Le code est sous licence EUPL 1.2. La page ",
          { lien: "Données ouvertes", vers: "/donnees" },
          " donne les fichiers du jour en CSV et en JSON, avec leurs sommes de contrôle. La page ",
          { lien: "Citer Sovermap", vers: "/citer" },
          " donne la référence à écrire.",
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
          "Signalez-la. La page ",
          { lien: "Signaler une erreur", vers: "/corrections" },
          " explique comment faire, ce qui se passe ensuite et comment exercer le droit de réponse. Une erreur confirmée est corrigée à la collecte suivante, et la correction est datée.",
        ],
      },
    ],
  },
];

export const questionsFrequentes: PageDeTexte = soignee({
  chemin: "/questions-frequentes",
  titre: NOMS_COURTS.fr["/questions-frequentes"],
  description:
    "Qui héberge le site des impôts ? Quels sites de l’État dépendent d’une société américaine ? Les réponses, avec les chiffres du jour, puis un glossaire.",
  chapo:
    "Voici les réponses aux questions les plus courantes sur l’hébergement des sites publics français. Chaque chiffre est celui du dernier jour mesuré. Un glossaire suit les réponses.",
  sections: [...QUESTIONS.map((q) => ({ titre: q.question, ancre: q.ancre, blocs: q.blocs })), SECTION_GLOSSAIRE],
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
  revision: REVISION,
});

/**
 * « Citer Sovermap »: the forms of citation that the open files and the pages already carry, gathered
 * and linked: the reference of the day's state (etat.json's own, a « donnee » segment), the site, a page, a figure.
 */
export const citer: PageDeTexte = soignee({
  chemin: "/citer",
  titre: NOMS_COURTS.fr["/citer"],
  description:
    "Comment citer Sovermap : la référence des données du jour, du site, d’une page ou d’un chiffre, avec la licence et la date à indiquer.",
  chapo:
    "Donnez toujours la date : les données changent chaque jour. Voici la référence à écrire pour les données, le site, une page ou un chiffre.",
  sections: [
    {
      titre: "Citer les données du jour",
      ancre: "donnees",
      blocs: [
        { paragraphe: ["La référence à écrire est celle du fichier d’état du jour, mot pour mot :"] },
        { liste: [[{ donnee: "reference" }]] },
        {
          paragraphe: [
            "Elle donne la source, la date de l’état publié et la licence, comme la Licence Ouverte 2.0 le demande. Votre texte ne doit pas laisser croire que Sovermap, ou les producteurs de ses sources, approuvent votre travail. Les fichiers eux-mêmes sont sur la page ",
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
            "Une page : son titre, « Sovermap », la date des données qu’elle montre et son adresse. En bas des radiographies et des pages d’un ministère, d’un exploitant ou d’un pays, « Citer cette page » donne cette forme toute faite.",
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
            "Donnez un chiffre avec sa date et ce qu’il compte. Par exemple, le ",
            { donnee: "jour" },
            " : ",
            { donnee: "domaines" },
            `${NBSP}sites de l’État répondent. Au moins `,
            { donnee: "auMoins" },
            " d’entre eux sont servis par un exploitant dont le siège, ou celui de sa maison mère, est hors de l’Union européenne.",
          ],
        },
        {
          paragraphe: [
            "« Au moins » désigne la part confirmée : pour chacun de ces sites, deux sources indépendantes établissent chaque étape qui mène hors de l’Union. Les parts « probable » et « non déterminé » se citent séparément. ",
            { lien: "La méthode", vers: "/methode" },
            " donne la définition complète, et ",
            { lien: "Questions et glossaire", vers: "/questions-frequentes" },
            " répond aux questions les plus courantes.",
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
            "Sovermap donne le pays du siège de l’exploitant et celui de sa maison mère, jamais l’emplacement des serveurs. Écrivez « servi par une société ou un organisme dont le siège est dans tel pays », pas « hébergé dans tel pays ».",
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
            " résume le site et renvoie aux fichiers complets du jour. Mieux vaut les prendre que lire les pages une à une. Le fichier ",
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
  revision: REVISION,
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
