# Plan — Spec 001 Sovermap

Statut : validé le 19/11/2026 (ARRÊT 1 du chantier T1). Les décisions D1 à D5 du propriétaire et ses six corrections sont inscrites au § 15, avec celles des chantiers 2 et 3 ; la décision D6 est remplacée par C3-1 (§ 15). Le message du propriétaire est conservé hors du dépôt.
Chaque limite citée renvoie à sa source et à sa date de lecture (18/11/2026). Ce qui n'est pas sourcé est marqué **hypothèse**.

## 1. Architecture

```
                 chaque jour, vers 03:17 UTC
  GitHub Actions ─────────────────────────────► branche « donnees » (état du jour, fragmenté)
  (collecte.yml, ubuntu-24.04)                  + Release mensuelle (archive citable)
     │  DNS : résolveur de la collecte (§ 9)              │
     │  IP → AS : fichiers en masse (§ 8)                 │ lu par le serveur du site,
     │  AS → société → maison mère : tables tenues        │ mis en cache (§ 4, § 11)
     │       à la main dans le dépôt (referentiels/)      ▼
     └─ contrôles : témoins, hystérésis, disjoncteur   Vercel (site Next.js, région cdg1)
                                                          │ HTML rendu côté serveur
                                                          ▼
                                              navigateur du visiteur (aucun tiers)
```

- **Dépôt** `sovermap/sovermap`, **public**, dans l'organisation GitHub « sovermap » (décision C3-1, § 15) ; tout ce qui y est public est fait par son robot, une application GitHub de l'organisation :
  - le site (Next.js) ;
  - `pipeline/` (la collecte, en TypeScript, testée) ;
  - `referentiels/` (tables tenues à la main et sourcées : AS → société, société → maison mère → pays, CDN, SecNumCloud) ;
  - `docs/` et `specs/`.
- **Données** : une branche orpheline `donnees`, écrite chaque jour par le robot de GitHub Actions, sans aucun commit sur `main` ; une Release par mois pour les archives (§ 10).
- **Site** : Vercel Hobby (décision D2, option 0), déployé par GitHub Actions avec la CLI de Vercel, sans lien Git (C3-1, § 15). Les pages agrégées sont mises en cache (ISR). Les fiches sont rendues à la demande et mises en cache par le CDN (§ 11).
- **Domaine** : sovermap.com chez Cloudflare. Il sera branché en T8 ; le choix du DNS (option 1 de D2) se fera alors.

## 2. Décisions d'architecture et raisons

- **AD-01. TypeScript partout** (site et collecte). Une seule chaîne d'outils, un seul audit de dépendances, des tests communs. La collecte n'a besoin que de Node.js, déjà présent sur le runner.
- **AD-02. Les données hors de `main`.**
  - Le brief interdit tout commit direct sur `main`, et les règles de `main` exigent une PR.
  - La branche `donnees` reçoit l'état du jour ; c'est ce que le robot y pousse.
  - Vercel ne construit jamais cette branche (§ 11).
- **AD-03. Aucune clé.**
  - Le site lit des fichiers publics du dépôt.
  - La collecte n'utilise que le `GITHUB_TOKEN` fourni par Actions, avec les permissions minimales (`contents: write` pour la seule tâche de publication).
  - Aucune revalidation à la demande : elle exigerait un secret partagé entre GitHub et Vercel.
- **AD-04. Fiches rendues à la demande et mises en cache par le CDN**, pas en ISR. L'ISR coûte des écritures (200 000 unités de 8 Ko par mois sur Hobby), et 100 000 fiches les épuiseraient (§ 11).
- **AD-05. Tables tenues à la main** pour AS → société → maison mère → pays.
  - Aucune source ouverte ne donne la maison mère ultime de façon fiable.
  - Une table courte, sourcée ligne par ligne, couvre l'essentiel des adresses.
  - Le reste est « non déterminé » au niveau société.
- **AD-06. Le CDN se reconnaît par sa CNAME ou par sa liste d'AS**, jamais par le seul AS de l'adresse. L'essai du 18/11/2026 a montré un cache de CDN dans le réseau d'un fournisseur d'accès (`docs/methode.md`, exemple 2).
- **AD-07. Unité comptée : le domaine enregistré** (décision D1, b2, § 15).
  - La liste contient 103 398 noms. Une fois écartés les noms internes ou techniques, il reste 90 803 noms publics, répartis en 34 068 domaines enregistrés (copie du 11/12/2024, comptée le 19/11/2026).
  - Chaque domaine compte une fois, par son nom web. Ses autres noms publics sont mesurés et affichés dans sa fiche.

## 3. Faits et hypothèses

| Élément | Statut | Valeur et source |
|---|---|---|
| Taille de la liste de référence | Fait | 103 398 noms (copie GitHub du 11/12/2024, comptée le 18/11/2026) |
| Liste à jour accessible aux robots | Fait | Non : robots.txt et anti-robots de la forge (`docs/sources.md`) |
| Durée maximale d'une tâche Actions | Fait | 6 h (docs.github.com, « Actions limits », lu le 18/11/2026) |
| Minutes Actions d'un dépôt public | Fait | « free and unlimited » sur les runners standards (docs.github.com, lu le 18/11/2026) |
| Désactivation des tâches planifiées | Fait | 60 jours sans activité, dépôt public (docs.github.com, lu le 18/11/2026) |
| Ce qui compte comme « activité » | **Hypothèse** | Un envoi sur une branche du dépôt compte ; non défini par la documentation |
| Pays des runners | Inconnu | « AWS ou Azure », sans région (docs.github.com, lu le 18/11/2026) |
| Quotas Vercel Hobby | Fait | § 11 (vercel.com/docs et vercel.com/pricing, lus le 18/11/2026) |
| Effet d'un dépassement Vercel | Fait | Équipe mise en pause, production en 503, sans reprise automatique ; en général 30 jours d'attente (vercel.com/docs, lu le 18/11/2026) |
| Trafic humain à l'ouverture | **Hypothèse** | 5 000 visites par mois, 4 pages par visite |
| Passage des robots d'indexation | **Hypothèse** | 100 000 pages par mois au plus, une fois le site ouvert |
| Coût d'un rendu de fiche | **Hypothèse** | 30 ms de CPU, 40 Ko de HTML compressé ; à mesurer en T4 |
| Variation quotidienne des classements | **Hypothèse** | Moins de 0,5 % des domaines ; à mesurer en T2 pour fixer le disjoncteur |

## 4. Mise à jour quotidienne, sans redéploiement et sans clé

1. **Collecte.** GitHub Actions lance `collecte.yml` chaque jour à 03:17 UTC, hors du début d'heure, que la documentation dit chargé.
2. **Publication.** Si les contrôles passent (§ 13), la tâche écrit l'état du jour dans la branche `donnees` :
   - des fichiers JSON fragmentés de 8 Ko au plus, groupés dans des sous-dossiers de moins de 3 000 entrées ;
   - un index par organisme, par ministère et par société ;
   - le journal des changements ;
   - `etat.json`, qui porte la date, la version de la méthode et les sommes de contrôle.

   **Ce que la partie B du chantier 2 a fixé** (20/11/2026, `pipeline/publication.ts`) :
   - `noms/<aa>/<bb>.json` et `domaines/<aa>/<bb>.json` : le seau d'un enregistrement est fait des quatre premiers chiffres hexadécimaux du SHA-256 de son nom, si bien qu'il ne change jamais de fichier ; 256 seaux au plus par dossier, avec les sommes de contrôle de chaque dossier (`sommes.json`) ; un seau de plus de 8 Ko est découpé en parties numérotées (`<bb>.json`, `<bb>.1.json`…), de 8 Ko au plus chacune, la première disant combien il y en a (`parties`) ; un enregistrement pèse 3 Ko au plus (`borner.ts`), et un enregistrement qui ne passe pas son schéma est publié réduit (`reduit`), compté dans `etat.json`, sans bloquer les autres ;
   - des valeurs stables et triées, écrites en JSON déterministe : ni heure ni TTL par nom (**écart à EX-02** : l'heure est dans `etat.json`, les TTL et les adresses exactes dans l'archive mensuelle), et, pour une adresse, son AS et sa plage d'IPtoASN, jamais l'adresse exacte (celles des CDN tournent chaque jour) ni le préfixe de RIS (source « en contrôle seulement ») ;
   - les index : par AS, par exploitant (avec la liste des domaines de chacun), par pays, par organisme et par ministère (Référentiel de la DILA) ; les territoires viendront en C.6 ;
   - les clés en français, comme le code (`"statut": "preparation"`, B.6) ; les noms anglais de D5 et F.1 viendront avec les fichiers ouverts de la partie F ;
   - l'hystérésis porte sur tout le contenu d'un enregistrement : il ne change que si deux collectes de suite donnent le même nouveau contenu ; le journal ne garde que les changements d'hébergement (adresses, serveurs de noms, messagerie), jamais un passage par un échec ;
   - les observations brutes de la veille (et ses fichiers sources) restent dans le cache des Actions, jamais publiées : elles servent au reclassement de la veille avec les règles du jour (B.7 bis) et au disjoncteur.
   - les règles (`etat.json`, `versions.regles`) comptent les listes, les référentiels, la méthode, la version des schémas et du classement, et la date de la copie d'IPtoASN : la veille est classée avec la copie du jour, si bien qu'une nouvelle copie est un changement de règles, jamais un déménagement ;
   - une mesure fiable arrêtée par le seul disjoncteur, ou par la seule hausse des pannes confirmées (plus de 2 points sur la veille), devient la veille du lendemain, avec sa part de pannes : un vrai changement est publié s'il est revu le lendemain (sinon ces garde-fous resteraient rouges pour toujours) ; la collecte de 09:47 ne refait pas un jour dont la mesure est ainsi gardée, ni, à moins de 150 minutes d'un début, un jour dont la mesure a seulement commencé (le témoin « mesure commencée », gardé dans le cache d'Actions avant la première question ; depuis le 03/12/2026, un jour dont la mesure a été arrêtée par un garde-fou ou coupée se mesure de nouveau, trois départs au plus : § 15, chantier 4) ;
   - la publication refuse un jour qui n'est pas plus récent que le jour publié (une relance tardive ne republie jamais un jour ancien, ni deux fois le même jour) ; la tâche « jour » s'arrête en rouge, avec une issue, quand l'API de GitHub ne répond pas, au lieu de croire le jour à faire ; la collecte prend la date de cette tâche, jamais celle de l'horloge ;
   - l'archive mensuelle ne donne les adresses exactes du jour qu'aux fiches qu'elles confirment (même état, même chaîne de CNAME, chaque adresse dans une plage de la fiche) : une fiche retenue par l'hystérésis n'en reçoit pas (`pipeline/archive.ts`) ;
   - une fiche qui ne peut pas être construite (une erreur, ou une valeur que son schéma refuse) est publiée réduite à son identité (`reduit`), jamais comparée, et ne remplace jamais une fiche déjà publiée ; au-delà de 0,1 % de fiches réduites, rien n'est publié ;
   - un fichier téléchargé mal formé (une page d'erreur servie avec le code 200, un fichier coupé) compte comme un téléchargement manqué : la copie de la veille sert ;
   - quand rien n'est publié, l'exécution finit en rouge, à côté de l'issue « Collecte bloquée ».
3. **Lecture.** Le serveur du site lit ces fichiers publics, par `https://raw.githubusercontent.com/<compte>/sovermap/donnees/…`, sans clé :
   - mise en cache côté serveur (§ 11) ;
   - pages servies par le CDN de Vercel ;
   - aucun redéploiement : le site découvre la nouvelle date dans `etat.json` au plus tard une vingtaine de minutes après la publication (depuis le 04/12/2026 ; avant : une heure, et un jour et sept jours de plus pour une page en cache) ;
   - le nom du compte vient d'une variable de configuration, jamais écrite en dur dans le code.

   **Ce que la partie B du chantier 2 a fixé** (21/11/2026, `lib/donnees/lecture.ts`) :
   - deux caches, qui ne gardent que ce qui a été bien lu : le cache de données de Next (`unstable_cache` : sur Vercel, partagé par les fonctions et gardé d'un déploiement à l'autre), où `etat.json` est relu sur GitHub au plus toutes les cinq minutes (une fois par heure avant le 04/12/2026), et chaque autre fichier une fois par somme de contrôle ; devant lui, une copie dans la mémoire de la fonction (2 000 fichiers au plus), pour qu'une page ne relise pas le cache partagé à chaque requête (quotas, § 11) ;
   - quand une relecture échoue, Next garde l'entrée périmée : l'état servi est le dernier bien lu, avec sa date (le jour de la collecte, dans `etat.json`), et jamais un jour plus ancien que celui déjà servi (une copie périmée de raw.githubusercontent.com) ;
   - l'état de chaque jour est aussi gardé dans le cache partagé, sous sa date, par la première fonction qui le voit (depuis sa mémoire, sans relire GitHub). Un fichier du jour qui ne peut pas être lu cède la place à sa version de la veille, avec son jour, lue dans les caches seulement (GitHub n'a que celle du jour), même dans une fonction qui vient de démarrer, si cette version y est déjà ; la veille est le jour d'avant quand `etat.json` compte au moins deux jours publiés de suite, sinon le dernier état que la fonction a en mémoire. La garantie vaut par fichier, pas par nom : un fichier que l'état du jour ne publie plus n'est jamais servi depuis la veille ; mais quand l'état du jour ne peut pas être lu jusqu'au fichier (le `sommes.json` de son dossier, ou le fichier lui-même), la veille est servie telle qu'elle était, avec sa date, si bien qu'un nom sorti de la liste ce jour-là peut y figurer encore, daté de la veille ; l'état de la veille, une fois lu, reste dans la mémoire de la fonction ;
   - après un échec, GitHub est laissé tranquille une minute, par fonction : tout entier après un 429, un 5xx ou une erreur du réseau ; ce seul fichier après un fichier illisible, absent ou d'une autre somme ; une lecture en cours sert à toutes les requêtes qui l'attendent ;
   - chaque fichier est vérifié contre sa somme (celles des dossiers et des fichiers de tête dans `etat.json`, celles des fragments dans le `sommes.json` de leur dossier) : un fichier qui ne correspond pas, comme une copie périmée juste après une publication, n'est jamais gardé ;
   - chaque lecture en échec (429, 5xx, erreur du réseau, fichier illisible, somme différente) s'écrit dans les journaux du serveur, avec le chemin et le code, rien d'autre ;
   - porte fermée, aucune lecture : le module le vérifie avant toute lecture ; l'agent utilisateur est celui de la collecte (`Sovermap-bot/<version>`) ;
   - pour la partie D : une page sans données (« indisponible ») ne se met jamais en cache (sinon le CDN la garderait un jour entier) ; la page Qualité dit le jour de l'état servi ; l'ISR d'une page s'ajoute à l'heure de la copie en mémoire (jusqu'à 2 h pour voir une nouvelle date) : régler les deux ensemble pour tenir « au plus tard une heure » (§ 4.3), par exemple 30 minutes chacune ;
   - à mesurer en T4, avec les 429 : le coût du cache de Next sur la page Usage de Vercel (`etat.json` pesait 56 Ko dans l'essai, soit 7 unités de 8 Ko par lecture du cache partagé, au plus toutes les cinq minutes et par fonction depuis le 04/12/2026 (une fois par heure avant), plus une lecture de l'état du jour par fonction et par jour).

   **Risque de lecture**, ajouté le 19/11/2026 :
   - le journal des modifications de GitHub du 08/05/2025 annonce des limites pour les accès sans authentification, dont « downloading files from raw.githubusercontent.com » ; leur valeur n'est pas publiée ;
   - sans l'option payante « Static IPs », les fonctions de Vercel sortent par des adresses IP dynamiques, partagées avec d'autres clients. Une limite par adresse peut donc être atteinte par d'autres.

   **Parade, construite en T2 et mesurée au plus tard en T4** :
   - **un cache long côté serveur.** Les données ne changent qu'une fois par jour : on ne relit `etat.json` que toutes les cinq minutes (une fois par heure avant le 04/12/2026), et les fragments seulement quand leur somme de contrôle a changé ;
   - **les données de la veille servies en cas d'échec**, avec leur date affichée. Un échec de lecture ne casse jamais une page ;
   - ~~un canal de secours sans clé : le même état publié en Release, lu seulement si raw.githubusercontent.com répond 429 ou 5xx~~. **Abandonné le 21/11/2026** (décision du propriétaire, point 03 du chantier 2) : le `robots.txt` de github.com ferme aux robots tout téléchargement de Release (`Disallow: /*/*/download/*`, pour tout agent, lu le 20/11/2026), et l'API de GitHub, sans jeton, ne permet que 60 requêtes par heure et par adresse IP, partagées avec les autres sites de Vercel. **Le site ne lit pas le canal de secours** ; la Release `donnees-courant` reste, remplacée chaque jour, pour les personnes (page Données, F.1). Le secours du site est l'état de la veille gardé en cache, avec sa date affichée ;
   - **la mesure en T4** : le nombre de réponses 429 ou 5xx sur 30 jours, à publier dans `journal-design.md`. Au-delà de 1 % de lectures en échec, une autre architecture de lecture est décidée.
4. **Archives.** Le premier de chaque mois, une Release `donnees-AAAA-MM` reçoit l'état complet (CSV et JSON compressés).
   - Une Release accepte 1 000 fichiers de moins de 2 Gio chacun, sans limite de taille totale ni de bande passante (docs.github.com, « About releases », lu le 18/11/2026).

## 5. Durée d'une collecte complète

