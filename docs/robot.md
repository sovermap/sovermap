# Le robot de Sovermap : le refaire sur un PC neuf

Tout ce qui est public dans le dépôt `sovermap/sovermap` (commits, PR, Releases, réglages) est fait par un seul auteur : le robot, l'application GitHub « sovermap » de l'organisation, dont l'identité publique est `sovermap[bot]` (décision C3-1 : l'éditeur reste anonyme). Aucun compte personnel n'agit jamais sur ce dépôt : une seule action le nommerait publiquement, et les archives publiques de GitHub la garderaient.

Cette page dit comment refaire le robot sur un PC neuf, ou après la perte de sa clé. Elle se fait depuis la session de travail, quand le propriétaire écrit « refais le robot » ; le propriétaire ne fait que les gestes réservés à son compte, dans le navigateur. Les étapes se suivent dans cet ordre : les garde-fous d'abord, avant que la moindre clé n'arrive sur le PC.

## Ce qu'il faut

- Node.js (la version de `.nvmrc`), Git (avec Git Bash sous Windows), la ligne de commande `gh`.
- Le dépôt cloné dans `%USERPROFILE%\sovermap`.
- Le compte GitHub du propriétaire, propriétaire de l'organisation `sovermap`, ouvert dans le navigateur (pour la clé seulement).

## 1. Les garde-fous de la session de travail et de `git`, d'abord

- `.claude/settings.local.json` (jamais versionné) : la variable `GH_CONFIG_DIR` (le chemin complet du dossier `gh-anonyme`, point 5), `GCM_INTERACTIVE=never`, les règles `deny` qui refusent la lecture de la clé (`Read(~/.config/sovermap-app/*.pem)`, `Read(~/Downloads/*.pem)`) et de la liste locale des mots interdits, et l'inscription du crochet `PreToolUse` [`.claude/hooks/garde-identite.mjs`](../.claude/hooks/garde-identite.mjs) (outils `Bash|PowerShell|Monitor|Read|Edit|Write|Grep|Glob`) : il refuse, entre autres, de nommer la clé, `--brut`, `gh auth`, `git credential` et les traces du shell. Une fois posé, l'essayer sur un faux fichier `essai.pem` (lecture refusée), puis supprimer ce faux fichier.
- Le crochet `pre-push` de `git` (`.git/hooks/pre-push`, jamais versionné) lance [`scripts/garde-envoi.mjs`](../scripts/garde-envoi.mjs), puis `npm run scan:prive` : rien ne part vers l'organisation qui ne soit pas du robot, ou qui porte un mot interdit.

```sh
#!/bin/sh
racine=$(git rev-parse --show-toplevel) || exit 1
garde="$racine/scripts/garde-envoi.mjs"
if [ ! -f "$garde" ]; then echo "Refuse : scripts/garde-envoi.mjs manque ; rien ne part." >&2; exit 1; fi
node "$garde" "$1" "$2" || exit 1
if [ -f package.json ] && grep -q '"scan:prive"' package.json; then
  npm run --silent scan:prive || { echo "Refuse : npm run scan:prive a echoue." >&2; exit 1; }
fi
exit 0
```

- La liste locale des mots interdits (les noms et identifiants personnels, et les empreintes de l'ancien dépôt) ne se trouve que sur le PC du propriétaire, dans un dossier ignoré par Git, et dans le secret `PRIVE_MOTS` des Actions. Sur un PC neuf, elle se refait avec le propriétaire, sans jamais l'afficher. Quand la liste change, le secret de Dependabot se récrit par la commande `node scripts/entretien/secret-dependabot.mjs` (un tube, aucun mot affiché).

## 2. Le dossier de l'application

Hors du dépôt, jamais copié ni envoyé : `%USERPROFILE%\.config\sovermap-app\`. Il reçoit :

- les quatre scripts de [`scripts/robot/`](../scripts/robot/), recopiés tels quels : `jeton.mjs` (un jeton d'installation neuf, valable une heure, fait avec la clé), `ghs.sh` (`gh` en robot), `range-cle.sh` (range la clé téléchargée sans la lire), `git-credential-sovermap.sh` (l'aide de `git` pour `https://github.com/sovermap/` seulement) ;
- `app.json`, qui n'est pas secret :

```json
{
  "nom": "sovermap",
  "appId": 5971287,
  "clientId": "Iv23liYx5Yo2RpDTKAIg",
  "installationId": 186956392,
  "botId": 362490283,
  "botLogin": "sovermap[bot]"
}
```

- `cle.pem`, la clé privée : voir le point 3. Personne ne la lit jamais, ni ne l'affiche, ni ne la copie : seul `jeton.mjs` s'en sert.

## 3. Une clé neuve

Dans le navigateur, avec le compte du propriétaire : réglages de l'organisation `sovermap` › « Developer settings » › « GitHub Apps » › « sovermap » › « Private keys » › « Generate a private key ». Le navigateur télécharge un fichier `.pem` dans Téléchargements, qu'on n'ouvre jamais. Puis, dans Git Bash :

```sh
bash "$USERPROFILE/.config/sovermap-app/range-cle.sh"             # premier PC : « 1 clé déplacée, 0 restante »
bash "$USERPROFILE/.config/sovermap-app/range-cle.sh" --rotation  # une clé existe déjà
```

Dès que la clé neuve marche (point 4), l'ancienne se supprime dans la même page des réglages (« Delete ») : après un changement de PC aussi, pas seulement après une perte ou une fuite supposée (l'ancien PC garderait sinon une clé valable). Une clé n'expire pas d'elle-même.

