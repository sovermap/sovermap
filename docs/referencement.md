# Le référencement de Sovermap

Version du 22/11/2026 (chantier 2, D.7), mise à jour le 29/11/2026 (chantier 3 : les robots, E.4 ; les données structurées, H.3 ; les recherches, H.6 ; les pages anglaises, K). Ce sont les fondations : **l'indexation reste fermée** jusqu'à l'ouverture (chantier 3), sur décision du propriétaire. Tant qu'elle est fermée, `robots.txt` interdit tout, chaque page porte `noindex, nofollow` (balise et en-tête `X-Robots-Tag`) et le plan du site est vide.

Rien ici ne recommande un hébergeur : les pages décrivent des dépendances, sans jamais dire qu'un site est « conforme » ou « non conforme » (`docs/juridique.md`).

## 1. Ce qui est en place

| Point du brief (D.7) | Où | Preuve |
|---|---|---|
| Adresse canonique absolue, venue de la configuration | `metadataBase` (`lib/site.ts`, `NEXT_PUBLIC_SITE_URL`, `https://sovermap.com` au chantier 3) et `alternates.canonical` de chaque page | `e2e-site/site.spec.ts` : chaque type de page |
| Adresses en français, lisibles et stables ; en anglais, les mêmes après `/en` | `specs/001-sovermap/spec.md`, EX-26 ; `chemin` (`lib/i18n/langue.ts`) | `tests/anglais.test.ts` |
| Un titre unique (le sujet d'abord, « · Sovermap » à la fin), une description d'environ 155 caractères, dans le dictionnaire de sa langue | `lib/i18n/fr.ts`, `lib/i18n/en.ts` ; `title.template` de `metadonneesDuSite` (`lib/referencement.ts`), dans les deux mises en page racines | `e2e-site/site.spec.ts` (titre, description de 50 à 180 caractères) |
| Un seul H1 par page | chaque page | `e2e-site/site.spec.ts` |
| Fil d'Ariane visible et `BreadcrumbList` | `components/coque/FilAriane.tsx` | `tests/fil-ariane.test.ts` |
| `WebSite` sur l'accueil | `components/atlas/Atlas.tsx`, `lib/referencement.ts` | `tests/referencement.test.ts`, `e2e-site/site.spec.ts` |
| Index des plans du site et sous-plans (50 000 adresses au plus chacun) | `app/sitemap.xml/route.ts`, `app/plans/pages.xml/route.ts`, `app/plans/radiographies.xml/route.ts` | `tests/referencement.test.ts`, `e2e-site/site.spec.ts`, `e2e/porte.spec.ts` |
| Plans fermés porte fermée ou indexation fermée | `lib/referencement.ts` (`robotsDe`), `lib/porte.ts` | `tests/referencement.test.ts`, `probe:prod`, `e2e/porte.spec.ts` |
| `hreflang` (fr, en, et x-default = la page française) sur chaque page qui a sa traduction, des deux côtés, et dans les plans du site ; aucune porte fermée (les pages anglaises y répondent 404) | `alternatesDe` et `plan` (`lib/referencement.ts`) | `tests/anglais.test.ts`, `tests/referencement.test.ts`, `e2e-site/site.spec.ts` |
| Liens internes (pays, sociétés, ministères, fiches) | Radiographie, pages des sociétés, des ministères et des pays, recherche | — |
| Images de partage dessinées par le code, par type de page et par langue, sans tiers | `scripts/design/partage.ts`, `public/partage/` et `public/partage/en/` (une image fixe par type, proposition A du point 11 ; la page d'attente garde `public/partage.png`) ; `partageDe` (`lib/referencement.ts`) | `e2e-site/site.spec.ts`, `e2e/porte.spec.ts` |

**L'adresse canonique.** Elle ne garde jamais la requête : le mode expert de la Radiographie (`?mode=expert`) est la même page que le mode simple. Seule exception : une page de la liste d'une société au-delà de la première (`/societes/<clé>?page=2`) est sa propre adresse canonique, car elle montre d'autres domaines ; elle porte son numéro dans son titre (« page 2 sur 5 ») et reste hors de l'index des moteurs (`noindex, follow`) : ils suivent ses liens vers les radiographies, et chaque société n'offre qu'une page à une recherche (le parcours du jour 8, le 29/11/2026, trouvait le titre de la première page sur chacune). Une adresse qui n'est pas celle de la page (une clé qu'elle ne lit pas, comme `utm_source` ou `fbclid`, une valeur qu'elle n'emploie pas, ses clés dans un autre ordre, un domaine en capitales) répond 308 vers son adresse propre, avant toute lecture (audit G.9, `lib/adresse-propre.ts`) ; une page de liste qui n'existe pas ce jour-là, ou un ministère que la liste du jour n'a pas (« Comparer »), répond 307 (une décision du jour, qu'un moteur ne doit pas prendre pour définitive), après la lecture du jour. Les moteurs suivent ces redirections jusqu'à une seule adresse par page. Le CDN, lui, voit encore ce que Next.js nettoie avant la page (une paire vide `?&`, une clé `__proto__`, les clés propres à Next.js, une clé ou une valeur encodée) : sa parade est due avant l'ouverture (`specs/001-sovermap/tasks.md`, I.0 bis).

**Les plans du site.**
- `/sitemap.xml` : l'index, construit une fois au build (un fichier, aucune fonction, aucune donnée lue). Vide tant que l'indexation est fermée, comme la porte l'attend (`lib/porte.ts`).
- Chaque page y figure en français et en anglais (les mêmes adresses après `/en`), chacune avec ses deux versions et la française par défaut (`xhtml:link`, `hreflang` fr, en et x-default), comme le disent les pages elles-mêmes.
- `/plans/pages.xml` : l'accueil, les listes, chaque ministère, chaque société, chaque pays qui sert au moins un domaine, le journal et la page Qualité.
- `/plans/radiographies.xml` : les Radiographies du périmètre « État » (environ 1 900 domaines : plan § 7), lues dans `index/domaines.json`, chacune avec le jour du dernier changement de sa page (`lastmod`) : celui où la collecte a publié un autre enregistrement pour le domaine ou pour son nom web. Le premier jour où ces dates sont publiées, un domaine inchangé prend la date de l'état de la veille (la plus tardive possible) ; ensuite, la date suit chaque changement.
- Les deux sous-plans sont rendus à la demande avec les données du jour, gardés une heure par le CDN (`s-maxage=3600`), sans écriture ISR (D.4). Ils répondent 404 tant que l'indexation est fermée ; porte fermée, la porte répond 404 avant eux.
- Les adresses sont absolues et canoniques. Ni `changefreq` ni `priority` : Google les ignore.

## 2. Les données structurées : ce que Google en fait aujourd'hui

Documentation de Google Search Central, lue le 22/11/2026 (les pages n'affichaient pas leur date de mise à jour dans la lecture automatique).

| Type | À quoi il sert aujourd'hui | Décision |
|---|---|---|
| `BreadcrumbList` | Montre la place de la page dans le site, dans les résultats sur ordinateur | Gardé, sur chaque page sauf l'accueil |
| `WebSite` | Donne le nom du site dans les résultats (ordinateur et mobile) ; seulement sur la page d'accueil ; `name` et `url` exigés | Ajouté sur l'accueil, avec `name` et `url`. Sans `alternateName` : la question « Qui héberge l'État ? » n'est pas un autre nom du site |
| Champ de recherche des liens annexes (`SearchAction`) | Retiré des résultats de Google le 21/11/2024 ; le balisage n'est plus utilisé | Pas ajouté |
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

**La liste**, lue le 29/11/2026 sur la page officielle de chaque société (une ligne par jeton ; la liste du code : `lib/robots-ia.ts`) :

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
| `Google-Extended` | Google | https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers | un jeton de `robots.txt` seulement (aucune requête, donc aucune charge en moins) : il dit si les pages que lisent les robots de Google servent à l'entraînement de Gemini, et aussi à l'« ancrage » de ses réponses (« grounding » : le contenu donné au modèle au moment où une personne pose sa question) ; `Googlebot` reste permis ; nommé par le brief (E.4, 25/11/2026), gardé |
| `Applebot-Extended` | Apple | https://support.apple.com/en-us/119829 (publiée le 04/09/2026) | un jeton de `robots.txt` seulement (aucune requête) : il dit si les pages que lit `Applebot` servent à l'entraînement des modèles d'Apple ; `Applebot` reste permis ; nommé par le brief (E.4) |

Non retenus : les robots de recherche et ceux qu'une personne déclenche (`Googlebot`, `bingbot`, `OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Perplexity-User`, `Applebot`, `Amzn-SearchBot`…) ; Cohere, faute de page officielle trouvée. La liste se relit au moins à chaque grande mise à jour du site (guide d'entretien).

**`robots.txt`**, indexation ouverte (`app/robots.ts`, la politique dans `lib/robots-ia.ts`, `POLITIQUE_ROBOTS`) : trois groupes. (1) Les jetons d'entraînement ci-dessus, avec `Disallow: /radiographie/`, `Disallow: /en/radiographie/` (les radiographies anglaises, plan K), `Disallow: /mentions-legales` et `Disallow: /en/mentions-legales`. (2) Les robots des assistants d'IA (`OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Perplexity-User`, `Amzn-SearchBot`, `Amzn-User`, `meta-webindexer`, `meta-externalfetcher`, `MistralAI-User`, `MistralAI-Index` ; décision du propriétaire, G.4 du chantier 4, 04/12/2026) : permis partout **sauf** sur les mentions légales, françaises et anglaises, qui portent son nom, et que ces robots ne respectent pas tous quand on les marque `noindex` ; les jetons d'OpenAI, d'Anthropic et de Perplexity ont été relus le 04/12/2026 sur leurs pages officielles, ceux d'Amazon, de Meta et de Mistral AI le 29/11/2026. (3) Un groupe `*` qui permet tout (les moteurs de recherche lisent donc aussi les mentions légales) ; la ligne `Sitemap`. Les mentions légales sont aussi absentes de `llms.txt` (il n'y a pas de `llms-full.txt`). Le pare-feu de Vercel ne change pas : il ne refuse que les robots d'entraînement, sur les radiographies. Un robot ne lit que le groupe qui le nomme (RFC 9309, § 2.2.1) : un robot d'entraînement lit donc tout le reste du site. `/radiographie-de-sovermap` n'est pas concernée.

**La règle du pare-feu de Vercel** : la même liste, pour les robots qui ne lisent pas `robots.txt` ; un refus du pare-feu ne compte ni en requêtes ni en transfert (décision 1 du conseiller). Une seule règle personnalisée (l'offre Hobby en permet trois), seulement de vrais agents (pas les deux jetons de `robots.txt`), chacun borné (`ClaudeBot` n'attrape jamais `Claude-User`) ; les opérateurs de Vercel ignorent la casse. La même règle porte, en groupes « ou », la parade des adresses que Next.js nettoie avant la page (I.0 bis, mesuré sur la préversion porte ouverte le 30/11/2026 : chacune serait une entrée neuve du CDN) : une clé `__proto__` ou `nextInternalLocale`, ou `_rsc` sans l'en-tête `RSC: 1` que les navigations de Next.js envoient avec elle (une autre valeur ne fait pas une requête RSC : la page serait rendue en entier) ; une paire vide (`?&`), les clés à préfixe (`nxtP…`, `nxtI…`) et un `_rsc` inventé avec `RSC: 1` n'ont ni nom ni valeur à viser : ils restent, dits dans le plan (M4 bis). Elle refuse enfin toute méthode autre que GET et HEAD : le CDN de Vercel ne garde que les réponses à ces deux méthodes (sa documentation, mise à jour le 14/09/2026), une autre rendrait la page à chaque demande (l'attaque simulée du 30/11/2026, sur un build local : POST, PUT et DELETE répondaient 200 avec la page), et le site n'en reçoit aucune : un test cherche dans tout le code que suit Git une route d'une autre méthode, une Server Action (la directive « use server »), un formulaire envoyé en POST, un dossier `pages/` et une adresse de rapport dans les en-têtes. `probe:prod` et le contrôle dans Edge vérifient aussi, dans les deux états de la porte, que le pare-feu laisse passer un HEAD et une navigation de Next.js (`_rsc` avec `RSC: 1`). Sa copie, sans secret (tirée de `REGLE_PARE_FEU_ENTRAINEMENT`, `lib/robots-ia.ts` ; un test garde les deux égales) :

```json
{
  "name": "Robots d'entrainement et adresses nettoyees",
  "description": "C3-2 : les robots d'entrainement des IA ne lisent pas les radiographies ; I.0 bis : refus des cles que Next.js retire avant la page (__proto__, nextInternalLocale, _rsc sans RSC: 1) et des methodes autres que GET et HEAD.",
  "conditionGroup": [
    {
      "conditions": [
        { "type": "path", "op": "pre", "value": "/radiographie/" },
        {
          "type": "user_agent",
          "op": "re",
          "value": "(?:^|[^A-Za-z0-9-])(?:GPTBot|ClaudeBot|CCBot|Bytespider|meta-externalagent|Amazonbot|AI2Bot|MistralAI-Training)(?:$|[^A-Za-z0-9-])"
        }
      ]
    },
    {
      "conditions": [
        { "type": "path", "op": "pre", "value": "/en/radiographie/" },
        {
          "type": "user_agent",
          "op": "re",
          "value": "(?:^|[^A-Za-z0-9-])(?:GPTBot|ClaudeBot|CCBot|Bytespider|meta-externalagent|Amazonbot|AI2Bot|MistralAI-Training)(?:$|[^A-Za-z0-9-])"
        }
      ]
    },
    { "conditions": [{ "type": "query", "key": "__proto__", "op": "ex" }] },
    { "conditions": [{ "type": "query", "key": "nextInternalLocale", "op": "ex" }] },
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
    }
  ],
  "action": { "mitigate": { "action": "deny" } }
}
```

**Les deux règles d'urgence du pare-feu** (E.7, I.4), posées désactivées : avec celle des robots d'entraînement, ce sont les trois règles de l'offre Hobby. (a) Au-delà de la moitié de la cible mensuelle de Sovermap : tous les robots qui se déclarent comme tels, refusés sur les Radiographies. (b) Au-delà de 80 % d'une limite de l'équipe, ou dans le cas de I.4 : tout refusé sauf la page d'attente et ses fichiers (la liste blanche de `lib/porte.ts`) ; dans le cas « le workflow ne peut pas tourner » de I.4, la même règle, étendue à tout le site. Leurs copies (tirées de `lib/pare-feu.ts` ; un test garde les copies égales) :

```json
{"name":"Urgence (a) : robots hors des radiographies","description":"E.7 : tous les robots declares refuses sur les radiographies ; desactivee hors urgence.","conditionGroup":[{"conditions":[{"type":"path","op":"pre","value":"/radiographie/"},{"type":"user_agent","op":"re","value":"bot|crawl|spider|slurp|fetcher|scraper|archiver"}]},{"conditions":[{"type":"path","op":"pre","value":"/en/radiographie/"},{"type":"user_agent","op":"re","value":"bot|crawl|spider|slurp|fetcher|scraper|archiver"}]}],"action":{"mitigate":{"action":"deny"}}}
```

```json
{"name":"Urgence (b) : seulement la page d'attente","description":"E.7 et I.4 : tout est refuse sauf la page d'attente et ses fichiers ; desactivee hors urgence.","conditionGroup":[{"conditions":[{"type":"path","op":"re","value":"^/$|^/(?:robots\\.txt$|sitemap\\.xml$|icon\\.svg$|apple-touch-icon\\.png$|partage\\.png$|licenses/[A-Za-z0-9-]+\\.txt$|\\.well-known/security\\.txt$|_next/static/|_next/webpack-hmr$)","neg":true}]}],"action":{"mitigate":{"action":"deny"}}}
```

**`/llms.txt`** (la convention de https://llmstxt.org) : ce qu'est Sovermap, les liens vers la Méthode, les Sources, la page Données, le code, et les fichiers complets du jour : il invite les IA à prendre un fichier plutôt que de lire 41 720 pages. Indexation fermée, une seule phrase ; porte fermée, 404.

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
