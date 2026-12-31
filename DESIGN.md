# DESIGN.md · Brume geste

**La direction en deux phrases.** Sovermap est un instrument de mesure clair et sobre : un fond gris doux à peine bleuté, un texte anthracite, un seul bleu cobalt pour ce qui sort de l’Union européenne. Sur l’accueil, une planète bleu nuit se lève à droite du texte, derrière lui, entourée d’une seule lueur bleue (jamais d’un contour) ; des fils partent de la France vers les pays des sièges, et le ciel porte les noms ; la page répond à la main qui la guide.

La direction s’appelle **Brume geste**. Cette charte est normative : un écart se corrige, ou s’écrit ici. Les jetons sont dans `app/globals.css`, les outils de mesure dans `scripts/design/` (§ 14).

## 1. Principes

1. **Exact avant tout.** Chaque chiffre a son unité, sa date et son périmètre. Rien n’est inventé ; ce qui est provisoire est étiqueté. Le site décrit, il ne juge pas : jamais « conforme », jamais de rouge d’alarme ni de vert « validé ». Des données en retard se disent en mots, sous un filet épais à l’encre.
2. **Une seule couleur d’accent**, et elle a un sens : « hors de l’Union européenne », partout (fils, nombres, barres, graphiques, verdicts, échelle de la carte des territoires). Un seul signe de la marque la prend : l’arc du logo du titre, quand la page parle d’un fil hors de l’Union (§ 5, « Le logo à gauche du titre »). L’accent ne marque jamais un choix ni une page en cours : ce qui est choisi est à l’encre.
3. **Tout d’un coup.** Une page s’affiche entière. L’accueil se montre en une seule image : la question, le chiffre, la recherche et le globe complet (côtes, fils, noms), écrits dans le HTML servi : aucun script ne les place. La 3D ne remplace l’image fixe qu’au premier changement, sans fondu (§ 5). Jamais un cercle vide, jamais un élément qui arrive après les autres.
4. **Rien d’animé au repos.** Le globe, ses noms et ses traits ne changent pas d’un centième de pixel tant que le lecteur n’y a pas touché, et rien ne se redessine.
5. **Téléphone d’abord**, aussi beau à l’ordinateur.
6. **Mesuré, pas supposé.** Les contrastes, la vitesse et la fluidité se mesurent, sur l’image quand la couleur passe par la 3D.
7. **Le niveau visé** : précis, élégant, épuré, actuel, professionnel. Aucun effet générique, aucun ornement.

## 2. Ce que la charte retient et ce qu’elle refuse

La charte retient un seul thème, clair ; un globe rond et sombre vu d’orbite ; trois polices (§ 6) ; un accent unique ; des traits fins ; une finition faite de filets gravés, de touches et de plaques à peine plus claires que la page ; une page qui répond au pointeur sans rien déplacer. Une dépendance, une mesure et une part se dessinent de la même façon : un trait, un point, un mot.

**Ce que la charte refuse**

| Refusé | Raison |
|---|---|
| Une page sombre, ou un second thème | Trop sombre à lire ; un seul thème, dont chaque contraste est mesuré |
| Un fond gris bleuté très clair (clarté OKLCH de 0,913) | Trop froid et trop clair ; le fond est à 0,887, sa teinte est très atténuée |
| Un globe gris ardoise, un bleu de Prusse, des titres en serif | Un seul bleu et trois polices suffisent (§ 3, § 6) |
| Un cadre autour du globe, un globe posé au milieu des textes | Le globe a la place d’une scène, le texte garde la sienne |
| Un contour, un anneau clair, une orbite, un arc ou des graduations autour du globe, ou le même motif ailleurs | La planète s’arrête sur son bord, puis vient la lueur, et rien d’autre |
| Une carte plane, un schéma de flux ou un globe clair en points à la place du globe | La sphère reste sombre : les fils s’y lisent |
| Des couleurs de 3D sans conversion vers l’écran | Un jeton est la couleur affichée (§ 4) |
| Des plaques autour des noms du globe | Les noms se lisent sur le fond de la page |
| Des anneaux aux pays d’arrivée ou autour de la France | Zoomés sur l’Europe, ils s’empilent en taches blanches |
| Un globe qui se balance seul | Rien d’animé au repos (§ 1) |
| Un panneau latéral pour un pays du globe | Son nom ouvre la page du pays, qui a son adresse |
| Un historique du chiffre sur l’accueil, un curseur du temps | L’accueil serait trop chargé ; le chiffre dans le temps est sur la page Qualité (§ 5) |
| Une pastille, un repère ou une légende pour le siège, dans un tableau | Le siège s’écrit en toutes lettres |
| Un tableau qui défile de côté | Au téléphone, la fiche se plie (§ 5) |
| Une barre du haut en verre, des graduations de décor, des chiffres géants | Des ornements qui ne disent rien |
| Un sommaire sur le côté | Une seule colonne, centrée (§ 9) |
| Une taille de texte qui suit la largeur de l’écran | Une seule échelle, la même partout (§ 3) |

## 3. Jetons

**Une seule source** : le bloc `@theme` de `app/globals.css` (Tailwind CSS v4), avec `--*: initial` (les défauts de Tailwind sont remis à zéro). Son miroir en JavaScript, pour le globe : `lib/design/tokens.ts` ; `tests/design.test.ts` vérifie qu’ils concordent. `lint:design` refuse toute couleur brute ailleurs.

| Jeton | Valeur | Rôle |
|---|---|---|
| `--color-fond` | `#D7DADD` (OKLCH L 0,887, C 0,005, h 248°) | Fond de page, uni ; ni beige ni violacé |
| `--color-surface` | `#DEE0E2` | Panneaux, bulles |
| `--color-surface-2` | `#CED1D4` | Surfaces en retrait, ligne choisie |
| `--color-encre` | `#20252C` | Texte, et ce qui est choisi (jamais noir pur) |
| `--color-discret` | `#4D555D` | Texte secondaire |
| `--color-accent` | `#1F45B0` | L’accent unique, cobalt profond |
| `--color-sur-accent` | `#EEF2F6` | Texte sur l’accent |
| `--color-trait`, `--color-trait-fort` | encre à 14 % et 32 % | Traits fins |
| `--color-controle` | `#4D555D` | Bordure des contrôles |
| `--color-plaque`, `--color-touche`, `--color-champ` | `#E0E2E4`, `#E7E9EB`, `#E2E4E7` : le gris de la page avec 22, 40 et 28 % de blanc | Une plaque, une touche, un champ (§ 4) : chacun à peine plus clair que la page, jamais un blanc pur |
| `--color-gravure` | blanc à 58 % | La ligne claire d’un filet gravé (§ 4) |
| `--color-survol` | encre à 5 % | La teinte d’une rangée, d’un lien ou d’un menu sous le pointeur |
| `--color-reflet`, `--color-lueur` | blanc à 70 %, blanc à 62 % | Le bord éclairé d’une plaque ou d’une touche ; la lumière du pointeur, rendue à 0,36 de sa force (§ 7). Toujours du blanc, jamais teinté |
| `--color-ombre` | encre à 12 % | Les seules ombres (ci-dessous) |
| `JETONS.terre` (`lib/design/tokens.ts`) | Quatre nuances par matière, de la lumière à l’ombre : mer `#1D3454` à `#040912`, terres `#3D536E` à `#09111B`, Union européenne `#5F7894` à `#142130`, puis les côtes, les frontières et le liseré des côtes ; fils `#6489FF` (hors de l’Union européenne) et `#E6ECF2` (dedans) ; bord `#4470EA` | Les couleurs du dessin du globe, et de lui seul. L’image fixe et la 3D lisent les mêmes nombres |
| `--color-mer`, `--color-sur-terre`, `--color-accent-sur-terre` | `#0C1624`, `#E4EAF0`, `#A3BDFF` | Le fond moyen de la planète (le liseré des lettres posées sur elle) ; un mot sur la planète ; un nombre hors de l’Union européenne sur la planète |
| `--color-brume` | `#5B728D` | Le milieu de la brume qui termine la planète au téléphone, entre le bleu nuit et la page (§ 8) |
| `--part-0` à `--part-4`, `--hachure` | l’accent mélangé en OKLab à `--color-surface-2` : 12, 30, 47 et 78 %, puis l’accent seul ; un motif de traits fins | L’échelle de la carte des territoires ; un territoire de moins de 20 sites (§ 5) |
| `--color-drapeau-*` | les couleurs des deux drapeaux | Le sélecteur de langue seul (§ 9) ; les seules couleurs hors de la charte |
| `--font-titre`, `--font-texte`, `--font-mono` | § 6 | |
| `--radius-trait` | 2 px | Le rayon de tout ce qui n’est pas touché |
| `--radius-touche`, `--radius-plaque` | 6 px, 8 px | Une touche et un champ ; une plaque et une fiche (§ 4) |

**Ombres** : deux emplois, jamais larges, jamais sur un texte : le filet sous une touche (1 px) et le creux d’un champ (en dedans, 2 px de flou). La lueur du globe est un dégradé (§ 4). Un mot posé sur la planète a un liseré net de la couleur de la mer, sans flou. Aucune ombre n’apparaît ni ne grandit sous le pointeur ou le doigt.

**Contrastes** (WCAG 2.2 ; seuils : 4,5:1 pour un texte, 3:1 pour un contrôle ou un objet graphique ; `npx tsx scripts/design/contrastes.ts`) :

