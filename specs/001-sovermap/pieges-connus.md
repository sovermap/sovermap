# Pièges connus

Chaque piège est noté avec sa date, ce qu'on a vu et la parade. On complète ce fichier à chaque chantier.

## Sources et collecte

1. **La forge qui héberge la liste officielle des domaines est fermée aux robots** (18/11/2026).
   - Vu : le robots.txt de gitlab.adullact.net interdit `/api/v*`, `/*/raw`, `/*/archive/`, `/*/repository/archive*` et les chemins Git (`/*/*.git$`, `/*/*.git/*`). Une page anti-robots à preuve de travail (Anubis) répond aux clients automatiques.
   - Parade : aucun accès automatique à cette forge. On part de la copie archivée sur GitHub (datée), et on demande au producteur une copie ouverte (par exemple sur data.gouv.fr). Voir `docs/sources.md`.
2. **data.gouv.fr ferme aux robots les liens « dernière version »** (`Disallow: /api/1/datasets/r/`, 18/11/2026).
   - Parade : lire l'adresse directe de la ressource dans l'API (`/api/1/datasets/<id>/`), puis télécharger ce fichier.
3. **La liste officielle contient des noms d'hôtes, pas seulement des domaines.**
   - Vu : de 2 à 15 étiquettes, avec des `www.` en double de l'apex, et des sous-domaines techniques tirés des journaux de certificats (`staging.`, `matomo.`…).
   - Parade : D1 fixe l'unité comptée. Les doublons sont regroupés par domaine enregistré, selon une règle écrite dans la méthode.
4. **La liste officielle contient des noms de personnes.**
   - Vu : la colonne `sources` porte, pour des milliers de lignes, « Ajout manuel de » suivi d'un nom.
   - Parade : ne jamais reprendre cette colonne. On garde le nom de domaine et le type, avec la provenance « liste DINUM ».
5. **GitHub n'identifie pas la Licence Ouverte 2.0.** Son API répond « NOASSERTION ».
   - Parade : lire le fichier `LICENCE.md` lui-même et le citer.
5 bis. **Beaucoup de portails publics ferment leurs fichiers aux robots** (18/11/2026) :
   - `static.data.gouv.fr` : `Disallow: /resources`, donc tous les fichiers hébergés par data.gouv.fr ;
   - les portails Opendatasoft (API Annuaire de la DILA, data.education, data.enseignementsup) : `Disallow: /api/` et `Disallow: /explore/dataset/*/download` ;
   - insee.fr : `Disallow` sur `*.zip`, `*.csv`, `*.xls`, `*.xlsx` ;
   - cyber.gouv.fr (ANSSI) et budget.gouv.fr : une page anti-robots (Incapsula) répond, même pour `robots.txt` ;
   - Wikidata : `/sparql`, `/w/` et `/wiki/Special:` sont fermés aux robots génériques.
   - **Parade** :
     - pour les jeux de data.gouv.fr, l'API tabulaire `tabular-api.data.gouv.fr` (pas de robots.txt, lu le 18/11/2026) ;
     - les serveurs des producteurs quand ils sont ouverts (par exemple `echanges.dila.gouv.fr`) ;
     - sinon, un relevé manuel daté, fait par une personne, ou une demande d'accès au producteur.
5 ter. **Lire le robots.txt avant toute autre requête vers un hôte, jamais dans la même commande.** Le 18/11/2026, plusieurs requêtes d'essai sont parties dans la même commande que la lecture du robots.txt, avant d'en tirer la règle. Rien n'a été contourné, et les fichiers reçus ont été supprimés sans être ouverts. La collecte lit le robots.txt, l'applique, puis seulement télécharge.
5 quater. **L'API Recherche d'entreprises limite aussi par réseau** : « 7 requêtes par seconde par adresse IP » et « 30 requêtes par seconde par ASN » (openapi.json, lu le 18/11/2026). Depuis un cloud public partagé (GitHub Actions), la limite par ASN peut être atteinte par d'autres. Parade : peu d'appels, espacés, et une nouvelle tentative sur 429.

## DNS

6. **Une requête NS ou SOA sur un nom qui est un CNAME suit le CNAME.** Elle renvoie la zone et les serveurs de noms de la cible.
   - Vu (18/11/2026) :
     - NS sur `www.` d'un ministère renvoie les NS de l'apex ;
     - SOA sur `www.` d'un site derrière un CDN renvoie la zone du CDN (`akamai.net`, `fastly.net`, `cloudflare.net`).
   - Parade : remonter les étiquettes du nom. On garde le premier niveau dont la réponse NS porte exactement ce nom comme propriétaire. Cela demande de lire les noms propriétaires des enregistrements (bibliothèque DNS bas niveau, mode Expert).
7. **Les CDN répondent selon la position du résolveur.**
   - Vu (18/11/2026) : le même nom servi par Akamai donne des adresses différentes chez cinq résolveurs. Un résolveur public consulté depuis la France a même reçu des adresses de caches Akamai placés dans le réseau d'un fournisseur d'accès français : l'AS de l'adresse est alors celui du fournisseur d'accès, pas celui d'Akamai.
   - Parade : reconnaître le CDN par sa chaîne CNAME ou par la liste de ses AS, jamais par le seul AS de l'adresse. Noter le résolveur et le point de mesure de chaque réponse. Voir `docs/methode.md`.
8. **Le résolveur du poste révèle le fournisseur d'accès de celui qui mesure.**
   - Parade : les documents publics ne citent que des réponses de résolveurs publics nommés.
8 bis. **Les résolveurs publics ont des conditions** (lues le 18/11/2026) :
   - DNS4EU est réservé à un usage personnel, et des blocages ordonnés par un juge s'appliquent à toutes ses variantes ;
   - Quad9 demande d'être prévenu avant un grand volume, et 9.9.9.9 filtre les domaines malveillants ;
   - Google Public DNS transmet une partie de l'adresse de l'appelant si on ne lui passe pas de sous-réseau ECS explicite.
   - Parade : un résolveur local validant pour le volume ; les résolveurs publics pour un contrôle de faible volume seulement.
8 ter. **Docker Hub limite les téléchargements anonymes** : 100 par adresse IPv4 (ou /64 en IPv6) par 6 h, et les runners partagent des adresses. Parade : garder l'image du résolveur dans le cache des Actions, et réessayer en espaçant.
9. **Un préfixe peut avoir plusieurs AS d'origine** (MOAS).
   - Vu : un préfixe universitaire annoncé par deux AS du même réseau national.
   - Parade : garder tous les AS d'origine. Si leurs sociétés diffèrent, la couche est « non déterminé ».

## Réseaux et sociétés

10. **Le nom d'un ancien bloc d'adresses ne dit pas toujours qui l'exploite aujourd'hui.**
    - Vu : un bloc historique d'un grand constructeur informatique, annoncé par une société au nom différent.
    - Parade : le rattachement AS → société → maison mère passe par une table tenue à la main, chaque ligne avec sa source.
11. **L'AS dit qui exploite le réseau, pas qui vend le service.**
    - Vu : des sites de communes créés avec une plateforme de sites web, servis depuis des adresses d'un grand cloud.
    - Parade : la fiche affiche la société du réseau. Elle ne devine jamais un revendeur.
12. **Un même serveur mutualisé sert plusieurs organismes** (même adresse). C'est normal, ce n'est pas une erreur.
13. **Un prestataire de serveurs de noms français peut confier un de ses serveurs à une société étrangère.**
    - Vu : un serveur secondaire d'un prestataire français, sur le réseau d'une société américaine.
    - Parade : mesurer chaque serveur de noms, pas seulement le premier.
14. **Filiale européenne, maison mère non européenne.**
    - Vu : un AS au nom d'une société néerlandaise dont la maison mère est américaine.
    - Parade : afficher les deux sièges ; le classement suit la maison mère ultime (cahier §4.4).
14 bis. **GLEIF ne couvre pas toutes les sociétés, et ses « exceptions » ne veulent pas dire « inconnu ».**
    - Vu (18/11/2026) : sur trois sociétés d'essai, deux n'ont pas de LEI. Les exceptions `NON_CONSOLIDATING` et `NO_KNOWN_PERSON` marquent souvent le sommet d'une chaîne, ou un contrôle par des personnes.
    - Parade : toujours une seconde source (rapport annuel, registre), et chaque lien daté.
