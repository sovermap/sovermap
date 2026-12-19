# La rotation de la branche donnees

*Analysée et essayée le 19/12/2026 sur une copie (aucune écriture sur GitHub pour l'étude). Les tailles sont en Mo de 1 000 000 d'octets, comme le contrôle quotidien. Une estimation, pas une promesse : elle se refait avec les commandes du § 9.*

## En deux phrases

Retirer des fichiers ne fait pas maigrir un dépôt Git : seule une branche réécrite le fait. Quand le dépôt atteint 400 Mo, le workflow `Rotation` range d'abord tout l'historique de la branche `donnees` dans une archive vérifiée (une Release), puis repart d'un seul commit qui garde les fichiers du jour tels quels ; le dépôt cesse de grossir sans fin, et plus personne n'a rien à faire.

## Qui fait quoi, et avec quels droits (§ 10)

- **Le workflow** `.github/workflows/rotation.yml` part chaque soir à 21:07 UTC. Il ne tourne que depuis `main`. Sous 400 Mo, ou à moins de 14 jours de la dernière rotation, ou pendant une collecte, il ne fait rien. Chaque lundi à 21:37 UTC, le job `verifier` relit, sans rien écrire, que la clé passe encore, que son jeton porte les trois droits et pas un de plus, que l'environnement `rotation` n'est ouvert qu'à `main`, que la règle de `donnees` laisse passer l'application et que nulle autre règle ne la laisse passer (« et elle seule » ne se vérifie que si GitHub rend la liste des exceptions, voir § 10), et que ce que la décision du soir lit (la taille, la date de la dernière rotation, les exécutions en cours) se lit.
- **La clé** : la clé privée de l'application GitHub du projet est un secret de l'environnement `rotation` (nom du secret : `CLE_ROBOT`). Cet environnement n'est ouvert qu'à `main`. Un seul job du workflow, `reecrire`, la lit. Elle fabrique, dans le job, un jeton qui ne porte que l'écriture du contenu et des issues et la lecture des Actions, pour ce seul dépôt, et que rien d'autre ne voit.
- **La règle de `donnees`** (« ni suppression ni push forcé ») reste en place pour tout le monde. Une seule exception : l'application du projet peut la contourner, et seulement pour la branche `donnees`. Sans le jeton de l'application, aucune réécriture n'est possible.
- **Chaque rotation ouvre une issue** qui dit ce qui a été fait : les commits archivés, le nom et l'empreinte de l'archive, la tête avant et après, les tailles. Elle est fermée aussitôt si tout s'est bien passé. Si une étape échoue (un appel refusé, une archive qui ne se vérifie pas, une poussée refusée, la clé qui ne passe plus), l'issue reste ouverte et dit où ; un second échec s'ajoute en commentaire à la même issue. Seuls les refus d'avant tout dépôt d'archive (une collecte tourne, l'heure est proche d'un départ) sont silencieux : le soir suivant, le workflow recommence. Une fois l'archive déposée, le même refus (une collecte part, la branche a bougé) ouvre l'issue : l'archive déjà déposée est reprise au départ suivant. Cette issue n'envoie pas de courriel : le workflow recommence seul au départ suivant. Le courriel d'alerte du projet ne part que si la lecture du lundi de la clé de l'application et de ses droits échoue.
- **Un échec ne laisse rien de cassé** : la branche n'est modifiée que par la dernière étape, en une seule poussée atomique ; toute étape d'avant se refait sans dégât au départ suivant.

## 1. Où on en est (mesuré le 19/12/2026, 01:41 UTC)

- GitHub donne **171,9 Mo** pour tout le dépôt (`size` : 167 865 ko).
- Une copie miroir (`git clone --mirror`, une seule fois, dans un dossier temporaire) donne : la branche `donnees` pèse **165,9 Mo** (`git rev-list --objects --disk-usage donnees`, 34 commits, un par jour publié) ; tout le reste (`main`, les branches de travail, les demandes de fusion) pèse **10,1 Mo**.
- Le dernier état de `donnees` compte environ 83 400 fichiers, 146 Mo avant compression, **27 Mo une fois empaqueté** (mesuré, § 8).
- Chaque jour, 13 000 à 17 000 fichiers changent (`domaines` : environ 11 900 sur 31 000 ; `noms` : environ 4 700 sur 52 000). C'est la donnée elle-même.
- Le rythme : **5,7 Mo par jour** en moyenne depuis le 01/12, **8,3 Mo par jour** sur les huit derniers jours (de 0 à 14 Mo selon le jour). Le 10/12, on estimait 3 à 5,5 : le rythme a monté.

| Rythme | 400 Mo (rotation) | 500 Mo (règle du projet) | 800 Mo | 1 Go | 5 Go |
|---|---|---|---|---|---|
| 8,3 Mo par jour | 16/01/2027 | 28/01/2027 | 05/03/2027 | 29/03/2027 | 23/07/2028 |
| 5,7 Mo par jour | 29/01/2027 | 15/02/2027 | 09/04/2027 | 14/05/2027 | 15/04/2029 |

Les deux étiquettes `donnees-2026-11` et `donnees-courant` pointent dans l'historique de `donnees` : elles le tiennent en vie à elles seules (59,1 Mo et 19,9 Mo atteignables). Une rotation qui les oublie ne rend presque rien (§ 6).

## 2. Ce que GitHub compte, et ce qu'on ne sait pas

- Le champ `size` de l'API est en ko. Il suit les objets Git : 171,9 Mo chez GitHub contre 179,2 Mo mesurés dans la copie miroir avec toutes ses références. C'est une déduction : la documentation ne définit pas ce champ. Les fichiers des Releases n'y entrent pas : ceux de `donnees-courant` pèsent ensemble environ 52 Mo (lus par l'API), et le total de GitHub ne les compte pas.
- Ce que GitHub recommande (page « About large files on GitHub », lue le 19/12/2026) : « ideally less than 1 GB, and less than 5 GB is strongly recommended ». Au-delà, le support peut demander une correction.
- **Ce qui reste après une réécriture** (page « Removing sensitive data from a repository », lue le 19/12/2026) : les anciens commits restent atteignables par leur empreinte, par les demandes de fusion qui les citent, par les copies (forks) et par des vues en cache. La page ne dit rien sur le nettoyage ni sur le moment où la place revient.
- **On ne sait donc pas quand `size` baissera** après une rotation, ni si elle baissera tout à fait. Ce qu'on peut dire : la taille mesurée *dans un clone* tombe tout de suite (166 Mo vers 27 Mo, § 8) ; ce que GitHub garde de son côté dépend de son nettoyage, à une date inconnue. D'où deux garde-fous : le déclencheur ne se fie pas à une seule lecture (§ 5), et l'issue de chaque rotation note la taille lue avant, que le contrôle quotidien relit chaque jour. Si `size` ne baisse pas en quelques jours, la rotation aura allégé les clones et la branche, pas le chiffre de GitHub ; la branche, petite, ne déclenche plus de rotation (§ 5), et le seul recours est une demande au support de GitHub, qu'aucun robot ne fait.

