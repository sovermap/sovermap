# Journal de design

Les mesures de design, avec leur date, leur protocole et leur résultat. Seules les mesures de la direction choisie entrent dans `feat/t1-socle` (E.2). Les mesures des prototypes restent sur la branche locale `proto/t1`.

## Protocole (brief D.4, cahier §8.9)

- **Largeurs**, sans défilement horizontal : 360, 390, 412, 768, 1024, 1280, 1440, 1707 × 799 et 1920 px.
- **Navigateurs** : Edge (`channel: 'msedge'`), Firefox, WebKit (Playwright).
- **Accessibilité** : axe, 0 violation sérieuse ou critique ; contrastes mesurés (4,5:1 pour le texte, 3:1 pour les contrôles).
- **Vitesse de l'accueil** : LCP ≤ 1,8 s, CLS ≤ 0,02, INP ≤ 100 ms.
  - Conditions : profil Pixel 7, « Fast 4G », processeur × 4, cache froid, médiane de 5 passages.
  - Le LCP porte sur le texte. La 3D a son propre budget, mesuré.
- **3D** : images par seconde à l'ordinateur (cible 60) et en émulation de téléphone (au moins 30).
- **Poids** : JavaScript par route.
- **Console** : aucune erreur.

## Mesures

<!-- brume-douce : début -->
## Brume douce, direction retenue : contrôles D.4 (ARRÊT 2 quater, avant E.2)

Choisie le 19/11/2026 (ARRÊT 2 quater). Mesures faites sur la branche locale des prototypes (`/proto/bd`), sur la version finale de la direction, avec le protocole ci-dessus et les outils de `scripts/design/` ; portées ici en E.2.

| Date | Version | Écran | Mesure | Valeur | Conditions | Preuve |
|------|---------|-------|--------|--------|------------|--------|
| 19/11/2026 | Brume douce | 7 écrans | Défilement horizontal (9 largeurs) | aucun | Edge, Firefox, WebKit | scripts/design/controles.ts |
| 19/11/2026 | Brume douce | 7 écrans | axe, violations sérieuses ou critiques | 0 | Edge, Firefox, WebKit, 390 et 1707 px | scripts/design/controles.ts |
| 19/11/2026 | Brume douce | 7 écrans | Erreurs de console ; requêtes vers un autre domaine | 0 ; 0 | Edge, Firefox, WebKit | scripts/design/controles.ts |
| 19/11/2026 | Brume douce | Accueil | Premier écran : question, chiffre, recherche, globe entier, « Recentrer » ; au téléphone, globe juste après le chiffre et sa définition, recherche sous le globe ; étiquettes sans chevauchement | 1707 × 799 : tient ; 1920 × 1080 : tient ; 360 × 732 : tient | Edge sans fenêtre, après le tracé des fils | scripts/design/premier-ecran.ts |
| 19/11/2026 | Brume douce | Accueil | Étiquettes du globe : l'une sur l'autre ; hors de l'ordre nord-sud ; filet croisé ; sur un fil (glissements compris) | 0 ; 0 ; 0 ; 0 (234 relevés) | Téléphone (Pixel 9) et ordinateur (1707 × 799), 12 s de rotation, un relevé toutes les 100 ms | scripts/design/etiquettes.ts |
| 19/11/2026 | Brume douce | Accueil | LCP (sur le texte) | 724 ms | Pixel 7, Fast 4G, processeur × 4, cache froid, médiane de 5 | scripts/design/vitesse.ts |
| 19/11/2026 | Brume douce | Accueil | CLS | 0 | Pixel 7, Fast 4G, processeur × 4, cache froid, médiane de 5 | scripts/design/vitesse.ts |
| 19/11/2026 | Brume douce | Accueil | INP (deux touchers) | 72 ms | Pixel 7, Fast 4G, processeur × 4, cache froid, médiane de 5 | scripts/design/vitesse.ts |
| 19/11/2026 | Brume douce | Accueil | JavaScript transféré : avant le chargement ; 3D, après | 163 Ko ; 136 Ko | Pixel 7, Fast 4G, processeur × 4, cache froid, médiane de 5 | scripts/design/vitesse.ts |
| 19/11/2026 | Brume douce | `/` | JavaScript transféré (compressé) | 299 Ko | Edge, sans bridage, 3D comprise sur l'accueil | scripts/design/vitesse.ts |
| 19/11/2026 | Brume douce | `/site/www.impots.gouv.fr` | JavaScript transféré (compressé) | 163 Ko | Edge, sans bridage, 3D comprise sur l'accueil | scripts/design/vitesse.ts |
| 19/11/2026 | Brume douce | `/pourquoi` | JavaScript transféré (compressé) | 163 Ko | Edge, sans bridage, 3D comprise sur l'accueil | scripts/design/vitesse.ts |
| 19/11/2026 | Brume douce | `/ministere/enseignement-superieur-recherche` | JavaScript transféré (compressé) | 163 Ko | Edge, sans bridage, 3D comprise sur l'accueil | scripts/design/vitesse.ts |
| 19/11/2026 | Brume douce | Accueil | Images par seconde de la 3D, ordinateur | 211 (médiane), 189 au plus bas ; densité 1,5 | Edge sans fenêtre, ANGLE (Intel, Intel(R) UHD Graphics (0x00004688) Direct3D11 vs_5_0 ps_5_0, D3D11), sans synchronisation sur l’écran, 1707 × 799 px, échelle 1,5, 12 s de rotation | scripts/design/fps.ts |
| 19/11/2026 | Brume douce | Accueil | Images par seconde de la 3D, téléphone | 214 (médiane), 154 au plus bas ; densité 2 | Pixel 9 émulé, processeur × 4, 12 s de rotation | scripts/design/fps.ts |
| 19/11/2026 | Brume douce | Vidéo ordinateur | Images répétées ou sautées pendant les mouvements | aucune (9 mouvements, 1439 images à 30 par seconde, 2560 × 1198 px) | Horloge virtuelle, une image tous les 1/30 s, mesure sur le MP4 | scripts/design/verifier-film.ts |
| 19/11/2026 | Brume douce | Vidéo téléphone | Images répétées ou sautées pendant les mouvements | aucune (10 mouvements, 1496 images à 30 par seconde, 1080 × 2196 px) | Horloge virtuelle, une image tous les 1/30 s, mesure sur le MP4 | scripts/design/verifier-film.ts |
| 19/11/2026 | Brume douce | Accueil | Contrastes mesurés sur l'image : fond #D7DADD (clarté OKLCH 0,887) ; texte, texte secondaire, accent, globe | 10,98:1 ; 5,4:1 ; 5,9:1 ; 14,3:1 | Ordinateur, 1707 × 799, échelle 1,5 ; cœur des lettres contre une plage du fond | scripts/design/contrastes-image.ts |