14 ter. **Homonymes.** « OVH » n'est pas « OVH GROUPE » ; une recherche « ILIAD » donne 10 entités ; un élément Wikidata peut mêler le groupe coté et sa société d'exploitation.
    - Parade : joindre par un identifiant (SIREN, LEI), jamais par le nom seul.
14 quater. **Natural Earth : `ISO_A3` vaut -99 pour la France** (et quelques autres pays). Parade : joindre par `ADM0_A3` ou `ISO_A3_EH`.
14 sexies. **Société exploitante hors de l'UE, maison mère dans l'UE.**
    - Vu (échantillon du 19/11/2026) : Imperva, Inc. (États-Unis), détenue par Thales (France), sert deux sites de l'État ; la règle de la maison mère ultime les classait « France ».
    - Parade (décision de l'ARRÊT 2, méthode 0.3 en T3) : le domaine compte comme dépendant dès que la société qui le sert ou sa maison mère ultime est hors de l'UE ; le plus éloigné des deux sièges fait la catégorie et le fil ; la fiche affiche les deux.
14 septies. **Un proxy de sécurité cache l'hébergeur comme un CDN.**
    - Vu : Radware (`radwarecloud.net`), F5, OGO Security (sur OVH ou NFrance) et Claranet (`c.global.clara.net`) placés devant des sites, comptés « hébergé par ».
    - Parade (T3) : les traiter comme des CDN (« diffusé par »), d'après une liste sourcée par la documentation de chaque fournisseur ; quand le proxy tourne sur le réseau d'une autre société, la fiche affiche les deux sociétés, et la plus éloignée compte.

## Documents

14 quinquies. **Une citation peut contenir une adresse e-mail** : celle d'un service, ou un exemple tiré d'une documentation. Le contrôle `scan:prive` n'accepte que les adresses noreply de GitHub et d'Anthropic, celles en `@sovermap.com` et les exemples en `example.com` ou `.example`. Parade : remplacer l'adresse par « [adresse omise] » dans la citation, et le dire.

14 quinquies bis. **Dependabot signe ses messages de commit avec l'adresse de support de GitHub** (`Signed-off-by: dependabot[bot] <…>`, vu sur la PR n° 3, 20/11/2026). `scan:prive` la refusait, et toute PR de Dependabot échouait en CI. Son auteur (adresse noreply du robot) et son committer (`noreply` de GitHub) passaient déjà.
   - Parade (chantier 2, A.1) : `scanCommitMessage` accepte exactement cette ligne dans un message de commit, et rien d'autre ; la même adresse ailleurs (fichier, autre ligne, auteur) échoue toujours. L'adresse n'est jamais écrite en entier dans le dépôt : le code l'assemble à l'exécution.

## Vercel

14 octies. **Le tout premier déploiement d'un projet part en production**, même sans `--prod` (« This is the project's first deployment, so it was assigned to production »).
    - Parade : avant le premier `vercel deploy` d'un projet neuf, avoir déjà une production voulue, ou republier aussitôt en préversion puis supprimer ce déploiement par son adresse.
14 nonies. **Un projet créé par la ligne de commande garde le préréglage « Other »** : le site compile, mais Vercel ne sert que `public/` (404 partout ailleurs).
    - Parade : `"framework": "nextjs"` dans `vercel.json`, versionné.
