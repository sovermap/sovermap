// The words of the text pages (part E), page by page: the one source of what they say, with their sources and the day
// of their last revision. The AI's line under the title on the pages that need it (ia, lib/textes.ts). French
// typography: a non-breaking space before « : ; ! ? » and inside « » (DESIGN.md §6).
import { CONTACT, CONTACT_SECURITE, HEBERGEUR } from "@/lib/editeur";
import { LOGICIELS } from "@/lib/credits";
import type { Bloc, PageDeTexte, Segment } from "@/lib/textes";

const NBSP = " ";
/** The pages revised after the owner's point 05 (01/12/2026): the publisher named, Brevo, the AI's line. */
const REVISION_POINT_05 = "2026-12-01";
/** The pages revised by rule 0.7 of chantier 4 (nothing private or internal on the site; 03/12/2026). */
const REVISION_C4 = "2026-12-03";
/** The glossary, the sources and the site map: their texts last changed on 30/11/2026 (the English pages, the one-line pages). */
const REVISION_30_11 = "2026-11-30";
/** The method page and the glossary: the method 0.4 (the end of « non déterminé », D.2 of chantier 4; 04/12/2026). The « À propos » page lost the AI's line the same day (H.2). */
const REVISION_D2 = "2026-12-04";
/** The pages of answers (the frequently asked questions, « Citer Sovermap »; chantier 4, G.2) and the site map that lists them. */
const REVISION_G = "2026-12-04";
/** The method page, after the fallback by Quad9 (version 0.4.1 of the method; point 12 of chantier 4, 04/12/2026). */
const REVISION_REPLI = "2026-12-04";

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
  description: `Sovermap est un site indépendant${NBSP}: chaque jour, il mesure, par le DNS, qui sert les sites publics français, avec ses sources et sa méthode.`,
  chapo: "Un site indépendant, sans lien avec l’État.",
  sections: [
    {
      blocs: [
        {
          paragraphe: [
            "Il n’est pas pour autant sans lien avec les sociétés qu’il décrit : son hébergement, ses données et son nom de domaine dépendent de sociétés qui peuvent figurer parmi celles qu’il mesure (voir ",
            { lien: "Sovermap, passé à sa propre radiographie", vers: "/radiographie-de-sovermap" },
            ").",
          ],
        },
        {
          paragraphe: [
            `Chaque jour, Sovermap mesure par le DNS seulement (l’annuaire d’Internet) les sites publics français de la liste officielle des noms de domaine du secteur public, complétée par d’autres sources ouvertes${NBSP}: des dizaines de milliers de domaines enregistrés, dont une petite part forme le périmètre «${NBSP}État${NBSP}».`,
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
  ],
  sources: [
    [`La méthode de Sovermap, §${NBSP}1 et §${NBSP}3 ; les nombres du jour, sur la page Qualité.`],
    ["Le registre des sources de Sovermap (la liste officielle des noms de domaine du secteur public)."],
  ],
  revision: REVISION_D2,
  ia: false,
});

export const corrections: PageDeTexte = soignee({
  chemin: "/corrections",
  court: "Signaler une erreur",
  titre: "Signaler une erreur",
  description: `Une donnée de Sovermap vous semble fausse${NBSP}? Comment la signaler, ce qui se passe ensuite, et le droit de réponse.`,
  chapo: `Sovermap peut se tromper${NBSP}: une source en retard, une société mal rattachée à sa maison mère, un site mal classé. Signalez-le${NBSP}: chaque signalement est lu, et chaque correction est datée.`,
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
            ["Le signalement est lu, et confronté aux sources de la couche concernée."],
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
      `Loi n°${NBSP}2004-575 du 21${NBSP}juin 2004 pour la confiance dans l’économie numérique, article 1-1, III (droit de réponse), lue sur Légifrance le 29/11/2026.`,
    ],
    [
      `Décret n°${NBSP}2007-1527 du 24${NBSP}octobre 2007 relatif au droit de réponse applicable aux services de communication au public en ligne, articles 1 à 5.`,
    ],
    ["La méthode de Sovermap, ses versions et le journal des changements confirmés."],
  ],
  revision: REVISION_POINT_05,
  ia: false,
});

