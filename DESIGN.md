# DESIGN.md · Brume douce

**La direction en deux phrases.** Sovermap est un instrument de mesure clair et sobre : un fond gris doux à peine bleuté, un texte anthracite, un seul bleu cobalt pour ce qui sort de l’Union européenne. Au centre de l’Atlas, un globe sombre vu d’orbite, éclairé finement, d’où partent des fils lumineux vers les pays des sièges.

Choisie par le propriétaire à l’ARRÊT 2 quater (19/11/2026), après quatre tours de propositions filmées (chantier T1). Cette charte est normative : une règle qui n’y est pas n’existe pas ; un écart se corrige ou s’écrit ici, par une PR. Mesures datées : `specs/001-sovermap/journal-design.md`. Outils de mesure : `scripts/design/`.

## 1. Principes

1. **Exact avant tout.** Chaque chiffre a son unité, sa date et son périmètre ; rien d’inventé ; ce qui est provisoire est étiqueté. Le site décrit, il ne juge pas : jamais « conforme », jamais de rouge d’alarme ni de vert « validé ».
2. **Une seule couleur d’accent**, et elle a un sens : dans les données, l’accent veut dire « hors de l’Union européenne », partout (fils, anneaux, chiffres des étiquettes, barres, graphiques, verdicts). **Un seul signe de la marque la prend** (décision du 04/12/2026) : l’arc du repère qui précède le titre d’une page, quand la page parle d’un fil hors de l’Union, et jamais autrement (§ 5, « Le repère des titres »).
3. **Le texte d’abord.** Le texte et le chiffre s’affichent avant la 3D, et le globe a une image avant d’avoir sa 3D : le poster, dessiné par le serveur avec la même géométrie que la scène vivante, est dans la page ; la 3D le remplace en fondu ; sans 3D, il reste. Jamais un cercle vide.
4. **Rien d’animé au repos**, sauf le lent balancement du globe autour de sa vue de repos (jamais un tour entier : tous les pays restent en vue), coupé au premier contact et par « réduire les animations ».
5. **Téléphone d’abord**, aussi beau à l’ordinateur.
6. **Mesuré, pas supposé** : contrastes, vitesse et fluidité se mesurent, sur l’image quand la couleur passe par la 3D.
7. **Le niveau visé**, les mots du propriétaire : « toujours méga futuriste, classe, élégant, épuré, à la pointe de la technologie, très professionnel, et pas de slop AI design ».

## 2. Règles adoptées, adaptées ou rejetées

| Règle | Statut | Raison |
|---|---|---|
| Globe rond et sombre vu d’orbite (direction A, « La Veille orbitale ») | Adoptée | Gardé par le propriétaire dès l’ARRÊT 2, « surtout pour son globe rond ». |
| Polices de A : Chakra Petch, Manrope, IBM Plex Mono | Adoptée | Gardées dans les quatre tours ; préférées à celles de Galet à l’ARRÊT 2 ter. |
| Une seule couleur d’accent, traits fins, mono réservée aux valeurs brutes | Adoptée | Cahier § 8.2. |
| Page sombre de A (fond OKLCH 0,149) | Rejetée | « Un peu trop sombre » (ARRÊT 2 bis). |
| Fond gris bleuté de Brume (0,913) | Adaptée | « Trop froide et trop claire » : fond à mi-chemin entre Brume et Galet, teinte de Brume très atténuée (0,887). |
| Noirs et bleus de Brume (texte, globe, accent, fils) | Adoptée | « Dans Brume, les polices, les noirs et les bleus » (ARRÊT 2 ter). |
| Globe gris ardoise de Galet, titres en serif, bleu de Prusse | Rejetés | Non retenus à l’ARRÊT 2 quater. |
| Mise en page « instrument » de M3 (globe au centre) | Rejetée | Non retenue à l’ARRÊT 2 ter. |
| Cadre autour du globe | Rejetée | ARRÊT 2, défaut b : le globe sans cadre, aussi grand que le premier écran le permet. |
| Couleurs de la 3D sans conversion vers l’écran | Rejetée | ARRÊT 2 ter, défaut b : la conversion s’applique partout (§ 4). |
| Directions B et C, variantes A1, A2, A4, M1 à M3 | Rejetées | Effacées aux ARRÊTS 2 à 2 quater. |
| Le globe 3D refait : caméra qui cadre les fils, arcs relevés, zoom jusqu’à une fenêtre ronde, plaques qui sont des liens, clic sur un pays = sa page (proposition A du globe, § 8) | Adoptée | Choix du propriétaire le 04/12/2026, règle 0.4, parmi quatre propositions filmées. La sphère reste sombre, comme la charte la garde ; la plainte « un globe noir sur une page claire » est traitée par le reste (plaques à fond plein, image avant la 3D, fils lisibles). |
| Carte plane (B), vue en flux (C), globe clair en points avec liste liée et carte à plat (D) | Rejetées | Non retenues le 04/12/2026 ; effacées. |
| Le panneau latéral d’un pays sur le globe | Rejetée | Remplacé le 04/12/2026 par la page du pays elle-même, que le clic sur un pays ou sur sa plaque ouvre (§ 8). |