**Mesuré au jour 1 (21/11/2026, B.11)** :
- 101 827 noms mesurés (la quatrième règle en écarte 3 901), 41 720 domaines. Première passe finie à 151 min ; une reprise (1 133 noms, après 10 min d'attente), la seconde abandonnée par l'heure limite ; mesure et reprises finies à 173 min ; contrôle des hôtes de l'État (2 053 hôtes, lancé après la première passe) fini à 185 min ; confirmation des 284 domaines en échec à 188 min (256 pannes confirmées) : **189 min en tout**, au-delà de la cible de 3 h.
- **Le goulot** : la politesse envers les serveurs des domaines de premier niveau (6 ouvertures par seconde par registre, et non 8 comme dans le calcul ci-dessous) : 41 720 ouvertures prennent au moins 116 min. Découper la collecte en tâches parallèles (B.8) n'y ferait rien gagner, puisque ces serveurs sont partagés : chaque tâche devrait se partager le même rythme.
- **Le remède** (21/11/2026) : le contrôle des hôtes de l'État part dès qu'un domaine de l'État est mesuré, pendant la première passe, au même rythme de Quad9 (2 questions par seconde, partagées avec le contrôle du plan, qui finit vers 102 min). La queue de 34 min disparaît : durée attendue, environ 177 min. La marge reste mince ; si une collecte dépasse encore 3 h, l'heure limite des reprises se revoit, jamais la politesse.

**Mesuré aux jours 2 à 5 (22 au 25/11/2026)** : 219, 215, 252 et 257 min, toujours au-delà de 3 h (jour 5 : 101 981 noms, 41 785 domaines). La cause n'a pas été mesurée en détail ; le remède du jour 1 n'a pas suffi.

**Le découpage (B.8, PR n° 27, 25/11/2026)** : la collecte se fait en deux moitiés qui se suivent dans une même exécution, jamais en parallèle (la politesse reste celle d'une seule collecte), puis l'assemblage du jour ; chaque tâche reste sous 3 h (180 min par moitié, 30 pour l'assemblage) ; les moitiés passent par le cache d'Actions, jamais par un fichier joint. L'essai de sa PR (7 610 noms) : 13 min, puis 10 min, puis 51 s. Le premier jour découpé (26/11/2026) donnera la durée d'une moitié sur toute la liste.

**Recalculé le 20/11/2026 (chantier 2, partie B), avec la messagerie (C2-1)** :
- **Noms mesurés** : 105 728 (les deux listes réunies, 122 209 noms distincts, moins 30 157 noms internes ou techniques, plus les sites du Référentiel de la DILA et 507 noms web ajoutés), dans **41 720 unités** (domaines enregistrés, ou noms d'une plateforme tierce), dont 1 903 dans le périmètre « État ».
- **Requêtes au résolveur** : A et AAAA par nom (≈ 212 000) ; NS, SOA, DS, CAA, MX et TXT par domaine (≈ 250 000) ; A et AAAA de chaque serveur de noms et de messagerie, une fois par hôte (**hypothèse** : 15 000 hôtes, ≈ 30 000) ; les recherches SPF, 10 au plus par domaine (**hypothèse** : ≈ 20 000). Total : **≈ 510 000 requêtes**.
- **Contrôle à Quad9** (2 par seconde, en parallèle) : nom web et MX des 1 903 domaines « État », nom web de 3 % des autres, témoins, puis adresses des serveurs de noms et de messagerie de l'État : **≈ 10 000 requêtes**, soit environ 1 h 20 de temps propre, dont 15 à 20 min après la mesure.
- **Débit** : 25 noms par seconde, et 8 domaines ouverts par seconde au plus (une seule demande de délégation par domaine nouveau aux serveurs d'un domaine de premier niveau) ; 2 questions simultanées par zone ; pendant la première passe, 8 questions au plus en attente de réponse parmi celles qui passent par les serveurs d'un même registre (depuis le 22/11/2026). Les ouvertures de domaines fixent le rythme : 41 720 ÷ 8 ≈ 1 h 27.
- **Durée attendue** : environ 1 h 30 pour la première passe, 2 h avec les deux reprises (10 min d'attente chacune) et le contrôle des hôtes de l'État : **sous les 3 h** (CS-05). La première collecte complète le mesurera (B.11).

Calcul d'origine (19/11/2026, sans la messagerie) :

- **Noms à mesurer** : environ 96 000.
  - Ce sont les 90 803 noms publics de la liste, une fois écartés les noms internes ou techniques (`docs/methode.md` § 3).
  - S'y ajoutent les compléments des sources de l'État. **Hypothèse** : 6 %.
- **Requêtes par nom** : A, AAAA, et la chaîne CNAME qui vient avec. NS, SOA et DS ne se demandent qu'une fois par zone (environ 34 000 zones). Pas de MX en V1 (D3).
  - Total : 2 × 96 000 + 3 × 34 000 ≈ 294 000 requêtes au résolveur.
- **Contrôle** (§ 9) : environ 6 000 requêtes de plus, à Quad9.
- **Débit poli** :
  - 25 noms par seconde au plus, toutes requêtes comprises, soit environ 75 à 100 requêtes par seconde au résolveur ;
  - et 10 requêtes par seconde au plus vers un même serveur faisant autorité.
- **Durée** : 96 000 ÷ 25 ≈ 3 840 s, soit environ **1 h 05**. Avec les nouvelles tentatives (2 au plus, espacées de 10 min), le contrôle et le rattachement aux tables (local, quelques minutes) : **moins de 2 h**.
- **Marge** : la limite d'une tâche est de **6 h** (docs.github.com, lu le 18/11/2026). L'objectif est moins de 3 h (critère CS-05). Si la liste grossit, la collecte se découpe en 2 à 4 tâches d'une même exécution (une matrice accepte 256 tâches).

## 6. Tâche planifiée retardée ou sautée : le contrôle de fraîcheur

- La documentation de GitHub prévient : une tâche planifiée peut être retardée, et en cas de forte charge, « some queued jobs may be dropped » (lu le 18/11/2026).
- **Parades** :
  1. **Deux déclenchements** : 03:17 UTC, puis 09:47 UTC. Le second ne fait rien si le jour est publié, ni dans les 150 minutes d'un début ; il mesure de nouveau si le départ d'avant n'a rien publié (le témoin « mesure commencée », depuis le 22/11/2026 ; trois départs par jour au plus, depuis le 03/12/2026 : décision du chantier 4, § 15).
  2. **Contrôle de fraîcheur dans le site.** Si `etat.json` a plus de 36 h :
     - chaque page affiche bien en vue la date de la dernière collecte et la mention « données en retard » ;
     - la page d'état passe au rouge.
     Ce contrôle ne dépend pas de GitHub Actions : il reste visible même si toutes les tâches planifiées sont désactivées.
  3. **Contrôle de fraîcheur dans GitHub**, une tâche planifiée toutes les 6 h :
     - si la dernière collecte a plus de 36 h, elle ouvre une issue « Collecte en retard », ou la commente si elle est déjà ouverte ;
     - GitHub envoie alors un e-mail au propriétaire.
  4. **Échec d'une collecte** : la tâche échoue en rouge, et GitHub envoie son e-mail habituel d'échec.

## 7. La règle des 60 jours

- **Le texte** : « In a public repository, scheduled workflows are automatically disabled when no repository activity has occurred in 60 days. » (docs.github.com, « Events that trigger workflows », lu le 18/11/2026). L'« activité » n'y est pas définie.
- **Parades** :
  1. La collecte pousse chaque jour un commit sur la branche `donnees`. Le dépôt a donc une activité quotidienne (**hypothèse** : un envoi sur une branche compte comme activité).
  2. Dependabot ouvre des PR chaque semaine. Les PR fusionnées par le propriétaire sont aussi de l'activité.
  3. Le contrôle de fraîcheur du site (§ 6, point 2) rend visible toute désactivation sous 36 h.
  4. **Geste de secours**, écrit dans le README : Claude Code, agissant en robot, rallume le workflow (`ghs workflow enable …`) ; jamais un clic d'un compte personnel dans les Actions (C3-1, § 15).
- **Limite connue** : un workflow désactivé ne peut pas se réactiver lui-même. L'API `PUT …/actions/workflows/{id}/enable` existe, mais la documentation ne dit pas que le `GITHUB_TOKEN` peut l'appeler (lu le 18/11/2026).

## 8. Requêtes par jour et par source

Principe :
- les **fichiers en masse** font le quotidien, par une recherche locale, sans requête par adresse ;
- les **API** ne servent qu'aux contrôles, une requête à la fois, avec au moins une seconde entre deux requêtes vers un même hôte ;
- le robots.txt de chaque hôte est lu avant tout (`docs/sources.md`).

| Source | Usage | Requêtes | Volume | Limite documentée (lue le 18/11/2026) |
|---|---|---|---|---|
| Serveurs DNS qui font autorité, par notre résolveur local | Mesure (§ 5), messagerie comprise | ≈ 510 000 par jour au résolveur (recalcul du 20/11/2026) ; mesuré aux jours 1 à 5 : de 502 711 à 537 071 questions du résolveur par jour, réparties sur des milliers de serveurs | — | Plafond que nous fixons : 10 requêtes par seconde par serveur, réglé à la source (6 zones nouvelles par seconde au plus vers les serveurs d'un même registre ; 5 questions par seconde au plus vers chaque serveur de noms, toutes zones comprises) et mesuré chaque jour sur les journaux du résolveur (`etat.json`, `qualite.debitMaxParServeur` : part des secondes au-delà de 10 et maximum) ; tolérance : 0,1 % des secondes, jamais plus de 15 (point 04) ; elle juge l'essai d'une nouvelle version, et la collecte du jour publie ses dépassements, rafales DNSKEY du résolveur comprises (réponse du propriétaire au point 17, § 6.1 ; piège 74) ; mesure domaine par domaine, les plus grands d'abord ; 8 domaines nouveaux par seconde au plus |
| Quad9 | Contrôle : nom web et MX de tous les domaines du périmètre « État », 3 % des autres, les témoins, et les hôtes des serveurs de noms et de messagerie de l'État | ≈ 10 000 par jour, à 2 par seconde | — | Pas de plafond chiffré ; contact demandé avant un « large-scale DNS traffic » |
| Cloudflare 1.1.1.1 | Contrôle (témoins) | ≈ 100 par jour | — | Aucune limite publiée |
| IPtoASN | IP → AS | 1 copie manuelle (relevé du 20/11/2026, renouvelé tous les 80 jours : décision du point 02, ses fichiers étant fermés aux robots) | 10,9 Mo | Aucune ; fichiers faits pour cet usage |
| RIS (riswhoisdump IPv4 et IPv6) | Confirmation de l'AS | 2 fichiers par départ du jour (trois départs au plus depuis le 03/12/2026) | 7 Mo | Aucune écrite |
| Fichiers de délégation des 5 registres | Pays d'enregistrement | 5 fichiers par départ du jour (trois au plus) | 46 Mo | Aucune écrite |
| Fichiers « split » du RIPE | AS → organisation | 2 fichiers par semaine | 14,4 Mo | « insubstantial part » seulement (art. 4.5) |
| Listes des CDN (Cloudflare, CloudFront, Fastly ; Azure chaque semaine) | Indicateur CDN | 4 par départ du jour (trois au plus), plus 2 par semaine | 2,8 Mo par jour | Aucune écrite. Partie B : Cloudflare (2 fichiers) et Fastly ; CloudFront et Azure avec C.3 |
| Team Cymru (DNS) | Troisième avis sur l'AS, par l'outil de contre-vérification (C.9), lancé à la main, jamais par la collecte | ≤ 100 par passage | — | Interface DNS conseillée pour un usage régulier |
| RIPEstat | Contrôles | aucune aujourd'hui (aucune adresse dans le code) | — | Inscription au-delà de 1 000 par jour ; 8 requêtes simultanées par IP |
| RDAP des registres | Titulaire d'un nouvel AS | aucune depuis le 21/11/2026 (aucune preuve ne vient plus du RDAP, C.1) | — | Usage raisonnable ; 3 connexions simultanées (RIPE) |
| Référentiel de la DILA | Organismes de l'État | 1 fichier par départ du jour ouvré (trois au plus) | 3,2 Mo | Aucune annoncée |
| API tabulaire de data.gouv.fr (SIG, MESR, PLF, BANATIC) | Organismes et sites | ≈ 40 par semaine | < 1 Mo | Aucune annoncée |
| GLEIF | Maison mère | quelques dizaines par mois (mise à jour des tables) | — | 60 requêtes par minute |
| API Recherche d'entreprises | Siège, nature juridique | quelques dizaines par mois | — | 7 requêtes par seconde par IP ; 30 par seconde par ASN |

**Total quotidien** (estimation du 20/11/2026) : environ 12 fichiers (70 Mo) et 400 requêtes de contrôle, plus la mesure DNS elle-même ; moins aujourd'hui, IPtoASN étant copié à la main et RIPEstat, les RDAP et Team Cymru hors de la collecte.

**Ce qui reste manuel** :
- la liste SecNumCloud de l'ANSSI, relevée à la main chaque mois et datée ;
- la vérification des maisons mères dans les rapports annuels ;
- la lecture de Wikidata en cas de doute.

## 9. Le résolveur DNS, sans miroir apt

**Contraintes** (cahier §4.3, brief) :
- un résolveur récursif local qui valide DNSSEC, indépendant des grands résolveurs ;
- un résolveur public de contrôle ;
- aucun `apt-get install` ;
- un débit poli.

**Ce que contient le runner `ubuntu-24.04`** (image 20261111.370.1, dépôt actions/runner-images, lu le 18/11/2026) :
- présents : Docker 28.0.4, Node.js 22 et 24, Python 3.12, et `dig` (paquet dnsutils) ;
- absents : tout résolveur récursif (ni unbound, ni knot).
- L'étiquette `ubuntu-latest` passe à Ubuntu 26.04 en novembre 2026 : on épingle donc `ubuntu-24.04`.

**Options relevées** :

| Option | Pour | Contre | Verdict |
|---|---|---|---|
| **Knot Resolver**, image Docker officielle de CZ.NIC (Tchéquie), épinglée par empreinte | Image officielle : « Knot Resolver official Docker image can be found at Docker Hub » (knot-resolver.cz). Reconstruite chaque semaine (étiquettes datées, la dernière du 17/11/2026). Validation DNSSEC par défaut depuis la version 4. Indépendante des grands résolveurs. | Docker Hub limite les téléchargements anonymes à « 100 per IPv4 address or IPv6 /64 subnet » par 6 h (docs.docker.com, lu le 18/11/2026), et les runners partagent des adresses. L'empreinte épinglée vieillit chaque semaine. | **Retenue** |
| Unbound (NLnet Labs) | Résolveur de référence | Aucune image Docker officielle (espace Docker Hub de NLnet Labs lu le 18/11/2026). Les images tierces sont une chaîne d'approvisionnement non maîtrisée. Compiler sur le runner est fragile sans apt. | Écartée |
| Résolveur par défaut du runner (Azure ou AWS) | Déjà là | Pas indépendant. Validation DNSSEC non documentée. Azure plafonne à 1 000 requêtes par seconde par machine. | Témoin de repli seulement |
| Résolveurs publics seuls | Simple | Pas conforme au cahier. Leurs conditions limitent l'usage en masse (ci-dessous). | Repli d'urgence seulement, étiqueté comme tel |

**Résolveurs publics : leurs conditions** (pages lues le 18/11/2026) :
- **DNS4EU** (Whalebone, Tchéquie) : réservé à un usage « strictly for their use in a personal capacity » ; « not eligible for enterprises ». Les blocages ordonnés par un juge s'appliquent à toutes ses variantes. **Exclu** : il a seulement servi à quelques dizaines de requêtes d'essai le 18/11/2026.
- **Quad9** (fondation suisse) : gratuit pour tous, mais les grands volumes doivent les contacter d'abord (« before sending large-scale DNS traffic »). L'adresse 9.9.9.9 filtre aussi les domaines malveillants : un NXDOMAIN de Quad9 n'est jamais lu comme « pas de site ».
- **Cloudflare 1.1.1.1** (États-Unis) : valide DNSSEC, n'envoie pas l'ECS, n'affiche aucune limite chiffrée.
- **Google Public DNS** (États-Unis) : limite par adresse IP. Son API JSON accepte un sous-réseau `edns_client_subnet` explicite : il faut toujours en passer un, sinon une partie de l'adresse de l'appelant est transmise.
- **FDN** (association française) : joignable de l'extérieur en DoT ou DoH seulement depuis mars 2025, après une attaque.

**Architecture retenue (V1)** :
1. **Démarrage** : la tâche de collecte lance `cznic/knot-resolver@sha256:<empreinte>` en réseau hôte, sur un port local.
   - L'image est gardée dans le cache des Actions (10 Go par dépôt, évincée après 7 jours sans accès) : un seul téléchargement par semaine.
   - Docker Hub n'est consulté que si le cache manque, avec de nouvelles tentatives espacées.
2. **Interrogation** : le pipeline interroge ce résolveur avec une bibliothèque DNS bas niveau, pour lire les noms propriétaires (pièges connus, 6), le drapeau AD et le code de réponse.
3. **Contrôle**, d'un faible volume (correction de l'ARRÊT 1, 19/11/2026) :
   - chaque jour, Quad9 reçoit à nouveau, par leur nom web (A et AAAA) :
     - **tous les domaines du périmètre « État »**, environ 1 900 ;
     - 3 % des autres domaines, tirés au hasard, environ 960 ;
     - et les témoins.
   - Cela fait environ 2 900 domaines, soit **environ 6 000 requêtes par jour**, en moyenne 0,07 par seconde. Le chiffre-titre peut ainsi être « confirmé » pour chacun de ses domaines (`docs/methode.md` § 5) ;
   - les témoins sont aussi reposés à Cloudflare ;
   - les écarts sont consignés.
4. **Politesse** :
   - les noms sont mélangés au hasard, pour ne jamais enchaîner les noms d'une même zone ;
   - 25 noms par seconde au plus ;
   - au plus 2 requêtes simultanées par zone ;
   - un plafond de 10 requêtes par seconde par serveur faisant autorité, mesuré en T2 sur les journaux du résolveur.
   La plus grosse zone de la liste (4 788 noms) reçoit ainsi environ 1 nom par seconde.
5. **Point de mesure** :
   - Les runners tournent chez AWS ou Azure, sans région documentée (docs.github.com, lu le 18/11/2026). Une réponse communautaire de 2021 et un incident de mai 2026 les placent aux États-Unis.
   - Chaque observation porte donc l'étiquette « mesuré depuis un runner GitHub (États-Unis probable) ». La méthode affiche : « Mesures prises depuis des serveurs probablement situés aux États-Unis ; une adresse servie peut différer pour un visiteur en France. »
   - Le classement d'un site derrière un CDN repose sur le CDN (CNAME ou AS), que le point de mesure ne change pas.
6. **Pilote** (T2) : sur les domaines derrière un CDN, mesurer avec 2 ou 3 sous-réseaux ECS explicites (France, États-Unis) par l'API JSON de Google. On obtient ainsi la part de domaines dont la **société** change selon le point de mesure. Si elle dépasse 1 %, on ajoute une architecture de contrôle européenne (décision chiffrée en T2). Outil du 23/11/2026 : `scripts/pilote-ecs.ts` et son workflow `pilote-ecs.yml` (à la main, une seule fois, sur les runners, dans un créneau libre de toute collecte ; `90.0.0.0/24` pour la France, `24.0.0.0/24` pour les États-Unis ; 300 domaines au plus, tirés au hasard ; une question par seconde ; la société classée par la méthode elle-même ; seuil jugé sur les comptes exacts, « non déterminé » sous 100 domaines comparés ; fiche 15). **Résultat du 23/11/2026** (exécution 45137613316, 08:18–08:30 UTC) : 300 domaines comparés sur 300, 600 questions, aucune sans réponse ; **0 change de société** (seuil tenu ; borne haute à 95 % : environ 1 %) ; 237 réponses dépendent du sous-réseau (portée ECS positive) ; 287 domaines chez Cloudflare (adresses identiques partout), 3 seulement aux adresses différentes. Décision : pas d'architecture de contrôle européenne. Effet de bord : 3 domaines servis par AS209242 (Cloudflare London, LLC), inconnu des référentiels, ajouté à la 0.4.

## 10. Où vivent les données, et la taille du dépôt dans un an

- **Branche `donnees`** :
  - l'état courant (environ 110 000 fiches de 300 octets, soit environ 33 Mo non compressés), fragmenté en fichiers de 8 Ko au plus ;
  - le journal des changements.
  Git ne stocke que ce qui change. **Hypothèse** : 1 % des fiches change chaque jour, soit environ 330 Ko de lignes par jour avant compression, et 20 à 40 Mo par an dans l'historique.
- **Mesuré au jour 1 (21/11/2026)** : l'état initial pèse 117 Mo bruts et **25,1 Mo compressés** dans Git (82 876 fichiers : environ 52 000 fragments de noms et 31 000 de domaines, 31 index ; le plus gros fichier, `index/organismes.json`, fait 1,5 Mo), soit plus que l'hypothèse ci-dessus (des fiches plus riches que 300 octets, et l'index des organismes). La croissance par jour se mesure à partir du jour 2 : pour tenir la cible de moins de 200 Mo dans un an (ci-dessous), elle doit rester sous 0,5 Mo compressé par jour en moyenne (25 Mo d'état initial, puis 365 jours). La Release `donnees-courant` (14,3 Mo compressés) est remplacée chaque jour.
- **Mesuré du jour 2 au jour 5 (22 au 25/11/2026)** : 6,4 Mo compressés du jour 2 au jour 3 ; 10,99 Mo du jour 3 au jour 4 (règles nouvelles : 28 069 fichiers changés) ; **3,18 Mo** du jour 4 au jour 5, le premier jour sans changement de règles (1 649 fichiers changés), soit environ 1,2 Go par an : plus de six fois la cible de 0,5 Mo par jour. Cause première : le contrôle tiré au hasard (son résultat n'est dans une fiche que le jour de son tirage, et le niveau et les exploitants changent avec lui) : environ 76 % des fragments de fiches changés (247 sur un échantillon de 323 ; 1 291 fragments changés, sommes de contrôle exclues). B.6 (PR n° 27, méthode 0.3.2) garde l'accord d'un contrôle d'un jour à l'autre ; la croissance du premier jour ordinaire après sa fusion (le jour 7, 27/11/2026) dira si la cible tient. Le dépôt sur GitHub : 36 729 Ko le 23/11/2026, 49 237 Ko le 25/11/2026.
- **Releases mensuelles** : 12 par an, d'environ 5 à 10 Mo compressés chacune. Elles ne comptent pas dans la taille du dépôt Git.
- **Code** : moins de 50 Mo, polices comprises.
- **Taille du dépôt dans un an** : moins de 200 Mo. La documentation recommande « ideally less than 1 GB, and less than 5 GB is strongly recommended » (docs.github.com, lu le 18/11/2026).
- **Garde-fous** :
  - aucun fichier au-dessus de 50 Mio (seuil d'avertissement ; blocage à 100 Mio) ;
  - au plus 3 000 entrées par dossier (limite recommandée de « Directory width ») ;
  - au plus 6 envois par minute (recommandation de GitHub).
- **Règles respectées** : aucun commit sur `main`. La branche `donnees` n'est pas protégée par l'ensemble de règles de `main`. Depuis le 21/11/2026, un ensemble de règles à elle interdit sa suppression et tout push forcé, sans exception (n° 27811110). La règle « seul le robot des Actions y écrit » se pose sous surveillance d'une publication (une erreur ferait manquer un jour) ; si une règle fait lancer CodeQL sur `donnees`, elle est retirée et l'écart noté ici (B.6). **Écart (23/11/2026)** : GitHub refuse cette exception pour un dépôt personnel (« Actor GitHub Actions integration must be part of the ruleset source or owner organization », HTTP 422) ; rien n'a été créé, et la solution la plus simple reste seule : ni suppression ni push forcé (vérifiée par les publications des jours 2 et 3, sans aucune exécution d'Actions lancée sur `donnees`). À revoir si le dépôt passe dans une organisation (chantier 3).

## 11. Quotas de Vercel Hobby

Les quotas sont mensuels et communs à toute l'équipe Hobby, que Sovermap partage avec un autre projet du propriétaire.

**Relevé du propriétaire sur 30 jours, au 18/11/2026** (rapport d'inventaire) :
- 285 000 requêtes CDN ;
- 1 h 02 de CPU actif ;
- 121 000 invocations ;
- 6,41 Go de Fast Data Transfer et 1,02 Go de Fast Origin Transfer ;
- 15 000 lectures ISR et 0 écriture.

**Cible** : moins de 50 % de ce qui reste, passage des robots compris.

| Quota (Hobby) | Limite | Autre projet | Reste | Cible Sovermap | Estimation Sovermap (hypothèses § 3) |
|---|---|---|---|---|---|
| CDN Requests | 1 000 000 | 285 000 | 715 000 | ≤ 357 000 | ≈ 230 000 (visites 130 000 + robots 100 000) |
| Function Invocations | 1 000 000 | 121 000 | 879 000 | ≤ 439 000 | ≈ 115 000 (fiches hors cache 100 000 + agrégats et pages d'état) |
| Active CPU | 4 h | 1 h 02 | 2 h 58 | ≤ 1 h 29 | ≈ 58 min (115 000 × 30 ms) |
| Fast Data Transfer | 100 Go | 6,41 Go | 93,6 Go | ≤ 46,8 Go | ≈ 12 Go |
| Fast Origin Transfer | 10 Go | 1,02 Go | 8,98 Go | ≤ 4,49 Go | ≈ 4,0 Go (115 000 × 35 Ko) : **le quota le plus tendu** |
| ISR Writes (unités de 8 Ko) | 200 000 | 0 | 200 000 | ≤ 100 000 | ≈ 60 000 (400 pages agrégées × 5 unités × 30 jours), et au plus 60 000 de plus depuis le 04/12/2026 (`etat.json` relu toutes les cinq minutes : 288 × 7 unités × 30 jours, si la page était visitée toute la nuit) : à relire sur la page Usage |
| ISR Reads (unités de 8 Ko) | 1 000 000 | 15 000 | 985 000 | ≤ 492 000 | ≈ 60 000 |
| Provisioned Memory | 360 Go-h | 3,6 Go-h | 356 Go-h | ≤ 178 Go-h | ≈ 30 Go-h (115 000 invocations × 1 s × 1 Go au plus, en comptant large) |
| Déploiements par jour | 100 | — | — | ≤ 10 | Quelques-uns (fusions) ; depuis le 20/11/2026, aucune préversion automatique pour les branches `feat/c2-*` (`vercel.json`) : préversions à la demande (`scripts/entretien/preversion.mjs`, la CLI vérifiée ; jamais `npx vercel` ni `--prod`) |
| Durée d'un build | 45 min par build ; 1 build à la fois | — | — | ≤ 10 min | ≈ 3 min (**hypothèse** : fiches et agrégats rendus à la demande, donc rien de lourd au build) |

Sources :
- vercel.com/docs/plans/hobby et vercel.com/pricing (ISR), lus le 18/11/2026 ;
- l'ISR se compte en unités de 8 Ko : « One write unit equals 8 KB of data written to the ISR cache » ;
- aucune écriture n'est comptée si la page régénérée n'a pas changé (vercel.com/docs/incremental-static-regeneration/limits-and-pricing, lu le 18/11/2026).

**Ce que cela impose** :
- **Fiches** : rendues à la demande, avec `Vercel-CDN-Cache-Control: max-age=600, stale-while-revalidate=600` depuis le 04/12/2026 (`s-maxage=86400, stale-while-revalidate=604800` avant : la date de la collecte restait jusqu'à huit jours). Une fiche servie depuis le cache du CDN ne coûte ni invocation ni ISR.
- **Pages agrégées** (environ 400 : accueil, ministères, sociétés, pays) : ISR avec `revalidate` d'une heure. Elles ne s'écrivent qu'une fois par jour, quand les données changent.
- **Données lues par le serveur** :
  - un cache en mémoire dans la fonction, et des fragments de 8 Ko au plus, soit une unité par lecture si le cache de données de Vercel sert ;
  - le cache de `fetch` est partagé par les deux projets de l'équipe, et limité à 2 Mo par entrée (vercel.com/docs/runtime-cache, lu le 18/11/2026) ; précisé le 29/11/2026 (audit G.9, même page) : sur Hobby, une seule réserve pour toute l'équipe, mais chaque entrée est rangée sous son propriétaire, son projet, son environnement et sa clé : un projet ne lit jamais celles de l'autre ; une purge (`vercel cache purge`) viderait aussi celles de l'autre projet : jamais de purge.
- **Robots** :
  - jusqu'à l'ouverture, `robots.txt` interdit tout ;
  - à l'ouverture, le sitemap ne liste que les pages agrégées et les domaines du périmètre « État » ;
  - les robots d'IA sont réglés par la décision C3-2 (les robots d'entraînement écartés des radiographies, `docs/referencement.md` § 6).
- **Préfetch** : aucun préchargement automatique des liens de listes (`prefetch={false}`). Sans cela, une liste de 50 fiches coûterait 50 requêtes.
- **Surveillance** : la page Usage de Vercel est relevée chaque semaine en T4 et en T10. Un dépassement mettrait en pause les deux sites (« A paused Hobby team doesn't resume on its own », vercel.com/docs, lu le 18/11/2026). Cela justifie la marge de 50 %, et la question D2.

**Mesure et décision du 22/11/2026** (chantier 2, D.4) :
- **Mesuré en local** (build de production, porte ouverte, données du jour 1, cache de données chaud, médiane de 5) :
  - temps de rendu de 3 à 16 ms par page, 25 ms pour l'index de recherche ;
  - HTML brut (compressé) : l'accueil 23 Ko (5), une Radiographie 34 Ko (6), la liste des ministères 25 Ko (5), un ministère 92 Ko (9 ; la Culture, le plus lourd mesuré), une société 136 Ko (11 ; OVH), un pays 14 Ko (3), un jour du journal 13 Ko (3), Qualité 33 Ko (5) ;
  - la charge RSC d'une navigation interne : de 7 à 86 Ko brut ; l'index de recherche : 757 Ko brut (161 compressés).
- **Décision** : aucune page en ISR (zéro écriture). Les pages de données restent rendues à la demande, et `Vercel-CDN-Cache-Control` (`lib/cache.ts`, porte ouverte seulement) les fait garder par le CDN : une fiche (Radiographie, jour du journal) un jour, puis servie périmée une semaine pendant sa relecture ; une page agrégée une heure, puis un jour. Cela remplace l'ISR d'une heure prévu ci-dessus pour les pages agrégées : même fraîcheur, aucune écriture. L'index de recherche est gardé 6 heures (au lieu d'une) : les données ne changent qu'une fois par jour.
- **Limites connues du cache** (relecture neuve de la PR n° 22) : une réponse 404 est gardée comme la page qu'elle remplace (un jour pour une fiche : un jour du journal pas encore publié, un domaine nouveau) ; la mention « données en retard » peut donc tarder jusqu'à un jour sur une fiche gardée. Une lecture ratée répond une erreur, jamais gardée. La séparation des réponses HTML et RSC dans le cache du CDN se vérifie sur la préversion (une requête `RSC: 1` sans `_rsc`, puis une requête simple : la seconde doit rester du HTML). Deux limites mineures de la Radiographie restent : deux ministères au nom exactement identique mènent tous deux à la page du second ; et quand une fiche de la veille sert de secours, la couche 4 cite les dates d'IPtoASN et du RIS du jour, non celles de la veille.
- **À vérifier dans la préversion** : `x-vercel-cache` (MISS, puis HIT), en HTML et en RSC. Si le CDN ne garde pas ces pages (Next.js leur met `Cache-Control: private`), repli : les pages agrégées en ISR d'une heure (≈ 60 000 écritures, sous la cible).
- **Projection** (hypothèses du § 3 : 130 000 requêtes de visites, soit 5 000 visites de 4 pages, et 100 000 requêtes de robots par mois ; sur Vercel, 30 ms et 35 Ko par rendu, en comptant large) :
  - sans le cache du CDN (chaque requête rendue) : 230 000 invocations (cible ≤ 439 000), 1 h 55 de CPU actif (cible ≤ 1 h 29 : **dépassée**), 7,7 Go de Fast Origin Transfer (cible ≤ 4,49 Go : **dépassée**) ;
  - avec le cache du CDN, une requête sur deux rendue (115 000, l'estimation du tableau) : 58 min de CPU actif, 3,8 Go de Fast Origin Transfer : sous les cibles ;
  - l'index de recherche, gardé 6 heures : 4 rendus par jour et par région au plus, ≈ 0,2 Go par mois (≈ 1 Go s'il était gardé une heure).
- **Conclusion** : le cache du CDN est nécessaire pour tenir le Fast Origin Transfer, le quota le plus tendu. La mesure réelle, sur 30 jours, se fera après l'ouverture.

### Plan de capacité (22/11/2026, consigne du propriétaire au point 13, § 8)

- **Les requêtes d'une visite, mesurées** (build de production local du site complet, données inventées, cache froid, Edge, ordinateur et téléphone) :
  - une première vue : 15 à 19 requêtes (la page, 8 à 10 scripts, 1 à 2 feuilles de style, 4 à 5 polices, 1 à 2 autres), de 225 à 246 Ko, et 483 Ko pour l'Atlas, avec le globe ;
  - une navigation interne : 2 à 3 requêtes (la charge RSC de la page, parfois un script) ;
  - aucun préchargement de liens, ni au chargement ni au survol (listes, barre de navigation, pied de page) ;
  - un visiteur revenu : ses fichiers statiques restent dans son navigateur (`immutable`) ; seules la page et ses charges RSC repartent vers le CDN.
- **Une visite** (hypothèse du § 3 : 4 pages) : environ 24 requêtes au CDN pour un nouveau visiteur (16, puis 3 × 2,5), environ 9 pour un visiteur revenu. Les 130 000 requêtes de visites du tableau (5 000 visites × 26) tiennent.
- **Ce que la cible permet** (357 000 requêtes par mois, dont 100 000 de robots) : environ 10 700 visites par mois, soit 360 par jour.
- **Le pic d'un article de presse** : 10 000 visites en un jour coûtent environ 240 000 requêtes, les deux tiers de la cible du mois. La limite dure (1 000 000 pour l'équipe, dont 285 000 pour l'autre projet) serait atteinte vers 25 000 visites dans le mois, et **mettrait les deux sites en pause** (voir « Surveillance » ci-dessus).
- **Le plan, qui se défait** :
  1. avant l'ouverture (chantier 3) : alléger la première vue, à 10 requêtes au plus (moins de fichiers de police et de morceaux de script) ;
  2. après l'ouverture : relever la page Usage chaque semaine, et chaque jour pendant un pic ;
  3. à 70 % de la cible du mois : proposer au propriétaire de refermer la porte jusqu'au mois suivant (`SITE_PUBLIC`), ou une offre payante, annoncée comme payante et jamais choisie sans son accord.
- **Les robots** (politique décidée au chantier 3, C3-2, `docs/referencement.md` § 6) : un passage complet d'un moteur sur le plan du site, environ 2 300 pages ; un robot qui suit tous les liens peut demander les 41 720 radiographies (une page `noindex` est quand même parcourue), environ 45 000 requêtes par passage (13 % de la cible). Les robots d'entraînement sont écartés des radiographies, par `robots.txt` et par une règle du pare-feu de Vercel : d'après la page « Usage & Pricing for Vercel WAF » (16/06/2026, décision 1 du conseiller du propriétaire), une requête refusée par le pare-feu ne compte ni en requêtes ni en transfert (ce qui remplace l'hypothèse du 22/11/2026, « un robot bloqué compte quand même »).

### La projection des coûts (29/11/2026, brief du chantier 3, E.5)

Par mois, face à la cible de 357 000 requêtes au CDN (hypothèses prudentes ; la mesure réelle viendra des 30 premiers jours) :

| Origine | Hypothèse | Requêtes par mois |
|---|---|---|
| Visites | 5 000 visites de 4 pages (§ 3), 26 requêtes chacune (le plan de capacité ci-dessus) | ≈ 130 000 |
| Google et Bing | chacun un passage complet par mois : les 2 300 pages du plan du site, et les 41 720 radiographies par les liens internes, HTML seulement (leurs moteurs gardent scripts et styles en cache) | ≈ 2 × 45 000 = 90 000 |
| Autres moteurs et robots de recherche | Applebot, DuckDuckBot, Yandex, Qwant, PerplexityBot, OAI-SearchBot, Claude-SearchBot, Amzn-SearchBot, meta-webindexer… : ensemble, un passage complet (les petits moteurs parcourent peu un site neuf) | ≈ 45 000 |
| Robots des outils de référencement | AhrefsBot, SemrushBot, MJ12bot, DotBot… : comptés à zéro dans l'hypothèse centrale | 0 |
| Assistants qui lisent une page pour une personne | ChatGPT-User, Claude-User, Perplexity-User… : quelques pages par question | ≈ 5 000 |
| Robots d'entraînement | refusés par le pare-feu sur les radiographies : ne comptent pas ; ailleurs, chacun des 8 un passage sur les 2 300 autres pages | ≈ 18 000 |
| « Comparer deux ministères » (E.3) | 24 ministères, 552 paires ordonnées (« a/b » et « b/a » sont deux pages) ; `noindex`, hors du plan du site ; les robots n'y entrent que par les 24 liens « Comparer avec un autre ministère » (un seul ministère choisi) : les paires viennent des visiteurs, déjà comptés plus haut ; chaque paire demandée est rendue au plus une fois par heure (le cache du CDN), et chaque rendu lit les fichiers des deux ministères dans le cache des fonctions de Vercel (environ 93 000 lectures pour les 552 paires une fois chacune : des lectures du cache, comptées par Vercel comme lectures du cache des données, pas comme requêtes au CDN) | ≈ 0 de plus |
| **Total** | | **≈ 288 000 (81 % de la cible)** |

- **Ce que l'hypothèse centrale ne couvre pas** (la seconde relecture neuve du chantier 3) : si chaque petit moteur faisait son propre passage complet (9 × 45 000) et si quatre outils de référencement en faisaient un chacun (4 × 45 000), le mois dépasserait de loin la cible (≈ 820 000) ; avec l'autre projet de l'équipe (≈ 285 000), la limite de l'équipe (1 000 000) serait dépassée : les règles d'urgence (ci-dessous) et les e-mails d'usage de Vercel servent à l'éviter. Les radiographies (41 720 pages, dont environ 39 800 hors du périmètre « État ») font presque tout le risque.
- **Décision** : aucune parade de plus avant l'ouverture ; la mesure d'abord (I.5 : la page Usage toutes les trois heures pendant les douze premières heures, puis chaque semaine du chantier). La parade la plus simple, si la mesure dépasse le rythme de la cible (interdire à tous les robots, dans `robots.txt`, les radiographies hors du périmètre « État ») cacherait leur `noindex` aux moteurs : leur adresse nue pourrait apparaître dans les résultats ; elle n'est donc prise que si la mesure l'exige, par une PR.
- **Les garde-fous** : la règle d'urgence (a) du pare-feu (tous les robots déclarés refusés sur les radiographies) au-delà de la moitié de la cible du mois, lue comme un rythme : la moitié atteinte avant le 15 du mois (à ce rythme, la cible entière serait dépassée), ou la cible entière à tout moment ; lue à la lettre, la règle s'allumerait chaque mois vers le 20 avec l'hypothèse centrale, et refuserait aussi Googlebot et Bingbot sur les radiographies sans raison. La règle (b) (tout refusé sauf la page d'attente) au-delà de 80 % d'une limite de l'équipe (`lib/pare-feu.ts`, I.4). Après le chantier, les e-mails d'usage de Vercel (guide d'entretien).

### Avec les pages anglaises (K, 30/11/2026)

E.5 refait avec les pages anglaises (elles doublent les pages à parcourir), sur le jour 8 : 41 786 domaines, dont 2 012 du périmètre « État ». Les radiographies anglaises s'arrêtent à ces 2 012 : au-delà de la cible, celles hors du périmètre « État » ne sont pas créées (brief de K). Par mois, en plus de l'hypothèse centrale (≈ 288 000) :

- visites anglaises, un dixième des françaises : ≈ +13 000 ;
- Google et Bing, chacun les 2 300 pages anglaises et les 2 012 radiographies anglaises : ≈ 2 × 4 300 = +8 600 ;
- les autres moteurs, un passage : ≈ +4 300 ; les assistants : ≈ +500 ;
- les 8 robots d'entraînement, sur les 2 300 pages anglaises hors des radiographies : ≈ +18 400.

**Total : ≈ 333 000 par mois, 93 % de la cible de 357 000** : sous la cible, plus près d'elle. K part après l'ouverture si les premières mesures (I.5, la page Usage toutes les trois heures) le permettent ; la mesure des 30 premiers jours confirme, et la règle d'urgence (a) reste le garde-fou.

## 12. Données lues par le serveur, jamais par le navigateur (zéro tiers)

- Le navigateur ne parle qu'au domaine du site. La CSP le garantit : `default-src 'self'`, `connect-src 'self'`, sans aucun autre domaine.
- Les fichiers de données sont lus par les fonctions du site (côté serveur), puis rendus en HTML.
- La recherche utilise un index statique servi par le site lui-même.
- Un test e2e vérifie qu'aucune requête du navigateur ne quitte le domaine (critère CS-09).

## 13. Quand une collecte échoue

1. **Contrôles avant publication**, dans cet ordre :
   - domaines témoins conformes ;
   - taux d'échec DNS sous 2 % ;
   - disjoncteur : moins de 2 % de classements changés ;
   - schéma des fichiers valide.
2. **Si un contrôle échoue** :
   - rien n'est écrit dans `donnees`, et l'état de la veille reste servi ;
   - la tâche échoue en rouge, et GitHub envoie un e-mail au propriétaire ;
   - une issue « Collecte bloquée » s'ouvre, avec le contrôle en cause.
3. **Ce que voient les visiteurs** :
   - la date de la dernière collecte réussie, toujours affichée ;
   - au-delà de 36 h, la mention « données en retard » (§ 6).
4. **Une source en panne** (fichier en masse absent, API muette) : on garde la version de la veille de cette source, et on le note dans `etat.json`.
   - Si elle a plus de 7 jours, la couche concernée passe en « probable ».
   - **Exception, IPtoASN** : son fichier peut dater de plusieurs jours (celui lu le 18/11/2026 datait du 01/11/2026). Son accord avec la table RIS **du jour** suffit pour « confirmé », quel que soit son âge. Si la table RIS du jour manque, la couche réseau passe en « probable ».

## 14. Menaces, classées

### Critique
- **C1. Dépassement d'un quota Vercel Hobby.** Les deux sites de l'équipe seraient mis en pause, sans reprise automatique.
  - Parades : la marge de 50 % (§ 11) ; des fiches servies par le CDN ; aucun préchargement ; un sitemap limité ; la surveillance hebdomadaire ; la question D2 (séparer l'hébergement).
- **C2. Publier une donnée fausse.** La crédibilité, et un risque juridique.
  - Parades : deux sources par couche ; niveaux de confiance ; hystérésis ; disjoncteur ; témoins ; page Corrections.
- **C3. Une information personnelle dans le dépôt public.**
  - Parades : `scan:prive` (fichiers et commits) ; adresse noreply ; crochet `pre-push` ; relectures.

### Haut
- **H1. Chaîne d'approvisionnement** (paquets npm, actions, image du résolveur).
  - Parades : versions verrouillées ; actions épinglées par SHA ; image épinglée par empreinte ; Dependabot ; CodeQL ; peu de dépendances.
- **H2. Contenu hostile dans les données collectées** (CNAME, TXT, noms de registres).
  - Parades : affichage en texte brut, jamais en HTML ; tailles bornées ; validation par schéma ; pour les agents, ces données sont des données, jamais des consignes.
- **H3. Collecte arrêtée sans bruit** (règle des 60 jours, tâches sautées).
  - Parades : § 6 et § 7.
- **H4. Liste de référence figée** (la copie lisible date de décembre 2024).
  - Parades : sources complémentaires ouvertes ; demande d'une copie ouverte au producteur (plus tard, depuis une adresse sur sovermap.com).
- **H5. Conditions d'une source enfreintes** (débit, usage, attribution).
  - Parades : registre des sources ; débit limité ; mise en cache ; paramètre `sourceapp` ; attributions affichées.
- **H6. Contestation** (marque, diffamation, droit des bases de données).
  - Parades : faits datés et sourcés ; ton neutre ; aucun logo ; droit de correction (`docs/juridique.md`).
- **H8. Lecture des données bloquée par une limite de débit** (ajouté le 19/11/2026).
  - GitHub annonce depuis le 08/05/2025 des limites pour les téléchargements sans authentification sur raw.githubusercontent.com. Les fonctions de Vercel sortent par des adresses dynamiques partagées, sauf avec l'option payante « Static IPs ».
  - Parades (§ 4), construites en T2 et mesurées au plus tard en T4 :
    - un cache long côté serveur ;
    - les données de la veille servies en cas d'échec, avec leur date (le seul secours depuis le 21/11/2026 : le site ne lit pas les fichiers de Release, fermés aux robots par github.com).
- **H7. Conditions des offres gratuites.**
  - Vercel Hobby est réservé à un « personal or non-commercial use ».
  - Les Actions interdisent une « activity unrelated to the production, testing, deployment, or publication of the software project associated with the repository » (lus le 18/11/2026).
  - Parades : un projet non commercial, dont la collecte publie les données du projet lui-même ; un plan de migration (D2).

### Moyen
- **M1. Point de mesure.** Les runners sont chez AWS ou Azure, souvent hors d'Europe : les réponses des CDN peuvent différer de la vue française.
  - Parades : CDN reconnu par CNAME ou AS ; résolveur européen de contrôle (§ 9).
- **M2. Robots d'indexation et d'IA** qui consomment les quotas.
  - Parades : `robots.txt` ; `noindex` jusqu'à l'ouverture ; sitemap limité ; décision sur les robots d'IA au lancement.
- **M3. Une API de contrôle indisponible** (RIPEstat, GLEIF). Les fichiers en masse prennent le relais, et la couche passe en « probable ».
- **M4. Abus de la recherche.** Elle ne fait aucune requête serveur : il n'y a pas de surface.
- **M4 bis. Adresses inventées** (audit neuf du site entier, G.9, 29/11/2026). Le CDN garde une entrée par adresse entière, requête comprise, et ses clés ne se règlent pas (vercel.com/docs/caching/cdn-cache/purge, « Cache keys », lu le 29/11/2026) : une clé inventée (`?n=1`, `?n=2`…) rendait la page à chaque valeur ; sur l'index de recherche (757 Ko), environ 12 000 requêtes auraient épuisé le Fast Origin Transfer de l'équipe, et mis en pause les deux projets.
  - Parades : chaque page et chaque route rendue à la demande répond aussitôt 308 vers son adresse propre, avant toute lecture (`lib/adresse-propre.ts`) : une clé qu'elle ne lit pas, une valeur qu'elle n'emploie pas, ses clés dans un autre ordre, un domaine en capitales ou encodé ; une page de liste après la dernière, ou un ministère que la liste du jour n'a pas, répond 307 (une décision du jour), après sa lecture ; un lien qui porte `utm_…` ou `fbclid` arrive sur sa page, gardée par le CDN. Vérifié par `tests/adresse-propre.test.ts` (chaque page et chaque route, avant sa première lecture), le test de bout en bout « adresses propres » et `probe:prod` porte ouverte.
  - Reste : ce que Next.js nettoie avant la page et la route n'est pas vu (relecture de la PR n° 9, 30/11/2026 ; `pieges-connus.md`, 92) : une paire vide (`?&`, `?&&`…), une clé `__proto__`, ses propres clés (`nxtP…`, `nxtI…`, `nextInternalLocale`), une clé ou une valeur encodée (`?mode=%65xpert`) ; chacune est rendue en entier, une entrée neuve du CDN : la parade est due avant l'ouverture (`tasks.md`, I.0 bis), mesurée d'abord sur la préversion porte ouverte. Une adresse inventée que la page voit coûte encore une invocation courte (une redirection de moins d'un Ko, sans lecture ; mais une page de liste de `?page=2` à `?page=999999`, ou un choix de « Comparer » qui a la forme d'un nom de ministère, lit d'abord les données du jour, dans les caches, puis répond 307), et un domaine inventé une page 404 (environ 23 Ko, gardée un jour sous son adresse) ; le pare-feu de Vercel ne vise qu'une clé nommée (`vercel firewall rules add --help`, 29/11/2026), et une limite de débit prendrait une des trois règles de l'offre Hobby : écartée tant que la mesure ne la demande pas.
  - Mesuré sur la préversion porte ouverte le 30/11/2026 (`x-vercel-cache` à la première demande de chaque variante, l'adresse propre déjà gardée) : un `?` seul est confondu avec l'adresse propre (HIT) ; une clé encodée est vue et renvoyée (308) ; `_rsc` sans l'en-tête `RSC` est renvoyé sur l'index, mais gardé à part sur une page (MISS) ; `?&`, `?&&&`, `__proto__`, `nxtP…` et `nextInternalLocale` sont gardés à part (MISS), sur l'index comme sur une page : un contournement réel. Parade (`GROUPES_ADRESSES_NETTOYEES`, `lib/robots-ia.ts`) : en groupes « ou » de la règle permanente, pour garder les trois règles de l'offre Hobby : une clé `__proto__` ou `nextInternalLocale`, ou `_rsc` sans l'en-tête `RSC: 1` (une autre valeur ne fait pas une requête RSC : la page serait rendue en entier), refusées (403, sans rien compter). Restent, faute d'un nom ou d'une valeur à viser : une paire vide, les clés à préfixe (`nxtP…`, `nxtI…`), et un `_rsc` inventé avec `RSC: 1` (Vercel ne vérifie pas son empreinte ; le refuser casserait les navigations de Next.js) ; les formes encodées des clés nommées (`%5F%5Fproto%5F%5F`, `%5Frsc`, `nextInternal%4Cocale`) sont refusées aussi : le pare-feu décode les clés (mesuré à la publication de la règle, le 30/11/2026 à 07:19 UTC : 403, `x-vercel-mitigated: deny`). La règle s'applique aussi aux préversions. La réponse à ce qui reste est la règle d'urgence (b), et la mitigation automatique de Vercel contre les rafales.
- **M5. Une table tenue à la main qui vieillit** (rachats de sociétés). Chaque ligne a une date de revue, et une alerte se déclenche au-delà de 12 mois.

### Bas
- **B1. Sous-domaine orphelin de sovermap.com** (plus tard) : aucun enregistrement DNS orphelin ; CAA et DNSSEC à étudier en T8.
- **B2. Changement des offres gratuites** : surveillance des journaux de modifications de GitHub et de Vercel.
- **B3. Disparition d'une source en masse** tenue par une seule personne : au moins deux sources par couche.

## 15. Décisions

### Décisions du propriétaire (ARRÊT 1, 19/11/2026)

| Décision | Choix | Précisions du propriétaire |
|---|---|---|
| **D1** Chiffre-titre et périmètre | a2 (a1 publié comme sous-chiffre), b2, c1, d1, e1, et la définition proposée | La catégorie « Europe hors UE » reste visible. Le chiffre ne compte que le « confirmé » : il se lit « au moins X % », avec à côté la part hors UE au niveau « probable » et la part « non déterminé ». |
| **D2** Chaîne de Sovermap | Option 0 | Page « Sovermap passé à sa propre radiographie » ; réexamen en T9 ; option 1 (DNS européen) gardée ouverte, décision en T8. |
| **D3** Couches de la V1 | Le web seul | La messagerie (MX) en V2. **Modifiée le 20/11/2026 (C2-1)** : la messagerie entre dans le chantier 2, avec son propre chiffre. |
| **D4** Licences | B | Code sous EUPL 1.2 ; données sous Licence Ouverte 2.0 ; titulaire « Les contributeurs de Sovermap ». |
| **D5** Anglais | Après l'ouverture | Chantier T11, en dernier, après l'ouverture ; les autres chantiers gardent leur numéro (§ 17). |
| **D6** Identité publique | — | **Remplacée par C3-1** (25/11/2026, appliquée au chantier 3) : voir « Décisions du propriétaire (chantier 3) », ci-dessous. |

**Corrections apportées le 19/11/2026** :
1. **Contrôle des adresses** : tous les domaines du périmètre « État » sont reposés chaque jour au résolveur de contrôle, plus 3 % des autres (§ 8, § 9 ; `docs/sources.md`, fiche 13).
2. **Noms internes ou techniques** : ni mesurés, ni affichés. Il reste 90 803 noms publics, en 34 068 domaines (§ 5 ; `docs/methode.md` § 3 ; spec, EX-01).
3. **`scan:prive`** : ses règles suivent C3-1 (ci-dessous).
4. **Lecture des données** : risque de limite de débit, et parades (§ 4 ; H8 au § 14).
5. **IPtoASN** : son accord avec la table RIS du jour suffit pour « confirmé » (§ 13). L'agent utilisateur renvoie au dépôt de l'organisation, https://github.com/sovermap/sovermap, puis, après l'ouverture, à https://sovermap.com/methode ; jamais à un compte personnel (`docs/sources.md`, Règles ; C3-1).
6. **Sources** : on se passe de DB-IP. Le propriétaire peut télécharger lui-même la liste officielle à jour dans son navigateur, une fois par trimestre au plus (T3, § 17).

### Décisions du propriétaire (ARRÊT 2, 19/11/2026)

- **Direction artistique** : A, « La Veille orbitale », gardée en principe pour son globe rond ; un second tour compare « A corrigée » et quatre variantes de palette (A1 à A4) avant le choix définitif. B et C sont effacées.
- **Pour T3** (méthode, version 0.3 ; rien ne change avant T3, ni la méthode, ni l'outil de mesure, ni les chiffres de l'échantillon) :
  1. **Société exploitante hors de l'UE, maison mère dans l'UE** (cas Imperva, Inc., détenue par Thales) : un domaine compte comme dépendant dès que la société qui le sert **ou** sa maison mère ultime a son siège hors de l'UE. Sa catégorie et son fil suivent le plus éloigné des deux sièges ; la fiche affiche les deux.
  2. **Proxys de sécurité** placés devant les sites : traités comme des CDN (« diffusé par »), d'après une liste sourcée par la documentation de chaque fournisseur. Radware, F5 et OGO Security sont à confirmer ainsi ; Claranet aussi (proxy ou hébergeur ?). Quand le proxy tourne sur le réseau d'une autre société (OGO Security sur OVH ou NFrance), la fiche affiche les deux sociétés, et la plus éloignée compte.

### Décisions du propriétaire (ARRÊT 2 bis, 19/11/2026)

- **Direction artistique** : pas encore le choix final. « A corrigée » et « Brume » (A3) sont gardées ; un troisième tour ajoute trois propositions (M1 « Ardoise », M2 « Galet », M3 « Équinoxe ») ; la partie E attend la réponse à l'ARRÊT 2 ter. A1, A2 et A4 sont effacées.
- **Propreté** : une règle durable entre dans `CLAUDE.md` (dossiers rangés par usage, scripts jetables hors du dépôt, aucun fichier fantôme, `git status` propre à chaque arrêt, liste des suppressions dans chaque rapport).
- **Pour la suite** (à noter seulement, rien n'est commencé) :
  1. Après T1, tout le reste (T2 à T11, dans le même ordre) se fera en **deux grands chantiers**, de plusieurs jours chacun, avec un point toutes les deux ou trois heures (questions, et propositions de design en vidéo). Le découpage est proposé dans le rapport final de T1.
  2. **L'anglais (T11)** : tout le site, de A à Z, avec un petit bouton FR / EN ; ensuite, chaque texte ajouté ou modifié l'est dans les deux langues, dans le même commit, et la CI refuse un texte sans sa traduction.

### Décisions du propriétaire (ARRÊT 2 ter, 19/11/2026)

- **Direction artistique** : pas encore le choix final. « Brume » et « Galet » (M2) sont gardées ; un quatrième tour ajoute deux propositions qui les mélangent (« Brume douce », « Brume galet ») ; la partie E attend la réponse à l'ARRÊT 2 quater, qui sera la dernière. A corrigée, M1 et M3 sont effacées.
- **Couleurs de la 3D** : la conversion des couleurs vers l'écran (sRGB) s'applique partout ; les jetons de Brume sont recalés pour garder l'aspect affiché (écart OKLab de 0,02 au plus, mesuré sur l'image).
- **Autonomie** : une règle durable entre dans `CLAUDE.md` (les actions du projet qui se refont ou se rattrapent se décident seules et se notent au journal ; ce qui est irréversible ou hors du projet se regroupe en un seul message, à un arrêt).
- **Pour la suite** (à noter seulement) : les notes de l'ARRÊT 2 bis restent valables. Retouche : aux points des grands chantiers, les propositions de design se montrent en planches d'images, et en vidéo seulement quand il faut juger un mouvement.

### Décisions du propriétaire (chantier 3, point 10, 02/12/2026)

- **L'ouverture tout de suite, en version 1.0 complète** (l'anglais, l'indexation et les messages compris), sans l'essai du téléphone : les imperfections vont à une liste de relecture, pour une version 1.1. **Le site est ouvert depuis le 02/12/2026 à 15:22 UTC** (`SITE_PUBLIC=open`, `SITE_INDEXING=open`, puis `PORTE` à « ouverte-indexee » ; `probe:prod` vert en mode porte ouverte) ; plan du site envoyé à la Search Console et à Bing, indexation de l'accueil demandée.
- **Q1** : pas de compte data.gouv.fr (il afficherait son nom bien plus largement que les mentions légales). **Q2** : pas de compte INPI (simulé : il ne confirmerait aucun nom). **Q3 A** : le sous-domaine `workers.dev` du compte Cloudflare, créé par Claude Code avec un nom neutre, les Workers du compte listés en lecture seule ; le déclencheur de l'horloge posé. **Q4 B** : les correctives et mineures de npm de Dependabot se fusionnent seules, après les 7 jours de leur délai, quand la CI, CodeQL et les mots interdits sont verts (`fusion-dependabot.yml`) ; les majeures et les mises à jour des actions restent à Claude Code. **Écart, trouvé par la relecture neuve de la PR n° 26** : pour une PR de Dependabot, les mots interdits passent sans leur liste (Dependabot n'a que ses propres secrets) et la protection de CodeQL ne s'applique pas ; décidé seul : le message de la fusion est fixe (les notes de version n'entrent jamais dans `main`), et l'option de rendre les mots interdits réels (`PRIVE_MOTS` dans les secrets de Dependabot, une permission de plus à l'application) est laissée au propriétaire (rapport final).
- **DMARC à `p=reject`**, l'adresse de rapport de Brevo gardée, après les trois « PASS » qu'il a lus (SPF, DKIM, DMARC) ; la PR n° 21 de Dependabot fusionnée ; ses autorisations 20 à 22 (`CLAUDE.md`).
- **Décidé seul ensuite** : le message 1 de l'annexe dit au passé que RIPEstat n'a servi qu'au passage du 22/11/2026, avec le lien de `docs/contre-verification.md` (la page Méthode ne décrit pas la contre-vérification) ; le message 5 va à la PRADA de l'AMF, que sa page charge des questions de réutilisation (sa page de contact n'a que des formulaires) ; le message 2 va au propriétaire (le site de l'Agence du numérique en santé n'a qu'un formulaire avec CAPTCHA) ; **pas de référentiels 0.7** (les comptes 2025 d'Altice France sont ceux que les référentiels citent déjà : aucun second producteur) ; **TypeScript 7 pas adopté** (`typescript-eslint` n'accepte encore que `typescript` < 6.1 ; l'issue n° 15 fermée, le contrôle mensuel la reposera) ; `archives.yml` s'arrête en vert quand l'archive du mois existe ; le dixième déploiement du jour d'ouverture gardé pour une urgence, la PR n° 26 (la fusion automatique de Dependabot), K et la fin après 00:00 UTC.

### Décisions du propriétaire (chantier 3, point 05, 01/12/2026)

- **Le nom de l'éditeur** ((2)(c)) : « Éditeur et directeur de la publication : <prénom nom>, particulier, à titre non professionnel », sur la seule page des mentions légales et sur son équivalent anglais, ces deux pages en « noindex » (balise et en-tête) et hors du plan XML (`/plans/pages.xml`) ; son adresse, son téléphone et son e-mail restent privés (LCEN, art. 1-1, II) ; C.11 est rempli (son identité complète est dans les réglages de son compte Vercel). **Décidé seul** : le nom n'est écrit dans aucun fichier du dépôt public (que les moteurs lisent aussi, et qui ne se réécrit pas) : la page le lit dans la variable `EDITEUR_NOM` du projet Vercel (production et préversions, posée par un tube depuis `editeur.txt`, jamais affichée) ; aucune exception n'a donc été ajoutée aux mots interdits du dépôt. Se défait : mettre le nom dans les deux fichiers de la page, comme le permet l'autorisation 19.
- **La mention de l'IA** ((5), remplace F.4 et la décision 9) : une ligne sous le titre des seules pages dont le texte principal informe le public sur une question d'intérêt public (À propos, Méthode, Pourquoi ça compte, Glossaire), « Texte rédigé par une intelligence artificielle, à partir des sources citées. » ; plus rien ailleurs ; la liste et ses raisons : `docs/juridique.md` § 2.6. (Page retirée le 04/12/2026, voir plus bas.) La déclaration d'accessibilité disait « auto-évaluation du 29/11/2026 » (le détail « sans audit externe » est retiré le 03/12/2026, règle 0.7 du chantier 4 : la déclaration suit le modèle officiel de la DINUM).
- **Le courrier** ((3), la décision 2 maintenue) : Brevo, avec le compte du propriétaire ; son code publié dans la zone (exception à C.1 pour ce seul code) ; C.7 tel qu'écrit. **Décidé seul** : les pages ne disent de Brevo que ce que ses mentions légales et ses conditions disent le 01/12/2026 (société par actions simplifiée de Paris, sous-traitant, données chez OVH en France et Google Cloud dans l'UE).
- **L'horloge** ((4), remplace la décision 4) : une seconde application GitHub, `sovermap-horloge` (Actions en lecture et écriture, Metadata en lecture), et un Worker Cloudflare qui relance les départs sautés ; le planificateur de GitHub reste. **Décidé seul** (chacun se change dans `horloge/horaires.mjs`, avec ses tests) : un départ compte comme sauté 45 minutes après son heure, et se relance dans les 5 heures qui suivent ; un départ de GitHub en retard n'est annulé que s'il attend encore ; les e-mails sans aucun état gardé (aucun stockage de plus chez Cloudflare) : « données de plus de 36 heures » au premier tour après la 36ᵉ heure, puis, depuis le chantier 4 (une seule fois par panne), une fois de plus après la 72ᵉ, « GitHub illisible » au tour de 07:00 UTC ; le déploiement par l'API de Cloudflare, sans installer wrangler ; le garde-fou `garde-identite` rendu plus strict (jamais affaibli) : le dossier de la clé de l'horloge, `wrangler` et les adresses des Workers ; la clé posée par `scripts/horloge/pose-cle.mjs`, que la session lance elle-même (autorisations 12 et 18), sans jamais lire la clé.
- **Décidé seul** : « Sovermap, passé à sa propre radiographie » mesuré de nouveau le 01/12/2026 (les CAA ne nomment plus que Let's Encrypt, le SSL universel éteint ; les deux DKIM de Brevo), avec 8.8.8.8 en second résolveur ce jour-là (9.9.9.9 refusait toutes les requêtes du poste) ; la page le dit.

### Décisions du propriétaire (chantier 3, 25/11/2026 et 28/11/2026)

- **C3-1 — L'anonymat complet** (réponse 1A) : le dépôt de l'organisation, le robot, l'ancien dépôt rendu privé ; elle remplace D6 (ci-dessous, « C3-1 »).
- **C3-2 — Les robots d'entraînement des IA sont écartés des radiographies** (réponse 2A) : `robots.txt` et une règle du pare-feu de Vercel ; les moteurs de recherche et les assistants qui lisent une page pour une personne restent permis.
- **C3-3 — L'ouverture seulement sur le feu vert du propriétaire** (réponse 3A).
- **C3-4 — Une clé Cloudflare limitée au DNS de la seule zone sovermap.com** (réponse 4A), créée par le propriétaire.
- **C3-5 — Les PDF** : lus par une bibliothèque gratuite installée hors du dépôt, supprimée à la fin.
- **Décisions de son conseiller** (déléguées) : pas de second compte Vercel ; le trafic refusé par le pare-feu ne compte pas ; l'envoi depuis `contact@` par Brevo (offre gratuite) ; HSTS de deux ans avec `includeSubDomains` à l'ouverture, sans préchargement ; les départs de secours de la collecte, et un déclencheur extérieur seulement si un jour se perd ; les rafales DNSKEY acceptées et publiées, avec une étude privée au-delà d'un seuil ; « Comparer deux ministères » si son coût tient ; pas de data.gouv.fr tant que l'éditeur est anonyme ; pas de Zenodo, Software Heritage oui ; la mention de l'IA visible ; la fusion automatique des mises à jour mineures de Dependabot ; aucun signal de réserve de droits pour l'IA ; ni MTA-STS ni TLS-RPT.

### Décisions du propriétaire (chantier 2, point 05, 21/11/2026)

- **Le garde-fou de la quatrième règle (Q1 : A)** : un nom « répond » s'il reçoit NOERROR avec au moins un enregistrement A ou AAAA ; NXDOMAIN, NOERROR sans adresse, SERVFAIL et délai dépassé ne suspendent pas la règle ; un contrôle sans aucune réponse de Quad9 ne compte pas. La règle est rétablie (changement de règles, B.7 bis). Le contrôle est publié chaque jour avec ses comptes (noms avec adresse, NXDOMAIN, NOERROR sans adresse, SERVFAIL, délais).
- **La tolérance du débit, corrigée** : sur la projection de la collecte complète (rejouée sur toute la liste, avec les questions du résolveur), au plus 0,1 % des secondes au-dessus de 10 ; sur l'essai, jamais plus de 15 questions par seconde vers un même serveur, et au plus une seconde au-dessus de 10, ou 0,1 % des secondes actives si c'est plus. Zéro seconde reste l'objectif, après le jour 1.
- **La page Qualité (partie D)** montrera, avec leur texte : la quatrième règle, le nombre de noms qu'elle écarte, le dernier contrôle de Quad9 avec ses comptes, et les deux chiffres du débit (part des secondes au-delà de 10, maximum). D'ici là, ils sont publiés dans `etat.json` (`qualite.regleSousZoneInterne`, `qualite.debitMaxParServeur`).
- **Le rythme du travail** : un point n'arrête plus le travail ; les options recommandées s'appliquent tout de suite quand elles se défont ; les seuls arrêts sont un choix qui ne se défait pas, la vie privée du propriétaire ou ce que le site dit de lui (E.4), ce qui coûte de l'argent, l'ouverture de la porte, un interdit, une commande refusée sans laquelle rien n'avance ; jamais d'attente à vide (les parties C, D et E avancent en parallèle) ; une seule relecture neuve par PR, juste avant sa fusion (`CLAUDE.md`).
- Les décisions prises seul au point 05 sont validées : toutes les branches en `feat/c2-…` ; méthode 0.2.1 (0.3 reste pour la partie C) ; rythme par serveur ; A puis AAAA ; poids des sous-zones en panne. Dans le doute sur la règle de la préversion, toujours une préversion.

### Décisions du propriétaire (chantier 2, point 04, 21/11/2026)

- **Noms internes (Q1 : A)** : quatrième règle de la méthode § 3, « sous-zone interne : une étiquette du sous-domaine, autre que la première, vaut in » (3 901 noms de la liste mesurée au 21/11/2026, sous education.gouv.fr et education.fr). Deux garde-fous : le nombre de noms écartés par cette règle est publié sur la page Qualité, avec la règle ; à chaque nouvelle liste officielle, 20 de ces noms tirés au hasard sont reposés à Quad9 : si l'un répond, la règle se revoit au point suivant et ces noms reviennent dans la mesure. C'est un changement de règles (B.7 bis), jamais un déménagement.
- **Tolérance du débit (B.3)** : zéro seconde au-dessus de 10 reste l'objectif. Pour lancer le jour 1 : sur l'essai, et en projection sur la collecte complète, au plus 0,1 % des secondes au-dessus de 10 questions vers un même serveur, et jamais plus de 15. Ces deux chiffres sont publiés chaque jour sur la page Qualité, et on continue de les faire baisser. Au-delà : corriger et relancer. La durée garde sa cible de B.11 (moins de 3 h pour la mesure) ; au-delà, la collecte se découpe selon B.8, aux mêmes règles.
- **Sécurité** : après chaque fusion, lire les alertes ouvertes de code scanning, puis les traiter, ou les noter au point suivant (`CLAUDE.md`).
- Les décisions prises seul au point 04 sont validées : DNSSEC lu sur la validation du résolveur ; un domaine qui n'existe pas n'est pas interrogé sur CAA, MX et TXT ; la mesure domaine par domaine ; les codes `ZONE_MUETTE` et `SOUS_ZONE_MUETTE` ; plus de reprise après 165 minutes.

### Décisions du propriétaire (chantier 2, point 03, 21/11/2026)

- **Source IP → AS** : IPtoASN reste relevé à la main (tous les 80 jours environ), RIS en contrôle ; quand RIS le contredit le jour même, le niveau est « non déterminé ». Aucun logo de société sur le site (RIS publié l'aurait imposé).
- **Canal de secours (B.9 bis)** : le site ne le lit pas (§ 4) ; la Release `donnees-courant` reste pour les personnes ; le secours du site est l'état de la veille gardé en cache, avec sa date affichée.
- **Agent utilisateur** : `Sovermap-bot/<version> (+https://sovermap.vercel.app)`, sans nom de compte ; au chantier 3, le dépôt passe dans une organisation GitHub gratuite « sovermap » (C3-1), et l'agent renvoie à son dépôt, puis à sovermap.com.

### Décisions du propriétaire (chantier 2, 20/11/2026)

- **C2-1 — La messagerie entre dans le chantier 2** (D3 modifiée). Couche 10 de la méthode : les serveurs de messagerie (MX) et les expéditeurs autorisés (SPF), avec la même chaîne (adresse, réseau, exploitant, maison mère, pays). Elle a son propre chiffre, affiché à côté ; elle n'entre pas dans le chiffre-titre.
- **C2-2 — Les territoires** : les sites des collectivités se rangent aussi par région, département et commune (ou groupement), avec une carte de France.
- **C2-3 — Les dépendances** : ESLint 10 fusionné quand tout est vert ; TypeScript 7 attend que `typescript-eslint` l'accepte. Ensuite, Dependabot ne propose plus de montée de version majeure ; les majeures se regardent au début de chaque chantier.
- **C2-4 — La règle de l'ARRÊT 2 (cas Imperva)** : un domaine compte comme dépendant si la société qui le sert **ou** sa maison mère ultime a son siège hors de l'UE (texte vérifié dans les consignes de l'ARRÊT 2 du 19/11/2026). La définition du chiffre-titre (D1) change en conséquence avec la méthode 0.3 (chantier 2, partie C), qui en publie l'effet chiffré. **Appliquée** le 22/11/2026 (méthode 0.3, `pipeline/classement.ts`) : sur l'état du jour 2, le chiffre-titre passe de « au moins 6,5 % » à « au moins 7,0 % » des 1 424 noms web « État » qui répondent, et la part « probable » de 2,1 à 3,9 % (33 noms de plus hors UE : 31 servis par Incapsula Inc, filiale américaine d'Imperva, groupe Thales, et 2 par Radware, Israël ; 7 sites de Fastly passent de « probable » à « confirmé ») ; la catégorie et le fil d'une société suivent le plus éloigné des deux sièges (décision de l'ARRÊT 2, ci-dessus) : 31 noms passent de « France » à « hors d'Europe » et 2 de « non déterminé » à « hors d'Europe ».
- **La production** reste sur la page d'attente jusqu'à l'ouverture (chantier 3), derrière la porte de la production (spec, EX-23 bis).

Ci-dessous, les options étudiées pour chaque décision, avec leurs effets. Les recommandations datent du 18/11/2026.

### D1 — Le chiffre-titre et le périmètre

**Ce qu'on sait de la liste** (copie du 11/12/2024, comptée le 18/11/2026) :
- 103 398 noms, mais environ 34 000 domaines enregistrés ;
- 29 502 noms de type « Gouvernement », tous en .gouv.fr, répartis en environ 1 200 domaines enregistrés ;
- 43 000 noms sont des sous-domaines techniques ou internes : par exemple 4 788 sous `rie.gouv.fr` (le réseau interministériel) et 1 944 sous `beta.gouv.fr`.
- **Les sources de l'État ajoutent des domaines.**
  - Le Référentiel de la DILA (`docs/sources.md`, fiche 4) donne 769 domaines enregistrés, dont 432 absents de la liste. Ce sont surtout des agences et des établissements publics : `anr.fr`, `andra.fr`, `arcom.fr`, `agence-biomedecine.fr`…
  - L'Observatoire du SIG en ajoute 57.
  - Union des trois : environ **1 900 domaines enregistrés**, dont 1 190 en .gouv.fr (estimation du 18/11/2026). Il faut en retirer les plateformes tierces citées comme sites, comme `facebook.com` ou `x.com`.

**a) Quels domaines (le périmètre « État »)**
- **a1.** Les domaines en .gouv.fr seulement (environ 1 190). C'est simple et objectif, mais les opérateurs qui ont leur propre domaine y manquent (par exemple `francetravail.fr` ou les universités).
- **a2.** Les domaines en .gouv.fr, plus ceux des services et établissements de l'État recensés par le Référentiel de la DILA et l'Observatoire du SIG, plus ceux des opérateurs de l'annexe au projet de loi de finances. Cela fait environ 1 900 domaines, filtrés par type d'organisme. C'est plus complet : l'essentiel existe dès maintenant, et le rattachement des opérateurs restants se fait en T3.
- **a3.** Toute la liste (État, collectivités, santé, enseignement). Ce n'est plus « l'État ».
- **Recommandation : a2**, avec a1 publié dès le départ comme sous-chiffre (« domaines en .gouv.fr »), le temps que les opérateurs soient rattachés.

**b) Quelle unité**
- **b1.** Chaque nom de la liste. Cela gonfle le chiffre avec des sous-domaines techniques (`staging.`, `matomo.`, machines du réseau interministériel).
- **b2.** Le domaine enregistré (environ 34 000, dont environ 1 200 en .gouv.fr). Chacun est mesuré par son nom web : `www.` s'il répond, sinon l'apex. Les autres noms sont listés dans sa fiche.
- **b3.** Les seuls apex et `www.` (environ 60 000 noms, avec des doublons).
- **Recommandation : b2.** C'est l'unité qu'un lecteur comprend (« un domaine, un site »), et elle allège les quotas : environ 34 000 fiches au lieu de 103 000.

**c) Quelle couche compte**
- **c1.** L'adresse servie : le réseau qui sert le site aux visiteurs, donc le CDN s'il y en a un.
- **c2.** Les serveurs de noms.
- **c3.** Le CDN seul.
- **c4.** « Au moins une couche » hors frontière.
- **Recommandation : c1.** C'est la société par qui passent les échanges avec les usagers. Les serveurs de noms ont leur propre chiffre, publié à côté, sans entrer dans le chiffre-titre.

**d) Quelle frontière**
- **d1.** Hors Union européenne.
- **d2.** Hors d'Europe (UE, AELE, Royaume-Uni…).
- **Recommandation : d1.** La loi SREN et SecNumCloud visent la protection contre les droits extra-européens (`docs/juridique.md`). Le classement garde quand même la catégorie « Europe hors UE », visible sur la carte.

**e) Un site derrière un CDN, dont l'origine n'est pas observable**
- **e1.** Il compte au nom du CDN : c'est lui qui sert le site.
- **e2.** Il passe en « non déterminé ».
- **e3.** Il est compté deux fois.
- **Recommandation : e1.** Le CDN reçoit et sert chaque échange avec les visiteurs. La fiche dit toujours « hébergé par : non observable ».