export const accessibilite: PageDeTexte = soignee({
  chemin: "/accessibilite",
  court: "Accessibilité",
  titre: "Déclaration d’accessibilité",
  description: `Déclaration d’accessibilité de Sovermap${NBSP}: état de conformité au RGAA${NBSP}4.1.2, contenus non accessibles et voies de recours.`,
  chapo:
    "Sovermap s’engage à rendre son site internet accessible conformément à l’article 47 de la loi n° 2005-102 du 11 février 2005. Cette déclaration d’accessibilité s’applique au site https://sovermap.com.",
  sections: [
    {
      titre: "État de conformité",
      blocs: [
        {
          paragraphe: [
            "Sovermap est totalement conforme avec le référentiel général d’amélioration de l’accessibilité (RGAA), version 4.1.2.",
          ],
        },
      ],
    },
    {
      titre: "Résultats des tests",
      blocs: [
        {
          paragraphe: [
            "L’auto-évaluation du 29/11/2026 révèle que 100 % des critères du RGAA version 4.1.2 sont respectés.",
          ],
        },
      ],
    },
    {
      titre: "Contenus non accessibles",
      blocs: [{ paragraphe: ["Non-conformités : aucune. Dérogations pour charge disproportionnée : aucune."] }],
    },
    {
      titre: "Établissement de cette déclaration",
      blocs: [
        {
          paragraphe: [
            "Cette déclaration a été établie le 29 novembre 2026 ; elle a été mise à jour le 3 décembre 2026.",
          ],
        },
        {
          paragraphe: ["Technologies utilisées pour la réalisation du site : HTML, CSS, SVG, JavaScript, WebGL."],
        },
        {
          paragraphe: [
            "Environnement de test : Microsoft Edge, Mozilla Firefox et WebKit (le moteur de Safari), à l’ordinateur et sur un appareil simulé (profil Pixel 7), de 320 à 1 920 pixels de large, le texte agrandi à 200 %, l’espacement du texte augmenté et le parcours au clavier.",
          ],
        },
        {
          paragraphe: ["Outils : axe-core, html-validate, Guidepup Virtual Screen Reader, Lighthouse."],
        },
        {
          paragraphe: [
            "Pages vérifiées : l’Atlas (l’accueil et sa recherche), une radiographie en « Simple » et en « Expert », la liste des ministères, un ministère, « Comparer deux ministères », un exploitant, un pays, les territoires, la page Qualité, la page Données, la Méthode, les Mentions légales, la page Accessibilité, le Plan du site, la page « Signaler une erreur » et la page d’erreur (404) ; les mêmes pages en anglais.",
          ],
        },
      ],
    },
    {
      titre: "Retour d’information et contact",
      blocs: [
        {
          paragraphe: [
            "Si vous n’arrivez pas à accéder à un contenu ou à un service, écrivez à contact@sovermap.com, ou passez par la page ",
            { lien: "Signaler une erreur", vers: "/corrections" },
            " : nous vous indiquerons une autre façon d’y accéder.",
          ],
        },
      ],
    },
    {
      titre: "Voies de recours",
      blocs: [
        {
          paragraphe: [
            "Si vous constatez un défaut d’accessibilité qui vous empêche d’accéder à un contenu ou à une fonctionnalité du site, que vous nous le signalez et que vous n’obtenez pas de réponse de notre part, vous pouvez adresser vos doléances ou une demande de saisine au Défenseur des droits :",
          ],
        },
        {
          liste: [
            ["lui écrire un message par le formulaire de son site (defenseurdesdroits.fr) ;"],
            ["contacter le délégué du Défenseur des droits dans votre région ;"],
            [
              "lui envoyer un courrier par la poste, gratuit, sans timbre : Défenseur des droits, Libre réponse 71120, 75342 Paris CEDEX 07.",
            ],
          ],
        },
      ],
    },
  ],
  sources: [
    [`Loi n°${NBSP}2005-102 du 11${NBSP}février 2005, article 47 (version issue de l’ordonnance n°${NBSP}2023-859).`],
    ["RGAA 4.1.2 et modèle de déclaration d’accessibilité de la DINUM."],
  ],
  revision: REVISION_C4,
  ia: false,
});

