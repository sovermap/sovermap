# Audit d’accessibilité de Sovermap · RGAA 4.1.2

Audit interne du **29 novembre 2026** (chantier 3, G.3), fait par l’éditeur avec l’outil d’intelligence artificielle qui a écrit le site, sur le build de production local, porte ouverte, avec les vraies données du jour 8 (28/11/2026). Référentiel : RGAA 4.1.2, critères et tests lus le 29/11/2026 sur accessibilite.numerique.gouv.fr (la version 5 y est annoncée pour la fin de 2026). La déclaration qui en découlait (la page `/accessibilite`) est retirée depuis le 04/12/2026 (`docs/juridique.md` § 2.4) ; l’audit et les tests restent.

**Résultat : 69 critères applicables, 69 respectés (100 %) ; 37 sans objet ; aucune non-conformité, aucune dérogation.** Ce résultat est celui d’un audit interne, sans valeur de certification ; aucune déclaration n’en est tirée depuis le 04/12/2026 (`docs/juridique.md` § 2.4).

**Limites, dites franchement** : aucun auditeur indépendant n’a refait cet audit ; aucun lecteur d’écran réel n’a servi (un lecteur d’écran virtuel, dans les tests) ; aucun essai sur un téléphone réel n’a été fait à cette date. Un défaut qui aurait échappé à l’audit se signale par la page Corrections.

## Échantillon

`/` (l’Atlas et sa recherche), `/radiographie/economie.gouv.fr` (« Simple ») et `?mode=expert`, `/ministeres`, `/ministeres/ministere-de-la-culture`, `/ministeres/comparer?a=…&b=…`, `/societes/akamai-international-bv`, `/pays/etats-unis`, `/territoires`, `/qualite`, `/donnees`, `/methode`, `/mentions-legales`, `/plan-du-site`, `/corrections` (« Signaler une erreur », la page de contact ; ajoutée le 30/11/2026, après la relecture neuve de la PR n° 9 : la méthode du RGAA la demande quand elle existe), une page 404.

**Les pages anglaises** (plan K, 30/11/2026) : les mêmes 16 pages sous `/en` (la déclaration d'accessibilité, retirée le 04/12/2026, n'en fait plus partie), sur le build local porte ouverte de la branche de l'anglais, vraies données du jour 8 : langue anglaise déclarée (`lang="en"`, les mots français des données en `lang="fr"`), titres, repères, lien d’évitement, clavier sans piège ni contour manquant, 320 px, texte à 200 % : rien à signaler (l’outil compte comme « coupé », à l’espacement agrandi, le texte du globe masqué à l’écran pour les lecteurs d’écran, classe `.cache` : voulu) ; html-validate : 0 message sur 17 pages ; 814 liens : aucun intitulé générique ni ambigu.

## Outils et preuves

- **Contrôles du site** (`scripts/design/controles.ts`) : 28 pages × Edge, Firefox et WebKit × 9 largeurs de 360 à 1 920 px : 0 défilement horizontal, 0 violation axe-core grave ou critique (390 et 1 707 px), 0 erreur de console, 0 requête vers un autre domaine.
- **Audit automatique de l’échantillon** (un outil du dossier temporaire du chantier, Edge) : langue, titre, titres, repères, lien d’évitement, images, liens, champs et étiquettes, tableaux, cadres, identifiants en double, parcours au clavier (contour visible à chaque arrêt, aucun piège), 320 px, texte à 200 % (640 px), espacement du texte (WCAG 1.4.12). Cet outil reste hors du dépôt, et les contrôles du dépôt vont de 360 à 1 920 px : la largeur de 320 px n’est vérifiée que par lui, aux dates de l’audit. `/corrections`, le 30/11/2026 (build local, vraies données du jour 8) : langue, titre, un seul `<h1>`, titres sans saut, repères, lien d’évitement, 32 liens, aucun champ ni tableau ni image, 25 arrêts au clavier sans piège ni contour manquant, 320 px, 200 % et espacement : rien à signaler ; html-validate : 0 message ; ses 32 liens : aucun intitulé générique ni ambigu (relevé refait sur un build porte ouverte, après une première passe qui avait lu par erreur la page 404 d’un build porte fermée) ; sa lecture (titres, listes) : comme les autres pages de texte.
- **Validité du code** : html-validate 11.23.0, préréglage « standard » : 0 erreur sur les 16 pages (les 15 du 29/11/2026, puis « Signaler une erreur » le 30/11/2026 ; un fichier fautif d’essai est bien refusé).
- **Lecteur d’écran virtuel** : `e2e-site/lecteur-ecran.spec.ts` (Guidepup Virtual Screen Reader 0.33.0) lit l’Atlas, une radiographie, un ministère et la Méthode d’un bout à l’autre, à l’ordinateur et au téléphone.
- **Liens** : 701 liens de l’échantillon lus (669 le 29/11/2026, puis les 32 de « Signaler une erreur » le 30/11/2026) : aucun intitulé générique (« ici », « voir »…), aucun même intitulé vers deux cibles dans une page ; un parcours du site entier : 0 lien interne cassé (`journal-design.md`).
- **Contrastes** : mesurés sur l’image, texte et éléments graphiques (`journal-design.md`, `scripts/design/contrastes.ts`).
- **Menus** : 15 captures de l’en-tête et du pied, avant et après leur passage en listes : identiques, octet pour octet.