| Sur | Encre | Discret | Accent | Contrôle |
|---|---|---|---|---|
| la page | 10,98 | 5,40 | 5,90 | 5,40 |
| `surface` | 11,65 | 5,72 | 6,26 | 5,72 |
| `surface-2` | 10,05 | 4,94 | | |
| une plaque | 11,87 | 5,83 | 6,37 | |
| une touche | 12,66 | | | 6,22 |
| un champ | 12,10 | 5,94 | | 5,94 |
| une rangée sous le pointeur | 10,05 | 4,94 | 5,40 | |

- Texte sur l’accent : 7,36:1. L’arc à l’accent du logo du titre contre la page : 5,90:1.
- Sur la planète, à la place la plus claire de la mer : fil hors de l’Union 3,93:1, fil dedans 10,56:1, côtes 5,20:1, mots 10,37:1 (6,51:1 sur les terres). Contre leur liseré, un nom est à 14,99:1 et un nombre hors de l’Union à 9,76:1. La mer contre la page : 8,95:1 (pour information).
- Un fil hors de l’Union n’est qu’à 1,43:1 sur les terres de l’Union : le pays et son nombre sont donc écrits, dans les noms, dans la liste sous le globe et dans le tableau.
- Échelle de la carte : `encre` sur les classes 0 à 2, 8,49, 6,50 et 4,94:1 ; `sur-accent` sur les classes 3 et 4, 4,79 et 7,36:1. Entre deux classes voisines, 1,31 à 1,73:1 seulement : la couleur n’est jamais seule (§ 5).

**L’échelle des tailles de texte.** Une seule pour tout le site, en rem fixes, jamais en `vw`, en `clamp()` ni en pourcentage. Chaque niveau a la même taille sur toutes les pages, en français et en anglais, à toute largeur. Le titre d’une page a une taille au téléphone et une à l’ordinateur (dès 62 rem).

| Niveau | Jeton | Taille | Ce que c’est |
|---|---|---|---|
| Titre de la page | `--text-titre`, `--text-titre-long`, `--text-titre-tel`, `--text-titre-long-tel`, `--text-titre-mot-tel` | dès 62 rem : 3,25 rem (52 px) ou 2,375 rem (38 px) ; sous 62 rem : 2 rem (32 px) ou 1,75 rem (28 px) | le `h1` de chaque page, en deux pas (ci-dessous) |
| Titre de section | `--text-2xl` | 1,5 rem (24 px) | le `h2` d’une section, avec son trait court ; le nom d’une famille dans le menu du téléphone ; le chiffre ou le pays d’un cartouche ; les valeurs des jauges et le chiffre du dernier jour |
| Sous-titre | `--text-lg` | 1,125 rem (18 px) | un `h3` : le titre d’une couche, d’un groupe, du panneau de la carte ; le nom d’une entrée de l’accueil, ses deux clés « enjeux » et « méthode », les trois parts sous le globe ; le mot « Sommaire », le terme d’une définition, le nom d’une longue liste ; à l’ordinateur, le nom ou l’adresse d’un cartouche |
| Chapô | `--text-lg` | 1,125 rem (18 px) | le chapô de chaque page, la définition de l’accueil (1 rem sous 62 rem, et sur un écran de moins de 49 rem de haut, pour que le premier écran tienne) |
| Texte courant | `--text-base` | 1 rem (16 px) | les paragraphes, les listes, les réponses, les panneaux, le nom et la valeur d’une ligne ; la barre, le menu et le mot-symbole |
| Texte des tableaux | `--text-base`, `--text-sm` | 1 rem (16 px) et 0,875 rem (14 px) | en 16 px, ce que l’on cherche et ce que l’on compare : le nom (graisse 600), les nombres (graisse 500), à l’ordinateur qui sert et depuis où ; en 14 px, les en-têtes, la seconde ligne grise sous un nom, et au téléphone tout ce qui suit la première ligne |
| Petit texte | `--text-sm` | 0,875 rem (14 px) | les sources, les notes, les légendes, le fil d’Ariane, la date de la collecte, le pied de page, les noms du globe, les boutons ; les étiquettes (capitales espacées, libellés de champ, numéros de couche, repères des graphiques, le mot et les précisions d’une étape du fil ou d’un cartouche) |
| Code | `--text-sm` | 0,875 rem (14 px) | `code`, `pre`, les commandes. Une valeur brute (`.valeur`) prend la taille du texte qui la porte : 16 px dans une phrase ou un relevé, 14 px dans la seconde ligne d’un tableau ou dans une étiquette |

- **Les deux pas d’un titre** dépendent de la nature de la page, jamais de la longueur du nom du jour. Le petit : un titre qui est une question ou un nom officiel (un ministère, un service, une région, un département, un groupement, une commune). Le grand : les autres.
- **Un mot long au téléphone** (`lib/titre.ts`) reste entier. Un nom qui porte un mot de plus de 15 lettres prend le petit pas ; un mot de plus de 20 lettres prend 1,25 rem (20 px). Le petit pas descend à 1,625 rem (26 px) jusqu’à 24 rem de large. Un long nom tient sur trois lignes au plus à l’ordinateur, six à 360 px (`e2e-site/lisibilite.spec.ts`).
- **Les exceptions, et elles seules** : le grand chiffre de l’accueil (`--text-chiffre`, de 32 à 52 px selon l’écran) ; le siège retenu, au bout du fil d’une fiche, à la taille d’un titre du téléphone à l’ordinateur (32 px) et d’un titre de section au téléphone (24 px) ; les étiquettes de la carte (`--text-xs`, 12 px : le crédit, la légende et les médaillons) ; les signes « − » et « + » de la carte à l’ordinateur (`--text-xl`, 20 px). Au téléphone, les trois touches de la carte sont à 16 px.
- **Les contrôles** : `tests/echelle-typo.test.ts` lit la feuille de style ; `e2e-site/echelle.spec.ts` lit la taille calculée de chaque niveau sur chaque famille de pages, dans les deux langues, à 1366, 1920 et 2560 px et au téléphone.

**Le rythme** (jetons `--entre-*` et `--ligne-*`). Une seule échelle d’espaces pour tout le site : **4, 8, 12, 16, 24, 32, 48 et 64 px**. Un seul espace pour chaque voisinage, mesuré de ce que l’œil voit au-dessus (la dernière ligne d’un texte, un trait, un fond) à ce qu’il voit au-dessous.

| Ce qui se suit | Espace |
|---|---|
| Un nom et ce qui le précise ; la première ligne d’une rangée et la seconde ; le nom d’une liste et sa note ; au téléphone, le fil d’Ariane et la date | 4 px |
| Deux lignes d’une liste ; un sous-titre, une étiquette ou un libellé et ce qu’il nomme ; une phrase et la liste à puces qu’elle annonce ; un champ et son aide (`--entre-lignes`) | 8 px |
| Le titre et la ligne qui lui appartient (« Siège retenu hors de l’Union européenne », la traduction d’un nom) | 12 px |
| Deux rangées d’un tableau, d’une liste de faits ou de définitions | 12 px de part et d’autre du filet |
| Le bord d’une fiche et son texte | 24 px à l’ordinateur, 16 px au téléphone |
| Deux blocs d’une section : le titre et le texte, deux paragraphes, le texte et le tableau, le tableau et sa note (`--entre-blocs`) | 16 px |
| Les pièces de la tête : la ligne du haut, le titre, le cartouche, le texte | 24 px à l’ordinateur, 16 px au téléphone |
| Deux parties : deux colonnes, un groupe et le sous-titre du suivant, le chapô et le sommaire, la tête et ce qui la suit sans titre de section (`--entre-parties`) ; un filet, s’il y en a un, est au milieu | 32 px |
| Deux sections ; le haut d’une page et sa première section ; la dernière section et le pied (`--entre-sections`) | 64 px dès 62 rem, 48 px en dessous |

- **Une ligne par taille de texte**, en pixels entiers : 12 sur 16, 14 sur 22, 16 sur 26, 18 sur 28, 24 sur 30. Le titre d’une page : 52 sur 58 et 38 sur 44 à l’ordinateur ; 32 sur 36, 28 sur 34 et 26 sur 32 au téléphone, 20 sur 28 pour un très long mot.
- Une cible de 44 px a une marge que l’on ne voit pas : le bloc la reprend, pour que l’œil rencontre le même espace que près d’un texte.
- Un nom et sa valeur sont sur la même ligne de base. Les nombres d’un tableau sont dans la police du texte, en chiffres de même largeur. La ligne de total est à l’encre, en gras, sous un filet comme les autres.
- **Hors de l’échelle, et là seulement** : ce qui suit la taille du logo, un trait gravé, la marge invisible d’une cible de 44 px, la géométrie d’un dessin (la scène du globe, le cadre de la carte, le fil, les graduations des jours, le chevron d’une liste de choix), la hauteur de la barre du haut. `tests/rythme.test.ts` tient la liste des exceptions.
- **Un voisinage nouveau** garde l’espace commun, 16 px, tant que `scripts/lib/rythme.ts` ne le nomme pas.
- **Les contrôles** : `tests/rythme.test.ts` lit la feuille de style ; `e2e-site/rythme.spec.ts` mesure chaque page des données d’essai, dans les deux langues, à l’ordinateur et au téléphone ; `npx tsx scripts/design/rythme.ts` mesure les pages d’une vraie construction.

## 4. Surfaces et matières