export const glossaire: PageDeTexte = soignee({
  chemin: "/glossaire",
  court: "Glossaire",
  titre: "Glossaire",
  description: `Les mots de Sovermap expliqués simplement${NBSP}: DNS, réseau (AS), société exploitante, maison mère, CDN, SecNumCloud, confirmé, probable.`,
  chapo: "Les mots du site, en quelques mots chacun.",
  sections: [
    {
      blocs: [
        {
          liste: [
            [
              `DNS${NBSP}: l’annuaire d’Internet. Il traduit un nom en adresses de serveurs. Sovermap ne mesure que lui.`,
            ],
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
              "Maison mère non trouvée : la société qui sert le site est connue, mais sa maison mère n’a pas été trouvée après recherche. Le site n’est pas rangé dans la catégorie du siège de cette société, ce serait supposer sa maison mère dans le même pays : il est compté à part, avec le pays de la société et, quand elle est connue, la date de la recherche. Si le siège de la société est lui-même hors de l’Union européenne, le site est compté hors UE, comme avant.",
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
    },
  ],
  sources: [
    [
      `La méthode de Sovermap (§${NBSP}2, vocabulaire ; §${NBSP}3, périmètre ; §${NBSP}5, niveaux de confiance ; couche 8, SecNumCloud).`,
    ],
  ],
  revision: REVISION_D2,
  ia: false,
});

export const pourquoi: PageDeTexte = soignee({
  chemin: "/pourquoi-ca-compte",
  court: "Pourquoi ça compte",
  titre: "Pourquoi ça compte",
  description:
    "Le pays du siège d’une société peut décider du droit qui s’applique aux données qu’elle détient : les règles des États-Unis, de l’Union et de la France, une source par phrase.",
  chapo:
    "Le pays du siège d’une société peut décider du droit qui s’applique aux données qu’elle détient. Voici les règles, une source par phrase. Sovermap décrit des dépendances ; il ne dit jamais qu’un site est en faute.",
  sections: [
    {
      titre: "Le droit des États-Unis",
      blocs: [
        {
          paragraphe: [
            "Une loi des États-Unis prévoit que les fournisseurs soumis à ce droit communiquent, sur demande légale, les données qu’ils détiennent, même stockées hors des États-Unis (18 U.S.C. § 2713, issu du CLOUD Act de 2018).",
          ],
        },
      ],
    },
    {
      titre: "Le droit européen",
      blocs: [
        {
          paragraphe: [
            "En droit européen, une demande d’un juge ou d’une autorité d’un pays tiers n’est reconnue que si elle repose sur un accord international (RGPD, article 48).",
          ],
        },
        {
          paragraphe: [
            "La Cour de justice de l’Union européenne a invalidé en 2020 le précédent cadre de transfert de données entre l’Union et les États-Unis (arrêt du 16 juillet 2020, C-311/18).",
          ],
        },
        {
          paragraphe: [
            "Le cadre actuel a fait l’objet d’un recours, rejeté par le Tribunal de l’Union européenne le 3 septembre 2025 ; un pourvoi a été formé devant la Cour de justice (décision d’exécution 2023/1795 ; T-553/23 ; C-703/25 P).",
          ],
        },
      ],
    },
    {
      titre: "Le droit français",
      blocs: [
        {
          paragraphe: [
            "La loi n° 2024-449 du 21 mai 2024 (article 31) et son décret d’application, le décret n° 2026-272 du 14 avril 2026 (publié au Journal officiel le 16 avril 2026), demandent à l’État, à ses opérateurs et à certains groupements, lorsqu’ils confient à un cloud privé des données d’une sensibilité particulière, de veiller à leur protection contre tout accès d’autorités d’États tiers non autorisé par le droit européen.",
          ],
        },
        {
          paragraphe: [
            "La doctrine « Cloud au centre » (règle R9, sur le site de la DINUM, lue le 22/11/2026) demande une offre de cloud qualifiée SecNumCloud pour les données d’une sensibilité particulière. Ces règles dépendent de la sensibilité des données, que Sovermap ne voit pas.",
          ],
        },
      ],
    },
    {
      titre: "SecNumCloud",
      blocs: [
        {
          paragraphe: [
            "Une qualification SecNumCloud de l’ANSSI porte sur un service désigné, pas sur une société ; elle atteste notamment que ce service offre une protection vis-à-vis du droit extra-européen (décision de qualification n° 3395/ANSSI/SDE/NP du 31 juillet 2026, référentiel SecNumCloud 3.2).",
          ],
        },
        {
          paragraphe: [
            "Qu’une société ait au moins une offre qualifiée SecNumCloud ne veut pas dire que ce site l’utilise.",
          ],
        },
        {
          paragraphe: [
            "Héberger un site sur une offre qualifiée n’enlève pas la nécessité de sécuriser le site lui-même (guide de l’ANSSI sur l’hébergement des systèmes d’information sensibles).",
          ],
        },
      ],
    },
    {
      titre: "Ce que Sovermap n’en conclut pas",
      blocs: [
        {
          paragraphe: [
            "Une dépendance n’est pas une faute. Sovermap ne voit ni les données d’un site, ni leur sensibilité, ni les contrats qui lient son éditeur à ses prestataires.",
          ],
        },
      ],
    },
  ],
  sources: [
    ["18 U.S.C. § 2713 (Pub. L. 115-141, division V, 2018), sur uscode.house.gov et govinfo.gov."],
    [
      "Règlement (UE) 2016/679 (RGPD), article 48 ; CJUE, 16 juillet 2020, C-311/18 ; décision d’exécution (UE) 2023/1795 ; Tribunal de l’UE, 3 septembre 2025, T-553/23 ; pourvoi C-703/25 P.",
    ],
    [
      "Loi n° 2024-449 du 21 mai 2024, article 31 ; décret n° 2026-272 ; doctrine « Cloud au centre » de la DINUM, règle R9.",
    ],
    [
      "ANSSI : décision de qualification n° 3395/ANSSI/SDE/NP du 31 juillet 2026 ; guide sur l’hébergement des systèmes d’information sensibles.",
    ],
  ],
  revision: REVISION_C4,
  ia: true,
});

export const credits: PageDeTexte = soignee({
  chemin: "/credits",
  court: "Crédits",
  titre: "Crédits",
  description:
    "Le code de Sovermap et sa licence, les polices sous licence libre, les logiciels libres et les fonds de carte dont il est fait.",
  chapo: "Les polices, les logiciels et les données dont Sovermap est fait.",
  sections: [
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
        {
          paragraphe: ["Les autres sources : voir la page ", { lien: "Sources", vers: "/sources" }, "."],
        },
      ],
    },
  ],
  sources: [["Les licences des dépendances et des polices du site."], ["Le registre des sources de Sovermap."]],
  revision: REVISION_C4,
  ia: false,
});

export const radiographieDeSovermap: PageDeTexte = soignee({
  chemin: "/radiographie-de-sovermap",
  court: "Sovermap, radiographié",
  titre: "Sovermap, passé à sa propre radiographie",
  description:
    "Sovermap dépend lui aussi de sociétés dont la maison mère a son siège hors de l’Union européenne : son hébergement, ses données, sa collecte.",
  chapo:
    "Sovermap dépend lui aussi de sociétés dont la maison mère a son siège hors de l’Union européenne. Il le dit, avec les mêmes mots que pour les sites qu’il mesure.",
  sections: [
    {
      titre: "La chaîne de sovermap.com, mesurée le 1er décembre 2026",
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
              ") qu’IPtoASN rattache au réseau AS16509 d’Amazon.com, Inc., dont le siège est aux États-Unis : la méthode classe donc le site chez Amazon. Elle ne voit pas Vercel Inc., qui l’héberge et le sert depuis ces adresses (siège aux États-Unis) ; ses fonctions serveur tournent dans la région de Paris (",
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
      "La mesure du 1er décembre 2026 : les réponses DNS de deux résolveurs, validées par DNSSEC (1.1.1.1 et 8.8.8.8) ; IPtoASN, copie du 20 novembre 2026 ; les tables des réseaux et des sociétés de la méthode (Amazon.com, Inc. et Cloudflare, Inc. : leur registre et leurs documents, cités dans ces tables).",
    ],
    ["Brevo : ses mentions légales et ses conditions générales (version du 1er octobre 2025), lues le 01/12/2026."],
    ["En-têtes de sécurité du site (aucun domaine tiers autorisé)."],
  ],
  // The chain was measured on 01/12/2026 (the section's title says so); the page's text was last revised on 03/12/2026.
  revision: REVISION_C4,
  ia: false,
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
            { lien: "Pourquoi ça compte", vers: "/pourquoi-ca-compte" },
            ").",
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
            ["L’exploitant de ce réseau, société ou organisme public."],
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
              "Confirmé : pour chaque couche, au moins deux sources indépendantes concordent. Chaque jour, tous les domaines du périmètre « État » sont soumis de nouveau à un résolveur européen de contrôle (Quad9). Un nom dont la réponse vient de Quad9 lui-même (le repli, plus bas) n’a pas ce second avis ce jour-là.",
            ],
            ["Probable : une seule source, cohérente."],
            [
              "Non déterminé : les sources manquent ou se contredisent ; le désaccord est montré. Un « non déterminé » dit sa raison quand la collecte la connaît. La part du « non déterminé » est publiée chaque jour.",
            ],
            [
              "Maison mère non trouvée : la société qui sert le site est connue, mais sa maison mère n’a pas été trouvée après recherche. Le pays de la société est montré, avec la date de la recherche quand elle est connue ; le site n’est jamais rangé dans la catégorie du siège de cette société, et cette part est comptée à part du « non déterminé » : la somme des deux est l’ancienne part « non déterminé ». Si le siège de la société est lui-même hors de l’Union européenne, le site est compté hors UE (règle C2-4), comme avant.",
            ],
            [
              "Ne répond pas : un nom, un serveur de noms ou un serveur de messagerie qui n’a pas répondu ce jour-là n’est jamais « non déterminé ». Un nom web muet est compté à part, hors du dénominateur du chiffre-titre ; un serveur muet ne compte pas dans le verdict de sa couche, et un domaine dont aucun serveur n’a répondu est compté à part dans le chiffre de cette couche.",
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
              "Si une collecte change plus de 2 % des classements, rien n’est publié, et l’état de la veille reste affiché.",
            ],
            ["Des domaines témoins, au comportement connu, sont contrôlés à chaque collecte."],
            ["Au-delà de 2 % de domaines dont le résolveur de contrôle ne confirme pas l’échec, rien n’est publié."],
            [
              "Quand le résolveur de la collecte ne répond pas pour un domaine, la collecte pose les mêmes questions à Quad9, un résolveur public, avant de le compter en échec : sa réponse est gardée et dit son chemin (« quad9 », sur la fiche et dans les données ouvertes, au lieu de « knot-local », le résolveur de la collecte). Une réponse « le nom n’existe pas » de Quad9 n’est jamais gardée (il bloque ainsi certains domaines). La collecte ne s’arrête que si 15 % des domaines échouent encore après ce repli. Le repli est limité : au plus 800 sont reposés à Quad9 par moitié de la collecte, et il est suspendu dix minutes quand dix domaines de suite n’obtiennent aucune réponse ; au-delà, un domaine en échec est compté aussitôt.",
            ],
            [
              "La mesure est polie : un agent utilisateur qui s’identifie, aucune requête vers les sites mesurés, et un débit limité. L’objectif est de ne jamais dépasser 10 questions par seconde vers un même serveur. Une limite plus large est publiée : jamais plus de 15 questions en une seconde vers un même serveur, et au plus une seconde au-delà de 10 (ou 0,1 % des secondes, si c’est plus). Chaque jour, la page Qualité publie les dépassements de la collecte, questions propres du résolveur comprises (sa validation DNSSEC, par exemple), qui sont ensuite étudiés.",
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
      titre: "Sovermap et l’eGovernment Benchmark 2026",
      blocs: [
        {
          paragraphe: [
            "La Commission européenne publie, dans l’eGovernment Benchmark 2026, un indicateur pilote : 37,2 % des sites gouvernementaux étaient hébergés sur une infrastructure contrôlée en dernier ressort par une organisation dont le siège est hors de l’Union européenne (relevé de novembre 2025, agrégat européen). La chaîne de cet indicateur est la même que celle de Sovermap : adresse, réseau, organisation, propriétaire ultime, pays du siège, sans géolocalisation.",
          ],
        },
        {
          paragraphe: [
            "Les deux chiffres diffèrent par leur périmètre (les sites gouvernementaux de l’Union, sans chiffre français publié ; ici, les domaines de l’État français), par leur date et leur rythme (un relevé ; ici, chaque jour), et par leur seuil de preuve (ici, deux sources par couche pour le « confirmé »). Ils ne se comparent donc pas directement.",
          ],
        },
      ],
    },
    {
      titre: "Les versions de la méthode",
      blocs: [
        {
          liste: [
            ["0.1 (18/11/2026) : première rédaction."],
            [
              "0.2 (19/11/2026) : les noms internes exclus, l’unité et le périmètre du chiffre, le contrôle de tous les domaines de l’État.",
            ],
            [
              "0.2 (collecte v1) (20/11/2026) : la messagerie mesurée, le domaine enregistré, établi d’après la Public Suffix List, les témoins et les échecs DNS parmi les garde-fous.",
            ],
            [
              "0.2.1 (21/11/2026) : la règle « sous-zone interne » et ses garde-fous, l’ordre et le rythme de la mesure.",
            ],
            [
              "0.2.2 (21/11/2026) : le périmètre « État » élargi aux sites que recense l’Observatoire du SIG et aux établissements publics d’enseignement supérieur, avec les raisons de chaque domaine.",
            ],
            [
              "0.2.3 (22/11/2026) : la règle « outil technique » n’écarte jamais un site que recense l’Observatoire du SIG.",
            ],
            [
              "0.2.4 (22/11/2026) : le résolveur demande les noms entiers (sans minimisation), ce qui lui fait poser moins de questions ; sans effet sur le chiffre.",
            ],
            [
              "0.2.5 (22/11/2026) : un service qualifié SecNumCloud n’est relié à une société que par sa décision de qualification, et seules comptent les qualifications en cours ; le sommet d’une chaîne est la société qu’aucune autre ne consolide.",
            ],
            [
              "0.3 (22/11/2026) : un site compte comme dépendant d’un siège hors de l’Union européenne quand la société qui le sert, ou sa maison mère ultime, y a son siège ; la fiche montre les deux sièges et celui qui est retenu, le plus éloigné.",
            ],
            [
              "0.3.1 (24/11/2026) : les adresses des démarches en ligne suivies par l’Observatoire de la DINUM entrent dans la liste mesurée, sans rien changer au périmètre « État ».",
            ],
            [
              "0.3.2 (24/11/2026) : les 3 % de domaines hors du périmètre « État » soumis de nouveau chaque jour au résolveur de contrôle suivent un tour de 33 jours, fixé par leur nom, et non plus un tirage au hasard ; un nom qui n’est pas soumis de nouveau garde l’accord de son dernier contrôle tant que ce qui le sert ne change pas, 40 jours au plus ; derrière un CDN, les réseaux d’un nom se publient par leur seul numéro d’AS.",
            ],
            [
              "0.3.3 (29/11/2026) : un nom ou une zone en échec garde le code d’échec de sa fiche publiée tant qu’il reste en échec ; deux jours d’échec de suite suffisent à publier un échec, quels que soient leurs codes. La règle du chiffre ne change pas, mais un tel échec est publié un peu plus tôt : les chiffres peuvent bouger un peu.",
            ],
            [
              "0.4 (04/12/2026) : la fin du « non déterminé ». Un serveur de noms ou de messagerie qui ne répond pas est laissé hors du verdict de sa couche, et un domaine dont aucun ne répond est compté à part dans le chiffre de cette couche. Un « non déterminé » dit sa raison quand la collecte la connaît. Une société connue dont la maison mère reste introuvable est comptée à part (« maison mère non trouvée »), avec le pays de la société et, quand il est connu, le jour de la recherche, jamais rangée dans la catégorie de son propre siège (sauf si ce siège est lui-même hors de l’Union européenne : le site est alors compté hors UE, comme avant).",
              "0.4.1 (04/12/2026) : le repli par Quad9. En première passe, un domaine que le résolveur de la collecte n’a pas su répondre est reposé à Quad9 avant d’être compté en échec ; sa réponse est gardée et dit son chemin (« quad9 » ou « knot-local »), sur la fiche et dans les données ouvertes ; jamais un « le nom n’existe pas » de Quad9. L’arrêt d’urgence et le garde-fou des échecs comptent ce qui échoue encore après le repli. La règle du chiffre ne change pas ; les domaines rattrapés entrent dans le chiffre, et un nom répondu par Quad9 reste « probable » s’il n’avait pas d’accord antérieur. Le débit est réduit : 3 ouvertures de zone par seconde au plus vers un même registre (6 avant), 4 questions par seconde vers un serveur de noms (5 avant).",
            ],
          ],
        },
      ],
    },
  ],
  sources: [
    ["La méthode de Sovermap, docs/methode.md (§ 1 à § 7, § 10 et § 11), dans son dépôt public."],
    ["Commission européenne, eGovernment Benchmark 2026 (rapport sous licence CC BY 4.0), lu le 18/11/2026."],
  ],
  // 04/12/2026: the page's last change (the fallback by Quad9; its versions go up to 0.4.1, of 04/12/2026).
  revision: REVISION_REPLI,
  ia: true,
});

