# Sécurité

## Signaler une faille

Merci de **ne pas** ouvrir d’issue publique pour une faille de sécurité.

Utilisez le **signalement privé de GitHub** :
1. ouvrez l’onglet **Security** de ce dépôt ;
2. cliquez sur **Report a vulnerability** ;
3. décrivez la faille, l’adresse concernée et les étapes pour la reproduire.

Seuls les mainteneurs voient le signalement. Aucun délai de réponse n’est garanti : le dépôt est tenu en grande partie par des robots, et un signalement attend qu’une personne le lise. Une correction est publiée avec une note, qui crédite l’auteur du signalement s’il le souhaite.

Vous pouvez aussi écrire à **security@sovermap.com**. Le fichier [`/.well-known/security.txt`](https://sovermap.com/.well-known/security.txt) du site (RFC 9116) donne cette adresse et renvoie à cette page. Il est refait à chaque déploiement et reste valable 360 jours.

## Périmètre

- Le site : ses pages, ses en-têtes, sa politique de sécurité du contenu.
- La collecte quotidienne et les fichiers de données publiés.
- Le code de ce dépôt et ses dépendances.

## Ce que le site ne fait pas

- Il n’a ni compte ni cookie.
- Il n’a aucune saisie libre. Son seul formulaire, « Comparer deux ministères », fait choisir deux noms dans des listes fermées. Ces choix partent dans l’adresse de la page et sont comparés à la liste du jour.
- Il ne charge aucun service tiers dans le navigateur.
- Il affiche les données collectées en texte, sans jamais les interpréter comme du HTML.

## La politique de sécurité du contenu (CSP)

Le site envoie une CSP stricte : aucun domaine tiers (`default-src 'self'`), aucun cadre (`frame-ancestors 'none'`), aucun objet, aucun formulaire vers ailleurs.

Une seule souplesse reste : `'unsafe-inline'`, pour les scripts et les styles. Next.js écrit les données de chaque page dans de petits scripts en ligne. Sans cette souplesse, ils sont bloqués.

### Ce qui limite le risque

- Aucune saisie libre n’est envoyée au serveur.
- Toutes les données s’affichent en texte, jamais en HTML.
- Le site ne charge rien d’un autre domaine.

### Pourquoi pas une autre voie

- **Un « nonce »** change à chaque requête. Chaque page devrait donc être rendue à chaque visite, sans cache. L’autre façon de faire serait un intermédiaire devant Vercel (un Worker) : Vercel la déconseille, et cet intermédiaire verrait chaque visite.
- **L’intégrité des scripts** (SRI, expérimentale dans Next.js, `experimental.sri`) ne s’attache qu’à un script chargé par son adresse. C’est la règle des navigateurs : elle ne couvre jamais un script en ligne.
- **Des empreintes de scripts** calculées d’avance ne peuvent pas couvrir les données d’une page rendue à la demande : elles ne sont connues qu’après le rendu.

### Ce que les essais ont montré

- 22/11/2026, sans `'unsafe-inline'` : 137 violations.
- 29/11/2026, avec Next.js 16.4.6, sans `'unsafe-inline'` : 175 violations sur dix types de page.
- 10/12/2026, avec Next.js 16.5.0 et le SRI, sur onze types de page, les violations lues dans le navigateur : trois scripts en ligne bloqués par page, 33 en tout.
  - La liste des morceaux chargés change à chaque construction du site.
  - Le petit script de démarrage de Next.js est toujours le même.
  - Les données de la page sont propres à chaque page et à chaque mise à jour des données. Aucun en-tête écrit d’avance ne peut les couvrir.
- 17/12/2026, depuis que les pages de texte, les listes et les pays sont préparés à la construction. La question était de savoir si des empreintes calculées une fois suffisent.
  - 544 pages préparées portent 11 949 scripts en ligne, dont 3 610 différents.
  - 3 495 de ceux-là n’apparaissent que sur une seule page : ce sont ses propres données, que Next.js écrit dans son HTML.
  - Il faudrait donc environ 3 600 empreintes et une règle d’en-têtes par page, refaites à chaque publication du jour.
  - Les fiches, rendues à la demande, n’auraient toujours pas leurs empreintes avant le rendu.

### Les tests en ligne de la production

Relevés le 02/12/2026, le jour de l’ouverture :
- **Mozilla HTTP Observatory** : B+ (80 sur 100), 11 tests réussis sur 12.
- **SSL Labs** : A+ sur la première adresse de Vercel, A sur la seconde. Vercel y refuse le testeur (HTTP 403), qui ne voit donc pas l’en-tête HSTS. Le chiffrement est le même : TLS 1.3, échange de clés post-quantique, CAA.
- **internet.nl, le site** : 77 %. HTTPS et DNSSEC réussissent. Deux points échouent : Vercel n’offre pas d’IPv6, et l’annonce de route d’une adresse des serveurs de noms de Cloudflare ne correspond pas à son autorisation RPKI, côté Cloudflare.

Les 20 points perdus à l’Observatory le sont pour `'unsafe-inline'` dans `script-src`. Dans `style-src`, il ne coûte rien. Le site gagne aussi des points de plus (Referrer-Policy, `frame-ancestors`, CORP), mais ils ne comptent qu’à partir de 90.

Le B+ reste donc, par choix, pour les raisons ci-dessus. À revoir quand Next.js saura calculer l’empreinte de ces scripts, ou les sortir de la page.

## La chaîne d’approvisionnement

### Les workflows

- Chaque action de GitHub Actions est épinglée par l’empreinte complète de son commit.
- Chaque tâche a ses seules permissions, chacune expliquée par un commentaire.
- Aucune extraction du dépôt ne garde de jeton, sauf les trois qui écrivent la branche `donnees`. Celles-là n’envoient aucun artefact.
- Une PR venue d’un fork ne lance aucun essai. Une condition dans les workflows l’empêche. Le réglage des Actions fait aussi attendre l’accord du mainteneur avant tout workflow d’un contributeur extérieur (« Require approval for all external contributors »).

### Les analyses

- **zizmor**, l’analyse statique des workflows, tourne dans la CI, à une version fixée et vérifiée par son empreinte. Un constat de gravité élevée rend la CI rouge.
  - Au 29/11/2026, zizmor 1.33.1 ne faisait aucun constat au profil normal, et un seul au profil « auditeur » : le secret de la liste des mots interdits n’est pas rangé dans un environnement. Il ne sert qu’à une tâche sans dépendance, qui n’affiche que des nombres. Un environnement ajouterait des déploiements publics à chaque PR.
  - Trois exceptions justifiées (`zizmor: ignore[artipacked]`) : les trois extractions qui gardent leur jeton pour écrire `donnees` (la collecte, le rejeu et l’annuaire).
  - Deux autres (`zizmor: ignore[dangerous-triggers]`, 14/12/2026) portent sur les départs par `workflow_run`. Le déploiement suit la collecte et le contrôle de fraîcheur, et la fusion des mises à jour suit le contrôle de fraîcheur. Ils partent sur `main` seulement, sans rien extraire ni lire de l’exécution qui les lance.
- **OpenSSF Scorecard** note chaque semaine la chaîne du dépôt. L’OpenSSF publie ses résultats (le badge du README). Ils ne sont jamais versés aux alertes du dépôt, car un projet tenu par un seul robot ne peut pas remplir certains contrôles : une relecture humaine de chaque changement, le fuzzing, le badge de l’OpenSSF. Ils y resteraient des alertes ouvertes pour toujours.
- **CodeQL** analyse le code et les workflows. L’analyse des secrets et la protection des envois sont actives.
- **Dependabot** suit les dépendances et les actions, sauf la CLI de Vercel du déploiement, que rien ne met à jour seul (plus bas).

### Le jeton de Vercel

**Un seul jeton qui écrit rencontre du code de paquets : celui de Vercel, que reçoit sa CLI, vérifiée par ses empreintes.** C’est le constat d’un audit du site entier (29/11/2026), puis de deux relectures (29 et 30/11/2026).

- **Les archives du mois et les copies épinglées** se calculent dans une tâche sans droit d’écrire. Une autre tâche, sans npm ni copie du dépôt, publie leurs seuls fichiers attendus.
- **La tâche du déploiement**, qui tient le jeton de Vercel (limité au projet), ne lance ni npm ni aucun paquet du projet.
- **La CLI de Vercel** y est deux fichiers exacts du registre npm : son lanceur et son binaire pour le runner. Leurs empreintes sont vérifiées avant qu’ils soient dépaquetés, dans une étape sans secret (`scripts/deploiement/cli-vercel.sh`). La CI lance aussi cette étape à chaque PR.
- **Le jeton** arrive à la CLI par l’option de sa commande. La variable qui le tient est retirée de son environnement.
- **La construction** du site se fait sur les machines de Vercel, comme pour les préversions. Une revue de sécurité automatique a montré qu’un build dans la même tâche aurait pu guetter l’étape du déploiement.
- **`probe:prod`** tourne ensuite dans une autre tâche, sans aucun secret.

Les parades en amont restent, pour les paquets du site : des versions exactes et un fichier de verrouillage, aucun script d’installation sans relecture, sept jours de délai avant une version neuve, `npm audit` dans la CI.

La CLI de Vercel est hors de ces parades. Ni Dependabot ni `npm audit` ne la suivent, et aucun robot ne lit ses avis de sécurité. Sa version ne change que par une PR écrite à la main, avec le délai de sept jours, comme celle de zizmor. S’il lui manque son binaire vérifié, elle échoue au lieu d’en télécharger un. Un écart : sa version 68.0.0, publiée le 27/11/2026 à 19:15 UTC, a été prise le lendemain, avant ce délai. Elle le dépasse le 04/12/2026.

### La provenance des fichiers

Les fichiers ouverts de chaque jour portent une attestation de provenance, sauf la copie de secours. La Méthode détaille comment la vérifier :

`gh attestation verify <fichier> -R sovermap/sovermap --signer-workflow sovermap/sovermap/.github/workflows/collecte.yml --source-ref refs/heads/main`

## La fusion des mises à jour de Dependabot

Un workflow (`.github/workflows/fusion-planifiee.yml`) fusionne certaines PR de Dependabot. Voici ses règles.

### Ce qu’il fusionne

- **Seulement les mises à jour correctives et mineures de npm**, sept jours au moins après leur sortie, quand les contrôles exigés sur `main` sont verts depuis deux heures.
- **Une mise à jour de sécurité** n’attend pas ces sept jours. Elle attend les deux heures, comme les autres : elle n’est donc pas fusionnée tout de suite.
- **Une version de sécurité officielle de Next.js ou de React** se prépare à la main le jour même (`docs/urgence.md` § 5).
- **Jamais une majeure.** Sous la version 1.0, une nouvelle mineure en est une pour une dépendance de `package.json` ou un paquet de la collecte. Elle reste une mineure pour un paquet réservé au développement : le verrou le marque `dev` avant et après, et ni `package.json` ni la collecte ne le nomment. Tout paquet qui sert à l’exécution reste soumis à la règle stricte.
- **Jamais une mise à jour des actions de GitHub.** Leurs PR restent ouvertes, et leurs versions épinglées par empreinte restent valables.

### Le seul chemin vers `main`

- Aucun workflow n’arme la fusion automatique de GitHub. Elle fusionnerait dès que les contrôles sont verts, sans essai et à toute heure, d’après les noms que la PR annonce et non d’après son verrou.
- Si elle a été armée avant, ou à la main, elle est retirée à chaque tour. Pour la PR que ce tour fusionne, elle est retirée juste avant la fusion.
- La fusion faite ici est liée au commit exact qui a été lu. Son titre et son corps sont fixes. Le titre et le texte de la PR sont des mots de tiers : ils n’entrent jamais dans le commit.

### Les contrôles d’une PR de Dependabot

- La CI tourne en entier : lint, types, tests, `npm audit`, e2e.
- Le contrôle des mots interdits lit ses fichiers, ses identités et les empreintes de ses commits. Il ne lit jamais ses textes (titre, texte, branche, messages). Ce sont des mots de tiers, et son verdict public dirait à un mainteneur lequel de ses essais est un mot de la liste.
- Une exécution lancée par Dependabot n’a que les secrets de Dependabot. La même liste y est écrite depuis le 04/12/2026 (`scripts/entretien/secret-dependabot.mjs`).

### Quand il fusionne

- Il passe après chaque contrôle de fraîcheur et ne fusionne qu’une PR à la fois, entre 12:00 et 01:30 UTC. Une mise à jour de sécurité qui ne touche pas la collecte est fusionnée à toute heure.
- Il attend un jour au moins après la dernière fusion d’une PR de Dependabot, car il y a une mise en production par jour. Cette date se lit sur une page des PR fermées. Si elle ne se lit pas, rien n’est fusionné.
- Une mise à jour de sécurité n’attend pas ce jour, et sa fusion lance le déploiement aussitôt.
- Une mise à jour de ce que la collecte utilise peut être prête, avec un essai en cours ou vert depuis moins de deux jours. Les autres attendent alors : leur fusion changerait le verrou et rendrait cet essai plus ancien que `main`. Un essai plus vieux ne retient rien, car il a raté sa fenêtre.
- Une mise à jour de sécurité n’attend jamais cet essai. Le robot la reconnaît aux avis de la base de GitHub qu’elle corrige : une alerte touchait les anciennes versions et ne touche aucune des nouvelles. Il ne la reconnaît jamais à son titre ni à son texte.

### Ce que la collecte utilise attend en plus

Ces paquets sont `dns-packet`, `@leichtgewicht/ip-codec`, `hyparquet`, `tsx`, `esbuild`, `fsevents` et `@esbuild/*`. Leur mise à jour n’est fusionnée que si tout ceci est vrai :

- L’essai réel de la collecte, sur ce même commit, a réussi en entier.
- Cet essai est plus récent que le dernier commit de `main` qui a touché ce que la collecte utilise. Un essai relancé garde son premier commit de fusion : un essai plus ancien n’est donc pas refait. Seul un nouveau commit de Dependabot (un rebase) en apporte un à jour. Sinon, la PR est fermée à 60 jours.
- Ses contrôles exigés sont verts depuis deux heures, comme pour les autres.
- Il est entre 12:00 et 01:30 UTC. De 02:00 à 12:00, ce sont les heures de la collecte et de ses essais.
- Le jour est publié, et aucune collecte ne tourne ni n’attend. Cela se lit par l’état de l’exécution, jamais sur les cinquante dernières.

Un essai que son créneau reporte, ou qui rate, est relancé aux heures permises, quatre fois au plus. Un rapport d’essai qui ne se télécharge pas est relu au tour suivant, sans refaire l’essai.

### Ce que le workflow a le droit de faire

- Il lit le dépôt avec un jeton qui n’écrit pas.
- Chaque tâche a les seuls droits de ses commandes : fusionner, lancer le déploiement, retirer une fusion automatique, relancer, fermer.
- Il ne lance aucun code de la PR.
- Il n’en lit que les deux fichiers de dépendances, et les avis publics de la base de GitHub sur les paquets qui changent. Il ne lit jamais un titre, un texte ou un nom de branche.

### Les PR qu’il refuse

**Pour leurs commits.** Une PR est refusée si un seul de ses commits :
- n’est pas écrit par Dependabot (son compte, jamais un nom ou une adresse écrits dans le commit) ;
- n’est pas validé par GitHub (le service `web-flow`, car l’auteur seul s’écrit à la main) ;
- n’a pas une signature « valid ».

**Pour ce qu’elles ajoutent.** Une PR est refusée si elle :
- change un autre fichier que les deux fichiers de dépendances ;
- ajoute une dépendance ou un script d’installation (toute valeur que npm lirait comme un script d’installation en est un) ;
- fait entrer dans le verrou un paquet d’un nom qu’il ne contenait pas, une copie d’un paquet connu à une autre version majeure, ou un paquet qui entre dans l’archive d’un autre ;
- ajoute à un paquet une dépendance ou une commande (en retirer une est permis), ou change les paquets qu’il embarque.

**Pour ce qu’elles changent dans le verrou.** Une PR est refusée si elle :
- écrit une dépendance qui n’est pas une version du registre : une adresse, un chemin, une étiquette (seul reste permis l’alias de npm vers le paquet que ce paquet visait déjà à cette même place) ;
- change les plateformes d’un paquet (`os`, `cpu`, `libc` : il faut les mêmes listes, dans n’importe quel ordre) ;
- change ses marques de dépendances de pair ou ses indicateurs (`dev`, `optional`, `peer`) ;
- écrit autre chose qu’un vrai booléen là où il en faut un ;
- porte un champ que le verrou du dépôt ne contient pas ;
- change le paquet que tient une clé du verrou : un nom réel qui change, ou qui n’est pas celui de la place (un alias) ;
- a une archive qui n’est pas exactement celle de son nom et de sa version sur le registre de npm (`https://registry.npmjs.org/<nom>/-/<fin du nom>-<version>.tgz`), ou prend un paquet ailleurs.

### Les PR qui vieillissent

Une PR de Dependabot ouverte depuis 60 jours est fermée avec un mot. Le contrôle quotidien ferme à 80 jours ce qui resterait ouvert. La raison : GitHub met Dependabot en pause quand une de ses PR reste ouverte plus de 90 jours sans que personne y touche.

### Les restes assumés

- **Rien ne tourne sur `main` juste après la fusion.** Une fusion faite avec le jeton des Actions ne lance aucun workflow : ni la CI, ni CodeQL, ni le contrôle des mots interdits. Un mot de tiers qui entrerait par un fichier de dépendances ne serait attrapé qu’à l’exécution suivante sur `main`, celle du prochain envoi du robot.
- **Les mots propres de `package-lock.json`**, les noms de dépendances, viennent aussi de tiers. Le nombre de fichiers touchés reste affiché.
- **La protection de fusion de CodeQL ne s’applique pas.** Le sujet et le corps du message de fusion sont donc fixes. La PR n’apporte à `main` que `package.json` et `package-lock.json` : ni son titre, ni son texte, ni le nom de sa branche n’y entrent.
- **Deux mises à jour fusionnées coup sur coup ne sont pas essayées ensemble** avant la seconde fusion, car l’ensemble de règles de `main` n’exige pas que la branche d’une PR soit à jour. Le workflow n’en fusionne qu’une par tour, et la CI du prochain envoi sur `main` les voit ensemble.

## In English

Please do not open a public issue for a security vulnerability. Use GitHub’s private reporting instead: open the **Security** tab, then click **Report a vulnerability**. You may also write to **security@sovermap.com** (see [`/.well-known/security.txt`](https://sovermap.com/.well-known/security.txt)). No response time is guaranteed: the repository is largely run by robots, and a report waits until a person reads it.