- **La page** : unie, sans dégradé, sans texture, sans verre. Les zones se séparent par l’espace et par des traits fins. La seule lumière de la page est celle du pointeur (§ 7).
- **Un filet est gravé** : un trait sombre d’un pixel (`--color-trait-fort`) et, juste dessous, un trait clair d’un pixel (`--color-gravure`), sans flou. Sous la barre du haut, au-dessus du pied de page, de part et d’autre d’un cartouche, d’un sommaire, d’une liste de définitions et du fil d’une fiche, sous la barre de répartition. Éteint en couleurs forcées.
- **Une plaque** (`--color-plaque`, rayon de 8 px, un trait fin, un bord haut éclairé d’un pixel) porte une couche de la Radiographie, une répartition, la carte des territoires, une clé de l’accueil. Les couches se suivent sans filet entre elles.
- **Une touche** (`--color-touche`, rayon de 6 px, un bord haut éclairé, un filet d’ombre dessous) est un bouton. Sous un pointeur fin elle change de teinte, enfoncée elle prend une pointe d’accent ; elle ne bouge jamais. Un choix entre deux (les deux langues, les deux modes de la Radiographie) est une seule touche en deux moitiés : celle qui est choisie est inversée, à l’encre.
- **Un champ** (`--color-champ`, rayon de 6 px) est creusé d’une ombre en dedans. Au focus, il prend le contour commun (§ 11).
- **Sous le pointeur**, une rangée de tableau, de liste ou de menu prend `--color-survol`.
- **Rayons** : 8, 6 et 2 px, jamais plus. Un rond ne sert qu’aux points (ceux du signe, du fil, des jauges, des jours, d’un niveau de confiance) et au numéro d’une couche.
- **Le globe** : une planète bleu nuit, éclairée d’en haut, un peu à gauche : l’Europe est sa place la plus claire. Quatre matières plates : la mer, les terres, l’Union européenne un ton plus clair, un liseré le long des côtes. Ni relief, ni reflet, ni quadrillage, ni point aux pays d’arrivée ; un point plein pour la France. Au bord, une lumière de cobalt qui reste dans la planète.
- **La lueur du globe** : un dégradé de l’accent, en neuf pas, du bord de la planète (20 %) à 1,42 rayon (rien). **Il n’y a ni contour, ni anneau clair, ni orbite, ni arc, ni graduation autour du globe** : à partir du bord, la page ne s’assombrit jamais de nouveau après s’être éclaircie (`e2e-site/finition.spec.ts`, sept angles, de 4 à 156 px du bord). Dessinée une fois, elle ne change pas au survol. Éteinte en couleurs forcées et en transparence réduite.
- **Les couleurs du dessin** : tout programme graphique rend des couleurs d’écran (sRGB) ; un jeton est donc la couleur affichée. Toute la lumière tient en quelques dégradés ronds posés sur le disque (`components/globe/style.ts`) : l’image fixe (SVG) et la 3D lisent les mêmes nombres.
- **Lumières permises** : l’éclairage du globe, sa lueur, celle du pointeur. Interdits : un fond, un bouton ou un texte en dégradé de couleur, le verre et le flou de fond (`backdrop-filter`).

## 5. Signes propres au site

### Le globe

- **Les fils** vont de la France vers le pays du siège de la maison mère, en faisceaux de brins d’un pixel : plus de domaines, plus de brins. Chaque faisceau est un fuseau, pointu aux deux bouts, presque à plat sur la planète. Le bleu dit « hors de l’Union européenne », le blanc « dedans ». Un fil qui passe derrière la planète s’éteint juste avant l’horizon. Ils sont entiers dès la première image : rien ne se trace.
- **Les noms dans le ciel** : la France et les cinq pays étrangers qui servent le plus de domaines, chacun un lien vers sa page. Pas de plaque : le nom et son nombre sont écrits sur le fond de la page (14 px), au bout d’un trait droit d’un pixel, sombre dans le ciel, clair sur la planète. Les noms sont en éventail, dans l’ordre de leurs pays, les plus hauts au milieu. Le nombre prend l’accent hors de l’Union européenne. « domaines » est écrit une fois, sur le nom qui a la place ; le nom accessible le dit toujours. Une zone sensible de 44 px de haut entoure chaque nom, sans changer ce que l’on voit.
- **La règle des noms est la même pour toutes les données** (`components/globe/noms.ts`). Le serveur essaie les places sur onze écrans de chaque famille. Si une place touche un autre nom, un trait, la phrase ou le bord, il en essaie une autre. Si aucune ne convient, le pays qui sert le moins de domaines cède, et il passe dans la liste sous le globe. Les mêmes noms au téléphone et à l’ordinateur. Testé sur des données inventées et sur 24 fenêtres (`tests/globe-noms.test.ts`), et dans le navigateur à douze tailles (`e2e-site/globe-noms.spec.ts`).
- **La phrase qui dit comment lire les fils** est au-dessus des noms à l’ordinateur, sous la planète au téléphone. Dès 80 rem, chacune de ses deux phrases a sa ligne. Quand la planète zoomée passe dessous, ses lettres deviennent claires, et elles seules.
- **Les lettres** : les mots posés sur la scène ont chacun leur couche (`will-change`). Sans elle, un écran ordinaire redessinerait leurs bords en gris à l’arrivée de la 3D (`e2e-site/globe-sans-saut.spec.ts`).
- **Quand le globe tourne**, les noms ne bougent pas : seul le pied de leur trait suit leur pays. Un trait s’efface quand son pays sort de la vue, ou quand il passerait dans un nom.
- **Quand le globe est zoomé**, un nom du ciel cède la place à la planète, et les pays s’écrivent sur elle, à côté de leur point, les plus grands d’abord, jamais un nom sur un autre. Les fils s’arrêtent autour du nom, et un liseré net de la couleur de la mer détache les lettres des côtes.
- **L’image fixe** (`components/globe/affiche.ts`) est un SVG écrit par le serveur avec la caméra, les formes et les couleurs de la 3D. La 3D prête, elle reste à l’écran jusqu’au premier changement : rien ne se voit à l’arrivée. Au premier geste, le globe vivant prend sa place, calé comme elle sur les pixels de l’écran. Elle est masquée aux lecteurs d’écran : le tableau des pays est l’équivalent en texte. Elle reste sans script, sans WebGL 2, avec l’économie de données, sur un appareil modeste (deux cœurs ou moins, 2 Go ou moins), ou quand la 3D échoue ; une phrase prend alors la place des touches, sans rien déplacer.
- **Une terre coupée par l’horizon** est fermée le long de l’horizon dans le sens de son anneau, jamais par le chemin le plus court (`tests/globe-affiche.test.ts`).
- **Le zoom** : « + » et « − », au bouton ou au clavier, et le pincement, jusqu’à 2,1 fois. La molette et le double clic ne zooment jamais : la molette fait défiler la page, partout. À l’ordinateur, la planète grandit depuis son bord gauche : elle ne passe jamais sous le texte. « Recentrer » ramène la vue de repos en 1,1 s.
- **Au téléphone**, un pouce en travers tourne le globe, de bas en haut il fait défiler la page, deux doigts zooment (`touch-action: pan-y`, `e2e-site/globe-pouce.spec.ts`) ; aucun mode à activer. Un toucher à moins de 24 px du bord de l’écran est celui du système (le geste « retour »).
- **Le clic** : un clic sur un pays (son nom, son point, son fil, sa terre) ouvre sa page, sans attendre. Au survol, le nom du pays se souligne ; un pays sans nom écrit se dit dans une bulle.
- **Au clavier** : flèches, « + », « − », « Début » ; chaque nom que l’on voit est un lien (Tab, Entrée), et aucun autre ne prend le focus.
- **La vue gardée** : d’une langue à l’autre et au retour d’une page, la vue se garde sans cookie ni stockage (`lib/etat-page.ts`, `components/globe/reprise.ts`, `e2e-site/globe.spec.ts`, `e2e-site/site.spec.ts`). Deux porteurs : l’entrée de l’historique, avec une petite image du globe, et le fragment du lien de langue (`#e=…`), jamais envoyé au serveur, lu une fois puis retiré de l’adresse. Tout est vérifié à l’arrivée : la vue dans ses bornes ; l’image, jamais prise d’un fragment, ses octets contrôlés (PNG ou JPEG), montrée par une adresse `blob:`. Elle s’efface dès que la 3D a dessiné : jamais deux globes.

### La carte des territoires

