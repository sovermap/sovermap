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

## In English

Please do not open a public issue for a security vulnerability. Use GitHub’s private reporting instead: **Security** tab, then **Report a vulnerability**. You may also write to **security@sovermap.com** (see [`/.well-known/security.txt`](https://sovermap.com/.well-known/security.txt)).
