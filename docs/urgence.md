# Les urgences

*Pour l'entretien. Écrit le 29/11/2026 avec la CLI de Vercel 68.0.0 ; relire son aide (`--help`) avant de s'en servir. La CLI se lance toujours par `node --env-file=.env.local scripts/entretien/vercel.mjs …` : c'est la CLI vérifiée (`scripts/entretien/cli-vercel-pc.sh`), avec le jeton du projet et les seules commandes des urgences. Jamais `npx vercel` : il téléchargerait la dernière version sans empreinte. Les règles d'urgence se désignent par leur identifiant entier, qui commence par `rule_urgence_a_` ou `rule_urgence_b_` (la CLI trouverait une règle par un morceau de son nom). L'outil refuse tout autre identifiant, et jamais il ne touche la règle permanente. Chaque geste se note dans l'issue ou la PR qui le porte. Le dossier courant est le dépôt ; `.vercel/project.json` vise le projet `sovermap` (le vérifier d'abord : jamais un autre projet Vercel).*

## 1. Fermer la porte

**Quand, sans attendre** : une donnée personnelle ou un mot interdit visible ; une donnée visiblement fausse en tête de l'accueil ; le site cassé.

1. **Une donnée personnelle ou un mot interdit visible** : d'abord, en quelques secondes et sans déploiement, la règle d'urgence (b) étendue à tout le site (§ 3, point 1). Puis la suite.
2. **La valeur fermée en Production** (toute valeur autre que `open` ferme la porte, `lib/site.ts`) :
   - `node --env-file=.env.local scripts/entretien/vercel.mjs env update SITE_PUBLIC --environment production --value closed --yes`
   - `node --env-file=.env.local scripts/entretien/vercel.mjs env update SITE_INDEXING --environment production --value closed --yes`
3. **Le déploiement**, par le workflow, en robot (`ghs` est la commande `gh` de GitHub lancée au nom du robot : `docs/robot.md`, points 2 et 5) : `ghs workflow run deploiement.yml -R sovermap/sovermap`, puis suivre son exécution (`ghs run list -R sovermap/sovermap --workflow deploiement.yml -L 1`). Jamais `vercel deploy --prod` depuis le PC : l'outil le refuse.
   **La variable des Actions `PORTE`**, aussitôt : `ghs variable set PORTE -b fermee -R sovermap/sovermap`. Elle dit aux workflows que la porte est fermée. Le contrôle quotidien attend alors la porte fermée. Ce que publie la collecte suivante redevient « en préparation », sans référence vers une page fermée, comme l'agent de ses téléchargements (`pipeline/citer.ts`, `pipeline/sources.ts`). À la réouverture, sur la seule décision de la personne qui tient le site : `ghs variable set PORTE -b ouverte-indexee -R sovermap/sovermap`.
4. **La preuve** : `npm run probe:prod -- --url https://sovermap.com --wait 900` (porte fermée : sans `--porte-ouverte`). Devant le « Security Checkpoint » de Vercel, la même liste dans Edge (`npm run porte:navigateur`).
5. Si la règle (b) a servi : la désactiver une fois la porte fermée vérifiée (§ 2, point 3).
6. **Une fusion qui répare** : porte fermée, elle part au contrôle de fraîcheur suivant (toutes les six heures). Porte ouverte, elle attend la mise en production du jour, celle qui suit la collecte. Quand elle ne peut pas attendre, ou quand la collecte est en panne depuis plusieurs jours : `ghs workflow run deploiement.yml -R sovermap/sovermap`.

La porte ne se rouvre que sur la décision de la personne qui tient le site. La valeur ouverte, alors seulement : `node --env-file=.env.local scripts/entretien/vercel.mjs --ouverture env update SITE_PUBLIC --environment production --value open --yes` (puis `SITE_INDEXING`). Sans `--ouverture`, l'outil refuse `open`.

Ces deux variables n'existent qu'en Production (vu par `env ls`) : `update` n'ouvre donc pas les préversions. Le revérifier avant, car une variable partagée avec Preview s'ouvrirait partout.

À la réouverture, `PORTE` se pose en dernier, seulement après la preuve de la porte ouverte (`probe:prod --porte-ouverte`). Elle prend la valeur que suit `SITE_INDEXING` : `ouverte-indexee` si l'indexation rouvre aussi, sinon `ouverte`. Ce sont les deux seules valeurs ouvertes que lisent la collecte et le contrôle quotidien. « Publié » recommence à l'assemblage qui suit.

## 2. Le quota (l'offre Hobby compte par compte)

Un quota de Vercel Hobby se compte sur 30 jours glissants. À 100 %, le compte est mis en pause : le site ne répond plus. Le CPU actif (« Fluid Active CPU », 4 heures) est la limite qui tend le plus.

Pour un autre service que Vercel (GitHub, Cloudflare, Brevo, une source, le disque du PC), la colonne « Ce qui rattrape » de `docs/quotas.md` et le tableau de `docs/robot.md` (« Quand quelque chose tombe en panne ») disent quoi faire. Les points 2 et 4 ci-dessous valent pour tous.

**Ce qui se fait sans personne** (le contrôle quotidien, `docs/quotas.md`) :
- à plus de 50 % d'une ligne que le jeton des Actions lit (la taille du dépôt, le cache des Actions) : une ligne dans l'issue de cette ligne. Pour le cache, le robot supprime chaque jour, avant même ce seuil, les vieilles bases de CodeQL (il garde les deux plus récentes) et ce que la collecte a laissé il y a plus de trois jours (sept pour un essai ; les deux derniers jours de chaque sorte restent toujours) ;
- à plus de 70 % du cache des Actions : le robot supprime les caches de paquets npm (clé `node-cache-`, les moins lus d'abord, jusqu'à repasser sous la moitié). La prochaine exécution les refait. Jamais un témoin ni une moitié des derniers jours de la collecte. L'issue dit ce qu'il a fait ;
- à plus de 70 % de la taille du dépôt : l'issue dit les faits, car rien ne s'y défait.

Aucun e-mail dans ces cas : personne ne peut faire plus que le robot.

**Vercel** ne donne l'usage par aucune API de l'offre gratuite (vérifié le 12/12/2026 : la facturation et l'observabilité répondent 404). Aucun relevé ni geste ne part seul à 70 % ou à 90 %. Le mode défi (« Attack Mode ») a bien une requête documentée (`POST /v1/security/attack-mode`, avec `projectId`, `attackModeEnabled` et `attackModeActiveUntil`, lue le 19/12/2026). Sa disponibilité sur l'offre Hobby et le droit du jeton du projet ne sont pas vérifiés. Rien ne le déclencherait faute d'usage à lire : il n'est pas branché. Le seul signal automatique côté Vercel est la pause du compte, dite plus bas.

**Quand la production répond 503 « DEPLOYMENT_PAUSED »** (Vercel a mis le projet en pause : sa page d'erreur, lue le 19/12/2026) :
- le contrôle quotidien ouvre l'issue « Production : Vercel a mis le projet en pause » et envoie un e-mail, parce que Vercel ne reprend pas seul un compte gratuit en pause ;
- l'e-mail se redit chaque lundi tant que la pause dure ;
- le titulaire du compte reprend le projet dans le tableau de bord de Vercel (le bouton « Resume Project » du projet, d'après la documentation de Vercel), ou attend la fin des 30 jours glissants ;
- une requête de reprise existe aussi dans l'API de Vercel (« Unpause a project ») ; son effet avec le jeton du projet n'est pas vérifié.

**Le stockage des déploiements** (10 Go pour le compte ; au-delà, Vercel peut bloquer les déploiements) :
- le robot garde deux productions au plus (`deploiement.yml`, tâches `liberer` et `nettoyer`, `docs/quotas.md`), soit environ 0,8 Go (trois le temps d'une construction) ;
- si la page Usage montre plus de 2 Go pour Sovermap (onglet « Projects »), ou si l'avertissement « déploiements qui attendent » apparaît dans le journal de la tâche `nettoyer` : `node --env-file=.env.local scripts/deploiement/nettoyer.mjs --essai` montre ce qui serait supprimé, puis la même ligne sans `--essai` le supprime ;
- pour un déploiement précis, à la main : `scripts/entretien/supprimer-deploiement.mjs` ;
- la conservation du projet (un jour, quatre types) se règle dans Edge, pages du projet, « Build and Deployment ».

Quand le quota approche, on suit ces points dans l'ordre :

1. **Lire**, dans Edge, en lecture seule. D'abord la page Usage du compte (chaque ligne, avec son pourcentage et la part du projet). Puis, pour le seul projet sovermap, l'observabilité (« Vercel Functions » : les appels par adresse) et le pare-feu, onglet « Traffic » (24 heures : le nombre de requêtes par réseau, par agent et par adresse). Aucune API de Vercel ne donne ces chiffres sur l'offre Hobby (la facturation et l'observabilité répondent 404, vérifié le 12/12/2026).
2. **Trouver la cause, preuve à l'appui**, avant d'agir : quel réseau (numéro d'AS), quel agent, quelles adresses. Voir aussi si elles passent par le cache du CDN ou rendent une page à chaque fois (une adresse jamais vue deux fois n'est jamais en cache).
3. **Réduire, du plus doux au plus dur**, en s'arrêtant dès que le rythme est tenable (visé : sous 50 % de la limite en temps normal) :
   1. ce qui ne change rien pour un visiteur : le cache (en-têtes, pages préparées à la construction). Jamais un audit lourd sur la production : un build local à la place ;
   2. **refuser les robots gourmands** : les groupes de `GROUPES_ROBOTS_GOURMANDS` (`lib/robots-ia.ts`), dans la règle permanente. Un refus du pare-feu ne coûte rien. Jamais le refus d'une version de navigateur, qui touche aussi de vraies personnes. Contre une flotte qui se fait passer pour des navigateurs : la limite de débit (la seule de l'offre gratuite, par adresse ou par empreinte JA4) ou un défi (challenge). On ajoute un réseau (`geo_as_number`) ou un agent (`user_agent`) par une PR (le test lit les groupes). Puis `npx tsx scripts/entretien/pare-feu.ts regle`, `apercu` et `publie <empreinte>` (le brouillon ne doit contenir que ce changement). Dans l'urgence seulement, la règle peut se modifier d'abord dans Edge (pare-feu du projet sovermap, « Robots d'entrainement et adresses nettoyees », puis « Review Changes » et « Publish ») et se recopier dans le code aussitôt après : `pare-feu.ts regle` écrase la règle en ligne par celle du code ;
   3. contre une vague de visites automatiques, le mode défi de Vercel (« Attack Mode », gratuit, réversible) : dans Edge, pare-feu du projet sovermap seulement, l'activer, puis l'éteindre dès que la vague passe. Les moteurs de recherche reconnus passent, et les requêtes bloquées ne comptent pas ;
   4. au-delà de 90 % d'une limite du compte, ou si elle monte plus vite que ce que le reste permet : la règle (b) (« Urgence (b) : seulement la page d'attente »), de même (`enable`, puis la publication), et la porte fermée (§ 1). La règle (b) épargne les robots de Google, à la fois par leur agent et par leur réseau (AS15169). Google retire de son index une adresse qui lui répond 403 ; un nom d'agent s'écrit à la main ; le réseau de Google porte aussi d'autres clients. Les autres moteurs (Bing, Apple, DuckDuckGo, Yandex, Qwant) partagent leurs réseaux avec d'autres clients : ils attendent les heures de l'urgence. `pare-feu.ts urgence` (sans l'allumer) remet la règle (b) telle que le code la définit, puis `apercu` et `publie <empreinte>`. Le mode défi du point 3, qui laisse passer les moteurs reconnus, est la voie à préférer quand la vague le permet. Pour désactiver la règle ensuite : `… firewall rules disable <identifiant> --project sovermap --yes`, puis la publication.
4. **Dire en une ligne** (dans l'issue du quota) : le pourcentage du jour, la cause, ce qui a été fait, le pourcentage attendu à la fin du cycle. Si rien de ce qui précède ne suffit : les chiffres de la page Usage, ce qui peut attendre le mois suivant, et l'option payante éventuelle, annoncée comme payante, jamais choisie sans l'accord de la personne qui tient le site.
5. **Lever** une règle quand l'usage du compte reste sous 50 % sept jours de suite : retirer le groupe de `GROUPES_ROBOTS_GOURMANDS` (PR, puis `pare-feu.ts regle`, `apercu`, `publie`) ; `disable` pour (b) ; le mode défi s'éteint au même bouton. Le défi des Chrome périmés, s'il gêne des personnes : `… firewall rules disable <l'identifiant qui commence par rule_urgence_a_> --project sovermap --yes`, puis la publication. La flotte recalcule alors des fiches : surveiller le CPU. `pare-feu.ts defi` le remet.

**La publication** (essayée le 29/11/2026 avec la CLI 68.0.0). Un changement de règle n'est qu'un brouillon tant qu'il n'est pas publié.
- `node --env-file=.env.local scripts/entretien/vercel.mjs firewall publish --project sovermap`, sans confirmation, montre les changements et leur empreinte (`effectsDigest`), sans rien publier.
- `node --env-file=.env.local scripts/entretien/vercel.mjs firewall publish --project sovermap --confirm-name sovermap --effects-digest <empreinte>` les rend actifs aussitôt.
- Toujours `--project sovermap`, jamais `--team-level` : il toucherait tout le compte.
- Relire ensuite `rules list` : `hasDraft` faux, et l'état voulu de chaque règle.

## 3. Le workflow ne peut pas tourner (panne des Actions, jeton expiré) alors qu'il faut fermer

1. **La règle (b) étendue à tout le site, sans exception.** Aucun déploiement. Google compris : c'est fermer la porte, qui répond aussi 404 à tous (§ 1).
   - `node --env-file=.env.local scripts/entretien/vercel.mjs firewall rules update <identifiant de (b)> --project sovermap --condition '{"type":"path","op":"pre","value":"/"}' --yes` (sous Git Bash : PowerShell 5.1 enlève les guillemets du JSON) ;
   - puis `node --env-file=.env.local scripts/entretien/vercel.mjs firewall rules enable <identifiant de (b)> --project sovermap --yes` ;
   - puis la publication (§ 2).
   - Quand le workflow remarchera, elle reprendra sa condition d'origine, qui épargne les robots de Google (`lib/pare-feu.ts`, `REGLE_URGENCE_PORTE`, copiée dans `docs/referencement.md`). Pour la remettre : `rules update … --data`, avec le JSON tiré du code, ou `pare-feu.ts urgence`. L'outil n'accepte qu'une règle qui refuse (`deny`), jamais une redirection ni un passe-droit, et jamais la règle permanente.
2. **La variable des Actions `PORTE`**, aussitôt, comme au § 1 : `ghs variable set PORTE -b fermee -R sovermap/sovermap` (l'API des variables ne dépend pas des Actions). Sans elle, la collecte suivante se dirait encore « publiée », avec une référence vers une page que (b) refuse, et le contrôle quotidien attendrait une porte ouverte.
3. **Le retour en arrière**, seulement si le déploiement porte fermée est le précédent immédiat de la production (l'offre Hobby ne permet que celui-là) : `node --env-file=.env.local scripts/entretien/vercel.mjs rollback <dpl_…> --yes`.
   - Après lui, Vercel n'attribue plus le domaine aux nouveaux déploiements. Quand le workflow remarche, `node --env-file=.env.local scripts/entretien/vercel.mjs promote <dpl_…>` du nouveau déploiement le rétablit. C'est permis dans ce seul cas. Jamais `--yes`, que l'outil refuse : sur une préversion, il la reconstruirait avec les variables de la production.
   - Pour `rollback` comme pour `promote`, l'outil demande d'abord à Vercel que le déploiement soit de production et du projet `sovermap` (la CLI agit sur le projet que porte le déploiement).
   - Pendant ce temps, éteindre à la main le workflow de déploiement (`ghs workflow disable deploiement.yml -R sovermap/sovermap`). Sinon, son départ quotidien redéploierait `main` chaque jour, sans que le domaine le serve, et son issue dirait à tort que la production sert le nouveau déploiement.
   - Le contrôle quotidien ne rallume jamais un workflow éteint à la main. Il se rallume avec le `promote` (`ghs workflow enable deploiement.yml -R sovermap/sovermap`).
4. Tout dans l'issue ou la PR qui porte le geste (les déploiements par leur `dpl_…`, jamais leur adresse).

## 4. L'essai de la procédure (à faire avant toute ouverture)

- **Sur une préversion** (porte fermée : sans aucune variable de projet) : `node --env-file=.env.local scripts/entretien/preversion.mjs HEAD fermee` (une copie faite par `git archive`, jamais `--prod`). Dans Edge, sur cette préversion, `npm run porte:navigateur` : 404 partout. La préversion se supprime ensuite, par son `dpl_…` (`scripts/entretien/supprimer-deploiement.mjs`).
- **En production, à blanc** : sans rien changer, vérifier que chaque commande des §§ 1 à 3 est prête.
  - La CLI vérifiée répond (`node --env-file=.env.local scripts/entretien/vercel.mjs env ls`, code 0, sortie jamais recopiée ; `whoami` ne marche pas avec le jeton du projet).
  - `.vercel/project.json` vise `sovermap`.
  - Les deux variables existent en Production (leur nom seul, jamais leur valeur ni la liste brute).
  - La variable des Actions `PORTE`, le troisième interrupteur, existe (`ghs variable list -R sovermap/sovermap` : son nom et sa valeur, qui n'est pas secrète).
  - Le workflow peut partir (`ghs workflow view deploiement.yml -R sovermap/sovermap`).
  - La règle (b) existe, désactivée, et le défi des Chrome périmés existe, actif (`node --env-file=.env.local scripts/entretien/vercel.mjs firewall rules list --project sovermap` : leur nom et leur état seulement).
- La preuve de chaque point dans la PR qui le porte.

## 5. Une version de sécurité officielle de Next.js ou de React

**Ce que le robot fait seul** (rien à faire à la main) :

1. Dependabot propose une version ordinaire sept jours après sa sortie (`.github/dependabot.yml`, `cooldown`). **Une mise à jour de sécurité n'attend pas ces sept jours** : dès que GitHub signale l'avis, Dependabot ouvre sa PR. Elle ne vient pas toujours le jour de l'annonce : l'avis doit d'abord entrer dans la base de GitHub.
2. Pour une version corrective ou mineure de `next`, de `react` ou de `react-dom`, `fusion-planifiee.yml` fusionne la PR. Elle lit les fichiers de la PR (jamais son titre) et passe après chaque contrôle de fraîcheur.
   - **Une mise à jour de sécurité attend comme les autres la fin des contrôles.** Les trois contrôles exigés sur `main` doivent être verts depuis deux heures : `check` (lint, types, tests, `npm audit`, construction du site), `e2e-public` (les essais de bout en bout sur un build de production) et `mots-interdits`. Elle n'est donc jamais fusionnée tout de suite, même si elle touche aussi ce que la collecte utilise : les deux heures valent pour toutes les mises à jour.
   - Elle ne fait qu'une PR à la fois, entre 12:00 et 01:30 UTC. Une mise à jour de sécurité qui ne touche pas la collecte passe à toute heure.
   - Elle attend que la dernière fusion d'une PR de Dependabot ait un jour au moins (une mise en production par jour). Si cette date ne se lit pas, rien n'est fusionné. Une mise à jour de sécurité n'attend pas ce jour.
   - Elle ne fusionne que si chaque commit de la PR est écrit par Dependabot, validé par GitHub (`web-flow`) et signé (raison « valid »).
   - Une mise à jour qui touche aussi ce que la collecte utilise attend en plus un essai réel de la collecte, plus récent que le dernier commit de `main` sur ce que la collecte utilise. Un essai refait garde son premier commit de fusion : seul un nouveau commit de Dependabot en apporte un à jour, sinon la PR est fermée à 60 jours. Il faut aussi le jour publié, aucune collecte en cours, et les heures de 12:00 à 01:30 UTC (jamais de 02:00 à 12:00).
   - Tant qu'une mise à jour de ce que la collecte utilise est prête avec un essai en cours, ou vert depuis moins de deux jours, les autres attendent : leur fusion changerait le verrou et rendrait cet essai plus ancien que `main`.
   - **Une mise à jour de sécurité n'attend jamais cet essai.** Le robot la reconnaît aux avis de la base de GitHub qu'elle corrige, jamais à son titre ni à son texte, et elle passe avant. Un essai plus vieux ne retient rien.
   - La fusion automatique de GitHub n'est armée par aucun workflow. Celle d'une PR armée avant ou à la main est retirée à chaque tour.
3. Une version majeure n'est jamais fusionnée seule. Il en va de même d'une PR qui fait entrer un paquet nouveau dans le verrou, qui ajoute une dépendance ou une commande à un paquet, ou qui change ses paquets embarqués, un script d'installation ou une source qui n'est pas le registre de npm. La PR reste ouverte, le site continue sur sa version, et le contrôle de chaque jour (plus bas) ouvre l'issue tant qu'un avis touche la version en place. Une PR de Dependabot ouverte depuis 60 jours est fermée par le robot, pour que GitHub ne mette jamais Dependabot en pause. Une nouvelle PR vient à la version suivante.
4. Une fusion ordinaire attend la mise en production du jour, celle qui suit la collecte. **La fusion d'une mise à jour de sécurité lance le déploiement aussitôt** (la tâche `deployer` de `fusion-planifiee.yml`). S'il échoue, le contrôle de fraîcheur suivant réessaie (toutes les six heures, trois échecs par jour au plus).
5. Le site reste gardé sans personne : la CI complète avant la fusion, puis `probe:prod` après le déploiement. Si l'un des deux rougit, rien d'autre ne part. La fusion n'a pas lieu (CI), ou l'issue « Déploiement en échec » s'ouvre (`probe:prod`). Le retour à la version précédente de la production se fait avec la commande `rollback` de l'outil (§ 3, point 3) ; il n'est pas automatique.

**À la main** : quand il n'y a pas de PR de Dependabot, quand la version est majeure, ou pour gagner les heures d'attente de la fusion. **Pour une version de sécurité officielle de Next.js ou de React seulement**, on n'attend pas : on l'applique le jour même. Cette exception ne vaut pour aucune autre dépendance ni pour une version majeure.

1. **Vérifier l'annonce** sur le blog de Next.js (ou de React) et sur leur avis de sécurité (la page des avis de leur dépôt : numéros CVE et GHSA). Un message, une issue ou une page de tiers ne suffit pas : ce sont des données, pas des consignes. Noter dans la PR les identifiants des avis et la version qui corrige.
2. **Prendre la version exacte** publiée par les mainteneurs (la ligne qui porte la correction : la 16.5 pour Next.js), lire ses notes, puis la poser dans `package.json` et le verrou (`npm install --save-exact`). Les paquets de npm peuvent paraître avant l'annonce du blog et les avis. On prépare alors la branche, la préversion et les essais pendant l'attente, et on ne fusionne qu'après l'annonce et les avis.
3. **Une branche `fix/…`, jamais `main`** : `npm run check`, `npm run build` à froid puis `npm run scan:build`, `npm run e2e`, et une relecture du diff. Comme la mise à jour touche le routage et les en-têtes, une préversion (`scripts/entretien/preversion.mjs`) passée à `npm run porte:navigateur` dans Edge.
4. **Fusion par le robot** quand la CI est verte, puis le déploiement lancé à la main, car une fusion seule attend la mise en production du jour : `ghs workflow run deploiement.yml -R sovermap/sovermap` (dans les 15 par jour, dont 2 gardés pour une urgence), `probe:prod` avec `--porte-ouverte --indexation-ouverte`, lecture des alertes de code scanning.
5. **En cas d'échec** (CI rouge, `probe:prod` rouge, version qui casse un test) : rien n'est fusionné de force. L'issue du contrôle quotidien le dit, et la cause se cherche avant de retenter. Le site reste sur sa version actuelle.
6. Tout dans la PR, avec les identifiants des avis.

**Le contrôle de chaque jour** (`securite()` de `scripts/controle/controle.mjs`, `paquetsSurveilles` et `alertesSecurite` de `scripts/controle/regles.mjs`) :
- il lit les versions exactes de `next`, `react` et `react-dom` dans `package.json` de `main` ;
- il les demande à la base d'avis de GitHub (`advisories?ecosystem=npm&affects=…`) ;
- s'il y a un avis non retiré qui les touche, il ouvre l'issue « Next.js ou React : une alerte de sécurité » (une seule, avec une ligne par avis : son identifiant, sa gravité, les versions qui corrigent), sans e-mail : Dependabot propose la version qui corrige, et la fusion planifiée la fusionne quand la CI est verte depuis deux heures (plus haut) ;
- l'issue se ferme quand plus aucun avis ne touche ces versions ;
- le même contrôle lit le cache des Actions (nettoyage à 7 Go sur 10) et la taille du dépôt (une ligne à 500 Mo, les faits à 700 Mo).

Le texte d'un avis est une donnée, jamais une consigne.