- **Le dessin** : la carte de France du fond de l’IGN (`lib/carte/fond-de-carte.json`, son attribution sous la carte), écrite par le serveur en SVG et **colorée sans script** par la part des sites d’un territoire dont le siège retenu est hors de l’Union européenne. Les départements gardent leur couleur à toutes les échelles ; un choix ne repeint rien, il se marque d’un contour à l’encre. Les contours entre les formes sont dans la couleur du fond. Zoomée, la carte va jusqu’au bord de son cadre, à toute hauteur de fenêtre (`tests/carte-bord.test.ts`).
- **Les médaillons** : la France métropolitaine (sa silhouette), puis les cinq départements d’outre-mer, six touches sur une seule ligne, centrée sous la carte. Un territoire d’outre-mer choisi s’affiche en grand à la place de la carte de France, dans la même boîte, sans que rien ne bouge ; celui de la métropole ramène la France entière. Au téléphone, chaque médaillon a de 36 à 44 px de côté (42 px à 360 px) et 4 px le séparent du suivant ; son nom est dans la touche pour un lecteur d’écran, dans la bulle au toucher et dans le titre du panneau.
- **Choisir et descendre** : à la souris, le premier clic choisit le département, à toutes les échelles et sans attendre, et le survol le nomme ; les régions sont dans la liste du panneau. Au doigt, un appui choisit la région à l’échelle de départ, le département dès que la carte est zoomée. La bulle dit ce que le geste choisirait. Descendre est un bouton du panneau : la région (la carte se cadre dessus), le département (ses communes, et la répartition de ses sites en barre et en mots), puis sa page. Le fil « France › Région › Département » remonte. Le même composant ouvre les pages d’une région et d’un département, déjà cadré.
- **La bulle** au survol tient sur une ligne (« Normandie : 1 249 sites, 19,8 % hors UE »). Elle se ferme au choix, ne revient pas sur le territoire que le panneau montre déjà, et se tient au-dessus des médaillons, jamais sur eux. Sous un doigt, elle tient sur deux lignes courtes (le nom, puis ses chiffres) et se pose à côté du territoire choisi. Elle ne le couvre que s’il remplit le cadre.
- **La carte ne piège jamais le défilement.** La molette fait défiler la page, jamais la carte ; à la souris, on zoome par « + » et « − » et on déplace en glissant ; un double clic ne zoome pas. Au téléphone, à l’échelle de départ, un doigt fait défiler la page et deux doigts sont à la carte ; une fois la carte zoomée, un doigt la déplace aussi. Un double toucher ne zoome pas.
- **Les touches** « − », « + » et « Recentrer » sont centrées sous la carte. « Recentrer » est pâle quand il n’a rien à faire, jamais caché. Au téléphone, elles ont 34 px de haut et une zone du doigt de 44 px au moins.
- **Le panneau** porte les mêmes gestes en boutons : c’est le chemin au clavier (les formes ne sont pas des arrêts de tabulation). Il a le fil, les liens des communes et la recherche d’une commune, dans un index chargé entier et cherché dans le navigateur : taper n’envoie rien. À l’ordinateur, il a la hauteur de la carte et sa liste défile dedans ; la recherche est avant la liste, pour se voir sans défiler.
- **L’index des communes** se charge 1,5 s après l’affichage de la carte (jamais avec l’économie de données), ou dès qu’un département est ouvert : le choix attend alors l’index, et le panneau s’affiche d’un coup. S’il ne se charge pas, le panneau le dit et propose de réessayer. Tant que les parts ne sont pas publiées, la carte reste dessinée, sans couleur, avec le nombre de sites et une ligne qui le dit.
- **La légende** est une seule échelle : les cinq classes se touchent, et chaque borne (0, 5 %, 10 %, 15 %, 20 % ou plus) est écrite sous le joint qu’elle nomme. Un lecteur d’écran entend chaque classe en entier. Les hachures ont leur propre ligne.
- **La liste du panneau** : le nombre de sites et la part ont chacun leur colonne, alignée à droite. Le trait sous un nom est sa part, à l’accent, sur une échelle qui part de zéro, écrite au-dessus de la liste (14 px) et la même pour toutes les régions et tous les départements. Les territoires restent dans l’ordre des noms, jamais par part.
- **Une liste qui continue** le dit : une ombre au bas du panneau, qui part avec la dernière ligne. Dès 80 rem, la barre de défilement est dans la marge, et les chiffres finissent au bord droit de la page.
- **Ce que dit le chiffre** : la part des sites, avec une décimale, dont le siège retenu est hors de l’Union européenne, **confirmé ou probable**. Le chiffre-titre de l’accueil ne compte que le confirmé : la page le dit en une phrase. Les sites au siège non déterminé, ou qui ne répondent pas, comptent dans le total, jamais dans la part. Un territoire de moins de 20 sites est hachuré, sans part ni trait (« — ») : un seul site la ferait bouger de plusieurs points. La règle du calcul est dans `docs/methode.md`.
- **L’accent en échelle** : la carte mesure « hors de l’Union européenne », le sens même de l’accent (§ 1). Cinq classes : moins de 5 %, de 5 à 10, de 10 à 15, de 15 à 20, 20 % ou plus. Deux classes voisines se distinguent peu (§ 3) : **la couleur n’est jamais seule**, chaque classe est écrite dans la légende, et le chiffre de chaque territoire dans la bulle, la liste du panneau et les tableaux.
- **L’état gardé** : le choix et la vue se gardent comme ceux du globe. L’équivalent en texte : le tableau des régions, celui des départements, la liste du panneau et « Comment lire cette carte ». Le tout est tenu par `e2e-site/territoires.spec.ts`.

### Le fil d’une fiche

- **Le fil** (`components/radiographie/Chaine.tsx`, ses étapes : `lib/donnees/fil.ts`) : une ligne du site au siège retenu, un point par étape : le site, l’exploitant, la maison mère, le siège. À l’ordinateur il est couché, au téléphone il est debout ; à plusieurs exploitants il se divise, une branche pour chacun.
- **Plein ou creux** : un fait confirmé a un point plein et un trait plein ; un fait probable, un point creux et des tirets. Le mot est toujours écrit dessous.
- **Le niveau du siège** : à un seul exploitant, c’est celui du résultat (« résultat confirmé »). À plusieurs, chaque branche dit celui du siège qu’elle montre : le siège d’une maison mère donnée par une seule source est probable, même quand celui de l’exploitant, déjà hors de l’Union, suffit à confirmer le résultat. La phrase sous le dessin nomme alors l’exploitant qui fait la preuve.
- **La porte** : un trait en travers, « hors de l’Union », à l’endroit où le fil quitte l’Union européenne. Après elle le fil est à l’accent. Une seule porte par branche. Un résultat non déterminé ne prend jamais l’accent, sauf si l’exploitant a lui-même son siège hors de l’Union : où que soit sa maison mère, le siège retenu est alors dehors.
- **L’arrêt** : là où rien n’est connu, le fil s’arrête à mi-chemin, et un mot dit pourquoi. Une étape qui ne porte personne (« aucune », « non trouvée ») n’a pas de point : le fil passe.
- **Le siège retenu** est le mot le plus grand, au même endroit d’une fiche à l’autre.
- **Sa place** : sur la fiche d’un site, il est entre deux filets gravés, sous la tête de la page ; le texte dessous ne dit que ce que le dessin ne dit pas. Sur la page d’une société (« Qui possède qui »), il est plus fin et ne dit aucun niveau : la page donne les sources.
- **Pour qui écoute**, c’est une liste ordonnée : les mêmes étapes dans le même ordre. Ni script, ni image. Tenu par `tests/fil.test.ts` et `e2e-site/fil.spec.ts`.
- **Les couches** de la Radiographie : des plaques numérotées (§ 4), sur toute la largeur, chacune avec sa source et sa date à droite. **Le niveau de confiance est dit une fois, au bout du titre**, avec le point plein ou creux du fil. Les couches de l’exploitant et de la maison mère, qui ont une ligne par société, ne le répètent sous chaque ligne que si les niveaux diffèrent. Le numéro est dans un anneau.

### Les tableaux et les listes

- **La fiche** (`components/texte/Fiche.tsx`) : tous les tableaux et toutes les listes de faits du site ont le même panneau : un filet (`--color-trait-fort`), un rayon de 8 px, un fond à mi-chemin entre la page et une plaque, sans ombre. Un filet fin sépare deux rangées, un trait d’encre passe sous les en-têtes. La rangée sous le pointeur se teinte ; rien n’y change de place.
- **La première ligne d’une rangée** porte ce que l’on cherche et ce que l’on compare : le nom à gauche, ses nombres à droite, au milieu qui sert et depuis où. **La seconde ligne**, grise, sous le nom, porte le reste (l’adresse et le secteur d’une démarche, la maison mère d’une société).
- **Le siège s’écrit en toutes lettres** : « France » seul, sinon le pays et sa zone (« Pays-Bas · dans l’Union », « États-Unis · hors de l’Union »), « inconnu » en gris. Où la page ne connaît que la zone, elle dit la zone (« reste de l’Union »). Aucune pastille, aucun repère, aucune légende. L’accent accompagne les mots « hors de l’Union », jamais seul. Les mots viennent de `lib/i18n/sieges.ts`.
- **Une valeur absente se dit en mots**, en gris (« non publié », « aucune société ») ; un zéro est gris.
- **Un lien a son soulignement**, et rien d’autre. Le lien d’un nom prend toute la rangée (44 px au moins). Dans le nom d’un ministère, seuls les mots qui le distinguent sont à l’encre et soulignés ; « Ministère de » et la suite du nom restent gris.
- **Au téléphone, la fiche se plie** : le nom et son nombre sur la première ligne, puis une ligne par fait, chaque mot dans une même colonne à gauche de sa valeur. Le nom d’un ministère s’arrête à sa première virgule, et les nombres nuls ne s’écrivent pas : ils sont sur la page du ministère.
- **C’est un vrai tableau** pour qui écoute : les rôles sont écrits (`table`, `rowgroup`, `row`, `columnheader`, `rowheader`, `cell`), l’ordre du code est celui de la lecture, et le nom de la liste nomme le tableau (`e2e-site/fiche.spec.ts`).
- **Les largeurs des colonnes sont fixes** : ni le tri ni la recherche n’en change une.
- **Les fichiers du jour** (page Données) : une fiche à deux colonnes, « Contenu » et « Télécharger », les mêmes à toute largeur. À gauche, un nom court et, dessous, en gris, ce que le fichier contient vraiment ; à droite, une touche par format (« CSV », « JSON », « SHA-256 », « TAR.GZ »), 44 px de haut, au milieu de la rangée ; sous 360 px, l’une au-dessus de l’autre. Le nom entier du fichier est lu à voix haute après le format (`tests/page-donnees.test.ts`, `e2e-site/fiche.spec.ts`).
- **Les noms et leurs valeurs** (`components/texte/Paires.tsx`) prennent le même panneau, sur ses deux moitiés à l’ordinateur, un filet entre les deux : le nom à gauche, la valeur à droite.
- **Les groupes** (`.groupes` : les sites d’un ministère par exploitant) prennent le même panneau : le nom de l’exploitant (18 px), son nombre de sites, son siège en mots, puis les adresses en colonnes.
- **Les outils d’une longue liste** : le champ de recherche et, à sa droite, les clés du tri, jointes. La clé choisie a un trait d’encre de 2 px dessous ; sa graisse ne change pas.
- **Qui sert les sites d’un ministère** : une phrase de lecture, puis une fiche triée des exploitants (nom, siège retenu, sites, part), dix lignes au plus et une ligne pour les autres.