export const confidentialite: PageDeTexte = soignee({
  chemin: "/confidentialite",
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
            "Une exception vient de son hébergeur, Vercel : un visiteur pris pour un robot peut recevoir une vérification. Après une vérification réussie, Vercel garde dans ce navigateur un cookie technique de sécurité, une « session de défi », valable une heure et liée à ce navigateur (documentation de Vercel sur les notions de son pare-feu, lue le 22/11/2026) ; Sovermap ne le lit pas.",
          ],
        },
        {
          paragraphe: [
            "La règle qui s’applique est l’article 82 de la loi Informatique et Libertés : il exempte de consentement ce qui est strictement nécessaire à un service de communication en ligne expressément demandé par l’utilisateur. Parmi ses exemples, la CNIL cite les traceurs qui assurent la sécurité d’un mécanisme d’authentification, ",
            { citation: "par exemple en limitant les tentatives d’accès robotisées ou inattendues" },
            " (page « Cookies et traceurs : que dit la loi ? », lue le 23/11/2026).",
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
              "Transfert : Vercel Inc. a son siège aux États-Unis (440 N Barranca Avenue #4133, Covina, CA 91723). Sa politique de confidentialité déclare qu’il respecte le Data Privacy Framework UE–États-Unis, objet de la décision d’adéquation (UE) 2023/1795 de la Commission européenne. Un pourvoi contre l’arrêt du Tribunal de l’Union qui a validé cette décision est pendant devant la Cour de justice (affaire C-703/25 P ; aucun arrêt connu au 29/11/2026).",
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
              "Une issue GitHub est publique : tout le monde peut la lire. La politique de confidentialité de GitHub, Inc. s’y applique ; elle déclare que GitHub respecte le Data Privacy Framework UE–États-Unis. N’y écrivez aucune donnée personnelle.",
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
              " par Brevo SAS, une société établie à Paris, qui les envoie pour l’éditeur, comme sous-traitant (au sens du RGPD) : l’adresse du destinataire et le message passent par elle. Ses conditions disent qu’elle héberge les données chez OVH, en France, et chez Google Cloud, dans l’Union européenne, et qu’elle passe par Cloudflare (réseau de diffusion et pare-feu) ; elles ne chiffrent pas la durée de conservation des journaux d’envoi.",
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
      "Pages de Vercel : ses conditions (mise à jour du 19 octobre 2026 ; § 4, § 11.1 et § 11.4), sa politique de confidentialité (« Privacy Notice », mise à jour du 1er juin 2026) et son accord de traitement des données (mis à jour le 17 mars 2026), lus le 30/11/2026 ; sa documentation des journaux (mise à jour le 28/08/2026), lue le 29/11/2026.",
    ],
    [
      "Politique de confidentialité de Cloudflare (en vigueur le 4 novembre 2025) et déclaration de confidentialité de GitHub (en vigueur le 27 avril 2026), lues le 29/11/2026.",
    ],
    [
      "Avis du pourvoi C-703/25 P, Journal officiel de l’Union européenne, C/2025/6610 du 22 décembre 2025 (contre l’arrêt T-553/23 du Tribunal, 3 septembre 2025).",
    ],
    [
      "Brevo : ses mentions légales, sa politique de confidentialité et ses conditions générales (version du 1er octobre 2025), dont son accord de traitement des données et la liste de ses sous-traitants, lues le 01/12/2026.",
    ],
  ],
  // 30/11/2026: what Vercel's documents say of the logs (its terms let it also use them for its own account, under its
  // privacy policy; none gives a retention period; the two reviews of PR 11). 01/12/2026: the publisher named on the
  // legal notices; Brevo, read that day. 03/12/2026: rule 0.7 (the firewall's settings and the plan's budget leave the
  // page).
  revision: REVISION_C4,
  ia: false,
});

