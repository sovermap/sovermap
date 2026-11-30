# Les outils d'entretien (depuis le PC)

Des outils qui resservent, lancés à la main depuis la racine du dépôt. Aucun n'écrit dans le dépôt : leurs journaux vont dans le dossier temporaire du système. Aucun n'affiche de secret ni d'adresse de préversion (elle nomme l'équipe de Vercel).

| Outil | À quoi il sert | Commande |
| --- | --- | --- |
| `cli-vercel-pc.sh` | Installer la CLI de Vercel pour le PC : deux fichiers exacts du registre npm, vérifiés par leurs empreintes (la même version que le workflow de déploiement). | `bash scripts/entretien/cli-vercel-pc.sh <dossier hors du dépôt>` |
| `preversion.mjs` | Une préversion d'une branche, faite comme le workflow fait la production, sans `--prod` ; `ouverte` : porte et indexation ouvertes pour cette seule préversion. | `node --env-file=.env.local scripts/entretien/preversion.mjs <branche> [fermee\|ouverte]` |
| `npm run porte:navigateur -- --arriere-plan` | Le contrôle de la porte et du pare-feu dans Edge, dans un onglet du site : le résultat arrive dans `window.__porte` (vert : `checkpoint` nul, `ecarts` et `pareFeu` vides). | puis `JSON.stringify(window.__porte)` dans l'onglet |
| `supprimer-deploiement.mjs` | Supprimer une préversion une fois contrôlée, une par une, après avoir vérifié qu'elle est du projet sovermap et qu'elle ne sert pas la production. | `node --env-file=.env.local scripts/entretien/supprimer-deploiement.mjs <dpl_…>` |
| `pare-feu.ts` | Le pare-feu du projet : la liste des règles ; la règle permanente telle que le code la définit, mise dans le brouillon ; la publication en deux temps (l'aperçu et son empreinte, puis la publication). | `npx tsx scripts/entretien/pare-feu.ts liste`, `… regle <rule_…>`, `… publie` |
| `mots-fichiers.mjs` | Chercher les mots interdits (liste locale, jamais affichée) dans un fichier qui va être publié ou envoyé : le texte d'une PR, un point, un journal, les fichiers d'une Release. | `node scripts/entretien/mots-fichiers.mjs [--texte] <fichier>…` |

## L'ordre habituel d'une préversion

1. `preversion.mjs <branche>` : il affiche l'identifiant `dpl_…` ; l'adresse est dans `<dossier temporaire>/sovermap-preversion/adresse.txt`.
2. Dans Edge, ouvrir cette adresse, puis lancer le script de `npm run porte:navigateur -- --arriere-plan` dans l'onglet ; lire `window.__porte` une minute plus tard.
3. `supprimer-deploiement.mjs <dpl_…>`.

Au plus 10 déploiements par jour (UTC), préversions comprises ; chaque fusion dans `main` en fait un.

## Le pare-feu, quand la règle change

La règle se publie juste avant la fusion qui l'attend (`specs/001-sovermap/tasks.md`, I.0 bis), hors de 19:20 à 23:00 UTC : `pare-feu.ts regle <rule_…>`, puis `pare-feu.ts publie`. La preuve : `probe:prod` et le contrôle dans Edge (`REFUS_DU_PARE_FEU`, `lib/robots-ia.ts`). Jamais `--team-level`, jamais une règle d'un autre projet.
