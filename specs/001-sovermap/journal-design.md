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
- **La carte des territoires choisie, mise en place** (04/12/2026, proposition A du propriétaire, branche `feat/c4-territoires` ; Lighthouse 13.6.0 et `scripts/design/vitesse.ts`, Edge sans fenêtre, médiane de 5 passages, build local de production, données locales du 02/12 avec la répartition de chaque territoire calculée comme la collecte l'écrira ; la machine travaillait avec d'autres agents : le LCP d'une même page, inchangée, variait de 684 à 1 232 ms d'un passage à l'autre, d'où des tours entrelacés avant/après) : **Contrastes de l'échelle** (`scripts/design/contrastes.ts`) : texte 8,49, 6,50 et 4,94:1 sur les classes 0 à 2 (`encre`), 4,79 et 7,36:1 sur les classes 3 et 4 (`sur-accent`) ; contre le fond 1,29 à 5,90:1, entre classes voisines 1,31 à 1,73:1 (la couleur n'est jamais seule). **Poids** : JavaScript compressé de `/territoires` 155 Ko (aujourd'hui 146 ; la proposition, 157), des pages de région et de département 155 (146), de l'accueil 158 (158 : les textes de la carte n'y sont plus, `lib/i18n/navigateur-territoires.ts`) ; HTML de `/territoires` 331 077 octets, 108 701 compressés (264 Ko et 94 avant), de `/regions/53-bretagne` 107 916 compressés, de `/departements/35-ille-et-vilaine` 125 564 ; index des communes 555 272 octets, 172 066 compressés, 0,25 s à froid et 0,03 s ensuite. **Lighthouse** (mobile, 5 passages) : `/territoires` 95 avant (LCP 1 225 ms, temps de blocage 239 ms), 89 après (1 423 ms, 442 ms) ; l'accueil, que rien ne touche, 85 avant et 77 après : l'écart des deux builds est du bruit de la machine. **Vitesse** (Pixel 7, 4G, processeur ×4), trois tours entrelacés avant/après, LCP de `/territoires` : 1 068 → 1 120 ms, 1 108 → 996 ms ; des départements : 1 260 → 1 324, 1 308 → 1 016 ; de l'accueil : 1 232 → 1 060, 964 → 860 ; CLS 0 partout. **INP** : 352 ms sur un appui sur la carte, 392 ms sur un département, 352 ms sur un autre, 136 ms sur le bouton « + » (le cadrage seul) : au-dessus du budget de 100 ms, alors que la proposition annonçait 80 ms sur une machine calme ; le coût est dans le choix d'un territoire (recolorer les 101 formes, tracer le contour choisi, rendre le panneau), pas dans le déplacement de la vue. **Verdict** : budgets de JavaScript, de CLS et de LCP tenus ; l'INP est à remesurer sur une machine calme et, s'il reste au-dessus de 100 ms, à alléger avant la mise en production (contour choisi moins lourd, recoloration par classe CSS sur le conteneur au lieu de 101 écritures).
- **L'INP de la carte, repris après la relecture** (04/12 au 05/12/2026 ; même protocole, build local de production, branche et proposition A mesurées tour à tour dans le même créneau, mêmes données) : sur une machine chargée, 304 et 312 ms pour la branche contre 296 et 304 ms pour la proposition (aucune régression : la proposition annonçait 80 ms sur une machine calme, et ne le tient pas dans ces conditions) ; la trace dit où va le temps (profil V8 : le JavaScript propre pèse quelques millisecondes, tout le reste est du rendu natif ; l'appui coûte environ 100 ms avant son premier gestionnaire, 60 ms de gestionnaire et de rendu de React, 36 ms de calcul des styles, 37 de mise en page, 30 à 40 de peinture). Corrections apportées : la bulle se place à l'image suivante (plus de mise en page forcée dans le gestionnaire), les formats de nombres sont construits une fois (un `Intl.NumberFormat` par ligne et par appel pesait), les listes de départements et de communes sont triées une fois, le choix s'applique après l'image suivante et la vue ne commence à bouger que l'image d'après (l'écriture du `viewBox` refait la mise en page des 101 formes à contour non mis à l'échelle). Résultat sur une machine calme : branche 136 puis 88 ms (dix passages : médiane 108 ms, de 80 à 288), proposition 144 puis 152 ms (médiane 144) ; bouton « + » : 40 à 48 ms contre 136 à 144. L'INP n'est donc tenu qu'en partie : la tâche n'est pas cochée (tasks.md).
