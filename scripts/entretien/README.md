# Les outils d'entretien (depuis le PC)

Des outils qui resservent, lancés à la main depuis la racine du dépôt. Aucun n'écrit dans le dépôt : leurs journaux vont dans le dossier temporaire du système. Aucun n'affiche de secret, de chemin personnel, ni l'adresse d'une préversion (elle nomme l'équipe de Vercel).

| Outil | À quoi il sert | Commande |
| --- | --- | --- |
| `cli-vercel-pc.sh` | Installer la CLI de Vercel pour le PC : deux fichiers exacts du registre npm, vérifiés par leurs empreintes (la même version que le workflow de déploiement). Les outils la cherchent dans `%LOCALAPPDATA%\sovermap\cli-vercel` (le dossier temporaire de Windows a été vidé le 30/11/2026, probablement par son Assistant Stockage), ou là où dit `SOVERMAP_CLI_VERCEL` (le chemin absolu de son `vc.js`), et refusent de la lancer sans son binaire vérifié, ou depuis un chemin relatif. | `bash scripts/entretien/cli-vercel-pc.sh "$LOCALAPPDATA/sovermap/cli-vercel"` |
| `vercel.mjs` | La CLI vérifiée pour les seules formes des commandes des urgences (`docs/urgence.md`) : les deux variables de la porte (fermée ; ouverte seulement avec `--ouverture`, après « ouvre »), le pare-feu du seul projet `sovermap`, le retour en arrière ; tout autre argument est refusé avant tout appel (une option cachée comme `--api`, `--`, une forme courte, un autre projet), et le refus ne recopie jamais un argument. Le jeton passe dans l'environnement de la CLI, jamais sur sa ligne de commande. Jamais `npx vercel`, qui téléchargerait la dernière CLI sans empreinte. | `node --env-file=.env.local scripts/entretien/vercel.mjs env ls` |
| `preversion.mjs` | Une préversion d'une branche, faite comme le workflow fait la production, sans `--prod`, une seule à la fois (le verrou d'un passage arrêté est repris) ; `ouverte` : porte et indexation ouvertes pour cette seule préversion. Il vérifie d'abord, auprès de Vercel, que le projet lié est sovermap, et refuse une préversion fermée si les variables de Preview ouvrent la porte ou ne se lisent pas (une variable « Sensible »). Un build dure des minutes : lui laisser un long délai. | `node --env-file=.env.local scripts/entretien/preversion.mjs <branche> [fermee\|ouverte]` |
| `npm run porte:navigateur -- --arriere-plan` | Le contrôle de la porte fermée et du pare-feu dans Edge, dans un onglet du site : le résultat arrive dans `window.__porte` (vert : `checkpoint` nul, `ecarts` et `pareFeu` vides). Il ne connaît que la porte fermée : sur une préversion ouverte, ses écarts sont attendus. | puis `JSON.stringify(window.__porte)` dans l'onglet |
| `supprimer-deploiement.mjs` | Supprimer une préversion, une par une, après avoir vérifié auprès de Vercel que le projet est sovermap, que le déploiement est le sien, et qu'il n'est pas la production (ni sa cible, ni l'une de ses adresses). Avec `--ancienne-production`, une ancienne production : jamais la production en cours, les trois réussies avant elle, un déploiement qui porte une adresse maintenant, ni un déploiement pas fini. | `node --env-file=.env.local scripts/entretien/supprimer-deploiement.mjs <dpl_…>` |
| `pare-feu.ts` | Le pare-feu du projet, une étape à la fois : `liste` ; `regle` (la règle permanente telle que le code la définit, dans le brouillon ; refusée si un autre changement y attend déjà) ; `apercu` (combien de changements, et leur empreinte) ; `publie <empreinte>` (seulement si le brouillon n'a pas changé depuis l'aperçu). | `npx tsx scripts/entretien/pare-feu.ts liste` |
| `mots-fichiers.mjs` | Les contrôles de `scan:prive` sur un fichier qui va être publié ou envoyé (le texte d'une PR, un point, un journal, les fichiers d'une Release) : mots interdits (liste locale, jamais affichée), empreintes de l'ancien dépôt, chemins personnels, nom d'utilisateur Windows, adresses e-mail. `--donnees` pour un fichier de données. Ce qu'il ne sait pas lire à coup sûr (binaire, autre encodage, autre archive) est refusé. | `node scripts/entretien/mots-fichiers.mjs [--donnees] <fichier>…` |

## L'ordre habituel d'une préversion

1. `preversion.mjs <branche>` : il affiche l'identifiant `dpl_…` ; l'adresse est dans `<dossier temporaire>/sovermap-preversion/adresse.txt`.
2. Dans Edge, ouvrir cette adresse, puis lancer le script de `npm run porte:navigateur -- --arriere-plan` dans l'onglet ; lire `window.__porte` une minute plus tard.
3. `supprimer-deploiement.mjs <dpl_…>`.

Au plus 30 déploiements par jour (UTC), préversions comprises, dont toujours 2 gardés pour une urgence (autorisation 33) ; chaque fusion dans `main` en fait un.

## Le pare-feu, quand la règle change

La règle se publie juste avant la fusion qui l'attend (`specs/001-sovermap/tasks.md`, I.0 bis), hors de 19:20 à 23:00 UTC : `pare-feu.ts liste` (aucun autre changement ne doit attendre dans le brouillon), `regle`, `apercu`, puis `publie <empreinte>`. La preuve : `probe:prod` et le contrôle dans Edge (`REFUS_DU_PARE_FEU`, `lib/robots-ia.ts`). Jamais une règle de l'équipe ni d'un autre projet.