## 3. Jetons

**Une seule source** : le bloc `@theme` de `app/globals.css` (Tailwind CSS v4), avec `--*: initial` (les défauts de Tailwind sont remis à zéro). Son miroir en JavaScript, pour la 3D seulement : `lib/design/tokens.ts` ; un test vérifie qu’ils concordent. `lint:design` refuse toute couleur brute ailleurs.

| Jeton | Valeur | Rôle |
|---|---|---|
| `--color-fond` | `#D7DADD` (OKLCH L 0,887, C 0,005, h 248°) | Fond de page, uni ; ni beige ni violacé |
| `--color-surface` | `#DEE0E2` | Panneaux, champs |
| `--color-surface-2` | `#CED1D4` | Surfaces en retrait, couche lue |
| `--color-encre` | `#20252C` | Texte (jamais noir pur) |
| `--color-discret` | `#4D555D` | Texte secondaire |
| `--color-accent` | `#1F45B0` | L’accent unique, cobalt profond |
| `--color-sur-accent` | `#EEF2F6` | Texte sur l’accent |
| `--color-trait`, `--color-trait-fort` | encre à 14 % et 32 % | Traits fins |
| `--color-filet` | `#C0CCD8` | Couleur des côtes du globe (le miroir de `JETONS.scene.cote`) ; filet du sommaire des pages de texte. Les filets de rappel des plaques du globe sont en `--color-encre` sur un halo de `--color-fond` |
| `--color-controle` | `#4D555D` | Bordure des contrôles |
| `--font-titre`, `--font-texte`, `--font-mono` | § 6 | |
| `--radius-trait` | 2 px | Le seul rayon ; rayon intérieur = rayon extérieur − marge |
| `--ease-courbe` | `cubic-bezier(0.2, 0.7, 0.2, 1)` | La seule courbe |
| Échelle de texte | 0,75 · 0,875 · 1 · 1,0625 (lecture) · 1,125 · 1,25 · 1,5 rem ; titres `clamp(2rem, …, 3,25rem)` | Aucune taille hors de l’échelle |
| Ombres | aucune | Cahier § 8.3 |

**Contrastes mesurés** (WCAG 2.2 ; détail : `journal-design.md`) : texte 10,98:1, texte secondaire 5,40:1 (4,94:1 sur `surface-2`), accent 5,90:1, texte sur l’accent 7,36:1, contrôles 5,40:1. Sur l’image : 10,98, 5,4 et 5,9:1, valeurs identiques. Sur le globe (couleurs affichées) : fil hors UE 4,76:1, fil UE 9,83:1, côtes 8,03:1, filets 12,30:1 ; globe contre la page 14,3:1 (information). L’arc du repère, à l’accent, contre le fond de page : 5,90:1 (seuil 3:1 des objets graphiques, WCAG 2.2, 1.4.11) ; sur `surface` 6,26:1.

## 4. Surfaces et matières

- **Page** : unie, sans dégradé, sans texture, sans verre. Les zones se séparent par l’espace et par des traits fins.
- **Le globe** : sphère sombre (affichée `#05080B`, clarté 0,132), lumière fine venue d’en haut à gauche, ombre douce du côté opposé, jamais noire ; halo d’atmosphère discret ; côtes en filets ; graticule pointillé. Matière : satin très léger, grain fixé à la surface. Zoomé, le globe remplit la scène : il se voit par une fenêtre ronde (`clip-path: circle`), jamais comme un rectangle sombre.
- **Couleurs de la 3D (décision de l’ARRÊT 2 ter)** : tout shader convertit ses couleurs vers l’écran (sRGB) par `#include <colorspace_fragment>`, comme les matériaux intégrés de three.js ; un jeton de la 3D est donc la couleur affichée. Les jetons de Brume ont été recalés pour garder l’aspect que le propriétaire aimait : globe éclairé dont chaque terme est divisé par 12,92 (la pente de la courbe sRGB dans les tons sombres), fils et lueur aux couleurs qu’ils montraient. Écart mesuré sur l’image, mêmes instants avant et après : OKLab 0,0091 au plus (seuil 0,02). Le poster (§ 5) et les mesures suivent les mêmes valeurs.
- **Lueur** : la lumière qui court une fois le long d’un fil se mélange vers le blanc à l’écran (dans l’espace affiché). Restent permis : l’éclairage du globe, la lueur des fils et le surlignage de la couche lue. Interdits : un fond, un bouton ou un texte en dégradé.

## 5. Signes propres au site

