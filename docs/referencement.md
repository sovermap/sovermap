# Le référencement de Sovermap

Version du 22/11/2026, mise à jour le 29/11/2026 (les robots ; les données structurées ; les recherches ; les pages anglaises), le 04/12/2026 (l'étude des mots, § 8 ; les pages qui répondent et `llms.txt`, § 9) et le 23/12/2026 (moins de pages à l'index, § 3 ; la réponse dans la première phrase, § 9). Le site est ouvert et indexé depuis le 02/12/2026 (§ 7). Tant que l'indexation est fermée (un build local, une préversion), `robots.txt` interdit tout, chaque page porte `noindex, nofollow` (balise et en-tête `X-Robots-Tag`) et le plan du site est vide.

Rien ici ne recommande un hébergeur : les pages décrivent des dépendances, sans jamais dire qu'un site est « conforme » ou « non conforme » (`docs/juridique.md`).

## 1. Ce qui est en place

| Point | Où | Preuve |
|---|---|---|
| Adresse canonique absolue, venue de la configuration | l'origine du site (`lib/site.ts`, `NEXT_PUBLIC_SITE_URL`, `https://sovermap.com`) et l'en-tête de chaque page (`components/entete/EnTete.tsx`) | `e2e-site/site.spec.ts` : chaque type de page |
| Adresses en français, lisibles et stables ; en anglais, les mêmes après `/en` | `specs/001-sovermap/spec.md`, EX-26 ; `chemin` (`lib/i18n/langue.ts`) | `tests/anglais.test.ts` |
| Un titre unique, le sujet d'abord. « · Sovermap » le suit quand le tout tient en 70 caractères ; sinon, ce que la page contient passe avant le nom du site. L'accueil commence par le nom : « Sovermap — Qui héberge l'État ? ». Une description d'environ 155 caractères | `lib/titre-onglet.ts`, `lib/i18n/navigateur-entete.ts`, `lib/i18n/fr.ts`, `lib/i18n/en.ts` ; écrits par `components/entete/EnTete.tsx` | `tests/titre-onglet.test.ts`, `e2e-site/construction.spec.ts` (titre de 70 caractères au plus, sauf un nom plus long ; description de 50 à 180) |
| **Toutes les pages préparées, relues ensemble** : un titre et une adresse par page, les versions qui se répondent, les données structurées justes, aucun lien mort ni détour, aucune ancre qui manque, les plans du site complets, `robots.txt` d'accord avec eux | `scripts/lib/audit-pages.ts`, `scripts/audit-pages.ts` (sur une construction faite avec les données publiées) | `tests/audit-pages.test.ts`, `e2e-site/construction.spec.ts` (sur les données d'essai) |
| Un seul H1 par page | chaque page | `e2e-site/site.spec.ts` |
| Un seul nom par page : celui du menu est aussi celui du fil d'Ariane, du H1, du début de l'onglet et du plan du site | `lib/i18n/navigateur-coque.ts` | `tests/noms-des-pages.test.ts` |
| Une première phrase tirée des données du jour, qui répond à la question de la page, et que rien n'écrit à la main | `lib/donnees/phrases.ts`, `lib/i18n/reponses.ts` | `tests/phrases.test.ts` |
| Fil d'Ariane visible et `BreadcrumbList` | `components/coque/FilAriane.tsx` | `tests/fil-ariane.test.ts` |
| **Une seule phrase dit ce qu'est Sovermap** : son nom, ce qu'il mesure, comment, ce qu'il dit | `fr.site.definition` et `en.site.definition` (`lib/i18n/fr.ts`, `en.ts`) : la description de l'`Organization`, la page À propos, une question de « Questions et glossaire », le début de `llms.txt` et `llms-full.txt` ; le README et la description du dépôt (changée par le robot) | `tests/referencement.test.ts` |
| Aucune comparaison avec un autre site ou observatoire | tous les textes, `llms*.txt`, README | `tests/sans-comparaison.test.ts` |
| `WebSite` sur l'accueil | `components/atlas/Atlas.tsx`, `lib/referencement.ts` | `tests/referencement.test.ts`, `e2e-site/site.spec.ts` |
| Index des plans du site et sous-plans (50 000 adresses au plus chacun) | `app/sitemap.xml/route.ts`, `app/plans/pages.xml/route.ts`, `app/plans/radiographies.xml/route.ts` | `tests/referencement.test.ts`, `e2e-site/site.spec.ts`, `e2e/porte.spec.ts` |
| Plans fermés porte fermée ou indexation fermée | `lib/referencement.ts` (`robotsDe`), `lib/porte.ts` | `tests/referencement.test.ts`, `probe:prod`, `e2e/porte.spec.ts` |
| `hreflang` (fr, en, et x-default = la page française) sur chaque page proposée dans les deux langues, des deux côtés, et dans les plans du site ; aucun sur une page proposée en français seulement (§ 3), dont le lecteur garde le passage à l'anglais ; aucune porte fermée (les pages anglaises y répondent 404) | `components/entete/EnTete.tsx` et `plan` (`lib/referencement.ts`) | `tests/anglais.test.ts`, `tests/referencement.test.ts`, `e2e-site/site.spec.ts` |
| Liens internes (pays, sociétés, ministères, fiches) | Radiographie, pages des sociétés, des ministères et des pays, recherche ; « Questions et glossaire » (une réponse et un lien vers la page qui la prouve, par question) et « Citer Sovermap », liées du menu et du plan du site | `e2e-site/site.spec.ts` (le parcours des liens internes) |
| Pages qui répondent : `/questions-frequentes` et `/citer`, et leurs adresses anglaises après `/en` | `lib/i18n/fr-textes.ts`, `lib/i18n/en-textes.ts` (`QUESTIONS`, `questionsFrequentes`, `citer`), `components/pages/Reponses.tsx`, `lib/donnees/reponses.ts` | `tests/reponses.test.ts`, `e2e-site/site.spec.ts`, `e2e/porte.spec.ts` (la porte fermée), `probe:prod` |
| `/llms.txt` : résumé, chiffre du jour, référence à citer, fichiers du jour, pages qui répondent, résumé anglais | `lib/llms.ts`, `app/llms.txt/route.ts` | `tests/llms.test.ts`, `e2e-site/site.spec.ts`, `probe:prod` (porte ouverte) |
| `/llms-full.txt` : les pages de fond en un seul texte, en français puis en anglais (à propos, méthode, les enjeux, questions et glossaire, citer, données), statique | `lib/llms-full.ts`, `app/llms-full.txt/route.ts` | `tests/llms-full.test.ts`, `e2e-site/site.spec.ts`, `probe:prod` (porte ouverte), `lib/porte.ts` |
| Images de partage dessinées par le code, par type de page et par langue, sans tiers | `scripts/design/partage.ts`, `public/partage/` et `public/partage/en/` (une image fixe par type ; la page d'attente garde `public/partage.png`) ; `partageDe` (`lib/referencement.ts`) | `e2e-site/site.spec.ts`, `e2e/porte.spec.ts` |

**L'adresse canonique.** Elle ne garde jamais la requête : le mode expert de la Radiographie (`?mode=expert`) est la même page que le mode simple. Seule exception : une page de la liste d'une société au-delà de la première (`/societes/<clé>?page=2`) est sa propre adresse canonique, car elle montre d'autres domaines ; elle porte son numéro dans son titre (« page 2 sur 5 ») et reste hors de l'index des moteurs (`noindex, follow`) : ils suivent ses liens vers les radiographies, et chaque société n'offre qu'une page à une recherche (le parcours du jour 8, le 29/11/2026, trouvait le titre de la première page sur chacune). Une fiche préparée à la construction (chaque société, région et département, et une partie des Radiographies : `docs/quotas.md`) ne lit pas la requête : une clé qu'elle ne lit pas (`utm_source`, `fbclid`) sert le même fichier, et un nom qu'elle n'a pas préparé (le même domaine écrit en capitales, un autre nom de territoire) répond 404. Une page calculée à sa première visite (la Radiographie des autres domaines, les communes, les groupements, les vues) dont l'adresse n'est pas celle de la page (une clé qu'elle ne lit pas, une valeur qu'elle n'emploie pas, ses clés dans un autre ordre, un domaine en capitales) répond 308 vers son adresse propre, avant toute lecture (`lib/adresse-propre.ts`) ; une page de liste qui n'existe pas ce jour-là, ou un ministère que la liste du jour n'a pas (« Comparer »), répond 307 (une décision du jour, qu'un moteur ne doit pas prendre pour définitive), après la lecture du jour. Les moteurs suivent ces redirections jusqu'à une seule adresse par page. Le CDN, lui, voit encore ce que Next.js nettoie avant la page (une paire vide `?&`, une clé `__proto__`, les clés propres à Next.js, une clé ou une valeur encodée) : sa parade est due avant l'ouverture (`specs/001-sovermap/tasks.md`, I.0 bis).

**L'accueil et la barre finale.** L'accueil a une seule adresse, `https://sovermap.com/`, avec sa barre, partout : la balise canonique, les `hreflang`, `og:url`, les plans du site, les données structurées et `llms.txt` (`tests/entete.test.ts`).

**Une page qui répond 404** ne porte jamais de règle `index` : Next écrit `noindex`, et une seconde balise `index, follow` la contredirait. L'adresse qu'aucune route ne sert (`app/global-not-found.tsx`) n'a que la balise de Next ; une page qui ne trouve rien (société, région, département, radiographie anglaise hors périmètre) pose elle-même `noindex, follow`. `e2e-site/site.spec.ts` lit chaque balise robots après l'affichage.

**Les plans du site.**
- `/sitemap.xml` : l'index, construit une fois au build (un fichier, aucune fonction, aucune donnée lue). Vide tant que l'indexation est fermée, comme la porte l'attend (`lib/porte.ts`).
- Une page proposée dans les deux langues y figure en français et en anglais (les mêmes adresses après `/en`), chacune avec ses deux versions et la française par défaut (`xhtml:link`, `hreflang` fr, en et x-default). Une page proposée en français seulement (§ 3) y figure une fois, sans alternative. Les pages elles-mêmes disent la même chose : la règle est écrite une seule fois (`lib/a-l-index.ts`), et `tests/a-l-index.test.ts` compare les plans et les pages.
- `/plans/pages.xml` : l'accueil, les listes, chaque ministère, chaque société que l'index garde, chaque pays qui sert au moins un domaine, les régions et les départements (en français), le journal et la page Qualité ; les pages de texte (hors mentions légales) y portent, depuis le 04/12/2026, le jour de la dernière révision de leur texte (`lastmod` : `revision` dans `lib/i18n/fr-textes.ts`, le même en anglais, un test le garde), pour qu'IndexNow envoie une page de texte le soir qui suit sa révision, les pages qui répondent comprises ; une page sans jour n'est envoyée qu'avec « tout » (`scripts/indexnow/regles.mjs`).
- `/plans/radiographies.xml` : les Radiographies des sites de l'État que les gens cherchent (environ 430, en français ; § 3), prises dans `index/domaines.json`, chacune avec le jour du dernier changement de sa page (`lastmod`) : celui où la collecte a publié un autre enregistrement pour le domaine ou pour son nom web. Le premier jour où ces dates sont publiées, un domaine inchangé prend la date de l'état de la veille (la plus tardive possible) ; ensuite, la date suit chaque changement.
- Les deux sous-plans sont préparés à la construction, avec les données du jour, puis servis par le CDN jusqu'à la publication suivante. Ils répondent 404 tant que l'indexation est fermée ; porte fermée, la porte répond 404 avant eux.
- Les adresses sont absolues et canoniques. Ni `changefreq` ni `priority` : Google les ignore.

## 2. Les données structurées : ce que Google en fait aujourd'hui

Documentation de Google Search Central, lue le 22/11/2026 (les pages n'affichaient pas leur date de mise à jour dans la lecture automatique).

| Type | À quoi il sert aujourd'hui | Décision |
|---|---|---|
| `BreadcrumbList` | Montre la place de la page dans le site, dans les résultats sur ordinateur | Gardé, sur chaque page sauf l'accueil |
| `WebSite` | Donne le nom du site dans les résultats (ordinateur et mobile) ; seulement sur la page d'accueil ; `name` et `url` exigés | Ajouté sur l'accueil, avec `name` et `url`. `alternateName` (depuis le 10/12/2026) : le nom, un tiret et la question, dans chaque langue (« Sovermap — Qui héberge l'État ? ») ; c'est le titre de l'accueil, pas un second nom : Google peut l'ignorer, sans effet sur le reste |
| Champ de recherche des liens annexes (`SearchAction`) | Retiré des résultats de Google : l'historique des modifications de Google Search Central (lu le 04/12/2026) dit, à la date du 29/11/2024, « Removed the sitelinks search box documentation » et « The sitelinks search box feature is no longer available in Google Search results » | Pas ajouté, et il ne pourrait pas l'être honnêtement : la recherche de Sovermap tourne dans le navigateur, sur un index statique, et n'a aucune adresse de requête (`?q=`) à déclarer |
| `FAQPage` | **Plus aucun résultat enrichi.** Lu le 04/12/2026 dans l'historique des modifications de Google Search Central : « This feature will no longer appear in Google Search results starting May 7, 2026 » (entrée du 8 mai 2026) et, à la date du 15/06/2026, « The FAQ rich result feature is no longer shown in Google Search results » ; la page de documentation sur `FAQPage` n'est plus servie (l'adresse renvoie à l'historique). Avant cela, depuis l'article de Google du 08/08/2023 (mis à jour le 14/09/2023) : « will only be shown for well-known, authoritative government and health websites. For all other sites, this rich result will no longer be shown regularly », et « there's no need to proactively remove it » pour le balisage existant | **Écrit depuis le 11/12/2026 sur « Questions et glossaire »**, sans en attendre de résultat enrichi : le type reste dans schema.org, d'autres lecteurs automatiques s'en servent, et il ne coûte rien. Il ne porte que les mots de la page (`jsonLdQuestions` de `lib/referencement.ts` ; `tests/donnees-structurees.test.ts`). Les questions restent d'abord écrites en clair, une section et une ancre par question |
| `Dataset`, sa propriété `citation` | Documentation de Google lue le 04/12/2026 : elle « Identifies academic articles that are recommended by the data provider be cited in addition to the dataset itself » et « Don't use this property to provide citation information for the dataset itself » (le jeu se cite par `name`, `identifier`, `creator`, `publisher`) | **Pas ajoutée** : la référence à citer (`etat.json`, champ `citer`) reste en clair sur les pages Données et Citer Sovermap ; un test garde `citation` absente (`tests/donnees-ouvertes.test.ts`) |
| `Organization` | Aide Google à reconnaître l'organisation, son logo dans les résultats et son panneau de connaissances | **Ajouté sur l'accueil** : Sovermap, l'adresse du site, son logo (`/apple-touch-icon.png`, 180 × 180) et son organisation GitHub (`sameAs`), dans un même `@graph` que `WebSite` (son `publisher`) ; aucune personne n'est nommée ; test : `tests/referencement.test.ts` |
| `Dataset` | Rend un jeu de données visible dans Google Dataset Search ; `name` et `description` (50 à 5 000 caractères) exigés ; `license`, `creator`, `distribution` recommandés | Ajouté sur la page Données, dans ses deux langues (`components/pages/Donnees.tsx`, `jsonLdDataset` de `lib/referencement.ts`) : sa licence, son créateur « Sovermap », ses fichiers CSV et JSON, sa couverture temporelle (le jour que décrivent les fichiers, remplacés chaque jour ; la série des jours est dans la branche donnees), sa date de mise à jour, l'accès gratuit ; test : `tests/donnees-ouvertes.test.ts` |

## 3. La politique d'indexation

Elle se défait d'une ligne, et n'agit qu'après l'ouverture : avant, tout est fermé. Refaite le 23/12/2026 : **moins de pages à l'index, toutes utiles**. Environ 1 200 adresses y sont proposées, au lieu de 5 000. Une page hors de l'index reste entière pour le lecteur, avec ses liens.

| Page | Français | Anglais | Pourquoi |
|---|---|---|---|
| Accueil, pages de texte, listes (ministères, sociétés, territoires, démarches, journal), données, qualité | `index` | `index` | Chacune répond à une question que rien d'autre ne traite sur le site |
| Chaque ministère | `index` | `index` | « Ministère des Armées : qui héberge ses sites ? » |
| Pays qui servent au moins un domaine | `index` | `index` | « Quels sites publics dépendent d'une société des États-Unis ? » |
| Sociétés qui comptent : celles qui servent un site de l'État, ou au moins 15 sites publics (256 sur 290) | `index` | `index` | « Qui est cette société, et quels sites publics sert-elle ? » Les autres ne disent presque rien : quelques communes, une société |
| Radiographies des sites de l'État que les gens cherchent (environ 430) | `index` | `noindex` | Voir la liste, plus bas. Une question sur un site français se pose d'abord en français |
| Régions et départements | `index` | `noindex` | « Bretagne : qui héberge les sites des collectivités ? » En anglais, la page est la même liste de communes sous d'autres titres |
| Les autres Radiographies de l'État (environ 1 580) | `noindex` | `noindex` | Le site d'une école ou d'un service local, peu cherché sous cette forme |
| Les autres sociétés | `noindex` | `noindex` | Trop peu à dire |
| Radiographies hors du périmètre « État » | `noindex` | n'existe pas | Près de 40 000 fiches d'un même modèle (§ 5) ; `robots.txt` les ferme (plus bas) |
| Pays sans aucun domaine | `noindex` | `noindex` | Une page vide n'apporte rien |
| Chaque jour du journal, comparaisons de deux ministères, communes, groupements | `noindex` | `noindex` | Un même modèle, des milliers de fois ; `robots.txt` les ferme (plus bas) |
| Mentions légales | `noindex` | `noindex` | Par la balise et par l'en-tête `X-Robots-Tag`. Elles nomment l'éditeur, qui ne veut pas que son nom remonte dans les moteurs (décision du 01/12/2026) ; liées du pied de page, hors du plan (`lib/hors-index.ts`) |

Toutes ces pages laissent suivre leurs liens (`follow`).

**Les sites que les gens cherchent** (`lib/donnees/sites-cherches.ts`, 439 domaines). La liste est un fichier du dépôt, écrit par `npx tsx scripts/sites-cherches.ts` à partir de copies du dépôt :
- les sites de l'État dont le Service d'information du Gouvernement publie l'audience (fiche 5 de `docs/sources.md`) ;
- les sites des démarches en ligne les plus utilisées (Observatoire de la DINUM) ;
- les 34 institutions qu'aucun ministère ne tient (`lib/donnees/institutions.ts` : l'Élysée, les assemblées, les hautes juridictions, les autorités indépendantes). La page des ministères les montre, avec un lien vers la fiche de chacune ;
- une liste courte écrite à la main (`scripts/lib/sites-cherches.ts`) : de grands services, des organismes de recherche, des musées et quelques autres sites.

Une fiche n'est à l'index que si son site est dans la liste **et** dans le périmètre de l'État ce jour-là. Neuf domaines de la liste n'y sont pas (`urssaf.fr`, par exemple) : leur fiche est préparée pour le lecteur, jamais à l'index. Après une mise à jour de la copie du SIG ou de l'Observatoire, refaire la liste avec le script : un essai rougit sinon (`tests/sites-cherches.test.ts`).

**Mise en œuvre.** `robotsDe(indexable)` (`lib/referencement.ts`) donne la règle de chaque page ; une page en `noindex` n'entre dans aucun plan du site. Une page fermée par `robots.txt` n'est plus lue, et son `noindex` non plus : une famille n'est donc fermée que si aucun index n'en garde une page. Une limite est connue, pour un site qui quitte le périmètre de l'État (§ 6).

**`noindex` ou `robots.txt` ?** (23/12/2026) Un moteur a un temps de visite limité. Le `noindex` ne le ménage pas : le moteur demande la page, puis la jette. Pour des pages qu'il n'a pas à lire, la documentation de Google conseille `robots.txt` (https://developers.google.com/crawling/docs/crawl-budget, lue le 23/12/2026). Elle pose aussi une réserve : `robots.txt` ne sert pas à déplacer le budget d'exploration vers d'autres pages, et Google ne l'y reporte que s'il atteint déjà la limite de ce que le site peut servir. Ces pages sont donc fermées pour de bon, parce qu'un moteur n'a pas à les lire et que chacune coûte un calcul ; rien ne promet que les autres seront plus lues. Famille par famille, vérifié dans la Search Console avant de fermer :

| Famille | Dans l'index | Choix pour les moteurs | Pourquoi |
|---|---|---|---|
| Communes, groupements | aucune | fermées | 21 788 pages, en deux langues, calculées quand on les demande |
| Comparaisons de deux ministères, jours du journal | aucune | fermées | Un même modèle ; ce qui compte est sur la page de chaque ministère et dans les Radiographies |
| Vues d'une page (`?mode=`, `?perimetre=`, `?page=`) | aucune | fermées | La page sans clé dit l'essentiel, et c'est elle qui est à l'index. La vue Expert (`?mode=expert`) d'un site de l'État n'est pas en `noindex` : son adresse canonique est la vue simple |
| Radiographies hors du périmètre « État » | aucune | fermées | 39 774 pages, calculées quand on les demande |
| Radiographies du périmètre « État » | oui, une partie | ouvertes, dans les deux langues | Une page dans l'index ne se ferme pas : le moteur doit la relire pour voir son `noindex`. Celle d'un site qui quitte le périmètre est relue si c'est un `.gouv.fr`, pas pour un autre domaine (§ 6) |
| Régions, départements en anglais ; petites sociétés | oui, une partie | ouvertes | Même raison : leur `noindex` doit être lu |
| Pays sans domaine, mentions légales | aucune | ouvertes | Peu de pages, et un `noindex` qui doit rester lu |

Une page fermée peut encore paraître dans les résultats par sa seule adresse, si d'autres pages y mènent (documentation de Google) : aucun autre site ne mène à ces familles, et leur `noindex` reste écrit pour qui les lit (pour la vue Expert d'un site de l'État, l'adresse canonique). Rien ne change pour le lecteur.

**La veille des pages clés** (depuis le 23/12/2026). Chaque soir, le contrôle quotidien lit vingt pages comme un moteur les lit (`scripts/controle/pages-cles.ts`) : l'accueil, les listes, les pages de fond, une fiche par grande famille, quatre pages anglaises. Une page est fermée si l'un de ces points manque :
- elle répond 200, sans refus du pare-feu ;
- elle ne se dit pas hors des index, ni dans la page ni dans un en-tête ;
- son adresse canonique est la sienne ;
- elle est dans un plan du site ;
- `robots.txt` l'ouvre à Google, Bing, Apple, DuckDuckGo, Qwant et Yandex.

Une page fermée deux jours de suite relance un déploiement de la tête de `main`, une seule fois. Si elle reste fermée le lendemain, une issue le dit, avec les seules pages fermées depuis deux jours. Un refus du pare-feu ouvre l'issue tout de suite : un nouveau déploiement n'y changerait rien. Quand Vercel répond à la place du site (une vérification du navigateur, trop de requêtes, le projet en pause), on ne sait rien de la page : ce jour-là ne compte pas. La CI fait le même contrôle avant chaque fusion, dans la construction elle-même, sur dix-neuf de ces pages (`e2e-site/construction.spec.ts`) : ses données inventées n'ont pas la vingtième, la fiche d'OVH.

## 4. Les recherches visées, et la page qui y répond

Les recherches viennent du projet, jamais d'un outil de Google (aucune extraction automatique de ses suggestions ni de ses tendances).

**Les quatre recherches du projet** (25/11/2026) :

| Recherche | Page qui répond | Pourquoi |
|---|---|---|
| sovermap | L'accueil (`/`) | Le nom du site, son titre, et les données structurées `WebSite` et `Organization` |
| cloud ministère france | `/ministeres`, puis `/ministeres/<nom>` | Chaque ministère, ses sites et qui les sert ; « Les enjeux » cite la doctrine « Cloud au centre » |
| cloud souveraineté france | « Les enjeux », puis `/pays/etats-unis` | Les textes (doctrine, loi SREN, SecNumCloud, CLOUD Act), cités et datés, puis les sites qui dépendent d'un siège hors de l'Union |
| hébergeur souveraineté france | `/societes`, puis `/societes/<clé>` | Les hébergeurs et les CDN qui servent les sites de l'État, avec le pays de leur siège et de leur maison mère, sans jamais les comparer ni les recommander |

**Les autres recherches visées** :

| Recherche | Page qui répond | Pourquoi |
|---|---|---|
| qui héberge les sites de l'État | L'accueil (`/`) | Sa question est le titre ; le chiffre, sa définition et les pays des sièges suivent |
| Ministère des Armées : qui héberge ses sites ? (et chaque ministère) | `/ministeres/<nom>` | Le titre est cette question tant qu'il tient en 70 caractères avec « · Sovermap » ; au-delà, il se réduit au nom (`lib/titre-onglet.ts`) ; la page donne chaque site, la société qui le sert et le pays du siège de sa maison mère |
| qui héberge impots.gouv.fr (et chaque site de l'État) | `/radiographie/<domaine>` | Le titre est « <domaine> : qui héberge ce site ? », la première phrase y répond ; chaque couche a sa source et sa date. À l'index pour les sites que les gens cherchent (§ 3) |
| sites publics hébergés par des sociétés américaines, CLOUD Act | `/pays/etats-unis`, puis « Les enjeux » (E) | La page dit le pays du siège, jamais l'emplacement des serveurs ; « Les enjeux » explique le CLOUD Act, chaque fait a sa source |
| souveraineté numérique de l'État, SecNumCloud | « Les enjeux » et Méthode (E) | Les textes, cités et datés ; la couche SecNumCloud des Radiographies |
| quels sites publics sert telle société (OVH, Cloudflare…) | `/societes/<clé>` | Les domaines servis, la chaîne de propriété et le pays du siège |

## 5. Les règles anti-spam de Google, relues le 22/11/2026

- **Contenu de masse** (« scaled content abuse ») : beaucoup de pages faites d'abord pour se classer, sans valeur pour le lecteur, quelle que soit la façon de les produire (par exemple, des pages générées en série sans rien ajouter, ou des contenus recopiés et assemblés).
- **Pages-portes** (« doorway abuse ») : des pages faites pour se classer sur des recherches voisines, qui mènent vers une page moins utile que la destination (par exemple, une page par ville qui renvoie toutes vers la même).
- Des pages faites sur un même modèle ne sont pas interdites en soi : chacune doit apporter quelque chose. D'où la politique du § 3 : seules sont proposées aux moteurs les pages qui répondent à une question réelle (un ministère, une société, un pays, un site de l'État) ; les fiches en série restent lisibles par tous, mais en `noindex, follow`.
- Jamais de texte caché, de mots-clés empilés, de pages-portes ni de liens achetés.

## 6. Les robots d'entraînement des IA

Décision du projet (25/11/2026) : les robots qui collectent des pages pour entraîner des modèles d'IA ne lisent pas les Radiographies ; les moteurs de recherche y lisent celles des sites de l'État ; les assistants qui lisent une page parce qu'une personne l'a demandé les lisent toutes. Les données restent sous Licence Ouverte : c'est une question de charge, pas de droits (aucun signal de réserve de droits).

**La liste**, lue le 29/11/2026 sur la page officielle de chaque société et relue le 11/12/2026 (les dix jetons du tableau et les quatorze des assistants sont inchangés ; une ligne par jeton ; la liste du code : `lib/robots-ia.ts`) :

| Jeton | Société | Page lue | Ce que dit la page |
|---|---|---|---|
| `GPTBot` | OpenAI | https://developers.openai.com/api/docs/bots | entraînement (`OAI-SearchBot`, la recherche, et `ChatGPT-User`, une personne, restent permis) |
| `ClaudeBot` | Anthropic | https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler | entraînement (`Claude-SearchBot` et `Claude-User` restent permis) |
| `CCBot` | Common Crawl | https://commoncrawl.org/ccbot | une archive ouverte du web (la page ne parle pas d'entraînement) ; gardé de la liste de départ (25/11/2026) |
| `Bytespider` | ByteDance | aucune page officielle trouvée le 29/11/2026 | gardé de la liste de départ (25/11/2026) |
| `meta-externalagent` | Meta | https://developers.facebook.com/docs/sharing/webmasters/web-crawlers | entraînement, entre autres (`meta-externalfetcher`, une personne, et `meta-webindexer`, la recherche, restent permis) |
| `Amazonbot` | Amazon | https://developer.amazon.com/amazonbot (modifiée le 26/10/2026) | ses données peuvent servir à entraîner des modèles d'Amazon (`Amzn-SearchBot` et `Amzn-User` restent permis) |
| `AI2Bot` | Allen Institute for AI | https://allenai.org/crawler | entraînement de modèles de langue ouverts |
| `MistralAI-Training` | Mistral AI | https://docs.mistral.ai/robots | entraînement (`MistralAI-User` et `MistralAI-Index` restent permis) |
| `ElevenlabsCrawler` | ElevenLabs | https://elevenlabs.io/docs/bots (lue le 12/12/2026) | collecte du contenu du web qui peut servir à entraîner ses modèles génératifs ; `ElevenlabsBot` (les pages qu'un client ajoute à son agent) reste permis ; la page ne dit pas si ce robot lit `robots.txt`, d'où aussi le refus du pare-feu sur tout le site |
| `Google-Extended` | Google | https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers | un jeton de `robots.txt` seulement (aucune requête, donc aucune charge en moins) : il dit si les pages que lisent les robots de Google servent à l'entraînement de Gemini, et aussi à l'« ancrage » de ses réponses (« grounding » : le contenu donné au modèle au moment où une personne pose sa question) ; `Googlebot` reste permis ; nommé dès la liste de départ (25/11/2026), gardé |
| `Applebot-Extended` | Apple | https://support.apple.com/en-us/119829 (publiée le 04/09/2026) | un jeton de `robots.txt` seulement (aucune requête) : il dit si les pages que lit `Applebot` servent à l'entraînement des modèles d'Apple ; `Applebot` reste permis ; nommé dès la liste de départ |

**Relecture du 11/12/2026** (pages officielles des éditeurs, `robots.txt` de chaque hôte lu d'abord) : les 24 jetons sont tels que leur éditeur les écrit ; la page de ByteDance reste introuvable, `Bytespider` est donc gardé refusé par prudence. Deux jetons de Google n'entrent pas dans la liste : `Google-Agent` et `Google-GeminiNotebook` (des agents qui lisent une page à la demande d'une personne), parce que Google écrit lui-même qu'ils ignorent en général `robots.txt` : une ligne qu'on ne lit pas ne protège rien. De même, `ChatGPT-User`, `Perplexity-User`, `Amzn-User` et `meta-externalfetcher` disent que `robots.txt` peut ne pas s'appliquer : le refus des mentions légales n'est donc pas garanti pour eux. Ni `OAI-AdsBot` ni `meta-externalads` (annonces) ni `Google-CloudVertexBot` (à la demande des propriétaires de sites) ne concernent Sovermap. À surveiller : un signal « pas d'entraînement » lisible par machine (brouillon de l'IETF) ; Anthropic le reconnaît depuis le 30/10/2026 (une règle qui nomme `ClaudeBot` l'emporte), Google dit le prévoir début 2027 ; rien à écrire dans `robots.txt` pour l'instant.

Non retenus : les robots de recherche et ceux qu'une personne déclenche (`Googlebot`, `bingbot`, `OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Perplexity-User`, `Applebot`, `Amzn-SearchBot`…) ; Cohere, qui dit sur sa page ne pas avoir de robot d'entraînement. Relue le 10/12/2026 : 21 jetons sur 22 vérifiés à la source (même écriture, même classement), `Bytespider` sans page officielle (gardé, source tierce) ; non ajoutés : `Google-Agent` et les autres récupérateurs « déclenchés par l'utilisateur » de Google (sans jeton de `robots.txt`, qu'ils ignorent en général), `OAI-AdsBot` et `meta-externalads` (publicité), `facebookexternalhit` (aperçus de liens), `GoogleOther` ; à revoir en mars 2027 : le groupe `__usage_ai-training` (brouillon individuel de l'IETF, que Google dit vouloir lire début 2027). La liste se relit au moins à chaque grande mise à jour du site.

**`robots.txt`**, indexation ouverte (`app/robots.ts` ; la politique est dans `lib/robots-ia.ts`) : quatre groupes. Un robot ne lit que le groupe qui le nomme (RFC 9309, § 2.2.1) ; dans un groupe, la règle la plus longue l'emporte (§ 2.2.2).

1. **Les robots d'entraînement** ci-dessus : aucune Radiographie, aucune des familles fermées du § 3, pas les mentions légales. Tout le reste leur est permis, sauf à ceux que le pare-feu refuse partout (plus bas).
2. **Les robots qui rassemblent des pages pour la recherche d'un assistant** (`OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`, `Amzn-SearchBot`, `meta-webindexer`, `MistralAI-Index`) : ils lisent ce que lit un moteur de recherche, moins les mentions légales.
3. **Les robots qui lisent une page parce qu'une personne vient de la demander** (`ChatGPT-User`, `Claude-User`, `Claude-Agent`, `Perplexity-User`, `Amzn-User`, `meta-externalfetcher`, `MistralAI-User`, `DuckAssistBot`), ou qui préparent l'aperçu d'un lien qu'elle partage (`facebookexternalhit`, `Twitterbot`, `LinkedInBot`, `Discordbot`, `TelegramBot`) : tout, comme cette personne, sauf les mentions légales, qui portent le nom de l'éditeur et que ces robots ne respectent pas tous quand on les marque `noindex`. Le nom du premier robot d'aperçu vient de la page de Meta, lue le 23/12/2026 ; les quatre autres sont ceux que portent leurs requêtes, sans page officielle lue ; celui de Slack dit sur sa page ne pas lire `robots.txt`.
4. **Tous les autres** (`*`, les moteurs de recherche d'abord) : tout, sauf les familles fermées du § 3. Ils lisent les mentions légales, pour y voir leur `noindex`.

**Les Radiographies des sites de l'État** sont ouvertes par leur nom : quelques lignes pour tout ce qui finit par `.gouv.fr`, une ligne pour chacun des autres (754 le 22/12/2026), écrites à la construction à partir de la liste du jour. Le fichier pèse environ 60 Ko (6 Ko compressé ; Google en lit 500).

Trois limites sont connues :

- **Un site qui quitte le périmètre de l'État.** S'il finit par `.gouv.fr`, sa fiche reste ouverte, et son `noindex` est lu. Sinon, sa ligne disparaît le jour même : un moteur qui avait la fiche à son index ne la relit plus, et ne voit ni le `noindex` de la page française ni le 404 de la page anglaise. L'adresse peut rester un temps dans ses résultats. C'est rare ; si le cas se présente, la suppression se demande dans la Search Console.
- **Une adresse avec un ajout** (`?utm_source=…`, `?fbclid=…`, une barre à la fin). Pour un `.gouv.fr`, elle est ouverte ; seule sa vue Expert (`?mode=`) est fermée. Pour les autres sites de l'État, seule l'adresse exacte est ouverte : les ouvrir toutes demanderait plus de mille lignes de plus. L'adresse exacte est celle des plans du site et des liens du site.
- **Une publication sans la liste des domaines.** À la construction, une liste qui ne se lit pas arrête tout : le site d'avant reste en ligne. Reste le cas d'une publication qui n'a pas ce fichier, ou qui l'a sous une autre forme : aucune Radiographie n'est alors fermée aux moteurs, et `probe:prod` le signale.

Les quatre adresses internes `/vues/`, `/preparees/`, `/en/vues/` et `/en/preparees/` (elles renvoient en 308 vers l'adresse publique, et aucun lien n'y mène) sont fermées dans les quatre groupes ; la ligne d'un site de l'État hors `.gouv.fr` y laisse passer sa seule fiche, qui renvoie à l'adresse publique. Les mentions légales sont aussi absentes de `llms.txt` et de `llms-full.txt`. `/radiographie-de-sovermap` n'est pas concernée. Les jetons d'OpenAI, d'Anthropic et de Perplexity ont été relus le 04/12/2026 sur leurs pages officielles, ceux d'Amazon, de Meta et de Mistral AI le 29/11/2026. `tests/robots-ia.test.ts` lit le fichier comme le veut la norme, robot par robot ; `probe:prod` lit celui de la production. Il vérifie que chaque groupe porte toutes les règles de la politique et aucune autre, puis que six moteurs (Google, Bing, Apple, DuckDuckGo, Qwant, Yandex) peuvent lire un exemple de chaque grande famille de pages de l'index, dont une fiche `.gouv.fr` et une fiche de l'État d'un autre domaine, prise dans `/plans/radiographies.xml`. Il ne lit pas toutes les fiches une à une.

**La règle du pare-feu de Vercel** : la même liste, pour les robots qui ne lisent pas `robots.txt` ; un refus du pare-feu ne compte ni en requêtes ni en transfert. Une seule règle personnalisée (l'offre Hobby en permet trois), seulement de vrais agents (pas les deux jetons de `robots.txt`), chacun borné (`ClaudeBot` n'attrape jamais `Claude-User`) ; les opérateurs de Vercel ignorent la casse. La même règle porte, en groupes « ou », la parade des adresses que Next.js nettoie avant la page (mesuré sur la préversion porte ouverte le 30/11/2026 : chacune serait une entrée neuve du CDN) : une clé `__proto__` ou `nextInternalLocale`, ou `_rsc` sans l'en-tête `RSC: 1` que les navigations de Next.js envoient avec elle (une autre valeur ne fait pas une requête RSC : la page serait rendue en entier) ; une paire vide (`?&`), les clés à préfixe (`nxtP…`, `nxtI…`) et un `_rsc` inventé avec `RSC: 1` n'ont ni nom ni valeur à viser : ils restent : c'est une limite connue. Elle refuse enfin toute méthode autre que GET et HEAD : le CDN de Vercel ne garde que les réponses à ces deux méthodes (sa documentation, mise à jour le 14/09/2026), une autre rendrait la page à chaque demande (l'attaque simulée du 30/11/2026, sur un build local : POST, PUT et DELETE répondaient 200 avec la page), et le site n'en reçoit aucune : un test cherche dans tout le code que suit Git une route d'une autre méthode, une Server Action (la directive « use server »), un formulaire envoyé en POST, un dossier `pages/` et une adresse de rapport dans les en-têtes. `probe:prod` et le contrôle dans Edge vérifient aussi, dans les deux états de la porte, que le pare-feu laisse passer un HEAD et une navigation de Next.js (`_rsc` avec `RSC: 1`). **Depuis le 12/12/2026** (quota de Vercel), des groupes « ou » (quatre aujourd'hui) refusent les clients gourmands : tout le réseau de Meta (AS32934), sauf `/robots.txt`, les aperçus de liens que génère une personne (`facebookexternalhit`, `Facebot`, `meta-externalhit`, WhatsApp) et les deux assistants que `robots.txt` accueille (`meta-webindexer`, `meta-externalfetcher`) ; les autres numéros d'AS de Meta ne sont pas visés tant que la mesure n'y montre rien ; et `ElevenlabsCrawler`, sur toutes les adresses. Mesure : sur les dernières 24 heures du pare-feu, plus de la moitié des requêtes venaient du réseau de Meta (avec des noms de navigateurs ordinaires, presque aucune servie par le cache) et une part notable d'`ElevenlabsCrawler`. Le troisième groupe est `MJ12bot` (le robot de Majestic, qui compte les liens entre sites) : une fois le réseau de Meta refusé, le trafic de la dernière heure montrait 251 requêtes par heure de ce robot, chacune une page rendue en entier. Le quatrième est `GoogleOther` (le robot générique de Google, pour la recherche et les essais de ses équipes : ce n'est pas `Googlebot`, il n'alimente aucun résultat de recherche et, selon la page de Google, il décharge `Googlebot`) : 208 requêtes par heure dans le même relevé, et `Googlebot` reste permis. Le cinquième, le refus des Chrome périmés (un agent de bureau qui se disait Chrome 140 à 154, posé le 13/12/2026 contre une flotte qui rendait environ 890 pages en six heures), a été **retiré le 14/12/2026** : il refusait aussi de vraies personnes (la version stable de Chrome est la 160, lue le 14/12 à l'API VersionHistory de Google, et un poste géré peut avoir des mois de retard). Un défi le remplace, sur les seules pages calculées à leur première visite (plus bas) : jamais le refus d'une version de navigateur (`docs/urgence.md`, § 2). À lever (retirer les quatre autres groupes) quand l'usage de Sovermap reste sous la moitié de la limite sept jours de suite ; les deux premiers groupes ont été posés à la main dans Edge le 12/12/2026, sur décision du projet du même jour, puis recopiés dans le code ; les deux suivants (`MJ12bot`, `GoogleOther`) sont entrés par le code, puis la règle a été republiée par `pare-feu.ts regle`, `apercu` et `publie`. Sa copie, sans secret (tirée de `REGLE_PARE_FEU_ENTRAINEMENT`, `lib/robots-ia.ts` ; un test garde les deux égales) :

```json
{
  "name": "Robots d'entrainement et adresses nettoyees",
  "description": "C3-2 : robots d'entrainement des IA hors radiographies ; I.0 bis : refus des cles que Next.js retire (__proto__, nextInternalLocale, _rsc sans RSC: 1) et des methodes autres que GET et HEAD ; quota : Meta, ElevenLabs, MJ12bot, GoogleOther.",
  "conditionGroup": [
    {
      "conditions": [
        { "type": "path", "op": "pre", "value": "/radiographie/" },
        { "type": "user_agent", "op": "re", "value": "(?:^|[^A-Za-z0-9-])(?:GPTBot|ClaudeBot|CCBot|Bytespider|meta-externalagent|Amazonbot|AI2Bot|MistralAI-Training|ElevenlabsCrawler)(?:$|[^A-Za-z0-9-])" }
      ]
    },
    {
      "conditions": [
        { "type": "path", "op": "pre", "value": "/en/radiographie/" },
        { "type": "user_agent", "op": "re", "value": "(?:^|[^A-Za-z0-9-])(?:GPTBot|ClaudeBot|CCBot|Bytespider|meta-externalagent|Amazonbot|AI2Bot|MistralAI-Training|ElevenlabsCrawler)(?:$|[^A-Za-z0-9-])" }
      ]
    },
    {
      "conditions": [
        { "type": "query", "key": "__proto__", "op": "ex" }
      ]
    },
    {
      "conditions": [
        { "type": "query", "key": "nextInternalLocale", "op": "ex" }
      ]
    },
    {
      "conditions": [
        { "type": "query", "key": "_rsc", "op": "ex" },
        { "type": "header", "key": "rsc", "op": "nex" }
      ]
    },
    {
      "conditions": [
        { "type": "query", "key": "_rsc", "op": "ex" },
        { "type": "header", "key": "rsc", "op": "neq", "value": "1" }
      ]
    },
    {
      "conditions": [
        { "type": "method", "op": "neq", "value": "GET" },
        { "type": "method", "op": "neq", "value": "HEAD" }
      ]
    },
    {
      "conditions": [
        { "type": "geo_as_number", "op": "eq", "value": "32934" },
        { "type": "path", "op": "neq", "value": "/robots.txt" },
        { "type": "user_agent", "op": "re", "value": "facebookexternalhit|Facebot|meta-externalhit|WhatsApp|meta-webindexer|meta-externalfetcher", "neg": true }
      ]
    },
    {
      "conditions": [
        { "type": "user_agent", "op": "sub", "value": "ElevenlabsCrawler" }
      ]
    },
    {
      "conditions": [
        { "type": "user_agent", "op": "sub", "value": "MJ12bot" }
      ]
    },
    {
      "conditions": [
        { "type": "user_agent", "op": "sub", "value": "GoogleOther" }
      ]
    }
  ],
  "action": { "mitigate": { "action": "deny" } }
}
```

**Les deux autres règles du pare-feu** : avec celle des robots d'entraînement, ce sont les trois règles de l'offre Hobby. (1) **Le défi des Chrome périmés**, posé actif le 14/12/2026 : un agent de bureau qui se dit Chrome 140 à 154, dans la forme réduite, passe une vérification sur les fiches (domaines, communes, groupements, sociétés, régions, départements) et sur la seule redirection de « Comparer » (les pages des paires sont préparées au build). Pour une fiche préparée, servie par le CDN, elle économise du transfert, non un calcul ; pour une fiche calculée à sa première visite, elle économise l'un et l'autre. Une personne la passe, avec le cookie technique que la page Confidentialité annonce ; un programme qui ne l'exécute pas ne coûte rien. Une flotte de ce genre demandait environ 15 000 fiches différentes en douze heures (14/12). Il remplace l'ancienne règle d'urgence (a), dont le mode défi de Vercel (« Attack Mode ») tient lieu. (2) **Urgence (b)**, posée désactivée : au-delà de 80 % d'une limite de Vercel, ou pour fermer la porte (`docs/urgence.md`), tout refusé sauf la page d'attente et ses fichiers. Leurs copies, sans secret (`lib/pare-feu.ts` ; un test les garde égales) :

```json
{"name":"Defi sur les fiches pour les Chrome perimes","description":"Quota : un Chrome 140 a 154 en forme reduite passe un defi sur les pages calculees a la premiere visite.","conditionGroup":[{"conditions":[{"type":"path","op":"re","value":"^/(en/)?((radiographie|communes|groupements|societes|regions|departements)/|ministeres/comparer/aller)"},{"type":"user_agent","op":"re","value":"(Windows NT|Macintosh|X11).*Chrome/(14[0-9]|15[0-4])\\.0\\.0\\.0"},{"type":"user_agent","op":"re","value":"Googlebot|Google-InspectionTool|Storebot-Google","neg":true}]},{"conditions":[{"type":"path","op":"re","value":"^/(en/)?((radiographie|communes|groupements|societes|regions|departements)/|ministeres/comparer/aller)"},{"type":"user_agent","op":"re","value":"(Windows NT|Macintosh|X11).*Chrome/(14[0-9]|15[0-4])\\.0\\.0\\.0"},{"type":"geo_as_number","op":"neq","value":"15169"}]}],"action":{"mitigate":{"action":"challenge"}}}
```

```json
{"name":"Urgence (b) : seulement la page d'attente","description":"E.7 et I.4 : tout est refuse sauf la page d'attente et ses fichiers ; desactivee hors urgence.","conditionGroup":[{"conditions":[{"type":"path","op":"re","value":"^/$|^/(?:robots\\.txt$|sitemap\\.xml$|icon\\.svg$|icon-96\\.png$|apple-touch-icon\\.png$|partage\\.png$|licenses/[A-Za-z0-9-]+\\.txt$|\\.well-known/security\\.txt$|_next/static/|_next/webpack-hmr$)","neg":true},{"type":"user_agent","op":"re","value":"Googlebot|Google-InspectionTool|Storebot-Google","neg":true}]},{"conditions":[{"type":"path","op":"re","value":"^/$|^/(?:robots\\.txt$|sitemap\\.xml$|icon\\.svg$|icon-96\\.png$|apple-touch-icon\\.png$|partage\\.png$|licenses/[A-Za-z0-9-]+\\.txt$|\\.well-known/security\\.txt$|_next/static/|_next/webpack-hmr$)","neg":true},{"type":"geo_as_number","op":"neq","value":"15169"}]}],"action":{"mitigate":{"action":"deny"}}}
```

**`/llms.txt`** (la convention de https://llmstxt.org) : ce qu'est Sovermap, les liens vers la Méthode, les Sources, la page Données, le code, et les fichiers complets du jour : il invite les IA à prendre un fichier plutôt que de lire 41 720 pages. Indexation fermée, une seule phrase ; porte fermée, 404. **Depuis le 04/12/2026**, indexation ouverte, le fichier donne aussi, avant les fichiers : le chiffre du jour (la date, « au moins X % des N sites de l'État qui répondent », le probable, le non déterminé) et la référence à citer, lus dans les données du jour par les fonctions des pages (`lib/donnees/reponses.ts`), jamais écrits à la main ; puis, après les fichiers, les pages qui répondent (questions et glossaire, citer, accueil, ministères, sociétés, territoires) et un résumé en anglais avec ses entrées. Il est préparé à la construction, comme les plans du site : une fois par publication. Si les données du jour ne se lisent pas, la construction s'arrête, et le fichier de la veille reste servi. Les mentions légales n'y figurent pas (testé : `tests/llms.test.ts`, `e2e-site/site.spec.ts`).

**`/llms-full.txt`** : les cinq pages de fond (à propos, méthode, les enjeux, questions et glossaire, citer) et la page des données, en un seul texte, français d'abord puis anglais, sous la même phrase qui définit Sovermap que `/llms.txt`. **Statique** : construit une fois, au déploiement, à partir des mêmes mots que les pages (`lib/i18n`), jamais réécrit à la main, sans aucune exécution de fonction par requête (le quota de Vercel, `docs/quotas.md`). Il ne porte aucun chiffre du jour : chaque chiffre est marqué « [nombre du jour] » ou « [date de la collecte] », et le fichier dit que le chiffre du jour est en tête de `/llms.txt`. Il ne nomme jamais les mentions légales (ni aucune page fermée aux robots d'IA : une phrase qui en porte le lien perd sa parenthèse, et le déploiement s'arrête si le lien est ailleurs). Indexation fermée : la phrase de `/llms.txt` ; porte fermée : 404. `/llms.txt` le cite en français et en anglais. `probe:prod` (porte ouverte) le vérifie : texte brut, les deux langues, citation par `/llms.txt`, aucune mention légale.

**IndexNow** : la clé est publique par nature, dans son fichier (`lib/indexnow.ts`, `public/`) ; porte fermée, 404. L'envoi des adresses commence à l'ouverture : chaque soir à 23:47 UTC, le workflow « IndexNow » (`.github/workflows/indexnow.yml`, `scripts/indexnow/`) envoie au point d'entrée commun (`api.indexnow.org`, que Bing, Yandex, Seznam et Naver partagent) les adresses du plan du site changées depuis la veille (leur `lastmod`), 10 000 au plus par envoi (documentation d'indexnow.org, lue le 29/11/2026) ; tant que le plan du site est vide (indexation fermée), il n'envoie rien. À l'ouverture, il se lance une fois, en robot, avec « tout » : toutes les adresses du plan. Aucun jeton, aucun paquet ; un refus d'IndexNow (400, 403, 422) rend l'exécution rouge, un « trop de requêtes » (429) attend le lendemain.

## 7. L'ouverture (02/12/2026) et ce qui reste

**Fait à l'ouverture** (le site ouvert à 15:22 UTC, l'indexation avec lui) :
- Google Search Console (propriété de domaine `sovermap.com`) : `https://sovermap.com/sitemap.xml` envoyé et lu le jour même (« Opération effectuée », 2 247 pages découvertes) ; l'accueil inspecté (« Cette URL n'a pas été indexée par Google ») et son indexation demandée (« ajoutée à une file d'attente d'exploration ») ;
- Bing Webmaster Tools : le même plan du site envoyé (« Envoyé », en traitement) ;
- IndexNow : les 2 247 adresses envoyées à 16:20 UTC (HTTP 200), après un premier refus à 15:28 (HTTP 403 : la clé pas encore vérifiée, `specs/001-sovermap/pieges-connus.md`, 105) ; ensuite, chaque soir, les adresses changées ;
- les pages anglaises en ligne le 03/12/2026 : `hreflang` (fr, en, x-default), les plans du site avec leurs alternatives, et les robots d'entraînement écartés aussi de `/en/radiographie/` (robots.txt et pare-feu).

**Avant l'ouverture :**
- la préversion, porte ouverte : les plans du site, les images de partage, le cache du CDN et les données `Dataset` de la page Données, vérifiés dans Edge.

**À l'ouverture :**
- `NEXT_PUBLIC_SITE_URL=https://sovermap.com` (fait : la PR de la mise à l'adresse sovermap.com, 30/11/2026) ; puis `SITE_INDEXING=open`, sur décision du projet ;
- Google Search Console (propriété de domaine, envoi de `/sitemap.xml`) et Bing Webmaster Tools ;
- **data.gouv.fr : non, tant que l'éditeur est anonyme** (décision du 25/11/2026) : la plateforme publie les noms et prénoms des membres de chaque organisation (son API publique), et ses modalités d'utilisation demandent nom et prénom au compte. Les données restent ouvertes sur le site et dans les Releases. **À rouvrir** (01/12/2026) : l'éditeur se nomme désormais sur la seule page des mentions légales, hors des moteurs ; un compte data.gouv.fr publierait son nom bien plus largement : la question s'est reposée à l'ouverture ; **réponse du 02/12/2026 : non** ;
- aucune création de liens : le lien pourra être partagé par qui le veut (presse, associations, communs numériques), jamais de liens achetés ;
- relire les règles anti-spam de Google, et cette page.

## 8. L'étude des mots (04/12/2026)

**Ce qui a servi.** Des recherches web faites le 04/12/2026 avec un outil de recherche (résultats des États-Unis, quelques pages par requête : ni volumes ni positions) : « qui héberge les sites des ministères français hébergement sites de l'État », « who hosts French government websites hosting providers non-EU infrastructure » et « sovermap.com ». **Ce qui manque.** Les rapports de la Search Console et de Bing Webmaster Tools (requêtes, pages, impressions) n'étaient pas lus : aucune donnée de volume n'a servi, aucune n'est inventée. L'ordre ci-dessous est celui de l'intention, pas celui des volumes. L'outil de recherche ne dit pas non plus où Sovermap se classe (il n'a pas trouvé `sovermap.com` le 04/12/2026, ce qui n'est pas une mesure : le site est ouvert depuis deux jours). La liste se refait avec les requêtes réelles de la Search Console.

**Le constat.** Aucune page ne répond comme Sovermap à « qui héberge les sites de l'État français » : les résultats sont des questions parlementaires, des articles sur la souveraineté (certains citent la Cour des comptes sur les clouds de l'État), des offres commerciales de cloud souverain pour le secteur public, un billet ancien et non officiel sur l'hébergement du site d'un ministère, et un avis de marché public (« plateforme de services permettant l'hébergement des sites Internet de plusieurs services de l'État », dont l'attributaire n'apparaît pas dans les résultats). En anglais, aucun inventaire des sites du gouvernement français n'est apparu. Ce que Sovermap apporte : **le chiffre mesuré chaque jour**, par ministère, société et pays, avec la méthode refaisable à la main et les données ouvertes (Licence Ouverte 2.0). C'est l'angle de toutes les pages ci-dessous.

**Les recherches visées**, des plus informationnelles aux plus disputées, avec la page qui répond à chacune.

| Recherche (intention) | Page qui répond |
|---|---|
| qui héberge les sites de l'État (français) ; qui héberge les sites des ministères (informationnelle) | `/` et `/questions-frequentes#qui-heberge` ; chaque ministère : `/ministeres/<nom>` |
| [ministère] site hébergé par ; [ministère] hébergement (navigationnelle et informationnelle) | `/ministeres/<nom>` (titre « <nom> : qui héberge ses sites ? », ou le nom seul au-delà de 70 caractères) ; `/questions-frequentes#ministere` |
| sites publics hébergés hors Union européenne ; part des sites de l'État hors UE (informationnelle) | `/questions-frequentes#hors-ue`, `/` |
| quels sites de l'État dépendent d'une société américaine (informationnelle) | `/questions-frequentes#etats-unis`, `/pays/etats-unis` |
| Cloud Act administration française ; Cloud Act sites publics (informationnelle) | `/questions-frequentes#cloud-act`, `/pays/etats-unis`, `/pourquoi-ca-compte` |
| SecNumCloud sites publics ; SecNumCloud et sites de l'État (informationnelle) | `/questions-frequentes#secnumcloud`, `/pourquoi-ca-compte` |
| [société] sites de l'État ; Cloudflare sites de l'État (informationnelle) | `/societes/<clé>`  ; `/questions-frequentes#hebergeurs-francais` |
| [commune ou département] site hébergé par (informationnelle, locale) | `/departements/<code>` et `/regions/<code>` (indexées) ; `/territoires` ; `/questions-frequentes#commune` ; les communes restent hors index (§ 3) |
| qui héberge impots.gouv.fr (un site précis) (navigationnelle) | `/radiographie/<domaine>` (« <domaine> : qui héberge ce site ? », les fiches du § 3) ; `/questions-frequentes#site-precis` ; pour les impôts, `/questions-frequentes#impots` |
| souveraineté numérique de l'État ; mesure de la souveraineté des sites publics (informationnelle) | `/pourquoi-ca-compte`, `/` |
| comment citer Sovermap ; source du chiffre « X % des sites de l'État » (navigationnelle, pour les rédactions et les IA) | `/citer`, `/llms.txt` |
| données ouvertes hébergement sites publics (informationnelle) | `/donnees` (`Dataset`) |
| **En anglais** : who hosts the French government websites | `/en` et `/en/questions-frequentes#qui-heberge` |
| French government websites hosting ; EU government websites non-EU infrastructure | `/en/questions-frequentes#hors-ue`, `/en/pays/etats-unis` |
| CLOUD Act French public websites ; SecNumCloud public websites | `/en/questions-frequentes#cloud-act`, `/en/questions-frequentes#secnumcloud`, `/en/pourquoi-ca-compte` |
| [ministry] website hosting (France) | `/en/ministeres/<nom>` |

**Ce qui n'est pas visé d'abord** (très disputé, tenu par des offres commerciales ; Sovermap ne peut rien y offrir de mieux) : « cloud souverain », « cloud France », « hébergement France », « hébergeur français », « hébergeur souveraineté France ». Les quatre recherches du projet du § 4 restent associées à leurs pages ; il ne faut pas en attendre de classement rapide pour « cloud ministère france », « cloud souveraineté france » et « hébergeur souveraineté france ». Deux questions de la page « Questions et glossaire » s'y rattachent sans promettre un classement : `/questions-frequentes#cloud-souverain` (« Qu'appelle-t-on un cloud souverain ? » : Sovermap n'en retient aucune définition et ne dit jamais qu'un hébergement est souverain ; elle renvoie à ce qui est mesuré) et `/questions-frequentes#hebergeurs-francais` (« Quels hébergeurs français servent les sites de l'État ? » : le nombre de domaines de l'État chez un exploitant dont le siège retenu est en France et les trois premiers, tirés des données du jour).

**Pages thématiques : aucune.** Deux pages thématiques étaient possibles (« Le cloud souverain et les sites de l'État », « Les sites de l'État hébergés en France ») **si elles répondaient mieux qu'une page existante**. Elles ne le font pas : le chiffre et ses parts sont dans l'Atlas et dans la question « hors de l'Union européenne » ; les sièges par pays, dans les pages des pays ; les textes, dans « Les enjeux ». Deux pages de plus répéteraient ces pages sous d'autres titres, ce que le § 5 décrit comme des pages-portes. Chaque question des questions fréquentes a plutôt son ancre (une adresse que Google peut montrer comme lien direct dans un résultat).

## 9. Les pages qui répondent

- **Questions et glossaire** (`/questions-frequentes`, `/en/questions-frequentes`) : vingt questions que les gens posent vraiment (« Qui héberge le site des impôts ? », « Quels sites de l'État dépendent d'une société américaine ? », « Qui possède l'hébergeur du site de ma mairie ? »), chacune dans sa section avec son ancre. **La première phrase est la réponse**, avec les chiffres du jour quand ce sont eux qui répondent. Ces chiffres et ces phrases sont lus dans les données par les mêmes fonctions que les autres pages (un segment « donnee », `lib/textes.ts` ; `lib/donnees/reponses.ts`) : rien n'est écrit à la main (un essai le refuse), et rien ne peut différer de l'accueil (un essai de bout en bout le compare). Le texte juridique reprend les phrases de « Les enjeux », sans rien de plus.
- **Citer Sovermap** (`/citer`, `/en/citer`) : la référence de l'état du jour (le champ `citer` d'`etat.json`, mot pour mot, en français même sur la page anglaise, marquée `lang="fr"`), le site, une page, un chiffre (avec sa date, son périmètre et le « au moins »), le pays du siège et pas celui des serveurs, `llms.txt`. Elle dit comment citer le site lui-même.
- **Titres et descriptions** : le nom de la page d'abord, puis ce qu'on cherche (« Ministère de la Culture : qui héberge ses sites ? ») ; quand le titre dépasse 70 caractères avec « · Sovermap », il se réduit au nom (`lib/titre-onglet.ts`). Aucun chiffre dans un titre, aucune date dans une description : les deux resteraient faux dans un moteur qui relit la page un mois plus tard. La description d'une fiche, d'un ministère, d'une société, d'un pays ou d'un territoire commence par la même réponse que la page, plus courte quand un nom est très long (`lib/donnees/phrases.ts` ; de 50 à 180 caractères, un essai). Les titres sont uniques (un essai), un seul H1 par page.
- **Ce qui a changé** : une fiche, un ministère, une société, un pays et un territoire disent leur dernier changement confirmé et sa date, avec le lien vers ce jour du journal (`components/texte/DernierChangement.tsx`).
- **Les dates sont vraies** : `lastmod` et `dateModified` d'une fiche donnent le jour où son enregistrement publié a changé, jamais celui de la collecte.
- **Maillage** : chaque page renvoie à la page qui prouve son chiffre ; les deux pages sont dans le menu et dans le plan du site ; le plan du site XML les liste en français et en anglais avec leurs `hreflang`.
- **Ce qui n'est pas fait** : pas de page « Nouveautés » (il n'y a pas de données du mois à y mettre) ; pas de `SearchAction` (§ 2) ; pas de nouvelle image de partage (les pages utilisent celle de l'accueil).