### Les mesures de la page Qualité

- **Le chiffre dans le temps** : une section de la page Qualité, jamais de l’accueil. **Une barre fine par jour comparable**, un point à son sommet, à pas égaux, toutes sur une même échelle **qui part de zéro**, avec ses graduations à gauche et ses dates dessous. Le chiffre du dernier jour est écrit à côté du dessin, à l’accent : c’est la part hors de l’Union. Le point rétrécit avec le pas, pour que soixante jours ne se touchent pas au téléphone ; une fenêtre de 60 jours au plus.
- **Un cran** à la hauteur de la veille marque un jour où les preuves ont fait bouger le chiffre ; ses mots sont à côté (« des preuves de plus ce jour-là ») : sans les mots, pas de cran. Il se lit sur les jours montrés : si l’écart entre eux vient surtout des règles, il n’est pas dessiné.
- **Un jour absent** laisse sa place vide : ni hachure, ni marque, ni ligne qui le traverse, jamais rempli.
- **Seuls les jours mesurés avec les mêmes règles** se comparent : un changement de méthode, de référentiels ou de sources ouvre une nouvelle série. Une phrase le dit, avec la méthode du fichier publié ; une autre dit les jours recalculés. Avec un seul jour comparable, la section montre ce seul chiffre et le dit.
- **Le texte équivalent** : le chiffre écrit et la liste de toutes les valeurs, cachée à l’écran, lue à voix haute. Tout est rendu par le serveur, sans script. `lib/donnees/historique.ts`, `lib/donnees/historique-barres.ts`, `components/historique/Barres.tsx`.
- **Les jauges** : une par limite publiée, sur toute la largeur. Un trait fin va de zéro au double de la limite ; la limite est le repère du milieu ; la mesure est le trait épais et son point. La valeur, la limite et le verdict (« dans la limite », « au-delà de la limite ») sont écrits : le dessin n’est jamais seul (`components/qualite/Reglettes.tsx`).

### Le logo

- **Le dessin** : un cercle, un arc qui le traverse dans sa moitié haute (une demi-ellipse, comme une orbite autour du globe) et deux points pleins là où l’arc touche le cercle : « le fil » entre deux pays. Un seul trait, une seule couleur à la fois, celle du texte à côté (`currentColor`), sauf l’arc du titre d’une page qui parle d’un fil hors de l’Union.
- **Sa géométrie** (`lib/design/logo.ts`), pour un cercle de rayon 1 : trait 0,0735 ; points de rayon 0,0865, à 12,65° au-dessus du diamètre horizontal ; sommet de l’arc à 0,616 ; demi-hauteur de l’arc 0,6451. **L’icône d’onglet** épaissit ses traits (0,16), grossit ses points (0,28) et abaisse son arc (sommet à 0,52), pour que les points et le vide sous l’anneau se voient à 16 px ; elle passe au clair (`--color-fond`) sur un onglet sombre.
- **Les fichiers** : `public/icon.svg`, `public/icon-96.png` (les moteurs de recherche ne lisent pas le SVG), `public/apple-touch-icon.png` (180 × 180) et `public/partage.png` (1200 × 630), tirés du code par `scripts/design/icones.ts` ; les images de partage des pages, par `scripts/design/partage.ts`.
- **Le logo dans la page** : un seul composant, `components/coque/Logo.tsx`, écrit dans le HTML avec sa largeur et sa hauteur, en `aria-hidden` : ni image, ni requête, ni script. Sous 40 px, la forme d’onglet ; à partir de 40 px, le dessin fidèle, dont les points disparaîtraient plus petits. Sa place : à gauche du mot SOVERMAP dans l’en-tête (26 px) et dans le pied (22 px), et à gauche de chaque titre.
- **Le logo à gauche du titre** : le même, à la même taille, à la même place et au même écart, sur **chaque** page, dans les deux langues, à l’ordinateur comme au téléphone. Dans sa forme d’onglet, à **0,8 em** du titre (42 px pour un titre de 52 px), centré sur la première ligne, à **0,4 em** du texte.
  - **Un seul composant**, `components/coque/TitrePage.tsx`, écrit tous les titres ; `tests/titre-page.test.ts` refuse tout autre `h1`, sauf l’étiquette de l’accueil.
  - **Un titre sur deux lignes** : à l’ordinateur, la seconde repart sous le texte, jamais sous le logo. Au téléphone, un titre du petit pas a son logo dans le texte : ses lignes prennent toute la largeur.
  - **L’accueil** : le titre que l’œil lit est le chiffre (« au moins X % »), avec le logo à sa gauche ; le `h1` de la page est l’étiquette qui le précède.
  - **L’arc passe à l’accent** quand la page parle d’un fil hors de l’Union : l’accueil, la page d’un pays hors de l’Union, la fiche d’une société dont le siège retenu est hors de l’Union, la Radiographie d’un site servi par une telle société. Seulement l’arc, jamais le cercle ni les points ; et jamais seul : la page le redit en mots, sous le titre (« Siège retenu hors de l’Union européenne », « Exploitant ou maison mère hors de l’Union européenne ») ou, sur l’accueil, dans la définition du chiffre. L’arc contre l’anneau du même signe n’est qu’à 1,86:1, d’où le mot.
  - **Ce qu’il ne dit pas** : que ce fil est certain. Le niveau (confirmé, probable) est écrit à côté.
  - **Où l’accent n’est jamais** : le signe de l’en-tête et du pied, les icônes, les images de partage, toute page qui ne parle pas d’un fil hors de l’Union, un fond sombre (l’accent n’y est qu’à 1,94:1), et le signe pour autre chose qu’un fil (une alerte, une vérification, un état).
  - **La preuve** : `e2e-site/logo.spec.ts` lit toutes les pages du site et rougit si un titre n’a pas exactement un logo, ou si sa taille, sa place ou son écart diffère d’une page à l’autre.

### Les signes d’action

- Un plus qui devient un moins pour ce qui s’ouvre sur place, une flèche pour une autre page, un chevron pour un panneau, une flèche vers le bas sur un trait pour un fichier à télécharger. Dessinés pour le site, du même trait. Ce qui s’ouvre ou mène ailleurs se reconnaît au repos, sans survol.
- La flèche est un seul dessin (`components/atlas/Fleche.tsx`) : un SVG en ligne, trait de 1,5 px, pointe à angle droit centrée sur sa tige, en `currentColor`, décoratif. La même sur les deux clés de l’accueil et sur la liste Explorer.
- « Comment lire ce globe » et « Comment lire cette carte » s’ouvrent en bulle au-dessus de la page et ne déplacent rien ; leur bouton garde sa taille (`e2e-site/globe-lire.spec.ts`).

## 6. Typographie

| Famille | Graisses | Rôle | Licence |
|---|---|---|---|
| Chakra Petch | 500, 600 | Mot-symbole, titres, grands chiffres | SIL OFL 1.1 |
| Manrope (variable) | 200 à 800 | Texte, étiquettes, contrôles | SIL OFL 1.1 |
| IBM Plex Mono | 400, 500 | Valeurs brutes seulement : noms de domaines et de serveurs, adresses, préfixes, numéros d’AS, fichiers et commandes ; jamais un nombre d’un tableau ni une phrase | SIL OFL 1.1 |

