# Sovermap · Qui héberge l’État ?

[![CI](https://github.com/sovermap/sovermap/actions/workflows/ci.yml/badge.svg)](https://github.com/sovermap/sovermap/actions/workflows/ci.yml) [![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/sovermap/sovermap/badge)](https://scorecard.dev/viewer/?uri=github.com/sovermap/sovermap)

Sovermap est un instrument de mesure public. Chaque jour, par le DNS seulement, il relève qui héberge les sites de l’État et des autres organismes publics français, communes comprises. Il montre l’exploitant, sa maison mère et le pays de leurs sièges, avec le niveau de preuve de chaque fait.

Jour après jour, il répond à quatre questions :
- Chez qui chaque site est-il hébergé ou diffusé ?
- À quelle société appartient cet hébergeur, et quelle est sa maison mère ?
- Dans quel pays sont les sièges ?
- Quelle part des sites de l’État dépend de sociétés qui ont leur siège, ou dont la maison mère a le sien, hors de l’Union européenne ?

Le site est ouvert depuis le 02/12/2026, sur https://sovermap.com.

Les données brutes de chaque jour sont publiées dans la branche `donnees` et dans les Releases du dépôt. La page [Données ouvertes](https://sovermap.com/donnees) donne la référence à citer. Les données publiées avant l’ouverture restent marquées « en préparation ». Le serveur du site lit ces données ([`lib/donnees/lecture.ts`](lib/donnees/lecture.ts)) tant que la porte du site est ouverte. La porte est l’interrupteur qui ouvre ou ferme tout le site au public (`SITE_PUBLIC`, [`lib/porte.ts`](lib/porte.ts)). Porte fermée, il n’en lit rien.

## Principes

- **Des faits, pas des jugements.** Le site décrit des dépendances, sans désigner de coupables. Il n’écrit jamais qu’un site est « conforme » ou non.
- **Des preuves.** Chaque valeur a sa source et sa méthode. Quand les sources manquent ou se contredisent, le site écrit « non déterminé ».
- **Refaisable à la main.** La méthode donne les commandes (`Resolve-DnsName`, `nslookup`, `dig`) pour vérifier chaque mesure.
- **Aucune géolocalisation.** Les pays sont ceux des sièges des sociétés, pas ceux des serveurs.
- **Vie privée.** Aucun cookie, aucun traceur, aucun service tiers dans le navigateur.

## Documents

| Document | Contenu |
|---|---|
| [`docs/methode.md`](docs/methode.md) | La méthode de mesure, pas à pas, et ses limites |
| [`docs/sources.md`](docs/sources.md) | Le registre des sources, avec leurs licences et leurs conditions |
| [`docs/juridique.md`](docs/juridique.md) | Le cadre juridique (ce n’est pas un avis) |

## La collecte quotidienne

Chaque jour, GitHub Actions mesure par le DNS tous les noms de la liste de référence ([`collecte.yml`](.github/workflows/collecte.yml), [`pipeline/`](pipeline/)). La mesure se fait en deux moitiés qui se suivent, jamais en même temps, puis l’état du jour est assemblé. Si tous les garde-fous sont verts, il est publié dans la branche `donnees`. Sinon, rien n’est publié, et une issue « Collecte bloquée » s’ouvre.

**Les départs**
- Le premier part dès 00:00 UTC : c’est celui de l’horloge ([`horloge/`](horloge/), un Worker de Cloudflare).
- En secours, GitHub a trois départs planifiés, à 03:17, à 09:47 et à 15:17 UTC, tant que le jour n’est pas publié.
- Il y a trois départs au plus par jour, jamais à moins de 150 minutes du précédent.

**Un jour sauté**
- GitHub retarde parfois de plusieurs heures un départ planifié, ou le saute. L’horloge relance alors la collecte du jour depuis `main` : dès minuit, toutes les 180 minutes, jusqu’à 18:00 UTC.
- Après 18:30, la mesure refuse de partir, pour ne jamais croiser celle du lendemain.
- Un jour publié ne se mesure plus : un départ qui arrive ensuite s’arrête aussitôt.
- Un jour dont la mesure a été coupée, ou arrêtée par un garde-fou, se mesure de nouveau au départ suivant (trois au plus).

**Un retard**
- Chaque page montre la date de la dernière collecte. Quand les données ont plus de 36 heures, le site est refait pour le dire.
- Toutes les 6 heures, [`fraicheur.yml`](.github/workflows/fraicheur.yml) ouvre une issue « Collecte en retard » si la dernière collecte a plus de 36 heures.
- À 08:00 et à 12:00 UTC, quand l’horloge le demande et que le jour n’est pas publié, il écrit une ligne dans l’issue « Collecte du jour en retard ». Aucun e-mail ne part pour un retard. L’horloge n’en écrit un que si elle ne peut plus agir sur GitHub : le lundi à 07:00 UTC, tant que cela dure.

**Des workflows coupés par GitHub**
- GitHub coupe les workflows planifiés après 60 jours sans activité du dépôt. L’horloge les réactive à son tour suivant, toutes les 15 minutes.
- Les workflows se réactivent aussi entre eux, par l’API de GitHub : à chaque collecte planifiée, à la vérification de fraîcheur, et aux contrôles quotidien et mensuel ([`scripts/controle/controle.mjs`](scripts/controle/controle.mjs)). Un workflow désactivé à la main n’est jamais réactivé.
- L’issue « Workflow planifié désactivé » le dit, sans e-mail.
- Chaque collecte publiée pousse sur `donnees`, ce qui compte comme activité du dépôt. C’est notre hypothèse : GitHub ne définit pas « l’activité ».

**La mise en production.** [`deploiement.yml`](.github/workflows/deploiement.yml) met le site en production une fois par jour, après la collecte. Une fusion attend ce moment. Chaque page porte la version servie dans sa balise `sovermap-version` : les sept premiers caractères du commit.

**L’archive.** Le 1er de chaque mois, [`archives.yml`](.github/workflows/archives.yml) publie l’archive du mois écoulé.

**Un essai à la main.** Depuis un poste de travail, il passe par Quad9 et porte sur 200 noms au plus : `npx tsx pipeline/cli/collecter.ts --travail <dossier> --resolveur 9.9.9.9:53 --limite 200 --essai`.

## La surveillance

Elle se fait sans service tiers.

- **Chaque jour**, [`controle-quotidien.yml`](.github/workflows/controle-quotidien.yml) regarde :
  - les PR de Dependabot qui attendent (celles restées ouvertes 80 jours sont fermées) ;
  - les certificats et l’échéance du domaine ;
  - la taille du dépôt et le cache des Actions (vidé de ses paquets npm au-delà de 70 %) ;
  - la production (`probe:prod`).
- **Le 2 de chaque mois**, [`controle-mensuel.yml`](.github/workflows/controle-mensuel.yml) regarde les échéances ([`scripts/controle/echeances.json`](scripts/controle/echeances.json)), les versions majeures en attente, la taille du dépôt et l’archive du mois. La variable `VERCEL_JETON_FIN` des Actions peut changer l’échéance du jeton de déploiement. Ce contrôle relance un déploiement si le dernier a 25 jours, et ouvre une issue pour ce qui reste.
- **Chaque mercredi**, [`relecture.yml`](.github/workflows/relecture.yml) relit les fiches des registres ouverts qui soutiennent nos tables : qui est une société, qui la détient, à qui est un réseau. Une fiche qui se contredit ne compte plus dès la collecte suivante. Ce qui demande un regard ouvre l’issue « Relecture des sources : à regarder ».
- **Le 3 de chaque mois**, [`copies.yml`](.github/workflows/copies.yml) compare trois copies épinglées à leur version la plus récente : l’image de Knot Resolver, la Public Suffix List et le COG de l’INSEE. Si l’une a vieilli, il ouvre l’issue « Copie épinglée à renouveler », avec le geste à faire. Une copie ne change que par une PR, avec son essai.

Chaque problème ouvre une issue publique de nos workflows. Elle dit ce que le robot a fait et se ferme seule. Un e-mail court ne part que pour ce que le robot ne peut pas faire seul ([`alerte.yml`](.github/workflows/alerte.yml), par l’envoi d’e-mails de Cloudflare). C’est le cas d’un domaine à renouveler, d’un jeton de déploiement qui touche à sa fin ou d’un projet mis en pause par l’hébergeur.

## Signaler une erreur

Ouvrez une [issue](../../issues). Décrivez le domaine, la couche en cause et la source qui vous semble juste. Les issues sont publiques : n’y mettez aucune donnée personnelle. Pour une faille de sécurité, voir [`SECURITY.md`](SECURITY.md).

## Développement

- Node.js 26 (`.nvmrc`), npm.
- `npm install`, puis `npm run dev` : le site local tourne sur le port 3101.
- `npm run verifier` : lint, types et tests. La CI fait le reste sur chaque demande de fusion ([`CONTRIBUTING.md`](CONTRIBUTING.md)).
- `npm run build`, `npm run e2e` : build de production et tests de bout en bout (dans Edge ; `PW_CHANNEL=chrome` pour Chrome).
- `scripts/mesures/` : des outils de mesure en lecture seule (`npx tsx scripts/mesures/<outil>.ts`). Par exemple :
  - les avis de sécurité de Next.js et de React ;
  - les minutes des Actions ;
  - l’incertitude d’un jour publié ;
  - la part de chaque niveau de preuve, et le diagnostic des échecs d’une collecte (sur un état publié, ou sur le fichier joint d’une exécution) ;
  - la croissance de la branche `donnees` entre deux de ses commits.
- `pipeline/cli/inventaire-as.ts` : la liste des réseaux (AS) vus dans un fichier d’observations, pour savoir quelles lignes des tables tenues à la main sont utiles. Son mode d’emploi est en tête de fichier.

## Licences

- **Code** : [EUPL 1.2](LICENSE), la licence libre de l’Union européenne.
- **Données** : [Licence Ouverte 2.0 (Etalab)](LICENCE-DONNEES.md), sauf les noms d’organisations tirés de la base du RIPE, soumis à ses conditions.
- Titulaire des droits : **Les contributeurs de Sovermap**.
- Les sources réutilisées gardent leur licence et leur attribution ([`docs/sources.md`](docs/sources.md)).

Sovermap est un site indépendant, sans lien avec l’État ni avec les sociétés mesurées.

---

## In English

Sovermap (“Who hosts the French state?”) is an independent, open measuring instrument. Every day, through the DNS alone, it records who hosts French public-sector websites. For each site, it shows the network that serves it, the operator of that network, the operator’s ultimate parent company and the country of each headquarters. It also gives the share of French government sites that depend on companies headquartered, or whose parent company is headquartered, outside the European Union.

Sovermap publishes its sources and its method. It never geolocates IP addresses and sets no cookie. The [site](https://sovermap.com/en) has been open since 2 December 2026, and its data is published every day.

- **Code**: [EUPL 1.2](LICENSE).
- **Data**: [Licence Ouverte 2.0 (Etalab)](LICENCE-DONNEES.md), the French Open Licence, except the organisation names taken from the RIPE database, which follow its terms.
