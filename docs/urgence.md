# Les urgences

*Pour Claude Code, pendant l'entretien (MEGA du chantier 3, I.4). Écrit le 29/11/2026 avec la CLI de Vercel 68.0.0 ; relire son aide (`--help`) avant de s'en servir. Tout se note au journal, puis un point « blocage » au propriétaire. Le dossier courant est le dépôt ; `.vercel/project.json` vise le projet `sovermap` (le vérifier d'abord : jamais l'autre projet du propriétaire).*

## 1. Fermer la porte

**Quand, sans attendre** : une donnée personnelle ou un mot interdit visible ; une donnée visiblement fausse en tête de l'accueil ; le site cassé.

1. **Une donnée personnelle ou un mot interdit visible** : d'abord, en quelques secondes et sans déploiement, la règle d'urgence (b) étendue à tout le site (§ 3, point 1). Puis la suite.
2. **La valeur fermée en Production** (toute valeur autre que `open` ferme la porte, `lib/site.ts`) :
   - `npx vercel env update SITE_PUBLIC --environment production --value closed --yes`
   - `npx vercel env update SITE_INDEXING --environment production --value closed --yes`
3. **Le déploiement**, par le workflow, en robot : `ghs workflow run deploiement.yml -R sovermap/sovermap`, puis suivre son exécution (`ghs run list -R sovermap/sovermap --workflow deploiement.yml -L 1`). Jamais `vercel deploy --prod` depuis le PC, sauf le cas du § 3.
   **La variable des Actions `PORTE`**, aussitôt : `ghs variable set PORTE -b fermee -R sovermap/sovermap`. Elle dit aux workflows que la porte est fermée : le contrôle quotidien attend alors la porte fermée, et ce que publie la collecte suivante redevient « en préparation », sans référence vers une page fermée, comme l'agent de ses téléchargements (`pipeline/citer.ts`, `pipeline/sources.ts`). À la réouverture, sur le seul message du propriétaire : `ghs variable set PORTE -b ouverte-indexee -R sovermap/sovermap`.
4. **La preuve** : `npm run probe:prod -- --url https://sovermap.com --wait 900` (porte fermée : sans `--porte-ouverte`) ; devant le « Security Checkpoint » de Vercel, la même liste dans Edge (`npm run porte:navigateur`).
5. Si la règle (b) a servi : la désactiver une fois la porte fermée vérifiée (§ 2, point 3).

La porte ne se rouvre que sur la décision du propriétaire (son message « ouvre »). À la réouverture, `PORTE` se pose en dernier, seulement après la preuve de la porte ouverte (`probe:prod --porte-ouverte`), et prend la valeur que suit `SITE_INDEXING` : `ouverte-indexee` si l'indexation rouvre aussi, sinon `ouverte` (les deux seules valeurs ouvertes que lisent la collecte et le contrôle quotidien) ; « publié » recommence à l'assemblage qui suit.

## 2. Le quota (l'équipe Hobby est partagée avec un autre projet du propriétaire)