- **Les fils** : de la France vers le pays du siège de la maison mère, plus épais avec plus de domaines (de quelques pixels à une douzaine : le rayon du tube est `0,0028 + 0,00062 × √domaines`, en rayons de la sphère ; zoomé, l’épaisseur fond, pour qu’un fil ne devienne jamais un tube) ; en arcs relevés au-dessus de la sphère, dont la hauteur suit la longueur (un lien court reste presque à plat, les plus longs montent à 0,26 rayon) : aucun fil ne fait de crochet, sous aucun angle ; jamais coupés par le bord du cadre : la caméra cadre France, tous les pays d’arrivée et la hauteur du fil le plus haut (`components/globe/vue.ts`, testé sous toutes les vues) ; opaques devant la Terre, vus en transparence (34 % de leur opacité) là où elle les cache, sans clignotement ; ils se tracent une fois, l’un après l’autre, à la première visite de la session, puis sont simplement là.
- **Les anneaux** : fins, aux pays d’arrivée et autour de la France ; accent pour les pays hors UE, neutre lumineux pour la France et l’UE.
- **Les plaques du globe** (remplacent les étiquettes en colonnes de l’ARRÊT 2 bis) : « Pays · nombre de domaines » sur un fond plein de la couleur de la page et une bordure fine, donc lisibles sur la page comme sur le globe ; le nombre prend l’accent quand le pays est hors UE ; chaque plaque est un lien vers la page du pays (`/pays/<nom>`, `/en/pays/<nom>` en anglais) ; jamais deux plaques qui se chevauchent, jamais une plaque sur un point ni sur un fil ; une zone sensible de 44 px de haut (un pseudo-élément de 11 px de chaque côté de la plaque de 22 px, sans changer ce qu’on voit) ; son texte et les signes des boutons de zoom viennent du dictionnaire (`separateurPlaque`, `signeZoomPlus`, `signeZoomMoins`), et le nom accessible de la plaque dit « domaines » en toutes lettres ; une plaque se pose contre son point, et quand cette place est prise elle s’éloigne (huit directions, six écarts de 9 à 150 px) avec un trait de rappel de 1 px, `--color-encre` sur un halo de 3 px de `--color-fond` ; elle garde sa place tant qu’elle est libre (aucun saut) ; une plaque qui ne trouve aucune place est omise : le tableau des pays, sous la scène, les liste toutes. Règles codées dans `components/globe/placement.ts`, testées (`tests/globe-a.test.ts` : chevauchements, traits, suivi sans saut, foule de soixante points) et vérifiées dans le navigateur (`e2e-site/globe.spec.ts`).
- **Le poster du globe** : avant la 3D, une image fixe dessinée par le serveur avec la même géométrie que la scène vivante (la sphère, la terre, les fils, la France : `lib/donnees/poster-globe.ts`, `components/globe/vue.ts`) et les mêmes jetons. Elle est dans le HTML, donc là au premier affichage ; elle est masquée aux lecteurs d’écran (le tableau des pays est l’équivalent en texte) ; la 3D la remplace en fondu. Sans WebGL 2, avec l’économie de données ou sur un appareil modeste (deux cœurs ou moins, 2 Go ou moins), ou quand la 3D échoue en route (la carte qui n’arrive pas, le contexte perdu : la scène déjà construite est rendue), elle reste, ses plaques placées et suivant la boîte de la scène quand elle change, qui peut n’être pas carrée (le poster est un carré entier au milieu de la boîte), avec une ligne qui le dit. Une terre coupée par l’horizon est fermée le long de l’horizon dans le sens de son anneau (les anneaux de la carte tournent tous dans le même sens, les trous dans l’autre), jamais par le chemin le plus court : une terre dont la partie vue dépasse la moitié de l’horizon serait coupée en deux (`sensDeLAnneau`, `arcDuLimbe`, testés). Jamais un cercle vide, jamais « chargement ».
- **Le zoom et le clic** (proposition A, 04/12/2026) : la molette zoome autour du curseur ; le pincement, les boutons « + » et « − », le double clic aussi ; le zoom va jusqu’à une fenêtre ronde sur une région (la caméra à 1,7 rayon du centre) ; quand tout le globe est en vue et que la molette descend, ou que le globe est à son zoom le plus proche et que la molette monte (ou ne tourne pas à la verticale), elle laisse la page défiler : la scène ne piège jamais le défilement, ni vers le bas ni vers le haut (`molettePourLaPage`, `components/globe/vue.ts`, testée avec les deux limites) ; au téléphone, « Explorer le globe » active le geste (sinon la page défile) et les plaques n’avalent pas le pincement. Un clic sur un pays (sa plaque, son point, son fil ou sa terre) ouvre sa page ; avec la souris, le clic attend 350 ms : un double clic zoome, il n’ouvre jamais de page. Le panneau latéral n’existe plus. Le survol donne une bulle (« États-Unis : 408 domaines, hors UE »). « Recentrer » ramène la vue de repos en 1,2 s. Au clavier : la scène répond aux flèches, à « + », « − » et « Début » ; chaque plaque est un vrai lien (Tab, Entrée) ; une plaque non placée que rien ne peut ramener (sans JavaScript, pendant le chargement de la 3D avant que le poster n’ait ses plaques, sur la scène fixe quand elle n’a pas trouvé de place) est cachée (`visibility: hidden`) et hors de la tabulation, le tableau des pays étant le chemin au clavier ; une plaque cachée de la 3D prête (zoomé, son pays est sorti de la fenêtre) qui reçoit le focus ramène sa vue, en ne baissant le zoom que jusqu’à ce que France et le pays tiennent dans la fenêtre.
- **La vue gardée, sans rien écrire** : au passage FR → EN et au retour d’une page, la vue du globe (position, zoom) et le jour choisi du curseur du temps se gardent sans cookie ni stockage (la page Confidentialité le promet, `e2e-site/site.spec.ts` et `e2e-site/globe.spec.ts` le prouvent) : par l’état de l’entrée de l’historique (que le retour rend, avec une petite image du globe en PNG de taille bornée) et par le fragment du lien de langue (`/en#e=…`, jamais envoyé au serveur, lu une fois puis retiré de l’adresse). Tout ce qui vient d’un fragment est vérifié (latitude, longitude et zoom dans leurs bornes) ; une image n’est jamais prise d’un fragment, seulement de l’historique, et elle n’est écrite que lorsque la page s’en va (jamais à chaque appui sur le lien de langue : le lien ne porte que la vue). L’image de la page précédente n’entre jamais dans la page comme une chaîne venue de l’historique : elle est décodée, ses octets sont vérifiés (PNG ou JPEG), et la page ne montre qu’une adresse `blob:` faite de ces octets (`urlDeImage`) ; elle s’efface dès que la 3D a dessiné par-dessus : gardée plus longtemps, elle se verrait autour de la sphère dès que la vue change, comme un second globe. Les écouteurs du lien de langue s’en vont avec le dernier composant qui garde quelque chose, et un lien dont la page ne garde rien reste tel que la page l’a donné ; le lien ne reçoit que son fragment (`hash`), jamais une adresse écrite. `lib/etat-page.ts`, `components/globe/reprise.ts`.
- **La carte des territoires** (23/11/2026, montrée au point 17 ; se défait) : le fond de carte de l’IGN, dessiné une fois (`lib/carte/fond-de-carte.json`), rendu par le serveur en SVG, sans script ; la métropole en Lambert-93, les cinq départements d’outre-mer en encarts dans une colonne à gauche, chacun à sa propre échelle ; jamais l’accent (il veut dire « hors UE ») ; trois teintes : le département de la page (`--color-discret`), sa région (`--color-surface-2`), les alentours (`--color-surface`) ; les frontières des régions plus épaisses ; l’attribution de l’IGN sous la carte. Elle montre, elle ne mène nulle part : les listes de la page sont ses liens et son équivalent en texte.
- **Les couches** de la Radiographie : numérotées, chacune avec sa source et sa date ; la couche lue s’allume, la coupe de la chaîne (du site au pays du siège) la suit.
- **La constellation** d’un ministère : un disque par site, groupé par la société qui le sert, son nom contre son groupe ; un disque plein accent = maison mère hors UE ; une légende qui explique la couleur et la taille ; les mêmes noms partout.
- **Le logo** (choix du propriétaire, 20/11/2026) : un cercle, un arc qui le traverse dans sa moitié haute (une demi-ellipse, comme une orbite autour du globe) et deux points pleins là où l’arc touche le cercle : « le fil » entre deux pays. Un seul trait, et une seule couleur à la fois : celle du texte à côté (`currentColor`, l’encre sur la page), sauf l’arc du repère d’une page qui parle d’un fil hors de l’Union (ci-dessous). Géométrie relevée sur le dessin du propriétaire et codée dans `lib/design/logo.ts`, pour un cercle de rayon 1 : trait 0,0735 ; points de rayon 0,0865, à 12,65° au-dessus du diamètre horizontal ; sommet de l’arc à 0,616 ; demi-hauteur de l’arc 0,6451. L’icône d’onglet épaissit ses traits (0,16), grossit nettement ses points (0,28) et abaisse son arc (sommet à 0,52), pour que les points se voient et qu’un vide reste sous l’anneau à 16 px (point 02 du chantier 2), et passe au clair (`--color-fond`) sur un onglet sombre ; l’icône d’écran d’accueil (180 × 180) et l’image de partage (1200 × 630) gardent le dessin fidèle, sur le fond du site. Tous ces fichiers sont tirés du code par `scripts/design/icones.ts`.
- **Le logo dans la page** (choix du propriétaire, 04/12/2026, propositions A et D du logo) : un seul composant, `components/coque/Logo.tsx`, dessiné par le serveur dans le HTML (aucune image, aucune requête, aucun JavaScript de plus), en `currentColor`, `aria-hidden`, avec sa largeur et sa hauteur dans le HTML (le CLS reste à 0). Deux dessins, celui des icônes du projet : la forme « d’onglet » (traits épais, gros points) **sous 40 px**, le dessin fidèle **à partir de 40 px** (à 28 px, le dessin fidèle n’a plus qu’un trait d’un pixel et ses points, qui sont le fil, disparaissent). Où : à gauche du mot SOVERMAP dans l’en-tête (26 px, dans le lien d’accueil, dont le nom reste « Sovermap, accueil ») ; dans le pied de page (22 px, avec le mot, au-dessus des liens) ; sur la page introuvable (72 px, le dessin fidèle, au-dessus du code 404) ; et le repère ci-dessous. Les icônes (`icon.svg`, `apple-touch-icon.png`) et les images de partage ne changent pas.
- **Le repère des titres** (04/12/2026, proposition D) : à gauche du titre de chacune des 17 familles de pages (l’Atlas, à gauche de son chiffre-titre ; les ministères, la fiche d’un ministère, « Comparer » ; les sociétés, la fiche d’une société ; les territoires, une région, un département, une commune, un groupement ; le journal et un jour du journal ; la méthode ; les données ; un pays ; une radiographie), le signe de la marque dans sa forme d’onglet, à 0,8 em du titre (26 à 42 px), à la hauteur de sa première ligne, de la couleur du texte. Il dit la famille de la page, sans la nommer : le titre la nomme. **L’arc passe à l’accent** quand la page parle d’un fil hors de l’Union : l’Atlas (son chiffre-titre est la part hors UE), la page d’un pays hors UE, la fiche d’une société dont le siège retenu est hors UE, la radiographie d’un domaine servi par une société (ou une maison mère) hors UE. **Le niveau de confiance** : le repère et sa ligne disent que la page parle d'un fil hors UE, jamais que ce fil est certain ; le niveau (confirmé, probable) et l'état partiel restent étiquetés par la page elle-même, à côté (principe 1 : ce qui est provisoire est étiqueté).
  - **La règle de l’accent, élargie** (principe 2). *La raison* : le signe est « le fil » entre deux pays ; quand la page parle d’un fil qui sort de l’Union, c’est le fil du signe qui change de couleur, avec le sens qu’a l’accent partout ailleurs, et non une nouvelle couleur ni un nouveau sens. *Les conditions* : seul l’arc, jamais le cercle ni les points ; seulement dans le repère des titres ; et jamais seul : la page le redit en mots, sous le titre (« Siège retenu hors de l’Union européenne », `coque.filHorsUE`, en français et en anglais) ou, sur l’Atlas, dans la définition du chiffre juste dessous ; la méthode l’explique en une phrase, dans les deux langues (« Les signes du site »). Le contraste de l’arc d’accent contre le fond de page est de 5,90:1 (`scripts/design/contrastes.ts`, et dans le navigateur, sur chaque page concernée : `e2e-site/logo.spec.ts`) ; contre l’anneau en encre du même signe il n’est que de 1,86:1, d’où le mot. *Là où l’accent ne doit toujours pas être* : le signe de l’en-tête, du pied de page et de la page introuvable (la couleur du texte) ; les icônes et les images de partage (le favicon n’a jamais d’accent : sur le fond sombre d’un onglet l’accent est à 1,94:1, il n’y est pas lisible) ; toute page qui ne parle pas d’un fil hors de l’Union (un ministère, le journal, les territoires, la méthode, les données, un pays, une société ou une radiographie dans l’Union) ; un fond sombre, où l’accent ne se pose jamais ; et le signe pour autre chose qu’un fil (une alerte, une vérification, un état). Ce n’est pas un liseré de couleur à gauche (§ 12) : c’est le signe, dessiné, jamais un filet.