- **Les fichiers** sont dans `app/fonts/` (sous-ensembles latin et latin-ext, déclarés sous un même nom : `app/fonts.ts`), servis par `next/font/local`, jamais téléchargés chez un tiers ; les licences dans `public/licenses/`. Le sous-ensemble latin a tous les signes du français : « » À Ç É Œ œ ’ et l’espace insécable. L’espace fine des nombres (U+202F), absente de Manrope, y prend la largeur de l’espace de la police : le seul changement du fichier, que sa licence permet.
- **Chaque mot dans sa police, toujours** : la page ne se montre que ses polices arrivées, 3 s au plus (`components/design/PageEntiere.tsx`). `font-display: block` pour toutes, les moitiés latines préchargées ; jamais `optional`, qui garde l’écriture de secours pour toute la visite dès qu’une police tarde. Gardé par `e2e-site/ecritures.spec.ts` et par la comparaison image par image à `main` sur chaque PR (`e2e-site/ecritures-images.spec.ts`) ; un changement voulu s’annonce en écrivant ses pages dans `e2e-site/ecriture-voulue.txt`.
- **Tailles minimales** : 12 px pour tout texte (seulement les étiquettes de la carte) ; 14 px pour tout autre petit texte ; 16 px pour le texte courant (§ 3).
- **Chiffres** de même largeur (`tabular-nums`) dans les tableaux, les compteurs et les valeurs ; chiffres proportionnels dans une phrase. Un nombre ne se sépare jamais de son unité à la ligne (`e2e-site/lisibilite.spec.ts`).
- **Lignes** : titres équilibrés (`text-wrap: balance`), paragraphes sans dernier mot seul (`text-wrap: pretty`).
- **Typographie française** : espace insécable avant « : ; ! ? » et dans les guillemets ; jamais dans une valeur brute, une heure, une adresse, une commande ou un lien. Les capitales espacées seulement pour la question de l’accueil et les libellés de trois mots au plus. **Typographie anglaise** : aucune espace avant ces signes, et des guillemets anglais.
- **Coupures** : jamais au milieu d’un mot. Une adresse IP, un préfixe, une date, une heure, un numéro d’AS ou de LEI passent entiers à la ligne. Seuls un nom de domaine ou une adresse web trop longs se coupent, après un point ou une barre oblique, jamais avant la dernière terminaison (« .fr » n’est jamais seul à la ligne ; une IPv6, après un deux-points). Un nom de site se coupe aussi après un trait d’union, jamais avant sa terminaison : dans un titre, et dans une phrase quand il dépasse 24 caractères. Un petit mot appuyé sur le précédent (« sont-ils », « jour-là ») ne s’en sépare pas. Un nom composé (États-Unis, Royaume-Uni) ne se coupe jamais. Un appel de note est collé à son mot. Un « · » ne commence jamais une ligne. Codé dans `components/texte/`, testé par `tests/design.test.ts`.
- **Texte justifié** : tout bloc de texte se justifie, à toute largeur, téléphone compris : les paragraphes, les textes de tête, les listes à longues phrases, les notes, les sources, les légendes et la colonne de texte de l’accueil. Leurs mots se coupent en fin de ligne dans la langue de la page (`hyphens: auto`) ; la dernière ligne reste à gauche.
  - Jamais : les titres, les tableaux, les boutons, les étiquettes, les chiffres, le code, les adresses, la référence « À citer » ni les lignes seules. Une valeur, un nom composé ou une adresse ne se coupe jamais (`.valeur`, `.nb`, `code`).
  - La césure : à l’ordinateur, un mot de sept lettres au moins, trois avant et trois après ; au téléphone (40 rem au plus), cinq lettres, deux avant et trois après (`--cesure`). Mesuré dans Firefox le 26/12/2026 : les lignes dont un espace dépasse trois fois le normal sont 7 % à 360 px, 4 % à 390 px, 3 % à 432 px, presque toutes à côté d’une adresse ou d’un nom qui ne se coupe pas.
  - Une seule règle, dans `app/globals.css` : un nouveau texte entre dans sa liste et dans celle de `e2e-site/lecture.spec.ts`, qui le vérifie sur chaque famille de pages.
- **Dates** : à la française dans les textes (JJ/MM/AAAA) ; le format ISO et l’heure UTC seulement dans les valeurs brutes.
- **Parenthèses** : jamais deux à la suite, jamais l’une dans l’autre ; « Nom · Pays ».
- **Polices interdites** : Inter, Geist, Space Grotesk, toute police de science-fiction de jeu vidéo, et Newsreader, IBM Plex Sans Condensed, Cormorant Garamond, Literata, Schibsted Grotesk, Archivo, Source Sans 3. Une police nouvelle est libre (OFL), hébergée avec le site, et a tous les caractères français et des chiffres de même largeur.

## 7. Mouvement

- **La feuille de style n’a ni transition ni animation** : une couleur change d’un coup. Seul le globe bouge, sous le geste du lecteur ; la carte des territoires aussi, quand on la zoome ou la cadre. Si un mouvement s’ajoute un jour, il n’anime que `transform` et `opacity`.
- **Aucune transition entre les pages** : une page s’affiche entière, d’un seul coup. Au survol de la souris ou au focus du clavier, une page préparée se charge d’avance (`components/design/Prechargement.tsx`), jamais au défilement. Au doigt, rien ne se charge d’avance : la page se demande au toucher, une seule fois, et son code part avec elle (`e2e-site/arrivee.spec.ts`, `e2e-site/poids.spec.ts`).
- **Le geste** (`components/design/Geste.tsx`) : une lumière blanche et douce suit un pointeur fin sur la page (`.geste-lueur`, fixe, derrière tout, 32 vmax de diamètre, à 0,36 de sa force). Une image par mouvement au plus ; elle ne se voit qu’après le premier mouvement du pointeur. **Jamais sur un écran tactile**, **jamais pour qui demande moins d’animations** : ni lumière, ni écoute. Éteinte en couleurs forcées et en transparence réduite.
- **Rien ne bouge au survol, au focus ni à l’appui** : un bouton, un lien, une carte, une ligne, un onglet ou un contrôle change de couleur ou de contraste (bordure, fond, soulignement), jamais de place, de taille, d’ombre ni d’espacement. Le lien d’évitement apparaît à sa place. Le contour de focus reste visible (`e2e-site/immobile.spec.ts`).
- **« Réduire les animations »** (`prefers-reduced-motion`) est respecté partout : le zoom et le recentrage sautent sans glisser.

## 8. L’objet principal : la carte et la Radiographie

- **Une seule scène 3D**, sur l’accueil : `components/globe/Globe.tsx` (la page : image fixe, noms, gestes), `moteur.ts` (les gestes : inertie, zoom, pays visé), `rendu.ts` (le dessin en WebGL 2, sans bibliothèque), `vue.ts` (la caméra en nombres, la même pour le serveur et le navigateur), `terres.ts` et `fils.ts` (les formes), `style.ts` (les couleurs), `noms.ts` (la place des noms, au serveur), `etiquettes.ts` (les noms par-dessus la 3D).
  - **Sa place** est dans la feuille de style (`.scene`) : la 3D la mesure, elle ne la recalcule pas. `cadre.ts` en garde la copie du serveur, et `tests/globe-vue.test.ts` les compare.
  - **Son départ** : quand la page est chargée, sa première image à l’écran et le navigateur libre. Rien ne se dessine quand rien ne change, ni quand l’onglet est caché.
  - **Sa finesse** : une densité de pixels de 2 au plus à l’ordinateur, de 3 au téléphone. À l’ordinateur, la toile commence au bord gauche de la planète. La qualité des mouvements suit les images par seconde ; l’image qui reste est toujours la plus nette.
  - **Sa carte** (`public/globe/carte.json`, écrite par `scripts/contours.ts`) se demande au chargement, à la priorité la plus basse, et se vérifie à l’arrivée : un fichier absent ou mal formé laisse l’image fixe.
- **Interaction** : § 5. Le tableau des pays est l’équivalent en texte.
- **Honnêteté** : la carte montre les pays des sièges, pas l’emplacement des serveurs, et elle l’écrit.
- **Premier écran de l’accueil, à l’ordinateur** (dès 62 rem) : la scène a toute la largeur de la fenêtre et la hauteur que l’en-tête laisse, derrière le texte. À gauche, une colonne de 30 rem : la question, le chiffre, sa définition, les parts voisines, la date, la recherche, les deux clés. À droite, la planète sort de la fenêtre à droite et en bas ; au-dessus, la phrase et les noms ; en bas à droite, sur la planète, « Comment lire ce globe » et les touches. **Tout tient de 1280 × 720 à 2560 × 1440**, un jour où les données sont à l’heure.
- **Au téléphone et sous 62 rem** : la question, le chiffre, sa définition, les noms, la planète, la phrase, les touches ; puis les parts voisines, la date, la recherche et les deux clés. **Une brume termine la planète** (`.scene::after`) : du bleu nuit à la page, par les bleus ardoise de la carte, sans jamais une teinte plus claire que la page ni un gris sale. Elle ne fait qu’éclaircir ce qu’elle couvre, l’image fixe comme la 3D ; en couleurs forcées, un simple masque la remplace. Un écran court montre moins du sud de la planète : à 360 × 732, 412 × 915 et 432 × 800, la phrase et les touches sont dans le premier écran. Le tout est tenu par `e2e-site/finition.spec.ts`, dans les deux langues.
- **Sous le premier écran** : « Les autres pays », en toutes lettres, avec leur nombre, répartis sur toute la largeur ; les trois autres parts du jour, côte à côte entre deux filets, sous un titre qui dit une fois ce qui est compté ; « Explorer », une liste réglée (un nom, une phrase, une flèche ; toute la rangée est le lien) ; le tableau des pays.
- **Le chiffre-titre** se lit « au moins X % », précédé du logo, l’arc à l’accent (§ 5). À côté : la part « probable », celle dont la maison mère n’est pas trouvée, et la part « non déterminé ».
- **La Radiographie** : une seule colonne. Le fil (§ 5), le texte qui l’explique, puis les couches ; le mode Simple ou Expert se choisit sous leur titre. Le mot de chaque étape du fil mène à sa couche. « Pays du siège » donne le pays puis sa catégorie (« États-Unis · hors d’Europe »). Mode Expert : au téléphone, l’étiquette au-dessus de la valeur, en pleine largeur ; jamais de redite.

## 9. Composants