1. **Lire** : la page Usage de Vercel, dans Edge (toutes les limites ; les refus du pare-feu n'y coûtent rien, une page 404 de la porte, si).
2. **Au-delà de la moitié de la cible de Sovermap pour le mois** (lue comme un rythme : la moitié avant le 15, ou la cible entière à tout moment ; `plan.md` § 11) : la règle (a), tous les robots déclarés refusés sur les radiographies :
   - `npx vercel firewall rules list --project sovermap` (son identifiant ; la règle s'appelle « Urgence (a) : robots hors des radiographies ») ;
   - `npx vercel firewall rules enable <identifiant> --project sovermap --yes`, puis la publication (ci-dessous).
3. **Au-delà de 80 % d'une limite de l'équipe** : la règle (b) (« Urgence (b) : seulement la page d'attente »), de même (`enable`, puis la publication), et la porte fermée (§ 1) ; pour la désactiver ensuite : `npx vercel firewall rules disable <identifiant> --project sovermap --yes`, puis la publication.

**La publication** (essayée le 29/11/2026 avec la CLI 68.0.0) : un changement de règle n'est qu'un brouillon tant qu'il n'est pas publié. `npx vercel firewall publish --project sovermap`, sans confirmation, montre les changements et leur empreinte (`effectsDigest`), sans rien publier ; puis `npx vercel firewall publish --project sovermap --confirm-name sovermap --effects-digest <empreinte>` les rend actifs aussitôt. Toujours `--project sovermap`, jamais `--team-level` (il toucherait l'autre projet). Relire ensuite `rules list` : `hasDraft` faux, et l'état voulu de chaque règle.
4. Puis un point « blocage » : les chiffres de la page Usage, la règle posée, ce qui peut attendre le mois suivant, et l'option payante éventuelle, annoncée comme payante, jamais choisie sans son accord.

## 3. Le workflow ne peut pas tourner (panne des Actions, jeton expiré) alors qu'il faut fermer

1. **La règle (b) étendue à tout le site, sans exception** (aucun déploiement) : `npx vercel firewall rules update <identifiant de (b)> --project sovermap --condition '{"type":"path","op":"pre","value":"/"}' --yes`, puis `npx vercel firewall rules enable <identifiant de (b)> --project sovermap --yes`, puis la publication (§ 2). Elle reprendra sa condition d'origine (`lib/pare-feu.ts`, `REGLE_URGENCE_PORTE`, copiée dans `docs/referencement.md` : `rules update … --data`, avec le JSON tiré du code) quand le workflow remarchera.
2. **La variable des Actions `PORTE`**, aussitôt, comme au § 1 : `ghs variable set PORTE -b fermee -R sovermap/sovermap` (l'API des variables ne dépend pas des Actions). Sans elle, la collecte suivante se dirait encore « publiée », avec une référence vers une page que (b) refuse, et le contrôle quotidien attendrait une porte ouverte (la troisième relecture de l'ouverture).
3. **Le retour en arrière**, seulement si le déploiement porte fermée est le précédent immédiat de la production (l'offre Hobby ne permet que celui-là) : `npx vercel rollback <dpl_…> --yes`. Après lui, Vercel n'attribue plus le domaine aux nouveaux déploiements : quand le workflow remarche, `npx vercel promote <dpl_…>` du nouveau déploiement le rétablit (permis dans ce seul cas). Pendant ce temps, le workflow de déploiement s'éteint à la main (`ghs workflow disable deploiement.yml -R sovermap/sovermap`) : sinon, son départ quotidien redéploierait `main` chaque jour, sans que le domaine le serve, et son issue dirait à tort que la production sert le nouveau déploiement (relecture de la PR n° 5). Le contrôle quotidien ne rallume jamais un workflow éteint à la main. Il se rallume avec le `promote` (`ghs workflow enable deploiement.yml -R sovermap/sovermap`).
4. Tout au journal (les déploiements par leur `dpl_…`, jamais leur adresse), puis un point « blocage ».

## 4. L'essai de la procédure (avant l'ouverture, I.1)

- **Sur une préversion** (porte fermée : sans aucune variable de projet) : depuis une copie faite par `git archive HEAD`, `npx vercel deploy` (jamais `--prod`) ; dans Edge, sur cette préversion, `npm run porte:navigateur` : 404 partout ; la préversion supprimée ensuite, par son `dpl_…`.
- **En production, à blanc** : sans rien changer, que chaque commande des §§ 1 à 3 est prête : la CLI répond (`npx vercel whoami`, sortie jamais recopiée) ; `.vercel/project.json` vise `sovermap` ; les deux variables existent en Production (leur nom seul, jamais leur valeur ni la liste brute) ; la variable des Actions `PORTE`, le troisième interrupteur, existe (`ghs variable list -R sovermap/sovermap`, son nom et sa valeur, qui n'est pas secrète) ; le workflow peut partir (`ghs workflow view deploiement.yml -R sovermap/sovermap`) ; les règles (a) et (b) existent, désactivées (`npx vercel firewall rules list`, leur nom et leur état seulement).
- La preuve de chaque point au journal.