- **Signes d’action** (dessinés pour le site, même trait) : un plus qui devient un moins pour ce qui s’ouvre sur place, une flèche pour une autre page, un chevron pour un panneau. Ce qui s’ouvre ou mène ailleurs se reconnaît au repos, sans survol.

## 6. Typographie

| Famille | Graisses | Rôle | Licence |
|---|---|---|---|
| Chakra Petch | 500, 600 | Mot-symbole, titres, chiffre-titre | SIL OFL 1.1 |
| Manrope (variable) | 200 à 800 | Texte, étiquettes, contrôles | SIL OFL 1.1 |
| IBM Plex Mono | 400, 500 | Valeurs brutes et couches de la Radiographie seulement | SIL OFL 1.1 |

- Fichiers `.woff2` dans `app/fonts/` (sous-ensembles latin et latin-ext, déclarés sous un même nom avec leurs plages de caractères : `app/fonts.ts`), servis par `next/font/local` ; jamais de téléchargement chez Google ; licences dans `public/licenses/`. Glyphes français vérifiés dans le sous-ensemble latin : « » À Ç É Œ œ ’ et l’espace insécable.
- Tailles minimales : 12 px pour tout texte (étiquettes, graphiques, téléphone compris) ; 16 px pour le texte courant.
- Chiffres tabulaires (`tabular-nums`) dans les tableaux, compteurs et valeurs ; chiffres proportionnels dans une phrase (une virgule décimale ne s’élargit pas).
- Titres équilibrés (`text-wrap: balance`), paragraphes `pretty`.
- **Typographie française** (ARRÊT 2, défaut h) : espace insécable avant « : ; ! ? » et après « « », avant « » » ; jamais dans une valeur brute, une heure, une adresse, une commande ou un lien. Les capitales espacées seulement pour la question de l’accueil et les libellés de trois mots au plus.
- **Coupures** (ARRÊT 2 f, ARRÊT 2 bis f et h) : on ne coupe jamais au milieu d’un mot ; une adresse IP, un préfixe, une date, une heure, un numéro d’AS ou de LEI passent entiers à la ligne ; seuls un nom de domaine ou une adresse web trop longs se coupent, après un point ou une barre oblique (une IPv6, après un deux-points) ; un nom composé (États-Unis, Royaume-Uni) ne se coupe jamais ; un appel de note est collé à son mot ; un « · » ne commence jamais une ligne. Codé dans `components/texte/` et testé.
- **Dates** : à la française dans les textes (19/11/2026) ; le format ISO et l’heure UTC seulement dans les valeurs brutes.
- **Parenthèses** : jamais deux à la suite ni l’une dans l’autre ; « Nom · Pays ».
- **Polices interdites** : Inter, Geist, Space Grotesk, toute police de science-fiction de jeu vidéo, et les polices des directions écartées (Newsreader, IBM Plex Sans Condensed, Cormorant Garamond, Literata, Schibsted Grotesk, Archivo, Source Sans 3). Une police nouvelle : libre (OFL), auto-hébergée, avec tous les caractères français et des chiffres tabulaires.

