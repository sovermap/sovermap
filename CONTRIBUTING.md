# Contribuer à Sovermap

Merci de l'intérêt que vous portez au projet. Cette page dit comment signaler une erreur, lancer le site chez vous, et ce qu'une contribution doit respecter. English version below.

## Signaler une erreur de donnée

- Ouvrez une [issue](../../issues/new/choose) avec le modèle « Signaler une erreur » : dites la page, ce qui vous semble faux et la source qui vous semble juste.
- Les issues sont publiques. N'y écrivez aucune donnée personnelle.
- La page [Signaler une erreur](https://sovermap.com/corrections) du site explique aussi le droit de réponse et les autres façons de nous joindre.
- Pour une faille de sécurité, n'ouvrez pas d'issue : lisez [`SECURITY.md`](SECURITY.md).

## Lancer le site et les essais

Il faut Node.js 26 (voir `.nvmrc`) et npm.

```sh
npm ci
npm run dev      # le site local, sur le port 3101
npm run check    # lint, types, essais, contrôle des informations personnelles
```

`npm run build` puis `npm run e2e` lancent le site de production et les essais de bout en bout.

## Les règles qui comptent

- **Le DNS seulement.** La mesure n'envoie aucune requête HTTP ni TLS aux sites mesurés, ne scanne aucun port et ne localise aucune adresse IP. Un essai local porte sur 200 noms au plus ; la collecte complète tourne seulement sur les machines de GitHub.
- **Une source entre d'abord au registre.** Toute source de données, ou tout changement de son usage, s'écrit dans [`docs/sources.md`](docs/sources.md) (licence, conditions, limites) avant qu'un programme la lise. On lit son `robots.txt` avant tout téléchargement, et on ne contourne jamais une protection contre les robots.
- **Le français et l'anglais ensemble.** Tout texte de l'interface passe par `lib/i18n/` ; un texte français qui change demande sa traduction anglaise dans la même demande de fusion.
- **Des faits, pas des jugements.** Le site décrit des dépendances ; il ne dit jamais qu'un site est « conforme » ou non, et il ne cite ni ne compare d'autre site.
- **De petites demandes de fusion.** Une idée par demande, ses essais avec elle, la CI verte. Les messages de commit suivent Conventional Commits, en anglais.
- **Rien de personnel dans le dépôt.** `npm run scan:prive` le vérifie avant chaque envoi.

Le dépôt est tenu en grande partie par des robots : une demande de fusion attend qu'une personne la lise, sans délai garanti.

## Licences

- Le code : [EUPL 1.2](LICENSE).
- Les données : [Licence Ouverte 2.0](LICENCE-DONNEES.md), sauf les noms d'organisations tirés de la base du RIPE, soumis à ses conditions.
- Les sources réutilisées gardent leur licence et leur attribution ([`docs/sources.md`](docs/sources.md)).

---

# Contributing to Sovermap

Thank you for your interest. This page says how to report an error, how to run the site on your machine, and what a contribution must respect.

## Report a data error

- Open an [issue](../../issues/new/choose) with the « Signaler une erreur » form: give the page, what looks wrong, and the source you believe is right.
- Issues are public. Do not write any personal data in them.
- The site's [corrections page](https://sovermap.com/corrections) also explains the right of reply and other ways to reach us.
- For a security vulnerability, do not open an issue: read [`SECURITY.md`](SECURITY.md).

## Run the site and the tests

You need Node.js 26 (see `.nvmrc`) and npm.

```sh
npm ci
npm run dev      # the local site, on port 3101
npm run check    # lint, types, tests, personal-data check
```

`npm run build` then `npm run e2e` run the production site and the end-to-end tests.

## The rules that matter

- **DNS only.** The measurement sends no HTTP or TLS request to the measured sites, scans no port and geolocates no IP address. A local trial covers 200 names at most; the full collection runs only on GitHub's machines.
- **A source enters the registry first.** Every data source, or any change in how it is used, is written in [`docs/sources.md`](docs/sources.md) (licence, terms, limits) before a program reads it. Read its `robots.txt` before any download, and never get around a protection against robots.
- **French and English together.** Every interface text goes through `lib/i18n/`; a French text that changes needs its English translation in the same pull request.
- **Facts, not judgments.** The site describes dependencies; it never says a site is « compliant » or not, and it neither cites nor compares another site.
- **Small pull requests.** One idea per request, its tests with it, a green CI. Commit messages follow Conventional Commits, in English.
- **Nothing personal in the repository.** `npm run scan:prive` checks it before every push.

The repository is largely run by robots: a pull request waits until a person reads it, with no guaranteed delay.

## Licences

- Code: [EUPL 1.2](LICENSE).
- Data: [Open Licence 2.0](LICENCE-DONNEES.md), except organisation names taken from the RIPE database, which follow its terms.
- Reused sources keep their licence and attribution ([`docs/sources.md`](docs/sources.md)).
