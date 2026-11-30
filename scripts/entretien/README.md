# Les outils d'entretien (depuis le PC)

Des outils qui resservent, lancés à la main depuis la racine du dépôt. Aucun n'écrit dans le dépôt : leurs journaux vont dans le dossier temporaire du système. Aucun n'affiche de secret, de chemin personnel, ni l'adresse d'une préversion (elle nomme l'équipe de Vercel).

| Outil | À quoi il sert | Commande |
| --- | --- | --- |
| `cli-vercel-pc.sh` | Installer la CLI de Vercel pour le PC : deux fichiers exacts du registre npm, vérifiés par leurs empreintes (la même version que le workflow de déploiement). Les outils la cherchent dans `<dossier temporaire>/sovermap-cli-vercel`, ou là où dit `SOVERMAP_CLI_VERCEL` (le chemin de son `vc.js`), et refusent de la lancer sans son binaire vérifié. | `bash scripts/entretien/cli-vercel-pc.sh <dossier temporaire>/sovermap-cli-vercel` |
| `preversion.mjs` | Une préversion d'une branche, faite comme le workflow fait la production, sans `--prod`, une seule à la fois ; `ouverte` : porte et indexation ouvertes pour cette seule préversion. Il vérifie d'abord, auprès de Vercel, que le projet lié est sovermap, et refuse une préversion fermée si les variables de Preview ouvrent la porte. | `node --env-file=.env.local scripts/entretien/preversion.mjs <branche> [fermee\|ouverte]` |
| `npm run porte:navigateur -- --arriere-plan` | Le contrôle de la porte fermée et du pare-feu dans Edge, dans un onglet du site : le résultat arrive dans `window.__porte` (vert : `checkpoint` nul, `ecarts` et `pareFeu` vides). Il ne connaît que la porte fermée : sur une préversion ouverte, ses écarts sont attendus. | puis `JSON.stringify(window.__porte)` dans l'onglet |
| `supprimer-deploiement.mjs` | Supprimer une préversion, une par une, après avoir vérifié auprès de Vercel que le projet est sovermap, que le déploiement est le sien, et qu'il n'est pas la production (ni sa cible, ni l'une de ses adresses). | `node --env-file=.env.local scripts/entretien/supprimer-deploiement.mjs <dpl_…>` |
| `pare-feu.ts` | Le pare-feu du projet, une étape à la fois : `liste` ; `regle` (la règle permanente telle que le code la définit, dans le brouillon) ; `apercu` (combien d'effets, et leur empreinte) ; `publie <empreinte>` (seulement si le brouillon n'a pas changé depuis l'aperçu). | `npx tsx scripts/entretien/pare-feu.ts liste` |
| `mots-fichiers.mjs` | Les contrôles de `scan:prive` sur un fichier qui va être publié ou envoyé (le texte d'une PR, un point, un journal, les fichiers d'une Release) : mots interdits (liste locale, jamais affichée), empreintes de l'ancien dépôt, chemins personnels, adresses e-mail. `--donnees` pour un fichier de données. Ce qu'il ne sait pas lire est refusé. | `node scripts/entretien/mots-fichiers.mjs [--donnees] <fichier>…` |

## L'ordre habituel d'une préversion

1. `preversion.mjs <branche>` : il affiche l'identifiant `dpl_…` ; l'adresse est dans `<dossier temporaire>/sovermap-preversion/adresse.txt`.
2. Dans Edge, ouvrir cette adresse, puis lancer le script de `npm run porte:navigateur -- --arriere-plan` dans l'onglet ; lire `window.__porte` une minute plus tard.
3. `supprimer-deploiement.mjs <dpl_…>`.

Au plus 10 déploiements par jour (UTC), préversions comprises ; chaque fusion dans `main` en fait un.

## Le pare-feu, quand la règle change

La règle se publie juste avant la fusion qui l'attend (`specs/001-sovermap/tasks.md`, I.0 bis), hors de 19:20 à 23:00 UTC : `pare-feu.ts liste` (aucun autre changement ne doit attendre dans le brouillon), `regle`, `apercu`, puis `publie <empreinte>`. La preuve : `probe:prod` et le contrôle dans Edge (`REFUS_DU_PARE_FEU`, `lib/robots-ia.ts`). Jamais une règle de l'équipe ni d'un autre projet.