## 7. Mouvement

- Une seule courbe (`--ease-courbe`). Durées : 200 ms (plaques, filets), 360 ms (transitions de vue), 900 ms (fondu du poster vers la 3D, et des plaques à leur arrivée, après 400 ms), 1,2 s (« Recentrer » et le retour d’une plaque cachée) ; tracé d’un fil 1,7 s, les suivants à 0,35 s d’écart, lueur une seule fois, à la première visite de la session seulement.
- N’animer que `transform` et `opacity`.
- Transitions de vue entre l’Atlas, la page d’un pays et la Radiographie (le nom du site vole dans le titre), toujours avec un repli. Appliqué le 23/11/2026 (films du point 17 ; se défait) : le nom d’un domaine vole d’un résultat de la recherche au titre de sa Radiographie (`<ViewTransition>` de React, 360 ms) ; la page change d’un coup, jamais deux pages lisibles à la fois (correction 4 des vidéos de Brume douce) ; sans prise en charge du navigateur, aucune animation. Retouche du propriétaire au point 17 (films du point 18) : jamais de texte sur texte ; seule l’image d’arrivée du nom vole, sur un fond plein de la couleur de la page (aucun fondu entre ses deux rendus) ; ce qui suit le titre (chapô, note, couches) attend qu’il se pose, puis paraît en 200 ms : la navigation porte le type « vole », posé par les liens de la recherche seulement. Le 23/11/2026 aussi (films du point 18) : le nom d’un pays vole du tableau des pays de l’Atlas au titre de sa page, de la même façon (classe `titre-vole` pour tout titre d’arrivée). Pas de transition de vue pour un clic sur le globe : la page du pays s’ouvre sans transition (une transition figerait la scène 3D vivante en image le temps de l’animation) ; seul le lien du nom d’un pays, dans le tableau, fait voler le nom.
- Rien d’animé au repos, sauf le lent balancement du globe (une demi-oscillation de quelques degrés autour de sa vue de repos), coupé au premier contact et par « réduire les animations ». « Réduire les animations » est respecté partout (`prefers-reduced-motion`) : le globe ne balance plus, les fils ne se tracent plus, le zoom et le recentrage sautent sans glisser.

