# Le référencement de Sovermap

Version du 22/11/2026 (chantier 2, D.7), mise à jour le 29/11/2026 (chantier 3 : les robots, E.4 ; les données structurées, H.3 ; les recherches, H.6 ; les pages anglaises, K) et le 04/12/2026 (chantier 4, partie G : l'étude des mots, § 8 ; les pages qui répondent et `llms.txt`, § 9). Le site est ouvert et indexé depuis le 02/12/2026 (§ 7). Tant que l'indexation est fermée (un build local, une préversion), `robots.txt` interdit tout, chaque page porte `noindex, nofollow` (balise et en-tête `X-Robots-Tag`) et le plan du site est vide.

Rien ici ne recommande un hébergeur : les pages décrivent des dépendances, sans jamais dire qu'un site est « conforme » ou « non conforme » (`docs/juridique.md`).

## 1. Ce qui est en place

| Point du brief (D.7) | Où | Preuve |
|---|---|---|
| Adresse canonique absolue, venue de la configuration | `metadataBase` (`lib/site.ts`, `NEXT_PUBLIC_SITE_URL`, `https://sovermap.com` au chantier 3) et `alternates.canonical` de chaque page | `e2e-site/site.spec.ts` : chaque type de page |
| Adresses en français, lisibles et stables ; en anglais, les mêmes après `/en` | `specs/001-sovermap/spec.md`, EX-26 ; `chemin` (`lib/i18n/langue.ts`) | `tests/anglais.test.ts` |
| Un titre unique (le sujet d'abord, « · Sovermap » à la fin ; l'accueil, lui, commence par le nom : « Sovermap — Qui héberge l'État ? »), une description d'environ 155 caractères, dans le dictionnaire de sa langue | `lib/i18n/fr.ts`, `lib/i18n/en.ts` ; `title.template` de `metadonneesDuSite` (`lib/referencement.ts`), dans les deux mises en page racines | `e2e-site/site.spec.ts` (titre, description de 50 à 180 caractères) |
| Un seul H1 par page | chaque page | `e2e-site/site.spec.ts` |
| Fil d'Ariane visible et `BreadcrumbList` | `components/coque/FilAriane.tsx` | `tests/fil-ariane.test.ts` |
| **Une seule phrase dit ce qu'est Sovermap** (chantier 8, B.4) : son nom, ce qu'il mesure, comment, ce qu'il dit | `fr.site.definition` et `en.site.definition` (`lib/i18n/fr.ts`, `en.ts`) : la description de l'`Organization`, la page À propos, la première question des questions fréquentes, le début de `llms.txt` et `llms-full.txt` ; le README et la description du dépôt (changée par le robot) | `tests/referencement.test.ts` |
| Aucune comparaison avec un autre site ou observatoire (chantier 8, B.6) | tous les textes, `llms*.txt`, README | `tests/sans-comparaison.test.ts` |
| `WebSite` sur l'accueil | `components/atlas/Atlas.tsx`, `lib/referencement.ts` | `tests/referencement.test.ts`, `e2e-site/site.spec.ts` |
| Index des plans du site et sous-plans (50 000 adresses au plus chacun) | `app/sitemap.xml/route.ts`, `app/plans/pages.xml/route.ts`, `app/plans/radiographies.xml/route.ts` | `tests/referencement.test.ts`, `e2e-site/site.spec.ts`, `e2e/porte.spec.ts` |
| Plans fermés porte fermée ou indexation fermée | `lib/referencement.ts` (`robotsDe`), `lib/porte.ts` | `tests/referencement.test.ts`, `probe:prod`, `e2e/porte.spec.ts` |
| `hreflang` (fr, en, et x-default = la page française) sur chaque page qui a sa traduction, des deux côtés, et dans les plans du site ; aucune porte fermée (les pages anglaises y répondent 404) | `alternatesDe` et `plan` (`lib/referencement.ts`) | `tests/anglais.test.ts`, `tests/referencement.test.ts`, `e2e-site/site.spec.ts` |
| Liens internes (pays, sociétés, ministères, fiches) | Radiographie, pages des sociétés, des ministères et des pays, recherche ; depuis le 04/12/2026, les questions fréquentes (une réponse et un lien vers la page qui la prouve, par question) et « Citer Sovermap », liées du pied de chaque page et du plan du site | `e2e-site/site.spec.ts` (le parcours des liens internes) |
| Pages qui répondent (chantier 4, G.2, G.4) : `/questions-frequentes` et `/citer`, et leurs adresses anglaises après `/en` | `lib/i18n/fr-textes.ts`, `lib/i18n/en-textes.ts` (`QUESTIONS`, `questionsFrequentes`, `citer`), `components/pages/Reponses.tsx`, `lib/donnees/reponses.ts` | `tests/reponses.test.ts`, `e2e-site/site.spec.ts`, `e2e/porte.spec.ts` (la porte fermée), `probe:prod` |
| `/llms.txt` : résumé, chiffre du jour, référence à citer, fichiers du jour, pages qui répondent, résumé anglais | `lib/llms.ts`, `app/llms.txt/route.ts` | `tests/llms.test.ts`, `e2e-site/site.spec.ts`, `probe:prod` (porte ouverte) |
| `/llms-full.txt` : les pages de fond en un seul texte, en français puis en anglais (à propos, méthode, pourquoi ça compte, questions et glossaire, citer, données), statique | `lib/llms-full.ts`, `app/llms-full.txt/route.ts` | `tests/llms-full.test.ts`, `e2e-site/site.spec.ts`, `probe:prod` (porte ouverte), `lib/porte.ts` |
| Images de partage dessinées par le code, par type de page et par langue, sans tiers | `scripts/design/partage.ts`, `public/partage/` et `public/partage/en/` (une image fixe par type, proposition A du point 11 ; la page d'attente garde `public/partage.png`) ; `partageDe` (`lib/referencement.ts`) | `e2e-site/site.spec.ts`, `e2e/porte.spec.ts` |

**L'adresse canonique.** Elle ne garde jamais la requête : le mode expert de la Radiographie (`?mode=expert`) est la même page que le mode simple. Seule exception : une page de la liste d'une société au-delà de la première (`/societes/<clé>?page=2`) est sa propre adresse canonique, car elle montre d'autres domaines ; elle porte son numéro dans son titre (« page 2 sur 5 ») et reste hors de l'index des moteurs (`noindex, follow`) : ils suivent ses liens vers les radiographies, et chaque société n'offre qu'une page à une recherche (le parcours du jour 8, le 29/11/2026, trouvait le titre de la première page sur chacune). Une adresse qui n'est pas celle de la page (une clé qu'elle ne lit pas, comme `utm_source` ou `fbclid`, une valeur qu'elle n'emploie pas, ses clés dans un autre ordre, un domaine en capitales) répond 308 vers son adresse propre, avant toute lecture (audit G.9, `lib/adresse-propre.ts`) ; une page de liste qui n'existe pas ce jour-là, ou un ministère que la liste du jour n'a pas (« Comparer »), répond 307 (une décision du jour, qu'un moteur ne doit pas prendre pour définitive), après la lecture du jour. Les moteurs suivent ces redirections jusqu'à une seule adresse par page. Le CDN, lui, voit encore ce que Next.js nettoie avant la page (une paire vide `?&`, une clé `__proto__`, les clés propres à Next.js, une clé ou une valeur encodée) : sa parade est due avant l'ouverture (`specs/001-sovermap/tasks.md`, I.0 bis).

**Les plans du site.**
- `/sitemap.xml` : l'index, construit une fois au build (un fichier, aucune fonction, aucune donnée lue). Vide tant que l'indexation est fermée, comme la porte l'attend (`lib/porte.ts`).
- Chaque page y figure en français et en anglais (les mêmes adresses après `/en`), chacune avec ses deux versions et la française par défaut (`xhtml:link`, `hreflang` fr, en et x-default), comme le disent les pages elles-mêmes.
- `/plans/pages.xml` : l'accueil, les listes, chaque ministère, chaque société, chaque pays qui sert au moins un domaine, le journal et la page Qualité ; les pages de texte (hors mentions légales) y portent, depuis le 04/12/2026, le jour de la dernière révision de leur texte (`lastmod` : `revision` dans `lib/i18n/fr-textes.ts`, le même en anglais, un test le garde), pour qu'IndexNow envoie une page de texte le soir qui suit sa révision, les pages qui répondent comprises ; une page sans jour n'est envoyée qu'avec « tout » (`scripts/indexnow/regles.mjs`).
- `/plans/radiographies.xml` : les Radiographies du périmètre « État » (environ 1 900 domaines : plan § 7), lues dans `index/domaines.json`, chacune avec le jour du dernier changement de sa page (`lastmod`) : celui où la collecte a publié un autre enregistrement pour le domaine ou pour son nom web. Le premier jour où ces dates sont publiées, un domaine inchangé prend la date de l'état de la veille (la plus tardive possible) ; ensuite, la date suit chaque changement.
- Les deux sous-plans sont rendus à la demande avec les données du jour, gardés une heure par le CDN (`s-maxage=3600`), sans écriture ISR (D.4). Ils répondent 404 tant que l'indexation est fermée ; porte fermée, la porte répond 404 avant eux.
- Les adresses sont absolues et canoniques. Ni `changefreq` ni `priority` : Google les ignore.

## 2. Les données structurées : ce que Google en fait aujourd'hui

Documentation de Google Search Central, lue le 22/11/2026 (les pages n'affichaient pas leur date de mise à jour dans la lecture automatique).

| Type | À quoi il sert aujourd'hui | Décision |
|---|---|---|
| `BreadcrumbList` | Montre la place de la page dans le site, dans les résultats sur ordinateur | Gardé, sur chaque page sauf l'accueil |
| `WebSite` | Donne le nom du site dans les résultats (ordinateur et mobile) ; seulement sur la page d'accueil ; `name` et `url` exigés | Ajouté sur l'accueil, avec `name` et `url`. `alternateName` (depuis le 10/12/2026) : le nom, un tiret et la question, dans chaque langue (« Sovermap — Qui héberge l'État ? ») ; c'est le titre de l'accueil, pas un second nom : Google peut l'ignorer, sans effet sur le reste |
| Champ de recherche des liens annexes (`SearchAction`) | Retiré des résultats de Google : l'historique des modifications de Google Search Central (lu le 04/12/2026) dit, à la date du 29/11/2024, « Removed the sitelinks search box documentation » et « The sitelinks search box feature is no longer available in Google Search results » | Pas ajouté, et il ne pourrait pas l'être honnêtement : la recherche de Sovermap tourne dans le navigateur, sur un index statique, et n'a aucune adresse de requête (`?q=`) à déclarer |
| `FAQPage` | **Plus aucun résultat enrichi.** Lu le 04/12/2026 dans l'historique des modifications de Google Search Central : « This feature will no longer appear in Google Search results starting May 7, 2026 » (entrée du 8 mai 2026) et, à la date du 15/06/2026, « The FAQ rich result feature is no longer shown in Google Search results » ; la page de documentation sur `FAQPage` n'est plus servie (l'adresse renvoie à l'historique). Avant cela, depuis l'article de Google du 08/08/2023 (mis à jour le 14/09/2023) : « will only be shown for well-known, authoritative government and health websites. For all other sites, this rich result will no longer be shown regularly », et « there's no need to proactively remove it » pour le balisage existant | **Pas ajouté** : Sovermap n'a jamais été de ces sites, et plus aucun site ne l'est. Les questions restent écrites en clair, une section et une ancre par question (lisibles par tout moteur et par toute IA) ; si un moteur reprend un jour `FAQPage`, la page est prête (`lib/textes.ts`) |
| `Dataset`, sa propriété `citation` | Documentation de Google lue le 04/12/2026 : elle « Identifies academic articles that are recommended by the data provider be cited in addition to the dataset itself » et « Don't use this property to provide citation information for the dataset itself » (le jeu se cite par `name`, `identifier`, `creator`, `publisher`) | **Pas ajoutée** : la référence à citer (`etat.json`, champ `citer`) reste en clair sur les pages Données et Citer Sovermap ; un test garde `citation` absente (`tests/donnees-ouvertes.test.ts`) |
| `Organization` | Aide Google à reconnaître l'organisation, son logo dans les résultats et son panneau de connaissances | **Ajouté sur l'accueil** (brief du chantier 3, H.3, la commande la plus récente du propriétaire, qui remplace sa réponse du point 11, Q4) : Sovermap, l'adresse du site, son logo (`/apple-touch-icon.png`, 180 × 180) et son organisation GitHub (`sameAs`), dans un même `@graph` que `WebSite` (son `publisher`) ; aucune personne n'est nommée (C3-1) ; test : `tests/referencement.test.ts` |
| `Dataset` | Rend un jeu de données visible dans Google Dataset Search ; `name` et `description` (50 à 5 000 caractères) exigés ; `license`, `creator`, `distribution` recommandés | Ajouté sur la page Données, dans ses deux langues (`components/pages/Donnees.tsx`, `jsonLdDataset` de `lib/referencement.ts`) : sa licence, son créateur « Sovermap », ses fichiers CSV et JSON, sa couverture temporelle (le jour que décrivent les fichiers, remplacés chaque jour ; la série des jours est dans la branche donnees), sa date de mise à jour, l'accès gratuit (H.3) ; test : `tests/donnees-ouvertes.test.ts` |

## 3. La politique d'indexation

Proposée au point 11 du chantier 2, appliquée en attendant la réponse du propriétaire (elle se défait). Elle n'agit qu'après l'ouverture : avant, tout est fermé.

| Page | Règle | Pourquoi |
|---|---|---|
| Accueil (Atlas) | `index, follow` | Le chiffre, sa définition, les pays |
| Ministères : la liste et chaque ministère | `index, follow` | Répond à « Ministère des Armées : qui héberge ses sites ? », avec ces mots dans le titre |
| Sociétés : la liste et chaque société | `index, follow` | Répond à « quels sites publics sert telle société » |
| Démarches : la liste (C.8) | `index, follow` | Répond à « qui héberge le site de telle démarche en ligne », une seule page, avec le nom de chaque démarche |
| Pays qui servent au moins un domaine | `index, follow` | Répond à « quels sites publics dépendent d'une société des États-Unis » |
| Pays sans aucun domaine | `noindex, follow` | Une page vide n'apporte rien à qui cherche |
| Radiographies du périmètre « État » | `index, follow` | La fiche d'un site de l'État, sourcée couche par couche (environ 1 900) |
| Radiographies hors du périmètre « État » | `noindex, follow` | Plus de 30 000 fiches faites sur un même modèle (plan § 7) ressembleraient à du contenu de masse ou à des pages-portes (voir le § 5) ; elles restent lisibles par tous, et leurs liens sont suivis |
| Journal : la liste | `index, follow` | Ce qui change, et comment c'est confirmé |
| Journal : chaque jour | `noindex, follow` | Une page par jour, toutes du même modèle ; ce qui compte est dans les Radiographies qu'elles citent |
| Qualité | `index, follow` | La fraîcheur et les contrôles du jour |
| Questions fréquentes (`/questions-frequentes`, G.2) | `index, follow` | La page qui répond en clair aux recherches informationnelles du § 8, avec le chiffre du jour lu dans les données et le lien vers la page qui le prouve ; une ancre par question |
| Citer Sovermap (`/citer`, G.4) | `index, follow` | La page à laquelle un article, une étude ou une IA renvoie pour la référence exacte ; elle n'existe pas ailleurs |
| Régions et départements (C.6) | `index, follow` | Quand ces pages existeront |
| Communes et groupements (C.6) | `noindex, follow` | Des milliers de pages sur un même modèle, sauf proposition chiffrée à un point |
| Mentions légales (et leur équivalent anglais) | `noindex, follow`, par la balise et par l'en-tête `X-Robots-Tag` | Elles nomment l'éditeur, qui ne veut pas que son nom remonte dans les moteurs (point 05 du propriétaire, 01/12/2026) ; liées depuis le pied de page, hors du plan XML (`lib/hors-index.ts`) |

**Les pages anglaises** (plan K) suivent la même politique, page pour page. Les radiographies anglaises n'existent que pour le périmètre « État » (la cible des coûts, plan § 11) : au-delà, `/en/radiographie/<domaine>` répond 404, n'entre dans aucun plan du site, et les pages anglaises mènent un tel domaine à sa radiographie française, en le disant (`hreflang="fr"`).

**Mise en œuvre.** `robotsDe(indexable)` (`lib/referencement.ts`) donne la règle de chaque page ; une page en `noindex` n'entre dans aucun plan du site. Après l'ouverture, `robots.txt` ne doit bloquer aucune de ces pages : une page bloquée par `robots.txt` n'est jamais lue, et son `noindex` non plus (documentation de Google, « Block Search indexing with noindex »).

## 4. Les recherches visées, et la page qui y répond

Les recherches viennent du brief et du propriétaire, jamais d'un outil de Google (aucune extraction automatique de ses suggestions ni de ses tendances).

**Les quatre recherches du propriétaire** (brief du chantier 3, 25/11/2026) :

| Recherche | Page qui répond | Pourquoi |
|---|---|---|
| sovermap | L'accueil (`/`) | Le nom du site, son titre, et les données structurées `WebSite` et `Organization` |
| cloud ministère france | `/ministeres`, puis `/ministeres/<nom>` | Chaque ministère, ses sites et qui les sert ; « Pourquoi ça compte » cite la doctrine « Cloud au centre » |
| cloud souveraineté france | « Pourquoi ça compte », puis `/pays/etats-unis` | Les textes (doctrine, loi SREN, SecNumCloud, CLOUD Act), cités et datés, puis les sites qui dépendent d'un siège hors de l'Union |
| hébergeur souveraineté france | `/societes`, puis `/societes/<clé>` | Les hébergeurs et les CDN qui servent les sites de l'État, avec le pays de leur siège et de leur maison mère, sans jamais les comparer ni les recommander |

**Les autres recherches visées** (point 11 du chantier 2) :

| Recherche | Page qui répond | Pourquoi |
|---|---|---|
| qui héberge les sites de l'État | L'accueil (`/`) | Sa question est le titre ; le chiffre, sa définition et les pays des sièges suivent |
| Ministère des Armées : qui héberge ses sites ? (et chaque ministère) | `/ministeres/<nom>` | Le titre est cette question ; la page donne chaque site, la société qui le sert et le pays du siège de sa maison mère |
| qui héberge impots.gouv.fr (et chaque site de l'État) | `/radiographie/<domaine>` | Le titre est « <domaine> : qui héberge ce site ? » ; chaque couche a sa source et sa date |
| sites publics hébergés par des sociétés américaines, CLOUD Act | `/pays/etats-unis`, puis « Pourquoi ça compte » (E) | La page dit le pays du siège, jamais l'emplacement des serveurs ; « Pourquoi ça compte » explique le CLOUD Act, une source par phrase |
| souveraineté numérique de l'État, SecNumCloud | « Pourquoi ça compte » et Méthode (E) | Les textes, cités et datés ; la couche SecNumCloud des Radiographies |
| quels sites publics sert telle société (OVH, Cloudflare…) | `/societes/<clé>` | Les domaines servis, la chaîne de propriété et le pays du siège |

## 5. Les règles anti-spam de Google, relues le 22/11/2026

- **Contenu de masse** (« scaled content abuse ») : beaucoup de pages faites d'abord pour se classer, sans valeur pour le lecteur, quelle que soit la façon de les produire (par exemple, des pages générées en série sans rien ajouter, ou des contenus recopiés et assemblés).
- **Pages-portes** (« doorway abuse ») : des pages faites pour se classer sur des recherches voisines, qui mènent vers une page moins utile que la destination (par exemple, une page par ville qui renvoie toutes vers la même).
- Des pages faites sur un même modèle ne sont pas interdites en soi : chacune doit apporter quelque chose. D'où la politique du § 3 : seules sont proposées aux moteurs les pages qui répondent à une question réelle (un ministère, une société, un pays, un site de l'État) ; les fiches en série restent lisibles par tous, mais en `noindex, follow`.
- Jamais de texte caché, de mots-clés empilés, de pages-portes ni de liens achetés.

## 6. Les robots (C3-2)

Décision du propriétaire (C3-2, 25/11/2026) : les robots qui collectent des pages pour entraîner des modèles d'IA ne lisent pas les Radiographies ; les moteurs de recherche, et les assistants qui lisent une page parce qu'une personne l'a demandé, restent les bienvenus partout. Les données restent sous Licence Ouverte : c'est une question de charge, pas de droits (aucun signal de réserve de droits, décision 11 du conseiller).

**La liste**, lue le 29/11/2026 sur la page officielle de chaque société et relue le 11/12/2026 (les dix jetons du tableau et les quatorze des assistants sont inchangés ; une ligne par jeton ; la liste du code : `lib/robots-ia.ts`) :

| Jeton | Société | Page lue | Ce que dit la page |
|---|---|---|---|
| `GPTBot` | OpenAI | https://developers.openai.com/api/docs/bots | entraînement (`OAI-SearchBot`, la recherche, et `ChatGPT-User`, une personne, restent permis) |
| `ClaudeBot` | Anthropic | https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler | entraînement (`Claude-SearchBot` et `Claude-User` restent permis) |
| `CCBot` | Common Crawl | https://commoncrawl.org/ccbot | une archive ouverte du web (la page ne parle pas d'entraînement) ; gardé de la liste du brief (25/11/2026) |
| `Bytespider` | ByteDance | aucune page officielle trouvée le 29/11/2026 | gardé de la liste du brief (25/11/2026) |
| `meta-externalagent` | Meta | https://developers.facebook.com/docs/sharing/webmasters/web-crawlers | entraînement, entre autres (`meta-externalfetcher`, une personne, et `meta-webindexer`, la recherche, restent permis) |
| `Amazonbot` | Amazon | https://developer.amazon.com/amazonbot (modifiée le 26/10/2026) | ses données peuvent servir à entraîner des modèles d'Amazon (`Amzn-SearchBot` et `Amzn-User` restent permis) |
| `AI2Bot` | Allen Institute for AI | https://allenai.org/crawler | entraînement de modèles de langue ouverts |
| `MistralAI-Training` | Mistral AI | https://docs.mistral.ai/robots | entraînement (`MistralAI-User` et `MistralAI-Index` restent permis) |
| `ElevenlabsCrawler` | ElevenLabs | https://elevenlabs.io/docs/bots (lue le 12/12/2026) | collecte du contenu du web qui peut servir à entraîner ses modèles génératifs ; `ElevenlabsBot` (les pages qu'un client ajoute à son agent) reste permis ; la page ne dit pas si ce robot lit `robots.txt`, d'où aussi le refus du pare-feu sur tout le site |
| `Google-Extended` | Google | https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers | un jeton de `robots.txt` seulement (aucune requête, donc aucune charge en moins) : il dit si les pages que lisent les robots de Google servent à l'entraînement de Gemini, et aussi à l'« ancrage » de ses réponses (« grounding » : le contenu donné au modèle au moment où une personne pose sa question) ; `Googlebot` reste permis ; nommé par le brief (E.4, 25/11/2026), gardé |
| `Applebot-Extended` | Apple | https://support.apple.com/en-us/119829 (publiée le 04/09/2026) | un jeton de `robots.txt` seulement (aucune requête) : il dit si les pages que lit `Applebot` servent à l'entraînement des modèles d'Apple ; `Applebot` reste permis ; nommé par le brief (E.4) |

**Relecture du 11/12/2026** (pages officielles des éditeurs, `robots.txt` de chaque hôte lu d'abord) : les 24 jetons sont tels que leur éditeur les écrit ; la page de ByteDance reste introuvable, `Bytespider` est donc gardé refusé par prudence. Deux jetons de Google n'entrent pas dans la liste : `Google-Agent` et `Google-GeminiNotebook` (des agents qui lisent une page à la demande d'une personne), parce que Google écrit lui-même qu'ils ignorent en général `robots.txt` : une ligne qu'on ne lit pas ne protège rien. De même, `ChatGPT-User`, `Perplexity-User`, `Amzn-User` et `meta-externalfetcher` disent que `robots.txt` peut ne pas s'appliquer : le refus des mentions légales n'est donc pas garanti pour eux. Ni `OAI-AdsBot` ni `meta-externalads` (annonces) ni `Google-CloudVertexBot` (à la demande des propriétaires de sites) ne concernent Sovermap. À surveiller : un signal « pas d'entraînement » lisible par machine (brouillon de l'IETF) ; Anthropic le reconnaît depuis le 30/10/2026 (une règle qui nomme `ClaudeBot` l'emporte), Google dit le prévoir début 2027 ; rien à écrire dans `robots.txt` pour l'instant.

Non retenus : les robots de recherche et ceux qu'une personne déclenche (`Googlebot`, `bingbot`, `OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Perplexity-User`, `Applebot`, `Amzn-SearchBot`…) ; Cohere, qui dit sur sa page ne pas avoir de robot d'entraînement. Relue le 10/12/2026 : 21 jetons sur 22 vérifiés à la source (même écriture, même classement), `Bytespider` sans page officielle (gardé, source tierce) ; non ajoutés : `Google-Agent` et les autres récupérateurs « déclenchés par l'utilisateur » de Google (sans jeton de `robots.txt`, qu'ils ignorent en général), `OAI-AdsBot` et `meta-externalads` (publicité), `facebookexternalhit` (aperçus de liens), `GoogleOther` ; à revoir en mars 2027 : le groupe `__usage_ai-training` (brouillon individuel de l'IETF, que Google dit vouloir lire début 2027). La liste se relit au moins à chaque grande mise à jour du site (guide d'entretien).

**`robots.txt`**, indexation ouverte (`app/robots.ts`, la politique dans `lib/robots-ia.ts`, `POLITIQUE_ROBOTS`) : trois groupes. (1) Les jetons d'entraînement ci-dessus, avec `Disallow: /radiographie/`, `Disallow: /en/radiographie/` (les radiographies anglaises, plan K), `Disallow: /mentions-legales` et `Disallow: /en/mentions-legales`. (2) Les robots des assistants d'IA (`OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`, `Claude-Agent`, `PerplexityBot`, `Perplexity-User`, `Amzn-SearchBot`, `Amzn-User`, `meta-webindexer`, `meta-externalfetcher`, `MistralAI-User`, `MistralAI-Index`, `DuckAssistBot` ; décision du propriétaire, G.4 du chantier 4, 04/12/2026 ; les deux derniers ajoutés le 10/12/2026 après relecture des pages officielles des sociétés, décision prise seul) : permis partout **sauf** sur les mentions légales, françaises et anglaises, qui portent son nom, et que ces robots ne respectent pas tous quand on les marque `noindex` ; les jetons d'OpenAI, d'Anthropic et de Perplexity ont été relus le 04/12/2026 sur leurs pages officielles, ceux d'Amazon, de Meta et de Mistral AI le 29/11/2026. (3) Un groupe `*` qui permet tout (les moteurs de recherche lisent donc aussi les mentions légales) ; la ligne `Sitemap`. Les mentions légales sont aussi absentes de `llms.txt` et de `llms-full.txt`. Le pare-feu de Vercel refuse les robots d'entraînement sur les radiographies et, depuis le 12/12/2026 (quota, voir plus bas), des groupes de clients gourmands sur tout le site. Un robot ne lit que le groupe qui le nomme (RFC 9309, § 2.2.1) : un robot d'entraînement lit donc tout le reste du site (sauf `ElevenlabsCrawler`, `MJ12bot`, `GoogleOther` et le réseau de Meta, que le pare-feu refuse partout depuis le 12/12/2026, plus bas). `/radiographie-de-sovermap` n'est pas concernée.

**La règle du pare-feu de Vercel** : la même liste, pour les robots qui ne lisent pas `robots.txt` ; un refus du pare-feu ne compte ni en requêtes ni en transfert (décision 1 du conseiller). Une seule règle personnalisée (l'offre Hobby en permet trois), seulement de vrais agents (pas les deux jetons de `robots.txt`), chacun borné (`ClaudeBot` n'attrape jamais `Claude-User`) ; les opérateurs de Vercel ignorent la casse. La même règle porte, en groupes « ou », la parade des adresses que Next.js nettoie avant la page (I.0 bis, mesuré sur la préversion porte ouverte le 30/11/2026 : chacune serait une entrée neuve du CDN) : une clé `__proto__` ou `nextInternalLocale`, ou `_rsc` sans l'en-tête `RSC: 1` que les navigations de Next.js envoient avec elle (une autre valeur ne fait pas une requête RSC : la page serait rendue en entier) ; une paire vide (`?&`), les clés à préfixe (`nxtP…`, `nxtI…`) et un `_rsc` inventé avec `RSC: 1` n'ont ni nom ni valeur à viser : ils restent, dits dans le plan (M4 bis). Elle refuse enfin toute méthode autre que GET et HEAD : le CDN de Vercel ne garde que les réponses à ces deux méthodes (sa documentation, mise à jour le 14/09/2026), une autre rendrait la page à chaque demande (l'attaque simulée du 30/11/2026, sur un build local : POST, PUT et DELETE répondaient 200 avec la page), et le site n'en reçoit aucune : un test cherche dans tout le code que suit Git une route d'une autre méthode, une Server Action (la directive « use server »), un formulaire envoyé en POST, un dossier `pages/` et une adresse de rapport dans les en-têtes. `probe:prod` et le contrôle dans Edge vérifient aussi, dans les deux états de la porte, que le pare-feu laisse passer un HEAD et une navigation de Next.js (`_rsc` avec `RSC: 1`). **Depuis le 12/12/2026** (quota de Vercel, chantier 6 ; l'équipe était à 81 % de ses 4 heures de CPU actif), des groupes « ou » (quatre aujourd'hui) refusent les clients gourmands : tout le réseau de Meta (AS32934), sauf `/robots.txt`, les aperçus de liens que génère une personne (`facebookexternalhit`, `Facebot`, `meta-externalhit`, WhatsApp) et les deux assistants que `robots.txt` accueille (`meta-webindexer`, `meta-externalfetcher`) ; les autres numéros d'AS de Meta ne sont pas visés tant que la mesure n'y montre rien ; et `ElevenlabsCrawler`, sur toutes les adresses. Mesure : sur les dernières 24 heures du pare-feu, 20 300 des 39 900 requêtes venaient du réseau de Meta (avec des noms de navigateurs ordinaires, presque aucune servie par le cache) et 6 400 d'`ElevenlabsCrawler`. Le troisième groupe est `MJ12bot` (le robot de Majestic, qui compte les liens entre sites) : une fois le réseau de Meta refusé, le trafic de la dernière heure montrait 251 requêtes par heure de ce robot, chacune une page rendue en entier. Le quatrième est `GoogleOther` (le robot générique de Google, pour la recherche et les essais de ses équipes : ce n'est pas `Googlebot`, il n'alimente aucun résultat de recherche et, selon la page de Google, il décharge `Googlebot`) : 208 requêtes par heure dans le même relevé, et `Googlebot` reste permis. Le cinquième, le refus des Chrome périmés (un agent de bureau qui se disait Chrome 140 à 154, posé le 13/12/2026 contre une flotte qui rendait environ 890 pages en six heures), a été **retiré le 14/12/2026** (chantier 7, B.1) : il refusait aussi de vraies personnes (la version stable de Chrome est la 160, lue le 14/12 à l'API VersionHistory de Google, et un poste géré peut avoir des mois de retard). Un défi le remplace, sur les seules pages calculées à leur première visite (plus bas) : jamais le refus d'une version de navigateur (`docs/urgence.md`, § 2). À lever (retirer les quatre autres groupes) quand l'usage de l'équipe reste sous la moitié de la limite sept jours de suite ; les deux premiers groupes ont été posés à la main dans Edge le 12/12/2026, sur décision du propriétaire du même jour, puis recopiés dans le code ; les deux suivants (`MJ12bot`, `GoogleOther`) sont entrés par le code, puis la règle a été republiée par `pare-feu.ts regle`, `apercu` et `publie`. Sa copie, sans secret (tirée de `REGLE_PARE_FEU_ENTRAINEMENT`, `lib/robots-ia.ts` ; un test garde les deux égales) :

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

**Les deux autres règles du pare-feu** : avec celle des robots d'entraînement, ce sont les trois règles de l'offre Hobby. (1) **Le défi des Chrome périmés**, posé actif le 14/12/2026 (chantier 7, B.1) : un agent de bureau qui se dit Chrome 140 à 154, dans la forme réduite, passe une vérification sur les seules pages calculées à leur première visite (fiches de domaines, communes, groupements, sociétés, régions, départements, et « Comparer »). Une personne la passe, avec le cookie technique que la page Confidentialité annonce ; un programme qui ne l'exécute pas ne coûte rien. Une flotte de ce genre demandait environ 15 000 fiches différentes en douze heures (14/12). Il remplace l'ancienne règle d'urgence (a), dont le mode défi de Vercel (« Attack Mode ») tient lieu. (2) **Urgence (b)**, posée désactivée (E.7, I.4) : au-delà de 80 % d'une limite de l'équipe, ou dans le cas de I.4, tout refusé sauf la page d'attente et ses fichiers. Leurs copies, sans secret (`lib/pare-feu.ts` ; un test les garde égales) :

```json
{"name":"Defi sur les fiches pour les Chrome perimes","description":"Quota : un Chrome 140 a 154 en forme reduite passe un defi sur les pages calculees a la premiere visite.","conditionGroup":[{"conditions":[{"type":"path","op":"re","value":"^/(en/)?((radiographie|communes|groupements|societes|regions|departements)/|ministeres/comparer)"},{"type":"user_agent","op":"re","value":"(Windows NT|Macintosh|X11).*Chrome/(14[0-9]|15[0-4])\\.0\\.0\\.0"},{"type":"user_agent","op":"re","value":"Googlebot|Google-InspectionTool|Storebot-Google","neg":true}]},{"conditions":[{"type":"path","op":"re","value":"^/(en/)?((radiographie|communes|groupements|societes|regions|departements)/|ministeres/comparer)"},{"type":"user_agent","op":"re","value":"(Windows NT|Macintosh|X11).*Chrome/(14[0-9]|15[0-4])\\.0\\.0\\.0"},{"type":"geo_as_number","op":"neq","value":"15169"}]}],"action":{"mitigate":{"action":"challenge"}}}
```

```json
{"name":"Urgence (b) : seulement la page d'attente","description":"E.7 et I.4 : tout est refuse sauf la page d'attente et ses fichiers ; desactivee hors urgence.","conditionGroup":[{"conditions":[{"type":"path","op":"re","value":"^/$|^/(?:robots\\.txt$|sitemap\\.xml$|icon\\.svg$|apple-touch-icon\\.png$|partage\\.png$|licenses/[A-Za-z0-9-]+\\.txt$|\\.well-known/security\\.txt$|_next/static/|_next/webpack-hmr$)","neg":true},{"type":"user_agent","op":"re","value":"Googlebot|Google-InspectionTool|Storebot-Google","neg":true}]},{"conditions":[{"type":"path","op":"re","value":"^/$|^/(?:robots\\.txt$|sitemap\\.xml$|icon\\.svg$|apple-touch-icon\\.png$|partage\\.png$|licenses/[A-Za-z0-9-]+\\.txt$|\\.well-known/security\\.txt$|_next/static/|_next/webpack-hmr$)","neg":true},{"type":"geo_as_number","op":"neq","value":"15169"}]}],"action":{"mitigate":{"action":"deny"}}}
```

**`/llms.txt`** (la convention de https://llmstxt.org) : ce qu'est Sovermap, les liens vers la Méthode, les Sources, la page Données, le code, et les fichiers complets du jour : il invite les IA à prendre un fichier plutôt que de lire 41 720 pages. Indexation fermée, une seule phrase ; porte fermée, 404. **Depuis le 04/12/2026** (chantier 4, G.4), indexation ouverte, le fichier donne aussi, avant les fichiers : le chiffre du jour (la date, « au moins X % des N domaines du périmètre « État » », le probable, le non déterminé) et la référence à citer, lus dans les données du jour par les fonctions des pages (`lib/donnees/reponses.ts`), jamais écrits à la main ; puis, après les fichiers, les pages qui répondent (questions fréquentes, citer, Atlas, ministères, sociétés, territoires) et un résumé en anglais avec ses entrées. Il est rendu à la demande et gardé une heure par le CDN comme les plans du site ; si les données du jour ne se lisent pas, il est servi sans le chiffre et jamais gardé, pour qu'une IA trouve toujours les fichiers. Les mentions légales n'y figurent pas (testé : `tests/llms.test.ts`, `e2e-site/site.spec.ts`).

**`/llms-full.txt`** (chantier 6, H.4) : les cinq pages de fond (à propos, méthode, pourquoi ça compte, questions et glossaire, citer) et la page des données, en un seul texte, français d'abord puis anglais, sous la même phrase qui définit Sovermap que `/llms.txt`. **Statique** : construit une fois, au déploiement, à partir des mêmes mots que les pages (`lib/i18n`), jamais réécrit à la main, sans aucune exécution de fonction par requête (le quota de Vercel, `docs/quotas.md`). Il ne porte aucun chiffre du jour : chaque chiffre est marqué « [nombre du jour] » ou « [date de la collecte] », et le fichier dit que le chiffre du jour est en tête de `/llms.txt`. Il ne nomme jamais les mentions légales (ni aucune page fermée aux robots d'IA : une phrase qui en porte le lien perd sa parenthèse, et le déploiement s'arrête si le lien est ailleurs). Indexation fermée : la phrase de `/llms.txt` ; porte fermée : 404. `/llms.txt` le cite en français et en anglais. `probe:prod` (porte ouverte) le vérifie : texte brut, les deux langues, citation par `/llms.txt`, aucune mention légale.

**IndexNow** (H.5) : la clé est publique par nature, dans son fichier (`lib/indexnow.ts`, `public/`) ; porte fermée, 404. L'envoi des adresses commence à l'ouverture : chaque soir à 23:47 UTC, le workflow « IndexNow » (`.github/workflows/indexnow.yml`, `scripts/indexnow/`) envoie au point d'entrée commun (`api.indexnow.org`, que Bing, Yandex, Seznam et Naver partagent) les adresses du plan du site changées depuis la veille (leur `lastmod`), 10 000 au plus par envoi (documentation d'indexnow.org, lue le 29/11/2026) ; tant que le plan du site est vide (indexation fermée), il n'envoie rien. À l'ouverture, Claude Code le lance une fois, en robot, avec « tout » : toutes les adresses du plan. Aucun jeton, aucun paquet ; un refus d'IndexNow (400, 403, 422) rend l'exécution rouge, un « trop de requêtes » (429) attend le lendemain.

## 7. L'ouverture (02/12/2026) et ce qui reste

**Fait à l'ouverture** (le site ouvert à 15:22 UTC, l'indexation avec lui) :
- Google Search Console (propriété de domaine `sovermap.com`) : `https://sovermap.com/sitemap.xml` envoyé et lu le jour même (« Opération effectuée », 2 247 pages découvertes) ; l'accueil inspecté (« Cette URL n'a pas été indexée par Google ») et son indexation demandée (« ajoutée à une file d'attente d'exploration ») ;
- Bing Webmaster Tools : le même plan du site envoyé (« Envoyé », en traitement) ;
- IndexNow : les 2 247 adresses envoyées à 16:20 UTC (HTTP 200), après un premier refus à 15:28 (HTTP 403 : la clé pas encore vérifiée, `specs/001-sovermap/pieges-connus.md`, 105) ; ensuite, chaque soir, les adresses changées ;
- les pages anglaises en ligne le 03/12/2026 (K) : `hreflang` (fr, en, x-default), les plans du site avec leurs alternatives, et les robots d'entraînement écartés aussi de `/en/radiographie/` (robots.txt et pare-feu).

**Avant l'ouverture (chantier 2) :**
- la préversion, porte ouverte : les plans du site, les images de partage, le cache du CDN et les données `Dataset` de la page Données, vérifiés dans Edge.

**Au chantier 3 (l'ouverture) :**
- `NEXT_PUBLIC_SITE_URL=https://sovermap.com` (fait : la PR de la mise à l'adresse sovermap.com, 30/11/2026) ; puis `SITE_INDEXING=open`, sur décision du propriétaire ;
- Google Search Console (propriété de domaine, envoi de `/sitemap.xml`) et Bing Webmaster Tools ;
- **data.gouv.fr : non, tant que l'éditeur est anonyme** (décision 7 du conseiller du propriétaire, 25/11/2026) : la plateforme publie les noms et prénoms des membres de chaque organisation (son API publique), et ses modalités d'utilisation demandent nom et prénom au compte. Les données restent ouvertes sur le site et dans les Releases. **À rouvrir** (01/12/2026) : l'éditeur se nomme désormais sur la seule page des mentions légales, hors des moteurs ; un compte data.gouv.fr publierait son nom bien plus largement : la question revient au propriétaire, au point d'ouverture ; **réponse du point 10 (02/12/2026) : non** ;
- aucune création de liens par Claude Code : le propriétaire partagera le lien s'il le veut (presse, associations, communs numériques), jamais de liens achetés ;
- relire les règles anti-spam de Google, et cette page.

## 8. L'étude des mots (chantier 4, G.1, 04/12/2026)

**Ce qui a servi.** Cinq recherches web faites le 04/12/2026 avec l'outil de recherche de l'agent (résultats des États-Unis, quelques pages par requête : ni volumes ni positions) : « qui héberge les sites des ministères français hébergement sites de l'État », « who hosts French government websites hosting providers non-EU infrastructure », « sovermap.com », puis deux vérifications (Internet Society Pulse, Capgemini). **Ce qui manque.** Les rapports de la Search Console et de Bing Webmaster Tools (requêtes, pages, impressions) ne sont pas accessibles à l'agent : aucune donnée de volume n'a servi, aucune n'est inventée. L'ordre ci-dessous est celui de l'intention et de la concurrence vue, pas celui des volumes. L'outil de recherche ne dit pas non plus où Sovermap se classe (il n'a pas trouvé `sovermap.com` le 04/12/2026, ce qui n'est pas une mesure : le site est ouvert depuis deux jours). La liste se refait avec les requêtes réelles de la Search Console, que le propriétaire peut lire (liste des gestes remise avec ce chantier).

**Le constat.** Aucune page ne répond comme Sovermap à « qui héberge les sites de l'État français » : les résultats sont des questions parlementaires, des articles sur la souveraineté (vie-publique.fr, qui cite la Cour des comptes sur les clouds de l'État), des offres commerciales de cloud souverain pour le secteur public, un billet ancien et non officiel sur l'hébergement du site d'un ministère, et un avis de marché public (« plateforme de services permettant l'hébergement des sites Internet de plusieurs services de l'État », dont l'attributaire n'apparaît pas dans les résultats). En anglais, aucun inventaire des sites du gouvernement français ; deux études qui ne détaillent pas la France : **Internet Society Pulse, « Who Hosts the Government? »** (plus d'un million de ressources de sites publics, 61 pays ; la majorité des adresses chez des prestataires tiers, un fournisseur de diffusion présent chez 49 gouvernements) et le **Capgemini eGovernment Benchmark 2026** pour la Commission européenne (37,2 % des sites publics de l'Union sur une infrastructure contrôlée depuis l'extérieur de l'Union ; indicateur pilote). Ce qu'aucune n'a : **le chiffre mesuré chaque jour**, par ministère, société et pays, avec la méthode refaisable à la main et les données ouvertes (Licence Ouverte 2.0). C'est l'angle de toutes les pages ci-dessous.

**Les recherches visées**, des plus informationnelles aux plus disputées. « Place libre » : rien ne répond au site près (constat ci-dessus) ; « disputée » : des offres commerciales et des médias tiennent la première page.

| Recherche (intention) | Page qui répond | Concurrence vue |
|---|---|---|
| qui héberge les sites de l'État (français) ; qui héberge les sites des ministères (informationnelle) | `/` et `/questions-frequentes#qui-heberge` ; chaque ministère : `/ministeres/<nom>` | Place libre |
| [ministère] site hébergé par ; [ministère] hébergement (navigationnelle et informationnelle) | `/ministeres/<nom>` (titre « <nom> : qui héberge ses sites ? ») ; `/questions-frequentes#ministere` | Place libre |
| sites publics hébergés hors Union européenne ; part des sites de l'État hors UE (informationnelle) | `/questions-frequentes#hors-ue`, `/` | Place libre en français ; en anglais, l'étude Capgemini (Union entière) |
| Cloud Act administration française ; Cloud Act sites publics (informationnelle) | `/questions-frequentes#cloud-act`, `/pays/etats-unis`, `/pourquoi-ca-compte` | Articles de presse et de droit sur le texte ; aucun chiffre sur les sites |
| SecNumCloud sites publics ; SecNumCloud et sites de l'État (informationnelle) | `/questions-frequentes#secnumcloud`, `/pourquoi-ca-compte` | Surtout l'ANSSI et des offres commerciales ; aucun chiffre sur les sites |
| [société] sites de l'État ; Cloudflare sites de l'État (informationnelle) | `/societes/<clé>` (« Les sites publics servis par <nom> ») ; `/questions-frequentes#societes` | Place libre ; l'étude Pulse parle d'un fournisseur de diffusion chez 49 gouvernements, sans la France en détail |
| [commune ou département] site hébergé par (informationnelle, locale) | `/departements/<code>` et `/regions/<code>` (indexées) ; `/territoires` ; `/questions-frequentes#commune` ; les communes restent hors index (§ 3) | Place libre ; une campagne hebdomadaire sur les collectivités existe ailleurs (voir `docs/methode.md`) |
| qui héberge impots.gouv.fr (un site précis) (navigationnelle) | `/radiographie/<domaine>` (« <domaine> : qui héberge ce site ? », environ 1 900 fiches du périmètre « État ») ; `/questions-frequentes#site-precis` | Place libre |
| souveraineté numérique de l'État ; mesure de la souveraineté des sites publics (informationnelle) | `/pourquoi-ca-compte`, `/` | Disputée : articles, rapports, offres ; l'angle de Sovermap est le chiffre du jour |
| comment citer Sovermap ; source du chiffre « X % des sites de l'État » (navigationnelle, pour les rédactions et les IA) | `/citer`, `/llms.txt` | Aucune |
| données ouvertes hébergement sites publics (informationnelle) | `/donnees` (`Dataset`) | Place libre dans les catalogues de données |
| **En anglais** : who hosts the French government websites | `/en` et `/en/questions-frequentes#qui-heberge` | Place libre ; deux études sans la France en détail |
| French government websites hosting ; EU government websites non-EU infrastructure | `/en/questions-frequentes#hors-ue`, `/en/pays/etats-unis` | Étude Capgemini (Union), étude Pulse (61 pays) |
| CLOUD Act French public websites ; SecNumCloud public websites | `/en/questions-frequentes#cloud-act`, `/en/questions-frequentes#secnumcloud`, `/en/pourquoi-ca-compte` | Disputée (presse, cabinets) ; aucun chiffre sur les sites |
| [ministry] website hosting (France) | `/en/ministeres/<nom>` | Place libre |

**Ce qui n'est pas visé d'abord** (très disputé, tenu par des offres commerciales ; Sovermap ne peut rien y offrir de mieux) : « cloud souverain », « cloud France », « hébergement France », « hébergeur français », « hébergeur souveraineté France ». Les quatre recherches du propriétaire du § 4 restent associées à leurs pages ; il ne faut pas en attendre de classement rapide pour « cloud ministère france », « cloud souveraineté france » et « hébergeur souveraineté france ». Deux questions de la page des questions fréquentes (10/12/2026) s'y rattachent sans promettre un classement : `/questions-frequentes#cloud-souverain` (« Qu'appelle-t-on un cloud souverain ? » : Sovermap n'en retient aucune définition et ne dit jamais qu'un hébergement est souverain ; elle renvoie à ce qui est mesuré) et `/questions-frequentes#hebergeurs-francais` (« Quels hébergeurs français servent les sites de l'État ? » : le nombre de domaines de l'État chez un exploitant dont le siège retenu est en France, tiré des données du jour).

**Pages thématiques : aucune.** Le brief permettait deux pages (« Le cloud souverain et les sites de l'État », « Les sites de l'État hébergés en France ») **si elles répondaient mieux qu'une page existante**. Elles ne le font pas : le chiffre et ses parts sont dans l'Atlas et dans la question « hors de l'Union européenne » ; les sièges par pays, dans les pages des pays ; les textes, dans « Pourquoi ça compte ». Deux pages de plus répéteraient ces pages sous d'autres titres, ce que le § 5 décrit comme des pages-portes. Chaque question des questions fréquentes a plutôt son ancre (une adresse que Google peut montrer comme lien direct dans un résultat).

## 9. Les pages qui répondent (chantier 4, G.2 à G.4)

- **Questions fréquentes** (`/questions-frequentes`, `/en/questions-frequentes` : les mêmes segments après `/en`, règle EX-26 du site, plutôt qu'une adresse anglaise différente) : quinze questions, chacune dans sa section avec son ancre et sa réponse en quelques phrases, la liste des questions en tête. Le chiffre du jour qu'une réponse cite (le jour, le « au moins X % », le probable, le non déterminé, le nombre de domaines, de ministères, de sociétés, les domaines servis par un siège aux États-Unis) est lu dans les données du jour par les mêmes fonctions que les autres pages et écrit dans la phrase au rendu (un segment « donnee », `lib/textes.ts`) : il ne peut pas être écrit à la main (un test le refuse), ni différer de celui de l'Atlas (un test de bout en bout le compare). Le texte juridique reprend les phrases de « Pourquoi ça compte », sans rien de plus. Elle porte la mention de l'IA (`docs/juridique.md`, § 2.6).
- **Citer Sovermap** (`/citer`, `/en/citer`) : la référence de l'état du jour (le champ `citer` d'`etat.json`, mot pour mot, en français même sur la page anglaise, marquée `lang="fr"`), le site, une page, un chiffre (avec sa date, son périmètre et le « au moins »), le pays du siège et pas celui des serveurs, `llms.txt`. Pas de mention de l'IA : elle dit comment citer le site lui-même.
- **Titres et descriptions** : la liste des ministères (« Les ministères : qui héberge leurs sites ? »), celle des sociétés (« Les sociétés et organismes qui servent les sites publics »), la description de chaque ministère (« … : l'hébergement de ses sites, … »), de chaque société (« Les sites publics servis par … ») et de chaque Radiographie (« Qui héberge <domaine> ? … ») reprennent les mots qu'on cherche. « Servis » est le mot de l'Atlas et il est exact : l'index des exploitants compte aussi ceux des serveurs de noms et de la messagerie, pas seulement ceux qui hébergent ou diffusent le site. Dans une description, un nom de plus de 45 caractères est abrégé (`abrege`, `lib/i18n/format.ts`) pour que la description reste sous 180 caractères (un test). Les titres d'une page de ministère, de pays, de région et de département gardent leur forme (le sujet d'abord, sans accord de genre ni de préposition à deviner pour 40 000 noms : « Ministère de la Culture : qui héberge ses sites ? »). Les titres sont uniques (un test), un seul H1 par page.
- **Maillage** : chaque page renvoie à la page qui prouve son chiffre ; les deux pages sont dans le pied de chaque page et dans le plan du site ; le plan du site XML les liste en français et en anglais avec leurs `hreflang`.
- **Ce qui n'est pas fait** : pas de page « Nouveautés » (il n'y a pas de données du mois à y mettre : ni ce qui change dans la fabrique du site, règle 0.7) ; pas de `FAQPage` ni de `SearchAction` (§ 2) ; pas de nouvelle image de partage (les pages utilisent celle de l'Atlas).