- **La coque** (`components/coque/Coque.tsx`) : lien d’évitement, en-tête avec le signe et le mot-symbole, contenu, pied de page avec « Site indépendant, sans lien avec l’État ».
- **L’en-tête et le pied**, dès 62 rem, vont d’un bord à l’autre de l’écran, avec une marge fixe de 1,5 rem de chaque côté (`--marge-bord`) ; en dessous, celle de la page. Dans l’en-tête, le mot-symbole et les familles à gauche, la recherche et les langues à droite. Dans le pied, sur une rangée, le signe et le mot à gauche, les liens au milieu, « Site indépendant… » à droite ; dès 64 rem, cette ligne reste entière, de 62 à 64 rem elle peut prendre deux rangées. Rien ne touche le bord ni ne déborde de 1280 à 2560 px, avec ou sans barre de défilement (`e2e-site/grille.spec.ts`).
- **La navigation** a **trois familles** : Explorer (Ministères, Sociétés et organismes, Territoires, Démarches en ligne), Comprendre (Méthode, Les enjeux, Questions et glossaire, Radiographie de Sovermap), Données (Données ouvertes, Qualité des données, Journal des changements, Sources et licences, Citer Sovermap). Puis les langues. L’accueil est le mot-symbole. Le pied garde les pages du site lui-même : À propos, Signaler une erreur, Mentions légales, Confidentialité, Plan du site.
- **Le menu dit toujours où l’on est** : la famille de la page lue est soulignée et annoncée (`aria-current`) ; la page elle-même, ou la liste dont elle vient, est la touche inversée. La page d’un territoire marque « Territoires », celle d’un pays « Sociétés et organismes » ; la fiche d’un site, qui vient de toutes les listes, a sa seule famille (`placeDansLeMenu`, `lib/navigation.ts`).
- **Le menu de l’ordinateur** (dès 52 rem, 832 px : la barre française en demande 796) : chaque famille est un menu natif (`<details name>`), l’ouvrir ferme les autres. Ses pages s’ouvrent en une colonne de touches sous son nom, sur une plaque à 8 px sous l’en-tête, qui recouvre la page sans rien déplacer ; l’en-tête garde ses 63 px. Échap ferme et rend le focus au nom de la famille ; un clic ailleurs ferme aussi (`e2e-site/menu-colonne.spec.ts`).
- **Le menu du téléphone** (sous 52 rem) : la loupe et un seul « Menu » (trois barres dessinées ; sous 380 px, le signe seul, son mot restant lu à voix haute). Il ouvre un panneau opaque sur tout l’écran sous l’en-tête, avec son propre défilement, la page bloquée dessous. Dedans : la recherche, les trois familles en touches de 52 px sur deux colonnes, les langues ; l’ordre du clavier est celui du dessin. Il se ferme par son bouton, par Échap et par le geste « retour » ; le focus reste dedans (`e2e-site/menu-telephone.spec.ts`).
- **Les langues** : « FR | EN », une seule touche en deux moitiés, chacune avec son drapeau et son code, le dernier élément de la navigation, au téléphone en bas du panneau. La langue de la page est la moitié inversée ; l’autre est un lien vers la même page dans cette langue (`lang`, `hreflang`), dont le nom lu est « EN English ».
- **La colonne de contenu** : une seule, **centrée sur la page**. Dès 62 rem, toutes les pages prennent **72 rem**, mêmes bords gauche et droit (`e2e-site/grille.spec.ts`, à 1366, 1920 et 2560 px) ; en dessous, une page de texte a une colonne de 42 rem. Aucun sommaire sur le côté.
  - **Un texte** prend toute la colonne à l’ordinateur (dès 62 rem), jusqu’au bord droit des fiches et des tableaux ; jamais deux colonnes de texte côte à côte. La note d’une tête est sous son texte. Sous 62 rem, 48 rem au plus.
  - **Le sommaire** est dans la colonne, sous le texte de la tête, entre deux filets gravés : une liste numérotée simple, sur trois colonnes dès 62 rem ; ni touches, ni cases.
  - **Une liste de définitions** prend toute la colonne, sur une seule colonne : le terme seul sur sa ligne, puis son sens, un filet fin entre deux définitions.
- **La tête d’une page** (`components/coque/TetePage.tsx`, sur toutes les pages sauf l’accueil, la page introuvable et la page d’erreur). Elle part du haut de la page, quelle que soit sa longueur, dans le même ordre pour l’œil et dans le code (`e2e-site/haut-de-page.spec.ts`) :
  - **la ligne du haut** : le fil d’Ariane à gauche, la date de la dernière collecte à droite (sous le fil au téléphone). Le fil finit par la famille de la page dans le menu (« Explorer ») ou par sa nature (« Commune », « Exploitant »). Il ne redit jamais le titre ; le nom de la page y reste pour qui écoute, et dans les données structurées. « Données en retard » s’écrit en mots, à la même place ;
  - **le titre**, avec son logo (§ 5), puis la ligne bleue quand l’arc est à l’accent, ou la ligne qui appartient au titre (la traduction d’un nom, l’avis d’une page traduite) ;
  - **le cartouche** (`components/coque/Cartouche.tsx`) : un à trois faits du jour entre deux filets gravés, sans fond ni ombre, comme le cartouche d’une carte. Chaque case dit un mot en petit, puis la valeur : un chiffre ou un pays en 24 px, un nom en 18 px (16 px au téléphone), une adresse en mono. Le bleu seulement pour un siège hors de l’Union, et la case le dit en mots. Une valeur inconnue se dit en mots. À égalité, aucun premier : la case le dit. Au téléphone, une ligne par fait, le mot à gauche, la valeur à droite. Les ministères, les territoires, les démarches, les sociétés, les pays et la page Qualité en ont un ; les pages de texte, le journal, Comparer et les données n’en ont pas. Sur la fiche d’un site, le fil prend sa place ;
  - **le texte** (18 px, toute la colonne à l’ordinateur) et, dessous, **sa note** (14 px, aussi large) qui dit ce que veulent dire les mots ;
  - **la suite** : le dernier changement, les liens.
- **Rien n’est écrit deux fois, sauf la réponse** : le cartouche (ou le dessin de la chaîne) et la première phrase du texte disent le même fait, exprès. L’un se voit d’un coup d’œil ; l’autre se lit et se cite seule, avec son sujet nommé (`tests/premiere-phrase.test.ts`). C’est une phrase entière ; deux au plus sur la fiche d’un site, quand la maison mère change le siège retenu. Cela vaut pour les fiches : un site, une société, un pays, un ministère, une région, un département, une commune à un seul site. La suite du texte ne redit pas ce fait, et un autre fait du cartouche n’est ni dans le texte, ni dans le fil. Les descriptions des moteurs, les questions fréquentes, `llms.txt` et les images de partage gardent leurs phrases entières (`lib/donnees/ouvertures.ts` pour la page, `lib/donnees/phrases.ts` pour elles).
- **La page introuvable et la page d’erreur** sont statiques, sans date ni fil d’Ariane ; la première commence par son code (404), en étiquette.
- **Le nom d’une longue liste** (18 px) est au-dessus de son tableau, avec sa note : ce que la liste compte et d’où elle vient.
- **Le titre d’une section** : **un trait d’encre court** (2,5 rem sur 2 px) **au-dessus d’un grand titre** (`--text-2xl`, Chakra Petch 600), sur toutes les pages. Aucun filet sous le titre, aucune plaque autour de la section : l’espace sépare (§ 3, « Le rythme »). Une section sans titre n’a ni trait ni cette marge (`e2e-site/sections.spec.ts`).
- **Les listes qui défilent** : 12 px au moins entre la fin du texte et la barre de défilement, à toutes les largeurs, dans Edge et dans Firefox (`e2e-site/lecture.spec.ts`).
- **La page d’un pays** : une vraie page (`/pays/<nom>`, `/en/pays/<nom>`), qu’ouvrent le globe, la liste et le tableau.
- **Comparer deux ministères** (`/ministeres/comparer`) : deux listes de choix, requises, et un bouton, avec les contrôles du site (44 px de haut). Une page par paire, les deux adresses dans l’ordre alphabétique. Le tableau des faits est une fiche à trois colonnes, avec les noms courts en en-tête et « Tous les sites » au pied. Les exploitants des deux ministères sont dans deux panneaux côte à côte à l’ordinateur, l’un sous l’autre au téléphone.
- **La recherche** est unique. Les débuts de mots passent d’abord, puis, dès trois caractères, l’intérieur des mots. Son index se charge entier au premier usage : rien de ce que l’on tape n’est envoyé (`lib/recherche.ts`).
- **Le plan du site** (`/plan-du-site`) liste toutes les pages : avec le menu, le second moyen de les atteindre (RGAA 4.1.2, critère 12.1).
- **Les anciennes adresses** du glossaire et des crédits mènent à leur section par une redirection permanente (`lib/anciennes-adresses.ts`).
- **Aucun squelette, aucun « Chargement »** : un panneau s’affiche entier, d’un coup, et son changement est annoncé aux lecteurs d’écran. `e2e-site/finition.spec.ts` le vérifie sur chaque famille de pages : aucun texte « Chargement », aucune animation au repos, aucun fondu.
- **Le dictionnaire** : tout texte affiché ou lu (accessibilité et métadonnées comprises) vient de `lib/i18n/`, le français dans `lib/i18n/fr.ts`, l’anglais clé pour clé dans `lib/i18n/en.ts`. `lint:design` refuse tout texte écrit dans un composant (`no-hardcoded-text`).
- **Les icônes** : peu nombreuses, dessinées pour le site, du même trait ; aucun jeu d’icônes générique, aucun logo de société. **Les seuls drapeaux** sont ceux du sélecteur de langue, France et Royaume-Uni (`components/coque/Drapeau.tsx`) : en SVG, plus petits que le texte voisin (1,2 em sur 0,8 em), aux couleurs adoucies de moitié (`filter: saturate(0.5)`), un filet autour, centrés sur la ligne du code.