## 3. Où ranger l'archive : une pièce jointe de Release

Un fichier `git bundle` de tout l'historique de `donnees`, en pièce jointe de la Release `donnees-archive-AAAA-MM-JJ` (le jour du dernier état archivé), avec son manifeste (`.json` : tête, arbre, nombre de commits, taille, empreinte SHA-256).

- **Pourquoi pas un dépôt neuf** : en créer un ajouterait un dépôt à tenir, à citer et à protéger. Les Releases du dépôt existent déjà (`donnees-courant`, `donnees-AAAA-MM`) et se citent déjà.
- **Les limites de GitHub** (page « About releases », lue le 19/12/2026) : « Up to 1000 release assets » par Release ; chaque fichier « under 2 GiB » ; « no limit on the total size of a release, nor bandwidth usage ». Notre Release porte deux fichiers, et un paquet pèse 166 Mo aujourd'hui, environ 390 Mo aux suivantes : loin des 2 Gio.
- **Le stockage** : chaque paquet ne contient que l'histoire depuis la rotation d'avant (la branche repart d'une nouvelle racine), plus l'état de départ (27 Mo), qui est aussi le dernier état du paquet d'avant : environ 390 Mo chacun, soit 2,3 à 3,1 Go de pièces jointes par an. Aucune limite totale n'est publiée ; on ne sait pas si GitHub la trouvera un jour trop grosse.
- **L'étiquette** de la Release : posée sur le dernier commit de `main`, jamais sur `donnees`, pour ne jamais retenir l'histoire qu'on archive. La règle des étiquettes (`donnees-*` jamais supprimées) la protège déjà.
- **Relire l'archive sans nous** : `git clone donnees-archive-AAAA-MM-JJ.bundle historique` rend les mêmes commits avec les mêmes empreintes. `ARCHIVE.md` dit comment.

## 4. L'ordre sûr, étape par étape (`scripts/entretien/rotation-donnees.mjs`)

Chaque étape peut être refaite sans dégât. Par défaut, le script ne fait qu'un essai à blanc (`--essai`) : il lit, fait le paquet dans son dossier de travail, le vérifie, dit ce qu'il ferait. Écrire demande `--ecrire`, `ROTATION_CONFIRMEE=oui`, un dépôt donné par `--depot` et `ROTATION_COLLECTE_EN_COURS=non` (sans cette ligne, il croit qu'une collecte tourne). **Le dépôt public du projet est refusé quelle que soit son écriture** (https, ssh, majuscules, `.git`), sauf dans un seul cas : le workflow `Rotation` de `main`, démarré par son horaire ou à la main, dans GitHub Actions, qui passe l'option `depotReelAutorise` ; le script le vérifie lui-même dans l'environnement du job (`ecritureReelleVoulue`), et l'outil en ligne de commande ne passe jamais cette option.

- **(a) Le paquet.** Un clone complet de `donnees` (et des étiquettes qui y entrent), `git bundle create`, son SHA-256, le manifeste. Le commit de repart est construit tout de suite : l'arbre de la tête, tel quel, plus `ARCHIVE.md`. Même arbre, même message, même date (celle de la tête) : un second passage fait le *même* commit.
- **(b) Le dépôt de l'archive.** Le paquet et le manifeste vont au magasin (la Release ; un dossier dans les essais). Si l'archive de ce jour y est déjà, entière et pour la même tête, elle est gardée. Si une archive du même jour existe pour une autre tête, ou si elle ne se relit pas, elle n'est jamais remplacée : la nouvelle porte en plus, dans son nom, les sept premiers caractères de sa tête (`donnees-archive-AAAA-MM-JJ-1a2b3c4`).
- **(c) La reprise et la vérification.** On retire les deux fichiers du magasin : taille, SHA-256, `git bundle verify`, puis un `fetch` du paquet dans un dépôt vide, dont la tête, l'arbre et le nombre de commits doivent être ceux du manifeste. **Si une seule chose diffère, le script s'arrête là : la branche n'est jamais touchée** (essayé : un octet changé, un paquet coupé ou vide, un manifeste d'une autre tête, un manifeste illisible).
- **(d) La réécriture.** Seulement alors, et seulement si aucune collecte ne tourne ni ne part (relu juste avant) et si la branche est encore où on l'a archivée : **un seul push atomique** qui déplace la branche vers la racine, avec un bail sur la tête archivée (un commit arrivé entre-temps le fait échouer), et les étiquettes qui retiennent l'ancien historique. Tout passe ou rien ne passe : un refus de la règle de GitHub ne laisse aucune étiquette déplacée (essayé avec un refus simulé).
- **(e) La relecture.** Le dépôt est relu : un seul commit, arbre identique à celui du dernier jour hors `ARCHIVE.md` (`git diff-tree`), et chaque somme de `etat.json` juste (c'est ce que le site vérifie à la lecture). Avec `--mesurer`, la taille une fois empaquetée.
- **(f) Hors du script, par le workflow ou le robot** : un déploiement du site (§ 6), `probe:prod`, une ligne au journal de la collecte.

L'étape (d) dépend de la règle `donnees : ni suppression ni push forcé` (suppression et refus des poussées qui ne sont pas des avances rapides) : sans l'exception de l'application (§ 10), cette règle refuserait la poussée.

## 5. Le déclencheur

- La taille lue par l'API (`size`) est au moins de 400 Mo (le script : `--taille-depot-ko`, seuil `--seuil-octets`, 400 000 000 par défaut ; le contrôle quotidien lit déjà ce chiffre).
- **Jamais pendant ni juste avant une collecte.** Trois barrières, dans cet ordre : le départ du workflow (21:07 UTC, loin des départs de 03:17, 09:47 et 15:17) ; la liste des exécutions de `collecte.yml` qui tournent ou attendent, comme `rejeu.yml` la lit (une seule suffit à refuser) ; `creneauEssaiLibre` de `pipeline/creneau.ts` (pas dans les 100 minutes avant, ni les 120 après, un départ). Les deux dernières sont relues juste avant le push.
- Le même groupe de concurrence que la collecte, le rejeu et l'annuaire (`donnees-ecriture`) : un seul écrivain de `donnees` à la fois.
- **Jamais deux rotations à moins de 14 jours** : la date se lit dans `ARCHIVE.md`, à la racine de la branche (« Cette branche repart d'un seul commit, le AAAA-MM-JJ. »). Une Release laissée par une rotation qui s'est arrêtée avant la poussée ne bloque donc rien. Si GitHub tarde à rendre la place, `size` reste haut, et sans ce garde-fou le déclencheur reviendrait chaque soir.
- **Jamais pour rien** : sauf à la main avec `forcer`, la branche elle-même doit peser au moins la moitié du seuil (200 Mo). Si elle est petite et que `size` reste haut parce que GitHub n'a pas encore rendu la place, une rotation ne gagnerait rien : elle n'a pas lieu. Si la taille reste haute sans rotation, c'est l'alerte de 500 Mo du contrôle quotidien qui le dit ; la lecture du lundi ne compare pas la taille au seuil.
- Le jour de la rotation n'est jamais le 1er du mois à 00:13 UTC (l'archive du mois), et la rotation compte pour une des deux ou trois mises en production du jour (§ 7).

## 6. Ce que la rotation casse, et les parades

Vérifié sur la copie, dans le code et dans les pages (`pipeline/citer.ts`, la page Citer, `lib/donnees/`, les workflows).

| Ce qui existe | Effet | Parade, ou « non évitable » |
|---|---|---|
| **Page Citer, champ `citer` d'`etat.json`** : « Sovermap, état publié du JJ, https://sovermap.com/donnees, Licence Ouverte 2.0. » | Aucun : la référence ne contient aucune adresse de commit. | Rien à faire. |
| **Empreintes** : les sommes SHA-256 d'`etat.json`, et les attestations des fichiers ouverts (elles disent le workflow et le commit de `main`, pas celui de `donnees`). | Aucun : l'arbre du jour est identique, octet pour octet. 938 sommes relues juste sur la copie après rotation. | Rien à faire. |
| **Archives du mois** (`donnees-AAAA-MM`, citées par `referenceArchive`) et `donnees-courant` | Les fichiers joints ne bougent pas. Mais leur étiquette (`donnees-2026-11`, `donnees-courant`) pointait dans l'ancien historique. | Le script la déplace sur la racine (la règle des étiquettes ne défend que la suppression). La page de la Release montre alors ce commit ; les fichiers joints disent le mois. Non évitable : l'étiquette ne montre plus l'état du 30/11 ; le fichier joint le garde. |
| **Les fichiers cités par adresse de commit** | Le site n'en cite aucun (lu dans le code et les pages). Un tiers qui aurait lié un commit de `donnees` garde un lien qui risque de ne plus marcher quand GitHub aura nettoyé. | Le paquet contient les mêmes commits aux mêmes empreintes : on peut les retrouver et les vérifier. Non évitable pour le lien lui-même. |
| **Le site, lecture des fiches** : il lit `raw.githubusercontent.com/.../<tête de donnees à la construction>/…` (`lib/donnees/lecture.ts`). La tête change. | Les pages préparées à la construction ne changent pas. Les fiches rendues à la demande d'un déploiement d'avant liraient l'ancienne tête : GitHub dit que les anciens commits restent atteignables par leur empreinte, mais ne le dit pas pour `raw.githubusercontent.com`. | **Un déploiement tout de suite après** (`deploiement.yml` le voit : la tête servie n'est plus celle de `donnees`) ; il compte pour un des 30 du jour. Ne jamais remettre un déploiement d'avant la rotation : en refaire un. |
| **Le contrôle de fraîcheur, `etat.json`** | Aucun : il est dans l'arbre. | Rien à faire. |
| **La suite « Le chiffre dans le temps »** (page Qualité) | Aucun : `agregats/historique.json` (tous les jours déjà publiés) et `journal/` sont dans l'arbre de repart. | Rien à faire. |
| **`rejeu/historique-rejoue.json`** | Aucun : dans l'arbre de repart. Tant que les règles ne changent pas, le rejeu garde les jours déjà rejoués (`--precedent`). | Rien à faire. |
| **Le rejeu quand les règles changent** (`rejeu.yml`, `scripts/historique/rejeu.ts`) : il lit chaque jour passé dans l'historique git de `donnees` (`git log -- etat.json`, `git archive <commit>`). | Après une rotation, l'historique ne remonte plus qu'à la dernière rotation. Tant que les règles ne changent pas, le rejeu garde les jours déjà rejoués. Si les règles ou les référentiels changent ensuite, il repart de zéro et ne sait recalculer que les jours que la branche montre : le fichier `rejeu/historique-rejoue.json` qu'il écrit alors est plus court, et la page Qualité en dit le nombre de jours et les dates, lus dans les données. | **Limite assumée** : un rejeu après une rotation ne couvre que les jours d'après la dernière rotation. Les jours d'avant restent dans l'archive, entiers et vérifiables (§ 3) ; la suite « Le chiffre dans le temps » (`agregats/historique.json`) les garde, telle qu'elle a été publiée. Une parade possible plus tard : relire les paquets des Releases (`git fetch <paquet> refs/heads/donnees:refs/archives/<jour>`), au prix d'environ 350 Mo par paquet. Elle n'est pas faite. |
| **Les copies déjà faites de la branche** (clones, forks) | Leur `git pull` échoue (la branche ne s'avance plus en ligne droite). Les forks gardent l'ancien historique. | Non évitable : refaire un clone. Les données se prennent surtout par la page Données et la Release `donnees-courant`. |
| **La collecte du lendemain** | Elle part de la nouvelle branche sans rien changer (§ 7). | — |

## 7. Comment la collecte récupère `donnees` (lu dans `collecte.yml`, `archives.yml`, `rejeu.yml`, `annuaire.yml`, `deploiement.yml`)

- Mesure et assemblage : `git ls-remote … donnees`, puis `git fetch --depth=1 origin donnees` et `git worktree add --detach publie FETCH_HEAD` (l'état d'hier). **Un seul commit suffit** : rien ne lit l'historique.
- Publication : `git fetch --depth=1 origin donnees`, `git checkout -q -B donnees FETCH_HEAD`, puis tout est remplacé sauf `journal`, `territoires` et `rejeu`, les chemins nommés sont ajoutés (`git add --all -- README.md vercel.json etat.json noms domaines index agregats journal schemas`), commit, `git push` simple (sans force). Il avance la racine d'un commit : **essayé ligne pour ligne sur la copie après rotation** (§ 8). **`ARCHIVE.md` reste dans la branche** : la collecte ne le nomme jamais dans `git add`, et supprimer un fichier non nommé ne le retire pas du commit. Il ne se retrouve pas dans l'archive tar du jour, sans conséquence.
- Archive du mois : `git fetch --depth=1` ; annuaire : `git fetch` puis `git show FETCH_HEAD:territoires/…` ; déploiement : `git ls-remote … refs/heads/donnees` (la tête).
- **Le seul lecteur de l'historique est `rejeu.yml`** (`fetch-depth: 0`) : voir § 6.
- Aucun cache, aucun artefact de reprise ne garde d'objet Git de `donnees` (les caches ne portent que des observations).
- Rien n'est écrit pendant la rotation : elle prend le groupe `donnees-ecriture`, et la collecte qui attend publie ensuite sur la nouvelle branche.

## 8. L'essai sur la copie réelle (19/12/2026)

Le dépôt « distant » est une copie locale nue du miroir. Un dossier joue le magasin des Releases. L'heure est celle d'un soir (21:07 UTC), pour passer le garde-fou des collectes. Le script du dépôt, tel quel.

| Mesure | Résultat |
|---|---|
| Avant : `donnees`, atteignable (dans le clone que fait le script) | 165,7 Mo, 34 commits, jour 2026-12-18 |
| Le paquet | 165,7 Mo, SHA-256 écrit dans le manifeste, repris et vérifié |
| Après : la nouvelle branche, une fois empaquetée (`git gc --prune=now --aggressive`) | **26,8 Mo**, un commit |
| Arbre | identique à celui du 18/12 hors `ARCHIVE.md` ; **938 sommes de `etat.json` justes** |
| Étiquettes | `donnees-2026-11` et `donnees-courant` sur la racine ; `sources-iptoasn` et `main` inchangées |
| Deux passages | la même racine (`8f6d4e7b28…`) ; le second garde l'archive déjà au magasin |
| Un refus de la règle (simulé par un crochet) | aucune référence changée, étiquettes comprises |
| Durée sur ce PC | essai à blanc 45 s ; écriture complète avec mesure 61 s |
| Collecte du lendemain, rejouée ligne pour ligne depuis `collecte.yml` (`fetch --depth=1`, `checkout -B`, remplacement, `git add` des chemins nommés, commit, `push` simple) | le jour s'ajoute : 2 commits ; `ARCHIVE.md` est toujours dans la branche |
| **Tout le dépôt** (`main`, branches, demandes de fusion, la nouvelle `donnees` et le jour simulé), après `git reflog expire` et `git gc --prune=now --aggressive` sur la copie : ce que ferait GitHub, à une date qu'on ne connaît pas | **35,2 Mo** (pack de 33,6 Mio), contre 193 Mo avant (184,2 Mio) |

Ce que cela dit : **un clone de `donnees` passe de 166 Mo à 27 Mo**. Ce que GitHub en garde, et quand, reste le doute du § 2.

## 9. Refaire la mesure à la main

1. Une copie miroir, hors du dépôt de travail : `git clone --mirror https://github.com/sovermap/sovermap.git`.
2. `git rev-list --objects --disk-usage donnees` (octets) ; sans `--objects`, un faux chiffre de quelques ko.
3. La taille de GitHub : `ghs api repos/sovermap/sovermap --jq .size` (ko).
4. L'essai à blanc : `node scripts/entretien/rotation-donnees.mjs --essai --depot <adresse> --travail <dossier> --forcer --mesurer`.
5. Les règles qui gardent `donnees` : `ghs api repos/sovermap/sovermap/rulesets` (lecture).

## 10. Le workflow `Rotation`, tel qu'il est écrit

Fait comme les autres : actions de GitHub épinglées par empreinte, `permissions: {}` au sommet, image `ubuntu-24.04`, aucun paquet de npm (`scripts/entretien/rotation-ci.mjs` n'a aucune dépendance : le code qui rencontre la clé est celui de `main`, et rien d'autre). Aucun texte d'un événement n'entre dans une commande : ce que le workflow reçoit passe par l'environnement.

- **Départ** : `schedule` chaque soir à 21:07 UTC (la décision) et chaque lundi à 21:37 UTC (la lecture de la clé et des réglages), et `workflow_dispatch` (`mode` : `essai` par défaut, `ecrire` ou `cle` ; `forcer` passe outre le seuil, le poids de la branche et l'écart de 14 jours, jamais à l'horaire). Un départ d'une autre branche ne fait rien. Si GitHub saute un départ, l'horloge (`horloge/`) relance le workflow en mode `ecrire` ; c'est toujours `decider` qui juge s'il y a lieu.
- **`decider`** (sans clé : le jeton de lecture du job) : lit la taille du dépôt, les exécutions de `collecte.yml`, `rejeu.yml`, `annuaire.yml` et `archives.yml` qui tournent ou attendent (une exécution illisible compte comme une collecte qui tourne), le créneau des collectes et la date de la dernière rotation (lue dans `ARCHIVE.md`). Il écrit `faire=oui` ou `non` et la raison ; un « non » n'est jamais un échec.
- **`essai`** (à la main seulement, sans clé, sans environnement) : clone, paquet, vérifications ; rien n'est écrit nulle part.
- **`reecrire`** (le seul job qui a la clé ; environnement `rotation`, groupe `donnees-ecriture` : un seul écrivain de `donnees` à la fois) : fabrique le jeton, relit tout, dépose le paquet et son manifeste dans la Release `donnees-archive-AAAA-MM-JJ` (étiquette sur la tête de `main`, jamais sur `donnees`), les reprend et les vérifie (c), puis réécrit la branche en une poussée (d), relit le dépôt (e), ouvre l'issue qui dit ce qui a été fait. Il écrit `faite=true` dès que la branche est réécrite (d) : même si une étape d'après échoue, le déploiement suit. Une poussée coupée après que le dépôt l'a prise est reconnue en relisant la branche : elle ne compte pas pour un refus. Un appel à l'API qui échoue, un jeton qui porte un droit de trop, une archive qui ne se vérifie pas, une poussée refusée : le job finit en rouge et l'issue le dit.
- **`verifier`** (le lundi ; environnement `rotation`, lecture seule) : voir plus haut. Il demande à GitHub un seul jeton, celui d'une vraie rotation (§ « Le jeton » plus bas) : aucun droit de plus n'est demandé à l'application. Si l'application n'a pas l'un des trois droits, GitHub refuse le jeton (HTTP 422) et la lecture le dit dans sa propre phrase. Un problème ouvre l'issue « La clé de la rotation de la branche donnees ne passe plus » (un commentaire les fois suivantes), fermée dès que tout est en ordre ; il ferme aussi une issue d'arrêt de la rotation que rien n'a fermée, quand le dépôt est repassé sous le seuil. **Ce que GitHub rend, et ce qu'il ne rend pas** : la liste des exceptions d'une règle n'est donnée qu'à un jeton qui peut écrire les règles, ce que ce jeton ne peut pas. Quand la liste est rendue, elle est comparée en entier (l'application, et elle seule, sur la règle de `donnees` ; l'application sur aucune autre). Quand elle ne l'est pas, la lecture se fonde sur ce que GitHub dit de ce que l'application elle-même peut contourner (`current_user_can_bypass`) : « toujours » sur la règle de `donnees`, « jamais » sur les autres ; « et nul autre acteur » n'est alors pas vérifié, et une ligne « à noter » le dit sans rougir. Si GitHub ne dit rien non plus, c'est encore une ligne « à noter », jamais un problème. L'environnement `rotation` se lit avec le droit Actions en lecture, que le jeton porte déjà ; si GitHub le refuse (HTTP 403), la lecture le dit.
- **`signaler`** (sans clé ; `issues: write` avec le jeton du job) : si un job échoue ou est coupé par sa durée maximale (résultat « annulé »), même quand la clé n'a pas pu servir, il ouvre l'issue d'arrêt, ou la complète d'un commentaire si elle est déjà ouverte. Quand le script a déjà écrit lui-même l'issue de son arrêt (il en sait plus), le job n'en écrit pas une seconde. **`alerte`** (sans clé ni droit ; les trois secrets de l'envoi du courriel d'alerte du projet) : ne tourne que pour une issue nouvelle, jamais pour un commentaire, et n'envoie le courriel que si la lecture du lundi de la clé et des droits (`verifier`) a échoué : seul le titulaire du compte GitHub de l'organisation peut vérifier ou refaire la clé de l'application. Tout autre arrêt reste une issue, et le workflow recommence seul au départ suivant.
- **`deployer`** (sans clé ; `actions: write` pour lancer un seul workflow) : après une rotation faite, même terminée en rouge, attend cinq minutes puis lance `deploiement.yml` en « rattrapage » : la tête de `donnees` a changé, le site la lit à la construction (§ 6). Le déploiement ne se lance pas autrement : aucun déploiement par jour inutile.
- **Le jeton** : fabriqué dans le script à partir de la clé (jeton d'application de dix minutes au plus, puis jeton d'installation) pour ce seul dépôt, avec `contents: write`, `issues: write` et `actions: read` ; le script refuse un jeton qui porterait un autre droit. Masqué dans le journal avant tout usage ; Git le reçoit par son environnement, jamais par une ligne de commande ni un fichier.
- **Les droits de l'application** : contenu en écriture, issues en écriture et Actions en lecture, ni plus ni moins (la lecture du lundi n'en demande pas d'autre). Un jeton qui en porterait un de plus, ou à un niveau plus haut, est refusé par le script.
- **À installer une fois** (hors du dépôt : réglages de GitHub) : l'environnement `rotation` limité à la branche `main`, le secret `CLE_ROBOT` de cet environnement (posé par `node scripts/entretien/poser-secret.mjs rotation`, la clé ne passant que par un tube), et l'exception de l'application sur la règle de `donnees`. Sans le secret ou sans l'exception, le workflow s'arrête sans rien changer et le dit. Une restriction de branche absente ne ferait pas s'arrêter le workflow : c'est la lecture du lundi qui la surveille. Le risque qui reste : la clé est celle de l'application du projet, avec tous les droits de celle-ci ; un workflow de `main` est le seul à pouvoir la lire, et `main` n'accepte que des demandes de fusion relues et vertes.
- **Ce qui reste hors du script** : une ligne `Rotation` n'est pas dans les `workflow_run` de `deploiement.yml` (le job `deployer` le remplace : un seul départ, seulement après une rotation faite). `ARCHIVE.md` reste dans la branche sans toucher à la liste que garde la publication : la collecte ne le nomme jamais dans `git add`, il survit donc seul.

## 11. Le coût en quotas

- **Minutes des Actions** : aucune (un dépôt public ne consomme pas les minutes gratuites, `docs/quotas.md`). Une rotation dure quelques minutes de plus que sur ce PC (le réseau domine : 166 à 390 Mo envoyés, puis repris).
- **Artefacts et caches** : aucun. Le paquet ne passe jamais par un artefact (une seule tâche le fait, il va directement à la Release) : le cache des Actions (10 Go) n'est pas touché.
- **Stockage des Releases** : environ 390 Mo par rotation, 2,3 à 3,1 Go par an ; aucune limite totale publiée (§ 3).
- **Vercel** : un déploiement de plus par rotation (6 à 8 par an), compté dans les deux ou trois mises en production par jour de la règle des quotas ; le CPU d'une construction, sans plus. Aucune requête de plus : les pages sont préparées.
- **API de GitHub** : une dizaine de lectures et un clone complet par rotation.

## 12. Tailles attendues, rotation après rotation

La branche repart de 27 Mo (le dernier état, empaqueté) ; tout le dépôt, une fois nettoyé, pèse alors environ 35 Mo (mesuré, § 8) ; le seuil est 400 Mo. L'arbre de repart grossit lentement avec le nombre de domaines : pas avec les jours.

| Moment | Dépôt (API), estimé | Au rythme de 8,3 Mo par jour | Au rythme de 5,7 Mo par jour |
|---|---|---|---|
| Aujourd'hui, 19/12/2026 | 172 Mo | — | — |
| Première rotation | 400 Mo | 16/01/2027 | 29/01/2027 |
| Juste après | environ 35 Mo | | |
| Deuxième rotation | 400 Mo | 44 jours plus tard (environ 01/03/2027) | 64 jours plus tard (environ 03/04/2027) |
| Rotations suivantes | 35 puis 400 Mo | une tous les 44 jours (8 par an) | une tous les 64 jours (6 par an) |
| Paquet de chaque rotation | environ 390 Mo | | |

Le seuil de 400 Mo reste sous la ligne d'alerte de 500 Mo du contrôle quotidien : sans accroc, le dépôt ne la touche jamais.

## 13. Ce qui n'est pas su (et comment le savoir)

- Quand GitHub rend la place (§ 2) : relever `size` à la première rotation.
- Si `raw.githubusercontent.com` sert l'ancienne empreinte après la réécriture : à vérifier sur la copie réelle seulement, et le déploiement qui suit le rend sans objet.
- Si GitHub accepte `git push --atomic` : une source de la communauté dit oui, aucune page de GitHub lue pour cette étude ne le dit. Sinon, le push échoue sans rien changer, et l'issue le dit.
- Si le contournement de l'application sur la règle de `donnees` suffit à un push forcé fait avec un jeton d'installation : la documentation de GitHub le dit pour les règles de dépôt, mais la première vraie rotation le prouvera ; sinon elle s'arrête sur le refus de GitHub, sans rien changer, et ouvre l'issue.
- Combien de copies (forks) du dépôt existent : elles garderaient l'ancien historique.
- Si le rythme changera : un champ nouveau dans les fiches ajoute une taille d'un coup (9 Mo en une fois pour le schéma 4, `docs/taille-donnees.md`).