/** Every text page, in the order of the site's footer. */
export const sources: PageDeTexte = soignee({
  chemin: "/sources",
  court: "Sources",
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
            "Chaque source a sa fiche dans le registre du projet, le fichier ",
            { valeur: "docs/sources.md" },
            " du dépôt public de Sovermap : son producteur, son adresse, ce que Sovermap en tire, sa licence ou ses conditions citées mot pour mot avec leur date de lecture, son fichier robots.txt, ses limites, son attribution et la décision prise.",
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
  ],
  sources: [["Le registre des sources de Sovermap (docs/sources.md) : ses règles et ses décisions possibles."]],
  revision: REVISION_30_11,
  ia: false,
});

/**
 * The legal notices (brief of chantier 3, F.1; the owner's point 05, (2)(c)): the publisher and director of the
 * publication, a private individual publishing as a non-professional, named here only (the name comes from the server's
 * environment, lib/editeur-nom.ts, never from the repository); their address and telephone private (LCEN, article 1-1,
 * II), their identity held by the host (C.11, done); the host, the other services, the right of reply. Without a name, the
 * page says « un particulier »: the lists of pages (footer, plan, sitemap) use that version, which names no one.
 */
export function mentionsLegalesAvec(nom: string | null): PageDeTexte {
  return soignee({
    chemin: "/mentions-legales",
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
              `${HEBERGEUR.nom}, ${HEBERGEUR.adresse}. Vercel ne publie de numéro de téléphone ni dans sa politique de confidentialité, ni dans ses conditions, ni sur ses pages de contact (lues le 29/11/2026).`,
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
        `Loi n°${NBSP}2004-575 du 21${NBSP}juin 2004 pour la confiance dans l’économie numérique, article 1-1 (I, II et III), version en vigueur, lue sur Légifrance le 29/11/2026 ; décret n°${NBSP}2007-1527 du 24${NBSP}octobre 2007 (droit de réponse en ligne).`,
      ],
      [
        "Vercel, politique de confidentialité (mise à jour du 1er juin 2026) et conditions (mise à jour du 19 octobre 2026), lues le 29/11/2026.",
      ],
      ["Brevo : ses mentions légales et ses conditions générales (version du 1er octobre 2025), lues le 01/12/2026."],
    ],
    revision: REVISION_POINT_05,
    ia: false,
    horsIndex: true,
  });
}