## 8. L’objet principal : la carte et la Radiographie

- **Une seule scène 3D**, sur l’accueil : `components/globe/Globe.tsx` (la page : poster, plaques, gestes), `moteur.ts` et `scene.ts` (three.js, WebGL 2 : caméra, inertie, zoom, matière), `vue.ts` (la caméra en nombres : arcs, projection, cadrage, sans three.js, donc le même calcul pour le serveur et pour le navigateur), `placement.ts` (les plaques). Elle se charge après le premier affichage ; le poster est remplacé en fondu ; pause hors de l’écran ; densité de pixels plafonnée à 2 ; qualité qui suit les images par seconde. Le globe se lit avec `monde.json` (la carte, 104 Ko compressés, vérifiée à l’arrivée : un fichier absent ou mal formé laisse le poster, jamais un globe cassé).
- **Interaction** (§ 5 : le zoom, le clic, le clavier) : glisser pour tourner (ordinateur) ; toucher d’activation « Explorer le globe » au téléphone (la 3D ne capture jamais le défilement ni le geste « retour » : un toucher à moins de 24 px du bord de l’écran est celui du système) ; un clic sur un pays ouvre sa page ; « Recentrer » ; au clavier, la scène et chaque plaque, et le tableau des pays est l’équivalent en texte.
- **Honnêteté** : la carte montre les pays des sièges, pas l’emplacement des serveurs, et elle l’écrit.
- **Décision du propriétaire du 04/12/2026** (règle 0.4, quatre propositions filmées : A le globe 3D refait, B la carte plane, C le flux, D un globe clair avec une liste liée et une carte à plat) : **A**, le globe 3D refait, la sphère restant sombre. Mesures de la proposition (Pixel 7, « Fast 4G », processeur × 4, médiane de 5) : JavaScript 298 Ko compressés (161 avant le chargement, 137 après), LCP 668 ms, CLS 0, INP 48 ms ; 240 images par seconde à l’ordinateur (au plus bas 140), 213 au téléphone simulé (102). Mesures de la mise en place : § 13.
- **Premier écran de l’accueil** (ARRÊT 2 a et c, ARRÊT 2 bis d) : à 1707 × 799 comme à 1920 × 1080, la question, le chiffre, la recherche, tout le globe et « Recentrer » ; au téléphone (360 × 732), le globe juste après le chiffre et sa définition, les deux sous-chiffres collés au chiffre, la recherche juste sous le globe. Mesuré par `scripts/design/premier-ecran.ts`.
- **Le chiffre-titre** se lit « au moins X % » ; il est précédé du repère, arc à l’accent (§ 5) ; à côté, la part hors UE au niveau « probable » et la part « non déterminé ».
- **La Radiographie** (ARRÊT 2 d) : à l’ordinateur, deux colonnes, les couches à gauche, la coupe de la chaîne à droite (SVG ou CSS, sans WebGL), qui reste visible et met en lumière la couche lue. « Pays du siège » donne le pays puis sa catégorie (« États-Unis · hors d’Europe »). Mode Expert : au téléphone, l’étiquette au-dessus de la valeur, en pleine largeur ; jamais de redite.

