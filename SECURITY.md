# Sécurité

## Signaler une faille

Merci de **ne pas** ouvrir d’issue publique pour une faille de sécurité.

Utilisez le **signalement privé de GitHub** :
1. ouvrez l’onglet **Security** de ce dépôt ;
2. cliquez sur **Report a vulnerability** ;
3. décrivez la faille, l’adresse concernée et les étapes pour la reproduire.

Le signalement n’est visible que des mainteneurs. Une première réponse est donnée dès que possible. Une correction est publiée avec une note qui crédite l’auteur du signalement, s’il le souhaite.

Vous pouvez aussi écrire à **security@sovermap.com**. Le fichier [`/.well-known/security.txt`](https://sovermap.com/.well-known/security.txt) du site (RFC 9116), refait à chaque déploiement et valable 360 jours, donne cette adresse et renvoie à cette page.

## Périmètre

- Le site (pages, en-têtes, politique de sécurité du contenu).
- La collecte quotidienne et les fichiers de données publiés.
- Le code de ce dépôt et ses dépendances.

## Ce que le site ne fait pas

Le site n’a ni compte ni cookie. Son seul formulaire, « Comparer deux ministères », n’a aucune saisie libre : deux choix dans des listes fermées, envoyés dans l’adresse de la page et comparés à la liste du jour. Il ne charge aucun service tiers dans le navigateur. Les données collectées sont affichées en texte, jamais interprétées comme du HTML.

## La politique de sécurité du contenu (CSP)

Le site envoie une CSP stricte : aucun domaine tiers (`default-src 'self'`), aucun cadre (`frame-ancestors 'none'`), aucun objet, aucun formulaire vers ailleurs. Une seule souplesse reste : `'unsafe-inline'` pour les scripts et les styles. Next.js écrit les données de chaque page dans de petits scripts en ligne ; sans cette souplesse, ils sont bloqués. Les deux autres voies ne conviennent pas ici : un « nonce » change à chaque requête, donc chaque page devrait être rendue à chaque visite, sans cache ; l'intégrité des scripts (SRI, expérimentale dans Next.js) ne couvre que les scripts externes. Essai refait le 29/11/2026 (Next.js 16.4.6) : sans `'unsafe-inline'`, 175 violations sur dix types de page ; le 22/11/2026, 137. Ce qui limite le risque : aucune saisie libre n’est envoyée au serveur, toutes les données s’affichent en texte (jamais en HTML), et le site ne charge rien d’un autre domaine.

**Les tests en ligne de la production ouverte** (02/12/2026) : Mozilla HTTP Observatory B+ (80 sur 100, 11 tests réussis sur 12) ; SSL Labs A+ sur la première adresse de Vercel, A sur la seconde, où Vercel refuse le testeur (HTTP 403), qui ne voit donc pas l'en-tête HSTS (même chiffrement : TLS 1.3, échange de clés post-quantique, CAA) ; internet.nl, le site : 77 % (HTTPS et DNSSEC réussis ; échecs : pas d'IPv6 chez Vercel, et une annonce de route d'une adresse des serveurs de noms de Cloudflare qui ne correspond pas à son autorisation RPKI, côté Cloudflare).

**Mozilla HTTP Observatory** : B+ (80 sur 100). Les 20 points perdus le sont pour `'unsafe-inline'` dans `script-src` (dans `style-src`, il ne coûte rien) ; les points de plus que le site gagne (Referrer-Policy, `frame-ancestors`, CORP) ne comptent qu’à partir de 90. Étudié le 01/12/2026 : chaque page est rendue à la demande avec les données du jour, puis gardée par le CDN ; ses scripts en ligne ne sont connus qu’après le rendu, si bien que ni un hachage ni le SRI ne peuvent les couvrir ; un nonce exigerait un rendu à chaque visite, ou un intermédiaire devant Vercel (un Worker), que Vercel déconseille et qui verrait chaque visite. B+ reste donc, par choix. À revoir quand Next.js saura hacher ces scripts ou les sortir de la page.

## La chaîne d’approvisionnement

- Chaque action de GitHub Actions est épinglée par l’empreinte complète de son commit ; chaque tâche a ses seules permissions, chacune expliquée par un commentaire ; aucune extraction du dépôt ne garde de jeton, sauf les deux qui écrivent la branche `donnees` (et qui n’envoient aucun artefact).
- **zizmor** (analyse statique des workflows) tourne dans la CI, à une version fixée et vérifiée par son empreinte : un constat de gravité élevée la rend rouge. Au 29/11/2026, zizmor 1.33.1 : aucun constat au profil normal ; au profil « auditeur », un seul : le secret de la liste des mots interdits n’est pas rangé dans un environnement (il ne sert qu’à une tâche sans dépendance, qui n’affiche que des nombres ; un environnement ajouterait des déploiements publics à chaque PR). Deux exceptions justifiées dans les workflows (`zizmor: ignore[artipacked]`) : les deux extractions qui gardent leur jeton pour écrire `donnees`.
- **OpenSSF Scorecard** note chaque semaine la chaîne du dépôt ; ses résultats sont publiés par l’OpenSSF (le badge du README), jamais versés aux alertes du dépôt : les contrôles qu’un projet tenu par un seul robot ne peut pas remplir (une relecture humaine de chaque changement, le fuzzing, le badge de l’OpenSSF) y resteraient des alertes ouvertes pour toujours.
- **CodeQL** analyse le code et les workflows ; l’analyse des secrets et la protection des envois sont actives ; Dependabot suit les dépendances et les actions, sauf la CLI de Vercel du déploiement, suivie à la main (plus bas).
- **La fusion automatique de Dependabot** (`.github/workflows/fusion-dependabot.yml`, depuis le 03/12/2026) : seulement les correctives et mineures de npm, sept jours au moins après leur sortie (une mise à jour de sécurité n’attend pas), quand les contrôles exigés sur `main` sont verts. Pour une PR de Dependabot, la CI tourne en entier (lint, types, tests, `npm audit`, e2e) ; le contrôle des mots interdits lit ses fichiers, ses identités et les empreintes de ses commits, mais jamais ses textes (titre, texte, branche, messages : des mots de tiers, dont le verdict public dirait à un mainteneur lequel de ses essais est un mot de la liste) ; une exécution lancée par Dependabot n’a que les secrets de Dependabot : la même liste y est écrite depuis le 04/12/2026 (`scripts/entretien/secret-dependabot.mjs`) et la protection de fusion de CodeQL ne s’applique pas : le message de la fusion est donc fixe, et n’entrent dans `main` que `package.json`, `package-lock.json` et le titre de la PR. L’action qui lit la mise à jour n’a aucun droit d’écriture ; jamais une majeure, jamais une mise à jour des actions de GitHub.
- Les fichiers ouverts de chaque jour (pas la copie de secours) portent une attestation de provenance : `gh attestation verify <fichier> -R sovermap/sovermap --signer-workflow sovermap/sovermap/.github/workflows/collecte.yml --source-ref refs/heads/main` (la Méthode le détaille).
- **Un seul jeton qui écrit rencontre du code de paquets : celui de Vercel, que reçoit sa CLI, vérifiée par ses empreintes** (audit neuf du site entier, 29/11/2026, et les deux relectures de la PR n° 8, 29 et 30/11/2026). Les archives du mois et les copies épinglées se calculent dans une tâche sans droit d’écrire, puis une autre tâche, sans npm ni copie du dépôt, publie leurs seuls fichiers attendus. Une PR venue d’un fork ne lance aucun essai : une condition dans les workflows, et le réglage des Actions qui fait attendre l’accord du mainteneur avant tout workflow d’un contributeur extérieur (« Require approval for all external contributors »). Le déploiement : la tâche qui tient le jeton de Vercel (limité au projet) ne lance ni npm ni aucun paquet du projet ; la CLI de Vercel y est deux fichiers exacts du registre npm (son lanceur et son binaire pour le runner), vérifiés par leurs empreintes avant d’être dépaquetés, dans une étape sans secret (`scripts/deploiement/cli-vercel.sh`, que la CI lance aussi à chaque PR ; mise à jour à la main, comme zizmor) ; elle reçoit le jeton par l’option de sa commande, et la variable qui le tient est retirée de son environnement ; Vercel construit le site sur ses propres machines, comme les préversions ; `probe:prod` tourne ensuite dans une autre tâche, sans aucun secret (une revue de sécurité automatique a montré qu’un build dans la même tâche aurait pu guetter l’étape du déploiement). Les parades en amont restent, pour les paquets du site : versions exactes et fichier de verrouillage, aucun script d’installation sans relecture, sept jours de délai avant une version neuve, `npm audit` dans la CI. La CLI de Vercel en est hors : ni Dependabot, ni `npm audit` ; ses avis de sécurité se lisent à la main, et le délai de sept jours s’applique à la main à sa prochaine version ; si elle manque son binaire vérifié, elle échoue au lieu d’en télécharger un. Écart : sa version 68.0.0, publiée le 27/11/2026 à 19:15 UTC, a été prise le lendemain, avant ce délai ; elle le dépasse le 04/12/2026.

## In English

Please do not open a public issue for a security vulnerability. Use GitHub’s private reporting instead: **Security** tab, then **Report a vulnerability**. You may also write to **security@sovermap.com** (see [`/.well-known/security.txt`](https://sovermap.com/.well-known/security.txt)).