/** The legal notices without the publisher's name: for the lists of pages, the sitemap's filter and the tests. */
export const mentionsLegales: PageDeTexte = mentionsLegalesAvec(null);

/**
 * The site map (RGAA 4.1.2, criterion 12.1; MEGA C3, G.3): with the main menu, the second way to every page. The search
 * of the Atlas finds the domains, not the pages: a map, linked from the footer of every page, finds the pages.
 */
export const planDuSite: PageDeTexte = soignee({
  chemin: "/plan-du-site",
  court: "Plan du site",
  titre: "Plan du site",
  description:
    "Toutes les pages de Sovermap : les données (l’Atlas, les ministères, les exploitants, les territoires, les démarches, le journal), la méthode et le site.",
  chapo: "Toutes les pages de Sovermap, par rubrique.",
  sections: [
    {
      titre: "Les données",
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
            [{ lien: "Le journal", vers: "/journal" }, " des changements confirmés, jour par jour."],
            [{ lien: "Qualité et fraîcheur", vers: "/qualite" }, " de la collecte du jour."],
            [
              { lien: "Les données ouvertes", vers: "/donnees" },
              " : les fichiers du jour, leurs licences et leurs sommes de contrôle.",
            ],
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
            [{ lien: "Les sources", vers: "/sources" }, ", leurs licences et leurs limites."],
            [
              { lien: "Questions fréquentes", vers: "/questions-frequentes" },
              " : qui héberge les sites de l’État, en chiffres du jour.",
            ],
            [{ lien: "Pourquoi ça compte", vers: "/pourquoi-ca-compte" }, "."],
            [{ lien: "Le glossaire", vers: "/glossaire" }, "."],
            [{ lien: "Citer Sovermap", vers: "/citer" }, " : la référence à écrire, avec la date."],
            [{ lien: "Sovermap passé à sa propre radiographie", vers: "/radiographie-de-sovermap" }, "."],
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
            [{ lien: "Accessibilité", vers: "/accessibilite" }, "."],
            [{ lien: "Confidentialité", vers: "/confidentialite" }, "."],
            [{ lien: "Crédits", vers: "/credits" }, "."],
            [{ lien: "Mentions légales", vers: "/mentions-legales" }, "."],
          ],
        },
      ],
    },
  ],
  sources: [["Les pages du site, et le critère 12.1 du RGAA 4.1.2 (DINUM) : un menu et un plan du site."]],
  revision: REVISION_G,
  ia: false,
});