### Contrastes et clarté du fond de Brume douce (WCAG 2.2 ; OKLCH ; jetons, et globe mesuré sur l’image)

```
Brume douce · fond #D7DADD, clarté OKLCH 0,887 · globe rendu #05080B, clarté 0,132 (mesurée sur l'image)
   encre / fond                     10,98:1 OK (texte, seuil 4,5)
   discret / fond                   5,40:1 OK (texte, seuil 4,5)
   accent / fond                    5,90:1 OK (texte, seuil 4,5)
   encre / surface                  11,65:1 OK (texte, seuil 4,5)
   discret / surface                5,72:1 OK (texte, seuil 4,5)
   encre / surface-2                10,05:1 OK (texte, seuil 4,5)
   discret / surface-2              4,94:1 OK (texte, seuil 4,5)
   accent / surface                 6,26:1 OK (texte, seuil 4,5)
   sur-accent / accent              7,36:1 OK (texte, seuil 4,5)
   controle / fond                  5,40:1 OK (contrôle, seuil 3)
   controle / surface               5,72:1 OK (contrôle, seuil 3)
   fil hors UE #466FFF / globe      4,76:1 OK (objet graphique, rendu, seuil 3)
   fil UE #AAB7C4 / globe           9,83:1 OK (objet graphique, rendu, seuil 3)
   côtes #9BA5AF / globe            8,03:1 OK (objet graphique, rendu, seuil 3)
   filets #C0CCD8 / globe           12,30:1 OK (objet graphique, rendu, seuil 3)
   globe rendu / fond de page       14,30:1 (information, sans seuil : le halo, les côtes et les fils dessinent le globe)
```
<!-- brume-douce : fin -->

## Chantier 2, partie D : premières versions des pages du site complet (22/11/2026, build local porte ouverte, données du jour 1)

Mesuré par `scripts/design/vitesse.ts` (Pixel 7, « Fast 4G », processeur × 4, cache froid, médiane de 5 passages) et `scripts/design/controles.ts` (Edge, Firefox, WebKit ; 9 largeurs de 360 à 1 920 px ; axe à 390 et 1 707 px), branche `feat/c2-site-donnees`.

