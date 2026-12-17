# Les quotas des services gratuits

*Pour Claude Code et pour le propriétaire. Écrit le 12/12/2026 (chantier 6) ; les limites sont celles que les pages officielles des services affichent ce jour-là, lues en lecture seule ; l'usage est celui qui a été mesuré le même jour. Quand une page ne donne pas de chiffre, la case dit « non publié » : on n'invente rien. Relues à la source le 14/12/2026 (chantier 7) : la colonne « Usage » reste datée de sa mesure. Une limite change : relire la page officielle avant de s'y fier (chaque ligne cite la sienne).*

**Le but** : chaque service sous la moitié de sa limite en temps normal. Un service gratuit qui dépasse sa limite s'arrête, et sur Vercel il arrête aussi les autres projets de l'équipe (l'équipe est commune). Un dépassement coûterait donc plus qu'un e-mail d'alerte : on agit à 70 %, jamais à 100 %.

**Les seuils** (le contrôle quotidien les applique à ce qu'un jeton déjà en place peut lire ; le reste se lit à la main, voir « Qui lit quoi ») :
- **plus de 50 %** : une ligne dans une issue ouverte par le robot (« La branche donnees grossit » ou « Cache des Actions : il se remplit ») ;
- **plus de 70 %** : l'e-mail d'alerte, avec la phrase à dire à Claude Code : « applique l'urgence du quota » ;
- **à 100 %** : ce que dit la colonne « À 100 % » ; la marche à suivre est dans `docs/urgence.md` § 2.

## La part de Sovermap, le fusible

**La règle** : sur la fenêtre de chaque quota partagé (jour, mois ou 30 jours glissants), Sovermap prend **la moitié au plus**, et le moins possible ; le total de tous les sites du même compte reste **sous 70 %**.

| Quota partagé | Qui le partage | Plafond de Sovermap |
|---|---|---|
| CPU actif (4 h) | l'équipe Vercel | 2 h |
| Invocations de fonctions (1 000 000) | l'équipe Vercel | 500 000 |
| Requêtes du CDN (1 000 000) | l'équipe Vercel | 500 000 |
| Données vers les visiteurs (100 Go) | l'équipe Vercel | 50 Go |
| Transfert vers les fonctions (10 Go) | l'équipe Vercel | 5 Go |
| Mémoire des fonctions (360 Go-heures) | l'équipe Vercel | 180 Go-heures |
| Lectures et écritures ISR (1 000 000 et 200 000 par mois) | l'équipe Vercel | 500 000 et 100 000 |
| Déploiements (100 par jour) | l'équipe Vercel | 30 par jour, dont 2 pour une urgence |
| Calcul des Actions des dépôts privés (12 $ par mois) | le compte GitHub | 0 : le dépôt est public, ses minutes ne sont pas comptées |
| Requêtes des Workers (100 000 par jour) et déclencheurs planifiés (5) | le compte Cloudflare | 50 000 ; 1 déclencheur |
| E-mails (300 par jour) | le compte Brevo | 150 |

Le dépôt, son cache et ses artefacts (GitHub), la zone DNS (Cloudflare) et le compte INPI ne sont partagés avec personne. Le site n'optimise aucune image : le quota de transformations de Vercel ne sert pas.

**Ce qui prévient** : le contrôle quotidien lit seul la taille du dépôt et le cache des Actions. Aucun jeton ne lit l'usage de Vercel sur l'offre gratuite. **Vercel envoie lui-même un e-mail au propriétaire quand une limite approche, puis quand elle est dépassée** (https://vercel.com/docs/plans, lu le 14/12/2026) : c'est le signal du fusible, avec le relevé à la main.

**Le fusible à 90 %** d'une limite de l'équipe Vercel : le mode défi contre les attaques (« Attack Mode »), gratuit sur toutes les offres ; les requêtes qu'il bloque ne comptent pas, les moteurs de recherche passent, et tout revient en un clic (https://vercel.com/docs/vercel-firewall/attack-mode). Dans Edge : le projet sovermap, puis « Firewall », le menu « ⋯ » en haut à droite, « Enable Attack Mode », puis « Enable for 24 Hours » (1, 6 ou 24 heures au plus : à relancer chaque jour tant qu'il le faut). Pour l'arrêter : le même menu, « Disable Attack Mode ». Il vaut pour tout le projet : il n'a pas été essayé en production. Pendant qu'il est actif, un contrôle lancé par un programme peut voir la page de vérification de Vercel : ce n'est pas une panne. S'il ne suffit pas, la suite est dans `docs/urgence.md` § 2 (la règle d'urgence (b), puis la porte fermée). Rien n'est jamais supprimé automatiquement.

## Ce qui coûte encore à la demande

Depuis le chantier 7, les listes, les textes, les ministères, les pays, le journal et les fichiers (plans, flux, `llms.txt`, index de recherche) sont préparés à la construction, après chaque publication. Seules ces fiches sont rendues à leur première visite, puis gardées par le CDN jusqu'au déploiement suivant (`lib/cache.ts`) :

| Route (et sa version anglaise) | CPU d'un premier rendu, mesuré en production sur 12 heures (13 et 14/12/2026) |
|---|---|
| `/radiographie/[domaine]` | environ 60 ms (930 appels, 53 s) |
| `/communes/[cle]`, `/groupements/[cle]` | environ 40 ms (communes : 171 appels, 7 s) |
| `/societes/[cle]` | environ 60 ms (98 appels, 6 s) |
| `/regions/[cle]`, `/departements/[cle]` | du même ordre |

Aucun `middleware` ni `proxy`, aucune route d'API : la recherche tourne dans le navigateur. « Comparer deux ministères » est préparé à la construction, une page par paire (276 par langue pour les 24 ministères du jour) ; seule `/ministeres/comparer/aller` est calculée à la demande (formulaire envoyé sans JavaScript, ancienne adresse à paramètres) : elle ne lit aucune donnée, et le cache du CDN la garde un jour.

**Pourquoi les fiches de l'État restent rendues à la demande** (mesuré en production le 17/12/2026, à la première visite, quand le CDN n'a pas encore la page) : trois fiches répondent en 0,45 à 1,13 s avant le premier octet, puis en 0,09 à 0,10 s dès la deuxième visite ; une fiche pèse environ 68 Ko avant compression. Les préparer toutes à la construction ferait 2 012 pages en deux langues, soit 4 024 pages (environ 274 Mo de HTML à chaque déploiement) et 4 000 à 5 000 lectures de GitHub à chaque construction, puisque chaque fiche est dans son propre fichier de la branche `donnees` ; avec jusqu'à 30 constructions par jour, c'est trop de lectures et de temps pour gagner 0,5 à 1 s sur la seule première visite de chaque fiche. Le choix reste donc : à la demande, puis le CDN. Pour raccourcir ce premier rendu, les trois index (exploitants, réseaux, ministères) se lisent en même temps que la fiche du domaine, et non après elle : un aller-retour de moins (une lecture de GitHub dure de 0,05 à 0,3 s, mesurée trois fois).