## 4. Le contrôle

```sh
node "$USERPROFILE/.config/sovermap-app/jeton.mjs" --statut
```

Il doit finir par « statut : bon » : l'installation est celle de l'organisation `sovermap`, sur tous ses dépôts, avec exactement les permissions attendues (la liste est dans `jeton.mjs`). Puis `bash "$USERPROFILE/.config/sovermap-app/ghs.sh" api installation/repositories --jq .total_count` répond `1`.

## 5. `gh` sans compte, et `git` en robot

- Un dossier vide, jamais connecté : `%USERPROFILE%\.config\gh-anonyme\`. La variable `GH_CONFIG_DIR` le vise : un `gh` nu ne peut alors rien faire (il demande une connexion, et on ne la lui donne jamais) ; seul `ghs` agit, en robot.
- Dans le dépôt local, l'identité du robot et l'aide aux identifiants, pour la seule adresse `https://github.com/sovermap/`, exactement dans cet ordre (sans `--add`, la deuxième commande écraserait la première, et le gestionnaire d'identifiants du compte personnel répondrait) :

```sh
git config user.name "sovermap[bot]"
git config user.email "362490283+sovermap[bot]@users.noreply.github.com"
git config commit.gpgsign false
git config tag.gpgsign false
git config credential.https://github.com/sovermap.helper ""
git config --add credential.https://github.com/sovermap.helper '!bash "$USERPROFILE/.config/sovermap-app/git-credential-sovermap.sh"'
git config credential.https://github.com/sovermap.useHttpPath true
```

## La clé de la rotation de donnees

Le workflow `Rotation` (`docs/rotation-donnees.md`) est le seul endroit où la clé de l'application `sovermap` vit hors du PC : un secret d'un **environnement** de GitHub nommé `rotation`, que seule la branche `main` peut ouvrir, et que lit un seul job. Le workflow s'en sert pour fabriquer un jeton qui ne porte que l'écriture du contenu et des issues et la lecture des Actions, pour ce seul dépôt, le temps de la rotation.