## 9. Composants

- **Coque** (`components/coque/Coque.tsx`) : lien d’évitement, en-tête avec le signe à gauche du mot-symbole (§ 5), contenu, pied de page avec le signe et le mot au-dessus des liens, et « Site indépendant, sans lien avec l’État ». La navigation (Atlas, Ministères, Sociétés, Territoires, Journal, Méthode, Données, FR · EN) rejoint l’en-tête quand ses pages existent : cinq éléments au plus dans une barre, sinon un menu compact. Appliqué le 23/11/2026 (montré au point 17 ; se défait) : la barre à l’ordinateur, où les sept éléments tiennent ; au téléphone (sous 48 rem), un menu compact, « Menu », élément natif `<details>` sans script, son signe dessiné (un plus qui devient un moins). Les pages anglaises (29/11/2026, plan K) : « FR · EN » est le dernier élément de la navigation, dans la barre comme dans le menu compact, la langue de la page en texte, l’autre en lien vers la même page dans cette langue (`lang`, `hreflang`) ; la barre et « FR · EN » demandent 812 px en français (786 en anglais), mesurés dans Edge : le menu compact va donc jusqu’à 51 rem (816 px), pour que la barre ne passe jamais à la ligne.
- **Plan du site** (chantier 3, G.3) : un lien au pied de chaque page, vers `/plan-du-site` : avec le menu, le second moyen d’atteindre chaque page (RGAA 4.1.2, critère 12.1).
- **Comparer deux ministères** (`/ministeres/comparer`, chantier 3, E.3) : son formulaire (deux listes de choix, requises, et un bouton) prend les contrôles du site, 44 px de haut et la bordure de la charte (montré au point 06 du chantier 3 ; se défait).
- **La page d’un pays** : une vraie page (`/pays/<nom>`, `/en/pays/<nom>`), qu’ouvre le clic sur le globe ou le lien du tableau. Il n’y a plus de panneau latéral (04/12/2026, § 8).
- **Recherche** unique : ce qui commence par la saisie passe d’abord, puis ce qui la contient.
- **Squelettes** pendant les chargements ; panneaux annoncés aux lecteurs d’écran.
- **Microcopie et dictionnaire** : tout texte affiché ou lu (accessibilité et métadonnées comprises) vient d’un seul dictionnaire, `lib/i18n/fr.ts`, en français seul pour l’instant ; l’anglais suivra clé pour clé (T11). `lint:design` refuse tout texte écrit dans un composant (règle `no-hardcoded-text`).
- **Icônes** : peu nombreuses, dessinées pour le site, de même épaisseur de trait ; aucun jeu d’icônes générique, aucun logo de société, aucun drapeau.

## 10. Parité mobile

Zones sûres (`env(safe-area-inset-*)`), unités `dvh` et `svh`, cibles tactiles d’au moins 44 px, rien qui ne marche qu’au survol, aucun défilement horizontal de 360 à 1920 px. Appareils de test : Edge, Firefox et WebKit en émulation (profil Pixel), écran du propriétaire (1707 × 799 à l’échelle 1,5) ; un vrai iPhone et un vrai Android avant l’ouverture.

## 11. WCAG 2.2 AA : critère et preuve

| Critère | Preuve |
|---|---|
| Contraste du texte ≥ 4,5:1, des contrôles et objets graphiques ≥ 3:1 | `scripts/design/contrastes.ts` (jetons) et `scripts/design/contrastes-image.ts` (sur l’image) ; § 3 |
| Aucune violation axe sérieuse ou critique | `e2e/public.spec.ts`, `scripts/design/controles.ts` ; la scène du globe, en 3D comme sans WebGL, avec la taille des cibles (2.5.8) et les contrastes : `e2e-site/globe.spec.ts` |
| Focus visible, tout au clavier | Contour de 2 px à l’accent ; relecture de chaque PR d’interface ; le globe : la scène répond aux flèches, chaque plaque est un lien atteint par Tab et ouvert par Entrée, une plaque cachée ramène sa vue (`e2e-site/globe.spec.ts`) |
| Information jamais portée par la seule couleur ni par la seule 3D | Liste des pays avec leurs nombres ; légendes écrites ; l’arc à l’accent du repère est redit en mots (`e2e-site/logo.spec.ts`) |
| « Réduire les animations » respecté | Règle globale dans `app/globals.css` ; la 3D reçoit `reduit` (ni balancement, ni tracé, ni glissement du zoom) ; poster fixe sans 3D |
| Un tableau de données pour chaque graphique | Relecture |

