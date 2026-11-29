# Le robot de Sovermap : le refaire sur un PC neuf

Tout ce qui est public dans le dépôt `sovermap/sovermap` (commits, PR, Releases, réglages) est fait par un seul auteur : le robot, l'application GitHub « sovermap » de l'organisation, dont l'identité publique est `sovermap[bot]` (décision C3-1 : l'éditeur reste anonyme). Aucun compte personnel n'agit jamais sur ce dépôt : une seule action le nommerait publiquement, et les archives publiques de GitHub la garderaient.

Cette page dit comment refaire le robot sur un PC neuf, ou après la perte de sa clé. C'est Claude Code qui le fait, quand le propriétaire lui écrit « refais le robot » ; le propriétaire ne fait que les gestes réservés à son compte, dans le navigateur. Les étapes se suivent dans cet ordre : les garde-fous d'abord, avant que la moindre clé n'arrive sur le PC.

## Ce qu'il faut

- Node.js (la version de `.nvmrc`), Git (avec Git Bash sous Windows), la ligne de commande `gh`.
- Le dépôt cloné dans `%USERPROFILE%\sovermap`.
- Le compte GitHub du propriétaire, propriétaire de l'organisation `sovermap`, ouvert dans le navigateur (pour la clé seulement).

## 1. Les garde-fous de Claude Code et de `git`, d'abord

- `.claude/settings.local.json` (jamais versionné) : la variable `GH_CONFIG_DIR` (le chemin complet du dossier `gh-anonyme`, point 5), `GCM_INTERACTIVE=never`, les règles `deny` qui refusent la lecture de la clé (`Read(~/.config/sovermap-app/*.pem)`, `Read(~/Downloads/*.pem)`) et de la liste locale des mots interdits, et l'inscription du crochet `PreToolUse` [`.claude/hooks/garde-identite.mjs`](../.claude/hooks/garde-identite.mjs) (outils `Bash|PowerShell|Monitor|Read|Edit|Write|Grep|Glob`) : il refuse, entre autres, de nommer la clé, `--brut`, `gh auth`, `git credential` et les traces du shell. Une fois posé, l'essayer sur un faux fichier `essai.pem` (lecture refusée), puis supprimer ce faux fichier.
- Le crochet `pre-push` de `git` (`.git/hooks/pre-push`, jamais versionné) lance [`scripts/garde-envoi.mjs`](../scripts/garde-envoi.mjs), puis `npm run scan:prive` : rien ne part vers l'organisation qui ne soit pas du robot, ou qui porte un mot interdit.

```sh
#!/bin/sh
racine=$(git rev-parse --show-toplevel) || exit 1
garde="$racine/scripts/garde-envoi.mjs"
if [ ! -f "$garde" ]; then echo "Refuse : scripts/garde-envoi.mjs manque ; rien ne part." >&2; exit 1; fi
node "$garde" "$1" "$2" || exit 1
if [ -f package.json ] && grep -q '"scan:prive"' package.json; then
  npm run --silent scan:prive || { echo "Refuse : npm run scan:prive a echoue." >&2; exit 1; }
fi
exit 0
```

- La liste locale des mots interdits (les noms et identifiants personnels, et les empreintes de l'ancien dépôt) ne se trouve que sur le PC du propriétaire, dans un dossier ignoré par Git, et dans le secret `PRIVE_MOTS` des Actions. Sur un PC neuf, Claude Code la refait avec le propriétaire, sans jamais l'afficher.

## 2. Le dossier de l'application

Hors du dépôt, jamais copié ni envoyé : `%USERPROFILE%\.config\sovermap-app\`. Il reçoit :

- les quatre scripts de [`scripts/robot/`](../scripts/robot/), recopiés tels quels : `jeton.mjs` (un jeton d'installation neuf, valable une heure, fait avec la clé), `ghs.sh` (`gh` en robot), `range-cle.sh` (range la clé téléchargée sans la lire), `git-credential-sovermap.sh` (l'aide de `git` pour `https://github.com/sovermap/` seulement) ;
- `app.json`, qui n'est pas secret :

```json
{
  "nom": "sovermap",
  "appId": 5971287,
  "clientId": "Iv23liYx5Yo2RpDTKAIg",
  "installationId": 186956392,
  "botId": 362490283,
  "botLogin": "sovermap[bot]"
}
```

- `cle.pem`, la clé privée : voir le point 3. Personne ne la lit jamais, ni ne l'affiche, ni ne la copie : seul `jeton.mjs` s'en sert.

## 3. Une clé neuve

Dans le navigateur, avec le compte du propriétaire : réglages de l'organisation `sovermap` › « Developer settings » › « GitHub Apps » › « sovermap » › « Private keys » › « Generate a private key ». Le navigateur télécharge un fichier `.pem` dans Téléchargements, qu'on n'ouvre jamais. Puis, dans Git Bash :

```sh
bash "$USERPROFILE/.config/sovermap-app/range-cle.sh"             # premier PC : « 1 clé déplacée, 0 restante »
bash "$USERPROFILE/.config/sovermap-app/range-cle.sh" --rotation  # une clé existe déjà
```

Dès que la clé neuve marche (point 4), l'ancienne se supprime dans la même page des réglages (« Delete ») : après un changement de PC aussi, pas seulement après une perte ou une fuite supposée (l'ancien PC garderait sinon une clé valable). Une clé n'expire pas d'elle-même.

## 4. Le contrôle

```sh
node "$USERPROFILE/.config/sovermap-app/jeton.mjs" --statut
```

Il doit finir par « statut : bon » : l'installation est celle de l'organisation `sovermap`, sur tous ses dépôts, avec exactement les permissions attendues (la liste est dans `jeton.mjs`). Puis `bash "$USERPROFILE/.config/sovermap-app/ghs.sh" api installation/repositories --jq .total_count` répond `1`.

## 5. `gh` sans compte, et `git` en robot

- Un dossier vide, jamais connecté : `%USERPROFILE%\.config\gh-anonyme\`. La variable `GH_CONFIG_DIR` le vise : un `gh` nu ne peut alors rien faire (il demande une connexion, et on ne la lui donne jamais) ; seul `ghs` agit, en robot.
- Dans le dépôt local, l'identité du robot et l'aide aux identifiants, pour la seule adresse `https://github.com/sovermap/`, exactement dans cet ordre (sans `--add`, la deuxième commande écraserait la première, et le gestionnaire d'identifiants du compte personnel répondrait) :

```sh
git config user.name "sovermap[bot]"
git config user.email "362490283+sovermap[bot]@users.noreply.github.com"
git config commit.gpgsign false
git config tag.gpgsign false
git config credential.https://github.com/sovermap.helper ""
git config --add credential.https://github.com/sovermap.helper '!bash "$USERPROFILE/.config/sovermap-app/git-credential-sovermap.sh"'
git config credential.https://github.com/sovermap.useHttpPath true
```

## Ce qui ne change pas

Le propriétaire n'agit jamais lui-même sur le dépôt public avec son compte personnel : pas un clic « Run workflow », « Re-run », une fusion ou un commentaire. Il ouvre Claude Code dans `sovermap` et lui dit ce qu'il veut ; Claude Code agit en robot.
