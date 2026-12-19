# Sovermap · Qui héberge l’État ?

[![CI](https://github.com/sovermap/sovermap/actions/workflows/ci.yml/badge.svg)](https://github.com/sovermap/sovermap/actions/workflows/ci.yml) [![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/sovermap/sovermap/badge)](https://scorecard.dev/viewer/?uri=github.com/sovermap/sovermap)

Sovermap est un instrument de mesure public : chaque jour, par le DNS seulement, il relève qui héberge les sites de l’État et les domaines publics de la liste officielle, communes comprises, et montre la société ou l’organisme, sa maison mère et le pays de leurs sièges, chacun avec son niveau de preuve. Pour chaque site, il montre, jour après jour :
- chez qui le site est hébergé ou diffusé ;
- à quelle société appartient cet hébergeur, et quelle est sa maison mère ;
- dans quel pays sont les sièges ;
- quelle part de l’État dépend de sociétés qui ont leur siège, ou dont la maison mère a le sien, hors de l’Union européenne.

**État du projet** : ouvert depuis le 02/12/2026, sur https://sovermap.com. Les données brutes de la collecte quotidienne sont publiées dans la branche `donnees` et dans les Releases du dépôt, avec la référence à citer (page [Données](https://sovermap.com/donnees)) ; celles publiées avant l’ouverture restent marquées « en préparation ». Le serveur du site les lit ([`lib/donnees/lecture.ts`](lib/donnees/lecture.ts)) tant que la porte est ouverte (`SITE_PUBLIC`, [`lib/porte.ts`](lib/porte.ts)) ; porte fermée, il n’en lit rien.

## Principes

- **Des faits, pas des jugements.** Le site décrit des dépendances, sans désigner de coupables. Il n’écrit jamais qu’un site est « conforme » ou non.
- **Des preuves.** Chaque valeur a sa source, sa date et sa méthode. Ce qui n’est pas sûr est écrit « non déterminé ».
- **Refaisable à la main.** La méthode donne les commandes (`Resolve-DnsName`, `nslookup`, `dig`) pour vérifier chaque mesure.
- **Aucune géolocalisation.** Les pays sont ceux des sièges des sociétés, pas ceux des serveurs.
- **Vie privée.** Aucun cookie, aucun traceur, aucun service tiers dans le navigateur.

## Documents

| Document | Contenu |
|---|---|
| [`docs/methode.md`](docs/methode.md) | La méthode de mesure, pas à pas, et ses limites |
| [`docs/sources.md`](docs/sources.md) | Le registre des sources, avec leurs licences et leurs conditions |
| [`docs/juridique.md`](docs/juridique.md) | Le cadre juridique (ce n’est pas un avis juridique) |
| [`.specify/memory/constitution.md`](.specify/memory/constitution.md) | Les principes du projet |
| [`specs/001-sovermap/`](specs/001-sovermap/) | La spécification, le plan et les tâches |

## La collecte quotidienne

- Chaque jour dès 00:00 UTC (premier départ : celui de l’horloge ; en secours, les départs planifiés de GitHub à 03:17, à 09:47 et à 15:17 UTC tant que le jour n’est pas publié : trois départs au plus par jour, jamais à moins de 150 minutes du précédent), GitHub Actions mesure par le DNS tous les noms de la liste de référence, en deux moitiés qui se suivent, jamais en même temps, puis assemble l’état du jour ([`collecte.yml`](.github/workflows/collecte.yml), [`pipeline/`](pipeline/)) et le publie dans la branche `donnees` si tous les garde-fous sont verts. Sinon, rien n’est publié et une issue « Collecte bloquée » s’ouvre.
- **Un jour sauté** : GitHub retarde parfois de plusieurs heures un départ planifié, ou le saute. Un jour qui n’a pas commencé se lance avant 18:30 UTC, par le robot (`ghs workflow run collecte.yml`) ; jamais par un clic d’un compte personnel dans les Actions, qui le nommerait publiquement. Après 18:30, la mesure refuse de partir, pour ne jamais croiser celle du lendemain. Un départ qui arrive ensuite voit le jour publié et s’arrête : un jour publié ne se mesure plus ; un jour dont la mesure a été arrêtée par un garde-fou, ou coupée, se mesure de nouveau au départ suivant (trois au plus).
- Toutes les 6 h, [`fraicheur.yml`](.github/workflows/fraicheur.yml) ouvre une issue « Collecte en retard » si la dernière collecte a plus de 36 h, et, quand l’horloge le demande à 08:00 et à 12:00 UTC, écrit une ligne dans l’issue « Collecte du jour en retard » (sans e-mail de sa part : l’horloge écrit le sien à 12:00) si le jour n’est pas publié ; le 1er de chaque mois, [`archives.yml`](.github/workflows/archives.yml) publie l’archive du mois écoulé.
- **Geste de secours** : GitHub coupe les workflows planifiés après 60 jours sans activité du dépôt. Le robot en rallume un (`ghs workflow enable fraicheur.yml`) ; rallumer « Fraîcheur » suffit : à sa prochaine exécution, il rallume les autres.
- **Parade automatique** (22/11/2026, étendue au chantier 3) : chaque collecte planifiée, la vérification de fraîcheur toutes les 6 heures et les contrôles quotidien et mensuel réactivent par l’API de GitHub chacun des workflows planifiés ([`scripts/controle/controle.mjs`](scripts/controle/controle.mjs)), jamais un workflow désactivé à la main ; un workflow que GitHub avait coupé, ou qui ne peut pas être rallumé, ouvre l’issue « Workflow planifié désactivé », avec son e-mail. **Sa limite** : GitHub les coupe tous à la fois, ces tâches comprises ; la parade ne sert donc que si l’un d’eux tourne encore, ou après le geste de secours sur l’un d’eux. La vraie protection reste l’activité quotidienne du dépôt (chaque collecte publiée pousse sur `donnees` ; GitHub ne définit pas « l’activité » : c’est l’hypothèse du plan § 7) et le bulletin mensuel : sans lui un mois donné, quelque chose ne tourne plus. Une collecte de secours part aussi à 15:17 UTC, et ne fait rien si la mesure du jour a commencé.
- **La surveillance**, sans service tiers : chaque jour, [`controle-quotidien.yml`](.github/workflows/controle-quotidien.yml) regarde les PR de Dependabot qui attendent (celles restées ouvertes 80 jours sont fermées), les certificats et l’échéance du domaine, la taille du dépôt, le cache des Actions (vidé de ses paquets npm au-delà de 70 %) et la production (`probe:prod`) ; le 2 de chaque mois, [`controle-mensuel.yml`](.github/workflows/controle-mensuel.yml) regarde les échéances ([`scripts/controle/echeances.json`](scripts/controle/echeances.json)), les versions majeures en attente, la taille du dépôt et l’archive du mois, relance un déploiement si le dernier a 25 jours et ouvre une issue pour ce qui reste. [`deploiement.yml`](.github/workflows/deploiement.yml) rattrape chaque jour une fusion qui n’a lancé aucun déploiement. Chaque problème ouvre une issue publique de nos workflows, qui dit ce que le robot a fait et se ferme seule. Un e-mail court ne part que pour ce que le robot ne peut pas faire seul, comme un domaine à renouveler ou un projet mis en pause par l’hébergeur ([`alerte.yml`](.github/workflows/alerte.yml), par l’envoi d’e-mails de Cloudflare). L’horloge ([`horloge/`](horloge/), un Worker de Cloudflare) relance ce que GitHub saute et réactive les workflows que GitHub coupe après 60 jours sans activité.
- **Copies épinglées** (22/11/2026) : le 3 de chaque mois, [`copies.yml`](.github/workflows/copies.yml) regarde si l’image de Knot Resolver, la Public Suffix List ou le COG de l’INSEE ont une version plus récente que la copie épinglée, et ouvre alors l’issue « Copie épinglée à renouveler », avec le geste ; une copie ne change que par une PR, avec son essai.
- Un essai depuis un poste de travail passe par Quad9 et porte sur 200 noms au plus : `npx tsx pipeline/cli/collecter.ts --travail <dossier> --resolveur 9.9.9.9:53 --limite 200 --essai`.

## Signaler une erreur

Ouvrez une [issue](../../issues) en décrivant le domaine, la couche en cause et la source qui vous semble juste. Les issues sont publiques : n’y mettez aucune donnée personnelle. Pour une faille de sécurité, voir [`SECURITY.md`](SECURITY.md).

## Développement

- Node.js 26 (`.nvmrc`), npm.
- `npm install`, puis `npm run dev` : le site local tourne sur le port 3101.
- `npm run check` : lint, types, tests et contrôle des informations personnelles (`scan:prive`).
- `npm run build`, `npm run e2e` : build de production et tests de bout en bout.
- `scripts/mesures/` : les mesures de chaque point, en lecture seule (`npx tsx scripts/mesures/<outil>.ts`) : les avis de sécurité de Next et de React, les minutes des Actions, les parts de C.10 et le diagnostic des échecs d’une collecte (sur un état publié, ou le fichier joint d’une exécution), la croissance de la branche `donnees` entre deux de ses commits.

## Licences

- **Code** : [EUPL 1.2](LICENSE), la licence libre de l’Union européenne.
- **Données** : [Licence Ouverte 2.0 (Etalab)](LICENCE-DONNEES.md), sauf les noms d’organisations tirés de la base du RIPE, soumis à ses conditions.
- Titulaire des droits : **Les contributeurs de Sovermap**.
- Les sources réutilisées gardent leur licence et leur attribution ([`docs/sources.md`](docs/sources.md)).

Sovermap est un site indépendant, sans lien avec l’État ni avec les sociétés mesurées.

---

## In English

Data: [Licence Ouverte 2.0](LICENCE-DONNEES.md) (the French Open Licence), except the organisation names taken from the RIPE database, which follow its terms.

Sovermap (“Who hosts the French State?”) is an independent, open measuring instrument. Every day it records, for each French public-sector website, which network serves it, which company operates that network, the company’s ultimate parent and the country of each headquarters, and the share of State websites that depend on companies headquartered outside the European Union. It never geolocates IP addresses, publishes its sources and method, and sets no cookie. The site has been open since 2 December 2026 and its data is published daily. Code: EUPL 1.2. Data: Licence Ouverte 2.0 (Etalab).