/**
 * The frequently asked questions (chantier 4, G.2): the questions people ask about who hosts the State's websites, each
 * answered in a few sentences, with the day's figure when one answers it (a « donnee » segment, read from the data when
 * the page is rendered: never written by hand) and the page that shows it. The AI's line goes under its title
 * (docs/juridique.md, § 2.6): it informs the public on the administration. The list of its questions is its first
 * section, each question a section of its own with an anchor.
 */
const QUESTIONS: readonly { ancre: string; question: string; blocs: readonly Bloc[] }[] = [
  {
    ancre: "qui-heberge",
    question: "Qui héberge les sites de l’État français ?",
    blocs: [
      {
        paragraphe: [
          "Cela dépend du site. Chaque site public français est servi par une société ou un organisme public, un hébergeur ou un réseau de diffusion (CDN) placé devant lui, qui n’est pas le même d’un site à l’autre. Sovermap cherche chaque jour qui sert chaque site mesuré, par le DNS seulement, et n’écrit que ce que ses sources établissent : « confirmé » quand deux sources indépendantes concordent, « probable » quand une seule le dit, « non déterminé » sinon.",
        ],
      },
      {
        paragraphe: [
          "Le ",
          { donnee: "jour" },
          ", le chiffre du jour porte sur ",
          { donnee: "domaines" },
          `${NBSP}domaines du périmètre « État ». `,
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
          `${NBSP}domaines du périmètre « État » sont servis par au moins une société qui a son siège, ou dont la maison mère a le sien, hors de l’Union européenne, chaque étape étant établie par deux sources indépendantes (« confirmé »). `,
          { donnee: "probable" },
          " de plus le sont à un niveau « probable » (une seule source, cohérente) ; pour ",
          { donnee: "nonDetermine" },
          ", la mesure ne permet pas de conclure (« non déterminé »).",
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
          " des domaines du chiffre du jour, la mesure ne permet pas de conclure. Cela ne dit rien du site lui-même : c’est une limite de ce qu’on peut établir de l’extérieur. Les autres mots de la mesure sont dans le ",
          { lien: "glossaire", vers: "/glossaire" },
          ".",
        ],
      },
    ],
  },
  {
    ancre: "cloud-act",
    question: "Que dit le CLOUD Act des sites publics servis par une société des États-Unis ?",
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
          `${NBSP}domaines du périmètre « État » sont servis par des exploitants dont le siège retenu est aux États-Unis ; la page des `,
          { lien: "États-Unis", vers: "/pays/etats-unis" },
          " les liste. Les textes, cités et datés, sont dans ",
          { lien: "Pourquoi ça compte", vers: "/pourquoi-ca-compte" },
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
          "La doctrine « Cloud au centre » (règle R9) demande une offre qualifiée SecNumCloud pour les données d’une sensibilité particulière, que Sovermap ne voit pas. Une radiographie a sa couche SecNumCloud : qu’une société ait au moins une offre qualifiée ne veut pas dire que le site qu’elle sert l’utilise, et aujourd’hui, les données publiées ne relient pas la qualification à la société : la couche le dit. Les textes sont dans ",
          { lien: "Pourquoi ça compte", vers: "/pourquoi-ca-compte" },
          ".",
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
          `${NBSP}sociétés et organismes publics servent des domaines mesurés par Sovermap, pas seulement ceux du périmètre « État ». La page `,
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
          { lien: "Pourquoi ça compte", vers: "/pourquoi-ca-compte" },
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
    ancre: "donnees",
    question: "Les données sont-elles libres, et comment les citer ?",
    blocs: [
      {
        paragraphe: [
          "Oui : les données se réutilisent librement (Licence Ouverte 2.0, sauf les noms d’organisations tirés de la base du RIPE, soumis à ses conditions) et le code est sous licence EUPL 1.2. La page ",
          { lien: "Les données", vers: "/donnees" },
          " donne les fichiers du jour en CSV et en JSON, avec leurs sommes de contrôle. La page ",
          { lien: "Citer Sovermap", vers: "/citer" },
          " donne la référence à écrire, pour le site, pour un chiffre et pour les données.",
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
  court: "Questions fréquentes",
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
  ],
  sources: [
    [
      "Les données publiées de Sovermap, état du ",
      { donnee: "jour" },
      " (",
      { lien: "Les données", vers: "/donnees" },
      ").",
    ],
    [
      "La ",
      { lien: "méthode", vers: "/methode" },
      " et le ",
      { lien: "glossaire", vers: "/glossaire" },
      " de Sovermap.",
    ],
    ["Pour les textes de droit : ", { lien: "Pourquoi ça compte", vers: "/pourquoi-ca-compte" }, " et ses sources."],
  ],
  revision: REVISION_G,
  ia: true,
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
            { lien: "Les données", vers: "/donnees" },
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
            "Un chiffre change chaque jour : donnez-le avec sa date et son périmètre. Par exemple : le ",
            { donnee: "jour" },
            ", au moins ",
            { donnee: "auMoins" },
            " des ",
            { donnee: "domaines" },
            `${NBSP}domaines du périmètre « État » sont servis par au moins une société dont le siège, ou celui de sa maison mère, est hors de l’Union européenne (confirmé par deux sources indépendantes).`,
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
      titre: "Pour les assistants et les robots",
      ancre: "robots",
      blocs: [
        {
          paragraphe: [
            "Le fichier ",
            { valeur: "/llms.txt" },
            " résume le site et renvoie aux fichiers complets du jour, qu’il vaut mieux prendre que de lire les pages une à une.",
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
      { lien: "Les données", vers: "/donnees" },
      ".",
    ],
  ],
  revision: REVISION_G,
  ia: false,
});

export const PAGES_DE_TEXTE: readonly PageDeTexte[] = [
  aPropos,
  methode,
  pourquoi,
  questionsFrequentes,
  glossaire,
  sources,
  citer,
  radiographieDeSovermap,
  corrections,
  accessibilite,
  confidentialite,
  credits,
  mentionsLegales,
  planDuSite,
];