## 12. Interdits et leur contrôle

| Interdit (cahier § 8.3 et propriétaire) | Contrôle |
|---|---|
| Couleur brute hors des jetons | `lint:design` : `no-raw-color` |
| Coins trop ronds, ombres démesurées | `no-default-radius`, `no-default-shadow` |
| Dégradé violet, néon, violet en général | `no-violet-family` ; relecture |
| Blanc clinique pur | `no-clinical-white` |
| Faux verre, orbes flous | `no-glass` |
| Texte arc-en-ciel, texte ou fond en dégradé | `no-rainbow-text` ; relecture |
| Liseré de couleur à gauche | `no-left-accent-border` |
| Animations décoratives | `no-generic-motion` |
| Inter, Geist, Space Grotesk | `banned-fonts` |
| Emojis | `no-emoji` |
| Tirets cadratins en série | `no-dash-series` |
| Texte écrit dans un composant | `no-hardcoded-text` |
| Grille « bento », trois cartes côte à côte, fausse fenêtre de terminal, badges, étiquettes redondantes, ornements | Relecture |
| Rouge d’alarme, vert « validé », « conforme » | Relecture ; `docs/juridique.md` |

## 13. Budgets de performance et protocole

- **Budgets** (cahier § 8.9) : LCP ≤ 1,8 s (sur le texte), CLS ≤ 0,02, INP ≤ 100 ms ; 3D ≥ 60 images par seconde à l’ordinateur, ≥ 30 sur un téléphone moyen ; poids du JavaScript de la 3D mesuré et justifié.
- **Protocole** : profil Pixel 7, « Fast 4G », processeur × 4, cache froid, médiane de 5 passages ; images par seconde en temps réel (Edge sans fenêtre, accélération graphique), jamais déduites d’une vidéo. Outils : `scripts/design/vitesse.ts`, `scripts/design/fps.ts`.
- **Mesures de Brume douce** (19/11/2026) : LCP 724 ms, CLS 0, INP 72 ms ; JavaScript 163 Ko avant le chargement, 136 Ko de 3D chargés après ; 3D 211 images par seconde à l’ordinateur, 214 au téléphone (au plus bas 154).
- **Mesures du globe A en place** (04/12/2026, build local de production, données du 02/12 ; le détail et les conditions dans `journal-design.md`) : LCP 660 à 800 ms (il porte sur le texte), CLS 0, INP 72 ms au toucher d’« Explorer le globe » et 88 ms au champ de recherche ; JavaScript 161 Ko avant le chargement, 137 Ko après (298 Ko, ce que la proposition avait mesuré) ; 3D 187 images par seconde à l’ordinateur (au plus bas 108), 103 au téléphone simulé (73), sur une machine chargée ; Lighthouse de l’accueil 78 contre 82 pour `main` (séries alternées ; LCP simulé 917 ms contre 765, le poster étant dans la page deux fois). Budgets tenus : LCP ≤ 1,8 s, CLS ≤ 0,02, INP ≤ 100 ms, 60 et 30 images par seconde.
- **Pièges connus de la 3D** : un matériau transparent visible des deux côtés se dessine en une passe (`forceSinglePass`) ; une feuille de style commune s’importe une seule fois (`specs/001-sovermap/pieges-connus.md`, 25 à 27).

## 14. Liste de livraison de toute PR d’interface

1. `npm run check` vert (lint dont `lint:design`, types, tests, `scan:prive`).
2. Aucun défilement horizontal de 360 à 1920 px ; Edge, Firefox et WebKit ; axe sans violation sérieuse ni critique ; console sans erreur ; aucune requête vers un autre domaine.
3. Contrastes mesurés, sur l’image si la couleur passe par la 3D ou une image.
4. Premier écran vérifié (1707 × 799, 1920 × 1080, 360 × 732) si l’accueil change.
5. Budgets du § 13 mesurés si la page porte la 3D ou change de poids.
6. Tout changement visible du design : trois propositions vraiment différentes, montrées en planches d’images (`scripts/design/planches.ts`), et en vidéo seulement quand il faut juger un mouvement (`scripts/design/filmer.ts`, vérifiée image par image par `scripts/design/verifier-film.ts`) ; une seule question au propriétaire.
7. Les mesures datées dans `journal-design.md` ; cette charte mise à jour si une règle change.

Les outils de `scripts/design/` donnent leur mode d’emploi en tête de fichier. Ils mesurent le build de production local (port 3101) et écrivent leurs mesures hors du dépôt, dans le dossier temporaire. Sous Git Bash, on les lance avec `MSYS_NO_PATHCONV=1` (pièges 17 et 31 de `specs/001-sovermap/pieges-connus.md`).