- **Ce qu'il faut pour que ça marche** : l'environnement `rotation` limité à `main` ; son secret `CLE_ROBOT` ; l'application `sovermap` dans les contournements de la règle `donnees : ni suppression ni push forcé` (la seule branche concernée). Sans le secret ou sans l'exception, le workflow s'arrête sans rien changer, ouvre une issue et envoie le courriel d'alerte. Chaque lundi à 21:37 UTC, le job `verifier` relit la clé, les droits de son jeton, l'environnement et les règles (la liste des exceptions d'une règle seulement quand GitHub la rend), et ouvre une issue si l'un d'eux n'est plus ce qu'il doit être.
- **Refaire la clé** (si elle est perdue, ou après un changement de PC) : une clé neuve dans les réglages de l'application, la même ligne que ci-dessus (point 3) pour la ranger sur le PC, puis la poser comme secret de l'environnement par un tube (`node scripts/entretien/poser-secret.mjs rotation`, ou `ghs secret set CLE_ROBOT --env rotation -R sovermap/sovermap`, la clé sur l'entrée standard, jamais dans la commande), puis supprimer l'ancienne clé dans les réglages de l'application. Jamais afficher la clé.
- **Le jeton de Vercel du déploiement** (secret `VERCEL_TOKEN` de l'environnement `production`) : fait dans Vercel avec la fin « No Expiration », copié dans le presse-papiers, puis posé par `node scripts/entretien/poser-secret.mjs vercel --fin aucune`. L'outil ne demande rien à Vercel (le jeton d'une équipe ne dit sa fin à personne) : la fin se dit par le drapeau `--fin` (« aucune », ou la vraie date à venir d'un jeton qui finit), il pose le secret, puis la variable des Actions `VERCEL_JETON_FIN` que lit le contrôle mensuel, puis il vide le presse-papiers. Si la variable ne se pose pas après le secret, il le dit et on relance la même commande.
- **Sans la clé** : la rotation ne se fait plus, rien d'autre ne change ; la lecture du lundi ouvre une issue, la taille du dépôt monte et l'alerte de 500 Mo puis de 700 Mo le dit.

## Ce qui ne change pas

Le propriétaire n'agit jamais lui-même sur le dépôt public avec son compte personnel : pas un clic « Run workflow », « Re-run », une fusion ou un commentaire. Il ouvre sa session de travail dans `sovermap` et dit ce qu'il veut ; l'action se fait en robot.

## L'horloge (01/12/2026)

**Pourquoi** : le planificateur de GitHub saute des départs du dépôt, ou les lance avec plusieurs heures de retard. L'horloge les relance, pour que les données ne vieillissent pas quand personne ne regarde. Le planificateur de GitHub reste : l'horloge ne fait que rattraper.

**Ce qu'elle est** :
- une seconde application GitHub de l'organisation, `sovermap-horloge` : « Actions » en lecture et écriture, « Metadata » en lecture, rien d'autre, aucun webhook, installée sur le seul dépôt `sovermap/sovermap`. Son identité, `sovermap-horloge[bot]`, lance et annule des exécutions ; elle n'écrit jamais un commit. Ses identifiants (non secrets, mais gardés hors du dépôt) : `%LOCALAPPDATA%\sovermap\horloge\app.json` ; sa clé privée : rangée sans être lue par `bash "$USERPROFILE/.config/sovermap-horloge/range-cle.sh"`, puis posée et effacée par `pose-cle.mjs` (ci-dessous) ;
- un Worker Cloudflare, `sovermap-horloge`, sur l'offre gratuite : aucune route, ni adresse `workers.dev` ni adresses de préversion, un déclencheur toutes les 15 minutes. Le compte a, depuis le 02/12/2026, un sous-domaine `workers.dev` au nom neutre : sans lui, Cloudflare refuse le déclencheur (erreur 10063, `specs/001-sovermap/pieges-connus.md`, 101), même pour un Worker qui n'a pas d'adresse. Son code : `horloge/worker.mjs` et ses règles, `horloge/horaires.mjs` (prouvées par `tests/horloge.test.ts`) ; ses secrets : `APP_CLIENT_ID`, `INSTALLATION_ID`, `CLE_APPLICATION` (la clé, en PKCS#8), `ALERTE_DESTINATION` (l'adresse vérifiée du propriétaire) ; sa liaison d'envoi d'e-mail `ALERTE`, sans adresse dans la configuration.

**Ce qu'elle fait, à chaque tour** :
- elle lit les exécutions des workflows planifiés (la table `HORAIRES` égale leurs lignes `cron`, un test le prouve) ;
- elle relance (`workflow_dispatch`, depuis `main`) un départ que GitHub n'a pas créé 45 minutes après son heure, dans les 5 heures qui suivent ; jamais pendant qu'une exécution du même workflow tourne ou attend ; **ni pendant qu'un essai de PR mesure** (deux mesures doubleraient les questions aux serveurs) ; jamais un workflow qu'elle n'a pas pu lire ; **l'archive seulement le 1er du mois, seulement avant la collecte de ce jour-là, et jamais pendant qu'une collecte tourne** (celle du dernier jour, partie en retard, publierait après elle) ; une exécution lancée à la main, même un essai « disjoncteur », compte comme un départ du jour : la politesse envers les serveurs passe avant la fraîcheur (les départs suivants de GitHub restent) ; le déploiement quotidien avec `rattrapage` (il ne déploie que si la production ne sert pas la tête de `main`) ; Scorecard jamais (il n'a pas de départ à la main) ;
- **la collecte a sa propre règle** (chantier 4, B.3 ; `collecteARelancer`, `horloge/horaires.mjs`) : l'horloge est son départ principal, et le planificateur de GitHub (jamais à l'heure : 4 h 42 de retard en moyenne) le second. Elle la lance, depuis `main`, tant que le jour n'est pas publié (`date` de l'état publié), de 00:00 à 18:00 UTC (depuis le 11/12/2026 ; avant, de 04:00 : une collecte entière dure 4 h 30 environ, donc un départ à 04:00 ne publie jamais avant 08:30 ; le dernier tour est celui de 17:45 : une mesure dont le témoin serait écrit après 18:30 est refusée par le workflow), quand aucune exécution de la collecte ne tourne ni n'attend, **180 minutes après la création de la dernière exécution du jour** (le workflow compte 150 minutes depuis son témoin « mesure commencée », écrit quelques minutes après la création de l'exécution : une file d'attente, l'installation, l'attente d'un essai de PR jusqu'à 15 minutes, la sonde ; l'horloge prend 30 minutes de marge pour ne jamais demander un départ que le workflow refuse encore), et pas plus de huit exécutions de la collecte par jour ; jamais pendant qu'un essai de PR mesure. Le workflow décide de ce qu'il reste à mesurer (le jour, ou sa seconde moitié) et peut refuser (« jour ») : **une exécution refusée dure quelques secondes** (une réussite de moins de 3 minutes) : l'horloge attend alors 6 heures (le jour est sans doute fait, ou ses trois départs sont pris) ; un refus de la veille ne compte pas du tout, il n’a rien mesuré : l’attente est celle de l’exécution d’avant (un départ de GitHub refusé à 19:32 le 11/12 avait repoussé celui du 12 à 01:45 ; un autre, à 23:05 le 15/12, celui du 16 à 02:15) ; **une réussite de 3 à 12 minutes** est une sonde qui a trouvé la machine dégradée : elle relance 15 minutes plus tard, sur une autre machine (le workflow se relance aussi lui-même cinq minutes plus tard, et sa tâche de relance dure environ dix minutes : la règle de 3 à 12 minutes ne joue donc que si cette relance n'a rien lancé, par exemple la limite de huit exécutions atteinte ; si la relance échoue, l'exécution est en échec et l'horloge attend 180 minutes). **Une seconde moitié reprise seule** est comptée par le workflow 40 minutes après le témoin de sa dernière tentative (posé environ 130 minutes après la création de son exécution : le départ de l'horloge, 180 minutes après, n'est jamais refusé), et seulement si la première moitié vient du même commit de `main` : sinon la journée est remesurée en entier, dans la limite de trois départs. Une date publiée dans le futur ou impossible ne bloque rien : seul le jour courant bloque (une valeur abîmée ne doit jamais éteindre l'horloge). Sans l'état publié lisible, elle garde l'ancienne lecture par heures de départ ;
- **l'alerte « Collecte bloquée » ne part que quand plus aucun départ du jour ne reste possible** (chantier 4, 04/12/2026 : ce jour-là, elle était partie à 07:11 et à 10:58, heure de Paris, puis le jour a été publié à 15:04). La tâche `alerter` de `collecte.yml` pose la question à `departRestePossible` (`horloge/horaires.mjs`, lue par `scripts/controle/depart-possible.mjs`, prouvée par `tests/horloge.test.ts` et par le banc d'essai de `tests/collecte-jour.test.ts`), avec les témoins du jour (les entrées du cache d'Actions) et les exécutions du jour. **Un départ reste possible** quand : (a) le jour n'est pas clos (aucune mesure fiable du jour n'est gardée pour demain) ; (b) moins de trois départs ont commencé, ou, quand une première moitié qui s'est bien finie est gardée (témoin « complète » du même commit de `main`, et la moitié elle-même encore au cache), moins de trois secondes moitiés ; (c) moins de huit exécutions de la collecte ont été créées aujourd'hui (un essai de PR ne compte pas) ; (d) l'horloge a encore un tour avant 18:00 UTC : son premier tour est le premier quart d'heure qui suit l'instant présent et la création de la dernière exécution du jour augmentée de 180 minutes (le dernier tour est celui de 17:45). Alors l'exécution qui a échoué l'écrit dans son résumé (« Départ du jour »), finit en rouge, et n'ouvre ni issue ni e-mail. Sinon, l'issue « Collecte bloquée » s'ouvre ou reçoit un commentaire (et l'e-mail part), avec la raison. **La question n'est pas posée, et l'alerte part toujours**, quand la tâche `jour` a elle-même échoué (l'état publié n'a pas pu être lu : l'horloge ne démarre rien quand le jour publié est inconnu, `collecteARelancer`, donc aucun départ n'est à compter) et pour un essai lancé à la main (son alerte ne suit aucun jour). Les marques du jour se lisent par leurs quatre préfixes, un par un (`collecte-veille-`, `collecte-commencee-`, `collecte-tranche-1-complete-`, `collecte-tranche-1-` suivis du jour, comme la tâche `jour`) : les caches des jours passés portent le même début de nom, et au-delà de 100 entrées ceux du jour sortiraient de la liste. Un essai lancé à la main compte parmi les huit exécutions, comme pour l'horloge (la politesse envers les serveurs passe avant la fraîcheur des données). Si la question elle-même échoue (une erreur de l'API de GitHub), l'alerte part, par prudence. **Deux limites assumées** : (a) la question n'est posée qu'à la fin d'une exécution qui échoue : « un départ reste possible » n'est jamais revu après coup ; si l'horloge ne lance finalement rien (par exemple parce que l'heure de 18:00 UTC est passée avant son tour), aucune alerte « Collecte bloquée » ne part ce jour-là, et le courriel de l'horloge sur les 36 heures de retard des données reste le dernier filet ; (b) la marque d'une première moitié gardée est liée au commit de l'exécution qui échoue, alors que le départ suivant prend la tête de `main` : si `main` avance entre-temps (une fusion), ce départ mesure le jour en entier, avec ses trois départs au plus, et la règle a pu dire « une seconde moitié reste possible » à tort (cas rare, assumé). Un jour publié ferme l'issue (`debloquer`). Le courriel de l'horloge sur l'âge des données (36 et 72 heures) reste le filet de dernier recours ;
- elle annule un départ de GitHub arrivé en retard pour une heure qu'elle a déjà relancée, tant qu'il attend encore (un départ commencé n'est jamais coupé) et que sa propre exécution tourne ou a réussi (**pour la collecte : seulement tant qu'elle tourne** : une exécution finie en succès a pu ne rien mesurer, et le départ de GitHub est alors la seconde chance du jour) ;
- elle ne cherche une heure que d'heure en heure : l'offre gratuite donne 10 ms de processeur à chaque tour ;
- elle écrit au propriétaire, **une seule fois par panne** (chantier 4) : quand la dernière collecte publiée (`collecte.fin` de l'état publié) a plus de 36 heures, au premier tour après la 36ᵉ heure, et une fois de plus après la 72ᵉ si la panne dure ; à 07:00 UTC, en un seul e-mail, quand elle ne lit plus GitHub (une panne de GitHub Actions comprise) ou l'état publié, après un second essai. Elle lit l'état publié deux fois au plus à chaque tour, et chaque échec s'écrit dans son journal. Elle ne garde aucun état : un tour que Cloudflare sauterait à l'heure même d'un e-mail de 36 heures le perd (celui de 72 heures reste ; la fraîcheur de GitHub, `fraicheur.yml`, double le signal). Un second essai ne refait que la lecture, jamais une relance ni une annulation. Sans sa clé, elle ne surveille que la fraîcheur.
- elle ne laisse plus un jour manqué se découvrir le soir (chantier 6, B.2 ; `etapeDuRetard`, `horloge/horaires.mjs`) : quand le jour n'est pas publié, au premier tour de **08:00 UTC**, elle demande au workflow « Fraîcheur » (`workflow_dispatch`, entrée `etape` = `08h`) d'écrire une ligne dans l'issue « Collecte du jour en retard » (ouverte au besoin, verrouillée après chaque ligne ; l'application de l'horloge n'a aucun droit sur les issues, seulement sur les Actions, c'est donc le workflow qui écrit) ; au premier tour de **12:00 UTC**, elle fait de même (`12h`) et **écrit au propriétaire** (sujet « la collecte du jour n'est pas publiée à 12:00 UTC », avec la phrase à coller dans ta session de travail : « vérifie que tout tourne »). Le relancement de la collecte lui-même n'attend pas 08:00 : il part dès minuit et toutes les 180 minutes. L'issue se ferme dès que le jour de sa création, ou un jour plus récent, est publié (la tâche `retard-du-jour`, toutes les 6 heures). Le courriel de midi part avant tout appel à l'API de GitHub (il ne dépend que du jour publié) : un tour qui manque de temps plus loin ne le perd pas. Limites connues : ces deux avis ne se rattrapent pas si Cloudflare saute le tour de l'heure (l'e-mail de 36 heures et le workflow de fraîcheur les doublent) ; l'état publié se lit sur `raw.githubusercontent.com`, qui garde ses réponses environ cinq minutes : un jour publié dans les cinq minutes avant midi peut encore donner un e-mail de trop (le workflow, lui, lit l'API des contenus, n'écrit rien et ferme l'issue) ; si l'e-mail de 36 heures tombe dans le même tour, deux e-mails partent.

**L'entretien** (depuis `sovermap`, avec le jeton `CLOUDFLARE_WORKERS_TOKEN` de `.env.local`, valable 90 jours ; jamais `wrangler login`) :
- **la mettre en pause** : `node --env-file=.env.local scripts/horloge/deployer.mjs --pause` (le code reste ; le relancer la remet en marche) ;
- **la redéployer** (après un changement de son code, fusionné) : `node --env-file=.env.local scripts/horloge/deployer.mjs` ; ses secrets restent ; le script refuse (code 3) hors de `main`, ou si `main` n'est pas au bout de `origin/main`, ou si `horloge/` a des changements non enregistrés ;
- **refaire ses identifiants ou l'adresse** : `node --env-file=.env.local scripts/horloge/secrets.mjs` ;
- **lire son journal** (chaque tour : relances, annulations, e-mails, sans secret ni adresse) : `node --env-file=.env.local scripts/horloge/ecouter.mjs 20` (une écoute de 20 minutes, puis effacée, même après un Ctrl+C ou une connexion fermée par Cloudflare, ce qu'elle dit) ;
- **essayer son e-mail** : `node --env-file=.env.local scripts/horloge/deployer.mjs --essai-courriel AAAA-MM-JJTHH` (un e-mail d'essai au tour de cette heure UTC), puis un déploiement simple, qui le retire ;
- **refaire son jeton Cloudflare** (avant ses 90 jours) : dans le tableau de bord de Cloudflare, « My Profile » › « API Tokens », un jeton « Workers Scripts » en écriture, plus « Workers Tail » et « Account Settings » en lecture, sur ce seul compte ; il remplace la ligne `CLOUDFLARE_WORKERS_TOKEN` de `.env.local` (le propriétaire, lui seul) ;
- **refaire sa clé** : dans Edge, l'application `sovermap-horloge` › « Generate a private key » ; `bash "$USERPROFILE/.config/sovermap-horloge/range-cle.sh" --rotation` la range sans la lire ; puis, une seule ligne, tapée par le propriétaire : `node --env-file=.env.local scripts/horloge/pose-cle.mjs` (elle la convertit en PKCS#8, la pose comme secret du Worker et efface la copie locale) ; enfin, dans Edge, supprimer l'ancienne clé de cette seule application.

Le jeton des Workers vaut pour tout le compte Cloudflare, où vivent aussi d'autres Workers : les outils n'appellent que les adresses du seul Worker `sovermap-horloge`, et jamais la liste des Workers du compte.

## La panne du 11/12/2026 : une collecte publiée à 15:01 UTC au lieu de 05:00

**Ce qui s'est passé.** La collecte du 11/12 n'a été publiée qu'à 15:01 UTC (celle du 10/12 : 04:58). Quatre exécutions :
- **02:54** (un départ de GitHub) : la première moitié mesurait à 1,1 à 1,5 domaine par seconde (le rythme normal : 3,0 à 3,3), la règle d'arrêt d'urgence a pris deux pauses (150 domaines sur 1 000 en échec, seuil 15 %), puis la tâche a atteint sa limite de 180 minutes à 05:55 : annulée, rien de gardé ;
- **06:00** (l'horloge, au premier tour après la fin de la précédente) : sonde à 6,0 % d'échecs (le rythme normal : 0,7 à 1,7 %, seuil 12 %), la première moitié a duré 158 minutes, la règle d'arrêt d'urgence a coupé la mesure après 8 827 domaines, trois garde-fous rouges (collecte menée à son terme ; échecs non confirmés 14,75 % ; disjoncteur 6,10 %) : rien n'est publié, et c'est le bon comportement (jamais un jour fabriqué) ;
- **07:36** (un départ de GitHub arrivé en retard) : annulé en attente par l'horloge à 07:45, puisqu'elle avait déjà relancé ce départ ;
- **10:45** (l'horloge) : rythme normal (3,2 par seconde), les deux moitiés en 2 h 05 chacune, publiée à 15:01.

**La cause.** Un chemin dégradé entre les machines de GitHub et les serveurs de noms, de 03:00 à 09:00 UTC environ (des échecs `ERREUR`, `SERVFAIL` et `TIMEOUT` sur 15 % des noms, sur trois régions différentes de machines). Ce n'est pas le code : la même version de `main` (`b038b136`) mesure à 3,2 par seconde à 10:45, et le 10/12 aussi. Trois défauts de la chaîne ont fait le reste :
1. **le premier départ de l'horloge était à 04:00 UTC.** Une collecte entière dure 4 h 30 environ : un départ à 04:00 ne publie jamais avant 08:30. Les deux jours publiés le plus tôt (10/12 à 04:58, 09/12 à 05:44) avaient commencé à 00:22 et à 01:18, par des départs planifiés arrivés très en retard, par hasard ;
2. **un départ de GitHub annulé en attente retardait le suivant.** L'horloge attend 180 minutes après la création de la dernière exécution : le départ de 07:36, annulé sans avoir rien mesuré, a repoussé la nouvelle tentative de 09:00 à 10:45 ;
3. **aucune alerte n'est partie** : la tâche `alerter` avait lu qu'« un départ du jour reste possible » (l'horloge, jusqu'à 18:00) et s'est tue ; l'e-mail de fraîcheur n'arrive qu'à 36 heures. Le jour a été publié à 15:01, avant toute alerte. Ce défaut-là est corrigé par la partie B.2 du chantier 6 : une ligne dans une issue à 08:00 UTC et un e-mail à 12:00 UTC si le jour n’est pas publié (voir « L’horloge » plus haut).

**La réparation (chantier 6, A.0).** Le premier départ de l'horloge est à 00:00 UTC (`COLLECTE_DEBUT_MINUTES = 0`) : une collecte saine publie vers 04:40, et il reste la matinée pour deux autres départs. Un départ planifié de GitHub, annulé pendant qu'une exécution plus ancienne tenait le groupe de concurrence (il n'a rien mesuré), ne compte plus pour le délai de 180 minutes (sans seuil de durée : l'horloge annule au tour suivant, 0 à 15 minutes plus tard) ; annulé sans exécution plus ancienne (à la main), il garde son délai, par prudence : il a pu mesurer, et le workflow refuserait un départ trop proche. L'archive du 1er du mois reste rattrapée : l'horloge lance maintenant la collecte du 1er à minuit, et la relance de l'archive (de 00:58 à 05:13) ne dépend plus d'une collecte du jour absente, mais du jour publié (elle se tait quand la collecte du 1er a publié : l'état est alors celui du mois nouveau) et d'une collecte de la veille encore en cours. Le déploiement du Worker refuse tout autre point de départ que `main` (garde de `scripts/horloge/garde-main.mjs`, appelée par `deployer.mjs`).

**Un effet à connaître.** Les départs tardifs de GitHub de 03:17 ne sont plus annulés par l'horloge : sa collecte de 00:00 est dans le créneau « 15:17 de la veille », pas dans celui de 03:17. Un départ tardif de GitHub attend alors derrière elle (groupe de concurrence), puis finit en une minute si le jour est publié, ou fait une vraie seconde tentative si la première a échoué : sans danger, et utile.

**Les tests qui empêchent le retour.** `tests/horloge.test.ts` : « starts the day from midnight UTC » (le départ à 00:00, jamais un jour déjà publié), « 11/12/2026: a scheduled run cancelled while it waited does not push the retry back » (les trois exécutions du matin du 11/12, la nouvelle tentative à 09:00 et pas avant), « a scheduled run cancelled under an older run never delays the retry » (une attente de 14 minutes, une annulation sans exécution plus ancienne, une durée inconnue), « starts the monthly archive again beside the 1st's collection » et « the guard of the clock's deployment » (hors de `main`, `main` en retard, changements non enregistrés, panne de `git`). Ce qui n'est pas dans le code : un chemin dégradé reste possible, et rien ne le répare ; la chaîne le rattrape par de nouvelles tentatives, jamais en publiant un jour que les garde-fous refusent.

## Quand quelque chose tombe en panne : ce qui la rattrape, et en combien de temps (chantier 6, B.5)

Chaque ligne dit ce qui se passe seul, puis ce que le mainteneur fait si cela ne suffit pas. Les délais sont ceux des horaires du dépôt (`.github/workflows/`, `horloge/horaires.mjs`). Les limites chiffrées de chaque service, leur usage et leurs seuils sont dans `docs/quotas.md`.

| Panne | Ce qui la rattrape | Délai |
|---|---|---|
| Le planificateur de GitHub saute ou retarde un départ | l'horloge (le Worker de Cloudflare) relance depuis `main` un départ absent 45 minutes après son heure | moins d'une heure |
| L'horloge ne tourne plus (Cloudflare en panne, jeton de 90 jours expiré) | les départs de GitHub eux-mêmes (en retard de plusieurs heures parfois) ; le workflow « Fraîcheur » (toutes les 6 heures) et le contrôle quotidien (19:53 UTC) ouvrent une issue et envoient l'e-mail d'alerte ; le mainteneur refait le jeton (`docs/robot.md`, « refaire la clé de l'horloge ») | l'alerte en 6 heures au plus ; un jour manqué se lance par le robot avant 18:30 UTC |
| Une collecte part et échoue en route | ses marqueurs de reprise et ses nouveaux essais (`collecte.yml`) ; sinon l'alerte « Collecte bloquée » de l'horloge, une seule fois par panne | le jour même |
| Un jour n'est pas publié à 08:00 UTC | l'horloge demande au workflow « Fraîcheur » de relancer la collecte du jour | 08:00 à 12:00 UTC |
| Un déploiement échoue | la production garde son déploiement précédent ; issue « Déploiement en échec » et e-mail ; le mainteneur reproduit l'erreur en local, corrige par une PR | l'issue s'ouvre à la fin de l'exécution de `deploiement.yml` |
| La production répond mal après un déploiement (`probe:prod` rouge) | issue et e-mail ; le mainteneur remet le déploiement précédent (`docs/urgence.md` § 3 ; la CLI ne permet que le précédent immédiat sur l'offre Hobby) puis corrige. **Aucun retour arrière automatique** : Vercel n'en propose pas sur l'offre Hobby (sa page « Instant Rollback », lue le 12/12/2026) et un workflow qui tiendrait le jeton après la sonde donnerait à un job de plus le droit de changer la production | la remise en place : quelques secondes une fois l'alerte lue |
| Une version de sécurité de Next.js ou de React sort | Dependabot ouvre sa PR, la fusion automatique la fusionne quand la CI est verte, le prochain déploiement quotidien la sert (19:23 UTC) ; sinon le contrôle quotidien ouvre l'issue « Next.js ou React : une alerte de sécurité » et le mainteneur applique `docs/urgence.md` § 5 | le jour même |
| Un quota de Vercel approche (CPU actif, requêtes, transfert) | le pare-feu refuse déjà les robots gourmands (`GROUPES_ROBOTS_GOURMANDS`) ; à plus de 70 %, « applique l'urgence du quota » (`docs/urgence.md` § 2) | à la lecture de la page Usage, à la main (aucun jeton ne la lit) |
| **Quota dépassé : Vercel** | rien seul : l'équipe est mise en pause (503 `DEPLOYMENT_PAUSED`), tous ses projets compris ; la reprise demande le support de Vercel ou une offre payante, que le propriétaire seul décide | jusqu'à l'action du propriétaire : c'est pourquoi on agit à 70 % |
| **Quota dépassé : GitHub** (cache de 10 Go) | GitHub efface les plus anciens caches ; la collecte refait ses marqueurs à sa passe suivante ; le contrôle quotidien alerte à 7 Go | le jour suivant |
| **Quota dépassé : GitHub** (taille du dépôt) | un courriel du support peut demander une correction ; la rotation de `donnees` (workflow `Rotation`, `docs/rotation-donnees.md`) range l'historique dans une archive et repart d'un seul commit dès 400 Mo, seule ; la ligne d'issue part à 500 Mo et l'e-mail à 700 Mo si elle ne peut pas | seule, vers le 16 au 29/01/2027, puis tous les 44 à 64 jours |
| **Quota dépassé : Cloudflare** (100 000 requêtes par jour du Worker) | le Worker s'arrête jusqu'à minuit UTC ; le planificateur de GitHub reste (en retard) ; l'usage normal est de 96 déclenchements par jour | le lendemain à 00:00 UTC |
| **Quota dépassé : Brevo** (300 e-mails par jour) | les e-mails transactionnels attendent dans une file de 1 000, puis sont perdus ; l'horloge écrit par Cloudflare, jamais par Brevo, et ne dépend donc pas de ce quota | le lendemain |
| **Quota dépassé : un résolveur ou une source** (Quad9, 1.1.1.1, RIPEstat, INPI, SEC) | le jour se publie avec ses échecs comptés (`etat.json`) ; la politesse du projet reste sous les limites ; en cas de 429, attendre et relancer | la collecte suivante |
| **Quota dépassé : Search Console, IndexNow, Bing** | aucun effet sur le site : on attend le lendemain | le lendemain |
| **Disque du PC plein** | le site ne dépend pas du PC : la collecte, la publication et les contrôles tournent sur GitHub et Cloudflare ; le ménage vide `%LOCALAPPDATA%\sovermap` et les anciens builds | à la reprise de la session |