## Corrections faites pendant l’audit

| Critère | Constat | Correction |
|---|---|---|
| 5.4 | Les tableaux suivaient leur titre sans lui être liés. | `aria-labelledby` vers leur titre ; un test l’exige de chaque tableau. |
| 1.9 | Les cartes des territoires et les groupes de la constellation (remplacée depuis par un tableau), légendés, n’étaient pas des groupes nommés. | `role="group"` et `aria-label` égal à la légende ; un test l’exige. |
| 12.1 | Un seul système de navigation vers toutes les pages (le menu) : la recherche trouve des domaines, pas des pages. | Une page « Plan du site », au pied de chaque page. |
| 9.3 | Le menu et le pied de page : des suites de liens sans liste. | Des listes sans boîte (`display: contents`), rôles dits : rien ne change à l’écran. |
| 9.4 | Trois citations courtes tapées avec leurs guillemets. | Un segment « citation » rendu par `<q>`. |
| 8.7 | Un titre anglais (une page de la documentation de Vercel) dans un texte français. | Dit en français. |
| 11.10 | Les deux choix de « Comparer deux ministères », nécessaires, n’étaient pas déclarés obligatoires. | Attribut `required`, à côté de la consigne de la page. |

## La grille

C : conforme ; NA : sans objet.

### 1. Images

| Critère | Résultat | Preuve |
|---|---|---|
| 1.1 Alternative des images d’information | C | Le globe (son nom et la description qui le suit), le tableau des exploitants d’un ministère (de vrais en-têtes, nommé par sa phrase) ; aucune `<img>` sans `alt`. |
| 1.2 Images de décoration ignorées | C | Les pictogrammes SVG portent `aria-hidden="true"`. |
| 1.3 Alternatives pertinentes | C | Elles disent ce que montre l’image (lues une à une). |
| 1.4 CAPTCHA, image-test | NA | Aucun. |
| 1.5 Accès alternatif au CAPTCHA | NA | Aucun. |
| 1.6 Description détaillée si nécessaire | C | Le tableau des pays (globe), la liste des domaines par exploitant (page d’un ministère), les listes des territoires (cartes), sur la même page. |
| 1.7 Description détaillée pertinente | C | Elle donne les mêmes chiffres et les mêmes noms. |
| 1.8 Images texte | NA | Aucune image de texte dans les pages. |
| 1.9 Légendes reliées à leur image | C | Après correction. |

### 2. Cadres

| Critère | Résultat | Preuve |
|---|---|---|
| 2.1 Titre de cadre | NA | Aucun cadre. |
| 2.2 Titre de cadre pertinent | NA | Aucun cadre. |

### 3. Couleurs

| Critère | Résultat | Preuve |
|---|---|---|
| 3.1 Information pas donnée par la seule couleur | C | La catégorie « hors UE » est écrite en texte (colonne du pays du siège) ; le tableau des exploitants écrit le siège de chacun. |
| 3.2 Contraste du texte | C | 4,5:1 au moins, mesuré (`journal-design.md`). |
| 3.3 Contraste des composants et des graphiques | C | 3:1 au moins, mesuré, dont le globe rendu (14,37:1 contre la page). |

