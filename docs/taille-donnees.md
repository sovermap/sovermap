# La taille des données

*Pour l'entretien. Mesuré le 10/12/2026, puis relu le 19/12/2026 (section 2). Une estimation, pas une promesse : elle se refait à la main, avec les commandes ci-dessous.*

## 1. Où on en est

- GitHub donne 111 Mo pour tout le dépôt `sovermap/sovermap` (10/12/2026, avant la collecte du jour). Le contrôle mensuel lit ce chiffre (`scripts/controle/controle.mjs`, tâche « taille ») et prévient à 500 Mo (une ligne dans une issue du robot) puis à 700 Mo (l'e-mail d'alerte), les seuils de la moitié et de 70 % du repère de 1 Go de GitHub.
- La branche `donnees` pèse 105,7 Mo après la collecte du 09/12, dans une copie miroir (`git rev-list --objects --disk-usage <commit>`). Son dernier état compte 83 257 fichiers, 135 Mo avant compression.
- Chaque jour, environ 6 400 fichiers changent : les fiches des domaines, les noms, les index des exploitants. Rien ne se répète d'un jour à l'autre : c'est la donnée elle-même.

| Jour (commit de la collecte) | Taille de `donnees` |
|---|---|
| 29/11 | 19 Mo, puis 38 Mo, puis 60 Mo (premières semaines : historique reconstruit) |
| 01/12 | 61,3 Mo |
| 02/12 | 72,7 Mo |
| 04/12 | 77,0 Mo |
| 05/12 | 93,8 Mo |
| 06/12 | 94,5 Mo |
| 07/12 | 97,3 Mo |
| 08/12 | 99,5 Mo |
| 09/12 | 105,7 Mo |

## 2. Quand on atteindra 500 Mo, 700 Mo et 1 Go

Relevé du 19/12/2026 : GitHub donne 171,9 Mo pour tout le dépôt (`size` : 167 865 ko). Le rythme a monté depuis le 10/12 : **5,7 Mo par jour** en moyenne depuis le 01/12, **8,3 Mo par jour** sur les huit derniers jours.

| Rythme | 500 Mo (une ligne d'alerte) | 700 Mo (l'e-mail) | 800 Mo | 1 Go |
|---|---|---|---|---|
| 8,3 Mo par jour | 28/01/2027 | 21/02/2027 | 05/03/2027 | 29/03/2027 |
| 5,7 Mo par jour | 15/02/2027 | 22/03/2027 | 09/04/2027 | 14/05/2027 |

Ce que la partie K peut changer : le champ nouveau de la couche réseau (schéma 4) ajoute environ 9 Mo, une seule fois (mesuré le 10/12/2026 sur un seizième des fragments de `donnees`, dans un dépôt d'essai hors du projet : 46 ko un jour normal, 616 ko le premier jour du schéma 4, soit environ 570 ko de plus, seize fois) ; le rejeu écrit une série à part, qu'il **remplace** à chaque recalcul (jamais empilée) : il ajoute une taille fixe, pas un rythme. À mesurer après le premier rejeu (relever la taille avant et après, au journal).

## 3. Refaire la mesure à la main

1. Une copie miroir du dépôt (`git clone --mirror`, hors du dépôt de travail).
2. Dans la copie : `git log donnees --format='%H %cs'` donne les commits de collecte.
3. Pour chaque commit : `git rev-list --objects --disk-usage <commit>` donne la taille de tout ce qu'il atteint, en octets (sans `--objects`, on ne compte que les commits eux-mêmes : un faux chiffre de quelques ko).
4. Le chiffre de GitHub : `ghs api repos/sovermap/sovermap --jq .size` (en ko).
5. Date d'un seuil = aujourd'hui + (seuil − taille) / rythme.

## 4. Ce qu'on fait, dans l'ordre, sans rien supprimer de ce qui est publié

1. **Maintenant, rien** : la marge est de plusieurs mois. Les alertes à 500 Mo et à 700 Mo existent déjà ; l'estimation de ce document se refait à chaque contrôle mensuel, et la date de 1 Go se lit dans la note « taille du dépôt » du contrôle.
2. **Avant l'alerte**, regarder si la croissance vient d'un champ inutile : un champ qui change chaque jour sans apporter d'information (un horodatage, un compteur recalculable) fait réécrire un fichier entier pour rien. Les 6 400 fichiers du jour se comparent avec `git diff --numstat donnees~1 donnees` ; un fichier dont le seul changement est une date se corrige dans l'écriture des fichiers, pour les jours à venir seulement.
3. **À l'alerte**, une seule question à cliquer au propriétaire, avec ces deux chemins :
   - **Continuer.** Passer 1 Go sans rien faire : GitHub le tolère, mais le déconseille au-delà (relire sa page sur la taille des dépôts avant de répondre). Aucun geste, un risque qui monte.
   - **Archiver et repartir.** L'historique entier de `donnees` est copié tel quel dans un dépôt public d'archive (création d'un dépôt : une autorisation nouvelle du propriétaire), puis `donnees` repart d'un seul commit qui garde l'état du jour et un fichier qui nomme l'archive. C'est une réécriture de la branche : à n'écrire qu'avec sa réponse, jamais par défaut. Le site ne lit que l'état du jour et ses fichiers (`lib/donnees/lecture.ts`) ; la série « Le chiffre dans le temps » et le journal liraient les jours anciens dans l'archive (à prévoir dans le code avant le geste, avec ses tests).
4. **Les archives du mois** (`archives.yml`) restent une copie de sauvegarde, jamais un moyen d'alléger la branche : elles ne retirent rien de `donnees`.

Ce qui ne se fait jamais : supprimer ou réécrire un fichier d'un jour déjà publié, ou réécrire `donnees`, sans l'accord du propriétaire.