## 10. Parité mobile

- Zones sûres (`env(safe-area-inset-*)`), unités `dvh` et `svh`.
- Cibles tactiles d’au moins 44 px, de haut et de large (`e2e-site/telephone-debord.spec.ts`).
- Rien qui ne marche qu’au survol.
- Aucun défilement horizontal de 360 à 1920 px (`e2e-site/finition.spec.ts`).
- Navigateurs d’essai : Edge, Firefox et WebKit, à l’ordinateur et en émulation de téléphone, y compris à une échelle d’affichage de 150 %. Un vrai iPhone et un vrai téléphone Android complètent l’émulation.

## 11. WCAG 2.2 AA : critère et preuve

| Critère | Preuve |
|---|---|
| Contraste du texte d’au moins 4,5:1, des contrôles et objets graphiques d’au moins 3:1 | `scripts/design/contrastes.ts` (jetons) et `scripts/design/contrastes-image.ts` (sur l’image) ; § 3 |
| Aucune violation axe sérieuse ou critique | `e2e/public.spec.ts`, `e2e-site/lisibilite.spec.ts`, `scripts/design/controles.ts` ; le globe, au repos comme zoomé : `e2e-site/globe.spec.ts` |
| Focus visible, tout au clavier | Contour de 2 px à l’accent, à 3 px du bord (`e2e-site/site.spec.ts`) ; relecture de chaque PR d’interface. Le globe : la scène répond aux flèches, chaque nom que l’on voit est un lien atteint par Tab et ouvert par Entrée, un nom caché n’est pas dans la tabulation (`e2e-site/globe.spec.ts`). La carte des territoires se parcourt par son panneau (`e2e-site/territoires.spec.ts`) |
| Information jamais portée par la seule couleur ni par la seule 3D | La liste des pays avec leurs nombres ; l’arc à l’accent du titre, redit en mots (`e2e-site/logo.spec.ts`) ; le fil : la porte et le niveau sont écrits (`tests/fil.test.ts`, `e2e-site/fil.spec.ts`) ; le siège d’un tableau, en mots sur chaque rangée (`tests/sieges.test.ts`, `e2e-site/tableaux.spec.ts`) ; la carte : chaque classe en mots, le chiffre dans la bulle, le panneau et les tableaux (`e2e-site/territoires.spec.ts`) |
| Un lien dans un texte se voit sans la couleur | Souligné partout (`e2e-site/site.spec.ts`) |
| « Réduire les animations » respecté | Règle globale dans `app/globals.css` ; le zoom et le recentrage du globe sans glissement |
| Une page se lit en entier, dans l’ordre, sans élément muet | `e2e-site/lecteur-ecran.spec.ts` |
| Un équivalent en texte pour chaque graphique | Pour les barres du chiffre dans le temps, le chiffre du dernier jour et la liste de toutes les valeurs, lue à voix haute (`tests/historique-barres.test.ts`, `e2e-site/site.spec.ts`) ; pour une jauge, sa valeur, sa limite et son verdict |

## 12. Interdits et leur contrôle

| Interdit | Contrôle |
|---|---|
| Couleur brute hors des jetons | `lint:design` : `no-raw-color` |
| Coins trop ronds, ombres démesurées | `no-default-radius`, `no-default-shadow` |
| Dégradé violet, néon, violet en général | `no-violet-family` ; relecture |
| Blanc clinique pur | `no-clinical-white` |
| Faux verre, orbes flous, flou de fond | `no-glass` (les classes `backdrop-blur-*`, `backdrop-filter` et `filter: blur(`) |
| Un contour, un anneau clair, une orbite, un arc ou des graduations autour du globe (§ 4) | `e2e-site/finition.spec.ts` (le profil de luminance à partir du bord de la planète, l’absence de bordure et d’ombre sur la lueur) ; relecture |
| La lumière du pointeur pour un doigt, ou pour qui demande moins d’animations, moins de transparence ou des couleurs forcées (§ 7) | `e2e-site/finition.spec.ts` ; relecture pour la transparence |
| Texte arc-en-ciel, texte ou fond en dégradé | `no-rainbow-text` ; relecture |
| Liseré de couleur à gauche | `no-left-accent-border` |
| Animations décoratives | `no-generic-motion` |
| Inter, Geist, Space Grotesk | `banned-fonts` |
| Emojis | `no-emoji` |
| Tirets cadratins en série | `no-dash-series` |
| Texte écrit dans un composant | `no-hardcoded-text` |
| Grille « bento », trois cartes côte à côte, fausse fenêtre de terminal, badges, étiquettes redondantes, ornements | Relecture |
| Rouge d’alarme, vert « validé », « conforme » | Relecture ; `docs/juridique.md` |

Les règles de `lint:design` sont dans `scripts/lib/design-rules.ts`.

## 13. Budgets de performance et protocole

- **Budgets** : LCP d’au plus 1,8 s (sur le texte), CLS d’au plus 0,02, INP d’au plus 100 ms ; 3D à 60 images par seconde au moins à l’ordinateur, 30 sur un téléphone moyen.
- **Poids** : chaque famille de pages a son budget compressé, scripts, feuille de style, polices et images, dans `e2e-site/poids.spec.ts`, qui rougit quand il est dépassé. Accueil : 190 ko de scripts, dessin du globe compris ; les autres familles, de 155 à 172 ko ; feuille de style 17 ko ; polices 80 ko ; images 0. Un budget ne monte que dans la PR qui le demande, avec sa raison.
- **Protocole** : profil Pixel 7, « Fast 4G », processeur × 4, cache froid, médiane de 5 passages (`scripts/design/vitesse.ts`). Les images par seconde se mesurent en temps réel, dans Edge sans fenêtre avec l’accélération graphique (`scripts/design/fps.ts`), jamais d’après une vidéo. Deux versions se comparent tour à tour, sur la même machine.
- **Le globe, à l’arrivée de la 3D** (construction locale de production, vraies données, Edge) : l’écran change de 0,000 sur 255 en moyenne, aux densités 1, 1,5, 2,5 et 3 ; dix pixels au plus changent, au pied des traits. Le globe vivant revenu au repos diffère de l’image fixe de 0,4 à 1,4 sur 255 en moyenne : le bord des traits. Seuils de `e2e-site/globe-identique.spec.ts`, à cinq tailles : 0,2 à l’arrivée, 1,5 au retour.
- **Le globe, sa vitesse** (même construction, processeur × 4, PC occupé) : en 4G lente, l’image s’affiche en 1,50 s et le globe est prêt en 3,2 à 3,9 s ; en 4G rapide, 0,6 à 0,9 s et 1,8 à 2,7 s. L’accueil reçoit 350 Ko en tout, dont 178 Ko de scripts.
- **La carte des territoires** : l’index des communes pèse environ 172 Ko compressés, en plus du budget de scripts. L’INP d’un appui sur un territoire a une médiane de 108 ms sur dix passages, de 80 à 288 ms : le budget de 100 ms n’est tenu que par moments. L’appui est donc reconnu à l’image suivante (la bulle), et le choix s’applique une image plus tard.

## 14. Livrer un changement d’interface, et les outils

Avant de fusionner :

1. `npm run verifier` est vert (lint dont `lint:design`, types, tests).
2. Aucun défilement horizontal de 360 à 1920 px ; Edge, Firefox et WebKit ; axe sans violation sérieuse ni critique ; console sans erreur ; aucune requête vers un autre domaine.
3. Les contrastes sont mesurés, sur l’image si la couleur passe par la 3D ou une image.
4. Si l’accueil change, le premier écran est vérifié aux tailles de `e2e-site/finition.spec.ts`, dans les deux langues.
5. Si la page porte la 3D ou change de poids, les budgets du § 13 sont mesurés.
6. Si une règle change, cette charte change avec elle.

Les outils sont dans `scripts/design/` :

| Outil | Usage |
|---|---|
| `scripts/design/contrastes.ts`, `scripts/design/contrastes-image.ts` | Les contrastes des jetons ; ceux d’un texte, lus sur l’image |
| `scripts/design/controles.ts` | Défilement horizontal à neuf largeurs, axe, console, requêtes, dans trois navigateurs |
| `scripts/design/rythme.ts` | Les espaces et les lignes des pages d’une vraie construction |
| `scripts/design/premier-ecran.ts` | Ce qui tient dans le premier écran d’une page |
| `scripts/design/arrivee.ts` | L’arrivée de l’accueil, image par image |
| `scripts/design/vitesse.ts`, `scripts/design/fps.ts`, `scripts/design/polices.ts` | Vitesse d’une page ; images par seconde de la 3D ; polices préchargées et leur poids |
| `scripts/design/filmer.ts`, `scripts/design/verifier-film.ts` | Filmer un parcours, seulement quand un mouvement doit se juger ; vérifier le film image par image |
| `scripts/design/icones.ts`, `scripts/design/partage.ts` | Dessiner les icônes et les images de partage |

Chaque outil donne son mode d’emploi en tête de fichier. Ils mesurent la construction de production locale (port 3101) et écrivent leurs mesures hors du dépôt, dans le dossier temporaire. Sous Git Bash, on les lance avec `MSYS_NO_PATHCONV=1`.