| Page | LCP | CLS | INP | JavaScript (compressé) |
|---|---|---|---|---|
| `/` (l'Atlas, porte ouverte) | 620 ms (la définition du chiffre) | 0 | 56 ms (le champ de recherche) | 158 Ko avant le chargement, 136 Ko de 3D après |
| `/radiographie/impots.gouv.fr` | 616 ms | 0 | non mesuré | 145 Ko |
| `/ministeres/ministere-de-la-culture` | 628 ms | 0 | non mesuré | 144 Ko |

Budgets (DESIGN.md § 13) : LCP 1,8 s, CLS 0,02, INP 100 ms au plus : tenus. Contrôles sur 11 pages : 0 défilement horizontal, 0 erreur de console, 0 requête vers un autre domaine ; axe : 0, après la correction des blocs de commandes de la Radiographie (`scrollable-region-focusable`, six fois à 390 px avant). Le serveur local lit les données sur GitHub : le premier rendu d'une page n'est pas compté (une requête de mise en route avant les passages).

Images par seconde du globe de l'Atlas, avec les fils du jour 1 (`scripts/design/fps.ts`, Edge sans fenêtre, ANGLE Intel UHD Graphics, Direct3D 11, 12 s de rotation lente) : ordinateur 240 (au plus bas 240, densité 1,5) ; Pixel 9 émulé, processeur × 4 : 234 (au plus bas 225, densité 2). Cibles : 60 et 30.

## Chantier 2 : la page des démarches (24/11/2026, build local porte ouverte, données d'essai et vrai référentiel)

- Le tableau des démarches suit DESIGN.md § 6 : un nom d'hôte ne se coupe qu'après un point (`Valeur`, police à chasse fixe), jamais au milieu d'un mot. Avec le vrai référentiel (édition 15), le plus long morceau d'un nom fait 35 signes, environ 294 px à 14 px : entre 641 et environ 850 px de large, le tableau dépasse son cadre et y défile de côté (un cadre nommé, atteignable au clavier) ; au-delà, il tient ; au téléphone (40 rem ou moins), les lignes s'empilent et rien ne défile. C'est le prix voulu de la règle des coupures (la relecture finale de la PR du site).
- Au téléphone, l'accent « hors UE » reste sur la colonne du siège (DESIGN.md § 1.2) : cela vaut aussi pour les tableaux des domaines des communes, des départements et des groupements.

## Chantier 3 : le site entier sur les vraies données (29/11/2026, build local porte ouverte, jour 8 du 28/11)

L'état publié du jour 8 lu dans un dossier local (`SOVERMAP_DONNEES_LOCALES`), l'adresse du site posée au build (`NEXT_PUBLIC_SITE_URL=https://sovermap.com`) ; jamais déployé.

- **Contrôles** (E.1, `scripts/design/controles.ts`) : 28 pages (l'accueil et l'Atlas, un pays, une radiographie en « Simple », en « Expert » par l'adresse et par son lien, les ministères, un ministère, « Comparer deux ministères », les exploitants, un exploitant, les territoires, les démarches, le journal, un jour du journal, la qualité, les données, douze pages de texte, la page 404) × Edge, Firefox et WebKit × 9 largeurs de 360 à 1 920 px : 0 défilement horizontal, 0 violation axe grave ou critique (390 et 1 707 px), 0 erreur de console, 0 requête vers un autre domaine.
- **Vitesse** (E.8, `scripts/design/vitesse.ts`, Pixel 7, « Fast 4G », processeur × 4, cache froid, médiane de 5 passages) : `/` LCP 604 ms, CLS 0, INP 72 ms (le champ de recherche), JavaScript 163 Ko avant le chargement et 136 Ko de 3D après ; `/radiographie/economie.gouv.fr` LCP 620 ms, CLS 0, 154 Ko ; `/ministeres/ministere-de-la-culture` LCP 632 ms, CLS 0, 154 Ko. Budgets tenus. Requêtes d'une première vue (Edge, profil Pixel 7, jusqu'au réseau calme) : accueil 18, dont 3 du globe après le premier affichage (15 avant : la décision du point 18) ; radiographie 16 ; ministère 15 ; Méthode 15.
- **Lighthouse 13.6.0** (G.5, en local, Edge sans fenêtre, profil mobile par défaut) : radiographie 99, 100, 100, 100 (performance, accessibilité, bonnes pratiques, référencement) ; ministère 100 partout ; Méthode 99, 100, 100, 100 ; accueil 89, 100, 100, 100 avant la retouche du globe (temps de blocage 450 ms : deux tâches longues du globe, 214 et 198 ms, la construction de la scène puis la compilation de ses shaders dans la première image), puis, médiane de 5 passages, 95, 100, 100, 100 (96, 95, 95, 95, 90 ; temps de blocage 250 à 270 ms ; tâches du globe 76 à 116 ms). La retouche : les shaders se compilent sans tenir le fil principal (`compileAsync` de three.js, extension `KHR_parallel_shader_compile` ; sans elle, three.js tient le programme pour prêt aussitôt), et le fil principal respire entre la construction et la compilation. Le globe rendu ne change pas (`scripts/design/rendu-globe.ts` : #05070A contre #05080B de DESIGN.md, contraste avec la page 14,37:1 contre 14,30:1).
- **Parcours du build** (G.6 et H.4) : 2 274 pages lues, dont les 2 128 adresses du plan du site, et les liens de chacune ; 6 016 radiographies liées, toutes dans la liste des domaines du jour (les indexables lues, un échantillon des autres) : 0 lien interne cassé ; chaque page HTML a un titre, une description, un seul H1, une adresse canonique absolue (`https://sovermap.com/…`) et une image de partage ; 0 titre et 0 description en double parmi les pages indexables ; 0 page indexable hors du plan du site ; 0 page du plan en `noindex`.

## Chantier 3 : la production ouverte (02/12/2026, https://sovermap.com, données du jour 12)

- **Lighthouse 13.6.0** (Edge sans fenêtre, profil mobile par défaut, médiane de 5 passages, sur le site public, avant les pages anglaises) : accueil 97, 100, 100, 100 (performance : 97, 98, 97, 97, 99) ; LCP 924 ms, temps de blocage 184 ms, CLS 0. Les tests en ligne du même jour (Observatory, SSL Labs, internet.nl) : `SECURITY.md`.
- **Après les pages anglaises** (03/12/2026, 00:20 UTC, même protocole, le serveur TypeScript de l'éditeur arrêté : il occupait un cœur depuis le 01/12) : accueil français 91, 100, 100, 100 (performance : 95, 79, 93, 87, 91 ; temps de blocage 370 ms, LCP 930 ms) ; accueil anglais 87, 100, 100, 100 (92, 87, 82, 90, 85 ; temps de blocage 500 ms, LCP 927 ms) ; CLS 0. Le temps de blocage du français double depuis la veille (184 → 370 ms), malgré la variance du poste : à étudier (l'hydratation de l'Atlas avec sa langue).

- **La vitesse de l'accueil, mesurée de nouveau** (04/12/2026, F.11 du chantier 4 ; Lighthouse 13.6.0, Edge sans fenêtre, profil mobile par défaut, médiane de 5 passages, build local de production de `main` après les PR 40 et 43, données locales du 02/12) : accueil français 93 (92, 93, 94, 93, 94 ; temps de blocage 305 ms, LCP 760 ms), accueil anglais 89 (89, 89, 91, 89, 90 ; temps de blocage 451 ms, LCP 759 ms), CLS 0. Les deux pages chargent les mêmes 18 fichiers (484 Ko) à deux fichiers d'erreur de 1,7 Ko près ; aucun message de console ; l'écart entre les langues est un effet de seuil du temps de blocage (le nombre de tâches au-delà de 12,5 ms réelles, 16 contre 14), pas un poids de l'anglais : la majeure partie du temps de script est l'hydratation de l'accueil (fichier d'application de 34 Ko, 2,9 s simulées sous le ralentissement ×4) et l'exécution de React et de Next (229 Ko). Cible de 95 non atteinte ; la réponse est la mise en place du globe choisi (îlots clients hydratés au repos ou à la visibilité), à remesurer avec ce protocole.
- **Les propositions de design du 04/12/2026** (règle 0.4 ; films dans `Téléchargements\Sovermap-C3\propositions\`, mesures Pixel 7, 4G, médiane de 5) : globe A 298 Ko de JavaScript, LCP 668 ms ; B 156 Ko, 716 ms ; C 153 Ko, 624 ms ; D 300 Ko, 804 ms (l'accueil d'aujourd'hui : 299 Ko, 724 ms) ; territoires A 157 Ko, 640 ms ; B 153 Ko, 676 ms ; C 157 Ko, 612 ms ; D 154 Ko, 628 ms (aujourd'hui 146 Ko, 576 ms) ; logo : JavaScript identique, LCP de l'accueil 616 à 636 ms (604) ; historique : LCP 656 à 720 ms (640), JavaScript +0 à 3 Ko ; CLS 0 partout.

## Chantier 4 : le logo A + D, mis en place (04/12/2026, build local de production, données locales du 02/12)

Décision du propriétaire le 04/12/2026 (règle 0.4) : « A + D : le signe à gauche du mot dans l’en-tête et le pied (A), et aussi le repère à gauche du titre des pages, avec l’arc qui passe au cobalt quand la page parle d’un fil hors UE (D) ». En place : un seul composant (`components/coque/Logo.tsx`), la forme d’onglet sous 40 px et le dessin fidèle à partir de 40 px ; le signe dans l’en-tête (26 px), le pied (22 px) et la page introuvable (72 px, fidèle) ; le repère (0,8 em du titre, 26 à 42 px, forme d’onglet) à gauche du titre des 17 familles de pages, en français et en anglais ; l’arc à l’accent sur l’Atlas, un pays, une société ou une radiographie hors UE, avec la ligne qui le dit en mots (`coque.filHorsUE`). Les icônes et les images de partage ne changent pas ; aucune adresse nouvelle (la porte, `probe:prod` et `ADRESSES_PORTE` ne bougent pas). La règle de l’accent (`DESIGN.md` § 1, principe 2, et § 5) est élargie au repère, avec sa raison, ses conditions et les endroits où l’accent ne doit toujours pas être ; la Méthode la dit en une phrase dans les deux langues.

- **Contrastes** (WCAG 2.2, `scripts/design/contrastes.ts` et, dans le navigateur, `e2e-site/logo.spec.ts` sur l’Atlas, un pays, une société et une radiographie hors UE) : l’arc d’accent contre le fond de page 5,90:1 (contre `surface` 6,26:1), seuil 3:1 des objets graphiques ; le signe en encre sur le fond 10,98:1 ; contre l’anneau en encre du même signe, l’arc d’accent n’est qu’à 1,86:1, d’où la ligne en mots ; l’accent sur un fond sombre 1,94:1 : il n’y est jamais posé (le favicon n’a pas d’accent).
- **Vitesse** (`scripts/design/vitesse.ts`, Pixel 7, « Fast 4G », processeur × 4, médiane de 5) : `/` LCP 712 ms, `/en` 672 ms, `/pays/etats-unis` 656 ms, **CLS 0** ; JavaScript inchangé (158 Ko avant le chargement, 136 Ko après ; une page de pays 146 Ko). **Lighthouse 13.6.0** (Edge sans fenêtre, profil mobile par défaut, médiane de 5, machine au calme, build local de `main` à `6c9af3360` puis de la branche) : accueil français 94 avant et 94 après (temps de blocage 294 et 275 ms), accueil anglais 87 avant et 87 après (510 et 530 ms), CLS 0. Le LCP simulé passe de 756 à 907 ms (français) et de 759 à 908 ms (anglais) : il est égal au premier affichage, et le HTML compressé de l’accueil passe de 12,1 à 13,7 Ko (anglais : 12,6 à 14,1 Ko), au-delà de ce que tient la première fenêtre du réseau simulé : un aller-retour de 150 ms de plus dans la simulation de Lighthouse, qui ne se voit pas dans la mesure réelle (`vitesse.ts`).
- **Tests** : `tests/logo-composant.test.ts` (les deux dessins par taille, le repère toujours en forme d’onglet, l’arc d’accent, les mots dans les deux langues) ; `e2e-site/logo.spec.ts` (ordinateur et Pixel 7, français et anglais : le repère sur les 17 familles, `aria-hidden`, le titre garde son nom ; l’arc d’accent seulement sur une page qui parle d’un fil hors UE, avec sa ligne et un contraste d’au moins 3:1 ; le signe de l’en-tête et du pied de la couleur du texte ; le dessin fidèle de la page introuvable ; aucun décalage de mise en page) ; un test de la branche `main` (la marque française d’un nom de ministère) attend maintenant le repère dans le titre. `npm run e2e:site` 332 verts (2 ignorés), `npm run e2e` 348 verts.
- **Réserves de la proposition D, toujours vraies** : la page Qualité, la page Démarches et les pages de texte (sauf la Méthode) n’ont pas de repère (17 familles, comme choisi) ; sur un titre en deux lignes, le signe reste à la première.