14 decies. **`vercel remove … --yes` ne suffit pas à un agent** : la CLI répond « Can't delete 1 deployment without approval » et attend l'accord d'un humain.
    - Parade : une adresse à la fois, `vercel remove <adresse> --confirm-name <adresse>`, seulement quand la consigne écrite du propriétaire couvre cette suppression ; vérifier ensuite par `vercel inspect <adresse>` (« Can't find the deployment »).
14 undecies. **Vercel répond à certaines adresses avant le routage du site** (chantier 2, 20/11/2026).
    - Vu : `/_next/image` reçoit `400 INVALID_IMAGE_OPTIMIZE_REQUEST` du service d'images de la plateforme, même avec `images.unoptimized`, avant toute réécriture de `next.config.ts`.
    - Vu aussi : une réécriture vers une page qui appelle seulement `notFound()` répond bien 404 à une page normale, mais **200** à une navigation interne ou un préchargement (en-tête `RSC: 1`) : Vercel sert le fichier `.rsc` prérendu de cette page. Le local (`next start`) ne le montre pas.
    - Parade : la porte réécrit vers une adresse que rien ne sert (`/_porte-fermee`) ; la liste de `probe:prod` pose chaque famille avec et sans `RSC`, avec et sans préchargement ; et toute fusion qui touche le routage passe d'abord par une préversion vérifiée dans Edge (règle de `CLAUDE.md`).
14 duodecies. **Le « Vercel Security Checkpoint »** (20/11/2026) : après des contrôles rapprochés, Vercel répond `403` avec `x-vercel-mitigated: challenge` aux requêtes du PC ; un navigateur ordinaire passe seul, sans clic.
    - Parade : une seconde au moins entre deux requêtes, une seule passe à la fois ; un Checkpoint n'est ni vert ni rouge : la liste se passe dans Edge (`npm run porte:navigateur`), puis `probe:prod` se relance 30 minutes plus tard. Jamais de contournement.

## Poste et outils (Windows)

15. **PowerShell 5.1** : pas de `&&` ; écrire les fichiers JSON sans BOM.
16. **Python** : `python3` est un faux exécutable du Microsoft Store, il faut taper `python`. En mode isolé (`-I`), `PYTHONIOENCODING` est ignoré : utiliser `sys.stdout.reconfigure(encoding='utf-8')`.
17. **Git Bash** réécrit un argument qui commence par `/` en chemin Windows. Par exemple, `gh api /users/...` devient un chemin. Il faut écrire `gh api users/...`.
18. **Le site local** tourne sur le port 3101 (depuis le chantier 3 ; avant, le 3100). Le 3100 et le 3000 sont réservés. On n'arrête jamais un processus d'après son port, seulement par son PID.
19. **Les pages GitHub protégées** (« Confirm access ») demandent un mot de passe : on ne les automatise pas.
20. **`ubuntu-latest` passe à Ubuntu 26.04 en novembre 2026** (annonce d'actions/runner-images, lue le 18/11/2026). Parade : épingler `ubuntu-24.04` dans les workflows.
21. **Cloudflare Registrar impose les serveurs de noms de Cloudflare.** Changer de DNS impose de transférer le domaine chez un autre registraire.
22. **Arrêter une tâche de fond n'arrête pas toujours une boucle de Git Bash** : la boucle `for` d'un script relance le tour suivant à chaque processus arrêté.
    - Parade : le script écrit d'abord son propre numéro (`echo $$ > fichier`) ; on arrête la boucle par ce numéro, puis ses enfants, toujours par PID.
23. **`npx --no-install <outil>` échoue quand une version plus récente que celle du cache existe** (« npx canceled due to missing packages »).
    - Parade : appeler l'outil déjà présent dans le cache de npx par son chemin, ou épingler sa version ; aucune installation nouvelle sans accord.
24. **Filmer une page animée sans à-coups** (vidéos des propositions de design) :
    - Vu : la diffusion d'écran du navigateur (screencast) suit son propre rythme (45 à 51 images par seconde) et rend des images en pixels CSS ; ramenée à 30 images par seconde, elle saute un pas puis le répète. Une capture CDP lancée depuis une seconde session sort aussi en pixels CSS. Une animation CSS mise en pause ne se termine jamais : une transition de vue reste alors devant la page. Deux mouvements de doigt arrivés dans la même image réelle sont fusionnés.
    - Parade : une horloge virtuelle installée avant les scripts de la page (`requestAnimationFrame`, `performance.now`, animations CSS et transitions de vue avancées à la main, puis terminées par `finish()`) ; une image par pas de 1/30 s, prise par la capture de Playwright à l'échelle « device » ; chaque mouvement de glisser attendu avant l'image ; vérification image par image sur le MP4 (`tblend` et `signalstats` de ffmpeg).
    - Un défilement filmé ne dépasse jamais le bas de la page : arrivé au bout, il filmerait des images fixes au milieu d'un mouvement (vu au troisième tour, quand la page du ministère est devenue plus courte). Le parcours se raccourcit à vitesse constante.

## 3D, styles et polices

Les pièges 25 et 26 valent pour three.js, que le site n’utilise plus depuis le 23/12/2026 (`components/globe/dessin.ts`).

25. **three.js dessine en deux passes un matériau transparent visible des deux côtés** (`transparent: true` et `side: DoubleSide`), et il redemande la mise à jour de ce matériau à chaque passe, donc à chaque image : `getParameters` et `getProgramCacheKey` arrivent en tête du profil.
    - Vu au troisième tour : un dixième du fil principal au téléphone (processeur × 4), pour cinq anneaux plats.
    - Parade : `forceSinglePass: true` quand une seule passe suffit (anneau, disque plat), ou `side: FrontSide`.
    - Repérage : un profil du processeur (domaine `Profiler` de CDP) ; un point d'arrêt silencieux (`Debugger.setBreakpointByUrl` avec une condition qui écrit puis renvoie `false`) donne le matériau fautif sans toucher à la page.
26. **Un `ShaderMaterial` de three.js écrit ses couleurs sans la conversion d'affichage** (sRGB) si son fragment shader ne se termine pas par `#include <colorspace_fragment>` : tout ce qu'il dessine sort bien plus sombre que les jetons (#50585E devient #14191C). Les matériaux intégrés (`MeshBasicMaterial`, `LineBasicMaterial`) convertissent, eux.
    - Parade : la direction retenue choisit une seule règle en E.2 (conversion partout, jetons réglés pour l'image) ; les clartés et les contrastes du globe se mesurent sur l'image (une capture à la densité réelle), jamais sur les jetons seuls.
27. **Une feuille de style importée par plusieurs mises en page peut être regroupée avec les polices de l'une d'elles** (Turbopack, regroupement du CSS) : les autres routes préchargent alors ces polices pour rien (44 Ko mesurés sur M2 et M3).
    - Parade : importer la feuille commune une seule fois, dans la mise en page parente ; chaque mise en page enfant n'importe que ses propres polices. Contrôle : compter les `<link rel="preload" as="font">` de chaque route.
28. **`next/font` refuse une option qui n'est pas écrite en toutes lettres** (19/11/2026) : « Font loader values must be explicitly written literals » au build, pour une plage de caractères rangée dans une constante.
    - Parade : écrire chaque valeur dans l'appel ; `app/fonts.ts` répète les plages latin et latin-ext dans chaque police.

## Outils de mesure et de tournage (`scripts/design/`)

29. **Un texte passé par le shell perd ses barres obliques inverses** (T1, plusieurs fois) : une expression régulière, un `\n` ou un `\u00a0` écrits dans un script par un heredoc arrivent abîmés, parfois sans message d'erreur (même entre guillemets : `<<'EOF'`).
    - Parade : écrire ces fichiers avec l'outil d'écriture de l'éditeur, puis les lancer ; jamais par un heredoc.
30. **Une fonction envoyée à une page par un script lancé avec `tsx` y appelle `__name`, qui n'existe pas** (19/11/2026) : « __name is not defined » dans `page.evaluate`.
    - Parade : donner ce nom à la page avant ses scripts (`addInitScript` avec `window.__name = (f) => f;` : `AIDE_TSX` de `scripts/design/commun.ts`).
31. **Sous Git Bash, `MSYS_NO_PATHCONV=1` coupe aussi la traduction des chemins de fichiers** (20/11/2026) : un fichier écrit à la façon de Git Bash (`/c/…`) arrive tel quel, et Node le cherche dans un dossier `c` du disque courant (`C:\c\…`).
    - Parade : avec cette variable (nécessaire pour un chemin de page comme `/` ou `/page-introuvable`, piège 17), écrire les fichiers à la façon de Windows (`C:/…`). Les outils de `scripts/design/` refusent un chemin de page réécrit par Git Bash et le disent.
32. **Une page 404 produit une « erreur de console » dans Edge et WebKit** (20/11/2026) : le navigateur signale le code 404 de la page elle-même (« Failed to load resource »), sans faute de la page.
    - Parade : `scripts/design/controles.ts` ignore ce seul message quand il vise l'adresse de la page ; toute autre erreur compte.
33. **`prettier --write` sur un fichier qui n'était pas encore formaté change des lignes sans rapport** (19/11/2026) : couleurs mises en minuscules, lignes recoupées ; le diff n'est plus chirurgical.
    - Parade : ne formater que ce que l'on change, ou formater le fichier seul dans un commit à part ; relire `git diff` avant d'indexer.
34. **Une étape de tournage qui porte deux mots-clés est lue selon le premier trouvé** (20/11/2026) : un glissement avec `"images": 54` était filmé comme une pause ; seul le contrôle image par image l'a montré (aucun mouvement « glisser » dans sa liste).
    - Parade : `filmer.ts` cherche les actions avant les pauses ; après tout changement d'un parcours, lire la liste des mouvements que donne `verifier-film.ts`.

## Collecte (chantier 2, partie B)

35. **Le Référentiel de la DILA ne met pas les ministères à la racine** (20/11/2026) : l'arbre lit « Administration centrale » › « Gouvernement (Premier ministre et ministères) » › les 20 ministères, avec « Autorités indépendantes » et « Institutions et juridictions » à côté. La racine d'un service n'est donc jamais son ministère.
    - Parade : le ministère d'un service est son plus haut ancêtre (ou lui-même) du type « Administration centrale (ou Ministère) » (`pipeline/dila.ts`) ; ce sont les identifiants du SIG (`id_ministere`).
36. **Les listes officielles hébergent des sites de communes chez des créateurs de sites** (20/11/2026) : e-monsite.com (252 noms), jimdo.com (221), wordpress.com (123)… Leur domaine enregistré est celui de la plateforme : sans précaution, des centaines de communes se fondraient en un seul « domaine ».
    - Parade : `referentiels/plateformes-tierces.json` ; un nom qui en dépend est sa propre unité, hors du périmètre « État ».
37. **Un motif privé du propriétaire peut se trouver dans une donnée publique** (20/11/2026) : le domaine d'une commune en contenait un ; `scan:prive` refuse la ligne.
    - Parade : la ligne est écartée de la copie versée (2 noms, notés au `LISEZMOI`), jamais le garde-fou affaibli. La même question se posera en C.6 pour le fichier des communes.
38. **La Public Suffix List nomme des contributeurs dans ses commentaires** (adresses e-mail comprises).
    - Parade : la copie épinglée garde l'en-tête de licence, la version et les règles seulement (`reduireListeSuffixes`) ; un test vérifie qu'elle donne les mêmes règles et aucune adresse.
39. **Une adresse `mailto:` passe pour un site si on lui ajoute `https://`** : `new URL("https://mailto:x@y.example")` lit « mailto » comme identifiant et `y.example` comme hôte.
    - Parade : `hoteDuSite` refuse tout autre schéma, et toute adresse qui porte un identifiant ou un mot de passe.
40. **Une seule mesure à la fois, et la place en attente se perd** (20/11/2026) : le groupe de concurrence `collecte-mesure` (`collecte.yml`) garde une mesure en cours et une seule en attente ; une nouvelle venue annule celle qui attendait. Un essai de PR lancé pendant qu'un autre tourne peut donc prendre la place de la mesure du jour qui attendait. **Réglé le 21/11/2026** : les essais ont leur propre file (`collecte-mesure-essai`), et un essai ne mesure jamais pendant une collecte du jour, ni dans les 60 minutes avant 03:17 ou 09:47 UTC, ni dans les 120 minutes après (`pipeline/creneau.ts`, depuis le 22/11/2026) : il s'arrête en rouge, avec une phrase, et se relance plus tard.
    - Parade : jamais d'envoi sur une PR qui touche la collecte (ses paquets, `package.json` et `package-lock.json`, comptent depuis le 20/12/2026) entre 02:15 et 11:50 UTC ni entre 14:15 et 17:20 UTC (la collecte du jour peut durer 330 minutes depuis le 22/11/2026, celles de 09:47 et de 15:17 partir en retard) ; les essais de PR restent courts (`LIMITE_ESSAI`) ; une mesure annulée ouvre l'issue « Collecte bloquée », et celle de 09:47 refait le jour.
41. **Une date dans une preuve casse l'hystérésis** (20/11/2026) : la date de la liste officielle d'un CDN changeait chaque jour dans la preuve ; deux mesures de suite ne donnaient donc jamais la même fiche, et la fiche publiée ne changeait plus.
    - Parade : une fiche ne porte que des valeurs stables (plan § 4) ; les dates des sources sont dans `etat.json`.
42. **Le dossier `node_modules` suit la dernière branche installée** : après un `npm install` sur une autre branche, `npm run check` ne juge plus la branche courante comme la CI.
    - Parade : `npm ci` après chaque changement de branche dont le fichier de verrouillage diffère.

43. **Une branche `fix/c2-*` publie une préversion à chaque envoi** (21/11/2026) : `vercel.json` ne dispense que `feat/c2-*` ; chaque envoi d'une branche `fix/c2-*` qui touche un fichier non inerte (`scripts/vercel-ignore.ts`) coûte donc un déploiement. Toutes les branches du chantier se nomment `feat/c2-…`, même pour une correction.

44. **Un serveur de noms partagé reçoit la somme des rythmes de ses zones** (21/11/2026) : une cadence par zone ne borne pas la charge d'un serveur qui sert des centaines de domaines (hébergeurs, ministères) ; avec 128 domaines en vol, plusieurs de ses zones avançaient ensemble (19 questions en une seconde à l'essai 44861921566). Le rythme se règle par serveur de noms, et une question prend le même instant chez tous les serveurs de sa zone (`instantCommun`).

45. **Un nom qui a des noms en dessous existe** (21/11/2026) : le résolveur simulé des tests répondait NXDOMAIN pour `hebergeur.example` alors que `ns1.hebergeur.example` existait ; dans le vrai DNS, un tel nom répond NOERROR sans données (RFC 8020). Depuis que la collecte ne pose plus de question sous un domaine qui n'existe pas, cette erreur du simulateur cachait des questions : il répond maintenant comme le vrai DNS.

46. **Reprendre un nom à moitié en échec peut lancer une tempête de questions** (21/11/2026) : quand une famille d'adresses échoue durablement (une preuve DNSSEC cassée), chaque reprise du nom relance les questions DNSKEY du résolveur : 37 par seconde vers un même serveur à l'essai 44927717383 (PR n° 6). Seul un SERVFAIL d'une famille laisse le nom « ok » avec l'autre, son hébergement « non déterminé », jamais comparé.

47. **Un `fetch` en `no-store` rend une page dynamique** (21/11/2026) : dans une page de Next, `cache: "no-store"` (ou `revalidate: 0`) rend la route dynamique, ce qui casserait l'ISR prévue pour les pages agrégées (plan § 11). À l'intérieur d'`unstable_cache`, il ne compte pas (`patch-fetch.js` : « Inside unstable-cache we treat it the same as force-no-store on the page », sans marquer la route) : la lecture des données (B.9) passe par `unstable_cache`.

48. **Dans un arbre de travail séparé, `scan:prive` saute les motifs privés** (21/11/2026) : leur fichier est dans `.git/info` du dossier principal, absent d'un arbre créé par `git worktree`, et le crochet `pre-push` lancé depuis cet arbre ne les lit donc pas. Une branche préparée dans un arbre séparé s'envoie depuis le dossier principal.

49. **Arrêter la tâche de fond n'arrête pas le serveur Node** (21/11/2026) : sous Windows, la tâche qui a lancé `npx next start` s'arrête, mais le serveur Node continue d'écouter. Lire la ligne de commande du PID qui écoute (`Get-CimInstance Win32_Process`), vérifier que c'est bien le sien, puis l'arrêter par ce PID, jamais d'après le port.

50. **L'heure d'une entrée du journal se lit, elle ne s'estime pas** (21/11/2026) : une entrée datée de 18:38 a été écrite à 18:21. L'heure se lit (`date -u`) juste avant d'écrire chaque entrée.

51. **Lire tous les chiffres d'un diagnostic avant de l'expliquer** (21/11/2026) : la pire seconde du jour 1 comptait « 1 coupures de zone, 1 zones, DS 19 ». L'explication retenue d'abord, beaucoup d'ouvertures sous `gouv.fr`, l'avait été sans relire ce « 1 zones », qui l'excluait, et une correction avait été préparée pour la mauvaise cause (jamais envoyée). Parade : une hypothèse écrit d'abord les chiffres qui la démentiraient, et on les lit avant d'écrire du code.

52. **Les essais des PR passent l'un après l'autre, pas l'essai lancé à la main** (21/11/2026) : la mesure d'un essai de PR est dans le groupe de concurrence `collecte-mesure-essai` (l'un après l'autre) ; un essai lancé à la main (`workflow_dispatch`, comme celui du disjoncteur) est dans `collecte-mesure-jour`, celui de la collecte quotidienne, et peut tourner en même temps qu'un essai de PR : deux fois la charge sur les mêmes serveurs. Le lancer seulement quand aucun essai de PR ne tourne ni n'attend.

53. **Sous Windows, Python écrit des fins de ligne CRLF en mode texte** (21/11/2026) : un script de mutation qui restaure un fichier avec `write_text` y met des CRLF (vu par git avant l'enregistrement). Restaurer en octets (`read_bytes`, puis `write_bytes`), ou ouvrir avec `newline=""`, puis vérifier l'égalité à l'octet près.

## Site (chantier 2, partie D)

54. **Le cache de données de Next.js survit au build** (22/11/2026) : `next build` vide `.next`, sauf `.next/cache`, où `next start` garde les lectures de `unstable_cache` (`.next/cache/fetch-cache`). Le lecteur y garde `etat.json` une heure sous le nom du compte : au deuxième essai des tests du site complet, le serveur lisait encore l'état inventé du premier, sans l'historique ajouté entre-temps (le curseur du temps manquait). `npm run e2e:site` vide ce dossier avant de construire ; pour toute mesure locale avec des données qui changent, faire de même.

55. **Un serveur local oublié fausse toutes les vérifications suivantes** (22/11/2026) : un `next start` lancé pour un contrôle d'une minute, sans être arrêté, a gardé le port 3100 ; la vérification suivante a construit `.next` sous lui, et ses tests ont lu un serveur aux fichiers changés (483 erreurs de console, toutes fausses). Une commande qui lance un serveur vérifie d'abord que le port est libre (et s'arrête sinon), garde le numéro Windows du processus (`/proc/<pid>/winpid` sous Git Bash) et l'arrête dans la même commande (`taskkill //PID <n> //F`) ; `kill` du numéro de Git Bash ne suffit pas toujours.

56. **Prettier ne passe que sur les fichiers déjà à son format** (22/11/2026) : `lib/porte.ts` (la table des adresses, une ligne par entrée) et `app/globals.css` ne le sont pas, exprès ; un `prettier --write` les a reformatés en entier, et le diff de la PR aurait mêlé 40 lignes de mise en forme à une ligne utile. Avant de lancer Prettier sur un fichier existant : `git show HEAD:<fichier> | npx prettier --stdin-filepath <fichier> --check` ; sinon, n'y toucher qu'à la main.

57. **`git worktree remove` échoue sur les chemins trop longs de Windows** (22/11/2026) : un arbre de travail avec `node_modules` dans le dossier temporaire de la session dépasse 260 caractères (« Filename too long ») ; git le retire pourtant de sa liste. Effacer ensuite le dossier avec `rm -rf` de Git Bash, qui accepte les chemins longs, puis `git worktree prune`.

58. **Knot Resolver 6 : la minimisation des noms se règle dans une vue** (22/11/2026) : l'option `minimize` n'existe pas dans la section `options` du haut de `config.yaml`, mais dans `views › options`, pour les clients d'un réseau (`subnets`) ; une clé mal placée fait refuser toute la configuration au démarrage. Documentation lue avant tout essai (Context7), après une note du journal qui la plaçait mal. Et une vue exige exactement un de `answer` et `tags` : sans eux, Knot 6.5.1 refuse aussi toute la configuration ; `answer: allow` laisse passer les questions et ne fait rien d'autre (vu par la relecture, avant tout essai). Un test lit maintenant `config.yaml` (`tests/collecte-workflow.test.ts`).

59. **Une liste officielle peut porter le nom d'une personne là où on ne l'attend pas** (22/11/2026) : la colonne « type » de la liste des domaines de la DINUM contenait, sur une ligne, « Ajout Manuel » suivi du nom d'un contributeur ; il est passé dans nos copies, puis dans les données publiées du jour 1. Seule la colonne « sources » était écartée. Parade : ne garder d'une colonne que des valeurs connues d'avance (`TYPES_LISTE`, `pipeline/liste.ts`), compter à part les valeurs vidées (`typesInconnus`), et ne jamais les recopier, même dans un journal.

60. **Un essai coupé n'accuse pas forcément la PR** (22/11/2026) : les essais des PR n° 15 et n° 17 ont été coupés à 45 minutes, celui de la PR n° 19 est passé sur le même échantillon de noms (la graine est la date). Entre 06:45 et 08:15 UTC, 1 362 noms ont dû être repris, contre 95 d'ordinaire : une panne du réseau ou des serveurs interrogés, pas le code. Avant de chercher dans le code : comparer avec l'essai d'une autre PR du même jour, et lire le nombre de reprises.

61. **Répéter les fusions avant de les faire** (22/11/2026) : cinq PR ouvertes ensemble touchent les mêmes lignes (la constante `METHODE`, le tableau du § 11 de la méthode, les imports de la collecte, les attributions du README des données). Dans un arbre jetable depuis `origin/main` : `git merge --squash` de chaque branche, dans l'ordre prévu, résoudre, puis `npm ci` et `npm run check` sur la combinaison ; noter les résolutions au journal, supprimer l'arbre. Les conflits deviennent connus, et le code combiné est contrôlé avant le premier envoi.

62. **`scan:prive` sautait ses motifs privés dans un arbre de travail annexe** (22/11/2026) : il les lisait dans `.git/info` du dossier courant ; dans un arbre de travail, `.git` est un fichier, et le dossier commun est ailleurs. Corrigé (lecture par `git rev-parse --git-common-dir`, ancien dépôt, non public, PR n° 19) ; tant qu'une branche ne contient pas la correction, lancer le script corrigé à la main avant chaque envoi, le crochet `pre-push` de la branche ne suffit pas.

63. **Un fichier daté dans une provenance réécrit l'état chaque jour** (22/11/2026) : chaque nom venu du Référentiel de la DILA gardait dans sa provenance le nom du fichier du jour (`dila_refOrga_admin_Etat_fr_AAAAMMJJ.json`) ; ce fichier change chaque jour, et 822 fragments de `donnees` étaient réécrits chaque jour pour cette seule date (même famille que le piège 41). Parade : une provenance ne garde qu'une source stable (« dila ») ; le fichier et sa date vont dans `etat.json` ; et la croissance de `donnees` se mesure chaque jour (objets nouveaux d'un commit, compressés), en séparant les jours de règles nouvelles, qui réécrivent beaucoup, des jours ordinaires.

64. **Le rythme ne borne pas les questions en attente** (22/11/2026) : le dernier essai de la PR n° 20 (17:11 UTC) a envoyé 22 questions en une seconde à un serveur du « .fr », avec le même code qu'un essai tout vert une heure plus tôt (9 au plus). À partir de 17:24, ces serveurs ont moins répondu à la machine de l'essai, et le résolveur a redemandé chaque question en attente à leurs autres serveurs (5 de ses questions pour une des nôtres, au lieu de 1,9) ; le frein, qui lit ses journaux, retient nos nouvelles questions, jamais ces reprises. Depuis, pendant la première passe, 8 questions au plus attendent leur réponse parmi celles qui passent par les serveurs d'un même registre (`PARENT_EN_VOL`), et le journal de la tâche dit combien de ces questions ont échoué et combien ont attendu une place. Les reprises vont sans ce plafond : elles sont faites surtout de zones dont les serveurs ne répondent jamais, et chacune occuperait des places jusqu'à 36 s. Et le compte des attentes ne dit pas qu'un jour est dégradé : la place est prise avant le rythme du parent, donc la file de ce rythme compte aussi comme une attente. Trois essais s'étaient suivis en moins d'une heure (16:31, 17:03, 17:11) : deux essais de PR se suivent désormais à une heure d'écart au moins.

65. **Un jour où les serveurs répondent mal, une collecte qui continue ne sert à rien** (22/11/2026) : à 17:11 et 20:14, 16 à 17 % des domaines étaient en échec (aucun confirmé par Quad9) ; le jour aurait été rouge, et la collecte aurait interrogé ces serveurs des heures, en rafales. Depuis, une pause d'urgence de 10 minutes à chaque dépassement (15 % d'échecs sur les 1 000 derniers domaines, comptés comme pour le garde-fou), un arrêt au troisième de suite, et un garde-fou garde le jour non publié. Deux leçons de la relecture : un arrêt doit se tenir au niveau des questions (des centaines de tâches sont en cours quand il est décidé) ; et compter les seules zones aurait manqué la panne du 22/11, qui touchait les noms web. Pour en chercher la cause, regarder d'abord la ligne « questions par les serveurs parents » et les questions du résolveur par zone, dans le résumé : le 22/11, les plus fortes reprises visaient une zone qui n'était pas le « .fr », et les serveurs du « .fr » répondaient normalement depuis un autre réseau. Attention en lisant l'artefact d'un essai : l'état qu'il écrit garde, pour une couche en échec, la valeur du jour publié (le bilan avec l'état publié), si bien que ses fiches ne montrent presque aucun échec (31 noms web au lieu de 811 noms le 22/11 à 20:14) ; les échecs se comptent dans le résumé (garde-fou des 2 %, échecs par code).

66. **Les liens sans soulignement, à cause de la feuille de base de Tailwind** (23/11/2026) : Tailwind v4 (`@import "tailwindcss"`) met `color: inherit` et `text-decoration: inherit` sur les liens ; la règle de base du site réglait l'écart et l'épaisseur du soulignement, et la couleur du survol, mais jamais le soulignement lui-même : aucun lien du texte n'était souligné, et un lien de la couleur du texte ne se distinguait pas des mots autour (WCAG 1.4.1). axe ne l'a pas signalé, et une capture réduite ne permet pas de trancher (un trait d'un pixel s'y perd). Parade : écrire `text-decoration-line: underline` dans la règle de base des liens (les composants qui n'en veulent pas écrivent `text-decoration: none`), et le vérifier par un test de bout en bout sur le style calculé (`toHaveCSS("text-decoration-line", "underline")`), jamais sur une capture. Et ne jamais passer Prettier sur `app/globals.css` : il change la casse des couleurs.
67. **La première passe d'un essai n'avait pas d'échéance** (23/11/2026) : seules les reprises avaient une heure limite. En panne, à un domaine par seconde et avec deux pauses d'urgence de 10 minutes, l'essai de la PR n° 25 (07:07) a dépassé la limite de 60 minutes de sa tâche : GitHub l'a coupé quelques minutes avant son troisième dépassement, sans état, sans diagnostic et sans artefact. Depuis, la première passe d'un essai s'arrête à son échéance (20 minutes, `finPremierePasse`) : aucune tâche n'y ouvre plus de domaine, même prise avant (la seconde relecture de la PR n° 25 en avait mesuré 507 ouverts après), ni n'attend plus une place du rythme, et aucune pause ni aucun arrêt n'est plus décidé après elle ; seuls les domaines déjà ouverts finissent, une pause commencée juste avant comprise. Au débit du 23/11, environ 9 minutes ; sur un jour plus dur, où les zones mortes gardent longtemps les places vers les serveurs parents, 14 à 20 minutes (la troisième relecture) : d'où 20 minutes et non 30 : 20 + 10 + 20 + 3, sous les 60 de la tâche. Le résumé dit alors « Essai partiel ». La première passe d'une collecte du jour reste entière (sa tâche a 330 minutes, et l'arrêt d'urgence vient vers 3 000 domaines).

68. **Windows garde certains ports pour le seul TCP** (23/11/2026) : un test du client DNS ouvrait un port UDP au hasard, puis le même numéro en TCP ; une fois sur une dizaine, `listen` répondait `EACCES` (un port réservé du système), et le test attendait jusqu'à sa limite de 15 secondes, rouge. Le test essaie désormais un autre port. Toute paire de ports ouverte dans un test se prépare ainsi, l'erreur écoutée.

69. **`git worktree remove` laisse le dossier sous Windows** (23/11/2026) : sur les chemins profonds de `node_modules`, git répond « Filename too long », retire l'arbre de sa liste, mais laisse ses fichiers. Parade : retirer le dossier avec PowerShell et le préfixe des chemins longs (`Remove-Item -LiteralPath ('\\?\' + chemin) -Recurse -Force`), puis `git worktree prune`.

70. **Un test lent dépasse 5 secondes quand toute la suite tourne** (24/11/2026) : un test qui construit toute la liste de référence à partir des vraies copies, ou qui lance un bash par bloc des workflows (lent à démarrer sous Windows), passait seul (3 à 4 s) et échouait avec toute la suite, sur un PC chargé. Parade : un délai propre à ce test (30 s), jamais un délai global.

71. **GitHub lance un départ planifié des heures après son heure** (23/11/2026) : le départ de 15:17 est parti à 21:40. Le garde « mesure du jour commencée » en fait un départ sans mesure ; un jour manqué se lance à la main avant 18:30 UTC.

72. **`1 << 31` est négatif en JavaScript** (23/11/2026) : les opérations sur les bits travaillent sur des entiers signés de 32 bits ; `maxBuffer: 1 << 31` est refusé par `execFileSync`. Parade : `2 ** 31 - 1`.

73. **Lire des milliers de fichiers d'un commit, un `git show` à la fois, prend des dizaines de minutes** (23/11/2026) : un seul `git cat-file --batch` les lit d'un coup ; sa sortie se lit en octets, jamais en texte, pour suivre la taille de chaque objet.

74. **Une zone visée par des CNAME, au DNSSEC cassé, fait poser au résolveur une tempête de questions DNSKEY** (24/11/2026) : à l'essai 45462085602 (groupe AB), 36 questions de la collecte vers une zone tierce en ont fait poser 681 DNSKEY par le résolveur, jusqu'à 52 par seconde vers un serveur d'un domaine de premier niveau ; l'essai est hors de la tolérance du débit. Le mécanisme des zones muettes (`collecte.ts`, `ZONE_MORTE`, `SOUS_ZONE_MORTE`) ne couvre que la zone d'un nom et ses sous-zones, jamais une zone où mènent des CNAME, et le frein ne règle que les questions de la collecte, pas celles que le résolveur pose pour valider. Même famille que le piège 46. Le 25/11, la collecte du jour 5 en a eu une autre (2 839 questions DNSKEY pour 261 des nôtres, jusqu'à 18 par seconde vers deux serveurs d'une même zone), alors que les noms répondaient : déclarer muette une zone dont les noms échouent n'y aurait rien fait. La cause, côté rythme : le poids d'une question ne lisait que le coût de sa propre zone, jamais celui de la zone où mènent ses CNAME, qui porte ces questions DNSKEY. **Corrigé** dans le groupe AB (PR n° 19) : une question prend le poids le plus lourd des deux. Reste ouvert : une seule question peut encore coûter une rafale, et la première question d'une zone part avant qu'on sache où mènent ses CNAME.

## Chantier 3 (en ligne)

75. **La clé du cache du CDN de Vercel contient la requête, et ne se règle pas** (29/11/2026, audit neuf G.9) : `?n=1`, puis `?n=2`, sont deux entrées neuves ; seuls les fichiers statiques ignorent la requête (vercel.com/docs, « Cache keys »). Une clé inventée rendait donc la page à chaque valeur (l'index de recherche : environ 750 Ko).
    - Parade : chaque page et chaque route rendue à la demande répond 308 vers son adresse propre, avant toute lecture (`lib/adresse-propre.ts`) ; le pare-feu ne vise qu'une clé nommée.
76. **Next.js décode un segment dynamique avant la page** (29/11/2026, build local) : `/pays/%65tats-unis` rendait la page de `/pays/etats-unis`, sous une seconde adresse ; une adresse fixe encodée (`/qualit%65`) répond 404.
    - Parade : une réécriture envoie un segment encodé des familles à paramètre vers la cible de la porte (`REECRITURE_ENCODEE`, `lib/porte.ts`).
77. **Sur l'offre Hobby, les projets d'une équipe partagent la réserve du cache d'exécution et du cache de données** (vercel.com/docs/runtime-cache, lu le 29/11/2026) : les entrées restent rangées par projet, mais `vercel cache purge` viderait aussi celles de toute l'équipe.
    - Parade : jamais de purge ; un cache se renouvelle par sa durée ou par une clé nouvelle.
78. **Une application GitHub ne peut pas commenter une issue verrouillée** (28/11/2026), même avec « issues: write » : GitHub répond 403 « Unable to create comment because issue is locked ».
    - Parade : déverrouiller, commenter, reverrouiller, puis relire le verrou (un verrou raté laisse l'issue ouverte à tous : l'exécution finit en rouge) ; d'une issue, ne lire que les mots de nos robots.
79. **Dans une même tâche des Actions, le code d'un paquet peut piéger l'étape suivante** (29/11/2026, revue de sécurité automatique) : `$GITHUB_ENV`, `$GITHUB_PATH`, le cache de `npx` et un processus resté en arrière-plan survivent d'une étape à l'autre.
    - Parade : une tâche qui tient un jeton n'installe ni ne lance aucun paquet du projet ; le travail avec npm se fait dans une autre tâche, sur une autre machine (le déploiement est construit par Vercel).
80. **`git archive` sous Windows convertit les fins de ligne** (29/11/2026) : `core.autocrlf` s'applique aux fichiers extraits, et leurs sommes ne correspondent plus.
    - Parade : `git --git-dir=<miroir> config core.autocrlf false` pour le miroir dont on tire les copies.
81. **`tar` de Git Bash lit « C: » comme un hôte distant** (29/11/2026) : `tar -xf C:/…` cherche une machine nommée C.
    - Parade : se placer dans le dossier (`cd`) avant `tar -xf` avec un chemin relatif.
82. **Lancer `node` par `shell: true` sous Windows coupe une adresse à `&`** (29/11/2026) : `cmd` prend `&` pour la fin d'une commande.
    - Parade : `spawn(process.execPath, [script, …])`, sans shell.
83. **Git Bash réécrit aussi `branche:chemin`** (29/11/2026) : `git show feat/x:.github/workflows/a.yml` devient un chemin Windows et git ne trouve rien.
    - Parade : `MSYS_NO_PATHCONV=1 git show …`.
84. **Lighthouse ne trouve pas Chrome sur ce poste** (29/11/2026) : « No Chrome installations found ».
    - Parade : `CHROME_PATH` vers Edge (`msedge.exe`), le seul navigateur Chromium du poste.
85. **Une page qui appelle `notFound()` répond 404 avec la coque d'erreur de Next.js** (Next.js 16.4.6, 29/11/2026) : `<html id="__next_error__">`, sans `<h1>` ; la page introuvable ne s'affiche qu'avec JavaScript. Une adresse qui ne mène à aucune route reçoit, elle, la vraie page (`/_not-found`, figée au build). Le serveur de développement montre que l'erreur part bien de la page (`PaysPage`) et qu'aucune limite ne la rattrape pendant le rendu serveur, même avec une page introuvable au niveau du groupe de routes.
    - Parade : aucune à ce jour ; le statut 404 est juste (robots, CDN), et un navigateur avec JavaScript affiche la page introuvable. À relire à chaque version de Next.js.
86. **`next dev` ajoute un bloc à `AGENTS.md`** (Next.js 16.4.6, 29/11/2026) : « This block is written and re-added by `next dev` » ; notre `AGENTS.md` dit déjà la même chose, en français.
    - Parade : après tout `next dev`, `git checkout -- AGENTS.md` (le site se vérifie sur un build de production, jamais sur le serveur de développement).
87. **`sha256sum` de Git Bash fait précéder l'empreinte d'une barre oblique inverse quand le chemin en contient une** (29/11/2026) : la ligne commence par `\`, et la comparaison des 64 premiers caractères échoue.
    - Parade : `sha256sum < fichier` (le fichier par l'entrée standard).
88. **Le premier déploiement après un déménagement de dépôt écrit, dans son journal public, la version que servait la production** (29/11/2026) : `probe:prod` attend le nouveau commit et dit « la production sert <ancienne empreinte> », une empreinte de l'ancien dépôt.
    - Parade : les journaux de cette exécution passés à la liste des mots interdits, puis supprimés (`DELETE …/actions/runs/<id>/logs`) ; une fois seulement.
89. **`vercel firewall rules add --data … --no-enable` crée la règle active** (CLI 68.0.0, 29/11/2026) : l'option est ignorée quand la règle vient d'un JSON ; les deux règles d'urgence arrivaient actives dans le brouillon.
    - Parade : relire le brouillon (`rules list --project sovermap`), puis `rules disable <identifiant> --yes`, avant toute publication.
90. **`vercel firewall publish` demande l'empreinte de ses effets** (CLI 68.0.0, 29/11/2026) : sans elle, il montre les changements et s'arrête (« Only after a human approves ») ; chaque `rules add`, `enable` ou `disable` demande aussi `--yes`.
    - Parade : la publication en deux temps de `docs/urgence.md` (§ 2) ; l'accord est l'autorisation permanente 5 du propriétaire.
91. **Le « code Brevo » est celui du compte, pas du domaine** (29/11/2026) : deux domaines authentifiés par un même compte Brevo portent le même TXT `brevo-code:…` à leur racine, et Brevo refuse d'authentifier un domaine sans lui ; publié, il relierait les deux domaines.
    - Parade : aucun code Brevo dans la zone de sovermap.com (comparaison C.1 avant chaque enregistrement) ; la décision est au propriétaire (point « geste »).

92. **Next.js nettoie la requête avant la page et la route** (Next.js 16.4.6, relecture de la PR n° 9, 30/11/2026) : une paire vide (`?&`) disparaît, une clé `__proto__` aussi (même écrite `%5F%5Fproto%5F%5F`), ses propres clés (`_rsc`, `nxtP…`, `nxtI…`, `nextInternalLocale`) sont retirées, et chaque clé et chaque valeur arrive décodée ; une route voit une adresse refaite (`normalizeCdnUrl`). Le CDN de Vercel, lui, garde une entrée par adresse brute (piège 75). Une parade écrite dans la page ou la route ne voit donc pas ces adresses.
    - Parade : `lib/adresse-propre.ts` le dit et impose ce qu'il voit (clés, valeurs, ordre) ; le reste attend une couche qui voit l'adresse brute, avant l'ouverture (`tasks.md`, I.0 bis). Le pare-feu de Vercel ne vise qu'une clé nommée (`vercel firewall rules add --help` : `query` demande une clé ; `raw_path` est le chemin sans la requête). Un `proxy.ts` voit, lui aussi, l'adresse déjà nettoyée (mesuré sur un build local, 30/11/2026).
    - Mesuré sur la préversion porte ouverte (30/11/2026) : le CDN confond un `?` seul avec l'adresse propre, mais garde à part `?&`, `__proto__`, `nxtP…`, `nextInternalLocale`, et `_rsc` sans l'en-tête RSC sur une page. La règle permanente du pare-feu refuse les clés nommées (`GROUPES_ADRESSES_NETTOYEES`, `lib/robots-ia.ts`).

93. **`git rebase --update-refs` ne déplace pas la branche ouverte quand il commence** (Git 2.56.1, 29/11/2026) : lancé depuis une branche de la pile (`git rebase --update-refs --onto main X sommet` pendant qu'une branche du milieu était ouverte), il a remis la pile sur `main` sauf cette branche, restée sur l'ancienne tranche.
    - Parade : ouvrir d'abord le sommet de la pile (`git switch <sommet>`), puis rebaser ; après chaque rebase, vérifier que chaque branche de la pile a la nouvelle base pour ancêtre (`git merge-base --is-ancestor`).
    - Même effet, autre cause (30/11/2026) : un commit fait sur une branche du milieu après le dernier rebase n'est pas dans l'historique du sommet ; un rebase du sommet ne le porte donc pas, et cette branche reste à part. Parade : après un commit au milieu, rebaser aussitôt le haut de la pile sur lui (`git rebase --onto <milieu> <ancien sommet du milieu> <sommet>`), puis vérifier que chaque branche est sous le sommet.

94. **Un 308 se lit comme définitif ; le CDN garde 307 et 308 de la même façon** (les deux relectures de la PR n° 9, 30/11/2026) : une redirection permanente qui dépend des données du jour (une page de liste au-delà de la dernière, un ministère absent de la liste du jour) dirait aux moteurs que l'adresse est morte pour toujours, alors que la page peut exister demain. Le navigateur, lui, ne la garde pas : une page rendue à la demande part avec `Cache-Control: private, no-cache, no-store` (Next.js 16.4.6). Le CDN de Vercel garde la redirection comme la page, 307 ou 308 : une heure, puis périmée jusqu'à un jour (`lib/cache.ts`).
    - Parade : `redirect()` de Next.js (307) pour ce que décident les données du jour et qu'un autre jour peut défaire ; `permanentRedirect()` (308) pour une forme d'adresse (clé, valeur, ordre, capitales) et pour le nom d'un territoire, que les données officielles donnent et qui change rarement (une commune, un groupement renommés ; une région ou un département dont la clé n'est plus la bonne répond 404, car leurs pages sont préparées à la construction). À lire sur la préversion porte ouverte : `cache-control` et `x-vercel-cache` d'une page de liste au-delà de la dernière.

95. **Le pare-feu de Vercel décode une clé avant de la comparer, et vaut aussi pour les préversions** (mesuré à la publication de la règle de I.0 bis, 30/11/2026) : `/?%5F%5Fproto%5F%5F=1` est refusé comme `/?__proto__=1` ; une règle du projet refuse aussi sur une préversion. Un refus d'une règle personnalisée répond 403 avec `x-vercel-mitigated: deny` (le Checkpoint, lui : `challenge`).
    - Parade : contrôler les formes encodées avec les autres (`REFUS_DU_PARE_FEU`, `lib/robots-ia.ts`) ; sur une préversion, `pareFeu` du contrôle dans Edge doit être vide dès que la règle est publiée.

96. **Le `tar` de Git Bash lit « C:… » comme un serveur distant** (30/11/2026, l'outil de préversion) : `tar -xf C:\…\copie.tar` cherche l'hôte « C » et échoue (« Child returned status 128 »).
    - Parade : se placer dans le dossier et donner des noms relatifs (`cwd`, ou `cd` puis `tar -xf copie.tar`) ; cela évite aussi qu'un message montre un chemin d'utilisateur.

97. **Le planificateur de GitHub saute ou retarde de plusieurs heures les départs d'un dépôt neuf** (du 29/11/2026, 18:35, au 30/11/2026, 10:30 : un seul départ planifié sur une quinzaine attendus, la « Fraîcheur » de 00:41 ; puis le départ de 09:47 de la collecte, parti à 13:39) ; aucun incident publié par GitHub. Un jour sans départ se lance par le robot (`ghs workflow run collecte.yml`) ; un départ planifié tardif ne refait rien, le jour étant commencé (vérifié le 30/11 : « Mesures du jour commencées : 2 », rien de mesuré).
    - Parade : regarder chaque matin si la collecte est partie ; si cela dure, proposer au propriétaire un déclenchement extérieur (il demanderait un jeton et son accord).

98. **L'outil d'édition ne retrouve pas une ligne qui porte une espace insécable** (30/11/2026) : une ligne `const NBSP = " ";` (une espace insécable entre les guillemets) ne se cite pas avec une espace ordinaire ; l'édition échoue sans dire pourquoi.
    - Parade : citer un passage voisin sans cette ligne, ou modifier par un script qui lit le fichier tel qu'il est.

99. **Arrêter la tâche de fond d'un `npm run start` laisse le serveur tourner** (Windows, 30/11/2026) : l'arrêt ne coupe que l'enveloppe du shell ; `cmd /c next start -p 3101` et son serveur Node restent, et le port répond encore.
    - Parade : retrouver le processus par sa ligne de commande (`next start -p 3101`, depuis le dossier du dépôt) et son heure de départ, puis l'arrêter par son PID (`Stop-Process -Id …`), jamais d'après son port ; vérifier ensuite que le port ne répond plus.

100. **La CLI vérifiée de Vercel peut disparaître du dossier temporaire** (30/11/2026) : trouvée absente à 16:20, sans qu'aucun code du dépôt ne l'efface. Cause probable : l'Assistant Stockage de Windows, réglé pour vider les fichiers temporaires quand le disque manque de place (5 % libres ce jour-là), et les fichiers d'un paquet npm datés du 26/10/1985.
    - Parade : les outils d'entretien vérifient la CLI avant de s'en servir et refusent sans elle ; la refaire par `bash scripts/entretien/cli-vercel-pc.sh <dossier>` (deux minutes, empreintes vérifiées) ; la chercher avant une suite d'étapes (préversion, pare-feu), pas au milieu.

101. **Le déclencheur planifié d'un Worker Cloudflare exige le sous-domaine `workers.dev` du compte** (02/12/2026) : sans lui, la pose du `cron` répond HTTP 403, erreur 10063 (« You need a workers.dev subdomain »), même quand le Worker n'a ni route ni adresse `workers.dev`. Ce sous-domaine est un réglage du compte entier.
    - Parade : le créer une fois, avec un nom neutre, sur autorisation du propriétaire, par l'API ; garder ensuite `workers_dev` et `preview_urls` à `false` sur le Worker (`scripts/horloge/deployer.mjs` les éteint à chaque déploiement).

102. **Le crochet `garde-identite` refuse toute commande qui écrit le nom du Worker de l'horloge** (02/12/2026) : ce nom désigne aussi le dossier de sa clé, que le crochet protège ; même un `sed` sur un en-tête est refusé.
    - Parade : les outils construisent ce nom à partir de ses parties (une constante) ; un texte qui le contient se change avec l'outil d'édition, jamais par une commande du shell ; ne jamais affaiblir le crochet.

103. **Le premier e-mail d'un expéditeur nouveau est souvent « différé »** (02/12/2026, messages de l'annexe 1) : le serveur qui reçoit refuse d'abord, pour un temps (`deferred` dans les événements de Brevo), puis accepte au nouvel essai de Brevo.
    - Parade : ne jamais renvoyer (chaque message une fois : le registre local de l'outil d'envoi, hors du dépôt, refuse un second envoi) ; relire les événements du message (l'API de Brevo, `smtp/statistics/events`, par son identifiant) une heure plus tard.

104. **GitHub peut lancer un départ planifié du mois avec seize heures de retard** (01/12/2026) : l'archive de 00:13 est partie à 15:58, après la collecte du jour ; l'état publié était déjà du mois suivant, l'archiviste l'a refusé (à juste titre) et le départ était rouge, alors que l'archive du mois existait déjà.
    - Parade : `archives.yml` s'arrête en vert quand la Release du mois existe (sauf « refaire », à la main) ; l'horloge relance l'archive avant la collecte du 1er.

105. **IndexNow refuse d'abord une clé neuve** (02/12/2026) : six minutes après l'ouverture, l'envoi de toutes les adresses a reçu HTTP 403 (« clé non valide »), alors que le fichier de la clé répondait 200, en `text/plain`, avec le bon texte, et que le pare-feu ne l'avait ni refusé ni défié.
    - Parade : attendre ; essayer une seule adresse par GET (`https://api.indexnow.org/indexnow?url=…&key=…`) : un 200 dit que la clé est reconnue ; puis relancer l'envoi complet (`indexnow.yml`, `tout`) : 2 247 adresses, HTTP 200, 52 minutes après le refus.

106. **Une machine de mesure au chemin DNS dégradé perdait toute la journée** (03/12/2026, analyse B.2 du chantier 4) : 4 des 29 tâches de mesure sont parties sur une machine dont le chemin vers les serveurs DNS perdait 19 à 27 % des questions (les trois tâches de la région eastus du 29/11 et celle de westus du 03/12 ; les autres 1,6 à 9,3 %) ; la règle « un jour ne se mesure qu’une fois » en faisait un jour perdu (jours 6, 9, 13 et 03/12). Le « ERREUR » des fiches n’existe pas à l’état naturel : c’est la réponse fabriquée par l’arrêt d’urgence après son déclenchement.
    - Parade : jusqu’à trois départs par jour, à 150 minutes d’écart ; une sonde de 300 domaines avant chaque moitié (plus de 12 % en échec : on ne mesure pas sur cette machine) ; la première moitié finie est gardée.

107. **Un dossier qui ne contient qu'un fichier de données répond 500 sur Vercel** (05/12/2026, tour F.18 du chantier 4) : `/recherche` et `/en/recherche` ne sont pas des pages (seul existe le fichier `/recherche/index.json`, un gestionnaire de route) ; en local, un 404 comme toute adresse inconnue, mais sur Vercel un 500 (« This page couldn't load »). Les journaux d'exécution de la production (API de Vercel, en lecture seule) le disent : `Cannot find module ./.next/server/pages/recherche.js` : la plate-forme cherche une page du routeur « Pages » nommée « recherche ». Aucun autre dossier de gestionnaires (`/plans`, `/communes`, `/groupements`) n'en souffre : seule cette famille, où le gestionnaire s'appelle `index.json`.
    - Parade : les deux adresses vont à la cible de la porte (une adresse que rien ne sert : un 404 statique), porte ouverte comme fermée (`REECRITURES_DOSSIER_DE_RECHERCHE`, `lib/porte.ts`) ; `probe:prod` porte ouverte exige un 404 ; la preuve est la préversion, jamais le local. Un nouveau fichier de données nommé `index.json` dans un dossier sans page s'y ajoute.

108. **Un saut en amont atteint toute la chaîne de tâches qui suit, même si une tâche du milieu a `always()`** (22/12/2026) : quand la première moitié du jour est gardée (reprise), `mesurer-1` est sautée ; l'assemblage tourne quand même (son `always()`), tous les garde-fous sont verts, mais `publier`, qui n'avait qu'une condition simple, est sautée avec la chaîne : le jour mesuré n'est pas publié, la mesure gardée pour le lendemain le fait compter comme « faite », et « Re-run failed jobs » n'existe pas (rien n'a échoué). La documentation de GitHub le dit : un échec ou un saut s'applique à toutes les tâches de la chaîne à partir du point de rupture.
    - Parade : toute tâche d'une chaîne dont un ancêtre peut être sauté porte une fonction d'état (`!cancelled()` ou `always()`) et les résultats exacts qu'elle exige (`tests/collecte-workflow.test.ts` le lit pour `publier`, `attester`, `debloquer`, `second-avis` et `alerter`). Un essai de la collecte (pull request) ne publie jamais : il ne prouve pas ce chemin, seul le test de texte le garde.
    - Rattrapage : un jour assemblé sans réserve mais non publié se publie sans rien mesurer, par `ghs workflow run collecte.yml -R sovermap/sovermap -f republier=<numéro de l'exécution qui l'a assemblé>` (l'artefact `collecte` se garde sept jours). Le workflow relit l'exécution (la collecte, sur `main`, terminée et verte, jamais un essai) et son rapport (`publiable`, même jour que l'état), et refuse un jour plus ancien que le jour publié ou déjà publié avec un autre contenu. Ce jour n'est pas attesté (l'attestation dirait que cette exécution l'a construit).

109. **Un déploiement des pages préparées pèse près d'un gigaoctet, et le stockage de l'équipe (10 Go) s'en remplit en quelques jours** (22/12/2026) : depuis que les fiches de domaines en `.gouv.fr` sont préparées au build, un déploiement porte 4 588 pages en trois exemplaires chacune (HTML, charge de navigation, segments de préchargement), soit 934 Mo de pages et environ 960 Mo en tout. La page Usage de Vercel approchait les 10 Go ; les productions gardées une semaine, et un déploiement après chaque rejeu de l'historique, l'expliquent. Un tiers du poids d'une page (l'en-tête, le menu et le pied, écrits dans les données de chaque page) est le même sur toutes les pages d'une langue.
    - Parade : la conservation du projet est d'un jour ; `deploiement.yml` supprime avant (`liberer`, `--avant`) et après (`nettoyer`) chaque déploiement tout ce qui dépasse la production en cours et les deux d'avant, le plus ancien d'abord, sauf un aperçu de moins de douze heures, un déploiement qui porte une adresse ou qui se construit ; une seule mise en production par jour, celle qui suit la collecte : une fusion et le rejeu de l'historique l'attendent (tâche `decider`). Ce qui reste : alléger les pages elles-mêmes (l'en-tête et le pied en composants du navigateur), après une mesure de la vitesse.
    - Limites connues, relevées à la relecture et non corrigées. Une correction de `deploiement.yml` ou de `scripts/deploiement/` déclenche une mise en production, et le processeur de Vercel est la limite qui tend le plus.
        - `decider` lit le fichier du rejeu par l'API des contenus, qui ne rend rien au-delà de 1 Mo (le fichier fait 7 Ko). Au pire, un déploiement de trop, jamais un déploiement manqué. Remède : demander le contenu brut (l'en-tête `Accept: application/vnd.github.raw+json`) ET retirer `--jq .content | base64 -d`, sinon les fichiers sortent vides.
        - `nettoyer.mjs` compte ses quarante suppressions sur les candidats avant leur examen. Plus de quarante déploiements protégés (une adresse), et les plus anciens, retarderaient les autres.
        - Seul le pas `node` des tâches `liberer` et `nettoyer` a `continue-on-error`. Un échec de leur extraction ou de l'installation de Node.js, après un déploiement réussi, rougit l'exécution et compte pour l'un des trois échecs du jour.
