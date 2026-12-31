# Les quotas des services gratuits

*Les limites que les pages officielles des services affichent, et ce que Sovermap s'impose en dessous. Quand une page ne chiffre pas une limite, la ligne dit « non publié » ; l'usage d'un compte n'est jamais écrit ici.*

**Le but** : au plus 15 % d'un quota compté par compte en temps normal, et la moitié de ceux comptés par dépôt ou par zone. Un service gratuit qui dépasse sa limite s'arrête, et Vercel met alors tout le compte en pause. Un dépassement coûterait donc plus qu'une alerte : on agit à 70 %, jamais à 100 %.

**Les seuils** (le contrôle quotidien les applique à ce qu'un jeton déjà en place peut lire ; le reste se lit à la main, voir « Qui lit quoi ») :
- **plus de 50 %** : une ligne dans une issue ouverte par le robot (« La branche donnees grossit » ou « Cache des Actions : il se remplit ») ;
- **plus de 70 %** : le geste qui se défait, fait par le robot lui-même quand il existe (le cache des Actions : il supprime les caches de paquets npm, que la prochaine exécution refait ; jamais ceux des derniers jours de la collecte), et l'issue qui dit ce qu'il a fait ; quand rien ne se défait (la taille du dépôt), l'issue dit les faits. Aucun e-mail : personne ne peut faire plus que le robot ;
- **à 100 %** : ce que dit la colonne « À 100 % » ; la marche à suivre est dans `docs/urgence.md` § 2.

## La part de Sovermap, le fusible

**La règle** : sur la fenêtre de chaque quota compté par compte (jour, mois ou 30 jours glissants), Sovermap prend **15 % au plus** en temps normal, et le moins possible.

| Quota | Compté pour | Plafond de Sovermap |
|---|---|---|
| CPU actif (4 h) | le compte Vercel | 36 min |
| Invocations de fonctions (1 000 000) | le compte Vercel | 150 000 |
| Requêtes du CDN (1 000 000) | le compte Vercel | 150 000 |
| Données vers les visiteurs (100 Go) | le compte Vercel | 15 Go |
| Transfert vers les fonctions (10 Go) | le compte Vercel | 1,5 Go |
| Mémoire des fonctions (360 Go-heures) | le compte Vercel | 54 Go-heures |
| Lectures et écritures ISR (1 000 000 et 200 000 par mois) | le compte Vercel | 150 000 et 30 000 |
| Stockage des déploiements (10 Go) | le compte Vercel | 1,5 Go |
| Déploiements (100 par jour) | le compte Vercel | un par jour ; 15 au plus, préversions comprises, un jour de travaux |
| Calcul des Actions des dépôts privés (12 $ par mois) | le compte GitHub | 0 : le dépôt est public, ses minutes ne sont pas comptées |
| Requêtes des Workers (100 000 par jour) et déclencheurs planifiés (5) | le compte Cloudflare | 15 000 ; 1 déclencheur |
| E-mails (300 par jour) | le compte Brevo | 45 |

Le dépôt, son cache et ses artefacts (GitHub), la zone DNS (Cloudflare) et le compte INPI ont leurs propres limites. Le site n'optimise aucune image : le quota de transformations de Vercel ne sert pas.

**Ce qui prévient** : le contrôle quotidien lit seul la taille du dépôt et le cache des Actions ; le déploiement lit seul son propre poids. Aucun jeton ne lit l'usage de Vercel sur l'offre gratuite (la facturation et l'observabilité répondent 404, vérifié le 12/12/2026) : aucun relevé ni geste ne part seul à 70 % ou à 90 % de Vercel. Le seul signal que le robot lit côté Vercel est la pause : si la production répond 503 « DEPLOYMENT_PAUSED », il ouvre l'issue « Production : Vercel a mis le projet en pause » et envoie un e-mail, car Vercel ne reprend pas seul un compte gratuit en pause (https://vercel.com/docs/errors/DEPLOYMENT_PAUSED, lu le 19/12/2026) : seul le titulaire du compte le reprend dans le tableau de bord. **Vercel envoie lui-même un e-mail au compte quand une limite approche, puis quand elle est dépassée** (https://vercel.com/docs/plans, lu le 14/12/2026) : c'est le signal du fusible, avec le relevé à la main.

**Le fusible à 90 %** d'une limite du compte Vercel : le mode défi contre les attaques (« Attack Mode »), gratuit sur toutes les offres ; les requêtes qu'il bloque ne comptent pas, les moteurs de recherche passent, et tout revient en un clic (https://vercel.com/docs/vercel-firewall/attack-mode). Il se lance à la main, parce qu'aucun chiffre ne dit quand : le robot n'a pas d'usage à lire. Dans Edge : le projet sovermap, puis « Firewall », le menu « ⋯ » en haut à droite, « Enable Attack Mode », puis « Enable for 24 Hours » (1, 6 ou 24 heures au plus : à relancer chaque jour tant qu'il le faut). Pour l'arrêter : le même menu, « Disable Attack Mode ». Il vaut pour tout le projet : il n'a pas été essayé en production. Pendant qu'il est actif, un contrôle lancé par un programme peut voir la page de vérification de Vercel : ce n'est pas une panne. S'il ne suffit pas, la suite est dans `docs/urgence.md` § 2 (la règle d'urgence (b), puis la porte fermée). Rien n'est jamais supprimé automatiquement.

## Ce qui coûte encore à la demande

Presque tout est préparé à la construction, après chaque publication : les listes, les textes, les ministères, les pays, les quatre derniers mois du journal, les fichiers (plans, flux, `llms.txt`, index de recherche), chaque société, région et département (290, 18 et 101 par langue). Une partie des Radiographies l'est aussi : celles des 1 258 domaines de l'État en `.gouv.fr`, dans les deux langues, et celles de 187 autres sites de l'État que l'on cherche, en français (`lib/donnees/sites-cherches.ts`). Les données se lisent alors dans un seul fichier, l'archive de la branche `donnees` à la révision que le déploiement a vue (`scripts/donnees/telecharger.ts`, une requête à `codeload.github.com` par construction, trois essais au plus à quelques secondes d'écart). La vérification fichier par fichier avec les sommes de `etat.json` ne repère qu'un fichier abîmé ou coupé : `etat.json` et ses sommes viennent de la même archive. La confiance repose sur TLS et sur le commit fixé d'un dépôt public. Si le téléchargement échoue (cela ne fait jamais échouer la construction), chaque fichier se lit par son adresse : une construction lourde, environ 6 000 lectures de GitHub. Une fiche préparée est un fichier du CDN : aucune fonction ne tourne, quel que soit le visiteur. Son adresse reste la même : un routage (`lib/vues.ts`) envoie la Radiographie d'un de ces domaines vers sa page préparée (`/preparees/radiographie/[domaine]`, adresse interne). Une adresse de société, de région ou de département que la construction n'a pas préparée répond 404, sans rien calculer.

Les autres pages sont calculées à leur première visite, puis gardées par le CDN jusqu'au déploiement suivant (`lib/cache.ts`, `lib/vues.ts`) :

| Adresse (et sa version anglaise) | Pourquoi elle reste à la demande |
|---|---|
| `/radiographie/[domaine]` de tout autre domaine : les 39 774 domaines hors de l'État, et ceux de l'État qui ne finissent pas par `.gouv.fr` (567 en français, 754 en anglais) | toutes portent `noindex` ; les préparer ferait environ 2,2 Go par langue. Une même route ne peut pas préparer une partie de ses valeurs et calculer les autres : chacune serait écrite dans le cache durable de la régénération incrémentale, qui se compte à l'écriture (200 000 par mois sur l'offre Hobby) |
| `/communes/[cle]` (20 541), `/groupements/[cle]` (1 247) | toutes portent `noindex` ; les préparer ferait environ 0,8 Go par langue |
| `/radiographie/[domaine]?mode=expert` d'une fiche préparée (et `/en/…`) | la vue experte dépend de la requête, que la page préparée ne lit pas : elle a sa propre page, vers laquelle le routage envoie l'adresse ; un autre domaine répond lui-même à sa vue experte |
| `/journal/[date]` d'un jour plus ancien que le mois du dernier jour publié et les trois précédents (`joursPrepares`) | le journal gagne deux pages par jour, environ 35 Mo par an. La même route prépare les jours récents et fait les anciens à leur première visite, dans le cache de la régénération incrémentale : quelques centaines de pages au plus, fermées aux robots qui rassemblent des pages. Une adresse inventée sous `/journal/` y fait aussi un calcul court, qui répond « introuvable » |
| `/societes/[cle]?perimetre=…` et `?page=…` (et `/en/…`) | les vues et les pages d'une longue liste dépendent de la requête, de même |
| `/ministeres/comparer/aller` | formulaire envoyé sans JavaScript et ancienne adresse à paramètres : elle ne lit aucune donnée, et le cache du CDN la garde un jour |

**`robots.txt` ferme ces pages aux robots qui rassemblent des pages** (moteurs, recherche des assistants, entraînement), sauf les Radiographies des sites de l'État : aucune n'est dans un index, et la plus grande part de leurs visites venait de robots (`docs/referencement.md` § 3 et § 6). Un lecteur, et un assistant qui lit pour une personne, les ouvrent comme avant.

Une adresse de ce tableau dont la requête n'est pas propre (une clé de plus, une valeur inutile, un domaine en capitales) répond aussitôt 308 vers son adresse propre, avant toute lecture. Une fiche préparée ne lit pas la requête : une clé qu'elle ne lit pas (`utm_…`, `fbclid`) sert le même fichier, et un nom qu'elle n'a pas préparé (le même domaine écrit en capitales) répond 404.

Aucun `middleware` ni `proxy`, aucune route d'API : la recherche tourne dans le navigateur. « Comparer deux ministères » est préparé à la construction, une page par paire (276 par langue pour les 24 ministères du jour).

**Ce que pèse un déploiement** (la production du 26/12/2026, chez Vercel) : 5 074 pages, 41 032 fichiers, **396 Mo**. Le 23/12, avant les pages de 145 sociétés nouvellement connues, il en pesait 371 ; la même construction en pesait 306 sur un PC. L'écart vient de Vercel, qui range à côté de chaque fichier préparé ses réglages, et dans chaque route la liste de toutes les pages préparées.

| Famille (chez Vercel, le 26/12/2026) | Pages | Mo |
|---|---|---|
| Radiographies | 2 703 | 158 |
| Sociétés et organismes | 880 | 53 |
| Ministères et leurs comparaisons | 650 | 48 |
| Départements | 202 | 46 |
| Pays | 498 | 21 |
| Régions | 36 | 6 |
| Le code du site et de ses routes | | 53 |
| Tout le reste (accueil, listes, textes, journal, plans, recherche) | 105 | 11 |

Chaque page est gardée trois fois : son texte, ses données de navigation et les morceaux de ces données. Ce qui est pareil partout ne voyage donc plus avec chacune : `scripts/entretien/README.md` dit comment.

L'offre Hobby garde 10 Go de déploiements pour tout le compte (https://vercel.com/docs/deployment-storage, lu le 19/12/2026) ; au-delà, les déploiements sont bloqués. Sa règle de conservation garde toujours les trois dernières productions réussies (https://vercel.com/docs/deployment-retention, lu le 19/12/2026) ; le robot, lui, n'en garde que deux, en supprimant les autres une par une : environ 0,8 Go. Le retour en arrière reste entier, car l'offre Hobby ne revient qu'à la production précédente. **Une préversion pèse autant et compte aussi** : elle se supprime après son contrôle, sinon le robot la supprime au bout de douze heures. Ce que l'offre compte vraiment se lit dans la page Usage de Vercel.

**Le budget** : la valeur atteinte chez Vercel le 26/12/2026, 396 Mo, plus 10 %, soit 435 Mo. Il reste sous 500 Mo par déploiement et 1 Go pour les deux productions gardées. Chez Vercel, la construction finit par se peser (`buildCommand` de `vercel.json`, `scripts/poids-deploiement.ts`) et dit son poids, famille par famille, dans une ligne de son journal. Après chaque mise en production, le workflow de déploiement relit cette ligne par l'API de Vercel (`scripts/deploiement/poids.mjs`) et ouvre l'issue « Le poids du déploiement » au-delà du budget, ou si la construction ne dit plus rien. Un fichier écrit après la construction ne serait pas servi : Vercel rassemble ce qu'il publie pendant `next build`, dans `.next/output` (essayé sur une préversion le 23/12/2026). **Un budget dépassé ne retient jamais rien**, ni la publication du jour ni une mise à jour de sécurité. La CI construit sur des données inventées, plus petites : elle tient donc la liste des familles préparées et le poids d'une page de chacune (`e2e-site/construction.spec.ts`). Préparer une famille de plus est un choix, que l'on pèse d'abord.

**Pourquoi pas toutes les fiches.** Les 41 786 Radiographies, les communes et les groupements feraient encore environ 6 Go par déploiement, dans les deux langues (54 Ko par Radiographie, 36 Ko par commune). Deux productions dépasseraient la limite du compte. Aucune de ces pages n'est à l'index : un moteur ne les garderait pas.

**À savoir si le choix change** : `dynamicParams = true` avec une liste partielle de valeurs, qui rendrait chaque valeur non préparée à sa première visite, n'est pas retenu. Mesuré en local : Next.js écrit alors chaque page rendue à la demande dans le cache d'incrémentation (`x-nextjs-cache: MISS`, puis `HIT`, `Cache-Control: s-maxage=31536000`), et une page qui attend la requête (`connection()`) y répond 500. Sur Vercel, ces écritures se comptent (8 Ko l'unité ; https://vercel.com/docs/incremental-static-regeneration/limits-and-pricing, lu le 19/12/2026), et les visites de 40 000 domaines pourraient les épuiser. Le routage par le suffixe `.gouv.fr` garde les autres domaines dans une route ordinaire, qui ne les écrit pas.

## Qui lit quoi

| Ce qui se lit | Comment | Quand |
|---|---|---|
| GitHub : taille du dépôt (branche `donnees` comprise), cache des Actions | par le jeton des Actions, dans le contrôle quotidien (`scripts/controle/controle.mjs`, `tailleDuDepot()` et `cacheDesActions()`) | chaque jour, 19:53 UTC |
| Vercel : le poids du déploiement en production | dans le journal de sa construction, par l'API de Vercel et le jeton de déploiement (`scripts/deploiement/poids.mjs`), puis comparé au budget (`scripts/controle/controle.mjs`, `poidsDuDeploiement()`) | après chaque mise en production |
| Vercel : toutes les lignes de la page Usage du compte | **à la main, dans Edge** : aucun jeton ne la lit sur l'offre Hobby (la facturation et l'observabilité répondent 404 par l'API, et la CLI `vercel billing usage` répond « données de facturation indisponibles », vérifiés le 12/12/2026) | à chaque relevé des quotas, à chaque alerte et après chaque pic ; aucun contrôle ne le rappelle |
| Brevo : plan, crédits, envois sur 30 jours | par une clé d'API, en lecture seule (`scripts/entretien/quotas.mjs`) | à chaque relevé des quotas |
| Cloudflare : le Worker de l'horloge | tableau de bord de la zone et du Worker seulement, dans Edge, en lecture seule | à chaque relevé des quotas |
| Résolveurs et sources de la collecte | l'état du jour (`etat.json` : questions par résolveur, débit maximal par serveur, échecs) | chaque collecte ; la page Qualité l'affiche |

## 1. Vercel (offre Hobby, quotas comptés par compte)

**La fenêtre** : l'offre Hobby n'a pas de cycle de facturation ; la page Usage dit que les limites portent sur les 30 derniers jours, et que l'usage d'un jour cesse de compter 30 jours plus tard (fenêtre glissante). Les pages d'aide disent « en général attendre 30 jours » après un dépassement et que le compte mis en pause « ne reprend pas tout seul ».
**Au dépassement d'une limite** (page de tarification des fonctions, lue le 12/12/2026) : tous les déploiements du compte sont mis en pause, la production répond 503 `DEPLOYMENT_PAUSED`, l'état dure tant que personne n'agit (le support, ou une offre payante : jamais choisie sans accord). Cas particuliers : images (402, les images déjà en cache restent), cache d'exécution (pause pour le reste de la période), stockage des déploiements (déploiements bloqués).
**Ce que Sovermap peut faire pour baisser** : la liste de `docs/urgence.md` § 2, dans l'ordre (cache, robots gourmands refusés par le pare-feu, défi ou limite de débit, règle d'urgence (b), porte fermée). Un refus du pare-feu ne compte ni en requêtes ni en transfert ni en CPU.

| Ligne | Limite (page lue le 12/12/2026) | À 100 % | Ce qui rattrape |
|---|---|---|---|
| CPU actif des fonctions (Fluid Active CPU) | 4 h (https://vercel.com/docs/functions/usage-and-pricing) | pause du compte | urgence du quota (`docs/urgence.md` § 2) : refuser au pare-feu les robots gourmands (`GROUPES_ROBOTS_GOURMANDS`, `lib/robots-ia.ts`), jamais une version de navigateur |
| Invocations de fonctions | 1 000 000 (même page) | pause | idem |
| Requêtes du CDN | 1 000 000 (https://vercel.com/docs/pricing) ; une requête refusée par le pare-feu ne compte pas | pause | pare-feu ; le CDN garde les pages calculées à la demande jusqu'au déploiement suivant |
| Données vers les visiteurs (Fast Data Transfer) | 100 Go (https://vercel.com/docs/plans/hobby) | pause | pare-feu |
| Transfert du CDN vers les fonctions (Fast Origin Transfer) | 10 Go (https://vercel.com/docs/plans/hobby) | pause | pare-feu ; moins d'appels de fonctions |
| Mémoire des fonctions | 360 Go-heures (page des fonctions) | pause | — |
| Lectures et écritures ISR | 1 000 000 de lectures et 200 000 écritures par mois (https://vercel.com/pricing, 14/12/2026) ; le cache d'exécution : les mêmes chiffres (https://vercel.com/docs/pricing) | non publié | — |
| Transformations d'images | 5 000 (https://vercel.com/docs/image-optimization/limits-and-pricing) ; lectures du cache 300 000 ; écritures 100 000 | 402 pour les images nouvelles ; celles en cache restent | — |
| Minutes de build | aucun quota publié pour Hobby ; un build dure 45 min au plus (https://vercel.com/docs/builds/managing-builds) | build interrompu après 45 min | — |
| Déploiements par jour | 100 par jour, 100 par heure, 60 par 5 minutes (https://vercel.com/docs/limits) ; **Sovermap en fait un par jour**, celui qui suit la collecte (15 au plus un jour de travaux, préversions comprises, dont 2 gardés pour une urgence) | non publié | une fusion et le rejeu de l'historique attendent la mise en production du jour ; ne partent sans l'attendre qu'une reprise après un échec, une version de sécurité, une page clé fermée aux moteurs deux jours de suite (une seule fois) et un départ à la main (`deploiement.yml`) |
| Stockage des déploiements | 10 Go pour tout le compte (https://vercel.com/docs/deployment-storage) ; **Sovermap vise moins de 1 Go** (une construction ou une préversion ouverte le dépasse un peu, le temps qu'elle dure) | déploiements bloqués, suppression immédiate des non protégés | le nettoyage de `deploiement.yml` (ci-dessous), la durée de conservation, et une seule mise en production par jour |
| Conservation des déploiements (réglage du projet) | une durée par type de déploiement, à partir d'un jour (réglage du projet, « Build and Deployment », « Deployment Retention Policy », lu le 17/12/2026) | **un jour pour les quatre types** (annulés, en erreur, préversions, productions) ; Vercel garde en plus, quoi qu'on règle, les trois dernières productions prêtes et les trois derniers déploiements créés ; les déploiements plus vieux sont supprimés par Vercel | rien à faire |
| Règles personnalisées du pare-feu | 3 par projet, dont au plus 1 de limitation de débit (https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing) | non publié | pour un robot de plus : un groupe de plus dans la règle permanente (`GROUPES_ROBOTS_GOURMANDS`, `lib/robots-ia.ts`), jamais une quatrième règle |
| Blocage d'adresses | 10 par projet (même page) | non publié | — |
| Durée d'une fonction, taille | 300 s ; 2 Go ; 250 Mo ; corps de 4,5 Mo (https://vercel.com/docs/functions/limitations) | 504, 413, 500 | — |
| Journaux d'exécution | 1 heure de conservation (https://vercel.com/docs/limits) | — | l'observabilité garde 12 heures : relever vite après un pic |
| Tâches planifiées de Vercel | une par jour au plus (https://vercel.com/docs/cron-jobs/usage-and-pricing) | le déploiement échoue | — |

**Le stockage des déploiements** se compte en permanence. Ce que le robot fait seul pour rester sous 1 Go :
- une seule mise en production par jour, après la collecte ; une fusion et le rejeu de l'historique l'attendent (`deploiement.yml`) ;
- avant un déploiement, la tâche `liberer` supprime ce qu'un ménage précédent aurait laissé. Elle garde la production en cours et celle d'avant : si celle qui est en ligne est mauvaise, la bonne attend encore pendant que la suivante se construit. Le projet garde donc deux productions, trois le temps d'une construction (environ 1,2 Go) ;
- après un déploiement réussi et vérifié de l'extérieur, la tâche `nettoyer` supprime le reste, un par un, en commençant par les plus anciens (quarante au plus à chaque passage). Elle ne touche jamais la production en cours ni celle d'avant, un déploiement qui porte une adresse ou qui se construit, ni une préversion de moins de douze heures ;
- la conservation du projet est d'un jour.

Vercel garde un déploiement supprimé deux jours de plus avant de le retirer pour de bon (« Recently Deleted Deployments », réglages du projet, « Security »). `nettoyer.mjs --essai` montre ce qu'il supprimerait, sans rien supprimer.

**Alerte** : le contrôle quotidien ne lit pas ces lignes (aucun jeton ne le peut) : elles se relèvent à la main, dans la page Usage du compte, quand quelqu'un l'ouvre ; la pause du compte, elle, se voit de l'extérieur (503 « DEPLOYMENT_PAUSED ») et déclenche l'e-mail du contrôle quotidien. La marche à suivre pour réduire est dans `docs/urgence.md` § 2.

## 2. GitHub (offre Free, organisation, dépôt public)

| Ligne | Limite (page lue le 12/12/2026) | À 100 % | Seuil et ce qui rattrape |
|---|---|---|---|
| Minutes des Actions | aucune minute comptée sur les exécuteurs standard d'un dépôt public (les dépôts privés du même compte se partagent 12 $ de calcul par mois sur l'offre Free) (https://docs.github.com/en/billing/concepts/product-billing/github-actions) | sans objet | — |
| Tâches en même temps | 20 pour l'offre Free (https://docs.github.com/en/actions/reference/limits) | la page ne dit pas : non publié | — |
| Durée d'une tâche | 6 heures ; un workflow 35 jours | la tâche est arrêtée | la collecte reprend par le marqueur |
| Cache des Actions | 10 Go par dépôt (https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching) ; une entrée non lue depuis 7 jours est supprimée ; la limite peut être relevée, mais au-delà de 10 Go c'est payant : on ne la relève pas | GitHub efface les plus anciens, dont ceux de la collecte | chaque jour, le robot supprime ce qui ne sert plus : les vieilles bases de CodeQL (clé `codeql-overlay-base-database-`, les deux plus récentes gardées) et ce que la collecte a laissé il y a plus de trois jours, sept pour les essais (clés `collecte-…`, les deux derniers jours de chaque sorte toujours gardés), et les caches de paquets npm que personne n'a lus depuis deux jours (clé `node-cache-`, 150 Mo chacun) ; à 5 Go (50 %), une ligne d'issue si le cache reste au-dessus ; à 7 Go (70 %), le robot supprime les caches de paquets npm (clé `node-cache-`, les moins lus d'abord), et l'issue le dit |
| Artefacts | 500 Mo pour l'offre Free, pour les dépôts privés ; pour un dépôt public la page ne dit pas : non publié (même page) ; conservation 90 jours | non publié | le ménage supprime ceux de plus de 7 jours que la collecte n'utilise pas |
| Taille du dépôt (branche `donnees` comprise) | 1 Go recommandé, 5 Go « fortement recommandé » ; 10 Go sur disque sur une autre page ; poussée de 2 Go au plus (https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github) | un courriel du support peut demander une correction ; lenteur | une ligne d'issue à 500 Mo (50 %), les faits à 700 Mo (70 %), sans e-mail du contrôle. Seule une réécriture de la branche `donnees` la réduit : la rotation (workflow `Rotation`, `docs/rotation-donnees.md`) la fait seule dès 400 Mo, en gardant l'historique dans une archive, et son issue dit pourquoi si elle s'arrête (l'e-mail ne part que si la lecture du lundi de la clé de l'application et de ses droits échoue) |
| Fichier | avertissement à 50 Mio, blocage à 100 Mio | blocage de la poussée | la collecte coupe en parquets |
| Releases | 1 000 fichiers par Release, 2 Gio par fichier, pas de limite de taille totale ; nombre de Releases : non publié | non publié | — |
| API, jeton de l'application | 5 000 requêtes par heure au moins (https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) ; jeton des Actions : 1 000 par heure et par dépôt | 403 ou 429, attendre `x-ratelimit-reset` | — |
| API, limites secondaires | 900 points par minute et par point d'accès ; 80 créations de contenu par minute, 500 par heure | 403 ou 429 | attendre une minute |
| Dependabot | 5 PR de versions, 10 PR de sécurité ouvertes au plus ; il suspend ses mises à jour quand une de ses PR reste ouverte plus de 90 jours sans action d'un utilisateur pendant 90 jours (https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/troubleshoot-dependency-security/dependabot-updates-stopped, lu le 19/12/2026) | il cesse d'ouvrir des PR | le contrôle quotidien ferme les PR de Dependabot ouvertes depuis 80 jours (une version majeure laissée de côté) ; Dependabot ne reproposera que pour une version plus récente |
| Planification | les workflows planifiés d'un dépôt public sont désactivés après 60 jours sans activité (https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows, lu le 19/12/2026 : la page ne dit pas ce qui compte comme une activité) ; les départs peuvent être en retard | désactivation (état `disabled_inactivity`) | l'horloge réactive à chaque tour ceux dont l'état est `disabled_inactivity` ; `fraicheur.yml` et les contrôles les réactivent aussi (`docs/robot.md`) |

## 3. Cloudflare (offre gratuite : la zone sovermap.com et le Worker de l'horloge)

| Ligne | Limite (page lue le 12/12/2026) | À 100 % | Ce qui rattrape |
|---|---|---|---|
| Worker : requêtes par jour | 100 000, remise à zéro à minuit UTC (https://developers.cloudflare.com/workers/platform/limits/) | erreur 1027 | — |
| Worker : CPU par appel | 10 ms par requête et par déclencheur planifié | erreur 1102 | — |
| Worker : déclencheurs planifiés | 5 par compte | non publié | — |
| Worker : sous-requêtes | 50 par appel | non décrit | — |
| E-mails depuis le Worker | destinataires vérifiés seulement (200 au plus) sur l'offre gratuite ; quota quotidien non publié (https://developers.cloudflare.com/email-service/platform/limits/, 07/12/2026) | refus `E_DAILY_LIMIT_EXCEEDED` pour un destinataire non vérifié ; les envois vers les adresses vérifiées continuent | — |
| DNS : enregistrements de la zone | 200 pour une zone créée depuis le 01/09/2024, 1 000 avant (https://developers.cloudflare.com/dns/manage-dns-records/) | création refusée | ne supprimer rien : signaler les inutiles |
| API de Cloudflare | 1 200 requêtes par 5 minutes et par jeton (https://developers.cloudflare.com/fundamentals/api/reference/limits/) | 429 pendant 5 minutes | attendre |

## 4. Brevo (offre gratuite)

| Ligne | Limite (page lue le 12/12/2026) | À 100 % | Ce qui rattrape |
|---|---|---|---|
| E-mails par jour | 300 (https://help.brevo.com/hc/en-us/articles/208580669) ; pas de plafond par mois | jusqu'à 1 000 messages transactionnels gardés en file, puis perdus | — |
| API transactionnelle | envoi : 3 600 000 requêtes par heure, 1 000 par seconde ; statistiques des envois : 5 par minute ; les autres adresses `/v3/smtp/` : 300 par heure (https://developers.brevo.com/docs/api-limits) | 429 | — |
| Compte inactif | un compte gratuit non utilisé pendant 4 mois est supprimé ; des e-mails transactionnels réguliers comptent comme une activité | suppression définitive du compte, de ses clés et de l'expéditeur | **rien ne casse** : aucun workflow, aucun Worker ni aucune page ne lit Brevo (les alertes partent par Cloudflare ; seul `scripts/entretien/quotas.mjs`, à la main, le lit, et il écrit « HTTP 401 » sans s'arrêter) ; rien n'est envoyé par Brevo : on laisse le compte s'éteindre, on n'envoie pas d'essai. Si le compte disparaît, les deux clés de signature (`brevo1._domainkey`, `brevo2._domainkey`) restent dans la zone sans effet, et les textes des mentions légales et de la confidentialité qui disent que les réponses partent par Brevo seraient à relire avant tout nouvel envoi |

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

| Ligne | Limite (page lue le 12/12/2026) | À 100 % | Ce qui rattrape |
|---|---|---|---|
| Search Console, inspection d'adresses (API) | 2 000 par jour et par site, 600 par minute (https://developers.google.com/webmaster-tools/limits) | erreur « quota exceeded » | attendre 15 minutes, puis le lendemain |
| « Demander une indexation » | une limite par jour, dont le chiffre n'est pas publié (https://support.google.com/webmasters/answer/9012289) | l'outil refuse | envoyer le plan du site |
| IndexNow | 10 000 adresses par envoi ; aucun chiffre par jour ; pas plus d'un envoi par jour de la même adresse sans changement (https://www.indexnow.org/documentation) | 429 | attendre le lendemain |
| Bing, adresses envoyées par jour | un quota existe, sa valeur n'est pas publiée (le titre d'un article de Bing de 2019 dit « jusqu'à 10 000 par jour », non confirmé par une page lue) | non publié | passer par IndexNow |

## Ce qui reste à relever à la main (jamais lu par un robot)

- la page Usage du compte Vercel (toutes les lignes) ;
- le tableau de bord de la zone sovermap.com (enregistrements) et du Worker de l'horloge ;
- le quota de Bing et le nombre de demandes d'indexation restantes ;
- sur la page Usage de Vercel, après le premier déploiement des fiches préparées : le stockage des déploiements (limite de 10 Go pour tout le compte) et les lectures du cache de régénération incrémentale (ISR Reads) que la lecture des pages préparées peut y ajouter : la page ne dit pas aujourd'hui si une page préparée en compte une à chaque visite ;
- les conditions de data.inpi.fr (le défi de sécurité du site les ferme aux robots).

Le domaine n'est pas un quota, mais il a une échéance : le contrôle quotidien lit sa date de fin dans la réponse publique du registre (RDAP, une requête par jour) et ouvre une issue à 45 jours, puis un e-mail à moins de 21 jours et à moins de 7 jours, redit chaque lundi tant que la date n'a pas changé ; une lecture du registre qui échoue deux fois finit en rouge, sans fausse alerte (`docs/robot.md`). Le jeton de Vercel qui déploie le site a, lui, sa date de fin écrite dans `scripts/controle/echeances.json` (un jeton limité au compte ne peut pas la lire chez Vercel), que la variable des Actions `VERCEL_JETON_FIN` peut remplacer : issue dès 60 jours avant la fin, e-mail dès 45 jours (`docs/robot.md`).