## Qui lit quoi

| Ce qui se lit | Comment | Quand |
|---|---|---|
| GitHub : taille du dépôt (branche `donnees` comprise), cache des Actions | par le jeton des Actions, dans le contrôle quotidien (`scripts/controle/controle.mjs`, `tailleDuDepot()` et `cacheDesActions()`) | chaque jour, 19:53 UTC |
| Vercel : toutes les lignes de la page Usage de l'équipe | **à la main, dans Edge** : aucun jeton ne la lit sur l'offre Hobby (la facturation et l'observabilité répondent 404 par l'API, et la CLI `vercel billing usage` répond « données de facturation indisponibles », vérifiés le 12/12/2026) | quand le propriétaire dit « fais le point des quotas » ; le contrôle mensuel le lui rappelle ; Claude Code relève aussi la page à chaque alerte et après chaque pic |
| Brevo : plan, crédits, envois sur 30 jours | par la clé déjà en place sur le PC, en lecture seule (`scripts/entretien/quotas.mjs`) | à « fais le point des quotas » |
| Cloudflare : le Worker de l'horloge | tableau de bord de la zone et du Worker seulement, dans Edge, en lecture seule | à « fais le point des quotas » |
| Résolveurs et sources de la collecte | l'état du jour (`etat.json` : questions par résolveur, débit maximal par serveur, échecs) | chaque collecte ; la page Qualité l'affiche |
| Disque du PC | `scripts/entretien/quotas.mjs` | à « fais le point des quotas » et à chaque ménage de fin de chantier |