### 4. Multimédia

| Critère | Résultat | Preuve |
|---|---|---|
| 4.1 à 4.7 Médias temporels | NA | Aucune vidéo, aucun son. |
| 4.8 Alternative d’un média non temporel | C | Le globe : le tableau des pays. |
| 4.9 Alternative pertinente | C | Les mêmes chiffres. |
| 4.10 Son déclenché automatiquement | NA | Aucun son. |
| 4.11 Média temporel contrôlable | NA | Aucun. |
| 4.12 Média non temporel contrôlable au clavier | C | Les boutons « Recentrer » et « Explorer le globe » ; le tableau des pays pour le reste. |
| 4.13 Compatible avec les technologies d’assistance | C | Le globe a son nom ; son équivalent est en texte. |

### 5. Tableaux

| Critère | Résultat | Preuve |
|---|---|---|
| 5.1 Résumé d’un tableau complexe | NA | Aucun tableau complexe. |
| 5.2 Résumé pertinent | NA | Aucun. |
| 5.3 Tableau de mise en forme linéarisé | NA | Aucun tableau de mise en forme. |
| 5.4 Titre associé | C | Après correction. |
| 5.5 Titre pertinent | C | Le titre dit ce que liste le tableau. |
| 5.6 En-têtes déclarés | C | `<th>` partout. |
| 5.7 Cellules associées à leurs en-têtes | C | `scope` sur chaque `<th>`. |
| 5.8 Tableau de mise en forme sans élément de données | NA | Aucun. |

### 6. Liens

| Critère | Résultat | Preuve |
|---|---|---|
| 6.1 Liens explicites | C | 701 liens lus : aucun intitulé générique ni ambigu. |
| 6.2 Intitulé de chaque lien | C | Aucun lien vide. |

### 7. Scripts

| Critère | Résultat | Preuve |
|---|---|---|
| 7.1 Compatibles avec les technologies d’assistance | C | Des éléments natifs (boutons, liens, `details`), un champ de recherche étiqueté ; le bouton « Explorer » change son intitulé. |
| 7.2 Alternative à un script | NA | Le contenu est dans le HTML. |
| 7.3 Contrôlables au clavier et à la souris | C | Parcours au clavier sans piège ; le globe a ses boutons et son tableau. |
| 7.4 Changement de contexte annoncé | C | Aucun changement sans action ; « Comparer » part par son bouton. |
| 7.5 Messages de statut | C | Le nombre de résultats de la recherche (`aria-live="polite"`). |

### 8. Éléments obligatoires

| Critère | Résultat | Preuve |
|---|---|---|
| 8.1 Type de document | C | `<!DOCTYPE html>`. |
| 8.2 Code valide | C | html-validate : 0 erreur. |
| 8.3 Langue par défaut | C | `lang="fr"`. |
| 8.4 Langue pertinente | C | Le français. |
| 8.5 Titre de page | C | Chaque page. |
| 8.6 Titre pertinent | C | Unique pour chaque page indexable (parcours du site). |
| 8.7 Changements de langue | C | Après correction ; « Data Privacy Framework », « Public Suffix List » : des noms propres. |
| 8.8 Code de langue valide | C | `fr`. |
| 8.9 Balises pour la seule présentation | C | Aucune. |
| 8.10 Sens de lecture | NA | Aucun changement. |

### 9. Structuration

| Critère | Résultat | Preuve |
|---|---|---|
| 9.1 Titres | C | Un seul H1, aucun saut de niveau. |
| 9.2 Structure du document | C | En-tête, navigation, contenu principal, pied de page. |
| 9.3 Listes | C | Après correction (les menus). |
| 9.4 Citations | C | Après correction. |

### 10. Présentation