**Définition du chiffre-titre (adoptée le 19/11/2026) :**
- Le chiffre-titre est la part des domaines du périmètre « État » dont l'adresse servie dépend d'au moins une société dont la maison mère ultime a son siège hors de l'Union européenne. **Modifiée par C2-4** (décision du 20/11/2026, appliquée en méthode 0.3 le 22/11/2026) : la société qui sert le site compte aussi, par son propre siège (`docs/methode.md`, couche 7).
- Il ne compte que le « confirmé » : il se lit donc « **au moins X %** ». À côté, on affiche la part hors UE au niveau « probable » et la part « non déterminé ».
- Le numérateur ne compte que le « confirmé ».
- Le dénominateur compte les domaines du périmètre qui répondent.
- La part « non déterminé » s'affiche à côté.

### D2 — La chaîne de Sovermap

Le site parle de souveraineté. Sa propre chaîne sera donc regardée de près. Relevé du 18/11/2026 :

| Maillon | Aujourd'hui | Pays | Alternative gratuite européenne vérifiée | Ses conditions | Ce qu'elle change |
|---|---|---|---|---|---|
| **Site** | Vercel Inc. (offre Hobby) | États-Unis | statichost.eu (Suède) : 1 site, 10 Go de bande passante et 100 minutes de build par mois, domaine personnalisé, en-têtes libres. Ou Codeberg Pages (association, Allemagne). | statichost.eu : « best effort », sans clause « non commercial » trouvée. Codeberg Pages : projets libres seulement ; ni HSTS, ni `nosniff`, ni COOP (liste d'en-têtes fermée). | **Site statique seulement** : aucune offre gratuite européenne vérifiée ne fait du rendu serveur Next.js avec un domaine personnalisé. Il faudrait reconstruire et redéployer le site chaque jour (contraire à EX-14), et 10 Go par mois ne suffisent pas pour des dizaines de milliers de fiches. |
| **Code et collecte** | GitHub Inc. (Actions) | États-Unis, filiale de Microsoft | Codeberg (association, Allemagne), CI Woodpecker sur demande | Projets libres ; « CI access is provided as-is and might break at any time ». Les Forgejo Actions hébergées s'arrêtent après 2 à 10 minutes. | La collecte (1 à 2 h par jour) ne tient pas dans les Forgejo Actions. Woodpecker exige une demande d'accès, et sa durée maximale n'est pas vérifiée. |
| **DNS du domaine** | Cloudflare Inc. (registraire et DNS) | États-Unis | deSEC (association, Allemagne) : DNS gratuit, DNSSEC automatique | « deSEC does not guarantee availability for its free services ». | **Cloudflare Registrar n'accepte pas d'autres serveurs de noms** (« all domains on Cloudflare Registrar use Cloudflare nameservers »). Passer chez deSEC impose de transférer le domaine chez un autre registraire, ce qui est payant : un an de renouvellement. |

**Pour** garder la chaîne actuelle :
- elle est gratuite, fiable et déjà en place ;
- elle remplit toutes les exigences : rendu serveur, données sans redéploiement, en-têtes de sécurité ;
- le code et les données ouverts restent portables : on peut partir plus tard.

**Contre** :
- les trois maillons sont des sociétés américaines ;
- les journaux techniques des visiteurs sont tenus par Vercel ;
- Vercel Hobby exige un usage « personal or non-commercial », et ses quotas sont partagés avec un autre site (menace C1) ;
- les conditions des Actions excluent une activité « unrelated to the production, testing, deployment, or publication of the software project ». La collecte publie les données du projet lui-même ; c'est notre lecture, à surveiller (`docs/juridique.md`).

**Le regard d'un journaliste** : « Un site qui compte les sites de l'État dépendants de sociétés américaines est lui-même servi par trois sociétés américaines. » La seule réponse tenable est la transparence. La page « Sovermap passé à sa propre radiographie » appliquera au site sa propre méthode. Elle dira :
- ce qui le sert et pourquoi ;
- ce qu'une alternative européenne coûterait (site statique reconstruit chaque jour, domaine transféré, CI incertaine) ;
- la date du prochain réexamen.

**Options** :
- **0.** Garder Vercel, GitHub et Cloudflare, et réexaminer avant l'ouverture (T9).
- **1.** Garder, mais passer le DNS chez deSEC lors du branchement du domaine (T8). Cela demande un transfert payant du domaine.
- **2.** Site statique européen (statichost.eu) reconstruit chaque jour par la collecte. Il faut alors renoncer à EX-14, réduire les fiches, et dépasser la bande passante gratuite dès que le trafic grandit.
- **3.** Tout européen : site statique, Codeberg avec Woodpecker, deSEC. C'est cohérent avec le propos, mais c'est le plus fragile : CI sur demande, en-têtes de sécurité incomplets.

**Recommandation : 0**, avec la page de radiographie de Sovermap dès l'ouverture, et un réexamen daté en T9. L'option 1 se décide en T8, au vu du prix du transfert ; c'est une option payante, signalée comme telle et non choisie.

### D3 — Les couches mesurées en première version

**Options :**
- **Le web seul**, avec les serveurs de noms. C'est la chaîne décrite dans `docs/methode.md`.
- **Le web et la messagerie (MX)**. Cela ajoute environ 110 000 requêtes par jour, soit environ 25 % de collecte en plus, et une table de plus pour les services de messagerie.
- **Davantage** (par exemple les certificats, ou des requêtes HTTP vers les sites). Cela sort du « DNS seulement » de la V1, et ouvre des questions de droit et de politesse.

**Recommandation : le web seul en V1, et la messagerie en V2.**
- Le cahier exclut les « messageries internes ».
- Une couche MX doit d'abord dire précisément ce qu'elle montre : la passerelle qui reçoit le courrier, pas l'endroit où il est stocké.
- Elle se prépare mieux une fois le chiffre-titre stable.

**Ce que cela change** : la journaliste qui cherche « quels ministères passent par un service de messagerie américain » attendra la V2.

### D4 — Les licences

Le titulaire s'écrit toujours « Les contributeurs de Sovermap ».

**Options :**
- **A.** Code sous licence MIT, données sous Licence Ouverte 2.0 (Etalab). C'est le plus simple et le plus réutilisable.
- **B.** Code sous EUPL 1.2, données sous Licence Ouverte 2.0.
  - L'EUPL est la licence libre de l'Union européenne. Elle existe en français, et elle est compatible avec les grandes licences libres.
  - Elle oblige à publier les modifications du code redistribué.
- **C.** Code sous AGPL 3.0, données sous ODbL 1.0. C'est le partage à l'identique le plus fort. Il freine les réutilisations.

**Recommandation : B.**
- La Licence Ouverte 2.0 est la licence de référence des données publiques françaises. Elle n'exige que la mention de la source et de la date, comme celle des principales sources de Sovermap.
- L'EUPL est cohérente avec un projet qui parle de souveraineté.
- Les obligations de chaque licence sont vérifiées dans `docs/juridique.md`.

### D5 — L'anglais

**Options :**
- **Dès l'ouverture.** Les pages principales et les fiches existent en anglais. Cela double la relecture des textes ; une traduction faite par une IA demande une relecture éditoriale (`docs/juridique.md`, article 50).
- **Ensuite** (chantier T11, après l'ouverture : décision du 19/11/2026). Les clés de traduction et le `hreflang` sont prêts dès T1.

**Recommandation : ensuite.**
- Le public d'abord visé lit le français.
- La relecture éditoriale du propriétaire est la ressource la plus rare.

**Ce que cela change** : les chercheurs étrangers attendront T11. Les fichiers de données et leur schéma peuvent avoir, dès l'ouverture, des noms de champs en anglais.

### C3-1 — L'anonymat complet (remplace D6)

**Décision du propriétaire du 25/11/2026** (sa réponse 1A au chantier 2 ; le robot précisé le 28/11/2026), appliquée au chantier 3 :
- **Le dépôt** : `sovermap/sovermap`, public, neuf, dans l'organisation GitHub « sovermap » ; le code y repart d'un seul commit ; l'historique des données (`donnees`) est gardé, reconstruit commit par commit (mêmes arbres, mêmes dates d'auteur, auteur `github-actions[bot]`). L'ancien dépôt est rendu privé, ses workflows désactivés ; il n'est pas supprimé.
- **Le robot** : une application GitHub de l'organisation, installée sur elle. Son identité publique, `sovermap[bot]`, est le seul auteur de tout ce qui est public (commits, branches, PR, fusions, Releases, réglages), avec les robots de GitHub (`github-actions[bot]`, `dependabot[bot]`, `GitHub`). Une application n'a ni mot de passe, ni double authentification, ni compte humain ; son jeton d'installation dure une heure et se refait à chaque appel, à partir d'une clé privée qui ne quitte jamais le poste (la marche à suivre sur un poste neuf : `docs/robot.md`, à la fin du chantier 3).
- **Le compte personnel du propriétaire** ne fait plus rien sur le dépôt public : ni commit, ni clic dans les Actions, ni étoile, ni observation. Il ne sert qu'aux réglages de l'organisation et de l'application.
- **Le déploiement** : par GitHub Actions et la CLI de Vercel, depuis `main` ; l'intégration Git de Vercel est débranchée (sur l'offre Hobby, elle refuserait un commit dont l'auteur n'est pas le propriétaire de l'équipe).
- **Les garde-fous de ce qui devient public** : sur le poste, `scan:prive` (les fichiers suivis, l'historique de `HEAD`, les commits non publiés : auteur, committer, message, lignes ajoutées) et le crochet `pre-push` (`scripts/garde-envoi.mjs` : chaque commit envoyé, l'aide aux identifiants du robot) ; en CI, la tâche « mots-interdits » (les fichiers, les commits nouveaux, le titre, le texte et la branche de la PR). Ils refusent les chemins personnels, les adresses e-mail non permises, toute identité autre que celles du robot et des robots de GitHub, les commits de l'ancien dépôt, les mots d'une liste locale jamais versionnée (en CI, un secret) et les empreintes de l'ancien dépôt. Les journaux publics des workflows se vérifient à part (B.7, B.8). Règle de comparaison : sans casse, en mot entier, quatre caractères au moins ; une empreinte par préfixe (7 à 40 caractères hexadécimaux) ; un prénom, un mot courant ou un mot des données publiques n'est cherché que hors des données mesurées.
- **L'éditeur reste anonyme** : Mentions légales sans identité (LCEN, art. 1-1, II), à condition d'avoir donné son identité à l'hébergeur.
- **La limite, dite honnêtement** : GH Archive garde pour toujours les événements publics de l'ancien dépôt ; l'anonymat tient face aux visiteurs du site et du nouveau dépôt, pas face à une recherche dans ces archives.

- **Les limites de temps de la collecte (22/11/2026, décision seule, après le jour 2 ; se défait)** : la première passe du jour 2 a duré 216 minutes sur un réseau lent, sa reprise a sauté, et la tâche a fini à 221 minutes de ses 240. Désormais : la tâche du jour peut durer 330 minutes (GitHub en permet 360) ; une reprise part jusqu'à 255 minutes (au lieu de 165, validé au point 04), aucune de ses tâches n'est prise après 290 (une tâche déjà prise peut finir), et les contrôles s'arrêtent à 300 (au lieu de 210). Un essai dure 60 minutes au plus, avec ses propres limites (35, 45 et 48 minutes), et n'en part aucun dans les 60 minutes avant une collecte programmée ni dans les 120 minutes après. Un témoin « mesure commencée » (le cache d'Actions) empêche toute seconde mesure le même jour (consigne du propriétaire, point 13, § 8). La cible reste de moins de 3 heures ; le découpage de B.8 suivra si elle est encore dépassée.
- **Le découpage de la collecte (23/11/2026, option recommandée du point 20, B.8 ; se défait)** : les jours 2 et 3 ont duré 219 et 215 minutes. La mesure passe en trois tâches qui se suivent dans la même exécution : `mesurer-1` (la première moitié de la liste, par un hachage stable du nom de domaine, avec les téléchargements et la quatrième règle, une fois par jour), `mesurer-2` (la seconde moitié, à partir des sources de la première), puis `assembler` (le jour entier, ses garde-fous, ses fichiers, la veille du lendemain ; aucune question DNS). Jamais deux mesures à la fois. Chaque moitié a ses limites, depuis le début de sa tâche : une reprise part jusqu'à 130 minutes, aucune n'est prise après 145, les contrôles s'arrêtent à 150, la tâche à 180 (la première tâche commence par les téléchargements, une dizaine de minutes ; une première passe de moitié a duré environ 85 minutes au jour 3). Un essai garde 100 minutes au plus pour ses trois tâches (45, 45 et 10), et aucun ne part dans les 100 minutes avant un départ. Après la relecture neuve du 24/11/2026 : les fichiers des sources passent aux tâches suivantes par le cache d'Actions (clé de l'exécution), jamais par un fichier joint, téléchargeable par tout compte GitHub ; les limites partent vraiment du début de la tâche (`--debut-tache`), attente d'un essai comprise ; la seconde moitié attend dans la même file que la première, revérifie le créneau d'un essai et refuse une relance après minuit ; elle reprend les comptes de l'arrêt d'urgence de la première (trois pauses par jour) ; un hôte de l'État contrôlé par les deux moitiés compte une fois. Après la seconde relecture neuve (24/11/2026) : les témoins dans chaque moitié, chacune vérifiée ; la mesure de chaque moitié par le cache aussi ; les limites d'un essai depuis le début de sa mesure ; l'assemblage refuse une veille du jour même ; une réponse de Quad9 en échec compte comme un contrôle manqué ; « ce qui sert le nom » comparé sur toute la couche des adresses. Option écartée : deux tâches seulement (la première passe, puis les reprises et les contrôles), car la première passe durait déjà 166 minutes.
- **Des fragments stables (23/11/2026, option recommandée du point 20, B.6 ; méthode 0.3.2 ; se défait)** : du jour 2 au jour 3, 8 034 fichiers ont changé (7 528 fragments de fiches et 506 sommes de contrôle ; 6,4 Mo compressés), dont 23 % par le seul contrôle tiré au hasard (échantillon tiré avant la correction du 25/11/2026 : il comptait encore quelques sommes). Désormais : les 3 % de domaines hors « État » reposés à Quad9 suivent un tour de 33 jours (l'empreinte SHA-256 du nom de domaine, modulo 33), si bien que chacun est contrôlé une fois par tour ; un nom non contrôlé garde l'accord de son dernier contrôle tant que son CDN et les AS de ses adresses ne changent pas, 40 jours au plus (un tour et une semaine), jamais un désaccord ; derrière un CDN, les réseaux se publient par leur AS seul. Après la relecture neuve du 24/11/2026 : les accords passent d'un jour au suivant par les observations (le cache d'Actions), et la veille est reclassée avec son propre jour et ses propres reports ; le jour du contrôle n'est jamais publié (il changeait chaque jour la fiche web de chaque domaine « État », et l'hystérésis empêchait un accord hors « État » d'arriver au public) ; le schéma des fiches reste le 3. Preuve : une simulation de 46 jours (`pipeline/etat-du-jour.test.ts`). Le détail des échecs reste dans les fiches : le site l'affiche. Ni le nombre de questions à Quad9 ni leur rythme ne changent. Écart avec le texte du point 20 (« 30 jours au plus ») : la validité suit le tour, sinon un nom perdrait son accord quelques jours avant chaque nouveau contrôle. Option écartée : sortir le contrôle et le niveau des fragments (le niveau affiché aurait encore changé au hasard).
- **Le texte libre et les colonnes de catégories (point 13, P13 ; appliqué le 22/11/2026)** : tout texte libre gardé d'une source (noms et sigles du Référentiel, descriptions et titulaires d'AS) passe par un contrôle qui écarte et compte les adresses e-mail, les numéros de téléphone et les formes de nom de personne (`pipeline/personnelles.ts`, `etat.json` › qualité › `texteLibreEcarte`) ; chaque colonne de catégorie ne garde que ses valeurs connues (type de la liste de la DINUM, type d'organisme du Référentiel). L'annuaire local (PR n° 18) suivra : le nom et le type de ses guichets.
- **Les questions en attente vers un registre, plafonnées (22/11/2026, décision seule : plus de politesse ; se défait)** : le dernier essai de la PR n° 20 (17:11 UTC) a dépassé la tolérance du débit (22 questions en une seconde vers un serveur du « .fr », 128 secondes au-delà de 10) et son garde-fou des échecs (15,35 % des domaines ; Quad9 n'en confirme aucun), avec le même code de mesure qu'un essai tout vert une heure plus tôt. Quand les serveurs d'un registre répondent tard, le résolveur redemande chaque question en attente à leurs autres serveurs : 8 questions au plus attendent désormais leur réponse à la fois parmi celles qui passent par les serveurs d'un même registre (`PARENT_EN_VOL`). Une place est prise avant le rythme du parent et son frein, et tenue jusqu'à la réponse, serveurs de la zone fille compris : le rythme garde ses six ouvertures par seconde tant qu'elles répondent en moins de 1,3 s en moyenne, mais une zone dont les serveurs ne répondent jamais occupe des places pendant jusqu'à 36 s (ses deux ouvertures, puis son SOA et la première question d'un de ses noms, 12 s chacune, jusqu'à l'abandon du client). Le plafond tient donc pendant la première passe seulement : les reprises, faites surtout de telles zones, vont sans lui (avec lui, une reprise de quelques centaines de zones mortes durerait près d'une heure). Le journal de la tâche dit, après la première passe, combien de questions sont passées par les serveurs parents, combien ont échoué et combien ont attendu une place. Une règle qui garderait le plafond pour les reprises d'un jour dégradé a été écrite puis retirée le même soir (trois relectures neuves : un seul taux pour tous les registres, un seuil trop près d'un jour ordinaire, une fin de reprise qui pouvait dépasser la limite de la tâche) ; elle pourra revenir, par registre, sur les comptes réels. Limites connues : après une première passe où les serveurs d'un registre ont mal répondu, les reprises rouvrent ses zones au rythme et sous le frein seulement, comme avant ce plafond ; la première passe n'a pas d'heure limite, et un jour où le plafond retient beaucoup, elle peut atteindre la limite de la tâche (330 minutes), qui finit alors annulée, ne publie rien et ouvre l'alerte. Et deux essais de PR se suivent à une heure d'écart au moins (règle de travail, piège 64).
- **L'arrêt d'urgence de la collecte (22/11/2026, décision seule : plus de politesse ; se défait)** : deux essais de suite (17:11 et 20:14) ont eu 15 à 17 % de domaines en échec en première passe, aucun confirmé par Quad9, avec des rafales au-delà de la tolérance ; au jour 2, un jour lent, à peine 0,6 % des zones étaient en échec. Désormais, en première passe, quand 15 % des 1 000 derniers domaines sont en échec (comptés comme pour le garde-fou des 2 % : zone, messagerie ou nom web), la collecte fait une pause de 10 minutes (les questions sont retenues, puis relâchées au rythme des noms), puis recompte ; un compte sous le seuil lève l'alerte ; au troisième dépassement de suite, ou à un dépassement après trois pauses dans la journée, elle s'arrête : plus aucune question sur les domaines de la liste (le client répond « ERREUR » sans rien demander), reprises sautées, contrôles de Quad9 arrêtés, et le garde-fou « collecte menée à son terme » garde le jour non publié (l'alerte s'ouvre comme pour tout garde-fou rouge). Après l'arrêt, seuls les témoins (posés à Quad9 en premier, puis à Knot et à Cloudflare) et 50 pannes au plus, reposées à Quad9, sont encore demandés, pour le diagnostic. Les jours 1 et 2 publiés avaient 0,7 et 1 % de domaines en échec, après leurs reprises. **Trois relectures neuves, le 22/11/2026.** La première a montré que l'arrêt n'était regardé qu'à la prise d'une nouvelle tâche (des questions partaient encore après), qu'une panne d'une minute aurait coûté le jour, que le compte allait plus loin que le garde-fou et que Quad9 restait interrogé ; elle conseillait de ne compter que les zones, ce qui aurait manqué la panne des essais (0,7 % de zones en échec, mais des noms web en échec : vérifié sur l'essai de 20:14). La deuxième a fait arrêter sur tout dépassement ultérieur, retenir les questions pendant une pause et les relâcher une à une ; l'arrêt attend depuis le troisième dépassement de suite, pour qu'une vraie panne d'une vingtaine de minutes chez un hébergeur ne coûte pas le jour. La troisième a fait plafonner les pauses à trois par jour (des pauses répétées mangent le temps des reprises), poser les témoins à Quad9 en premier et tirer le rythme de reprise de celui des noms.

- **La robustesse des workflows planifiés (22/11/2026, consigne du propriétaire, point 13, § 8 ; se défait)** : GitHub coupe les workflows planifiés d'un dépôt public après 60 jours sans activité. Chaque collecte planifiée, et la vérification de fraîcheur toutes les 6 heures, réactivent par l'API (permission `actions: write` sur une tâche à part) **seulement ceux que GitHub a coupés faute d'activité** : jamais un workflow désactivé à la main (le levier de politesse du point 17, § 3, relecture de la PR n° 25), jamais un workflow actif (GitHub enverrait alors les e-mails de ses exécutions planifiées au robot qui l'a réactivé, d'après sa documentation, à vérifier ; l'issue de fraîcheur reste l'alerte). Si l'un ne peut pas l'être, l'issue « Workflow planifié désactivé » s'ouvre, avec le geste ; la tâche de la collecte, elle, n'est jamais rouge pour cela (un avertissement). Une collecte de secours part à 15:17 UTC (GitHub a sauté celle de 03:17 et retardé celle de 09:47 le 22/11/2026) ; comme celle de 09:47, elle ne fait rien quand la mesure du jour a commencé ; les essais l'évitent comme les deux autres (60 minutes avant, 120 après).

- **Les décisions du propriétaire du 25/11/2026** (réponse aux points 18 à 26, recopiée dans le dossier du chantier) :
  - **La réécriture de l'historique de `donnees`**, et d'elle seule (`main` ne se réécrit pas) : un nom de personne y avait été publié par erreur les deux premiers jours (un seul fichier). Elle ne se défait pas ; elle est faite le 25/11/2026, avec ses preuves, et la seule interdiction du push forcé levée le temps de l'envoi, puis remise et vérifiée identique (GitHub a d'abord répondu deux erreurs à la remise : la règle a manqué environ 3 minutes, point 27). La copie de secours de l'ancien historique reste hors du dépôt, à supprimer au chantier 3 une fois le jour 6 vérifié.
  - **Plus aucun `/clear` demandé** : en cas de vrai blocage, `PASSATION.md` et un point qui s'ouvre par « BLOCAGE », et le reste continue (`CLAUDE.md`).
  - **La première vue de l'Atlas reste à 15 requêtes** (point 18, Q2 A) : 10 demandaient de retirer une graisse de police, un changement visible.
  - **La fin du chantier 2 le soir même** : le jour 6 tourne sans surveillance ; ce qui en dépend (G.1 sur ses données, la préversion porte ouverte, le contrôle de la première collecte en deux moitiés) passe au chantier 3, avec la relecture des textes par le propriétaire (E.5, sa décision du 23/11/2026).

- **La vérification mensuelle des copies épinglées (22/11/2026, consigne du propriétaire au point 13, § 8)** : le 3 de chaque mois, `copies.yml` lit les étiquettes de l'image de Knot Resolver (Docker Hub), la Public Suffix List (publicsuffix.org) et la fiche du COG (data.gouv.fr), robots.txt lu d'abord, une requête par source ; une version plus récente ouvre l'issue « Copie épinglée à renouveler ». Fiches 12, 42 et 48 du registre complétées avant tout usage. Premier passage à la main, le 22/11/2026 : l'image et le COG à jour, la Public Suffix List plus récente (2026-11-21 contre 2026-11-19 épinglée).

### Décisions prises seul au chantier 3 (annoncées aux points ; chacune se défait)

- **Le compte personnel** ne passe plus que par un script qui vise l'ancien dépôt par défaut (point 01).
- **Le port local 3101** (le 3100 est à l'autre projet du propriétaire), écrit aussi dans `.claude/rules/tests.md` (points 01, 04).
- **Les alertes** partent par l'envoi d'e-mails de Cloudflare vers la boîte déjà vérifiée du propriétaire (point 01) ; le jeton : son geste.
- **Chaque contrôle rallume les workflows planifiés** (GitHub les éteint après 60 jours sans activité) (point 01).
- **Mentions légales** : l'option anonyme seule (point 01).
- **La mention de l'IA** en tête de chaque page de texte et au pied de chaque page (point 01).
- **Outscale** : la société de détention intermédiaire n'est plus un maillon de la chaîne (point 01).
- **Les données structurées** nomment Sovermap comme organisation, sans nom de personne (point 01).
- **Un plan du site**, au pied de chaque page (RGAA, deux moyens d'atteindre chaque page) ; **« Administration centrale »** pour quatre entrées de la liste des ministères qui n'en sont pas ; la légende de la constellation dit « siège retenu » ; la page Accessibilité sur le modèle de la DINUM ; les menus en listes (point 02).
- **SEC EDGAR** lue à la main (point 02 ; écart du registre dit).
- **Les 15 branches en 7 PR** (10 déploiements par jour au plus) (point 02), puis 10 PR.
- **La production construite par Vercel** (pas sur les machines de GitHub) ; sa CLI en deux fichiers vérifiés par leurs empreintes (points 03 et 06, relectures de la PR n° 8).
- **L'anglais préparé en local**, publié après l'ouverture (point 03) ; le menu compact jusqu'à 816 px avec « FR · EN » (point 03, planche au point d'ouverture).
- **Les pages 2, 3… d'une société** hors de l'index des moteurs (point 03).
- **Le déménagement le 29/11**, le jour 8 comme dernier jour publié (point 04).
- **La PR n° 2 fusionnée** sans attendre les 7 jours de ses versions (vérifiées juste avant) (point 04) ; **la CLI de Vercel 68.0.0** prise avant ce délai (écart dit dans `SECURITY.md`).
- **La branche `donnees`** protégée contre la suppression et la réécriture, faute de pouvoir la réserver au robot des Actions (point 04).
- **Google-Extended et Applebot-Extended** refusés sur les radiographies ; **la règle d'urgence (a) lue comme un rythme** ; **www** sur les adresses génériques de Vercel ; **DMARC `p=reject`** ; **le RNE de l'INPI** après l'ouverture ; **le formulaire de « Comparer »** aux contrôles du site ; **les 307** pour ce que décident les données du jour (point 06).
- **I.0 bis** : la parade au pare-feu pour les clés nommées que Next.js nettoie ; ce qui n'a ni nom ni valeur à viser reste dit (30/11/2026).
- **`Cross-Origin-Resource-Policy: same-origin`** (G.1, 30/11/2026).
- **La règle du pare-feu publiée juste avant la fusion** qui l'attend, hors de 19:20 à 23:00 UTC (relecture de la PR n° 11 ; `tasks.md`, I.0 bis) (point 07).
- **Les PR gardent les numéros de GitHub** (Dependabot a pris le n° 9) ; le texte de chaque PR dit son ancien numéro (point 07).
- **La page Confidentialité ne dit des documents de Vercel que ce qu'ils disent**, chaque citation lue deux fois ; le risque côté hébergeur (son accord de traitement écrit pour Pro et Enterprise, l'usage propre des journaux) dit au point 07 et au point d'ouverture, sans avis (30/11/2026).
- **`Referrer-Policy: same-origin`** (G.1, internet.nl ; 30/11/2026, fusion le 01/12) : rien ne part vers les sites cités.
- **Les outils d'entretien rangés dans le dépôt** (`scripts/entretien/`, PR n° 12) (L, 30/11/2026).
- **Plus de 9 déploiements le 30/11** seulement en urgence : la PR des outils, celle des en-têtes et celle de Dependabot fusionnées le 01/12.
- **La collecte du jour lancée par le robot** quand le planificateur de GitHub ne part pas (45 minutes après 09:47 dans le nouveau dépôt, où il ne part presque jamais ; une collecte plus tôt évite le chemin DNS dégradé de l'après-midi) (30/11/2026, piège 97).
- **Le navigateur ne reçoit que les textes qu'il montre** (`lib/i18n/navigateur.ts`, dans la branche de K, à fusionner après l'ouverture ; 30/11/2026) : −40 Ko de JavaScript.
- **Les données suivent la porte** (01/12/2026, relecture neuve de la branche d'ouverture) : ce que publie la collecte (l'état du jour, ses chiffres, ses fichiers ouverts, l'archive du mois, leurs Releases) ne se dit « publié », avec sa référence à citer, qu'une fois la variable `PORTE` des Actions posée à l'ouverture ; « en préparation » jusque-là (`pipeline/citer.ts`). La branche d'ouverture peut donc être fusionnée avant que la porte s'ouvre, sans qu'aucun fichier cite une adresse qui ne répond pas encore. L'accueil ne montre plus l'avertissement « en préparation » ; la page Données ne donne la référence que d'un état publié, celle d'`etat.json` mot pour mot. Se défait en revenant à l'état publié sans condition.
- **Le pare-feu refuse toute méthode autre que GET et HEAD** (`GROUPES_METHODES`, PR n° 13, 30/11/2026) : le CDN ne garde que ces deux méthodes, une autre rendrait la page à chaque demande et atteindrait le traitement des Server Actions (l'attaque simulée, sur un build local) ; le site n'en reçoit aucune (un test le lit dans le code). Se défait en retirant le groupe de la règle.
- **La question du point 05 (Brevo)** : tranchée par le propriétaire au point 05 (Brevo, avec son compte), ci-dessus ; les messages 1, 3, 4 et 5 de l'annexe partis le 02/12/2026 (point 10, ci-dessus).

### Décisions prises seul au chantier 4 (annoncées au journal du chantier ; chacune se défait)

- **Une mesure arrêtée ne ferme plus la journée** (03/12/2026, partie B.1 et B.3 du chantier 4 ; remplace la règle « un jour ne se mesure qu'une fois » du point 13, § 8, du propriétaire, qui avait perdu les jours 6, 9 et 13 et la journée du 03/12 à un seul accroc de réseau, les départs de 09:47 et de 15:17 lisant « jour commencé ») : trois départs par jour au plus, jamais moins de 150 minutes après le dernier début ; une journée publiée, ou une mesure gardée pour demain, ferme toujours le jour. Ce n'est que la première étape de B.3 : la reprise par points de reprise, les nouveaux essais, la pause du disjoncteur et la publication partielle suivent.
- **Les référentiels 0.7 et 0.5** (04/12/2026, partie D ; la table des sociétés passe à 116 entrées (109 avec les lots 1 à 3 de la recherche, 7 de plus avec le lot 4), celle des AS à 97 lignes) : (1) une présidence relevée à Sirene ne donne qu'un lien « probable », jamais le second producteur d'un lien ; (2) la presse est une source de contrôle (fiche 59) et un document de plus de deux ans se cite en note (fiche 58) ; (3) un sommet ne s'écrit qu'avec une source qui le dit (la déclaration de l'entité ou de la société elle-même ; et, depuis le lot 6, pour une société cotée, le rapport annuel, les comptes ou la page d'actionnariat de la société elle-même qui donnent la répartition de son capital sans actionnaire de majorité ni de contrôle, « capital dispersé » : le sommet est alors « probable », jamais « confirmé », la répartition citée en note) ; sinon la chaîne s'arrête sur « maison mère non trouvée au 04/12/2026 » (NFrance Conseil, Owentis, IP-Max, puis, avec le lot 4, Sewan derrière Ikoula Net, Alwaysdata, Evolix, Eyona et Over-Link : aucun effet sur le « non déterminé » tant que leur sommet manque), la date de la recherche s'écrivant dans le champ optionnel « mere_cherchee_le » de chaque entrée à maison mère non trouvée ; (4) la mère directe de Gandi et d'O2switch n'étant écrite nulle part, leur lien vers Total Webhosting Solutions B.V. est « probable » ; (5) **à confirmer par le propriétaire** : la fiche 32 lit à la main les dirigeants personnes morales (jamais les personnes physiques), la fiche 23 laisse le RDAP du RIPE valoir les fichiers « split » pour six AS, et (lot 4) la fiche 39 permet de télécharger **une seule fois** un rapport annuel dont le `robots.txt` de l'hôte ne ferme pas l'adresse (le délai demandé attendu, 20 Mo au plus ; un site fermé reste à la main) ; (6) lot 4 : la presse et un groupe qui parle de sa filiale ne comptent pas pour deux producteurs (le lien d'Ikoula Net vers Sewan est « probable », alors que le relevé du lot disait « confirmé »), et GLEIF citant le même document que le rapport annuel n'est pas un second producteur (le lien de Neurones vers Host Développement, donc la chaîne de Cloud Temple, est « probable » ; son lien vers Neurones, lui, est « confirmé ») ; la SAS de Valence qui préside Axess Groupe se désigne par son SIREN. Chacune se défait (par une version nouvelle des référentiels).
- **Les référentiels 0.8 et 0.6** (04/12/2026, partie D, lot 5 de la recherche ; la table des sociétés passe à 143 entrées (27 de plus), celle des AS à 115 lignes (18 de plus : AS8723, AS44407, AS30238, AS1307, AS16347, AS196763, AS16552, AS15418, AS2486, AS8362, AS39729, AS197816, AS8839, AS39588, AS52129, AS12008, AS206002, AS197033)) : (1) **ce que le lot établit** : des chaînes jusqu'à un sommet, toutes « probable », pour ITS Integra (par ITS Group jusqu'à ITS Participations), Linkt (Altitude), Nordnet (Orange), Key-Systems (Team Internet Group plc, Royaume-Uni : le lien lui-même est « probable »), Fasthosts Internet Limited (United Internet AG) et Vercara (DigiCert, Inc.) ; Cisco Systems, Inc., DigiCert, Inc. et l'Afnic au sommet de leur chaîne ; (2) **ce qu'il laisse non établi**, sur « maison mère non trouvée au 04/12/2026 » : Adista, Tiggee LLC, SDV6TM, Mimecast Services Limited, Scalair, Koesio Groupe, Combell NV, la holding d'Etix Everywhere et Thoma Bravo (leur AS reste « non déterminé » tant que leur sommet manque ; seules Tiggee LLC et Proofpoint, établies hors d'Europe, sont classées « hors d'Europe » par leur propre siège) ; trois liens ne sont pas écrits : Tiggee LLC vers DigiCert (aucun document ne nomme Tiggee LLC), Mimecast Services Limited vers Mimecast Limited (aucun document, et le pays du sommet n'est écrit nulle part) et Combell NV vers team.blue EquityCo (son pays n'est écrit par aucune source) ; (3) décisions prises seul, **à confirmer par le propriétaire** : (a) un document de plus de deux ans ne confirme jamais ; seul, officiel ou de la société, il soutient au plus un « probable » avec son âge écrit (six liens : fiche 58) ; la presse et un cabinet ne soutiennent rien seuls (Adista) ; (b) la fiche 37 retient la lecture publique d'une page de Companies House à la fois et exclut le registre des personnes à contrôle notable (son autorisation n° 28 dit « jamais le registre des bénéficiaires effectifs ») : la page lue avant cette décision n'est pas une source, et le lien de Fasthosts reste « probable » ; (c) les trois lignes d'ARIN (AS30238, AS16552, AS12008) citent IPtoASN (fiche 18), non ARIN, retenu en contrôle seulement (fiche 23) : corrigé à la relecture du 04/12/2026 ; (d) l'AS15418 est relié à son titulaire, Fasthosts Internet Limited, et non à IONOS SE ; l'Afnic s'écrit « Afnic (association) », jamais « société » ; (e) deux sources nouvelles au registre : les documents de l'AMF par la DILA (fiche 67) et le Journal officiel de l'UE avec les décisions de la Commission (fiche 68) ; (4) **à lire à la main pour lever** : les communiqués de DigiCert, d'IDIA Capital Investissement et de Montefiore, les mentions légales de Linkt, les comptes d'ITS, d'Etix, d'Adista, de SDV6TM et de Scalair, le registre du Luxembourg pour team.blue EquityCo, le rapport annuel de Cisco et le document d'enregistrement universel d'Orange. Chacune se défait (une version suivante).
- **Les référentiels 0.9 et 0.7** (04/12/2026, partie D, lot 6 de la recherche ; la table des sociétés passe à 169 entrées (26 de plus), celle des AS à 144 lignes (29 de plus : AS137, AS174, AS789, AS1241, AS1257, AS1303, AS1942, AS2088, AS2199, AS2471, AS2635, AS3257, AS6821, AS8399, AS12337, AS12566, AS12844, AS13223, AS15967, AS20473, AS22612, AS36864, AS36924, AS43249, AS44136, AS44297, AS49434, AS49544, AS210403)) : (1) **ce que le lot établit** : neuf AS reliés à une société déjà au référentiel (six à `renater`, un à `sfr`, un à `bouygues-telecom`, un à `sewan`) ; des chaînes jusqu'à un sommet, toutes « probable », pour Makedonski Telekom AD-Skopje (par Stonebridge Communications AD Skopje et Magyar Telekom Plc. jusqu'à Deutsche Telekom AG) et Tele2 Sverige AB (Tele2 AB) ; des sommets : The Constant Company, LLC et Groupe LWS (personnes physiques), Luminess (une famille, d'après la seule déclaration « entreprise familiale » de la société), noris network AG, GTT Communications, Inc. (des fonds), le Consortium GARR (**une association**) et le Conseil de l'Europe (**une organisation internationale**), jamais des « sociétés » ; (2) **ce qu'il laisse non établi**, sur « maison mère non trouvée au 04/12/2026 » : i3D.net, FBW Networks, ICODIA, Namecheap, Afribone Mali, GVA Côte d'Ivoire, Oderland Webbhotell, Automattic, nazwa.pl, BC Partners LLP (derrière Nova, par United Group B.V.) et Cogent Communications, LLC : leur AS reste « non déterminé » tant que leur sommet manque, sauf celui d'une société établie hors d'Europe (« hors d'Europe » par son propre siège, § 5) ; l'**AS777 n'est pas écrit** (aucune organisation au RIPE) ; quatre liens ne sont pas écrits : i3D.net vers Ubisoft, Cogent Communications, LLC vers une maison mère, GVA Côte d'Ivoire vers un groupe et Oderland vers des co-propriétaires ; (3) décisions prises seul, **à confirmer par le propriétaire**, chacune se défaisant : (a) le document d'enregistrement universel d'Ubisoft, lu sur un hôte dont le `robots.txt` répond 403 (« AccessDenied »), est traité comme fermé aux robots et n'est pas cité : la copie est effacée, et i3D.net s'écrit sans maison mère (fiche 39) ; (b) **la SEC** : un flux de la liste des dépôts de Cogent, sous `/cgi-bin/browse-edgar`, a été lu alors que le `robots.txt` de `www.sec.gov` ferme `/cgi-bin`, et le numéro du dépôt en a été tiré : le lien de Cogent Communications, LLC vers une maison mère est retiré, et rien du 10-K ni de l'annexe 21 n'est cité ; la fiche 36 retient la SEC seulement pour les chemins `/Archives/` et la documentation, jamais `/cgi-bin` ; (c) la chaîne de la Commission européenne pour Nova (United Group B.V., BC Partners LLP) est écrite « probable », sans sommet : GLEIF (fiche du 20/03/2026) dit « personnes physiques », ce qui ne concorde pas avec la décision du 29/04/2025, les deux pouvant être vraies à leur date ; (d) le lien de Makedonski Telekom AD-Skopje vers Deutsche Telekom AG repose sur les documents d'un seul groupe, dont les comptes audités de la société (« probable ») ; (e) le Conseil de l'Europe s'écrit avec la France, pays de son siège, et la nature « organisation internationale » ; (f) les lignes d'ARIN et d'AFRINIC citent IPtoASN (fiche 23) ; (g) une relation de GLEIF dont le statut de validation n'est pas relevé ne compte pas comme second producteur (Tele2 Sverige AB reste « probable ») ; (h) une source nouvelle au registre : les textes fondateurs des organisations et associations (fiche 69) ; (i) **quatre sommets à confirmer**, écrits « probable » sur la déclaration ou la répartition de la société elle-même (règle du point 0.7 (3), élargie) : Deutsche Telekom AG (page d'actionnariat : flottant 71,41 %, Bund 14,22 %, KfW 14,37 %), Tele2 AB (rapport annuel : 19,8 % du capital et 27,0 % des droits de vote au premier actionnaire, aucun autre à plus de 10 %), noris network AG (« owner-managed », déclaration de la société, sans répartition) et GTT Communications, Inc. (un communiqué de 2023 : des gestionnaires de fonds détiennent ensemble la majorité, sans part ni société mère ; deux directeurs associés entrent au conseil, dont un de Lone Star) ; chacun se retire en « maison mère non trouvée » ; (4) **à lire à la main pour lever** : le formulaire 10-K de Cogent (ses filiales et ses actionnaires, par une adresse permise), le document d'enregistrement universel d'Ubisoft (page de la société, par le propriétaire), le rapport annuel 2025 de United Group B.V., les mentions légales de Namecheap, les registres du commerce (FBW Networks, ICODIA, noris network AG, Afribone Mali, Oderland Webbhotell, nazwa.pl), le rapport annuel 2025 de Canal+ SA et l'objet `aut-num` de l'AS777 dans l'interface web du RIPE. Chacune se défait (une version suivante).
- **Les référentiels 0.10 et 0.8** (04/12/2026, partie D, lot 7 de la recherche ; la table des sociétés passe à 208 entrées (39 de plus), celle des AS à 175 lignes (31 de plus : AS42, AS16101, AS16128, AS20738, AS20900, AS21342, AS24961, AS28768, AS34235, AS34948, AS37963, AS39104, AS39790, AS42655, AS42848, AS43128, AS44273, AS47300, AS48854, AS50446, AS50897, AS60781, AS62371, AS198610, AS202933, AS203391, AS204818, AS204835, AS209136, AS328126, AS328411)) : (1) **ce que le lot établit** : l'AS21342 relié à `akamai-international-bv` ; des chaînes jusqu'à un sommet, toutes « probable », pour Agarik (Atos), WIIT AG (par WIIT S.p.A. jusqu'à WIIT Fin S.r.l., une personne physique), Proton AG (la Proton Foundation, **une fondation**) et Comlink et Hosteur (Nubevia, Evolem Plateforme II, une SAS de Lyon : une famille) ; au sommet par leur nature, jamais des « sociétés » : l'INRS (**une association**), la Cnaf (**un établissement public**), IMT Atlantique (**une école d'un établissement public**) et la Commission européenne (**une institution de l'Union**, pays écrit : la Belgique, celui de son siège) ; des chaînes qui s'arrêtent sur une maison mère sans sommet : Host Europe GmbH (GoDaddy Inc.), Web4U (Meralm Bidco AB), Webtasy (DHH S.p.A.) et LeaseWeb Netherlands B.V. (Ocom B.V.) ; (2) **ce qu'il laisse non établi**, sur « maison mère non trouvée au 04/12/2026 » : OrdiPat, Heart Internet, IMS Networks, Alpilink Cloud, ITinSell Cloud, Claranet SAS, Hangzhou Alibaba Advertising, Oxeva, Meralm Bidco AB, ON-LINE Ltd, DHH S.p.A., GoDaddy Inc., team.blue Denmark, Datacampus, Ocom B.V., Beget, Cloud DNS, Orange Tunisie, Gulfsat Madagascar et WoodyNet, Inc. (leur AS reste « non déterminé » tant que leur sommet manque, sauf celui d'une société établie hors d'Europe : « hors d'Europe » par son propre siège, § 5) ; l'**AS777 n'est toujours pas écrit** ; sept liens ne sont pas écrits : Heart Internet vers Your.Online, **Orange Tunisie vers Orange**, Meralm Bidco AB vers Perwyn, Claranet SAS vers Claranet Group Limited, l'entité titulaire de l'AS37963 vers Alibaba Group Holding Limited, team.blue Denmark vers le groupe team.blue, **Oxeva vers un sommet** (la frise de 2022 ne dit pas qu'aucune société est au-dessus) ; (3) décisions prises seul, **à confirmer par le propriétaire**, chacune se défaisant : (a) **Heart Internet** : aucun document lu ne dit que la société titulaire de l'AS est détenue par Your.Online (la vente de l'activité par GoDaddy en 04/2024 ne dit pas qui est le titulaire, et l'annexe 21.1 de GoDaddy cite encore une « Heart Internet Limited ») : « maison mère non trouvée » ; (b) **Orange Tunisie** : Orange n'y détient que 49 %, sans contrôle (son propre document), et 51 % vont à une société nommée « Investec » : la société s'écrit sans maison mère, aucun lien vers `orange` ; (c) **GoDaddy Inc.** : Host Europe GmbH est reliée à GoDaddy Inc. (« probable », l'annexe 21.1 d'un 10-K, fiche 36) mais aucun sommet n'est écrit : le 10-K lu ne donne pas la répartition du capital (règle du « capital dispersé », méthode § 9.14) ; (d) **Meralm Bidco AB** : le lien de Web4U vers Meralm Bidco AB repose sur le seul registre tchèque (« probable » : le relevé de recherche écrivait « confirmé » avec un conseil de 2022, qui ne compte pas), et le lien vers Perwyn n'est pas écrit ; (e) **Comlink** : une présidence lue à Sirene (NUVEM) ne soutient qu'un « probable », la presse locale n'est citée qu'en note ; (f) **la Proton Foundation** s'écrit au sommet de Proton AG sur la seule page de la société (« probable » : la presse ne compte jamais) ; (g) **WIIT Fin S.r.l.** s'écrit « une personne physique » sur la déclaration de la société cotée elle-même, un seul producteur, et **Oxeva** n'a plus de sommet écrit (relecture neuve des lots 7 et 8 : la frise dit seulement le rachat de sa participation par des personnes physiques, et « par des sociétés de portefeuille » vient de Sirene) ; **une relation de GLEIF corroborée sur les comptes du groupe n'est pas un second producteur** (WIIT AG et LeaseWeb Netherlands B.V. sont « probable » : règle du lot 8, plus bas) ; (h) la **Commission européenne** s'écrit avec la Belgique, pays de son siège, comme le Conseil de l'Europe avec la France ; (i) une source nouvelle au registre : le registre tchèque **ARES** (fiche 70 ; deux requêtes ont été faites avant sa fiche, écart dit) ; (j) trois fichiers de la SEC sous `/Archives/` ont été lus sans l'adresse de contact que la SEC demande (comme au lot 6 : fiche 36, jamais `/cgi-bin`) ; (k) l'accueil de `www.heartinternet.uk` a été lu hors du script de politesse, et le `Crawl-delay: 120` de `www.web4u.cz` respecté sur une seule page (fiche 58) ; (4) **à lire à la main pour lever** : la fiche publique de la société n° 15319281 au registre britannique (Heart Internet), les comptes d'Orange Tunisie ou le registre tunisien, les mentions légales de Datacampus (fermées aux robots), le site d'Agarik (injoignable), les comptes déposés de Claranet SAS, d'Alpilink Cloud et d'IMS Networks, les communiqués de la Bourse italienne pour DHH S.p.A., un second document sur le rachat d'Oxeva, les fiches ARES de Meralm Bidco AB et de Miss Group, l'objet `aut-num` de l'AS777 au RIPE, et les registres nationaux de Beget, de Cloud DNS, d'ON-LINE Ltd et de Gulfsat Madagascar. Chacune se défait (une version suivante).
- **Les référentiels 0.11 et 0.9** (04/12/2026, partie D, lot 8 de la recherche ; la table des sociétés passe à 259 entrées (51 de plus), celle des AS à 221 lignes (46 de plus, de l'AS766 à l'AS42929 ; six à des clés déjà là : `renater` ×3, `vercara-llc`, `combell-nv`, `mimecast-services-limited`)) : (1) **ce que le lot établit** : des chaînes jusqu'à un sommet, toutes « probable », pour Telia (Telia Company AB), NTT, One Hungary (par trois holdings jusqu'à 4iG Plc), Swisscom (Swisscom AG), ONATi (l'Office des postes et télécommunications de la Polynésie française), Orange Romania (Orange) et SRR (SFR, sur une gérance inscrite à Sirene) ; au sommet par leur nature, jamais des « sociétés » : Red.es (**une entité publique d'entreprise**), l'institut de l'Université de Lettonie (**un institut scientifique**), VNPT (**une entreprise d'État**) et l'Office de la Polynésie française (**un établissement public**) ; des chaînes qui s'arrêtent sur une maison mère sans sommet : Level 3 Parent (Lumen), N-able Technologies (N-able, Inc.), Aliénor.net (Aquitem, FIDUCIAL Informatique), České Radiokomunikace (Communications Investments Holdings s.r.o.), Seeweb et Plus Hosting (DHH S.p.A.) ; (2) **ce qu'il laisse non établi**, sur « maison mère non trouvée au 04/12/2026 » : vingt-sept sociétés (la liste est dans le statut du fichier) ; l'**AS777 et l'AS1273 ne sont pas écrits** (aucune organisation au RIPE) ; dix liens ne sont pas écrits : Ntirety vers 11:11 Systems, Lion Resources vers un groupe, Canal + Telecom vers Canal+ Antilles et Bolloré Participations SE, APX Intégration vers VINCI Energies, Zayo Infrastructure France, ACTIVE 24 et Team Blue Carrier vers leurs groupes, IBM Cloud vers International Business Machines Corporation, Iron Mountain Data Center vers Iron Mountain, BLUE vers Adrenaline Holding ou Lucent Holding SAS, Communications Investments Holdings s.r.o. vers Cordiant Digital Holdings Two Limited ; (3) décisions prises seul, **à confirmer par le propriétaire**, chacune se défaisant : (a) **les liens « probable-faible »** (un nom d'hôte, une déclaration seule peut-être périmée, un nom, une appartenance de groupe, un accord non réalisé) ne s'écrivent pas : la société s'écrit avec son identité établie et « maison mère non trouvée » ; **une présidence ou une gérance** inscrite à Sirene donne un « probable », jamais un « confirmé » (règle de la 0.7, fiche 58) : SRR vers SFR et Comlink vers Nubevia sont écrits « probable », la note disant ce qu'est le lien ; (b) **les États actionnaires** : la Confédération suisse, majoritaire dans Swisscom (50,95 %), est le sommet, écrit comme un contrôle (jamais « société », pays de l'État) ; les États minoritaires (Suède 41,06 % dans Telia, Japon 35,83 % dans NTT, Hongrie 37,9 % de la holding télécoms de 4iG, Roumanie 20 % dans Orange Romania) ne sont jamais un contrôle : la chaîne s'arrête sur la société cotée, écrite « **sans actionnaire majoritaire** » (jamais « capital dispersé » quand l'État est le premier actionnaire à plus de 30 %), sommet « probable, à confirmer par le propriétaire », la part de l'État à la note et, pour NTT, la phrase du rapport (« the largest shareholder, has the power to exert considerable influence ») ; 4iG Plc a pour sommet une personne physique (52,7 %, que la société dit dans son rapport et que le référentiel ne nomme pas) ; (c) **ONATi et l'Office de la Polynésie française** s'écrivent avec le pays FR : **aucun précédent** dans les référentiels pour une collectivité d'outre-mer hors de l'Union (les deux seules entités d'outre-mer déjà écrites, Canal + Telecom en Guadeloupe et SRR à La Réunion, sont des départements : « FR ») ; l'index et le registre de l'AS disent « PF », qui rangerait la société « hors d'Europe » au lieu de « France » : **choix à confirmer par le propriétaire** ; (d) **IBM Cloud** s'écrit sous le nom du titulaire d'IPtoASN, sans lien vers IBM, et **Ntirety** sans lien vers 11:11 Systems (le communiqué de l'acquéreur ne nomme pas l'entité rachetée) ; (e) **České Radiokomunikace** : le lien vers Communications Investments Holdings s.r.o. est « probable » (le relevé écrivait « confirmé » avec GLEIF, dont la relation n'est pas un second producteur) et Cordiant n'est pas écrit (aucun pays) ; (f) **APX Intégration** : le communiqué de 2015 annonce un accord soumis à l'autorité de la concurrence, non sa réalisation : le lien vers VINCI Energies n'est pas écrit (le relevé le proposait « probable ») ; (g) **Aliénor.net** et **ONATi** : l'exception du lot 5 de la fiche 58 sert pour un document de la société elle-même de près de quatre ans et de près de trois ans, « probable », l'âge dans le titre de la source ; (h) **une relation de GLEIF, même corroborée sur les comptes déposés du groupe, n'est pas un second producteur du lien** : seul un producteur sans lien avec la société (un registre officiel de détention, la décision d'une autorité, les comptes d'un autre groupe) en est un ; Seeweb, WIIT AG, LeaseWeb Netherlands B.V., Key-Systems (lot 5) et Cloud Temple (lot 4) sont ramenés à « probable » ; 33 autres liens des lots 1 à 5 comptaient encore GLEIF comme second producteur : **alignés le 04/12/2026 par décision du propriétaire** (reste : 0, voir les référentiels 0.12 ci-dessous) ; (i) des sources nouvelles ou complétées au registre avant usage (fiches 23, 31, 32, 36, 39, 58, 69 et 70), et la règle de la fiche 36 rappelée : tout nouveau fichier de la SEC se lit avec l'adresse de contact dans l'agent (autorisation 28) ; (j) **écarts de politesse dits** : des redirections suivies sans relire le `robots.txt` du chemin final (relu pour Swisscom ; même hôte à l'arrivée pour Telia, SFR et 1111systems ; **changement d'hôte pour kyberio**, dont le `robots.txt` n'avait pas été lu, relu à la relecture du 04/12/2026 : `/impressum` permis), quatre requêtes ARES faites avant que la fiche 70 couvre le lot, deux fichiers de la SEC sous `/Archives/` lus sans l'adresse de contact que la SEC demande (comme aux lots 6 et 7), et le `Crawl-delay` de `1111systems.com` lu à tort à 3 600 secondes pour tous les robots (il est de 10 secondes pour `*` : une seule page lue) ; refusés et respectés : `www.ntt.com` (`robots.txt` en 403), `annuaire-entreprises.data.gouv.fr` ; (4) **à lire à la main pour lever** : le rapport annuel de Canal+ SA, les comptes d'Altice France pour SRR, les comptes de Lucent Holding SAS pour BLUE, les mentions légales de Neuronnexion et d'Artefact, le registre britannique pour Cordiant Digital Holdings Two Limited, les registres nationaux de kyberio, d'Aruba, de DinaHosting, de Glesys, de Paratus, de PT Graha Multimedia Nusantara, de Handy Networks et de Cybercon, la répartition du capital de Lumen, d'Oracle, de Fortinet et de N-able, l'objet `aut-num` de l'AS777 et de l'AS1273 au RIPE. Chacune se défait (une version suivante).
- **Les référentiels 0.12** (04/12/2026, partie D, tour suivant ; la table des sociétés passe de 259 à 260 entrées (Cogent Communications Holdings entre), celle des AS à 221 lignes) : (1) **GLEIF n'est plus un second producteur** (décision du propriétaire, réponse aux points 11 et 12 : « GLEIF comme second producteur : aligne les 33 liens des lots 1 à 5 », qui passent à « probable ») : **aligné le 04/12/2026 par décision du propriétaire**, ce qui change le chiffre « 33 » en « 0 ». Un script jetable relit les sources de maison mère de chaque société ; trente-deux liens (douze liens et vingt sommets, la liste au point 17 de la méthode) passent de « confirmé » à « probable » : la source de GLEIF va à la note avec son statut, aucune autre source n'étant un registre de détention, la décision d'une autorité ou les comptes d'un autre groupe ; Antin Elephant Bidco B.V. et Oditop perdent aussi leur seconde source de groupe (un cabinet d'avocats ; l'actionnaire du même groupe) pour la même raison ; Radware Ltd. n'est pas un lien (maison mère « non déterminée », le désaccord reste montré). **Un chiffre publié baisse** : la première collecte qui emploie la 0.12 le dit à son journal (les chaînes des grands groupes passent à « probable »). Test : aucun lien ne compte une source de GLEIF avec une autre (`tests/referentiels-societes.test.ts`).
- **Cogent, la version 0.12 encore** (04/12/2026 au soir, réponse du propriétaire aux points 11 et 12 : « le 10-K de l'exercice 2025 est sous /Archives/ (permis) » et son adresse) : l'adresse du dépôt est lue par un chemin permis, un fichier à la fois, avec l'adresse de contact que la SEC demande (fiche 36 ; le `robots.txt` d'abord) ; la table des sociétés passe à 260 entrées : le lien de `cogent-communications-llc` (AS174) vers `cogent-communications-holdings` est écrit, « probable » (l'annexe 21.1 et la note 1 du 10-K : un seul producteur, la déclaration du groupe), et Cogent Communications Holdings, Inc. est recréée sans sommet (l'article 12 du 10-K renvoie à la procuration de 2026 : aucune répartition du capital lue). **L'écart de la fiche 36 est levé** (l'adresse vient du propriétaire, lue sous `/Archives/`), celui du flux `/cgi-bin` du lot 6 reste dit. La ligne de l'AS174 ne change pas. Test : `tests/referentiels-societes.test.ts`.
- **La licence du dossier de l'AMF, et Ubisoft** (04/12/2026 au soir, réponse du propriétaire aux points 11 et 12) : (1) la page du Référentiel de l'organisation administrative de l'État que le propriétaire a donnée affiche « Licence Ouverte / Open Licence » (`fr-lo`) et sa description « licence ouverte v2.0 » : la fiche 4 était exacte ; ce n'est pas le jeu de l'AMF ; (2) le jeu de data.gouv.fr qui décrit `echanges.dila.gouv.fr/OPENDATA/AMF/` est **INFO-FINANCIERE**, sous « Licence Ouverte / Open Licence » : **la réserve de la fiche 67 est levée** (« retenue » sans réserve, sous la règle plus étroite de Sovermap : faits, citations de moins de 15 mots, aucun nom de personne) ; la paternité que la licence exige n'est pas encore affichée à la page Données : ligne à ajouter dans une PR du site, **option recommandée** ; (3) le document d'enregistrement universel 2025-26 d'Ubisoft n'est pas dans ce dossier (mis à disposition sur le site de la société le 06/07/2026) : le lien d'i3D.net vers Ubisoft n'est pas écrit, et **le geste est laissé au propriétaire** (lire le document dans un navigateur : l'adresse est à la fiche 67).
- **RouteViews, C.5** (04/12/2026 au soir, réponse du propriétaire aux points 11 et 12 : la page de leurs licences, enregistrée dans un navigateur puisque leur `robots.txt` la ferme) : leurs conditions sont « Commercial Terms of Use for RouteViews BGP Data Services » : CC BY 4.0, **ni signature, ni compte, ni paiement, ni limite aux usages non commerciaux** ; la mention de la paternité (une phrase type avec un lien vers `www.routeviews.org`), **le logo de RouteViews** et une description type sont demandés, et la licence est révocable. **Décision : retenue en contrôle seulement** (fiche 26) : l'accès automatique reste fermé (`archive.routeviews.org`, `Disallow: /`), les fichiers de routage sont très gros et RIS donne déjà le contrôle du réseau ; **aucun code, aucune donnée, aucun téléchargement** ; l'usage comme seconde source du réseau demanderait une autre PR (lecture des fichiers MRT, mention, et le logo, un choix visible : trois propositions au propriétaire). La question posée à RouteViews le 02/12/2026 reste en attente de réponse.
- **La méthode 0.4 : un « non déterminé » dit sa raison, et une maison mère introuvable est comptée à part** (04/12/2026, D.2 du chantier 4 ; décisions prises seul, à corriger par le propriétaire) : (1) un **hôte de serveur de noms ou de messagerie qui ne répond pas** est laissé hors du verdict de sa couche et listé à part (`muets`) ; un **domaine dont aucun hôte ne répond** sort du dénominateur des chiffres et se compte dans « ne répondent pas », comme un nom web ; un hôte qui répond sans adresse (« le nom n'existe pas ») n'est pas muet ; (2) un verdict « non déterminé » porte sa **raison** quand la collecte la connaît (une fiche d'avant la 0.4 n'en a pas ; le schéma des enregistrements, version 3, accepte le champ optionnel sans changer de version), écrite dans la fiche (nom, serveurs de noms, messagerie, et chaque hôte) et dans les chiffres : `mere-non-trouvee`, `exploitant-inconnu` (un réseau sans société reliée, qui passe devant : on ne peut rien chercher au-dessus), `adresse-incomplete` (une famille d'adresses sans réponse), `sans-adresse`, `desaccord` (le résolveur de contrôle), `sources-insuffisantes` ; elle survit au raccourcissement d'une fiche de plus de 3 Ko, qui ne cache donc plus la cause ; (3) une **société connue dont la maison mère reste introuvable** (`mere: "non-determinee"`, avec `mere_cherchee_le`, le jour de la recherche) n'est jamais rangée dans la catégorie de son propre siège (ce serait supposer la maison mère dans le même pays) : le verdict de catégorie reste « non déterminé » (sauf si le siège propre de la société est lui-même hors de l'Union européenne : le site est alors compté hors UE, règle C2-4 inchangée, et sa raison reste « maison mère non trouvée »), mais la part est **comptée à part** dans le chiffre-titre et les chiffres des couches (`mereNonTrouvee`, `mereNonTrouveePourcent`), et la fiche montre le pays de la société et « maison mère non trouvée au JJ/MM/AAAA » ; **la somme des deux parts est l'ancienne part « non déterminé »** (dit sur la page Méthode, avec son effet chiffré à la première collecte de la 0.4) ; (4) les pages des territoires disent « ne répond pas ce jour-là » pour un nom sans réponse (`repond` dans l'index des départements) ; (5) un « sommet de chaîne » exige toujours une source qui le dit. Restent pour la 0.4 : le titulaire d'un AS donné par le registre Internet régional quand aucune société n'est reliée (soumis à la fiche 22 du registre : le RIPE seul, avec ses conditions), les référentiels v0.7. `pipeline/classement.ts`, `couches.ts`, `publication.ts`, `docs/methode.md` § 2, 4, 11.
- **Corrections et choix du 04/12/2026, pris seul (chantier 4, F, G, H ; à corriger par le propriétaire)** : (1) **F.8** : une entrée de la liste des ministères qui n'est pas un ministère le dit dans la liste (« Administration centrale »), sans la ranger à part ; (2) **F.9** : une page de texte de cinq sections titrées ou plus s'ouvre par son sommaire (une liste numérotée, chaque titre mène à sa section) : un élément de contenu, pas un changement d'aspect de la charte ; (3) **F.12** : la place de la note du curseur « Le chiffre, jour après jour » est réservée tous les jours, et le numéro de méthode n'y est nommé que le jour où la méthode a changé (les règles bougent aussi avec les référentiels et la copie d'IPtoASN) ; (4) **F.15** : chaque champ et chaque ressource du `datapackage.json` porte `description_en` à côté de sa description française (un test refuse un champ sans elle), et le fichier des domaines gagne la colonne `undetermined_reason` ; (5) **F.16** : le glossaire définit une fois les catégories et « au sommet de sa chaîne » ; (6) **G.4** : `robots.txt` a trois groupes : les robots d'entraînement (radiographies et mentions légales refusées), les robots des assistants d'IA (mentions légales seules refusées), tous les autres (tout permis) ; les mentions légales ne sont pas dans `llms.txt` ; le pare-feu ne change pas ; (7) **H.2** : l'article 50 du règlement sur l'IA relu le 04/12/2026 sur les pages de la Commission (FAQ du 24/07/2026, page des lignes directrices mise à jour le 1/12/2026) ; la mention n'est plus sur « À propos » (la présentation du site) ni sur le Glossaire (une liste de définitions) ; elle reste sur la Méthode et « Pourquoi ça compte » jusqu'à la relecture du propriétaire (`RELECTURE-TEXTES.md`, hors dépôt) ; `docs/juridique.md` § 2.6 dit la raison de chaque page.
- **Une sonde de santé avant chaque moitié, et la reprise de la seconde moitié** (03/12/2026, B.3 ; cause chiffrée par B.2 : 4 tâches de mesure sur 29 sont parties sur une machine dont le chemin vers les serveurs DNS perdait 19 à 27 % des questions, les autres 1,6 à 9,3 %, et chacune de ces quatre a perdu son jour) : avant sa première question, une moitié mesure 300 domaines tirés au hasard à 4 par seconde ; plus de 12 % en échec = chemin dégradé : aucun témoin « mesure commencée », aucune mesure, rien de publié, aucune alerte, et le départ suivant tire une autre machine. Une première moitié finie sans arrêt d'urgence laisse un témoin « complète » : le départ suivant ne mesure que la seconde (la règle des trois départs, aucun après 18:30 UTC, vaut pour les secondes moitiés seules, avec **une heure** d'écart et non 150 minutes : la seconde moitié dure jusqu'à deux heures et l'horloge relance trois heures après le début d'une exécution ; le témoin d'une seconde moitié est posé environ 130 minutes après ce début, un écart de 150 minutes aurait refusé le départ même que l'horloge donne ; relecture de la PR n° 37). La première moitié n'est reprise que si elle a été mesurée par le **même commit** de `main` que le nouveau départ (son témoin porte le commit ; sinon tout est refait, comme avant) ; la seconde moitié ne part que si la première a fini en succès (jamais après un échec ou une annulation de la première) ; quand la collecte ne repart plus (18:00 UTC, huit départs), l'issue « Collecte bloquée » le dit tout de suite, sans attendre le courriel de l'horloge à 36 heures ; un essai manuel ne relance jamais. `pipeline/sonde.ts`, `collecte.yml`.
- **Une sonde de santé avant chaque moitié, et la reprise de la seconde moitié** (03/12/2026, B.3 ; cause chiffrée par B.2 : 4 tâches de mesure sur 29 sont parties sur une machine dont le chemin vers les serveurs DNS perdait 19 à 27 % des questions, les autres 1,6 à 9,3 %, et chacune de ces quatre a perdu son jour) : avant sa première question, une moitié mesure 300 domaines tirés au hasard à 4 par seconde ; plus de 12 % en échec = chemin dégradé : aucun témoin « mesure commencée », aucune mesure, rien de publié, aucune alerte, et le départ suivant tire une autre machine. Une première moitié finie sans arrêt d'urgence laisse un témoin « complète » : le départ suivant ne mesure que la seconde (la règle des trois départs, aucun après 18:30 UTC, vaut pour les secondes moitiés seules, avec **40 minutes** d'écart (une heure d'abord ; relevé à la relecture neuve du 04/12/2026 : une heure aurait refusé le départ de l'horloge si la seconde moitié plantait moins de 14 minutes après son témoin) et non 150 minutes : la seconde moitié dure jusqu'à deux heures et l'horloge relance trois heures après le début d'une exécution ; le témoin d'une seconde moitié est posé environ 130 minutes après ce début, un écart de 150 minutes aurait refusé le départ même que l'horloge donne ; relecture de la PR n° 37). La première moitié n'est reprise que si elle a été mesurée par le **même commit** de `main` que le nouveau départ (son témoin porte le commit ; sinon tout est refait, comme avant) ; la seconde moitié ne part que si la première a fini en succès (jamais après un échec ou une annulation de la première) ; quand la collecte ne repart plus (18:00 UTC, huit départs), l'issue « Collecte bloquée » le dit tout de suite, sans attendre le courriel de l'horloge à 36 heures ; un essai manuel ne relance jamais. `pipeline/sonde.ts`, `collecte.yml`.
- **Le limiteur de débit appliqué, non seulement mesuré** (03/12/2026, B.2 : le 01/12, 96 % des secondes au-delà de 10 questions vers un même serveur venaient d'une seule zone tierce dont le résolveur posait une douzaine de questions DNSKEY pour chacune des nôtres ; plafond de poids de 6 instants, deux questions en vol qui se rencontraient : 24 à 32 en une seconde) : plafond de poids à 16 instants (une question qui coûte 12 prend 1,6 s de la cadence de 5 par seconde, 7,5 questions par seconde en moyenne), une seule question en vol dans une zone dont le coût mesuré atteint 4, et une zone dont le coût atteint 8 mise à l'arrêt pour la tentative après cinq échecs de suite. `pipeline/collecte.ts`, `docs/methode.md`.

- **La déclaration d'accessibilité est retirée** (04/12/2026, décision du propriétaire, réponse aux points 11 et 12, autorisation 35) : elle n'est pas obligatoire pour ce site, et « non conforme » serait faux en esprit et nuirait à sa crédibilité ; la page (FR et EN) et toutes ses références sont retirées, le travail d'accessibilité (WCAG 2.2 AA, RGAA 4.1.2 suivi, audit interne, tests) est gardé ; la raison est écrite à `docs/juridique.md` § 2.4.
- **Une nouvelle date atteint toutes les pages en une vingtaine de minutes, sans déploiement** (04/12/2026, signalement du propriétaire : trois minutes après la publication de 15:04 UTC, l'accueil français montrait encore « Dernière collecte : 02/12/2026 » et « il y a 55 h », alors que `/qualite` et `/en` montraient déjà le 04/12 ; décision prise seul, se défait en changeant deux constantes). **Cause** : chaque page porte la date de la dernière collecte (`Coque`), et trois durées s'ajoutaient : la page dans le CDN de Vercel (une heure, puis périmée un jour : `CACHE_AGREGAT` ; une fiche : un jour, puis périmée sept jours), l'état lu une fois par heure, et le cache de données de Next qui sert une entrée périmée une fois de plus pendant qu'il la relit : une page rendue juste après la publication gardait donc le jour d'avant, et le CDN la gardait à son tour (« il y a 55 h » restait même écrit dans la page). **Correction** : `etat.json` relu toutes les cinq minutes (`DUREE_ETAT_S`), et, quand la copie partagée a dépassé sa durée, lu chez GitHub pour la requête même au lieu de servir la copie périmée (`lib/donnees/lecture.ts`, `#rafraichir`) ; pages agrégées et pages de texte : cinq minutes puis cinq minutes périmées ; fiches : dix minutes puis dix minutes périmées (une trentaine de minutes au plus pour une fiche) ; GitHub garde lui-même un fichier cinq minutes. **Coût** (§ 11) : au plus 288 relectures d'`etat.json` par jour (56 Ko, 7 unités de 8 Ko chacune, en lecture et en écriture du cache de données : au plus 60 000 unités d'écriture par mois de plus, si la page était visitée toute la nuit ; l'estimation passe de 60 000 à 120 000 sur 200 000), et des rendus de plus seulement pour les pages visitées plusieurs fois en dix minutes ; la lecture directe de GitHub quand la copie partagée est périmée se fait par fonction (au plus deux lectures de plus par fonction et par cinq minutes avec celle de Next) ; à relire sur la page Usage de Vercel (Fast Origin Transfer, invocations, écritures) ; si un quota se tend, `DUREE_ETAT_S` passe à 600 (une constante) avant tout autre réglage. **Preuve** : `tests/donnees-lecture.test.ts` (la première page rendue après la durée de la copie partagée reçoit le nouveau jour, sans visite en plus ; le test échoue sur l'ancien code) et `tests/cache.test.ts` (aucune page ne reste plus de vingt minutes dans le CDN, fraîche puis périmée).

## 16. Questions pour plus tard (listées seulement)

- L'identité de l'éditeur dans les mentions légales.
- La politique envers les robots d'IA.
- Le branchement de sovermap.com et son DNS.
- L'adresse de contact sur sovermap.com, pour les corrections et pour les sources qui demandent un contact.
- La demande au producteur de la liste de référence d'une copie ouverte aux robots.
- Un dépôt citable avec DOI (par exemple Zenodo).
- « Comparer deux ministères ».

## 17. Chantiers suivants, et leur preuve de fin

| Chantier | Contenu | Preuve de fin |
|---|---|---|
| **T2 — Collecte quotidienne** | Pipeline v1 : résolveur (§ 9), sources en masse, branche `donnees`, témoins, hystérésis, disjoncteur, contrôle de fraîcheur, alertes. | 14 jours de suite publiés ; collecte de moins de 3 h ; moins de 2 % d'échecs ; disjoncteur et contrôle de fraîcheur déclenchés exprès une fois chacun. |
| **T3 — Référentiels** | Tables AS → société → maison mère → pays, sourcées ligne par ligne ; liste des CDN ; relevé SecNumCloud ; opérateurs de l'État rattachés à leurs domaines (D1). Liste officielle à jour : en attendant une copie ouverte aux robots, le propriétaire peut la télécharger lui-même dans son navigateur (licence etalab-2.0), une fois par trimestre au plus ; le fichier est daté et versé dans les données. Méthode 0.3 (décision de l’ARRÊT 2, § 15) : dépendance dès que la société qui sert le site ou sa maison mère ultime est hors de l’UE, le plus éloigné des deux sièges fait la catégorie et le fil ; proxys de sécurité traités comme des CDN, d’après la documentation de chaque fournisseur (Radware, F5, OGO Security ; Claranet à trancher). | Au moins 95 % des adresses du périmètre « État » en « confirmé » ; 10 domaines contre-vérifiés à la main, au moins 95 % d'accord. |
| **T4 — L'Atlas réel et les fiches** | Accueil 3D avec les vraies données ; pays, radiographie, ministère, société, journal, recherche ; budgets (§ 11). | e2e verts ; axe sans violation ; LCP ≤ 1,8 s ; quotas Vercel mesurés sur 30 jours sous la cible. |
| **T5 — Textes et pages légales** | « Pourquoi ça compte », méthode, glossaire, mentions légales, confidentialité, accessibilité (retirée le 04/12/2026), crédits, corrections ; relecture éditoriale du propriétaire. | Chaque page relue et datée ; chaque fait sourcé ; déclaration d'accessibilité publiée. |
| **T6 — Données ouvertes** | Téléchargements CSV et JSON, schéma, licence (D4), attributions, archives mensuelles. | Fichiers valides selon le schéma ; première archive mensuelle publiée. |
| ~~T7~~ | Numéro libre : l'anglais est passé en T11 (décision D5 du 19/11/2026). Les autres chantiers gardent leur numéro. | — |
| **T8 — Le domaine** | sovermap.com branché ; www redirigé en 308 ; CAA ; DNSSEC étudié ; adresse de contact ; surveillance du domaine (reprise d'un outil générique d'un autre projet du propriétaire). | `probe:prod` vert sur sovermap.com ; aucun enregistrement DNS orphelin. |
| **T9 — Avant l'ouverture** | Audit complet du dépôt ; attaque simulée de notre propre site ; vrais iPhone et Android ; lecteur d'écran. | Rapports d'audit et d'essais, défauts corrigés. |
| **T10 — Ouverture** | `SITE_INDEXING=open` ; sitemap ; Search Console ; réutilisation déclarée sur data.gouv.fr ; décision sur les robots d'IA. | Site indexé ; 30 jours d'usage sous les cibles du § 11. |
| **T11 — L'anglais** (D5, après l'ouverture) | Traduction des clés, relecture éditoriale, `hreflang` ; tout le site, de A à Z, avec un petit bouton FR / EN ; ensuite, chaque texte ajouté ou modifié l'est dans les deux langues dans le même commit, et la CI refuse un texte sans sa traduction (décision de l'ARRÊT 2 bis, § 15). | 100 % des clés traduites et relues. |

**Les preuves de fin à la fin du chantier 2 (25/11/2026)** :
- **T2** : faits, moins de 2 % d'échecs (jours 1 à 5 : de 0,05 % à 0,99 % de domaines en échec non confirmés), le disjoncteur et le contrôle de fraîcheur déclenchés exprès (issues n° 11 et 14, fermées). Restent : 14 jours de suite publiés (5 au 25/11/2026 : du 21 au 25) ; moins de 3 h : attendu de chaque tâche depuis le découpage en deux moitiés (PR n° 27), tenu par son essai, qui ne mesure qu'environ 7 % de la liste (7 610 noms), à prouver sur le jour 6 ; jamais tenu par la collecte entière (de 189 à 257 min).
- **T3** : faits, les tables sourcées ligne par ligne (référentiels 0.4 : 91 AS, 93 sociétés), les relais de sécurité, le relevé SecNumCloud, la méthode 0.3 ; la contre-vérification (C.9 : 121 concordances sur 121, plus que les 10 domaines et les 95 % demandés). Reste : 95 % « confirmé » (36,3 % au jour 5 ; les leviers : `tasks.md`, C.1).
- **T4** : faits, les e2e verts, axe sans violation sérieuse ni critique, un LCP de 568 à 628 ms (cible 1,8 s ; vraies données du jour 2, 23/11/2026). Restent : les quotas de Vercel mesurés sur 30 jours (la production reste fermée), et G.1 sur les données du jour 6.
- **T5** : faits, chaque page datée, chaque fait sourcé, la déclaration d'accessibilité écrite (`/accessibilite`, derrière la porte ; retirée le 04/12/2026). Reste : la relecture du propriétaire (E.5), au chantier 3, sa décision.
- **T6** : fait, les fichiers valides selon leur schéma (garde-fou de la collecte, F.3). Reste : la première archive mensuelle (F.2, F.4 : le 01/12/2026, ou au chantier 3).

**Les preuves de fin à la fin du chantier 3 (03/12/2026)** :
- **T2** : faits ; la collecte du dépôt public publiée chaque jour depuis le 30/11/2026 (le jour 6, le 26/11, n'a pas été publié ; le jour 9, le 29/11, s'est perdu au déménagement) ; échecs non confirmés de 0,05 % (jour 10) à 0,26 % (jour 12) des domaines ; l'horloge relance les départs que GitHub saute. Restent : 14 jours de suite (le 13/12/2026, si aucun jour ne manque) ; une collecte complète en moins de 3 h (256 min au jour 10, 245 min au jour 12).
- **T3** : faits, les référentiels 0.6 (des documents annuels et les annexes 21 de la SEC comme seconds producteurs) ; la contre-vérification du 30/11/2026 : 129 concordances sur 129. Reste : 95 % « confirmé » (52,0 % au jour 12 ; les maillons à un seul producteur : `tasks.md`, C.1).
- **T4** : faits, en production depuis le 02/12/2026 ; Lighthouse sur le site public (médiane de 5) : accueil 91 à 97, 100, 100, 100 ; axe sans violation sérieuse ni critique. Restent : les quotas de Vercel mesurés sur 30 jours d'usage public (vers le 01/01/2027) ; la vitesse de l'accueil depuis les pages anglaises (`journal-design.md`).
- **T5** : faits ; la relecture du propriétaire remplacée par sa liste de relecture de la version 1.0 (point 10), pour une 1.1.
- **T6** : faits ; la première archive mensuelle (novembre, faite avant l'ouverture : « en préparation ») ; la première publiée sera celle de décembre, le 01/01/2027.
- **T8** : fait (sovermap.com, HSTS de deux ans, CAA, DNSSEC, `contact@` et `security@`, DMARC à `p=reject`, la surveillance par les contrôles).
- **T9** : faits, l'audit neuf du site entier, l'attaque simulée, le lecteur d'écran virtuel ; pas de vrai téléphone avant l'ouverture (décision du propriétaire : la liste de relecture).
- **T10** : fait le 02/12/2026 : la porte et l'indexation ouvertes, les plans du site envoyés (Google, Bing, IndexNow), les robots d'IA écartés des radiographies (C3-2) ; pas de data.gouv.fr (décision du propriétaire). Reste : 30 jours d'usage sous les cibles.
- **T11** : fait le 03/12/2026 : toutes les pages en anglais sous `/en`, relues par deux relectures neuves.

**Organisation** (décision de l'ARRÊT 2 bis, 19/11/2026, § 15) : après T1, les chantiers T2 à T11 se font, dans cet ordre, en deux grands chantiers de plusieurs jours, avec un point toutes les deux ou trois heures ; le découpage est proposé dans le rapport final de T1. À ces points, les propositions de design se montrent en planches d'images, et en vidéo seulement quand il faut juger un mouvement (retouche de l'ARRÊT 2 ter, § 15).