## 1. Vercel (offre Hobby, équipe commune avec un autre projet du propriétaire)

**La fenêtre** : l'offre Hobby n'a pas de cycle de facturation ; la page Usage dit que les limites portent sur les 30 derniers jours, et que l'usage d'un jour cesse de compter 30 jours plus tard (fenêtre glissante). Les pages d'aide disent « en général attendre 30 jours » après un dépassement et que l'équipe mise en pause « ne reprend pas toute seule ».
**Au dépassement d'une limite** (page de tarification des fonctions, lue le 12/12/2026) : tous les déploiements de l'équipe sont mis en pause, la production répond 503 `DEPLOYMENT_PAUSED`, l'état dure tant que personne n'agit (le support, ou une offre payante : jamais choisie sans l'accord du propriétaire). Cas particuliers : images (402, les images déjà en cache restent), cache d'exécution (pause pour le reste de la période), stockage des déploiements (déploiements bloqués).
**Ce que Sovermap peut faire pour baisser** : la liste de `docs/urgence.md` § 2, dans l'ordre (cache, robots gourmands refusés par le pare-feu, défi ou limite de débit, règle d'urgence (b), porte fermée). Un refus du pare-feu ne compte ni en requêtes ni en transfert ni en CPU.

| Ligne | Limite (page lue le 12/12/2026) | Usage relevé le 12/12/2026 (Edge, 20:10 UTC) | À 100 % | Ce qui rattrape |
|---|---|---|---|---|
| CPU actif des fonctions (Fluid Active CPU) | 4 h (https://vercel.com/docs/functions/usage-and-pricing) | **3 h 14 = 81 %** de l'équipe (relevé du 15/12/2026 ; les derniers chiffres sont dans « Les relevés suivants ») ; Sovermap 2 h 34 (79 % de ce total), l'autre projet 40 min | pause de l'équipe | urgence du quota (`docs/urgence.md` § 2) ; la cause du 12/12 : le réseau de Meta et un robot d'ElevenLabs, 27 000 requêtes par jour sans cache ; refusés le soir du 12/12, puis MJ12bot (251 requêtes par heure), GoogleOther (208 par heure) et, le 13/12, les Chrome périmés (environ 890 requêtes en six heures) à leur tour, relevés au pare-feu le 12/12/2026 à 21:40 UTC ; le rythme des dernières heures est d'environ 5 à 8 minutes de CPU actif par jour (estimation, Observabilité de Vercel à 21:40 UTC : environ 85 secondes sur 6 heures et 19 secondes la dernière heure, pour les dix routes les plus lourdes), à relever de nouveau après la publication de la règle |
| Invocations de fonctions | 1 000 000 (même page) | 394 000 = 39 % | pause | idem |
| Requêtes du CDN | 1 000 000 (https://vercel.com/docs/pricing) ; une requête refusée par le pare-feu ne compte pas | 505 000 = **50,5 %** | pause | pare-feu ; le CDN garde les fiches 10 minutes |
| Données vers les visiteurs (Fast Data Transfer) | 100 Go (https://vercel.com/docs/plans/hobby) | 7,3 Go = 7 % | pause | pare-feu |
| Transfert du CDN vers les fonctions (Fast Origin Transfer) | 10 Go (https://vercel.com/docs/plans/hobby) | 5,7 Go = **57 %** | pause | pare-feu ; moins d'appels de fonctions |
| Mémoire des fonctions | 360 Go-heures (page des fonctions) | 22,5 = 6 % | pause | — |
| Lectures et écritures ISR | 1 000 000 de lectures et 200 000 écritures par mois (https://vercel.com/pricing, 14/12/2026) ; le cache d'exécution : les mêmes chiffres (https://vercel.com/docs/pricing) | 17 400 lectures, 55 écritures (le site n'utilise pas l'ISR : pages à la demande et cache du CDN) | non publié | — |
| Transformations d'images | 5 000 (https://vercel.com/docs/image-optimization/limits-and-pricing) ; lectures du cache 300 000 ; écritures 100 000 | 21 ; 510 ; 51 (moins de 1 %) | 402 pour les images nouvelles ; celles en cache restent | — |
| Minutes de build | aucun quota publié pour Hobby ; un build dure 45 min au plus (https://vercel.com/docs/builds/managing-builds) | 0 s sur la page Usage (la ligne « Build CPU Minutes » : 9 h 34, sans quota publié) | build interrompu après 45 min | — |
| Déploiements par jour | 100 par jour, 100 par heure, 60 par 5 minutes (https://vercel.com/docs/limits) ; **Sovermap s'en impose 30 par jour**, dont 2 gardés pour une urgence | 7 le 12/12 (jusqu'à 20:15 UTC), comptés par les exécutions de `deploiement.yml` | non publié | un déploiement groupé ; `deploiement.yml` ne déploie le matin que si la production est en retard |
| Stockage des déploiements | 10 Go (https://vercel.com/docs/deployment-storage) | 1,57 Go = 16 % ; fonctions 37 Mo (16/12 à 18:30 UTC, après le ménage, 4 déploiements ; 1,23 Go le 15/12 avec 17) | déploiements bloqués, suppression immédiate des non protégés | le ménage de fin de chantier supprime les anciens déploiements (hors la production et les trois derniers réussis) |
| Règles personnalisées du pare-feu | 3 par projet, dont au plus 1 de limitation de débit (https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing) | **3 sur 3** : la règle permanente, le défi des Chrome périmés (actif) et l'urgence (b), désactivée | non publié | pour un robot de plus : un groupe de plus dans la règle permanente (`GROUPES_ROBOTS_GOURMANDS`, `lib/robots-ia.ts`), jamais une quatrième règle |
| Blocage d'adresses | 10 par projet (même page) | 0 | non publié | — |
| Durée d'une fonction, taille | 300 s ; 2 Go ; 250 Mo ; corps de 4,5 Mo (https://vercel.com/docs/functions/limitations) | rendu d'une fiche : environ 40 ms de CPU | 504, 413, 500 | — |
| Journaux d'exécution | 1 heure de conservation (https://vercel.com/docs/limits) | — | — | l'observabilité garde 12 heures : relever vite après un pic |
| Tâches planifiées de Vercel | une par jour au plus (https://vercel.com/docs/cron-jobs/usage-and-pricing) | 0 : l'horloge est un Worker de Cloudflare | le déploiement échoue | — |

**Les relevés suivants** (Edge, page Usage de l'équipe ; à ajouter à chaque « fais le point des quotas ») :

| Date (UTC) | CPU actif | Requêtes du CDN | Transfert du CDN vers les fonctions |
|---|---|---|---|
| 12/12/2026, 20:10 | 3 h 15 = 81 % | 505 000 = 50,5 % | 5,7 Go = 57 % |
| 13/12/2026, 08:10 | 3 h 17 = 82 % | 508 000 = 50,8 % | 5,75 Go = 57,5 % |
| 13/12/2026, 12:13 (après le ménage) | 3 h 17 = 82 % | 508 000 = 50,8 % | 5,76 Go = 57,6 % |
| 14/12/2026, matin (avant la préparation à la construction) | 3 h 15 = 81 % | 490 000 = 49 % | 5,74 Go = 57 % |
| 14/12/2026, 16:50 (après) | 3 h 14 = 81 % | 486 000 = 48,6 % | 5,75 Go = 57,5 % |
| 15/12/2026, 08:00 (la journée du 14 complète) | 3 h 14 = 81 % | 489 000 = 48,9 % | 5,8 Go = 58 % |
| 16/12/2026, 18:30 (après le dernier ménage) | 3 h 12 = 80 % | 429 000 = 42,9 % | 5,82 Go = 58 % |

Entre le 15/12 et ce relevé, le CPU et les requêtes du CDN ont baissé : des jours de mi-novembre sortent de la fenêtre de 30 jours. La prévision plus bas, qui suppose qu'il n'en sort presque rien, est donc prudente.

Après le dernier ménage (16/12/2026) : stockage des déploiements 1,57 Go sur 10 (4 déploiements gardés ; lu juste après le retrait de 9, je ne sais pas si la page l'avait déjà compté) ; invocations de fonctions 370 000 sur 1 000 000 ; cache des Actions 2,4 Go sur 10, tout sur `main` ; 29 artefacts, 0,5 Go ; dépôt 0,1 Go ; Brevo : 28 envois sur 30 jours (300 par jour permis). Cloudflare n'a pas été relu : le ménage n'y a rien changé.

CPU de Sovermap par jour (page Usage, relevé du 14/12/2026 vers 16:50) : 4 à 5 minutes du 06 au 09/12, 64 le 10/12 (le pic), 24 le 11/12, 14 le 12/12, 3 min 33 le 13/12, 2 min 26 le 14/12 (journée complète, relevée le 15/12), 39 s le 15/12 jusqu’à 08:00 UTC. Après la préparation à la construction (observabilité du projet, les six dernières heures) : environ 27 secondes en six heures, soit à peu près **2 minutes par jour** ; aucun passage par le middleware ; les fiches `/radiographie/` font l'essentiel. L'autre projet : environ 0,6 minute par jour.

**Prévision** (le site n'a ouvert que le 02/12 : presque rien ne sort de la fenêtre de 30 jours avant le 01/01) : à 2 minutes par jour (1 min 50 mesurée après le correctif, en deux périodes : six heures le 14/12 et huit heures le 15/12 ; la journée complète du 14/12, avec ses heures d'avant le correctif : 2 min 26), **86 % au plus vers le 31/12, sous 50 % le 09/01/2027** (au plus tard le 10/01 à 2 min 26 par jour, avec un pic de 89 % le 31/12) (le pic du 10/12 sort ce jour-là), puis environ 33 %. À 3 minutes : 94 %, au-dessus du fusible de 90 %. À 4 minutes : la limite serait dépassée. Un relevé par semaine jusqu'au 09/01/2027. Le transfert vers les fonctions vient du même pic (2,5 Go le 10/12, environ 75 Mo par jour depuis) : vers 66 % fin décembre, sous 50 % à la même date.

**Alerte** : le contrôle quotidien ne lit pas ces lignes (aucun jeton ne le peut) : le CPU actif, les requêtes du CDN et le transfert vers les fonctions se relèvent à « fais le point des quotas » et après chaque alerte ; à plus de 50 % d'une ligne, une ligne au journal ; à plus de 70 %, « applique l'urgence du quota ».

## 2. GitHub (offre Free, organisation, dépôt public)

| Ligne | Limite (page lue le 12/12/2026) | Usage relevé le 12/12/2026 | À 100 % | Seuil et ce qui rattrape |
|---|---|---|---|---|
| Minutes des Actions | aucune minute comptée sur les exécuteurs standard d'un dépôt public (les dépôts privés du même compte se partagent 12 $ de calcul par mois sur l'offre Free) (https://docs.github.com/en/billing/concepts/product-billing/github-actions) | sans objet | sans objet | — |
| Tâches en même temps | 20 pour l'offre Free (https://docs.github.com/en/actions/reference/limits) | bien moins de 20 (la collecte est une suite de tâches) | la page ne dit pas : non publié | — |
| Durée d'une tâche | 6 heures ; un workflow 35 jours | la collecte du jour a duré 4 h 13 en tout, en plusieurs tâches | la tâche est arrêtée | la collecte reprend par le marqueur |
| Cache des Actions | 10 Go par dépôt (https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching) ; une entrée non lue depuis 7 jours est supprimée ; la limite peut être relevée, mais au-delà de 10 Go c'est payant : on ne la relève pas | 2,4 Go = 24 % le 16/12 ; 1,9 Go = 19 % (92 entrées) après le ménage du 15/12 (4,5 Go = 45 %, 204 entrées avant : 112 entrées retirées, celles des demandes de fusion fermées, des anciens caches de npm et de CodeQL 2.27.6) | GitHub efface les plus anciens, dont ceux de la collecte | alerte à 5 Go (50 %, une ligne) et à 7 Go (70 %, l'e-mail) ; vider ce que la collecte n'utilise pas |
| Artefacts | 500 Mo pour l'offre Free, pour les dépôts privés ; pour un dépôt public la page ne dit pas : non publié (même page) ; conservation 90 jours | 31 artefacts, 0,57 Go, tous de moins de 7 jours (15/12/2026) | non publié | le ménage supprime ceux de plus de 7 jours que la collecte n'utilise pas |
| Taille du dépôt (branche `donnees` comprise) | 1 Go recommandé, 5 Go « fortement recommandé » ; 10 Go sur disque sur une autre page ; poussée de 2 Go au plus (https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github) | 142 Mo = 14 % de 1 Go (15/12/2026) | un courriel du support peut demander une correction ; lenteur | alerte à 500 Mo (50 %, une ligne) et à 700 Mo (70 %, l'e-mail) ; la décision de l'archive se prend vers 1 Go (guide d'entretien) |
| Fichier | avertissement à 50 Mio, blocage à 100 Mio | le plus gros fichier de `donnees` : 7,1 Mo (83 265 fichiers, 143 Mo en tout) | blocage de la poussée | la collecte coupe en parquets |
| Releases | 1 000 fichiers par Release, 2 Gio par fichier, pas de limite de taille totale ; nombre de Releases : non publié | 3 | non publié | — |
| API, jeton de l'application | 5 000 requêtes par heure au moins (https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) ; jeton des Actions : 1 000 par heure et par dépôt | 2 sur 5 000 à 20:10 UTC (relevé au repos) | 403 ou 429, attendre `x-ratelimit-reset` | — |
| API, limites secondaires | 900 points par minute et par point d'accès ; 80 créations de contenu par minute, 500 par heure | loin | 403 ou 429 | attendre une minute |
| Dependabot | 5 PR de versions, 10 PR de sécurité ouvertes au plus | 0 ouverte | il cesse d'ouvrir des PR | fusionner ou fermer |
| Planification | les workflows d'un dépôt public sont désactivés après 60 jours sans activité ; les départs peuvent être en retard | un départ sauté le 22/11 ; retards connus | désactivation | le contrôle quotidien les réactive ; l'horloge relance |

## 3. Cloudflare (offre gratuite : la zone sovermap.com et le Worker de l'horloge)

| Ligne | Limite (page lue le 12/12/2026) | Usage relevé le 12/12/2026 | À 100 % | Ce qui rattrape |
|---|---|---|---|---|
| Worker : requêtes par jour | 100 000, remise à zéro à minuit UTC (https://developers.cloudflare.com/workers/platform/limits/) | environ 96 déclenchements planifiés par jour (un toutes les 15 minutes) = 0,1 % ; la page ne dit pas si un déclenchement planifié compte | erreur 1027 | — |
| Worker : CPU par appel | 10 ms par requête et par déclencheur planifié | quelques ms | erreur 1102 | — |
| Worker : déclencheurs planifiés | 5 par compte | 1 | non publié | — |
| Worker : sous-requêtes | 50 par appel | moins de 10 | non décrit | — |
| E-mails depuis le Worker | destinataires vérifiés seulement (200 au plus) sur l'offre gratuite ; quota quotidien non publié (https://developers.cloudflare.com/email-service/platform/limits/, 07/12/2026) | une alerte par problème, rares | refus `E_DAILY_LIMIT_EXCEEDED` pour un destinataire non vérifié ; les envois vers les adresses vérifiées continuent | — |
| DNS : enregistrements de la zone | 200 pour une zone créée depuis le 01/09/2024, 1 000 avant (https://developers.cloudflare.com/dns/manage-dns-records/) | à relever dans le tableau de bord de la zone | création refusée | ne supprimer rien : signaler les inutiles |
| API de Cloudflare | 1 200 requêtes par 5 minutes et par jeton (https://developers.cloudflare.com/fundamentals/api/reference/limits/) | quelques-unes par jour | 429 pendant 5 minutes | attendre |

## 4. Brevo (offre gratuite)

| Ligne | Limite (page lue le 12/12/2026) | Usage relevé le 12/12/2026 | À 100 % | Ce qui rattrape |
|---|---|---|---|---|
| E-mails par jour | 300 (https://help.brevo.com/hc/en-us/articles/208580669) ; pas de plafond par mois | 86 envois en 30 jours sur le compte (lu par l'API de statistiques, le compte est celui du propriétaire) : au plus 29 % d'une journée | jusqu'à 1 000 messages transactionnels gardés en file, puis perdus | — |
| API transactionnelle | envoi : 3 600 000 requêtes par heure, 1 000 par seconde ; statistiques des envois : 5 par minute ; les autres adresses `/v3/smtp/` : 300 par heure (https://developers.brevo.com/docs/api-limits) | quelques-unes par mois | 429 | — |
| Compte inactif | un compte gratuit non utilisé pendant 4 mois est supprimé ; des e-mails transactionnels réguliers comptent comme une activité | actif | suppression définitive | un envoi d'essai tous les trimestres si Sovermap n'envoie plus rien |

## 5. Les résolveurs et les sources de la collecte

La politesse du projet (`docs/sources.md`, `docs/methode.md`) est toujours plus basse que ce que les pages permettent.

| Service | Limite (page lue le 12/12/2026) | Usage de la collecte du 12/12/2026 (`etat.json`) | À 100 % | Ce qui rattrape |
|---|---|---|---|---|
| Quad9 | aucun chiffre ; les gros utilisateurs sont invités à écrire (https://quad9.net/support/faq/) ; le projet : 2 questions par seconde au plus | contrôle : 5 460 noms et 2 012 MX, soit 7 472 questions pour 14 domaines en repli | non publié | politesse seule |
| Cloudflare 1.1.1.1 | aucun chiffre (https://developers.cloudflare.com/1.1.1.1/infrastructure/network-operators/) ; le projet : 6 questions par seconde au plus pour la passe de second avis | la passe de second avis du jour | non décrit | politesse seule |
| Serveurs interrogés par la collecte | le projet : 9 questions par seconde au plus par serveur (`debitMaxParServeur`) | 486 694 questions en 13 747 s, maximum 9 par seconde par serveur, aucune seconde au-delà | un serveur peut nous ralentir | l'horloge d'étalement |
| RIPEstat | pas de limite, mais s'enregistrer au-delà de 1 000 requêtes par jour ; 8 en même temps au plus (https://stat.ripe.net/docs/02.data-api/) | quelques dizaines par jour | limitation | — |
| API Recherche d'entreprises | 7 requêtes par seconde par IP (https://recherche-entreprises.api.gouv.fr/openapi.json) | la politesse du projet : 1 par seconde ; 0 dans la collecte quotidienne | 429 | — |
| INPI (registre national des entreprises) | 10 000 appels ou 10 000 Mo par jour (documents techniques « Actes » v4.0 et « Comptes annuels » v5, juin 2025) ; les conditions du registre des bénéficiaires effectifs tiennent plus de 10 requêtes par minute pour une extraction substantielle, interdite : le projet retient **10 par minute au plus** pour tout appel à l'INPI | le projet s'impose 300 par jour ; aucun appel dans la collecte quotidienne ; 0 le 12/12 | 429 | politesse seule |
| SEC EDGAR | 10 requêtes par seconde, agent déclaré (lu par un résumé, la page elle-même répond 403 aux robots) | quelques documents à la main ; la page « Request Rate Threshold Exceeded » du 29/11/2026 | blocage de l'adresse pendant 10 minutes | attendre |
| Hugging Face | 500 appels d'API et 3 000 téléchargements par fenêtre de 5 minutes et par IP, sans compte (https://huggingface.co/docs/hub/rate-limits) | un téléchargement par collecte | 429 | — |
| IPtoASN | aucune limite pour les fichiers ; le téléchargement automatique du fichier est fermé par son `robots.txt` (relu le 12/12/2026) | 0 : le fichier se relève à la main | sans objet | — |
| GLEIF | 60 requêtes par minute et par utilisateur (documentation officielle de l'API) | quelques-unes par recherche à la main | non décrit | — |
| PeeringDB | écartée comme source (fiche 26) ; 20 requêtes par minute sans compte, si une lecture à la main reste permise | 0 | — | — |
| BODACC, Wikidata, RouteViews, Team Cymru | pas de limite chiffrée lue (les interfaces d'API sont fermées aux robots, ou non lues) | 0 dans la collecte | — | politesse seule |

## 6. Search Console, IndexNow, Bing

| Ligne | Limite (page lue le 12/12/2026) | Usage | À 100 % | Ce qui rattrape |
|---|---|---|---|---|
| Search Console, inspection d'adresses (API) | 2 000 par jour et par site, 600 par minute (https://developers.google.com/webmaster-tools/limits) | 0 par l'API ; quelques-unes à la main | erreur « quota exceeded » | attendre 15 minutes, puis le lendemain |
| « Demander une indexation » | une limite par jour, dont le chiffre n'est pas publié (https://support.google.com/webmasters/answer/9012289) | quelques-unes par jour au plus | l'outil refuse | envoyer le plan du site |
| IndexNow | 10 000 adresses par envoi ; aucun chiffre par jour ; pas plus d'un envoi par jour de la même adresse sans changement (https://www.indexnow.org/documentation) | un envoi le soir (`indexnow.yml`) | 429 | attendre le lendemain |
| Bing, adresses envoyées par jour | un quota existe, sa valeur n'est pas publiée (le titre d'un article de Bing de 2019 dit « jusqu'à 10 000 par jour », non confirmé par une page lue) | quelques-unes à la main | non publié | passer par IndexNow |

## 7. Le disque du PC (Windows)

| Dossier | Mesure du 12/12/2026 | Seuil | Ce qui rattrape |
|---|---|---|---|
| Disque C: | 164 Go libres sur 952 Go (17 %) | alerte quand moins de 20 Go sont libres (un build et un navigateur d'essai demandent plusieurs Go) | le ménage |
| `~\sovermap` (le dépôt, `node_modules` et `.next` compris) | 0,78 Go | 3 Go | `npm ci` après avoir vidé `.next` |
| `%LOCALAPPDATA%\sovermap` (outils, copies de sources, CLI vérifiée) | 0,55 Go | 3 Go | le ménage de fin de chantier |
| `Downloads\Sovermap-C3` | 0,11 Go | 1 Go | le ménage de fin de chantier |

## Ce qui reste à relever à la main (jamais lu par un robot)

- la page Usage de l'équipe Vercel (toutes les lignes, avec la part de chaque projet) ;
- le tableau de bord de la zone sovermap.com (enregistrements) et du Worker de l'horloge ;
- le quota de Bing et le nombre de demandes d'indexation restantes ;
- les conditions de data.inpi.fr (le défi de sécurité du site les ferme aux robots).

Chaque ménage de fin de chantier fait le point des quotas : le tableau ci-dessus, relevé avant et après, avec la place gagnée.