| Critère | Résultat | Preuve |
|---|---|---|
| 10.1 Feuilles de style pour la présentation | C | Aucune mise en forme dans le HTML. |
| 10.2 Contenu visible sans styles | C | Rendu serveur ; contenu dans le HTML. |
| 10.3 Compréhensible sans styles | C | L’ordre du HTML est l’ordre de lecture. |
| 10.4 Texte agrandi à 200 % | C | Aucun débordement à 640 px. |
| 10.5 Couleurs de texte et de fond déclarées ensemble | C | Jetons de `app/globals.css`. |
| 10.6 Liens visibles dans le texte | C | Soulignés. |
| 10.7 Prise de focus visible | C | Un contour à chaque arrêt du parcours au clavier. |
| 10.8 Contenus cachés ignorés | C | Le menu compact replié et la barre masquée ne se lisent pas ensemble. |
| 10.9 Information pas donnée par la forme, la taille ou la position | C | Les catégories sont écrites. |
| 10.10 Idem, dans le code | C | Idem. |
| 10.11 Lisible à 320 px | C | Aucun défilement horizontal à 320 px. |
| 10.12 Espacement du texte | C | Rien de coupé ni de caché (le seul texte « coupé » est réservé aux lecteurs d’écran, à dessein). |
| 10.13 Contenus additionnels au survol ou au focus | NA | Aucun. |
| 10.14 Contenus additionnels en CSS | NA | Aucun. |

### 11. Formulaires

| Critère | Résultat | Preuve |
|---|---|---|
| 11.1 Étiquette de chaque champ | C | La recherche, les deux listes de « Comparer ». |
| 11.2 Étiquettes pertinentes | C | « Premier ministère », « Second ministère ». |
| 11.3 Étiquettes cohérentes d’une page à l’autre | NA | Aucun champ répété. |
| 11.4 Étiquette et champ accolés | C | Oui. |
| 11.5 à 11.7 Groupes de champs, légendes | NA | Deux listes aux étiquettes explicites : aucun regroupement nécessaire. |
| 11.8 Choix groupés dans une liste | NA | Une seule sorte de choix. |
| 11.9 Intitulés des boutons | C | « Comparer ». |
| 11.10 Contrôle de saisie | C | Après correction (`required`). |
| 11.11 Suggestions d’erreur | NA | Des listes fermées. |
| 11.12 Données juridiques ou financières | NA | Aucune. |
| 11.13 Finalité d’un champ personnel | NA | Aucune donnée personnelle demandée. |

### 12. Navigation

| Critère | Résultat | Preuve |
|---|---|---|
| 12.1 Deux systèmes de navigation | C | Le menu et le plan du site (après correction). |
| 12.2 Menu et navigation cohérents | C | Les mêmes sur chaque page. |
| 12.3 Plan du site pertinent | C | Il mène à chaque page (parcours). |
| 12.4 Plan du site atteignable de façon identique | C | Au pied de chaque page. |
| 12.5 Recherche atteignable de façon identique | C | Sur l’Atlas, premier lien du menu de chaque page. |
| 12.6 Zones de regroupement | C | Repères `banner`, `navigation`, `main`, `contentinfo`. |
| 12.7 Lien d’évitement | C | Premier élément lu, sa cible existe. |
| 12.8 Ordre de tabulation | C | Celui de la lecture. |
| 12.9 Aucun piège au clavier | C | Parcours complet de chaque page. |
| 12.10 Raccourcis clavier | NA | Aucun. |
| 12.11 Contenus additionnels atteignables au clavier | NA | Aucun. |

### 13. Consultation

| Critère | Résultat | Preuve |
|---|---|---|
| 13.1 Limite de temps | NA | Aucune. |
| 13.2 Nouvelle fenêtre sans action | NA | Aucune. |
| 13.3 Documents en téléchargement accessibles | C | Les fichiers ouverts (CSV et JSON) : du texte structuré, avec leur schéma. |
| 13.4 Version accessible équivalente | C | Les mêmes fichiers. |
| 13.5 Contenu cryptique | NA | Aucun. |
| 13.6 Alternative d’un contenu cryptique | NA | Aucun. |
| 13.7 Flashs | C | Aucun. |
| 13.8 Contenu en mouvement contrôlable | C | « Explorer le globe » arrête la rotation et « Terminer l’exploration » la relance ; le tableau des pays donne tout sans mouvement ; le mouvement réduit fige le globe. |
| 13.9 Orientation | C | Portrait et paysage. |
| 13.10 Gestes complexes | C | Glisser sur le globe : ses boutons et son tableau font la même chose. |
| 13.11 Actions déclenchées au relâchement | C | Des clics et des touches. |
| 13.12 Fonctions déclenchées par le mouvement de l’appareil | NA | Aucune. |
