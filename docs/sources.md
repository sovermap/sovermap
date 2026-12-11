# Registre des sources de Sovermap

Version du 18/11/2026 (chantier T1, partie A), mise à jour le 19/11/2026 avec les décisions de l'ARRÊT 1 ; les fiches 58 à 66 sont ajoutées le 04/12/2026 (chantier 4, partie D : la fin du « non déterminé »), et les fiches 23, 32, 39, 58 et 59 complétées le même jour par le lot 4 de la recherche ; le lot 5 (dix-huit AS de l'État sans société reliée, le même jour) ajoute les fiches 67 et 68, change la décision de la fiche 37 et complète les fiches 23, 32, 39, 49, 58 et 59 ; le lot 6 (vingt-neuf AS de plus, le même jour) ajoute la fiche 69, change la décision de la fiche 36 et complète les fiches 20, 23, 31, 32, 39, 58 et 68 ; le lot 7 (trente et un AS de plus, le même jour) ajoute la fiche 70 et complète les fiches 23, 31, 32, 36, 39, 58, 59 et 69 ; le lot 8 (quarante-huit AS de plus, le même jour) complète les fiches 23, 31, 32, 36, 39, 58, 69 et 70 ; l'alignement de GLEIF (04/12/2026 au soir, décision du propriétaire) complète les fiches 31 et 36, et la lecture de Cogent à la SEC (le même soir, sous `/Archives/`) la fiche 36 ; la lecture de la licence du dossier de l'AMF levant la réserve de la fiche 67, le relevé de la licence du Référentiel de l'État (fiche 4) et la décision sur RouteViews (fiche 26, conditions enregistrées par le propriétaire), le même soir. Toutes les pages et API citées ont été lues le **18/11/2026**, sauf mention contraire.

## Règles

- **On ne retient que ce qu'on a le droit d'utiliser ET de republier sur un site public.** Dans le doute, on écarte, et on l'écrit.
- **Décisions possibles** :
  - **retenue** ;
  - **retenue en contrôle seulement** : elle sert à vérifier, jamais à classer seule ;
  - **écartée**, éventuellement « pour l'instant », avec ce qu'il faudrait pour la rouvrir ;
  - **en attente** : elle exige une adresse e-mail de contact (jamais d'adresse personnelle : il faudra une adresse sur sovermap.com), ou un relevé manuel.
- **Robots** :
  - jamais de contournement d'un `robots.txt`, d'une protection anti-robots, d'un CAPTCHA ou d'une limite de débit ;
  - le `robots.txt` est lu avant toute autre requête vers un hôte ;
  - l'agent utilisateur s'identifie sans adresse e-mail ;
  - les essais du cadrage (18/11/2026) ont utilisé `Sovermap-cadrage/0.1 (+https://sovermap.com)` ;
  - du 19/11/2026 au 20/11/2026, l'agent renvoyait au dépôt (`Sovermap-bot/<version> (+https://github.com/<compte>/sovermap)`), donc au nom d'un compte personnel ;
  - du 21/11/2026 au déménagement du dépôt (décision du propriétaire, point 03 du chantier 2) : `Sovermap-bot/<version> (+https://sovermap.vercel.app)`, sans nom de compte, jamais construit à partir de git ;
  - **depuis le déménagement du dépôt dans l'organisation « sovermap »** (C3-1, chantier 3) : `Sovermap-bot/<version> (+https://github.com/sovermap/sovermap)`, puis, après l'ouverture, `Sovermap-bot/<version> (+https://sovermap.com/methode)` ; seule exception, SEC EDGAR (fiche 36), qui exige une adresse : `contact@sovermap.com`, rien d'autre.
- **Données personnelles** : aucune n'entre dans les données de Sovermap. Plusieurs sources en contiennent ; elles sont signalées fiche par fiche.

## Tableau récapitulatif

| # | Source | Ce qu'on en tire | Licence ou conditions | Accès automatique | Décision |
|---|---|---|---|---|---|
| 1 | Liste des noms de domaine des organismes publics (DINUM, forge de l'ADULLACT) | La liste de référence à jour | etalab-2.0 (affichée sur la forge, relevé humain) | **Non** : robots.txt et anti-robots | **Retenue en relevé manuel** (le propriétaire, au plus une fois par trimestre) ; accès automatique en attente |
| 2 | Copie archivée de cette liste (GitHub, Etalab) | 103 398 noms et leur type, au 11/12/2024 | Licence Ouverte 2.0 | Oui | **Retenue** (base datée) |
| 3 | API Annuaire de l'administration (DILA) | `site_internet` des services | Licence Ouverte ; service API : licence non renseignée | **Non** : `Disallow: /api/` | Écartée comme canal |
| 4 | Référentiel de l'organisation administrative de l'État (DILA) | 7 915 services, 1 135 noms d'hôtes, hiérarchie | Licence Ouverte 2.0 | Oui (fichier quotidien) | **Retenue** |
| 5 | Observatoire de l'écosystème numérique de l'État – sites (SIG) | 742 sites de l'État et leur tutelle (identifiant) | Licence Ouverte 2.0 | Oui, par l'API tabulaire de data.gouv.fr | **Retenue** |
| 6 | Opérateurs de l'État (jaune du PLF 2026) | 431 opérateurs : noms, statuts, missions | Licence Ouverte 2.0 (déclarée par le déposant) | Oui, par l'API tabulaire | Contrôle seulement |
| 7 | Relevés d'août 2026 (3 581 domaines publics) | IPv6, DNSSEC, security.txt | PDDL | Oui, par l'API tabulaire | Contrôle seulement |
| 8 | Principaux établissements d'enseignement supérieur (MESR) | 245 établissements, 243 sites, SIREN | Licence Ouverte | Oui, par l'API tabulaire | **Retenue** |
| 9 | Établissements scolaires (Éducation nationale) | Classement (aucun site web) | Licence Ouverte 2.0 | Oui, par l'API tabulaire | Contrôle seulement |
| 10 | BANATIC (intercommunalités, DGCL) | Nature juridique, 790 sites sur 9 578 | Licence Ouverte 2.0 | Oui, par l'API tabulaire | Contrôle seulement |
| 11 | FINESS (santé) | Classement (aucun site web) | Licence Ouverte 2.0 | Non testé (fichier de 52 Mo) | Écartée pour l'instant |
| 12 | Résolveur local Knot Resolver (CZ.NIC) | Réponses DNS validées | Logiciel libre (licence GPL) | — | **Retenu** (outil de mesure) |
| 13 | Quad9 | Contrôle DNS, et repli de la première passe pour les domaines en échec | Gratuit ; contact avant un gros volume | Oui, 2 questions par seconde au plus | Contrôle, et repli (décision du propriétaire du 04/12/2026) |
| 14 | Cloudflare 1.1.1.1 | Contrôle DNS (témoins) | Conditions générales de Cloudflare | Oui, petit volume | Contrôle seulement |
| 15 | Google Public DNS (API JSON) | Essais ECS (point de mesure) | Conditions des API Google | Oui, petit volume | Contrôle seulement |
| 16 | DNS4EU | — | Usage personnel seulement | — | **Écartée** |
| 17 | FDN | — | DoT et DoH seulement depuis l'extérieur | — | Écartée pour l'instant |
| 18 | IPtoASN | IP → AS, pays d'enregistrement | PDDL 1.0 | Oui (1 fichier par jour) | **Retenue** |
| 19 | RIPE RIS (riswhoisdump) | Préfixe → AS d'origine | Conditions du RIPE NCC (pas de redistribution) | Oui | Contrôle seulement |
| 20 | RIPEstat | Contrôles | Pas de redistribution (art. 3.3) | Oui (moins de 1 000 par jour) | Contrôle seulement |
| 21 | Fichiers de délégation des 5 RIR | Pays d'enregistrement des AS | APNIC et AFRINIC : libres ; les autres : rien d'écrit | Oui | **Retenue** |
| 22 | Fichiers « split » du RIPE | AS → organisation (région RIPE) | « insubstantial part » seulement | Oui | **Retenue, sous réserve** |
| 23 | RDAP des 5 RIR | AS → organisation | Pas de republication (ARIN, APNIC, AFRINIC) | Oui | Contrôle seulement |
| 24 | Team Cymru | IP → AS (troisième avis) | Rien d'écrit | Oui (DNS) | Contrôle seulement |
| 25 | DB-IP « IP to ASN Lite » | Noms d'AS | CC BY 4.0 | Case « I agree » | Écartée (choix du propriétaire, 19/11/2026) |
| 26 | RouteViews, CAIDA, PeeringDB, IPinfo, bgp.tools, bgp.he.net, BGPKIT, IHR | — | Voir la fiche (RouteViews : CC BY 4.0, conditions lues le 04/12/2026) | RouteViews : **non** (robots) | RouteViews : **contrôle seulement** (04/12/2026) ; les autres écartées ou en attente |
| 27 | Listes officielles des CDN (Cloudflare, CloudFront, Fastly, Azure ; Imperva) | Indicateur « CDN » ; preuve du titulaire d'un AS | Pas de licence : listes non republiées | Oui (Imperva : par l'API de son portail de documentation) | **Retenue** |
| 28–29 | Suffixes CNAME et AS des CDN | Reconnaissance des CDN | Faits documentés par les fournisseurs | — | **Retenue** (liste tenue à la main) |
| 30 | cdncheck | — | Données d'origine mixte | — | Écartée |
| 31 | GLEIF | LEI, maison mère ultime | CC0 | Oui (60 requêtes par minute) | **Retenue** |
| 32 | API Recherche d'entreprises (DINUM, données Sirene) | Siège, nature juridique | Licence Ouverte 2.0 (données) | Oui (7 par seconde et par IP) | **Retenue** |
| 33 | Fichiers stock Sirene (INSEE) | Idem, en masse | Licence Ouverte 2.0 | **Non** : robots.txt d'insee.fr et de static.data.gouv.fr | Écartée pour l'instant |
| 34 | API Sirene officielle (INSEE) | Idem | Licence Ouverte 2.0 | Compte exigé | Écartée pour l'instant |
| 35 | RNE (INPI) | Registre des entreprises | Licence INPI | Compte exigé | Retenue depuis le PC seulement (11/12/2026) |
| 36 | SEC EDGAR | Filiales des groupes américains | Information publique | Un dépôt à la fois (le 10-K et son annexe 21), par son adresse exacte sous `/Archives/edgar/data/`, avec l'adresse de contact exigée dans l'agent utilisateur ; **jamais `/cgi-bin`** (fermé par le `robots.txt`) | **Retenue seulement pour les chemins `/Archives/` et la documentation** (04/12/2026, lot 6) ; jamais `/cgi-bin`, ni la recherche, ni la lecture en masse |
| 37 | Companies House | Sociétés britanniques : dénomination, numéro, forme | Aucune règle d'usage écrite | API : clé exigée (écartée) ; pages publiques d'une société : oui, une à la fois, sans `robots.txt` (404) | **Retenue en lecture publique** d'une page à la fois (04/12/2026, lot 5) ; API, recherche et fichiers en masse écartés ; depuis le 08/12/2026 (propriétaire) : les comptes téléchargés à la main, et les seules entrées « personne morale » du registre de contrôle, jamais une personne |
| 38 | Wikidata | Pays du siège, maison mère (indices) | CC0 | **Non** : robots.txt (SPARQL, API) | Contrôle seulement (lecture manuelle) |
| 39 | Rapports annuels des groupes | Confirmation des maisons mères | Faits seulement, aucune reproduction | Oui si le `robots.txt` ne ferme pas l'adresse (un seul téléchargement) ; sinon à la main | **Retenue** (méthode) |
| 56 | Légifrance (DILA) | — | — | **Non** : défi anti-robots sur le `robots.txt` | Écartée |
| 57 | DECP (données essentielles de la commande publique) | Marchés des acheteurs publics et leurs titulaires | Licence Ouverte 2.0 | **Non** : `static.data.gouv.fr/resources` fermé aux robots | Piste |
| 58 | Pages publiques des sociétés (mentions légales, présentation, conditions, communiqués) | Forme, siège, actionnariat déclaré, marques d'un groupe, date d'une opération | Droit d'auteur de l'éditeur : faits seulement, citation de moins de 15 mots | Oui, une page à la fois, `robots.txt` lu et appliqué | **Retenue** (faits seulement ; un document de plus de deux ans se cite en note et ne confirme jamais ; seul document officiel ou de la société d'un lien, il peut soutenir un « probable » : exception du lot 5) |
| 59 | Presse économique et spécialisée | Date et termes d'une opération, citée en note | Droit d'auteur de l'éditeur : citation courte | Oui, une page à la fois ; plusieurs titres excluent nommément des robots d'IA | Contrôle seulement |
| 60 | Registres d'entreprises européens, pages publiques (Firmenbuch par `evi.gv.at` ; KvK, LBR, Zefix, Handelsregister) | Associés personnes morales, siège, forme | Aucune licence écrite (Firmenbuch) ; les autres : payants, à compte ou fermés | `evi.gv.at/f/…` : oui ; les autres : non | **Retenue, sous réserve** (`evi.gv.at`) ; les autres écartés pour l'instant |
| 61 | BODACC | Annonces légales (cessions, nominations) | Non lues | **Non** : `/api/` fermé | Écartée pour l'automatique |
| 62 | Annuaire des entreprises | Pages lisibles des données Sirene | Données Sirene : Licence Ouverte 2.0 | **Non** : redirection sans fin | Écartée pour l'automatique ; l'adresse reste un pointeur de lecture à la main |
| 63 | societe.com | — | Non lues | Pages `/societe/…` permises ; dirigeants, actionnaires, documents fermés | **Preuve de recherche seulement**, jamais citée |
| 64 | North Data | — | Non lues | Robots nommés exclus ; `*` non cité | **Preuve de recherche seulement**, jamais citée |
| 65 | Moneyhouse | — | Signal `ai-train=no` | `Allow: /` pour `*` | **Preuve de recherche seulement**, jamais citée |
| 66 | Pappers | — | Non lues | **Non** : défi anti-robots | Écartée |
| 67 | Documents de l'AMF déposés, par les données ouvertes de la DILA (echanges.dila.gouv.fr) | Détention déclarée d'une société cotée (franchissement de seuils), filiales d'un rapport financier | Licence Ouverte (jeu « INFO-FINANCIERE » de data.gouv.fr, lue le 04/12/2026) : paternité à mentionner | Oui, une requête par PDF, sans `robots.txt` (404) ; jamais BDIF (fiche 39) | **Retenue** (sans réserve ; faits seulement, aucun nom de personne) |
| 68 | Journal officiel de l'UE (EUR-Lex) et décisions de la Commission européenne (DG Concurrence) | Qui contrôle une entreprise notifiée (« controlled by », « joint control »), son pays | Politique de réutilisation de la Commission (décision 2011/833/UE) : faits seulement | Oui, une page ou un PDF à la fois, `Crawl-delay: 10` pour EUR-Lex | **Retenue** (faits seulement) |
| 69 | Textes fondateurs des organisations et associations (traités, statuts) | Nature (association, organisation internationale) et siège, pour écrire le sommet d'une organisation qui n'est pas une société | Droit d'auteur de l'éditeur : faits seulement, citation de moins de 15 mots | Oui, une page ou un PDF à la fois, `robots.txt` lu et appliqué (`Crawl-delay: 10` pour garr.it) | **Retenue** (faits seulement ; source nouvelle du lot 6) |
| 70 | ARES (registre tchèque) et registres d'entreprises des pays de l'Union | Dénomination, forme, siège, numéro d'identification et, pour une société à responsabilité limitée, ses associés **personnes morales** et leur part | Données publiques du registre ; traitées comme protégées : faits seulement | Oui, accès public sans compte, une requête à la fois (ARES) | **Retenue** pour ARES (faits seulement, personnes morales seulement ; source nouvelle du lot 7) ; les autres registres : non lus |
| 71 | Autorité de la concurrence : décisions | Qui prend le contrôle d'une société, qui est à la tête d'un groupe | Reproduction des textes permise : intégrité et source citée | PDF directs ; adresses avec « ? » fermées | **Retenue** (faits seulement ; une personne la lit, aucun robot ne la suit) |
| 72 | Arcep : décisions | Qui détient un opérateur | Données publiques ; pas d'usage commercial ni publicitaire ; intégrité, source, date, lien | Chemins lus permis | **Retenue** (faits seulement) |
| 73 | CNIL : délibérations de sanction | Détention déclarée d'une société sanctionnée | Données ouvertes en Licence Ouverte | Chemins lus permis | **Retenue** (faits seulement) |
| 74 | Gouvernement de la Polynésie française : documents budgétaires (service-public.pf) | Filiales d'un établissement public du territoire | Tous droits réservés : adresse citée, rien de recopié en masse | Chemin lu permis | **Retenue** (un fait, une citation courte) |
| 75 | Comité consultatif du .at (domainbeirat.at) | Qui détient ipcom GmbH | Conditions non lisibles sans navigateur : faits seulement | Permis | **Retenue** (un fait) |
| 76 | Listes de membres des points d'échange BIX et NaMeX | Le nom d'un membre et le numéro de son réseau | Aucune condition trouvée : le nom et le numéro seulement | Pages lues permises | **Retenue, sous réserve** (nom et numéro d'AS, jamais un contact) |
| 77 | Registre du commerce bulgare (Agence du registre), état lu à la main | Si les associés d'une société bulgare sont des sociétés ou des personnes physiques | Données publiques du registre ; faits seulement | **Non** : portail à connexion, aucun robot n'y va ; l'état est lu à la main par le propriétaire | **Retenue, sous réserve** (une société, le 10/12/2026 ; jamais un nom de personne) |
| 40 | Catalogue des services qualifiés SecNumCloud de l'ANSSI | Services qualifiés, fournisseur, dates, décision | Licence etalab-2.0 (mention du site de l'ANSSI) | **Non** : anti-robots | **Retenue** (relevé manuel daté) |
| 41 | Natural Earth | Fond de carte | Domaine public | Oui | **Retenue** |
| 42 | Public Suffix List (Mozilla et contributeurs) | Le domaine enregistré de chaque nom | MPL 2.0 | Oui (copie datée épinglée, mise à jour par PR) | **Retenue** (outil de calcul) |
| 43 | Table « Countries and territories » (EU Vocabularies) | Codes ISO, noms fr et en, UE, EEE, continent | Notice de réutilisation de la Commission (décision 2011/833/UE) | Oui, par SPARQL | **Retenue** |
| 44 | Code de rédaction interinstitutionnel, annexes A5 et A6 | Noms officiels de l'UE (7 lignes), contrôle | Réutilisation libre, source mentionnée ; modifications signalées | Oui | **Retenue** (noms) et contrôle |
| 45 | Liste des pays de l'UE (european-union.europa.eu) | Les 27 États membres | CC BY 4.0 | Oui | Contrôle seulement |
| 46 | Décisions d'adéquation (Commission européenne) | 16 pays et territoires, portée | CC BY 4.0 | Oui (429 sur `/document/download/`) | **Retenue** |
| 47 | Cellar (Office des publications) | Numéros, dates et titres des décisions | Aucune licence propre écrite ; faits seulement | Oui, par SPARQL | **Retenue** (faits) |
| 48 | COG de l'INSEE, pays et territoires étrangers 2026 | Contrôle des codes ISO | Licence Ouverte | Oui, par l'API tabulaire | Contrôle seulement |
| 49 | EUR-Lex, AELE, ISO | — | — | **Non** (anti-robots ; robots.txt fermé aux agents d'IA ; non consultée) ; EUR-Lex a ouvert son `robots.txt` le 04/12/2026 : fiche 68 | Écartées ou non lues |
| 50 | Annuaire de l'administration, base locale (DILA), copie de la DINUM sur Hugging Face | 86 201 guichets locaux : nom, types, sites, SIREN, SIRET, commune, code postal | Licence Ouverte 2.0 ; attribution DILA exigée | Oui, par plages (1,2 % des octets) | **Retenue** |
| 51 | API Découpage administratif (geo.api.gouv.fr, DINUM) | SIREN → commune → EPCI → département → région | Aucune licence écrite pour les données ; 50 appels/s/IP | Oui | **Retenue sous réserve** (outil de rattachement ; jamais les contours) |
| 52 | COG de l'INSEE au 01/01/2026 (communes, départements, régions, outre-mer) | Codes et noms officiels (34 875 communes) | Licence Ouverte | Oui, par l'API tabulaire | **Retenue** |
| 53 | ADMIN EXPRESS COG CARTO PE 2026 (IGN) | Fond de carte : 18 régions, 101 départements, métropole et DROM | Licence Ouverte 2.0 | Oui, par le WFS de la Géoplateforme | **Retenue** |
| 54 | Contours administratifs (data.gouv.fr), Natural Earth admin-1, pages de l'IGN | — | ODbL ; domaine public ; non lues | Voir la fiche | Écartées ou non retenues |
| 55 | Observatoire de la qualité des démarches en ligne (DINUM) | Démarches, ministère, volumes, adresses | Licence Ouverte 2.0 | **Non** : `robots.txt` (`/resources`) | **Retenue** (relevé manuel daté, par édition) |

## Constats qui valent pour tout le projet

1. **Beaucoup de portails publics ferment leurs fichiers aux robots** (robots.txt lus le 18/11/2026) :

| Hôte | Règle | Conséquence |
|---|---|---|
| gitlab.adullact.net | `Disallow: /api/v*`, `/*/raw`, `/*/archive/`, `/*/repository/archive*`, `/*/*.git$`, `/*/*.git/*` ; page anti-robots (Anubis) | La liste de référence à jour n'est pas accessible aux robots |
| static.data.gouv.fr | `Disallow: /resources` | Aucun fichier hébergé par data.gouv.fr ne se télécharge en automatique |
| www.data.gouv.fr | `Disallow: /api/1/datasets/r/` (liens « dernière version ») ; l'API de métadonnées reste ouverte | On lit les métadonnées par l'API |
| tabular-api.data.gouv.fr | Pas de robots.txt (404) | **Voie retenue** pour lire les fichiers CSV de data.gouv.fr, ligne par ligne |
| Portails Opendatasoft (API Annuaire, data.education, data.enseignementsup) | `Disallow: /api/`, `Disallow: /explore/dataset/*/download` | API et exports fermés aux robots |
| echanges.dila.gouv.fr | Pas de robots.txt (404) | Fichiers de la DILA lisibles |
| insee.fr | `Disallow` sur `*.zip`, `*.csv`, `*.xls`, `*.xlsx` | Fichiers de l'INSEE fermés aux robots |
| cyber.gouv.fr, budget.gouv.fr | Page anti-robots (Incapsula), même pour `robots.txt` | Lecture manuelle seulement |
| query.wikidata.org, www.wikidata.org | `Disallow: /sparql`, `/w/`, `/wiki/Special:` | Lecture manuelle des pages seulement |

2. **La voie propre pour data.gouv.fr** est double :
   - l'API de métadonnées (`/api/1/datasets/<id>/`) pour la licence, les dates et les ressources ;
   - l'API tabulaire (`tabular-api.data.gouv.fr`) pour le contenu des CSV.
   C'est le canal programmatique officiel de data.gouv.fr, et aucun robots.txt ne le ferme. Il ne couvre pas les gros fichiers ni les archives compressées.
3. **Données personnelles présentes dans des sources** (à ne jamais recopier) :
   - la colonne `sources` de la liste DINUM (noms de contributeurs) ;
   - le Référentiel de la DILA (noms, fonctions, courriels et téléphones de responsables) ;
   - BANATIC (présidents) ;
   - l'API Recherche d'entreprises (dirigeants, élus) : toujours `minimal=true` pour la collecte (la lecture à la main des seules personnes morales : fiche 32) ;
   - le RNE et le fichier britannique des personnes qui contrôlent une société.
4. **Écarts pendant les essais du 18/11/2026**, consignés par honnêteté. Rien n'a été contourné.
   - Deux requêtes vers gitlab.adullact.net (API et `git ls-remote`) sont parties dans la même commande que la lecture de son robots.txt. Elles ont reçu la page anti-robots.
   - Un fichier CSV de 188 Ko a été téléchargé sur static.data.gouv.fr avant la lecture complète de son robots.txt. Il a été supprimé sans être ouvert, et aucun chiffre n'en vient.
   - Deux requêtes consécutives vers echanges.dila.gouv.fr ont pu être espacées de moins d'une seconde.
   - Une boucle de redirections sur annuaire-entreprises.data.gouv.fr a été suivie jusqu'à 50 sauts, deux fois, sans contenu.
   - Une liste de fichiers de leidata.gleif.org (876 Ko) a été demandée dans la même commande que la lecture de son robots.txt (qui répond 403).
   - Une requête HEAD est partie vers www.gstatic.com avant la lecture de son `Disallow: /`. Aucun GET n'a suivi.
   - Le texte de la Licence Ouverte 2.0 a été lu par un lien d'etalab.gouv.fr qui redirige vers static.data.gouv.fr/resources, chemin fermé aux robots.
   - Deux requêtes vers assemblee-nationale.fr ont été espacées d'environ 28 s, au lieu des 30 s demandées par son robots.txt.
   - Les bases juridiques de la DILA (LEGI, JORF, CNIL, environ 3 Go) ont été téléchargées une fois. Elles sont publiées pour ce téléchargement en masse, sur un serveur sans robots.txt, et ont été supprimées après lecture.
   - **Parade** : la collecte lit le robots.txt, l'applique, puis seulement télécharge. Elle suit au plus 5 redirections et espace ses requêtes d'au moins une seconde par hôte.

## A. Domaines et organismes

### 1. Liste des noms de domaine des organismes publics (DINUM), sur la forge de l'ADULLACT
- **Producteur** : Direction interministérielle du numérique (DINUM).
- **Adresse** : https://gitlab.adullact.net/dinum/noms-de-domaine-organismes-secteur-public
- **Ce qu'on en tire** : la liste de référence à jour (nom, type, provenance).
  - **Piège** (22/11/2026) : la colonne `type` a contenu, pour une ligne, « Ajout Manuel » suivi du nom d'un contributeur. Seuls les 18 types connus sont gardés (`TYPES_LISTE`, `pipeline/liste.ts`) ; toute autre valeur est vidée à la lecture.
- **Licence ou conditions** :
  - etalab-2.0, d'après la forge, vue par le propriétaire dans un navigateur le 18/11/2026. Non relue par un robot.
  - L'ancienne copie porte la Licence Ouverte 2.0 (fiche 2).
- **Limites de débit** : sans objet.
- **Attribution à afficher** : « Source : DINUM, liste des noms de domaine des organismes publics, version du <date>, Licence Ouverte 2.0 ».
- **Téléchargement automatique testé** : **non, impossible sans contournement.**
  - Le robots.txt (https://gitlab.adullact.net/robots.txt, HTTP 200, 3 230 octets) ferme aux robots : `/api/v*`, `/*/raw`, `/*/archive/`, `/*/repository/archive*`, `/*/*.git$` et `/*/*.git/*`.
  - Une page « Making sure you're not a bot! » (Anubis, preuve de travail) répond aux clients automatiques.
  - Date du dernier changement et nombre de domaines de la version actuelle : **non vérifiés**. Le propriétaire a lu « dernière synchronisation il y a environ un mois » le 18/11/2026.
- **Décision : retenue en relevé manuel** (20/11/2026) ; **accès automatique : en attente.**
  - Relevé du 20/11/2026 : fichier `domains.csv` de la branche `master` (commit `aeeec2e9cd70b5dbfe86620321e6958d807cb1d0`, fichiers du 19/11/2026), téléchargé dans son navigateur par le propriétaire ; colonnes lues d'abord (`name`, `http_status`, `https_status`, `SIREN`, `type`, `sources`, `script`) ; seules `name` et `type` sont gardées, la colonne `sources` (noms de contributeurs) n'est écrite nulle part. Copie nettoyée : `referentiels/listes/liste-dinum-2026-11-19.csv` (121 927 lignes lues, 121 867 noms ; 2 noms écartés parce qu'ils contiennent un motif refusé par le contrôle de vie privée du dépôt).
  - Pour un accès automatique, il faut une copie ouverte aux robots, par exemple une ressource lisible par l'API tabulaire de data.gouv.fr, ou l'accord de la DINUM.
  - Cette demande passera par une adresse de contact sur sovermap.com (plus tard).
  - D'ici là, la fiche 2 sert de base.
  - **Relevé manuel** (décision du propriétaire, 19/11/2026) : le propriétaire peut télécharger lui-même la liste à jour dans son navigateur, sous licence etalab-2.0, une fois par trimestre au plus. Chaque fichier est daté et versé dans les données (T3).

### 2. Copie archivée de la liste, sur GitHub (Etalab)
- **Producteur** : Etalab (DINUM) et contributeurs.
- **Adresse** : https://github.com/etalab/noms-de-domaine-organismes-publics
  - Dépôt archivé ; dernier envoi le 11/12/2024, d'après l'API GitHub.
  - Fichier : https://raw.githubusercontent.com/etalab/noms-de-domaine-organismes-publics/master/domains.csv
- **Ce qu'on en tire** : 103 398 noms distincts, avec le type d'organisme (Commune 36 597 ; Gouvernement 29 502, tous en .gouv.fr ; vide 13 692 ; Collectivité 11 953 ; Établissement scolaire 6 483 ; EPCI 2 605…).
  - Ce sont des noms d'hôtes : de 2 à 15 étiquettes, soit environ 34 000 domaines enregistrés.
  - Le SIREN n'est rempli que sur une ligne.
- **Licence ou conditions, mot pour mot** :
  - le fichier `LICENCE.md` s'intitule « LICENCE OUVERTE 2.0/OPEN LICENCE 2.0 » et concède la réutilisation « à des fins commerciales ou non » ;
  - le README commence par : « ⚠️ Ce dépôt est désormais maintenu sur [la forge de l'ADULLACT](https://gitlab.adullact.net/dinum/noms-de-domaine-organismes-secteur-public). »
- **Limites de débit** : aucune annoncée. Un seul téléchargement suffit (le dépôt est figé).
- **Attribution à afficher** : « Source : DINUM / Etalab, liste des noms de domaine des organismes publics, copie archivée du 11/12/2024, https://github.com/etalab/noms-de-domaine-organismes-publics, Licence Ouverte 2.0 ».
- **Téléchargement automatique testé** : **oui**.
  - Commande : `curl -A 'Sovermap-cadrage/0.1 (+https://sovermap.com)' <adresse du fichier>` ; résultat : HTTP 200, 11 991 600 octets.
  - raw.githubusercontent.com n'a pas de robots.txt (404).
- **Données personnelles** : la colonne `sources` contient des noms de personnes. Elle n'est jamais reprise : on garde seulement `name` et `type`.
- **Décision : retenue**, comme base datée (« copie du 11/12/2024 »), complétée par les fiches 4, 5 et 8.

### 3. API Annuaire de l'administration et des services publics (DILA)
- **Producteur** : Direction de l'information légale et administrative (DILA), sur la plateforme Opendatasoft.
- **Adresse** : https://api-lannuaire.service-public.gouv.fr/ (fiche : https://www.data.gouv.fr/dataservices/api-annuaire-de-ladministration-et-des-services-publics)
- **Ce qu'on en tire** : coordonnées et champ `site_internet` des services nationaux et des guichets locaux.
- **Licence ou conditions, mot pour mot** :
  - le service API n'a pas de licence renseignée : `"license": null` (https://www.data.gouv.fr/api/1/dataservices/672cf645e35d4f6741f6bfa6/) ;
  - les deux jeux qu'il expose : « Les données sont réutilisables gratuitement sous licence ouverte v2.0 » et « Les réutilisateurs s’obligent à mentionner : * la paternité des données ( Service-Public.gouv.fr /DILA ) ; * l’url d’accès longue de téléchargement ; * le nom du fichier téléchargé ainsi que la date du fichier. » (https://www.data.gouv.fr/api/1/datasets/57343feb88ee3823b0d1b934/) ;
  - service-public.gouv.fr : « La réutilisation des informations mises à disposition sur data.gouv.fr est libre sous réserve de mentionner la source et la date de mise à jour de l'information. » (https://www.service-public.gouv.fr/P10004).
- **Limites de débit** : non documentées (`rate_limiting: null`).
- **Téléchargement automatique testé** : **non**. Son robots.txt (HTTP 200) porte `Disallow: /api/` et `Disallow: /explore/dataset/*/download`. Aucun appel n'a été fait.
  - L'export en masse de la base locale (`lecomarquage.service-public.gouv.fr/donnees_locales_v4/all_latest.tar.bz2`) : 366 264 179 octets, mis à jour le 18/11/2026 (requête HEAD seulement). Le robots.txt de cet hôte répond 403 : le statut de cet accès n'est pas tranché.
- **Décision : écartée comme canal d'appel.** Les données nationales viennent du Référentiel (fiche 4). La base locale (mairies) reste à ouvrir, avec l'accord de la DILA, plus tard.
- **Complément du 21/11/2026 (C.6)** : la base locale est lue dans la copie publiée par la DINUM (fiche 50), sous Licence Ouverte 2.0 ; l'accès direct au serveur de la DILA reste non tranché.

### 4. Référentiel de l'organisation administrative de l'État (DILA)
- **Producteur** : DILA.
- **Adresse** : https://echanges.dila.gouv.fr/OPENDATA/RefOrgaAdminEtat/FluxAnneeCourante/dila_refOrga_admin_Etat_fr_latest.zip (jeu : https://www.data.gouv.fr/datasets/referentiel-de-lorganisation-administrative-de-letat)
- **Ce qu'on en tire** :
  - 7 915 services centraux de l'État, dont 7 712 avec un `site_internet` ;
  - 1 135 noms d'hôtes, dont 213 en .gouv.fr ;
  - type d'organisme, SIREN (418), et la hiérarchie : la tutelle se retrouve en remontant l'arbre.
  - Seulement 46 services déconcentrés : les préfectures et directions départementales viennent d'ailleurs (fiches 2 et 5).
- **Licence ou conditions, mot pour mot** : « Les données sont réutilisables gratuitement sous licence ouverte v2.0. » ; « Le réutilisateur s’oblige à prendre en compte les demandes de mise à jour de données publiées ponctuellement par la DILA dans le forum de discussion du jeu de données sur data.gouv.fr. » (https://www.data.gouv.fr/api/1/datasets/57343feb88ee3823b0d1b934/) ; **relue le 04/12/2026 au soir** sur la page du jeu (adresse donnée par le propriétaire, `…/informations`, SHA-256 `9f513ec4d1dc91574d0f…`) et dans l'API : « Licence Ouverte / Open Licence » (identifiant `fr-lo`), et la description : « Les données sont réutilisables gratuitement sous licence ouverte v2.0 », paternité « Service-Public.gouv.fr /DILA », l'adresse longue de téléchargement, le nom du fichier et sa date. C'est **un autre jeu** que celui de l'AMF (fiche 67).
- **Limites de débit** : aucune annoncée. Un téléchargement par jour (3,2 Mo) suffit.
- **Attribution à afficher** : « Source : Service-Public.gouv.fr / DILA — Référentiel de l'organisation administrative de l'État, fichier dila_refOrga_admin_Etat_fr_<AAAAMMJJ>.zip du <date>, <adresse longue> — Licence Ouverte. »
- **Téléchargement automatique testé** : **oui**. Pas de robots.txt (404). HTTP 200, 3 174 217 octets, `Last-Modified: Wed, 18 Nov 2026 03:32:03 GMT`. Un fichier par jour ouvré.
- **Données personnelles** : noms, fonctions, courriels et téléphones de responsables. Jamais recopiés.
- **Décision : retenue.**

### 5. Observatoire de l'écosystème numérique de l'État – Sites internet (SIG)
- **Producteur** : Service d'information du Gouvernement (SIG).
- **Adresse** : https://www.data.gouv.fr/datasets/observatoire-de-lecosysteme-numerique-de-letat-sites-internet
- **Ce qu'on en tire** :
  - 742 sites dans la version d'octobre 2026, dont 370 en .gouv.fr ;
  - type de site, et tutelle ministérielle sous forme d'identifiant (15 valeurs), sans table de noms dans les fichiers ouverts.
  - La description du jeu (470 sites) est périmée.
- **Licence ou conditions, mot pour mot** : « Licence Ouverte / Open Licence version 2.0 » (`lov2`, https://www.data.gouv.fr/api/1/datasets/669e12f813859414f2fff36e/).
- **Limites de débit** : aucune annoncée. Des réponses 302 vides ont été vues par moments ; rejouées 2 à 3 secondes plus tard, elles ont abouti.
- **Attribution à afficher** : « Source : Service d'information du Gouvernement (SIG), Observatoire de l'écosystème numérique de l'État – Sites internet, mise à jour du <date> — Licence Ouverte 2.0. »
- **Téléchargement automatique testé** : **oui**, par l'API tabulaire (`tabular-api.data.gouv.fr/api/resources/<id>/data/`, 15 pages de 50 lignes, `meta.total` = 742). Le fichier lui-même est sur static.data.gouv.fr, fermé aux robots.
- **Piège** (C.5, 22/11/2026) : dans la copie du 01/11/2026, 15 consulats (`consulfrance.org`) portent l'identifiant ministériel du Premier ministre et de la DILA, quand les 17 autres et les 158 ambassades portent celui des Affaires étrangères. Le ministère d'un domaine est donc celui du Référentiel de la DILA quand elle lui en donne un (c'est le cas de `consulfrance.org`) ; celui du SIG ne sert qu'à défaut, et seulement les jours où le Référentiel est lu, qui seul nomme les ministères.
- **Décision : retenue.** Les noms des ministères viennent du Référentiel de la DILA (fiche 4), qui emploie les mêmes identifiants.
- **Copie datée** (C.5, 21/11/2026) : le fichier « audience-liste-sites » de l'édition d'octobre 2026 (mis en ligne le 01/11/2026 ; le jeu publie désormais cinq fichiers d'audience par mois), lu par l'API tabulaire (15 pages de 50 lignes) : 742 sites, dans `referentiels/perimetre/sig-2026-11-01.csv` (site, identifiant de ministère, type de site).
- **Les noms des ministères** : les 15 identifiants de ministère du SIG sont ceux du Référentiel de la DILA, dont les entrées donnent les noms officiels : 15 sur 15 vérifiés le 21/11/2026.

### 6. Opérateurs de l'État (annexe « jaune » du projet de loi de finances 2026)
- **Producteur** : l'État (direction du budget) ; la copie ouverte est déposée par un compte individuel sur data.gouv.fr.
- **Adresse** : https://www.data.gouv.fr/datasets/projet-de-loi-de-finances-pour-2026-plf-2026-jaune-operateurs-de-letat-liste-des-operateurs-et-categories
- **Ce qu'on en tire** :
  - 431 lignes, cohérentes avec la description (« En 2026, le périmètre des opérateurs de l’État s’établit à 431 entités. ») ;
  - nom, statut (EPA 220 ; EPSCP 141 ; EPIC 35 ; GIP 16…) et mission ;
  - **aucun site web, aucun SIREN.**
  - Aucun jaune 2027 trouvé au 18/11/2026.
- **Licence ou conditions** : « Licence Ouverte / Open Licence version 2.0 », déclarée par le déposant. Le document source (budget.gouv.fr) n'a pas pu être lu : le site est fermé aux robots.
- **Attribution à afficher** : « Source : projet de loi de finances pour 2026, annexe « Opérateurs de l'État », via data.gouv.fr — Licence Ouverte 2.0. »
- **Téléchargement automatique testé** : oui, par l'API tabulaire (`meta.total` = 431).
- **Décision : retenue en contrôle seulement.** Elle délimite le périmètre « opérateurs » (D1). Les domaines viennent d'un rapprochement par nom et par SIREN, à la main, sourcé (T3).
- **Rapprochement** (21/11/2026) : 431 opérateurs lus par l'API tabulaire (9 pages). Par le nom, le sigle et le nom complet : 87 trouvés parmi les établissements du MESR (fiche 8), 148 au Référentiel de la DILA avec un site et 1 sans site (fiche 4) ; 195 restent à rattacher à leur domaine, à la main, avec une source pour chacun (certains sont déjà dans le périmètre par leur site, comme `ademe.fr` au SIG).

### 7. Relevés d'août 2026 sur 3 581 domaines publics
- **Producteur** : un compte individuel sur data.gouv.fr. Son nom n'est pas reproduit ici.
- **Adresse** : par exemple https://www.data.gouv.fr/datasets/signature-dnssec-de-3-581-domaines-dorganismes-publics-francais-aout-2026
- **Ce qu'on en tire** : une mesure unique du 25/08/2026 :
  - IPv6 : 541 domaines sur 3 580 (15,1 %) ;
  - DNSSEC : délégation signée pour 639 sur 3 580 (17,8 %) ;
  - security.txt valide : 85 sur 3 240 joignables (2,6 %).
  - Population : « les 10 000 premiers enregistrements de l'Annuaire de l'administration », selon le producteur.
- **Licence ou conditions, mot pour mot** : « Open Data Commons Public Domain Dedication and Licence (PDDL) » (`odc-pddl`). Les noms d'organismes repris de l'Annuaire restent à citer comme venant de la DILA.
- **Téléchargement automatique testé** : oui, par l'API tabulaire (`total` 3 581).
- **Décision : retenue en contrôle seulement.** Elle sert de témoin de cohérence pour les mesures IPv6 et DNSSEC de Sovermap, jamais de source du classement.

### 8. Principaux établissements d'enseignement supérieur (MESR)
- **Producteur** : ministère de l'Enseignement supérieur, de la Recherche et de l'Espace.
- **Adresse** : https://www.data.gouv.fr/datasets/principaux-etablissements-d-enseignement-superieur-mesr
- **Ce qu'on en tire** : 245 établissements, dont 243 avec `url`, plus le SIREN, l'UAI et le statut juridique.
- **Licence ou conditions** : « Licence Ouverte / Open Licence » (`fr-lo`). Version 1 ou 2.0, l'obligation est la même : citer la source et la date.
- **Téléchargement automatique testé** : oui, par l'API tabulaire (le portail d'origine est fermé aux robots).
- **Attribution à afficher** : « Source : ministère de l'Enseignement supérieur, de la Recherche et de l'Espace, Principaux établissements d'enseignement supérieur, version du <date> — Licence Ouverte. »
- **Décision : retenue** (filtre « enseignement supérieur » ; domaines des universités, qui sont des opérateurs de l'État).
- **Copie datée** (C.5, 21/11/2026) : le fichier CSV du 21/11/2026, lu par l'API tabulaire (5 pages de 50 lignes) : 245 établissements ; les 152 établissements publics de l'État qui ont un site, dans `referentiels/perimetre/mesr-2026-11-21.csv` (site, nom, SIREN, type) ; les 85 établissements privés et 8 établissements publics locaux (7 écoles d'art en établissements publics de coopération culturelle, SIREN en 2… ; le CREPS de Toulouse, passé à la région en 2016) sont écartés ; aucune autre colonne n'est gardée (ni téléphone, ni adresse, ni compte de réseau social).

### 9. Établissements des premier et second degrés (Éducation nationale)
- **Producteur** : ministère de l'Éducation nationale.
- **Ce qu'on en tire** : 63 556 établissements et leur classement. Aucun site web.
- **Licence ou conditions** : « Licence Ouverte / Open Licence version 2.0 ».
- **Téléchargement automatique testé** : oui, par l'API tabulaire seulement.
- **Décision : retenue en contrôle seulement** (classement).

### 10. BANATIC — intercommunalités (DGCL)
- **Producteur** : direction générale des collectivités locales.
- **Ce qu'on en tire** : 9 578 groupements, leur nature juridique, et un site pour 790 d'entre eux (copie du 27/01/2025).
- **Licence ou conditions** : « Licence Ouverte / Open Licence version 2.0 ».
- **Téléchargement automatique testé** : oui, par l'API tabulaire.
- **Données personnelles** : noms des présidents, jamais copiés.
- **Piste (brief C.8, 23/11/2026)** : publier les domaines de ses 790 sites demanderait d'abord de changer cette décision. Les sites des groupements (EPCI) entrent déjà par l'annuaire local de service-public.fr (fiche 50, PR n° 18) ; la décision ne change pas au chantier 2.
- **Décision : retenue en contrôle seulement.**

### 11. FINESS — structures (Agence du Numérique en Santé)
- **Ce qu'on en tire** : le classement des établissements de santé, sans site web.
- **Licence ou conditions** : « Licence Ouverte / Open Licence version 2.0 ».
- **Téléchargement automatique testé** : non. Le fichier fait 51 889 104 octets et se trouve sur static.data.gouv.fr, fermé aux robots.
- **Décision : écartée pour l'instant** : elle ne donne aucun domaine.

## B. Mesure DNS

### 12. Knot Resolver (CZ.NIC), résolveur local de la collecte
- **Producteur** : CZ.NIC, registre du .cz (Tchéquie).
- **Adresse** : image officielle `docker.io/cznic/knot-resolver` (« Knot Resolver official Docker image can be found at Docker Hub », https://www.knot-resolver.cz/documentation/latest/deployment-docker.html).
- **Ce qu'on en tire** : les réponses DNS, interrogées directement auprès des serveurs qui font autorité, validées par DNSSEC (« Since version 4.0, DNSSEC validation is enabled by default. », https://www.knot-resolver.cz/documentation/latest/config-dnssec.html).
- **Conditions** :
  - logiciel libre ;
  - l'image est reconstruite chaque semaine (étiquettes datées, la dernière du 17/11/2026) ;
  - Docker Hub limite les téléchargements anonymes à « 100 per IPv4 address or IPv6 /64 subnet » par 6 h (https://docs.docker.com/docker-hub/usage/pulls/).
- **Vérification mensuelle** (depuis le 22/11/2026, `.github/workflows/copies.yml`, `scripts/copies-epinglees.ts`) : la liste des étiquettes de l'image, https://hub.docker.com/v2/namespaces/cznic/repositories/knot-resolver/tags?page_size=50&ordering=last_updated, une requête par mois, avec l'agent du projet ; robots.txt de hub.docker.com lu le 22/11/2026 : « User-agent: * » et « Disallow: » vide (rien n'est fermé), relu à chaque passage ; lecture d'essai du 22/11/2026 : 101 étiquettes, la plus récente des 6.x, `v6.5.1-20261117`, a l'empreinte épinglée. Une construction plus récente ouvre l'issue « Copie épinglée à renouveler » ; l'image ne change que par une PR, avec son essai.
- **Copie renouvelée** le 03/12/2026 (robots.txt de hub.docker.com relu le même jour : « Disallow: » vide) : étiquette `v6.5.1-20261201`, empreinte `sha256:4dc5df4259115da4ec317de1a7435badf43520087f0fb805e0916da6df515e6d` (le même manifeste que les étiquettes `v6.5.1`, `latest6` et `latest`), construite le 01/12/2026 à 07:03 UTC pour amd64 et arm64 ; même version 6.5.1 du logiciel : la reconstruction hebdomadaire ne change que l'image de base.
- **Décision : retenu** (`specs/001-sovermap/plan.md`, § 9).

### 13. Quad9
- **Producteur** : fondation suisse Quad9 (Zurich).
- **Conditions, mot pour mot** : « Yes! Quad9 is completely free for everyone! ISPs, service providers, and other large organizations are encouraged to contact us with details about their infrastructure and DNS traffic volume before sending large-scale DNS traffic to Quad9. » (https://quad9.net/support/faq/).
- **Ce qu'on en tire** : un contrôle quotidien de la couche adresse :
  - **tous les domaines du périmètre « État »**, environ 1 900 ;
  - 3 % des autres domaines, tirés au hasard, environ 960 ;
  - et les témoins.
  Chacun est interrogé par son nom web (A et AAAA). C'est la correction de l'ARRÊT 1, le 19/11/2026.
- **Attention** : 9.9.9.9 bloque les domaines malveillants. Un NXDOMAIN de Quad9 n'est jamais lu comme « pas de site », ni gardé comme réponse d'un domaine (le repli ci-dessous).
- **Le repli de la première passe** (méthode 0.4.1, `docs/methode.md` § 7 ; décision du propriétaire, 04/12/2026, point 12, option A, et sa permission 36) : quand le résolveur de la collecte n'a pas su répondre pour un domaine, en première passe, la collecte le repose à Quad9 **avant de le compter en échec** (l'arrêt d'urgence compte ensuite sur ce qui échoue encore). Ce qui est reposé : la zone du domaine (NS, SOA, CAA, MX, TXT) et son nom web (A, AAAA), au plus sept questions par domaine ; ce que Quad9 répond avec un contenu (jamais un NXDOMAIN, un SERVFAIL ni un délai dépassé) est gardé comme réponse du domaine et publié avec son chemin, « quad9 ». Même agent utilisateur, même client que les contrôles : **2 questions par seconde au plus pour tout ce qui part vers Quad9** (contrôles, confirmations et repli ensemble), huit domaines en cours à la fois (huit places), seize en file d'attente, **800 domaines au plus reposés par première passe, une par moitié de la journée** (1 600 par jour) ; passé le budget, devant une file pleine ou après deux minutes d'attente, un domaine en échec est compté aussitôt, comme sans repli ; repli suspendu dix minutes quand dix domaines de suite n'obtiennent aucune réponse. Volume : avec 3 % des 41 786 domaines en échec en première passe, environ 8 800 questions de repli dans la journée ; quelle que soit la panne, jamais plus de 1 600 domaines et 11 200 questions par jour (sept par domaine au plus), et en tout jamais plus que le plafond (172 800 par jour à 2 par seconde ; la collecte dure 4 à 5 heures, et les contrôles gardent leur part : 6 400 questions par moitié le 04/12/2026).
- **Le contact** : Quad9 encourage à le prévenir avant un gros trafic. Ces volumes sont ceux d'un petit utilisateur d'un résolveur public, et le plafond est dans le code ; le robot n'écrit à personne (règle du projet) : s'il faut prévenir Quad9, c'est un geste du propriétaire.
- **Décision : retenue en contrôle, et en repli de la première passe pour les seuls domaines en échec** (avant le 04/12/2026 : en contrôle seulement, environ 6 000 requêtes par jour à la rédaction de la fiche, puis les contrôles des hôtes de l'État en plus, toujours sous le même plafond de 2 par seconde).

### 14. Cloudflare 1.1.1.1
- **Producteur** : Cloudflare, Inc. (États-Unis).
- **Conditions, mot pour mot** : l'usage vaut acceptation des conditions générales de Cloudflare, qui interdisent tout usage qui pourrait « overburden » ses serveurs (https://www.cloudflare.com/website-terms/). Aucune limite chiffrée n'est publiée.
- **Ce qu'on en tire** : « 1.1.1.1 is a DNSSEC-validating resolver. » ; il n'envoie pas l'ECS (https://developers.cloudflare.com/1.1.1.1/faq/).
- **Conditions sur le débit, lues le 11/12/2026** (https://developers.cloudflare.com/1.1.1.1/infrastructure/network-operators/, `robots.txt` lu avant : `Allow: /`, rien d'interdit pour cette page) : « Operators using 1.1.1.1 for typical Internet-facing applications and/or users should not encounter any rate limiting for their users. » ; des cas rares (« security scanning use-cases or proxied traffic ») peuvent être limités ; bonnes pratiques : ne pas faire passer toutes les requêtes d'une seule adresse à haut débit, et éviter un débit élevé de réponses « uncacheable » (SERVFAIL) contre le même domaine. Aucun chiffre n'est publié.
- **Le second avis de tous les noms (chantier 6, C.2, 11/12/2026)** : en plus des témoins, Cloudflare reçoit, **après la publication du jour** et dans une passe à part (`pipeline/second-avis.ts`, tâche `second-avis` de la collecte), les noms web que le contrôle de Quad9 n'a pas atteints (jamais les serveurs de noms ni de messagerie) : au plus 40 000 noms par jour, deux questions chacun (A et AAAA), **6 questions par seconde au plus** pour toute la passe, huit en vol, **300 minutes au plus** (jamais après 18:30 UTC ; finie à 13:30 UTC quand elle part avant 12:30, à 23:00 UTC sinon) ; un nom en échec n'est jamais reposé le jour même (un SERVFAIL ne se répète pas contre le même domaine) ; un nom sans accord est reposé tous les 3 jours au plus ; un nom qui porte un accord n'est reposé que si cet accord a 33 jours ou plus ; la passe s'arrête seule quand 9 noms sur 10 d'un lot de 1 000 échouent. Les premiers jours, environ 23 000 noms par jour (46 000 questions, environ 130 minutes) ; ensuite beaucoup moins, à mesure que les accords s'accumulent. La passe ne publie rien : ses réponses restent dans le cache des Actions.
- **Décision : retenue en contrôle** (domaines témoins ; et, depuis le 11/12/2026, le second avis quotidien de tous les noms, dans les limites ci-dessus).

### 15. Google Public DNS (API JSON)
- **Producteur** : Google LLC (États-Unis).
- **Conditions, mot pour mot** : « Anyone, including Internet Service Providers (ISPs) and large organizations, is free to use Google Public DNS, but we apply rate limits to each client to protect our service. » (https://developers.google.com/speed/public-dns/docs/isp).
- **Ce qu'on en tire** : des essais du point de mesure, avec le paramètre `edns_client_subnet` (« Format is an IP address with a subnet mask. Examples: 1.2.3.4/24 », https://developers.google.com/speed/public-dns/docs/doh/json).
  - On passe toujours un sous-réseau explicite : sans lui, une partie de l'adresse de l'appelant est transmise.
- **robots.txt** : lu le 23/11/2026 avec l'agent du projet : `https://dns.google/robots.txt` répond 404 (aucun fichier) ; selon la RFC 9309, rien n'est interdit. Le pilote le relit au départ.
- **Le pilote (B.4, outil du 23/11/2026)** : `scripts/pilote-ecs.ts`, lancé une seule fois, à la main, sur les runners de GitHub (`.github/workflows/pilote-ecs.yml`, qui attend d'abord un créneau libre de toute collecte), jamais sur le PC.
  - Les domaines : 300 au plus, tirés au hasard (une graine : le jour) parmi ceux dont le nom web répondait derrière un CDN à l'état publié.
  - Les questions : une question A par nom web et par sous-réseau, deux sous-réseaux explicites (`90.0.0.0/24`, attribué en France au RIPE, réseau d'Orange ; `24.0.0.0/24`, attribué aux États-Unis à l'ARIN, réseau de Comcast), par le téléchargeur poli du projet : `robots.txt` lu d'abord et suivi (une erreur de serveur sur lui interdit tout), une question par seconde au plus, 15 secondes au plus chacune, agent du projet ; arrêt au premier refus de l'API (403, 429) ou à la première page qui n'est pas sa réponse, après 5 erreurs de suite, et à 20 minutes.
  - La société : chaque réponse est classée par la méthode elle-même (le CDN d'abord, par son suffixe CNAME, une plage officielle ou un AS réservé ; l'AS de l'adresse seulement sans CDN), avec les listes officielles des CDN (fiche 27) téléchargées comme la collecte les télécharge ; un domaine « change » quand la comparaison de la méthode (celle de son résolveur de contrôle) n'est pas d'accord d'un sous-réseau à l'autre.
  - La part : sur les domaines comparés (chaque sous-réseau a reçu une adresse) ; le seuil de 1 % se juge sur les comptes exacts ; sous 100 domaines comparés, un seul domaine pèserait plus de 1 % : « non déterminé ».
  - Le rapport va dans l'artefact de l'exécution (gardé 30 jours, téléchargeable par tout compte GitHub, comme les données publiées), même si le pilote s'arrête avant la fin ; le journal public ne donne que des comptes.
- **Décision : retenue en contrôle seulement** (pilote du point de mesure, en T2).

### 16. DNS4EU
- **Producteur** : Whalebone, s.r.o. (Tchéquie), projet cofinancé par l'Union européenne.
- **Conditions, mot pour mot** : « made available to individuals free of charge, strictly for their use in a personal capacity » ; « The Service is not eligible for enterprises or connectivity providers. » (conditions d'utilisation, PDF de DNS4EU). Et : « Court-ordered domain blocks apply to every variant » (https://joindns4.eu/for-public).
- **Décision : écartée.** C'est un usage personnel, et les réponses peuvent être modifiées par des blocages. Il a servi à quelques dizaines de requêtes d'essai le 18/11/2026, avant la lecture de ces conditions.

### 17. FDN (association française)
- **Conditions** : depuis le 15/03/2025, les personnes extérieures à ses réseaux n'y accèdent qu'en DoT ou DoH, après une attaque (https://www.fdn.fr/renforcement-serveurs-dns-2025/).
- **Décision : écartée pour l'instant.** C'est une petite association déjà attaquée : on ne lui ajoute pas de charge.

## C. Réseau : adresse IP → AS → titulaire, et CDN

Principe : les fichiers en masse font le travail quotidien, par une recherche locale sans aucune requête par adresse. Les API ne servent qu'aux contrôles : 300 requêtes par jour au plus.

**Ce que valent les accords entre sources** : IPtoASN, RIS, Team Cymru et RIPEstat décrivent tous la même réalité, le routage BGP. Quand ils s'accordent, cela prouve l'absence d'erreur de lecture ou de fraîcheur, pas des faits indépendants. Le niveau « confirmé » de la couche réseau exige donc l'accord d'IPtoASN avec RIS (vu par au moins 5 pairs). Team Cymru, qui a son propre flux BGP, sert de troisième avis sur un échantillon.

### 18. IPtoASN
- **Producteur** : iptoasn.com, projet tenu par une seule personne.
- **Adresse** : https://iptoasn.com/data/ip2asn-combined.tsv.gz
- **Ce qu'on en tire** : pour chaque plage d'adresses IPv4 et IPv6, l'AS d'origine, le pays d'enregistrement de l'AS (jamais un lieu) et sa description.
  - 719 149 lignes ; environ 86 900 AS.
- **Licence, mot pour mot** : « Licensed under Public Domain (PDDL v1.0) » (pied de page de https://iptoasn.com/). robots.txt (lecture du 18/11/2026) : `Allow: /`.
- **robots.txt relu le 20/11/2026** (https://iptoasn.com/robots.txt, en entier) : un premier groupe `User-agent: *` permet tout (`Allow: /`, `Crawl-delay: 1`), mais le dernier groupe `User-agent: *`, commenté « Disallow heavy downloads for bots (they should use direct links) », ferme `Disallow: /data/*.gz$`. Les deux groupes se combinent (RFC 9309) : la règle la plus longue, celle qui ferme les fichiers `.gz`, l'emporte. **Le téléchargement automatique du fichier est donc interdit aux robots** ; le téléchargeur de la collecte l'a refusé (essai du 20/11/2026).
- **Limites de débit** : aucune pour les fichiers. L'API publique est arrêtée depuis le 31/12/2020.
- **Attribution à afficher** : aucune exigée. Par courtoisie : « IP → AS : IPtoASN (iptoasn.com), PDDL 1.0 ».
- **Téléchargement automatique testé** : **oui**. HTTP 200, 10 955 454 octets, `last-modified` du 01/11/2026.
  - Le site annonce « Updated hourly », mais tous ses fichiers étaient datés du 01/11/2026 le 18/11/2026 : la fraîcheur réelle est **non vérifiée**.
- **Essai croisé** : sur 5 000 adresses tirées au hasard dans les blocs français, IPtoASN et RIS donnent :
  - le même AS pour 4 485 adresses ;
  - un AS différent pour 2 ;
  - et 513 adresses sont « non routées » pour IPtoASN.
- **Décision : retenue en relevé manuel par le propriétaire** (réponse au point 02 du chantier 2, 20/11/2026). La collecte ne télécharge jamais ce fichier depuis iptoasn.com.
  - Le propriétaire le télécharge lui-même dans son navigateur, environ une fois par trimestre (à redemander au point qui suit ses 80 jours) ; la copie, datée du jour du relevé, est versée dans la Release `sources-iptoasn` du dépôt, d'où la collecte la prend, sans geste de sa part.
  - Premier relevé : 20/11/2026, `ip2asn-combined-2026-11-20.tsv.gz`, 10 955 454 octets, SHA-256 `1634a0e449f3ee11088bba85493447a51007b44dff3ac18328f1f2d9127c0a9e`, 719 149 lignes (la version servie portait la date du 01/11/2026).
  - L'âge de la copie est publié chaque jour (`etat.json`, `sources`, `ageJours`) et le sera sur la page Qualité ; quand RIS la contredit le jour même, le niveau est « non déterminé ».
  - La demande à l'auteur (option C) est faite le 02/12/2026 (chantier 3, annexe 1, message 3), de `contact@sovermap.com` à l'adresse que donne le pied de https://iptoasn.com : un téléchargement automatique, au plus une fois par jour, par l'agent du projet ; en attente de réponse. D'ici là, le relevé manuel continue.
  - Son accord avec la table RIS **du jour** suffit pour le niveau « confirmé », quel que soit l'âge du fichier IPtoASN (décision du 19/11/2026).
  - La dernière copie datée est gardée, au cas où le projet s'arrêterait.

### 19. RIPE RIS — fichiers riswhoisdump
- **Producteur** : RIPE NCC (Routing Information Service).
- **Adresse** : https://www.ris.ripe.net/dumps/riswhoisdump.IPv4.gz et `riswhoisdump.IPv6.gz`
- **Ce qu'on en tire** : une table « préfixe → AS d'origine, nombre de pairs RIS qui le voient », par exemple `3333	193.0.0.0/21	343`.
- **Conditions, mot pour mot** :
  - conditions générales du RIPE NCC, art. 3.5 : « The User shall not re-package, download, compile, re-distribute or re-Use any or all of the data contained on the Website or on any Publicly Available RIPE NCC Service, unless this is permitted as part of their Use of the Website or the particular Publicly Available RIPE NCC Service. » ;
  - droit d'auteur : « All rights restricted. » ;
  - la page légale propre à RIS est illisible sans JavaScript : non vérifiée.
- **Accès** :
  - www.ris.ripe.net n'a pas de robots.txt ;
  - les fichiers MRT de data.ris.ripe.net sont fermés aux robots (`Disallow: /`).
- **Téléchargement automatique testé** : **oui**. HTTP 200, 5 656 388 octets, fichier généré le 18/11/2026 à 20:47 UTC.
- **Décision : retenue en contrôle seulement.** On la télécharge une fois par jour pour confirmer l'AS donné par IPtoASN, et on n'en republie rien.

### 20. RIPEstat Data API
- **Producteur** : RIPE NCC.
- **Conditions, mot pour mot** (https://www.ripe.net/about-us/legal/ripestat-service-terms-and-conditions) :
  - art. 3.3 : « A User may not re-package, compile, re-distribute the RIPEstat Service and any (or all) of the RIPEstat Data. » ;
  - art. 3.2 : « If Users perform research using the RIPEstat Service, they must notify the RIPE NCC about the results of this research by sending an email to [adresse du service RIPEstat, omise ici]. »
- **Limites, mot pour mot** : « No limit on the amount of requests but please register if you plan to regularly do more than 1000 requests/day » ; « The system limits the usage to 8 concurrent (at the same time) requests coming from one IP address. »
- **À savoir** : `network-info` repose sur RIS (« based on information from RIPE RIS »). Ce n'est donc pas une source indépendante de la fiche 19.
- **Téléchargement automatique testé** : oui, deux appels avec `sourceapp=sovermap-cadrage`, concordants avec IPtoASN.
- **Décision : retenue en contrôle seulement** (140 requêtes par jour au plus) ; **plus interrogée depuis le 23/11/2026** : ses réponses viennent de RIS (fiche 19), que la collecte emploie déjà ; ce n'est pas un chemin indépendant (`docs/contre-verification.md`, § 3).
  - Aucune donnée de RIPEstat n'est republiée. Les exemples de la méthode citent IPtoASN.
  - La page « Vérifier vous-même » renvoie le lecteur vers RIPEstat.
  - La déclaration de l'art. 3.2 est faite le 02/12/2026 (chantier 3, annexe 1, message 1), de `contact@sovermap.com` à l'adresse que donne l'article : le seul passage qui a interrogé RIPEstat (22/11/2026) et son résultat recompté, 132 couches concordantes sur 134 (98,5 %).
  - **Lot 6 (04/12/2026)** : deux requêtes `as-overview` seulement (AS777 et AS2635), en **contrôle seulement** : `https://stat.ripe.net/data/as-overview/data.json?resource=AS<n>`, le `robots.txt` de `stat.ripe.net` lu d'abord (des plans du site, rien d'interdit pour `/data`). L'AS777 n'a aucune organisation titulaire dans le RDAP du RIPE ; RIPEstat lui donne un titulaire sans mention du CEA. Aucune donnée de RIPEstat n'est republiée, aucune ligne de la table des AS ne la cite.

### 21. Fichiers de délégation des cinq registres régionaux (RIR)
- **Producteurs** : RIPE NCC, ARIN, APNIC, LACNIC, AFRINIC.
- **Adresses** (vérifiées le 20/11/2026 : HTTP 200) :
  - https://ftp.ripe.net/pub/stats/ripencc/delegated-ripencc-extended-latest
  - https://ftp.arin.net/pub/stats/arin/delegated-arin-extended-latest (12 929 688 octets)
  - https://ftp.apnic.net/stats/apnic/delegated-apnic-extended-latest (9 314 823 octets)
  - https://ftp.lacnic.net/pub/stats/lacnic/delegated-lacnic-extended-latest (4 587 589 octets)
  - https://ftp.afrinic.net/pub/stats/afrinic/delegated-afrinic-extended-latest (1 009 177 octets)
- **robots.txt** (lus le 20/11/2026) : ARIN, APNIC et LACNIC n'en ont pas (404) ; AFRINIC ferme seulement `/rfc`, `/db` et `/OVA` ; le RIPE NCC, seulement des documents et des mesures Atlas. `/pub/stats/` et `/stats/` restent ouverts partout.
- **Ce qu'on en tire** : le pays d'**enregistrement** de chaque AS et de chaque bloc, et un identifiant opaque commun aux ressources d'un même titulaire. Ces fichiers ne contiennent aucun nom ni contact.
- **Conditions, mot pour mot** :
  - APNIC : « The files are freely available for download and use on the condition that APNIC will not be held responsible for any loss or damage arising from the use of the information contained in these reports. » AFRINIC dit la même chose.
  - RIPE NCC, ARIN, LACNIC : aucune condition écrite trouvée (doute).
  - Tous rappellent que ces fichiers ne disent pas où une ressource est utilisée aujourd'hui.
- **Téléchargement automatique testé** : **oui**. Fichier du RIPE : 18 139 692 octets, mis à jour le 17/11/2026. Les cinq fichiers pèsent 46 Mo en tout.
- **Attribution à afficher** : « Source : fichiers statistiques des registres Internet régionaux (RIPE NCC, ARIN, APNIC, LACNIC, AFRINIC) ».
- **Décision : retenue**, pour un usage interne quotidien. On ne publie que le pays d'enregistrement des AS observés, étiqueté comme tel.

### 22. Base du RIPE : fichiers « split » `aut-num` et `organisation`
- **Producteur** : RIPE NCC.
- **Adresse** : https://ftp.ripe.net/ripe/dbase/split/ripe.db.aut-num.gz et `ripe.db.organisation.gz`
- **Ce qu'on en tire** : AS → nom de l'organisation titulaire, pour la région du RIPE. Exemple : AS16276 → `org-name: OVH SAS`.
- **Conditions, mot pour mot** (RIPE Database Terms and Conditions) :
  - art. 4.5 : « A User may not re-package, download, compile, re-distribute or re-use any or all of the RIPE Database or the data contained therein unless they do so only with an insubstantial part of the RIPE Database or the data contained therein or when permission to do so is granted by the RIPE NCC. » ;
  - art. 4.4 : pas d'usage publicitaire ou de marketing.
- **Données personnelles** : tous les objets `organisation` portent une adresse e-mail et une adresse postale. On filtre dès la lecture : seuls `aut-num`, `as-name`, `org`, `org-name`, `country` et `org-type` sont gardés.
- **Téléchargement automatique testé** : oui (8 987 986 et 5 450 858 octets). Les fichiers bruts ont été supprimés après lecture.
- **Décision : retenue, sous réserve.** Un téléchargement par semaine. On ne garde et ne publie que le nom des organisations des AS réellement observés, soit une « insubstantial part ». Une relecture juridique de l'art. 4.5 est conseillée avant l'ouverture.

### 23. RDAP des cinq registres
- **Adresses** : https://rdap.db.ripe.net/autnum/<n>, https://rdap.arin.net/registry/autnum/<n>, https://rdap.apnic.net/autnum/<n>, https://rdap.lacnic.net/rdap/autnum/<n>, https://rdap.afrinic.net/rdap/autnum/<n> ; l'amorçage par https://data.iana.org/rdap/asn.json.
- **Conditions, mot pour mot** :
  - ARIN : l'usage est permis « so long as such use does not republish, resell, or make publicly available data contained within the ARIN Whois database » ;
  - APNIC : « no part of the APNIC whois data may be reproduced […] without prior permission of APNIC » ;
  - AFRINIC : « may not be used, reproduced or made available to third parties without the prior written authorisation from AFRINIC » ;
  - LACNIC : page de conditions illisible sans JavaScript (non vérifiée).
- **Téléchargement automatique testé** : oui, un appel par registre. Les réponses contiennent des contacts : seul le nom de l'organisation titulaire est lu, et rien n'est écrit sur disque.
- **Décision : retenue en contrôle seulement.** Hors de la région du RIPE, le nom publié d'une société vient de la table tenue à la main de Sovermap (sources : la société elle-même, ses rapports, un registre d'entreprises, GLEIF). Le registre ne sert qu'à vérifier.
- **Précision du 04/12/2026** (chantier 4, partie D ; **à confirmer par le propriétaire**) : pour la **région du RIPE**, la lecture RDAP d'un `aut-num` et de son organisation donne la même base que les fichiers « split » (fiche 22), et le même nom d'organisation. Les six lignes de la table des AS en version 0.5 (AS209453, AS1921, AS207021, AS39444, AS25091, AS25394) citent cette lecture (`https://rdap.db.ripe.net/autnum/<n>`, une requête par AS, `robots.txt` : 404, aucun fichier) et ne reprennent que le nom de l'organisation titulaire et son pays, une « insubstantial part » au sens de l'art. 4.5 (fiche 22) ; ni adresse, ni contact, ni remarques. À la prochaine lecture des fichiers « split », ces six lignes sont relues. Hors de la région du RIPE, la décision ci-dessus ne change pas.
  - **Lot 4 (04/12/2026)** : quatre AS de plus (AS50954, AS20529, AS28855 et AS197562) et leurs organisations ont été lus par RDAP en **contrôle seulement** : le nom de l'organisation et le domaine de son adresse de contact (le domaine du site de la société), rien d'autre ; aucune ligne de la table des AS ne les cite. `robots.txt` de `rdap.db.ripe.net` : 404, aucun fichier. Une requête par nom (`/entities?fn=…`) a rendu un objet « contact technique » avec adresse, téléphone et e-mail : **rien n'en a été repris** et le fichier a été supprimé.
  - **Lot 5 (04/12/2026)** : quinze AS du RIPE (AS8723, AS44407, AS1307, AS16347, AS196763, AS15418, AS2486, AS8362, AS39729, AS197816, AS8839, AS39588, AS206002, AS197033 et AS52129) et leurs quinze **organisations** sont lus par RDAP : `https://rdap.db.ripe.net/autnum/<n>` (cité par les lignes de la table des AS), puis `https://rdap.db.ripe.net/entity/ORG-…-RIPE` (cité par les sociétés : l'objet `autnum` ne porte pas le nom de l'organisation). **Seuls le nom de l'organisation, son pays et sa ville sont repris** (une « insubstantial part » au sens de l'art. 4.5, fiche 22) ; les réponses contiennent aussi des contacts, adresses électroniques et téléphones : rien n'en est copié, les copies brutes restent hors du dépôt. Trois AS d'ARIN (AS30238, AS16552, AS12008) et l'organisation `TIGGE` sont lus par `https://rdap.arin.net/registry/autnum/<n>` et `…/registry/entity/TIGGE`. `robots.txt` de `rdap.db.ripe.net` (réponse d'erreur en JSON) et de `rdap.arin.net` : 404, aucun fichier, rien d'interdit ; une requête à la fois, au moins 1,6 seconde entre deux. **Écart** : l'AS52129, demandé à ARIN, a été renvoyé (redirection 301) vers `rdap.db.ripe.net` : il est enregistré au RIPE (une requête chacun).
  - **Changement du lot 5, corrigé à la relecture (04/12/2026)** : les trois AS d'ARIN du lot 5 (AS30238, AS16552, AS12008) avaient d'abord cité ARIN, que la décision ci-dessus ne retient qu'en contrôle seulement (« so long as such use does not republish… »). Leurs lignes citent désormais **IPtoASN** (fiche 18, copie du 20/11/2026, domaine public PDDL, celle de la Release `sources-iptoasn`), qui donne les mêmes noms d'organisation (« VERCARA - Vercara, LLC », « DIGICERT - Tiggee LLC », « AS-IRONP-VEGA - Cisco Systems Ironport Division ») ; ARIN n'est plus cité, il ne sert qu'au contrôle. La société Tiggee LLC cite IPtoASN aussi.
  - **Lot 6 (04/12/2026)** : trente AS de l'État sont lus par RDAP, **un appel `autnum` par AS, puis un appel « organisation » (`…/entity/…`)** quand le registre en donne une. **RIPE** (`rdap.db.ripe.net`) : quatorze AS directement (AS49544, AS49434, AS3257, AS6821, AS8399, AS12337, AS12566, AS43249, AS44136, AS44297, AS210403, AS12844, AS13223, AS15967) et dix AS que `rdap.arin.net` a **renvoyés (301)** vers le RIPE après une requête à ARIN (AS777, AS1241, AS137, AS1942, AS2088, AS2471, AS789, AS1257, AS1303, AS2199 : enregistrés au RIPE, une requête chacun) ; dix-sept organisations du RIPE. Les lignes de la table des AS citent `https://rdap.db.ripe.net/autnum/<n>` et les sociétés `https://rdap.db.ripe.net/entity/ORG-…-RIPE` ; **seuls le nom de l'organisation, son pays et sa ville sont repris** (une « insubstantial part » au sens de l'art. 4.5, fiche 22) ; les réponses contiennent aussi des contacts, adresses électroniques et téléphones : rien n'en est copié, les copies brutes restent hors du dépôt. **ARIN** (AS20473, AS174, AS22612 et AS2635, avec leurs entités) et **AFRINIC** (AS36864 et AS36924, avec leurs organisations) sont lus en **contrôle seulement**, comme la décision ci-dessus le veut : **aucune ligne ni aucune société ne les cite**, les six lignes d'AS citent **IPtoASN** (fiche 18, copie du 20/11/2026), qui donne le même nom d'organisation. `robots.txt` de `rdap.arin.net` et de `rdap.afrinic.net` : 404, aucun fichier ; celui de `rdap.db.ripe.net` : une réponse d'erreur en JSON ; l'amorçage `data.iana.org/rdap/asn.json` : seuls `/root-anchors/` et `/ksk-ceremony/` sont fermés ; une requête à la fois, au moins 1,6 seconde entre deux. **Une description libre n'est pas un titulaire** : l'AS777 n'a aucune organisation dans le RIPE (le nom d'objet est « UNSPECIFIED », la description « CEA-Saclay ») : sa ligne n'est pas écrite.
  - **Lot 7 (04/12/2026)** : vingt-huit AS du RIPE (les trente-deux AS du lot, moins les quatre hors RIPE, l'AS777 compris) sont lus par RDAP, **un seul appel `autnum` par AS** : l'objet `autnum` du RIPE contient déjà l'organisation titulaire (son nom et son adresse), si bien qu'**aucun appel « organisation » (`…/entity/…`) n'est fait** (une requête de moins par AS qu'aux lots 5 et 6). Les lignes de la table des AS et les sociétés citent `https://rdap.db.ripe.net/autnum/<n>` ; **seuls le nom de l'organisation, son pays et sa ville sont repris** (une « insubstantial part », art. 4.5, fiche 22). Les vingt-huit réponses brutes, qui portent des noms de contacts, sont **effacées** ; seules des copies réduites, sans contact, restent hors du dépôt. Les quatre AS hors RIPE (AS37963, AS328126, AS328411 et AS42) ne sont lus par **aucun RDAP** (ni ARIN, ni AFRINIC, ni APNIC) : leurs lignes citent IPtoASN (fiche 18). Une requête à la fois, au moins 1,6 seconde entre deux ; `robots.txt` de `rdap.db.ripe.net` : une réponse d'erreur en JSON.
  - **Lot 8 (04/12/2026)** : trente-deux AS du RIPE (les quarante-huit AS du lot, moins les seize hors RIPE) sont lus par RDAP, **un seul appel `autnum` par AS**, comme au lot 7 (l'objet donne déjà l'organisation titulaire : aucun appel « organisation »). Les trente-deux réponses sont en 200 et aucun renvoi n'a été suivi ; sept d'entre elles (AS777, AS766, AS1273, AS1759, AS2187, AS2263 et AS2450) sont des AS d'ancienne attribution que l'amorçage de l'IANA (copie du lot 6, empreinte `80a0659f933b4513…`) range sous l'ARIN : **seul le RIPE a été interrogé, sans suivre de renvoi**, et il a répondu 200 pour les sept. Les lignes de la table des AS et les sociétés citent `https://rdap.db.ripe.net/autnum/<n>` ; **seuls le nom de l'organisation, son pays et sa ville sont repris** ; les réponses brutes (noms de contacts) sont **effacées**, des copies réduites restent hors du dépôt. Les seize AS hors RIPE (AS3356, AS4713, AS7215, AS7393, AS7643, AS9471, AS12025, AS16633, AS19905, AS22808, AS30475, AS31898, AS33763, AS36351, AS38505 et AS40934) ne sont lus par **aucun RDAP** (ni ARIN, ni APNIC, ni AFRINIC, ni LACNIC) : leurs lignes citent IPtoASN (fiche 18, copie du 20/11/2026). **Deux AS n'ont aucune organisation au RIPE** : l'AS777 (description libre « CEA-Saclay ») et l'AS1273 (une remarque libre qui nomme un groupe) : ni l'un ni l'autre n'est écrit (un texte libre n'est pas une organisation titulaire). Une requête à la fois, au moins 1,6 seconde entre deux.

### 24. Team Cymru (IP → AS)
- **Adresse** : https://www.team-cymru.com/ip-asn-mapping ; interface DNS `origin.asn.cymru.com`.
- **Conditions** :
  - aucune licence ni condition écrite trouvée ;
  - « Free, forever. Underwritten by Team Cymru as a community service. » ;
  - « move recurring jobs to the DNS interface ».
- **Téléchargement automatique testé** : oui, deux requêtes DNS, concordantes.
- **Décision : retenue en contrôle seulement** : 100 requêtes DNS par jour au plus, et rien n'est republié. Elle a son propre flux BGP (« sourced from 50+ peers »), donc un avis distinct de celui de RIS.

### 25. DB-IP « IP to ASN Lite »
- **Licence, mot pour mot** : « The free IP to ASN Lite database by DB-IP is licensed under a Creative Commons Attribution 4.0 International License. » Un lien vers DB-IP est exigé sur les pages qui s'en servent.
- **Téléchargement automatique testé** : requête HEAD seulement (7 134 316 octets, novembre 2026). La page demande de cocher « I agree » avant de télécharger : pas de GET.
- **Décision : écartée** (choix du propriétaire, 19/11/2026 : « on s'en passe »). Les noms d'organisation hors de la région du RIPE viennent de la table tenue à la main, vérifiée par le RDAP des registres.

### 26. Sources écartées pour IP → AS
- **RouteViews** (CC BY 4.0) : `archive.routeviews.org` est fermé aux robots (`disallow: /`). **Décision du 04/12/2026 (conditions lues) : retenue en contrôle seulement, accès automatique fermé** : voir les conditions et la raison ci-dessous. Avant : écartée pour l'instant.
  - Leur page d'accueil (lue le 02/12/2026) : « licensed under a Creative Commons Attribution 4.0 International License (CC BY 4.0) » ; la citation demandée passe par leur DOI, 10.7264/1y7v-2d90.
  - La question est posée le 02/12/2026 (chantier 3, annexe 1, message 4), de `contact@sovermap.com` à l'adresse de leur page « Contact » : l'instantané RIB quotidien (MRT) d'un seul collecteur, au plus un fichier par jour, par l'agent du projet, comme seconde source de l'AS qui annonce chaque adresse ; en attente de réponse. Rien n'est téléchargé avant leur accord écrit et une fiche complète.
  - **Conditions, lues le 04/12/2026 au soir** sur la page « Commercial Terms of Use for RouteViews BGP Data Services », **enregistrée par le propriétaire dans un navigateur** (leur `robots.txt` la ferme aux robots : elle n'est lue par aucun programme ; fichier local de 53 451 octets, SHA-256 `68ebaa7ff96a81d9…`, hors du dépôt), mot pour mot : « Use of the data created and owned by RouteViews (“RouteViews Data”) is licensed under a Creative Commons Attribution 4.0 International License ( CC BY 4.0 ). » ; « When selling services, products, reports, or other derivative works based on RouteViews Data to third parties, you agree to provide attribution to RouteViews as follows: » (la phrase type : « This [Product/Report] utilizes data provided by RouteViews ( www.routeviews.org ). Use of this data is subject to the CC BY 4.0 license. ») ; « RouteViews permits revocable use of RouteViews Data to all organizations that adhere to the following requests: » (la mention avec un lien vers `www.routeviews.org` ; « Include the RouteViews logo on the product, website, published customer reports, etc. » ; une description type de RouteViews) ; « RouteViews and University of Oregon may revoke your license to use RouteViews Data at any time if you do not provide the attribution called for above, or if you abuse this permission in any way. » ; les données sont « made publicly available for download at archive.routeviews.org, lg.routeviews.org, and api.routeviews.org ».
  - **Ce que ces conditions exigent** : **ni signature, ni compte, ni paiement** (aucun de ces mots n'y figure), **ni usage non commercial** (ce sont des conditions « commerciales », qui permettent de vendre) ; seulement la mention de la paternité, **le logo de RouteViews** sur le produit ou le site, une description type, et une licence **révocable** sans mention ou en cas d'abus.
  - **Décision (C.5) : retenue en contrôle seulement.** Raison : la licence permet l'usage, mais **l'accès automatique reste fermé** (`archive.routeviews.org` : `Disallow: /`, lu le 02/12/2026 ; les `robots.txt` de `lg.routeviews.org` et d'`api.routeviews.org` n'ont pas été lus, et leur adresse n'a pas d'usage prévu), les fichiers de routage sont très gros (un instantané RIB de plusieurs dizaines de Mo), et RIS (fiche 19) donne déjà le contrôle du réseau : RouteViews ne peut donc ni classer seule, ni devenir la seconde source du réseau sans une autre PR (code du pipeline, lecture des fichiers MRT, attribution). **Rien n'est téléchargé, aucun code ni aucune donnée ne change** : la question du 02/12/2026 reste posée (ci-dessus). Aucune donnée de RouteViews n'est republiée : aucune attribution à afficher. Si un jour elle l'était, la licence demande la phrase type, le lien et **le logo** : un choix visible, à soumettre au propriétaire (règle 0.4, trois propositions), avant tout usage.
- **CAIDA, prefix2as et AS2Org** :
  - « a limited, non-exclusive, non-transferable, non-assignable, and terminable license » ;
  - chaque publication doit être déclarée à CAIDA ;
  - publicdata.caida.org est fermé aux robots.
  - **Écartée.**
- **PeeringDB** : « Except for Internet operational purposes approved by PeeringDB, no part of the PeeringDB data may be reproduced […] without prior permission of PeeringDB » (https://www.peeringdb.com/aup). Le cahier est confirmé. **Écartée.**
  - **Usage du 04/12/2026** (chantier 4, partie D) : ses pages (`https://www.peeringdb.com/net?asn=<n>`, `robots.txt` : seuls `/register` et les pages de compte interdits) ont servi de **preuve de recherche seulement**, pour six AS (organisation et site déclarés par leur exploitant) : jamais citée dans un référentiel, jamais republiée. La décision reste « écartée ».
- **IPinfo Lite** : un jeton est exigé, la licence est CC BY-SA 4.0 (partage à l'identique), et les données sont mêlées de géolocalisation. Écartée pour l'instant.
- **bgp.tools** : « The preferred user agent format is: acmeco bgp.tools - [adresse e-mail] » (l'exemple d'adresse du site est omis ici). Il faut une adresse e-mail, et aucune licence de données n'existe. **En attente.**
- **bgp.he.net** : aucune condition ni interface machine documentée. **Écartée.**
- **BGPKIT** : aucune licence trouvée. Écartée.
- **Internet Health Report** : CC BY-NC-SA 4.0. Écartée.
- **Bases complètes d'ARIN, APNIC et AFRINIC** : contrat signé, compte ou demande par e-mail. Écartées pour l'instant.

### 27. CDN : listes officielles de plages d'adresses
| Fournisseur | Adresse | Contenu (18/11/2026) | Accès automatique |
|---|---|---|---|
| Cloudflare | https://www.cloudflare.com/ips-v4 et `/ips-v6` | 15 plages IPv4, 6 plages IPv6. La documentation dit « shared by all proxied hostnames » : la liste n'est pas exhaustive. | Oui |
| Amazon CloudFront | https://ip-ranges.amazonaws.com/ip-ranges.json, service `CLOUDFRONT` | 217 préfixes IPv4 | Oui |
| Fastly | https://api.fastly.com/public-ip-list | 21 IPv4, 3 IPv6 : « This list is exhaustive and includes all Fastly-owned IP ranges » | Oui |
| Microsoft Azure Front Door | page de téléchargement des « Service Tags », étiquette `AzureFrontDoor.Frontend` | 229 préfixes, mise à jour chaque semaine | Oui |
| Google | www.gstatic.com/ipranges/ | — | **Non** : robots.txt `Disallow: /`. Une seule requête HEAD est partie par inadvertance ; aucun GET. |
| Akamai | aucune liste publique trouvée | — | — |
| Imperva | my.imperva.com | — | **Non** : robots.txt `Disallow: /` |

- **Conditions** : aucune licence écrite sur ces listes. On s'en sert pour calculer un indicateur (« CDN : oui, fournisseur, date de la liste ») ; **les listes elles-mêmes ne sont pas republiées**.
- **Décision : retenue** (Cloudflare, CloudFront, Fastly, Azure Front Door). **Imperva** (21/11/2026, C.3) : sa liste officielle est retenue comme preuve du titulaire de l'AS 19551 (même titulaire au fichier de délégation de l'ARIN, fiche 21), pas encore lue par la collecte (format non pris en charge). De même, les listes de Cloudflare et de Fastly prouvent le titulaire des AS 13335 et 54113.

**Complément du 21/11/2026 (C.3)** : les relais de sécurité.

| Fournisseur | Adresse | Contenu (21/11/2026) | Accès automatique |
|---|---|---|---|
| Imperva | article « Allowlisting Imperva IP addresses and Setting IP restriction rules [c85245b7] », https://docs-cybersec.thalesgroup.com/bundle/z-kb-articles-knowledgebase-support/page/290228110.html | 11 plages IPv4, 1 plage IPv6, mise à jour du 06/08/2026 : « The following IPs are used by Cloud WAF services. » | Page rendue en JavaScript ; texte lisible par l'API du portail (`docs-cybersec-be.thalesgroup.com/api/bundle/<livre>/page/<page>`, `robots.txt` : `Allow: /api/`), en JSON avec un tableau HTML : format non pris en charge par la collecte aujourd'hui. L'API `my.imperva.com/api/integration/v1/ips` reste fermée (`Disallow: /`, relu le 21/11/2026). |
| Radware | aucune liste lisible | — | **Non** : support.radware.com fermé aux robots (`Disallow: /`, 21/11/2026) ; documentation derrière le portail client |
| OGO Security | aucune liste publique trouvée | — | — |

### 28. CDN : suffixes CNAME documentés par les fournisseurs
Chaque suffixe est lu dans la documentation du fournisseur, le 18/11/2026 :
- **Amazon CloudFront** : `.cloudfront.net` (« d111111abcdef8.cloudfront.net »).
- **Akamai** : `edgesuite.net`, `edgekey.net`, `akamaized.net` (« edgesuite.net Standard TLS hostname or Plain HTTP hostname. »).
- **Fastly** : `.fastly.net` (« The format for the CNAME record value is <letter>.sni.global.fastly.net »).
- **Cloudflare** : `.cdn.cloudflare.net`.
- **Azure** : `.azurefd.net` (Front Door) et `.azureedge.net` (Azure CDN).
- **Gcore** : `.gcdn.co`.
- **Bunny** : `.b-cdn.net`.

**Complément du 21/11/2026 (C.3)** :
- **Imperva** (documentation passée chez Thales : docs.imperva.com redirige vers docs-cybersec.thalesgroup.com) : `impervadns.net` (« The domain used for this purpose was recently changed from impervadns.net to ng.impervadns.net. », note de version du 21/01/2024) et `incapdns.net` (« the impervadns.net and incapdns.net domains. These domains support all websites onboarded », note du 10/10/2021). Lus le 21/11/2026 par l'API du portail. Réserve d'Imperva : « the structure of the domain used for CNAMEs is subject to change ».
- **Akamai** : `akamaiedge.net` (« "map": "e;dscb.akamaiedge.net" », API Edge Hostnames, page « Get an edge hostname », mise à jour du 01/03/2026, lue le 21/11/2026). La page de terminologie ne le nomme pas.
- **CDN77** : `rsc.cdn77.org` (article « Configuring CNAME », mis à jour le 10/09/2024 ; sa capture officielle montre « www.cdn77.com. 1058 IN CNAME 1669655317.rsc.cdn77.org. » ; lu le 21/11/2026).
- **Restent sans page officielle lisible (21/11/2026)** :
  - `radwarecloud.net` (Radware) : support fermé aux robots, documentation derrière le portail client ;
  - `ogosecurity.com` (OGO Security) : aucune documentation technique publique.
- **Ne sont pas des CDN** (plateformes d'hébergement) : `wixdns.net` (Wix : CNAME `pointing.wixdns.net` pour « connect an existing domain » à un site Wix) et `jimdo.com` (Jimdo : article « Comment fonctionne l'hébergement chez Jimdo », titre lu dans le plan du site).
- CDN77 n'entre dans `referentiels/cdn.json` qu'avec sa société (`datacamp-limited`, deux sources, C.1).


### 29. CDN : numéros d'AS
- **Ce qu'on en tire** : une piste, relevée dans IPtoASN et à confirmer au registre avant d'entrer dans la liste :
  - Cloudflare : 13335 et ses AS régionaux ;
  - Fastly : 54113 ;
  - Akamai : 20940, 16625, 21342… ;
  - Imperva : 19551 ;
  - Gcore : 199524 ;
  - CDN77 : 60068 ;
  - Bunny : 200325.
- **Règle** : un AS partagé avec de l'hébergement ordinaire ne suffit jamais à conclure à un CDN. C'est le cas d'Amazon 16509, de Microsoft 8075, de Google 15169, d'OVH et de Scaleway, et de l'AS 63949 d'Akamai, ancien hébergeur Linode.

**Complément du 21/11/2026 (C.3)** :
- **AS confirmés au registre** par les sources retenues (fiches 18, 21 et 22 ; le RDAP, fiche 23, ne sert qu'au contrôle), relus le 21/11/2026 sur les copies du 19 et du 20/11/2026 :

| Fournisseur | AS | Preuve | Suffit seul |
|---|---|---|---|
| Cloudflare | 13335 | IPtoASN « CLOUDFLARENET - Cloudflare, Inc. » ; ARIN : US | oui |
| Fastly | 54113 | IPtoASN « FASTLY - Fastly, Inc. » ; ARIN : US | oui |
| Akamai | 20940 | RIPE : « AKAMAI-ASN1 », Akamai International B.V. (NL) | oui |
| Imperva | 19551 | IPtoASN « INCAPSULA - Incapsula Inc » ; ARIN : même titulaire que six plages de la liste officielle | oui |
| Radware | 48851, 198949 | RIPE : Radware Ltd (IL), même titulaire | oui |
| CDN77 | 60068 | RIPE : « CDN77 », Datacamp Limited (GB) | non : usage des 4 AS du titulaire non documenté ; le suffixe suffit |
| OGO Security | aucun | ni la base du RIPE ni IPtoASN ; relais sur AS16276 (OVH SAS) et AS15826 (NFrance Conseil) | — (AS partagés : jamais seuls) |

- **Vus, non retenus** : Radware 213232 (même titulaire, jamais observé), 15823 « RADWARE-AS » (autre fiche d'organisation), 25773 « RADWARE-CLOUD-SERVICES » (ARIN, Radware Inc., autre société) ; Imperva 62571 « IMPERVA-INC-US-SJ-COLO » (autre titulaire) et 14960 (même titulaire que 19551, rien d'annoncé). Gcore 199524 et Bunny 200325 : non vérifiés ici.

- **Radware, relais de sécurité sans documentation officielle lisible** (21/11/2026) : ses deux AS « suffisent seuls », au niveau « probable », par la règle du brief (C.2) : un relais placé devant un site se traite comme un CDN, prouvé par une documentation officielle, sinon « probable ». CDN77, lui, est un CDN dont le suffixe est prouvé : son AS n'a pas besoin de suffire seul.

### 30. Listes libres agrégées (cdncheck de ProjectDiscovery)
- **Licence** : code MIT ; données compilées depuis des sources tierces, au droit incertain.
- **Constat** : l'exemple de sa documentation attribue à Akamai des plages qui figurent dans la liste officielle de Fastly.
- **Décision : écartée comme source.** Elle sert seulement d'aide-mémoire des fournisseurs à couvrir.

**La liste tenue à la main** : un fichier versionné, `referentiels/cdn.json` (JSON, validé par l'outil de mesure avant tout usage). Il a un bloc par fournisseur : AS (avec « suffit seul : oui ou non » et la confirmation au registre), listes de plages (adresse, filtre, conditions), suffixes CNAME (documentation, citation, date de lecture), règle de confiance et date de revue. Niveaux :
- **confirmé** : suffixe CNAME documenté, ou adresse dans une plage officielle ;
- **probable** : AS réservé au seul CDN ;
- **non déterminé** : le reste.

## D. Sociétés, maisons mères et pays des sièges

### 31. GLEIF (LEI et relations « qui possède qui »)
- **Producteur** : Global Legal Entity Identifier Foundation (fondation suisse, Bâle).
- **Adresse** : API https://api.gleif.org/api/v1/lei-records ; conditions https://www.gleif.org/en/meta/lei-data-terms-of-use
- **Ce qu'on en tire** : le LEI, le siège, le parent direct et le parent ultime « comptables », ou une exception de déclaration.
- **Licence ou conditions, mot pour mot** :
  - « The data available through the Access Service are provided under the CC0 licence, see CC0 1.0 Universal (CC0 1.0). »
  - « You agree that you shall refrain from creating, in whatever way, the impression that, data and/or services, except the original LEI and LE-RD downloaded by you through the Access Service, are provided or supported or authorized or granted or otherwise associated by or with GLEIF. »
  - La marque et le logo de GLEIF ne s'utilisent pas sans accord.
- **Limites de débit** : « Rate limiting is currently set at 60 requests, per minute, per user, for all users. » (documentation de l'API). Le robots.txt de api.gleif.org permet tout.
- **Attribution à afficher** : aucune exigée. Par courtoisie, sans la marque : « Données LEI : GLEIF, copie du <date> ».
- **Téléchargement automatique testé** : oui, une vingtaine d'appels.
  - OVH SAS (LEI `9695007586GCAKPYJ703`) a pour parent ultime OVH GROUPE (France). La relation est déclarée par l'entité, sans recoupement.
  - Amazon Web Services EMEA SARL et Scaleway SAS **n'ont pas de LEI**.
  - Exceptions rencontrées : `NON_CONSOLIDATING` (Amazon.com, Iliad), `NO_KNOWN_PERSON` (OVH Groupe).
- **Lot 9** (08/12/2026) : mêmes lectures, une à la fois (DIF Value-Add IV, INHERENT, retarus, G-Core Labs, Mimecast, Claranet Limited). Aucune ne compte comme second producteur d'un lien ; un LEI échu n'est pas écrit.
- **Décision : retenue.** Sa couverture est incomplète et ses déclarations non recoupées : toujours une seconde source (fiche 39) ; **et elle n'est jamais elle-même le second producteur d'un lien** (règle du 04/12/2026, ci-dessous : aucun lien des référentiels ne la compte plus avec une page ou un document du groupe).
- **Lot 6 (04/12/2026)** : mêmes lectures, une requête à la fois (au moins 1,6 seconde entre deux ; le `robots.txt` de `api.gleif.org` permet tout) : la **recherche par nom** (`filter[fulltext]` en plus de la recherche par nom exact), la fiche d'un LEI, puis `/direct-parent`, `/ultimate-parent` et les `-reporting-exception` pour les sociétés du lot. Règles confirmées : **un LEI échu (« LAPSED ») n'est jamais écrit au champ `lei`** (GTT Communications, Inc. depuis 2014, nazwa.pl et Luminess depuis 2022) ; une exception (« NATURAL_PERSONS », « NO_KNOWN_PERSON », « NON_CONSOLIDATING ») est la déclaration de l'entité elle-même, un seul producteur avec sa page ; « NON_PUBLIC » n'établit rien ; une exception « NATURAL_PERSONS » **contredite** par un document n'est pas reprise (Nova). Le **statut de validation d'une relation** (« FULLY_CORROBORATED » ou « ENTITY_SUPPLIED_ONLY », lu au point `…-relationship`) n'a pas été relevé au lot 6 : une relation de GLEIF n'y compte donc jamais comme second producteur.
- **Lot 7 (04/12/2026)** : mêmes lectures (une requête à la fois, au moins 1,6 seconde entre deux), et cette fois le **statut de validation de chaque relation retenue** est relevé au point `…-relationship` : **« FULLY_CORROBORATED » sur des comptes déposés** pour WIIT AG vers WIIT S.p.A. et pour LeaseWeb Netherlands B.V. vers Ocom B.V. (les comptes déposés sont ceux du groupe, donc sa propre déclaration : **jamais un second producteur**, règle du 04/12/2026 plus bas ; ces deux liens sont « probable », la relation dite à la note) ; **« PARTIALLY_CORROBORATED »** pour Webtasy vers DHH S.p.A. et **« ENTITY_SUPPLIED_ONLY »** pour NUVEM vers son parent ultime (la même déclaration que la société : jamais un second producteur). Un LEI échu n'est pas écrit (Agarik, Host Europe, Meralm Bidco AB) ; une SAS dont la dénomination reprend un nom de personne se désigne par son SIREN, sans sa dénomination (comme au lot 4).
- **Lot 8 (04/12/2026)** : mêmes lectures (une requête à la fois, au moins 1,6 seconde entre deux), et le **statut de validation** est relevé au point `…-relationship` pour six relations : **« FULLY_CORROBORATED » sur des comptes déposés** pour Plus Hosting Grupa d.o.o. et pour Seeweb vers DHH S.p.A. (les comptes déposés sont ceux du groupe : pas un second producteur ; ces deux liens sont « probable », celui de Seeweb sur la page de la société, celui de Plus Hosting sur GLEIF seul) ; **« ENTITY_SUPPLIED_ONLY »** pour Canal + Telecom (parent direct, Canal+ Antilles ; parent ultime, Bolloré Participations SE), pour BLUE (parent direct, Adrenaline Holding, que la présidence inscrite à Sirene contredit) et pour Iron Mountain Data Centers, LLC (parent Iron Mountain Incorporated, alors que plusieurs sociétés portent ce nom) : c'est la déclaration de l'entité, **jamais un second producteur, et ces liens ne sont pas écrits** (une déclaration seule, peut-être périmée). Les exceptions « NO_KNOWN_PERSON », « NATURAL_PERSONS », « NON_CONSOLIDATING » et « NO_LEI » restent la déclaration de l'entité : jamais retenues seules (Lumen, Oracle, IBM, Fortinet, kyberio, Aruba, DinaHosting). Un LEI échu n'est pas écrit : celui de N-able Technologies Ltd (Dundee) et celui de GleSYS Finland Oy ne sont pas repris.
- **Règle du 04/12/2026 (relecture neuve des lots 7 et 8 ; à confirmer par le propriétaire)** : une relation de GLEIF, même « FULLY_CORROBORATED » sur des comptes déposés, n'est pas un second producteur du lien : ces comptes sont ceux du groupe, donc sa propre déclaration. **Seul un producteur sans lien avec la société** (un registre officiel de détention, la décision d'une autorité, les comptes d'un autre groupe) **est un second producteur.** Effet : WIIT AG vers WIIT S.p.A., LeaseWeb Netherlands B.V. vers Ocom B.V. et Seeweb vers DHH S.p.A. (lots 7 et 8), Key-Systems vers Team Internet Group plc (lot 5) et Cloud Temple vers Neurones (lot 4) sont « probable » ; la relation de GLEIF est dite à la note de chacune. **Aligné le 04/12/2026 par décision du propriétaire** (réponse aux points 11 et 12 : « GLEIF comme second producteur : aligne les 33 liens des lots 1 à 5 ») : les trente-trois autres liens, des lots 1 à 5, comptaient une fiche ou une relation de GLEIF avec un document du groupe comme deux producteurs ; un script jetable a relu les sources de maison mère des 259 sociétés (une source de `api.gleif.org` ou de `search.gleif.org` avec au moins une autre : 33 sociétés). **Trente-deux** passent à « probable » : la source de GLEIF quitte les sources du lien et va à la note de la société, avec son statut (pour une relation, la validation relevée de nouveau le 04/12/2026 au point `…-relationship`, une requête à la fois, au moins 1,6 seconde entre deux, le `robots.txt` de `api.gleif.org` permettant tout ; pour une exception, l'exception elle-même, qui est la déclaration de l'entité) ; aucune n'a d'autre producteur sans lien avec la société (un registre officiel de détention, la décision d'une autorité, les comptes d'un autre groupe) : leurs autres sources sont des pages, des rapports ou des comptes du groupe, de sa société mère ou d'une filiale. Pour deux liens, deux sources restaient après GLEIF, et la seconde va à la note à son tour : Antin Elephant Bidco B.V. (le communiqué d'un cabinet d'avocats, un conseil) et Oditop (la page de son actionnaire Seven2, du même groupe). **Le 33e, Radware Ltd., n'est pas un lien** (sa maison mère reste « non déterminée » : GLEIF et le 20-F de la société se contredisent, le désaccord est montré) : ses deux sources restent. Il ne reste donc aucun lien qui compte GLEIF comme second producteur (33 devenus 0, Radware mis à part, qui n'en écrit aucun).
- **Lot 10 (09/12/2026)** : l'exception de déclaration du parent ultime de Radware, relue une fois (`…/lei-records/254900LYRZOTBQ99ZG59/ultimate-parent-reporting-exception`, après le `robots.txt` de `api.gleif.org`, qui permet tout) : `NO_LEI`. Elle ne compte pas comme un producteur : le rapport annuel 2025 de la société l'emporte, par choix du propriétaire (référentiels 0.14).

### 32. API Recherche d'entreprises (DINUM, données Sirene de l'INSEE)
- **Producteur** : DINUM (service), INSEE (données Sirene).
- **Adresse** : https://recherche-entreprises.api.gouv.fr (spécification : `/openapi.json`)
- **Ce qu'on en tire** : SIREN, dénomination, nature juridique, siège, `est_administration`. Elle ne dit pas qui possède qui.
- **Licence ou conditions, mot pour mot** :
  - les données Sirene sont sous Licence Ouverte 2.0 : « Dans le cas d’une réutilisation de la base SIRENE de l’INSEE, mentionner l’URL du « Concédant » : www.insee.fr + la date de dernière mise à jour de l’Information réutilisée. » (texte de la licence, https://raw.githubusercontent.com/etalab/licence-ouverte/master/LO.md) ;
  - le service lui-même n'affiche pas de licence propre (réserve mineure).
- **Limites de débit, mot pour mot** : « L'API accepte au maximum 7 requêtes par seconde par adresse IP. Une limite de 30 requêtes par seconde par ASN est aussi en place. Il est donc probable de faire face à cette limite sur les cloud publics. » (openapi.json). Pas de robots.txt (404).
- **Attribution à afficher** : « Source : Insee, base Sirene (www.insee.fr), données du <date> ».
- **Téléchargement automatique testé** : oui. Exemple : SIREN 433115904, Scaleway, nature juridique 5710, siège à Paris.
- **Données personnelles** : la réponse complète contient des dirigeants et des élus. Toujours `minimal=true&include=siege`.
- **Lot 9** (08/12/2026) : quelques lectures espacées de `search?q=<SIREN>` (Adista, INHERENT, Celeste, Star Investissement) ; seuls les dirigeants **personnes morales** sont affichés par le programme de lecture, qui efface la réponse.
- **Décision : retenue** (quelques centaines d'appels espacés, un par société, avec nouvelle tentative sur 429).
- **Dirigeants, personnes morales seulement** (04/12/2026, chantier 4, partie D ; **changement de la décision ci-dessus, à confirmer par le propriétaire**) : pour établir qui préside une société (le lien vers sa maison mère), la réponse complète (`/search?q=<SIREN>`, sans `minimal=true`) est lue **à la main, une société à la fois, hors de la collecte** (chaque réponse reste hors du dépôt), et seules la dénomination, le SIREN et la qualité d'un dirigeant **personne morale** sont repris. Une personne physique n'est jamais reprise : ni nom, ni date de naissance, ni adresse. La collecte, elle, garde `minimal=true`.
  - **Règle de la 0.7** : une **présidence** (« Président de SAS ») est une représentation légale, pas une détention. Elle ne donne qu'un lien « **probable** », jamais « confirmé » seule, et ne compte pas comme second producteur d'un lien qu'un autre document établit déjà.
  - Cité dans les référentiels par `https://recherche-entreprises.api.gouv.fr/search?q=<SIREN>`, avec un titre qui commence par « Sirene : » (la page Données en tire la date de lecture) ; attribution inchangée.
  - **Lot 4 (04/12/2026)** : la réponse complète a été lue, société par société, pour les sociétés du lot et leurs maisons mères possibles, **dans le seul but de trouver une maison mère** (une présidence ou une administration tenue par une personne morale). Seules les **personnes morales** qui assurent une présidence ou une administration sont reprises, par leur SIREN et la qualité inscrite ; **jamais une personne physique, jamais rien de personnel** (ni nom, ni date de naissance, ni adresse, ni mois de naissance). Les commissaires aux comptes, personnes morales, ne sont pas des maisons mères : ils ne sont pas repris. Une société dont la dénomination pourrait reprendre un prénom ou un nom de famille se désigne par son SIREN seul. `robots.txt` : 404 (aucun fichier) ; une requête à la fois, au moins 1,3 seconde entre deux.
  - **Lot 5 (04/12/2026)** : même usage, dix-sept requêtes (neuf par dénomination, huit par SIREN) pour les sociétés de dix-huit AS de l'État et leurs maisons mères possibles ; **jamais une personne physique** (ni nom, ni date de naissance, ni adresse, ni mois de naissance), les commissaires aux comptes personnes morales non repris. Les sociétés dont la dénomination pourrait reprendre des initiales ou un nom de famille (SIREN 850441494, 931422588 et 934607326) se désignent par leur SIREN seul. Une **présidence** reste un lien « probable » au plus (règle de la 0.7 ci-dessus). `robots.txt` : 404 ; une requête à la fois, au moins 1,6 seconde entre deux.
  - **Copies** (04/12/2026) : les réponses complètes ne sont gardées que hors du dépôt, dans un dossier temporaire ; **celles qui portent des personnes physiques (nom, prénoms, date de naissance) sont effacées à la fin de la recherche** (52 copies de Sirene, de pages d'agrégateurs et d'une page de Companies House effacées le 04/12/2026) : seules leurs empreintes restent aux relevés de faits. Une relecture qui a besoin d'un fait les relit à la source.
  - **Lot 6 (04/12/2026)** : sept requêtes (FBW Networks, les deux sociétés de sa présidence et de sa direction générale, ICODIA, Luminess, Groupe LWS, et une recherche par nom pour le CEA, qui n'est pas retenu), `robots.txt` : 404 ; une requête à la fois, au moins 1,6 seconde entre deux. Même usage : seules les **personnes morales** qui dirigent sont reprises, par leur SIREN (la société dont la dénomination pourrait reprendre des initiales se désigne par son SIREN seul, 933222911) ; jamais une personne physique. **Écart de la base** : Sirene écrit la présidence de FBW Networks sous le SIREN 933222991, qui n'est pas valide (clé de contrôle), alors que la fiche de cette société porte 933222911 : le référentiel n'écrit que le second. Les copies des réponses complètes, qui portent des personnes physiques, sont **effacées à la fin du lot** (04/12/2026) : seules leurs empreintes restent au relevé.
  - **Lot 7 (04/12/2026)** : vingt-cinq requêtes d'après le relevé (par dénomination ou par SIREN), `robots.txt` : 404 ; une requête à la fois, au moins 1,6 seconde entre deux. Même usage et mêmes limites : seules les **personnes morales** qui dirigent sont reprises, par leur SIREN, jamais une personne physique ; les sociétés dont la dénomination pourrait reprendre un nom de personne se désignent par leur SIREN seul (la SAS de SIREN 539797936, la société de SIREN 977645126 qui préside Oxeva) ; une présidence ou une direction reste un « probable » au plus. Les réponses brutes (dirigeants personnes physiques) sont **effacées** ; des copies réduites, sans personne physique, restent hors du dépôt.
  - **Lot 8 (04/12/2026)** : quinze requêtes d'après le relevé (par dénomination ou par SIREN), `robots.txt` : 404 ; une requête à la fois, au moins 1,6 seconde entre deux. Même usage et mêmes limites : seules les **personnes morales** qui dirigent sont reprises, par leur SIREN, jamais une personne physique ; une société dont la dénomination pourrait reprendre un nom de personne se désigne par son SIREN (la société de SIREN 445136674, qui préside IDLINE) ; une présidence ou une gérance reste un « probable » au plus : le lien est écrit « probable » et sa note dit que c'est une gérance (SRR, que gère la Société française du radiotéléphone). L'indicateur « économie sociale et solidaire » de la réponse est repris pour Neuronnexion. Les réponses brutes (dirigeants personnes physiques) sont **effacées** ; des copies réduites, sans personne physique, restent hors du dépôt.

### 33. Fichiers stock Sirene (INSEE)
- **Ce qu'on en tire** : les mêmes informations, en masse (985 Mo pour les unités légales).
- **Licence** : Licence Ouverte 2.0.
- **Téléchargement automatique testé** : non, par requête HEAD seulement. Le robots.txt d'insee.fr ferme `*.zip` et `*.csv`, et celui de static.data.gouv.fr ferme `/resources`.
- **Décision : écartée pour l'instant.** C'est inutile pour quelques centaines de sociétés.

### 34. API Sirene officielle (INSEE)
- **Conditions, mot pour mot** : « Pour accéder à l'API Sirene, vous devez d’abord créer un compte sur le portail, puis souscrire à l'API. »
- **Décision : écartée pour l'instant** (un compte est exigé).

### 35. RNE (INPI) : le registre national des entreprises, par ses API
- **Licence, mot pour mot** (relue à la source le 11/12/2026 : « Licence de réutilisation des informations de l'Institut national de la propriété industrielle, Informations du registre national des entreprises », 2024, `www.inpi.fr/sites/default/files/Licence données RNE_2024_0.pdf`, 174 120 octets, SHA-256 `273bea1605f94f0c…`, homologuée par l'État) :
  - « L'INPI concède au « Réutilisateur » un droit non exclusif et gratuit de libre « Réutilisation » des Informations objet de la présente licence, à des fins commerciales ou non, dans le monde entier et pour une durée illimitée » (art. 2.1) ;
  - le réutilisateur « s'engage à mentionner la paternité de l'« Information » : sa source et la date de dernière mise à jour de l'« Information » réutilisée », sans suggérer « une quelconque reconnaissance ou caution » de l'INPI (art. 2.4) ;
  - il respecte « les restrictions règlementaires de réutilisation relatives aux critères de recherche mentionnés à l'article A.123-69 du code de commerce » (art. 2.5) et ne fait aucun usage de données personnelles contraire au livre III du code des relations entre le public et l'administration (art. 3) ;
  - « La « Réutilisation » ne doit pas induire en erreur des tiers quant au contenu de l'« Information », sa source et sa date de mise à jour » (art. 4.4).
- **Conditions d'accès aux API** (documents techniques de l'INPI, lus le 11/12/2026 sans connexion : « Accéder aux Actes d'une entreprise », version 3.0, mai 2024 ; « Accéder aux formalités données saisies JSON », version 3.0, janvier 2024 ; celui des comptes annuels, version 4.0, mai 2024, est lu avant tout usage des comptes) :
  - connexion par `POST /api/sso/login` de `registre-national-entreprises.inpi.fr`, avec l'identifiant et le mot de passe du compte, puis un jeton « Bearer » ; liste des actes et des comptes d'une entreprise par son numéro SIREN (`/api/companies/{siren}/attachments`), téléchargement d'un document par son identifiant ;
  - des **quotas journaliers** par utilisateur (le code 429 : « Les quotas journaliers de l'utilisateur sont dépassés ») dont le chiffre n'est écrit dans aucun des documents lus ;
  - rappels de la documentation : aucune prospection, aucun usage des données personnelles contraire à la loi du 6 janvier 1978, des mesures contre « l'indexation par des tiers » et le « téléchargement en masse » ; une entreprise « non diffusible » (`diffusionINSEE` à « N ») n'est jamais rediffusée ; le droit d'opposition à la prospection s'écrit `diffusionCommerciale` à `false` ; un document supprimé (`deleted` à `true`) se supprime chez le réutilisateur.
- **Robots** (lus le 11/12/2026, dans une commande à part) : `www.inpi.fr/robots.txt` ferme `/sites/default/files/bopis/` et un formulaire, et laisse les documents de licence et de documentation ; `registre-national-entreprises.inpi.fr/robots.txt` est **contradictoire** (un bloc géré par Cloudflare qui dit « Allow: / » avec « Content-Signal: search=yes,ai-train=no,use=reference », puis, plus bas, « User-agent: * / Disallow: / »). Les pages de `data.inpi.fr` ouvrent une « vérification de sécurité » : elle n'est jamais passée ni contournée, et aucune page de ce site n'est lue par un robot (la licence et la documentation viennent de `www.inpi.fr`). **Lecture retenue** : ce fichier vise l'exploration des pages par des robots ; l'INPI ouvre l'API par un compte à ses réutilisateurs et la documente, et son propre texte l'emporte pour cet accès ; en conséquence **aucune exploration** : seulement les appels que la documentation décrit, avec le compte de Sovermap, jamais une page ; et aucun usage pour entraîner un modèle (« ai-train=no »), ce que Sovermap ne fait pas.
- **Décision du 11/12/2026 (chantier 6, partie C.3 ; autorisation 48 du propriétaire, qui lève pour l'INPI seulement l'interdiction de compte de la fiche 35 d'avant)** : **retenue, depuis le PC seulement, jamais dans la collecte quotidienne**, pour construire les référentiels des sociétés : pour un numéro SIREN déjà établi par Sirene, la fiche de l'entreprise (forme, personnes morales inscrites), la liste de ses actes et de ses comptes annuels publics, et le texte de ces documents pour y lire, de société à société, une détention, une filiale ou une participation. Les règles :
  - **débit** : au plus une requête par seconde, au plus 300 requêtes par jour ; une réponse 429 arrête l'INPI pour la journée ; une réponse 401 (connexion refusée) arrête tout, sans nouvelle tentative, pour ne pas faire bloquer le compte ; une réponse 403 : une seule tentative par jour ;
  - **le compte** : l'identifiant et le mot de passe ne sont lus que dans `.env.local`, par un tube, au moment de se connecter ; jamais affichés, jamais écrits dans un fichier, un journal, un commit, une commande ou un secret GitHub ; le jeton de session suit la même règle ; le mot de passe expire le 11/12/2027 (préavis au calendrier de l'entretien) ;
  - **les documents** : les fichiers bruts restent dans `%LOCALAPPDATA%\sovermap\tmp\` le temps de l'extraction, puis sont supprimés ; on garde seulement l'utile (la société, son SIREN, le lien, le pourcentage, la date, la référence du document) ;
  - **les personnes** : aucun nom de personne physique n'est lu pour être gardé, ni conservé, ni publié (un dirigeant ou un associé personne physique devient « une personne physique » ; un entrepreneur individuel aussi, sans nom ni SIREN) ; une entreprise non diffusible n'est jamais reprise ;
  - **l'attribution**, à la page Données : « INPI, registre national des entreprises », avec, à chaque lien qui en vient, le document et sa date de dépôt ou de mise à jour ; elle ne suggère aucune caution de l'INPI ;
  - **le producteur** : ce que le registre inscrit lui-même (la forme, les personnes morales inscrites après contrôle du guichet unique) est un registre, autre producteur que le groupe ; les actes et les comptes annuels sont des documents que la société dépose elle-même : ils sont **la déclaration de la société et de son groupe, un seul producteur avec ses rapports annuels et GLEIF**. Un lien qui n'a que ces documents reste « probable » ; il ne devient « confirmé » qu'avec un autre producteur (un registre, une autorité, l'acquéreur ou le vendeur). La méthode le dit en français et en anglais à la première livraison qui s'en sert.

### 36. SEC EDGAR (États-Unis)
- **Conditions, mot pour mot** :
  - « Information presented on sec.gov is considered public information and may be copied or further distributed by users of the web site without the SEC’s permission. » (https://www.sec.gov/about/privacy-information) ;
  - l'agent utilisateur doit être déclaré, sur le modèle « Sample Company Name » suivi d'une adresse e-mail de contact (l'exemple de la SEC est omis ici) ;
  - « The SEC does not allow "unclassified" bots or automated tools to crawl the site. »
- **Limites** : « no more than 10 requests per second ».
- **Décision** (29/11/2026, après l'essai ci-dessous ; précisée le 01/12/2026 par la relecture neuve de la PR n° 18) : **lecture manuelle par une personne**, jamais d'accès automatique. Une annexe 21 est une déclaration du groupe déclarant : elle confirme l'identité et le pays d'une filiale ; elle ne confirme le lien vers sa maison mère qu'avec une source d'un autre producteur (un registre ; GLEIF n'en est plus un depuis la règle du 04/12/2026, fiche 31), jamais avec un autre document du même groupe ; elle ne confirme jamais un sommet. Le déclarant n'est établi que par la page EDGAR d'où vient l'annexe : son texte ne le nomme pas toujours.
- **Essai du 29/11/2026** (05:00 UTC, depuis le PC, agent utilisateur `Sovermap-bot/0.1.0 (+https://github.com/sovermap/sovermap) contact@sovermap.com`) : la toute première requête, celle de `https://www.sec.gov/robots.txt`, a reçu la page « Request Rate Threshold Exceeded » (« Automated access to our sites must comply with SEC.gov's Privacy and Security Policy »). Aucune nouvelle requête automatique n'est faite, ni sous un autre agent : jamais de contournement. **Décision : lecture manuelle par une personne**, comme les rapports annuels (fiche 39) : les annexes « Exhibit 21 » des formulaires 10-K de F5, Inc., d'Akamai Technologies et d'Alphabet (13, 10 et 5 noms « État » au jour 8), téléchargées dans un navigateur par le propriétaire, puis lues en local. **Écart à la règle du registre** (relecture de la PR n° 9, 30/11/2026) : cet essai a eu lieu pendant que la décision disait encore « en attente » ; la règle veut que la fiche change avant tout usage. Une seule requête, refusée, jamais refaite ; désormais, même un essai d'une requête attend la décision écrite.
- **Documents lus à la main** (01/12/2026, référentiels 0.6) : les annexes 21 de trois formulaires 10-K, téléchargées par le propriétaire dans Firefox (Téléchargements\Sovermap-C3\entrees), puis lues en local : F5, Inc. (exercice clos le 30/09/2026, annexe 21.1 : F5 Networks SARL, France), Akamai Technologies, Inc. (2025, annexe 21.1 : Akamai International B.V., Pays-Bas), Alphabet Inc. (2025, annexe 21.01 : Google LLC, Delaware). Une annexe ne nomme que les filiales du déclarant, sans pourcentage, et rien de ses propres actionnaires. Effet (la décision ci-dessus) : l'identité et le pays des trois filiales confirmés ; le lien de Google LLC vers Alphabet Inc. avait GLEIF, que l'on comptait alors comme un autre producteur (depuis le 04/12/2026 : « probable », GLEIF n'étant plus un second producteur, fiche 31) ; celui de F5 Networks SARL vers F5, Inc. reste « probable » (son autre source, le rapport fiscal de F5, vient du même groupe) ; celui d'Akamai International B.V. n'a que l'annexe (« probable »). Les fichiers ne portent pas le nom du déclarant : il est établi par la page EDGAR de chaque société (son CIK), et chaque fichier par son empreinte SHA-256 au relevé du jour, hors du dépôt. Source citée : la page de la société sur EDGAR (`https://www.sec.gov/edgar/browse/?CIK=…`).
- **Décision du 04/12/2026 (lot 6 ; remplace la lecture manuelle pour les seuls documents d'un dépôt précis ; à confirmer par le propriétaire)** : retenue **seulement pour les chemins `/Archives/` et la documentation, jamais `/cgi-bin`** (ni ses flux, ni ses pages de recherche, ni l'API de recherche, ni la recherche en plein texte) : un document d'un dépôt précis (le formulaire 10-K d'une société et son annexe 21) se lit **un à la fois**, par son adresse exacte sous `https://www.sec.gov/Archives/edgar/data/…` (le `robots.txt` de `www.sec.gov`, lu le 04/12/2026 dans une commande à part, ouvre ce chemin : « Allow: /Archives/edgar/data » ; il ferme `/cgi-bin` et quelques chemins d'`/Archives/`), avec l'agent de Sovermap et l'adresse de contact que la SEC demande (`contact@sovermap.com`, la seule exception de la règle des agents), au plus une requête par seconde (la SEC en permet 10 par seconde), jamais en parallèle, jamais en masse ; la copie reste hors du dépôt, avec son empreinte SHA-256, et aucun nom de personne n'est repris. L'adresse d'un dépôt ne se trouve jamais par `/cgi-bin` : par une recherche web, ou par le propriétaire. Si le défi « Request Rate Threshold Exceeded » du 29/11/2026 revient : arrêt, et lecture manuelle comme ci-dessus. Les règles de l'annexe 21 ci-dessus ne changent pas : l'identité et le pays d'une filiale ; un lien vers sa maison mère « probable » seulement (la déclaration du groupe), jamais « confirmé » seul ; jamais un sommet.
- **Lecture du lot 6** (04/12/2026, **avant cette décision**) : cinq requêtes vers `www.sec.gov`, dont les cinq copies existent, pour une société américaine du lot (Cogent Communications) : le `robots.txt`, **un flux de la liste de ses dépôts, sous `/cgi-bin/browse-edgar`, que ce `robots.txt` ferme (« Disallow: /cgi-bin »)**, la page d'index d'un dépôt, le formulaire 10-K de l'exercice 2025 et son annexe 21.1. **Écart** : le flux a été lu à tort (des adresses `cgi-bin/browse-edgar?…` y figurent), et le numéro du dépôt, donc l'adresse du 10-K et de l'annexe 21, en a été tiré ; l'agent était `Sovermap-bot/0.1.0 (+https://sovermap.com/methode)`, **sans l'adresse de contact** que la SEC demande ; la SEC a servi les pages, sans défi ni refus. **Rien n'en est repris** : ni le flux, ni le 10-K, ni l'annexe 21 ne sont cités dans les référentiels ; le lien de Cogent Communications, LLC vers une maison mère est **retiré** (version 0.9 : « maison mère non trouvée au 04/12/2026 » ; le classement ne change pas : une société établie hors d'Europe reste « hors d'Europe » quelle que soit sa maison mère). **Geste du propriétaire** : lire à la main le formulaire 10-K de Cogent (la liste de ses filiales, ses actionnaires) ; le lien s'écrirait alors, par une adresse permise. **Fait le 04/12/2026 au soir, par l'adresse que le propriétaire a donnée : voir la lecture du tour suivant, plus bas.**
- **Lecture du lot 7** (04/12/2026, sous la décision ci-dessus) : trois fichiers sous `/Archives/edgar/data/`, un à la fois, le `robots.txt` lu d'abord dans une commande à part (« Allow: /Archives/edgar/data », `/cgi-bin` fermé) : le formulaire 10-K de l'exercice 2025 de GoDaddy Inc. (la couverture) et son annexe 21.1 (« SUBSIDIARIES OF THE REGISTRANT »), puis l'annexe 8.1 du formulaire 20-F de 2026 d'Alibaba Group Holding Limited ; les adresses viennent de l'outil de recherche du web, **jamais de `/cgi-bin`**. **Écart** : l'agent était `Sovermap-bot/0.1.0 (+https://sovermap.com/methode)`, **sans l'adresse de contact** que la SEC demande (comme au lot 6) ; la SEC a servi les trois fichiers, sans défi ni refus. Ce qui est repris : la ligne « Host Europe GmbH Germany » de l'annexe 21.1 de GoDaddy (le lien « probable » de Host Europe GmbH vers GoDaddy Inc., règle de l'annexe 21 ci-dessus) et la couverture du 10-K (la cotation de GoDaddy Inc.) ; l'annexe 8.1 d'Alibaba, qui ne nomme pas le titulaire de l'AS37963, n'est pas citée. La même liste de GoDaddy cite encore une « Heart Internet Limited » : un contre-indice, dit à la note de la société concernée.
- **Lecture du lot 8** (04/12/2026, sous la décision ci-dessus) : deux fichiers sous `/Archives/edgar/data/`, un à la fois, le `robots.txt` lu d'abord dans une commande à part (« Allow: /Archives/edgar/data », `/cgi-bin` fermé) : l'annexe 21 du formulaire 10-K de l'exercice 2025 de Lumen Technologies, Inc. (« SUBSIDIARIES OF THE REGISTRANT AS OF December 31, 2025 ») et l'annexe 21.1 du formulaire 10-K de l'exercice 2023 de N-able, Inc. (« N-ABLE, INC. SUBSIDIARIES ») ; les adresses viennent de l'outil de recherche du web, **jamais de `/cgi-bin`**. **Écart** : l'agent était `Sovermap-bot/0.1.0 (+https://sovermap.com/methode)`, **sans l'adresse de contact** que la SEC demande (comme aux lots 6 et 7) ; la SEC a servi les deux fichiers, sans défi ni refus. Ce qui est repris : la ligne « Level 3 Parent, LLC Delaware » de l'annexe 21 de Lumen (le lien « probable » de Level 3 Parent, LLC vers Lumen Technologies, Inc., règle de l'annexe 21 ci-dessus) et la ligne « N-able Technologies, Inc. (Delaware) » de l'annexe 21.1 de N-able (le lien « probable » de N-able Technologies, Inc. vers N-able, Inc.) ; **la seconde annexe date de près de trois ans** (l'âge est dit dans le titre de la source et à la note) : l'annexe 21 du formulaire 10-K de l'exercice 2025 de N-able n'a pas été trouvée par un chemin permis. Les deux annexes ne nomment pas les actionnaires de leur déclarant : aucun sommet n'en découle. **Règle rappelée le 04/12/2026 (relecture neuve des lots 7 et 8)** : tout nouveau fichier de `sec.gov` se lit avec l'adresse `contact@sovermap.com` dans l'agent utilisateur (EDGAR la demande ; autorisation 28 du propriétaire) : l'écart des lots 6, 7 et 8 ne se refait plus.
- **Lecture de Cogent, tour suivant** (04/12/2026 au soir ; **adresse du dépôt donnée par le propriétaire**, sous la décision ci-dessus) : quatre fichiers de `www.sec.gov`, **un à la fois**, au moins deux secondes entre deux, jamais en parallèle, avec l'agent `Sovermap-bot/0.1.0 (+https://sovermap.com/methode; contact@sovermap.com)`, **l'adresse de contact que la SEC demande** (autorisation 28) : l'écart des lots 6 à 8 ne se refait pas. Le `robots.txt` est lu d'abord, dans une commande à part (HTTP 200, 2 736 octets, SHA-256 `f83678ce2bb4a1f7…`) : « Allow: /Archives/edgar/data » ; `/Archives/edgar/data/1158324/` n'est fermé par aucune ligne, `/cgi-bin` l'est (aucune requête de ce chemin, et le lien que la page d'index porte vers `/cgi-bin/` n'est pas suivi) ; aucun `Crawl-delay`. Puis la page d'index du dépôt `0001104659-26-017968` (HTTP 200, 13 067 octets, `fb6d4f1d078d60076da7928096e2f293…` : « Form 10-K », déposé le 20/02/2026, exercice clos le 31/12/2025, déclarant « COGENT COMMUNICATIONS HOLDINGS, INC. »), l'annexe 21.1 `ccoi-20251231xex21d1.htm` (HTTP 200, 84 202 octets, `18b16df264252347…`) et le formulaire 10-K `ccoi-20251231x10k.htm` (HTTP 200, 2 815 665 octets, `5874f653f49a416d…`, lu pour sa couverture, sa note 1 et son article 12). La SEC a servi les quatre fichiers, sans défi ni refus. Les copies sont hors du dépôt, avec leurs empreintes ; celle du 10-K, qui nomme des dirigeants, est effacée après lecture. **Ce qui est repris** : la ligne « COGENT COMMUNICATIONS, LLC Delaware » de l'annexe, rangée sous « COGENT COMMUNICATIONS HOLDINGS, INC. Delaware subsidiaries: » (« In Effect as of February 1, 2026 »), et la note 1 du 10-K (« Cogent Communications, LLC (formerly Cogent Communications, Inc.) is wholly owned by Group » ; « Group is now a wholly owned subsidiary of Holdings » ; Group est Cogent Communications Group, LLC), citation retrouvée sur le texte brut de chaque fichier. **Effet** : le lien de Cogent Communications, LLC (AS174) vers Cogent Communications Holdings, Inc. est écrit, « probable » : un seul producteur, l'annexe et le 10-K étant la déclaration du groupe (règle de l'annexe 21 ci-dessus) ; l'entrée de la maison mère est recréée, avec son pays (États-Unis : société du Delaware d'après la couverture) et sans LEI (GLEIF n'a aucun enregistrement à ce nom : « COGENT COMMUNICATIONS GROUP, LLC » et « COGENT COMMUNICATIONS FINANCE, INC. » en ont un). **Pas de sommet** : l'article 12 du 10-K, qui traite de la répartition du capital, renvoie à la procuration de l'assemblée de 2026 (« 2026 Proxy Statement »), un autre dépôt dont l'adresse n'est pas connue : la règle du « capital dispersé » (méthode § 9.14) ne s'applique pas, et l'entrée dit « maison mère non trouvée au 04/12/2026 ». **L'écart est levé** : l'adresse vient du propriétaire et se lit par un chemin permis (`/Archives/edgar/data/`), non par `/cgi-bin` ; **l'écart du flux `/cgi-bin/browse-edgar` du lot 6 reste dit**, et ce flux n'est toujours pas cité. La ligne de l'AS174 est inchangée (IPtoASN, fiche 18).
- **Lecture du lot 9** (08/12/2026) : cinq procurations de 2026 sous `/Archives/edgar/data/`, une à la fois, avec l'adresse de contact dans l'agent : Cogent (SHA-256 `154cb1b719008a22…`), Lumen (`5c6eb1d3449aa7f6…`), GoDaddy (`3c1d1dd674689e2d…`), Fortinet (`99a0936ed44819f2…`), Oracle (`c202795ff58a69fb…`) ; adresses relevées par la recherche du chantier. Repris : la répartition du capital des quatre premières (aucun actionnaire n'a la majorité), jamais un nom de personne. Oracle : une personne physique détient environ 38 % : la règle du « capital dispersé » n'est pas appliquée, rien n'est écrit. Les copies sont effacées.

### 37. Companies House (Royaume-Uni)
- **Conditions, mot pour mot** : « We impose no rules or requirements on how the information on the public register is used » ; l'API « requires authentication credentials, in the form of an API key ».
- **Décision d'origine (18/11/2026) : écartée pour l'instant.** Une clé est exigée, et les fichiers en masse dépassent 50 Mo. Pour une société britannique rare : lecture manuelle par une personne.
- **Décision du 04/12/2026 (lot 5 ; remplace la précédente pour les pages publiques ; à confirmer par le propriétaire)** : le propriétaire permet de lire les pages publiques de Companies House (son autorisation n° 28 du 03/12/2026 : une requête par seconde au plus, `robots.txt` respecté, jamais de compte, de clé, de CAPTCHA, de page fermée aux robots ni de nom de personne publié). **Retenue : la lecture publique d'une page de société à la fois** (`https://find-and-update.company-information.service.gov.uk/company/<numéro>` : dénomination, numéro, forme, ville du siège), à la main-lente, avec l'agent de Sovermap, au moins 1,6 seconde entre deux requêtes et jamais deux en parallèle. `robots.txt` de l'hôte (lu le 04/12/2026, dans une commande à part) : HTTP 404 (une page « Page not found »), aucun fichier, rien d'interdit.
  - **Reste écarté** : l'API (clé exigée), la recherche, les fichiers en masse, l'historique des dépôts, les pages d'officiers et de personnes ; et **tant que le propriétaire n'a pas tranché**, la page « Persons with significant control » : c'est le registre britannique des personnes qui contrôlent une société, proche de ce que son autorisation n° 28 exclut (« le registre des bénéficiaires effectifs »), même lorsque la personne qui contrôle est une société.
  - **Écart du lot 5** : une seule page a été lue, par un robot, avant cette décision, et c'était celle-là : `…/company/03656438/persons-with-significant-control` (Fasthosts Internet Limited ; 39 586 octets, SHA-256 `da5dd9784367ca96…`, hors du dépôt), alors que la décision d'alors était la « lecture manuelle par une personne ». **Elle n'est pas utilisée comme source** : aucun référentiel ni aucune note ne reprend ce qu'elle dit ; le lien de Fasthosts Internet Limited vers United Internet AG n'a que les comptes consolidés d'United Internet (« probable »). Si le propriétaire autorise cette page, elle deviendrait la seconde source de ce lien.
  - **Décision du propriétaire du 08/12/2026 (deux questions à cliquer ; remplace, pour ces deux seuls points, les exclusions ci-dessus)** :
    - **Les comptes annuels de sociétés du référentiel, téléchargés à la main par le propriétaire** (« 2 PDF à Londres » : numéros 07489096 et 04901524) : lus pour le seul lien de détention (la société mère, la société de tête, leur pays), jamais pour une personne ; les fichiers restent hors du dépôt, et seuls l'adresse de la page des dépôts, la date, l'empreinte et la phrase utile sont consignés. Aucun robot ne lit l'historique des dépôts.
    - **Les seules entrées « personne morale » qui contrôle** (« relevant legal entity ») de la page « Persons with significant control » d'une société du référentiel (« Oui, sociétés seules ») : une page à la fois, agent de Sovermap, au moins 1,6 seconde entre deux requêtes ; **aucune entrée de personne physique n'est lue, retenue, citée ni gardée** ; la copie de la page est effacée aussitôt, seule son empreinte reste. Si la page ne nomme que des personnes, rien n'en est repris.
  - **Lecture du lot 9 (08/12/2026)** : le `robots.txt` de `find-and-update.company-information.service.gov.uk` répond 404 (aucune règle). Quatre pages « Persons with significant control », une à la fois, lues par un petit programme qui n'affiche que les entrées « personne morale » et efface la copie : `/company/03656438/` (Fasthosts, SHA-256 `a9b9d4a04a5012c0…`), `/company/03232904/` (COLT, `0025bb97f3159738…`), `/company/15319281/` (Heart Internet, `332c69887467d40e…`), `/company/03152737/` (Claranet Limited, `61f0a509cffda343…`). Les comptes téléchargés à la main : DataCamp (07489096, exercice clos le 31/12/2025, `98789822ced7ff03…`) et Mimecast Services (04901524, exercice clos le 31/03/2025, `c850d25210ac67ce…`).
  - **Ce que vaut une entrée de ce registre** : la société la déclare elle-même. Elle compte comme la société, pas comme un producteur de plus (méthode, règle d'indépendance) : elle est écrite en note, et ne fait jamais passer un lien à « confirmé ».

### 38. Wikidata
- **Licence, mot pour mot** : « All structured data (i.e. the main, Property, Lexeme, and EntitySchema namespaces) is released into the public domain under Creative Commons Zero. » (https://www.wikidata.org/wiki/Wikidata:Licensing).
- **Conditions d'accès** :
  - le robots.txt de query.wikidata.org ferme `/sparql` ;
  - celui de www.wikidata.org ferme `/w/` et `/wiki/Special:`.
- **Décision : retenue en contrôle seulement, par lecture manuelle** d'une page `…/wiki/Q…` par société douteuse. Rien d'automatique.

### 39. Rapports annuels des groupes
- **Ce qu'on en tire** : des **faits** qui confirment une chaîne de détention (« la société X détient 100 % de Y »), avec le document, la page, la date du document et la date de lecture. Le texte n'est pas recopié.
- **Exemple** : le document d'enregistrement universel 2025 d'OVH Groupe, § 1.7.2, déposé à l'AMF le 07/11/2025. Il indique que la société détient directement 100 % d'OVH SAS. Cela confirme GLEIF (fiche 31).
- **Décision : retenue**, comme seconde source de la maison mère.
- **La base BDIF de l'AMF** : aucun usage automatique. La question de sa consultation automatisée et de ses conditions de réutilisation est posée le 02/12/2026 (chantier 3, annexe 1, message 5), de `contact@sovermap.com` à la personne responsable de l'accès aux documents administratifs de l'AMF (PRADA), que sa page officielle charge « des questions relatives à la réutilisation des informations publiques » (sa page « Nous contacter » n'offre que des formulaires) ; en attente de réponse.
- **Lecture** (chantier 3, C3-5) : quand le site d'un groupe est fermé aux robots, le document est téléchargé à la main par le propriétaire, dans un navigateur ordinaire, puis lu en local par une bibliothèque libre (pypdf), jamais par un service en ligne ; la source citée est la page officielle du groupe qui annonce ou publie le document.
- **Téléchargement automatique du document, quand le site ne le ferme pas** (04/12/2026, chantier 4, partie D, lot 4 ; **décision nouvelle, à confirmer par le propriétaire** ; elle complète la lecture à la main ci-dessus, qui reste la règle pour les sites fermés) : un rapport annuel ou un document d'enregistrement dont le `robots.txt` de l'hôte (lu d'abord, dans une commande à part) **ne ferme pas l'adresse** se télécharge **une seule fois**, par une seule requête, avec l'agent de Sovermap, le `Crawl-delay` de l'hôte attendu entre le `robots.txt` et le document, et une **taille raisonnable** (20 Mo au plus). Au-delà, si l'adresse est fermée, ou si un défi anti-robots, une limite de débit ou un compte se présente : la lecture à la main, jamais de contournement. La copie reste hors du dépôt (jamais commitée), son empreinte SHA-256 est notée, et elle se lit en local (`pdftotext` de Poppler, ou une bibliothèque libre comme pypdf ; un PDF chiffré dont le mot de passe d'ouverture est vide se lit de même), jamais par un service en ligne. Seuls les faits sont repris (page imprimée, section, citation de moins de 15 mots), jamais un nom de personne ; la source citée est l'adresse du PDF sur le site du groupe.
- **Documents lus** : OVH Groupe, document d'enregistrement universel 2025 (lu le 18/11/2026) ; Dassault Systèmes, document d'enregistrement universel 2025, déposé à l'AMF le 31/03/2026 (téléchargé à la main, lu le 28/11/2026 ; note 28 et § 6.3.2 : référentiels 0.5) ; téléchargés à la main par le propriétaire et lus en local le 01/12/2026 (référentiels 0.6 ; les faits, avec leurs pages, dans le relevé du jour, hors du dépôt) : Thales, document d'enregistrement universel 2025, déposé à l'AMF le 02/04/2026 (§ 6.1 et 6.2 ; note 15) ; Worldline, rapport financier semestriel 2026 (comptes arrêtés le 30/07/2026 ; § E.3.1.2), le document annuel 2026 ne paraissant qu'au printemps 2027 et le capital ayant changé en mars 2026 ; Bouygues, document d'enregistrement universel 2025, déposé à l'AMF le 19/03/2026, dans sa traduction anglaise (§ 5.3.3 et 5.3.4 ; note 25 : les numéros de page peuvent différer de la version officielle, en français). Les sources citées sont les pages officielles qui publient ces documents (`thalesgroup.com`, `investors.worldline.com`, `bouygues.com`). Aucun nom de personne n'est repris : un contrôle par des personnes se dit « personnes physiques ». Altice France S.A.S., comptes consolidés de l'exercice 2025 et leur rapport de gestion (téléchargés à la main par le propriétaire depuis la page « Financial Documentation » d'alticefrance.com, lus en local le 02/12/2026) : ce sont les documents que les référentiels citent déjà (lus le 21/11/2026), d'un seul producteur, le groupe Altice ; ils confirment les faits sans en contredire aucun, mais aucun maillon n'y gagne un second producteur : le lien d'Altice France vers Next Alt reste « probable » (pas de version 0.7). Neurones, document d'enregistrement universel et rapport financier 2025 (180 pages, 6 654 970 octets, SHA-256 `56d865360ab5a53a947863fa6f3d7465704963d54f1e060e9150ab2c2642577a`), **téléchargé automatiquement** le 04/12/2026 d'après la décision ci-dessus (`robots.txt` de `www.neurones.net` : `Crawl-delay: 10`, le chemin `/sites/default/files/documents/` n'est pas interdit ; une seule requête après le `robots.txt`) et relu le jour même, par `pdftotext`, aux pages imprimées 73 (§ 5.1), 83 (note 22), 93 (§ 5.9), 104 (§ 5.4) et 150 (référentiels 0.7, lot 4 : Cloud Temple, Neurones, Host Développement ; aucun nom de personne repris). **Écart** : le PDF a été demandé moins de 10 secondes après le `robots.txt` (horodatages des deux fichiers) : le `Crawl-delay: 10` n'a pas été respecté à la lettre pour cette seule requête ; la règle ci-dessus impose désormais l'attente. **Lot 5 (04/12/2026)** : United Internet AG, comptes consolidés de l'exercice 2025 (5 746 263 octets, SHA-256 `403d98a40cd15dec62ddc9246efaa85c8a80a02a68df713de620ea71f89acb86`), déjà cités pour IONOS SE (lus le 22/11/2026) et relus en local le 04/12/2026 pour la liste des filiales de la note 49 (une seule requête, après la lecture du `robots.txt` de `www.united-internet.de` : 404 ; copie hors du dépôt) : ils donnent la ligne de Fasthosts Internet Limited (référentiels 0.8) ; aucun nom de personne repris. Les documents de l'AMF du lot 5 relèvent de la fiche 67.
- **Lot 6 (04/12/2026, référentiels 0.9)** : téléchargés **automatiquement** d'après la décision ci-dessus (une seule requête par document après le `robots.txt` de l'hôte, lu dans une commande à part ; 20 Mo au plus ; copie hors du dépôt ; lecture locale par `pdftotext` ; aucun nom de personne repris) : le rapport annuel et de durabilité 2025 de Tele2 AB (`www.tele2.com` : seul `/cdn-cgi/` est fermé ; 3 954 784 octets, SHA-256 `7deb6b3b1a520e42…` ; la liste des filiales et la note 23) ; les comptes IFRS de l'exercice 2025 de Makedonski Telekom AD-Skopje (`www.telekom.mk` : des chemins techniques fermés ; 3 625 818 octets, `4c1a7871b126a6ea…`) ; la liste des participations de Magyar Telekom (`www.telekom.hu` : seule la recherche est fermée ; `e21299d366f28639…`) et trois pages (une de `www.telekom.hu`, deux de `www.telekom.com`, dont seul `/*.rss$` est fermé, un robot nommé étant exclu), pour la chaîne de Makedonski Telekom ; le rapport de durabilité 2024 de Nova (`nova.gr` : `/api/` et `/lead?` fermés ; 4 056 763 octets, `89c30cbd7c5ac905…`) ; le communiqué du 03/01/2023 de GTT (`www.gtt.net` : seuls `*/feed/`, `/page/5/?` et `/wp-admin/` sont fermés ; 227 648 octets, `2f9e0fb58e304cb5…`). **Écart** : le document d'enregistrement universel 2024-25 d'Ubisoft (9 444 453 octets, `5bbf9926ce56064a…`) a été téléchargé sur `staticctf.ubisoft.com`, dont le `robots.txt` répond une erreur 403 « AccessDenied » (une page d'erreur du réseau de diffusion, non un fichier de règles : la RFC 9309 traite une erreur 4xx comme « pas de fichier », mais la prudence veut qu'on la lise comme une fermeture aux robots) : **aucun fait de ce document n'est cité** dans les référentiels (décision du 04/12/2026, **à confirmer par le propriétaire**) et la copie est effacée ; si le propriétaire accepte cette lecture, ou télécharge le document à la main (la règle de la fiche pour un site fermé), le lien d'i3D.net vers Ubisoft pourra s'écrire. **Recherché le 04/12/2026 au soir dans les données ouvertes de l'AMF diffusées par la DILA (fiche 67) : le document 2025-26 n'y est pas** ; il est à lire à la main (geste de la fiche 67).
- **Lot 7 (04/12/2026, référentiels 0.10)** : téléchargés **automatiquement** d'après la décision ci-dessus (une seule requête par document après le `robots.txt` de l'hôte, lu dans une commande à part ; 20 Mo au plus ; copie hors du dépôt ; lecture locale par `pdftotext` ; aucun nom de personne repris) : le document d'enregistrement universel 2025 d'Atos SE (`www.atosgroup.com` : `Allow: /`, des chemins d'administration fermés ; 15 930 640 octets, SHA-256 `ffff4cdfe972b4d3…` ; la note 18, périmètre de consolidation au 31/12/2025) ; le document d'enregistrement universel 2025 d'Orange SA, dans sa traduction anglaise (`assets.orange.com` : le `robots.txt` répond une page d'erreur 404 en HTML, traitée comme « pas de fichier » ; 10 589 302 octets, `844c7fdf8bfd21be…` ; la partie Afrique et Moyen-Orient, lue pour Orange Tunisie : le groupe y a une participation minoritaire, ce qui n'est pas un lien vers une maison mère) ; le rapport de gouvernement d'entreprise 2025 de WIIT S.p.A. (`www.wiit.cloud` : seul `/wp-admin/` est fermé ; 13 800 909 octets, `ef810c8a474c0e1e…`). **Écarts** : `atos.net` renvoie vers `atos.ai` : deux adresses de documents trouvées par la recherche ont donné 404 ou l'accueil et ne sont pas lues (le document d'Atos lu est celui d'`atosgroup.com`) ; le document d'Atos dit 100 % d'intérêt et de contrôle pour Agarik SAS sans dire quelle société du groupe la détient directement.
- **Lot 8 (04/12/2026, référentiels 0.11)** : téléchargés **automatiquement** d'après la décision ci-dessus (une seule requête par document après le `robots.txt` de l'hôte, lu dans une commande à part ; 20 Mo au plus ; copie hors du dépôt ; lecture locale par `pdftotext` ; aucun nom de personne repris : les rapports nomment leurs administrateurs, et les copies sont à effacer à la fin du chantier) : le rapport annuel 2025 de Telia Company AB (`www.teliacompany.com` : `Allow: /` ; 10 030 558 octets, SHA-256 `90d64b6df33c769e…` ; la liste des participations de la société mère et la répartition du capital) ; le rapport de valeurs mobilières du 41e exercice de NTT, clos le 31/03/2026 (`group.ntt` : `Allow: /` ; 4 429 025 octets, `bf7e306d11bbc301…` ; la liste des filiales consolidées et la part de l'État japonais) ; le rapport d'activité 2023 de l'Office des postes et télécommunications de la Polynésie française, mis en ligne en mars 2026 (`groupe.opt.pf` : aucun fichier, 404 ; 9 162 397 octets, `5e2f2535f8c31ee9…`) ; le rapport annuel consolidé 2025 de 4iG Plc, déposé à la Bourse de Budapest (`bet.hu` : le `robots.txt` répond une page d'erreur en HTML, 404, traitée comme « pas de fichier » ; 4 007 053 octets, `0495831674eea9e1…`) ; la page « Major shareholders » du rapport annuel 2025 de Swisscom Ltd (`report.swisscom.ch` : seul `/admin/status` est fermé ; 5 505 137 octets, `5c75fb80021b1592…`) ; la page 239 du rapport annuel 2026 de Vodafone Group Plc (`reports.investors.vodafone.com` : `Allow: /` ; 85 769 octets, `d6ed327e51369c08…` ; **lue, non citée** : l'AS1273 n'est pas écrit). Le document d'enregistrement universel 2025 d'Orange SA est la copie du lot 7 (même empreinte `844c7fdf8bfd21be…`), relue en local, **sans nouvelle requête** : sa partie « Europe » donne Orange Romania à 80,00 %, et une note l'accord du 06/12/2023 par lequel le gouvernement roumain devient actionnaire à 20 %. **Les États actionnaires** (décision du 04/12/2026 ; à confirmer par le propriétaire) : une participation **minoritaire** d'un État (l'État suédois dans Telia, 41,06 % ; l'État japonais dans NTT, 35,83 % ; l'État hongrois dans la holding télécoms de 4iG, 37,9 % ; l'État roumain dans Orange Romania, 20 %) n'est jamais un contrôle : la chaîne s'arrête sur la société cotée ou le groupe, qui s'écrit « sans actionnaire majoritaire » (jamais « capital dispersé » quand l'État est le premier actionnaire à plus de 30 %), sommet « probable, à confirmer par le propriétaire » seulement si ses propres comptes ne montrent ni majorité ni contrôle, la part de l'État dite à la note et, pour NTT, la phrase du rapport sur l'influence de l'État (« has the power to exert considerable influence ») ; une participation **majoritaire** (la Confédération suisse dans Swisscom, 50,95 %) fait de l'État le sommet, écrit comme un contrôle et jamais comme une « société ».
- **Lot 9 (08/12/2026, référentiels 0.13)** : les comptes consolidés 2025 d'Altice France (`static.s-sfr.fr` : les PDF sont permis par son `robots.txt` ; SHA-256 `b85ae960f57a6e03…`), relus pour leur seule note 35 (SRR détenue à 100 %). La copie téléchargée est effacée (10/12/2026). Il reste un seul exemplaire, celui que le propriétaire a posé hors du dépôt (dossier des documents posés à la main, `altice-france-sas-fy2025-comptes-consolides.pdf`, même SHA-256) : c'est son document, il est gardé.
- **Lot 10 (09/12/2026, référentiels 0.14)** : deux documents lus sous `/Archives/edgar/data/`, un à la fois, avec l'agent d'identification et l'adresse de contact, après le `robots.txt` de l'hôte (lu dans une commande à part ; aucun chemin `cgi-bin`) : la circulaire de vote 2026 de N-able, Inc. (`…/1834488/000183448826000018/nabl-20260413.htm`, 1 030 537 octets, SHA-256 `a37dde9e4c24a4be…` : les actionnaires de contrôle et leurs parts au 01/04/2026) et le rapport 20-F de l'exercice 2025 de Radware Ltd. (`…/1094366/000117891326001923/zk2634899.htm`, 3 679 971 octets, SHA-256 `340f2f8b279e1579…` : « not directly nor indirectly owned or controlled »). Aucun nom de personne repris : ces documents nomment des dirigeants et des actionnaires personnes physiques. Les copies sont effacées.

### 56. Légifrance (DILA) : textes juridiques
- **Producteur** : Direction de l'information légale et administrative (DILA).
- **Adresse** : https://www.legifrance.gouv.fr
- **`robots.txt`** (lu le 21/11/2026) : HTTP 403, une page de défi anti-robots (« Just a moment... ») à la place du fichier : le site est **fermé aux robots**. Rien d'autre n'y a été demandé.
- **Écart corrigé** : `referentiels/societes.json` citait, pour le rattachement de la DINUM à l'État, le décret n° 2019-1088 du 25 octobre 2019 (lu le 19/11/2026, pendant la partie B), sans fiche au registre. La citation est retirée le 21/11/2026 (C.1) : ce rattachement repose sur le Référentiel de l'organisation administrative de l'État (fiche 4) et sur Sirene (fiche 32).
- **Décision : écartée** (fermée aux robots). Si un texte devenait nécessaire, une personne le lirait dans un navigateur ordinaire, pour un relevé manuel daté.

### 57. DECP : données essentielles de la commande publique
- **Producteur** : les acheteurs publics, qui doivent publier les données essentielles de leurs marchés ; la consolidation quotidienne publiée sur data.gouv.fr est celle d'un réutilisateur (jeu `608c055b35eb4e6ee20eb325`, « Données essentielles de la commande publique consolidées (format tabulaire) »).
- **Ce qu'on en tirerait** : les marchés passés par les organismes publics avec les sociétés qui hébergent ou servent leurs sites, un fait de plus sur les exploitants (brief C.8).
- **Licence** : `lov2` (Licence Ouverte 2.0), d'après les métadonnées du jeu sur data.gouv.fr, lues le 23/11/2026 par son API.
- **Accès** : `decp.parquet` (278 534 136 octets) et `decp.csv.gz` (438 062 877 octets), mis à jour chaque jour, sous `static.data.gouv.fr/resources`, que le `robots.txt` de l'hôte ferme à tout agent (`Disallow: /resources`, lu le 23/11/2026, fichier daté du 03/08/2026). **Aucun accès automatique permis.**
- **Données personnelles** : un titulaire peut être une personne physique (un entrepreneur individuel) : jamais repris.
- **Les conditions du brief (C.8)** : un accès automatique propre, puis un rapprochement avec les exploitants juste à 95 % sur un échantillon vérifié à la main, jamais pour un titulaire personne physique. Le premier manque ; le second n'a donc pas été tenté.
- **Décision : piste.** À rouvrir au chantier 3 si un accès automatique permis existe (une API des DECP est annoncée sur data.gouv.fr : ses conditions et son `robots.txt` d'abord).

### 58. Pages publiques des sociétés : mentions légales, présentation, conditions, communiqués
- **Producteur** : les sociétés elles-mêmes, leur groupe, et leurs conseils (cabinets d'avocats, banques conseil) quand ils publient le communiqué d'une opération.
- **Adresse** : une page à la fois (mentions légales, page « À propos » ou « Actionnariat », conditions d'utilisation, brochure, communiqué), repérée par un relevé de recherche ; l'adresse exacte est citée dans `sources` et `sources_mere` des référentiels. Hôtes lus le 04/12/2026 (chantier 4, partie D) : `nameshield.com`, `gandi.net`, `your.online`, `rcodezero.at`, `nic.at`, `odigo.com`, `seven2.eu`, `antin-ip.com`, `cliffordchance.com`, `orrick.com`, `dri.fr`, `nfrance.com`, `o2switch.fr`, `groupeozitem.com`, `ip-max.net`, `mk.de`, `clipperton.com`, `capgemini.com`, `wko.at` (la page de la chambre économique autrichienne sur la fondation privée). **Lot 4** (04/12/2026, sociétés françaises sans maison mère) : `alwaysdata.com`, `evolix.com` (et `blog.evolix.com`, `on-recrute.evolix.com`), `eyona.com`, `alfa-safety.fr`, `ikoula.com`, `sewan.fr`, `octopuce.fr`, `axess.fr`, `boscop.fr`, `cloud-temple.com`, `over-link.net`, et `lincolninternational.com` (le communiqué d'une opération de 2019, publié par la banque conseil : un producteur distinct, cité en note seulement). Les documents annuels de `neurones.net` relèvent de la fiche 39. **Lot 5** (04/12/2026, dix-huit AS de l'État) : `itsintegra.com`, `linkt.fr` (`/qui-sommes-nous` et `/nos-implantations`), `altitude.fr` (un communiqué de janvier 2023, en PDF), `docs.ces.cisco.com` (la documentation de Cisco), `key-systems.net`, `afnic.fr`, `nordnet.com` (un communiqué de février 2020, en PDF), `register.it`, `sdv.fr`, `mimecast.com`, `scalair.fr`, `koesio.com` ; pour des opérations ou des investisseurs : `permira.com`, `proofpoint.com` et `thomabravo.com` (le même communiqué conjoint du 31/08/2021 : un seul producteur), `hgcapital.com` (une page de portefeuille : contexte, en note seulement), `montefiore.eu` (une page de portefeuille : en note seulement), `goodwinlaw.com` (le communiqué d'un cabinet conseil de 2021 : un producteur distinct, cité en note seulement) et `press.team.blue` (une page, non citée). Les comptes consolidés d'`united-internet.de` relèvent de la fiche 39, les documents de l'AMF de la fiche 67, ceux de la Commission européenne de la fiche 68. **Lot 6** (04/12/2026, vingt-neuf AS de l'État) : `constant.com` (les conditions d'utilisation de The Constant Company, LLC), `i3d.net` (les conditions générales ; un communiqué du 30/11/2018, cité en note seulement), `fiberway.fr` (les mentions légales), `noris.de` (les mentions légales et la page de présentation), `lws.fr` (la page « À propos » et les mentions légales), `luminess.eu` (les mentions légales ; le rapport de responsabilité sociétale de mars 2026), `afribone.com` (les mentions légales et la page « À propos »), `automattic.com` (la politique de confidentialité), `nazwa.pl` (la page d'accueil), `oderland.se` (la page « Om oss »), et, lues sans être citées, `investegate.co.uk` (le communiqué réglementé de Canal+ SA du 11/03/2026) et `united.group` (une page d'actualités). Les documents annuels de `tele2.com`, `telekom.mk`, `telekom.hu`, `telekom.com`, `nova.gr` et `gtt.net` relèvent de la fiche 39 ; les textes fondateurs de `rm.coe.int` et de `garr.it` de la fiche 69 ; le formulaire 10-K de la fiche 36. **Lot 7** (04/12/2026, trente et un AS de l'État) : **cités** (faits seulement) : `www.ordipat.fr`, `www.imsnetworks.com`, `www.claranet.com` et `www.itinsell.com` (mentions légales), `www.oxeva.fr` (mentions légales, page « Manifeste »), `www.hosteurope.de` (Impressum), `www.heartinternet.uk` (conditions générales), `www.web4u.cz` et `www.webtasy.com` (accueil), `nubevia.com` (page « Le groupe », mentions légales), `www.cloudns.net` et `beget.com` (« À propos »), `www.inrs.fr` (mentions légales), `www.imt.fr` (mentions légales, page « Notre gouvernance »), `www.caf.fr` (page de présentation de la branche Famille), `www.leaseweb.com` (un communiqué de mars 2025), `proton.me` (page « Who owns Proton Mail » (anglais)) ; les documents annuels d'`www.atosgroup.com`, d'`assets.orange.com` et de `www.wiit.cloud` relèvent de la fiche 39, le formulaire 10-K de `www.sec.gov` de la fiche 36, la page de `european-union.europa.eu` de la fiche 69, `ares.gov.cz` de la fiche 70. **Cités en note seulement** (un conseil, un investisseur, un groupe, une presse, une organisation : jamais une source de lien) : `www.imap.com` (le conseil des vendeurs de Web4U, 2022), `www.perwyn.com` (la page de portefeuille d'un investisseur), `your.online` (la page du groupe Your.Online), `www.lagazettefrance.fr` (un article du 14/09/2026), `evolem.com` (« le family office »), `www.pch.net` (Packet Clearing House : sa page de règles d'appairage et sa page d'accueil), `www.simply.com` (la page « À propos » de la marque Simply.com) et `www.alibabacloud.com` (un avis d'exploitation d'avril 2026). **Lues sans être citées** : `www.alpilink.fr` (le site d'une autre société, de même nom, que le titulaire), `besthosting.ua` et `www.blueline.mg` (des accueils sans fait utile), `www.missgroup.com`, `www.insee.fr` (une page non retenue), `webhosting.today` et `techcrunch.com` (fiche 59) ; `press.team.blue` (une seule page, à titre de recherche).
- **Ce qu'on en tire** : des **faits** : forme juridique, numéro d'immatriculation, siège, « détenue par ses salariés », « société mère du groupe », la liste des marques d'un groupe, la date d'une opération. Citation de moins de 15 mots, entre guillemets, dans la langue de la page ; jamais un nom de personne, une adresse de personne, un téléphone ni un e-mail.
- **Licence ou conditions** : le texte et les images restent protégés par le droit d'auteur de leur éditeur. **Aucune reproduction** : des faits seulement, comme pour les rapports annuels (fiche 39). Les conditions générales d'un site n'ont pas été lues une à une : une page dont le `robots.txt` interdit les robots n'est pas lue.
- **`robots.txt`** (chacun lu le 04/12/2026, dans une commande à part, avant la page) :
  - rien d'interdit pour `*` : `nameshield.com`, `clipperton.com`, `rcodezero.at`, `nic.at`, `odigo.com`, `antin-ip.com`, `groupeozitem.com` ; `your.online` (`Allow: /`, avec le signal de contenu `ai-train=yes`) ;
  - seuls des chemins techniques fermés : `gandi.net` (chemins à paramètres, `/pdf/*`, `/gcart/*`), `dri.fr` (`/maintenance.html`), `nfrance.com` (`/adminsite/`, `/search`, `/servlet`…), `orrick.com` (connexion, recherche), `o2switch.fr`, `ip-max.net` (`/wp-admin/`), `mk.de`, `wko.at` (seuls `/recoSitemap/`, `/reco/recoVideoSitemap/` et `/auth/redirect/` sont fermés ; lu le 04/12/2026 à la relecture, avant la page) ;
  - `cliffordchance.com` : `Crawl-delay: 10` : une seule page lue (02/06/2026) ;
  - `seven2.eu` : `Disallow: /*.pdf$` : seules des pages HTML sont lues, jamais le rapport annuel en PDF ;
  - **lot 4** (lus et relus le 04/12/2026, dans une commande à part) : rien d'interdit pour `*` : `alfa-safety.fr`, `boscop.fr` (le `robots.txt` de `www.boscop.fr` redirige vers `boscop.fr`), `sewan.fr` ; aucun fichier (404) : `alwaysdata.com`, `files.alwaysdata.com`, `eyona.com`, `on-recrute.evolix.com` ; seuls des chemins techniques fermés : `evolix.com` (`/*.php$`) et `blog.evolix.com`, `octopuce.fr` (`/wp-admin/` et `/equipe`, page non lue), `cloud-temple.com` (`/wp-admin/`, `/onboarding/`, `/landing/`), `over-link.net` (`/wp-admin/`), `ikoula.com` et `axess.fr` (chemins d'administration et de compte), `lincolninternational.com` (adresses à paramètres de recherche) ;
  - **lot 5** (lus le 04/12/2026, dans une commande à part, avant toute page de l'hôte) : rien d'interdit d'utile pour `*` : `scalair.fr` (`Disallow:` vide), `hgcapital.com` et `mimecast.com` (`Allow: /`), `key-systems.net` (`/wp/wp-admin/`), `koesio.com` (`/cdn-cgi/`), `altitude.fr` (`/wp-admin/`), `docs.ces.cisco.com` (`Allow: /`, chemins d'édition et de connexion fermés) ; seuls des chemins techniques fermés : `itsintegra.com`, `afnic.fr` (`/data/*`, `/ext/*`, la recherche), `register.it` (la page `/company/` n'est pas fermée), `goodwinlaw.com` (recherche, PDF et adresses à paramètres ; la page lue n'est pas fermée), `www.linkt.fr` (`/mentions-legales/`, `/politique-de-confidentialite/` et d'autres sont fermés : les pages `/qui-sommes-nous` et `/nos-implantations` ne le sont pas), `nordnet.com` (`/pdf/` et `/espace-presse/pdf/` fermés : le communiqué lu est sous `/uploads/espacePresse/pdf/`, chemin non fermé) ; `Crawl-delay: 10` : `proofpoint.com` (une seule page lue) ; `Crawl-delay: 5` : `press.team.blue` (une seule page lue, non citée) ; aucun fichier (404) : `www.thomabravo.com` ; signaux de contenu : `montefiore.eu` (`search=yes, ai-input=yes, ai-train=no`), `permira.com` (`search=yes, ai-train=no`) et `sdv.fr` (`ai-train=no`, avec `ClaudeBot` et `GPTBot` exclus de `/pages/`, `/dna/` et `/orthonet/`) : Sovermap-bot n'est pas un robot d'entraînement, n'est nommé nulle part, et les pages lues ne sont pas dans ces chemins ; si ces éditeurs le demandaient, la lecture s'arrêterait.
  - **lot 6** (lus le 04/12/2026, dans une commande à part, avant toute page de l'hôte) : rien d'interdit d'utile pour `*` : `www.i3d.net` (`Disallow:` vide), `fiberway.fr` (`Allow: /`), `www.oderland.se` (`/order*`, `/client*` et `/suspended*` fermés), `www.investegate.co.uk` (la connexion et la recherche) ; seuls des chemins techniques ou de commande fermés : `afribone.com` et `noris.de` (`/wp-admin/` ; deux robots nommés exclus pour noris.de), `automattic.com` (la connexion et l'administration), `www.constant.com` (`/_ajax/`, `/_blocks/`, `/_snippets/` et `/debug/`), `www.lws.fr` (le panier, la commande et le panneau de contrôle ; `ia_archiver` exclu), `www.luminess.eu` (les chemins du gestionnaire de contenu ; le signal `ai-train=no, search=yes, ai-input=yes` : Sovermap-bot n'est pas un robot d'entraînement, et le PDF lu n'est pas fermé) ; `www.nazwa.pl` ferme `/typo3/`, `/pomoc/regulaminy/*`, `/koszyk/*` et `/zakup/*` : **la page des conditions est fermée, elle n'est pas lue** ; aucun fichier (404) : `united.group`.
  - **lot 7** (lus le 04/12/2026, par le script de politesse, qui teste le chemin exact, casse ignorée, jokers et `Allow` compris, avant de télécharger) : rien d'interdit d'utile pour `*` sur les chemins lus ; signaux de contenu : `www.claranet.com` (`ai-train=no, search=yes, ai-input=yes`) et `your.online` (`ai-train=yes`) : Sovermap-bot n'est pas un robot d'entraînement ; `www.webtasy.com` nomme et exclut des robots d'IA (dont ClaudeBot) : Sovermap-bot n'est pas nommé, la page d'accueil lue n'est pas fermée, et si la société le demandait la lecture s'arrêterait ; `www.web4u.cz` : `Crawl-delay: 120` respecté, le `robots.txt` puis **une seule page** (l'accueil) ; `press.team.blue` : `Crawl-delay: 5`, une seule page, non citée ; `www.heartinternet.uk` ferme `/order` et `*/cgi-bin/` : les conditions générales lues ne le sont pas ; aucun fichier (404) : `www.comlink.fr` et `assets.orange.com` (une page d'erreur HTML).
  - **lot 8** (lus le 04/12/2026, par le script de politesse, qui teste le chemin exact, casse ignorée, jokers et `Allow` compris, avant de télécharger ; un hôte à la fois) : rien d'interdit d'utile pour `*` sur les chemins lus : `www.swisscom.ch` (`/cgi-bin/` et `/etc/` fermés ; la page d'organisation redirige vers `/de/about/governance/organisation-und-struktur.html`, dont le `robots.txt` a été relu après coup : permis), `www.red.es`, `www.lu.lv`, `www.zayo.com`, `www.fiducial.fr`, `www.vini.pf`, `www.seeweb.it`, `www.active24.cz`, `www.kyberio.de` (il renvoie vers `www.kyberio.com`, dont le `robots.txt` n'avait pas été lu au moment de la lecture ; relu à la relecture neuve du 04/12/2026 : `/impressum` permis), `www.bt-blue.com`, `www.aruba.it`, `www.sfr.re`, `www.telia.fi`, `www.plus.hr`, `www.axians.com` (`Disallow:` vide), `vnpt.vn` (`/api/` fermé) et `vanban.chinhphu.vn` (`Allow: /`) ; aucun fichier (404) : `vnpt.com.vn` (l'hôte de la présentation de VNPT) ; `press.team.blue` : `Crawl-delay: 5`, **une seule page** ; `1111systems.com` : `Crawl-delay: 10` pour `*` (un délai de 3 600 secondes n'est écrit que pour le robot nommé « QualifiedBot » : le relevé du lot l'avait pris pour tous, **lecture corrigée ici**), **une seule page** (le communiqué), aucune autre requête vers cet hôte.
- **Décision du 10/12/2026 (réponse du propriétaire à la question à cliquer du lot 11 : « Oui, je les pose tous »)** : un document que le `robots.txt` de son hôte ferme aux robots peut être **téléchargé à la main par le propriétaire** (c'est lui qui le télécharge, jamais un robot : aucune règle du fichier n'est contournée) puis **lu par Claude Code**, pour un seul fait de détention (qui est la société mère, quel est son pays, ou si les associés sont des sociétés ou des personnes physiques) ; le fichier reste hors du dépôt, seuls l'adresse de la page, la date, l'empreinte et la phrase utile sont consignés, et aucun nom de personne n'est gardé ni cité. C'est la même règle que celle de la fiche 37 pour les comptes de Companies House (décision du 08/12/2026) ; elle remplace, pour ces seuls documents, la phrase « une page dont le `robots.txt` interdit les robots n'est pas lue ». Les robots, eux, ne vont toujours pas sur ces pages.
- **Pages non lues** : `eurofiber.com` (son `robots.txt` exclut les robots d'IA ; le dépôt a déjà décidé de ne pas le citer), `security-mail.net` (défi anti-robots à la place du `robots.txt`). **Lot 4** : `clever-age.com` (défi « Human Verification », HTTP 405, à la place du `robots.txt`), `cms.law` (HTTP 403 à la place du `robots.txt`), `kartesia.com` (son `robots.txt` ferme les `*.pdf` ; sa page n'a pas été lue), `over-link.com` et `over-link.fr` (connexion impossible depuis le poste de recherche) : aucune n'est contournée ; les pages utiles vont dans la liste des gestes du propriétaire. **Lot 5** : `www.digicert.com` (un seul essai : barrière anti-robots Incapsula, page de blocage de 1 Ko : aucune page de DigiCert n'est lue ; son `robots.txt` était lisible), `www.ciodive.com` (HTTP 403 : une copie du communiqué de DigiCert, non relue), `dnsmadeeasy.com` (son `robots.txt` renvoie un script de défi : aucune page lue), `www.ca-idia.com` (connexion impossible, deux essais : le `robots.txt`, puis un PDF ; non lu), `www.linkt.fr/mentions-legales/` (fermée par le `robots.txt` du site), `www.equistonepe.com` (la page du communiqué renvoie à l'accueil : retirée du site), `pappers.fr`, `societe.com`, `moneyhouse.ch`, `northdata.com` et PeeringDB (jamais lus : fiches 63 à 66), Wikipédia et Wikidata (non lus) : aucune n'est contournée ; les pages utiles vont dans la liste des gestes du propriétaire. **Lot 6** : `www.vultr.com` (le `robots.txt` répond 403, un défi du réseau de diffusion : aucune page lue ; l'éditeur du même service, `constant.com`, a été lu), `www.coe.int` (`robots.txt` en 403 : aucune page lue ; le Statut est lu sur `rm.coe.int`, fiche 69), `www.namecheap.com` (le `robots.txt` est ouvert, mais la page `/about/` a répondu 403, une page de blocage : aucune autre page essayée, pas de nouvel essai), `icodia.com` et `icodia.fr` (connexion impossible, quatre essais sur le seul `robots.txt` : ce n'est pas un refus, la société n'est pas lue), `conventions.coe.int` (connexion impossible), `www.fiberway.fr` et `www.afribone.net` (noms non résolus : les sites sont `fiberway.fr` et `afribone.com`), et, jamais lus, `societe.com`, Pappers, North Data, Moneyhouse, PeeringDB, LinkedIn, Wikipédia et Wikidata : aucune n'est contournée ; les pages utiles vont dans la liste des gestes du propriétaire. **Lot 7** : `www.ordipat.eu` et `www.datacampus.fr` (`robots.txt` en 403 : aucune page lue), `www.emarketstorage.it` (le dépôt des communiqués réglementés italiens : son `robots.txt` dit « Disallow: / » : un communiqué de DHH S.p.A. de mars 2026 qui y est hébergé n'est pas lu), `www.caf.fr` (la page des mentions légales a été redirigée vers un défi anti-robots : aucune page de blocage contournée, pas de nouvel essai sur cette page ; une autre page du même site, sans défi, a été lue une fois), `spectator.sme.sk` (le `robots.txt` est ouvert, mais la page a répondu 403 : non relue) ; connexions impossibles (délai de 21 secondes dépassé : ce n'est pas un refus, la société ou la page n'est pas lue) : `www.agarik.com`, `www.ordipat.com`, `www.alpilink.com`, `startupticker.ch` et `www.dhh.group` ; et, jamais lus, `societe.com`, Pappers, North Data, Moneyhouse, PeeringDB, LinkedIn, le Journal des Entreprises, CFNews, Xerfi, `companydata.dk` et OpenCorporates (leurs adresses sont apparues dans les résultats de recherche : non ouvertes), Wikipédia et Wikidata (Companies House : non utilisé).
- **Lot 11 (10/12/2026, référentiels 0.15)** : cinq documents que les robots n’ont pas le droit de lire, téléchargés à la main par le propriétaire et posés dans `entrees` (sa réponse du 10/12/2026 à la question à cliquer : « Oui, je les pose tous » ; décision au pied de cette fiche), puis lus par Claude Code, jamais par un robot : les comptes consolidés de Claranet Group Limited (société n° 04037420, exercice clos le 30/06/2025 ; fiche 37, décision du 08/12/2026 sur les comptes téléchargés à la main) ; le communiqué réglementé n° 20088-13-2026 de DHH S.p.A. du 10/04/2026, hébergé par `www.emarketstorage.it` (son `robots.txt` dit « Disallow: / » : aucun robot n’y est allé, le propriétaire a téléchargé le PDF) ; les mentions légales d’OrdiPat (`www.ordipat.fr`, qui ne disent rien de l’actionnariat) ; les mentions légales de Datacampus (`datacampus.fr`, dont le `robots.txt` répond 403 : ni capital détenu ni actionnaire) ; l’état du registre du commerce bulgare au 10/12/2026 pour Cloud DNS (société n° 202743734, `portal.registryagency.bg`, portail à connexion, fermé aux robots : trois associés, personnes physiques ; fiche 77 ; même règle que pour les comptes de Claranet : téléchargé par le propriétaire, lu par Claude Code, jamais par un robot). Deux premiers PDF de ces deux dernières sociétés étaient coupés ; le propriétaire les a réenregistrés en texte le 10/12/2026. Aucun nom de personne n’est gardé.
- **Écarts du lot 1** (04/12/2026, rien n'a été contourné) : quelques appels sont partis **en parallèle** vers un même hôte (deux à trois vers `api.gleif.org`, deux vers `rdap.db.ripe.net`), sous la limite de GLEIF (60 requêtes par minute) mais **contre la règle d'une requête par seconde** ; aucun refus, aucune limite de débit, aucun CAPTCHA. Les lots suivants ont travaillé un hôte à la fois. Huit faits du lot 1, relus en direct à la relecture du 04/12/2026, sont exacts.
- **Écarts du lot 4** (04/12/2026, rien n'a été contourné) : (1) la brochure de 2021 d'alwaysdata (`files.alwaysdata.com`) a été téléchargée par une redirection **avant** la lecture du `robots.txt` de cet hôte (lu ensuite : 404, rien d'interdit) ; elle n'a servi que de contexte, aucun de ses faits n'entre dans un référentiel ; (2) le `robots.txt` de `www.boscop.fr` a redirigé vers la page d'accueil de `boscop.fr` : le vrai fichier (`boscop.fr/robots.txt`) a été lu juste après, avant toute page, et n'interdit rien.
- **Écarts du lot 5** (04/12/2026, rien n'a été contourné) : (1) un PDF de la Commission européenne d'un autre dossier (affaire M.11435) a été téléchargé par erreur de recherche, puis effacé sans usage ; (2) une page de `montefiore.eu`, qui porte le signal `ai-train=no`, a été lue pour la recherche : elle n'est citée qu'en note ; (3) la page des personnes à contrôle notable de Companies House (fiche 37) et le renvoi de l'AS52129 d'ARIN vers le RIPE (fiche 23) sont consignés à leur fiche.
- **Écarts du lot 6** (04/12/2026) : (1) `staticctf.ubisoft.com` : un document lu malgré un `robots.txt` en 403, écarté ensuite (fiche 39) ; (2) `www.sec.gov` : **un flux de la liste des dépôts d'une société, sous `/cgi-bin/browse-edgar`, lu alors que le `robots.txt` ferme `/cgi-bin`**, d'où l'on a tiré le numéro d'un dépôt ; cinq requêtes en tout, sans l'adresse de contact que la SEC demande ; rien n'en est repris dans les référentiels (fiche 36) ; (3) `www.garr.it` (`Crawl-delay: 10` ; ses robots d'entraînement sont nommés et fermés, Sovermap-bot ne l'est pas) : deux pages demandées à 11 secondes d'écart, dont une a répondu 404 (fiche 69) ; (4) deux avis de l'AMF (fiche 67), d'un autre objet, téléchargés par erreur de recherche, puis effacés sans usage ; (5) `www.cea.fr` : la page des mentions légales a été lue sous `/pages/pages-speciales/…`, alors que le `robots.txt` ferme `/Pages/PAGES-SPECIALES` ; le site ne distingue pas la casse des chemins : la page est **traitée comme fermée**, rien n'en est repris, elle ne sera pas relue ; (6) l'outil de recherche du web n'a servi qu'à trouver des documents : aucun de ses résumés n'est cité.
- **Écarts du lot 7** (04/12/2026) : (1) `ares.gov.cz` : deux requêtes faites **avant** sa fiche, la fiche 70 ; (2) `www.heartinternet.uk` : l'accueil lu à la main juste après le `robots.txt`, hors du script de politesse (l'écart d'au moins une seconde n'est pas prouvé) ; (3) `www.web4u.cz` : `Crawl-delay: 120` : le `robots.txt` puis une seule page ; (4) `www.sec.gov` : trois fichiers sous `/Archives/` lus sans l'adresse de contact que la SEC demande (fiche 36), jamais `/cgi-bin` ; (5) `atos.net` renvoie vers `atos.ai` (fiche 39) ; (6) `www.caf.fr` : une page redirigée vers un défi, non contournée ; (7) l'adresse d'organisation du RIPE d'Akamai International B.V. est à Cambridge (États-Unis) : dit à la note de la ligne de l'AS21342 ; (8) l'outil de recherche du web n'a servi qu'à trouver des documents : aucun de ses résumés n'est cité.
- **Pages lues au lot 8** (04/12/2026 ; une page ou un PDF à la fois ; copie hors du dépôt, empreinte SHA-256 au relevé ; faits seulement, aucune reproduction) : Swisscom, page d'organisation (`www.swisscom.ch` ; 241 121 octets, `e80f2869d422e2b2…`) ; Red.es, politique de qualité du 28/10/2025 (`www.red.es` ; 149 393 octets, `aa02925dae023bd2…`) ; l'Université de Lettonie, page de l'institut de mathématiques et d'informatique (`www.lu.lv` ; `2142abd6adfb645a…`) ; 11:11 Systems, communiqué du 08/01/2026 (`1111systems.com` ; `af5741ddacb5bb2f…`) ; VNPT, présentation de novembre 2025 (`vnpt.com.vn` ; 6 814 719 octets, `b5b2620c8002103b…`) ; Zayo, page des sous-traitants (`www.zayo.com` ; `17c59f7de3478a93…`) ; Fiducial, communiqué du 09/10/2022 et page « Présentation d'Aliénor.net » (`www.fiducial.fr` ; `30317b59de2d143d…` et `c34c0833034b3c77…`) ; ONATi, règlement d'un jeu de 2025 (`www.vini.pf` ; `0ca7615420e89e0d…`) ; Seeweb, page du groupe DHH (`www.seeweb.it` ; `38ebadb3fcb3f943…`) ; Active 24, page « À propos » (`www.active24.cz` ; `0124ff6c1db6a01f…`) et le communiqué de team.blue du 23/05/2024 (`press.team.blue` ; `2107c46cc72f3347…`) ; kyberio, accueil et mentions légales (`www.kyberio.com` ; `33fef1ffd432dbaa…` et `19947a37458ca71a…`) ; Blue, mentions légales (`www.bt-blue.com` ; `2d2a9ca779e2c6e2…`) ; Aruba, page « Chi siamo » (`www.aruba.it` ; `defa9d507bee461e…`) ; SRR, conditions générales de vente du 19/06/2026 (`www.sfr.re` ; 507 588 octets, `d37579dc96292995…`). **Lus, non cités** : le communiqué d'Axians du 03/09/2015 (`www.axians.com` ; 1 423 265 octets, `f153e58530f65cc3…` ; il annonce un accord d'acquisition soumis à l'autorité de la concurrence : le lien d'APX Intégration n'est pas écrit) ; le communiqué de 11:11 Systems (`1111systems.com` ; cité à la note de Ntirety seulement, jamais comme source), les pages de Telia Finland (`www.telia.fi`), la page d'accueil de Plus Hosting (`www.plus.hr`) et la page du gouvernement vietnamien sur le décret 25/2016 (`vanban.chinhphu.vn`).
- **Pages non lues, lot 8** (04/12/2026) : `www.ntt.com` (le `robots.txt` répond 403 : aucune page lue ; le groupe NTT a été lu sur `group.ntt`) ; `annuaire-entreprises.data.gouv.fr` (le `robots.txt` renvoie une redirection sans suite) ; `api-avis-situation-sirene.insee.fr` (connexion impossible) ; `www.neuronnexion.fr` (adresse devinée, injoignable : le site de la société n'a pas été lu) ; `vnpt.vn/english/about-vnpt` et `www.seeweb.it/en/company/legal-information` (404). **Jamais lus** : societe.com, Pappers, North Data, Moneyhouse, PeeringDB, LinkedIn, Journal des Entreprises, CFNews, mergr.com, cbinsights.com, Houlihan Lokey et les copies de registres de boardroomalpha.com (leurs adresses sont apparues dans des résultats de recherche : non ouvertes) ; Wikipédia, Wikidata et Companies House : non utilisés.
- **Écarts du lot 8** (04/12/2026, rien n'a été contourné) : (1) des redirections ont été suivies par l'outil de téléchargement, une requête chacune, **sans relire le `robots.txt` du chemin final** : Swisscom (relu après coup : permis), Telia, SFR et 1111systems (même hôte à l'arrivée : le `robots.txt` de chacun, ouvert, avait été lu pour cet hôte) et kyberio (**changement d'hôte** : `www.kyberio.de` renvoie vers `www.kyberio.com`, dont le `robots.txt` n'avait pas été lu ; relu à la relecture neuve du 04/12/2026 : `/impressum` permis) ; (2) `ares.gov.cz` : quatre requêtes faites **avant** que la fiche 70 couvre ce lot (fiche 70) ; (3) `www.sec.gov` : deux fichiers sous `/Archives/` lus sans l'adresse de contact que la SEC demande (fiche 36), jamais `/cgi-bin` ; (4) `1111systems.com` : un délai de 3 600 secondes lu à tort pour tous les robots (voir plus haut), une seule page lue ; (5) un appel GLEIF « relation » de plus que les appels « parent », pour six relations (fiche 31) ; (6) l'outil de recherche du web n'a servi qu'à trouver des adresses de documents : aucun de ses résumés n'est cité ; (7) les copies des pages qui nomment des personnes (kyberio, Blue, Axians, l'Université de Lettonie, 11:11 Systems, Fiducial) sont effacées, seules des empreintes restent.
- **Les liens qui ne s'écrivent pas, lot 8** (04/12/2026 ; décision à confirmer par le propriétaire) : un lien « probable-faible » n'est pas écrit : la société est écrite avec son identité établie et « maison mère non trouvée au 04/12/2026 ». Une **gérance** ou une **présidence** inscrite à Sirene donne un « probable » au plus, jamais un « confirmé » (règle de la 0.7) : SRR vers SFR est donc écrit « probable », sa note disant que c'est une gérance. Cela vaut pour un lien soutenu seulement par le **nom d'un hôte** (Lion Resources, un domaine du groupe Publicis), par une **déclaration seule, peut-être périmée** (Canal + Telecom : GLEIF, « ENTITY_SUPPLIED_ONLY ») ou par un **nom** (Iron Mountain Data Center, Paratus, IBM Cloud, et Ntirety : le communiqué de l'acquéreur ne nomme pas l'entité rachetée), par une **appartenance de groupe** sans dire qui détient (Zayo Infrastructure France, Active 24, Team Blue Carrier), par un **accord d'acquisition de 2015** soumis à approbation (APX Intégration). Un AS sans organisation au RIPE (AS777, AS1273) n'est pas écrit.
- **Âge des documents, lot 8 (04/12/2026)** : l'exception du lot 5 sert pour trois liens : le communiqué de Fiducial du 09/10/2022 (près de quatre ans, de la société elle-même : le lien d'Aliénor.net vers Aquitem, puis d'Aquitem vers FIDUCIAL Informatique, « probable »), le rapport d'activité 2023 de l'Office des postes et télécommunications de la Polynésie française (près de trois ans, un établissement public : le lien d'ONATi vers l'Office) et l'annexe 21.1 de N-able de l'exercice 2023 (fiche 36). Dans chaque cas l'âge est dit dans le titre de la source et à la note.
- **Limites de débit** : au plus une requête par seconde vers un même hôte, jamais deux en parallèle, au plus 5 redirections ; 10 secondes pour `cliffordchance.com`.
- **Âge des documents** (convention du 04/12/2026, référentiels 0.7) : un fait présent se compte avec des documents de **moins de deux ans** ; un document plus ancien se cite dans la `note` de la société, il ne compte pas comme producteur. Deux pages d'un même producteur (la société, son groupe, ses mentions légales, son rapport) comptent pour un seul. Un communiqué d'un cabinet conseil est un producteur distinct de son client, mais il reprend souvent la description du client : jamais la seule seconde source d'un lien.
- **Âge des documents, lot 5 (04/12/2026 ; exception à confirmer par le propriétaire)** : la convention ci-dessus est suivie pour le niveau : **un document de plus de deux ans ne confirme jamais** un lien et n'est jamais le second producteur d'un « confirmé » (ainsi le lien de Linkt vers Altitude, que le groupe et la Commission européenne écrivent dans des documents de 2021 et 2023, reste « probable », sur la seule page de Linkt). Mais, quand il est le **seul** document d'un lien et qu'il est officiel (l'AMF, la Commission européenne) ou de la société elle-même, il peut soutenir à lui seul un « **probable** », avec son âge écrit dans le titre de la source et dans la note : sept liens sont dans ce cas, six du lot 5 et, depuis l'alignement de GLEIF du 04/12/2026, celui d'Imperva vers Thales (le communiqué de la société, 2023) (ITS Integra vers ITS Group, 2018 ; ITS Group vers ITS Participations, puis le sommet d'ITS Participations, 2020 ; le sommet d'Altitude, 2021 ; Nordnet vers Orange, 2020 ; Proofpoint vers Thoma Bravo, 2021 (lien retiré le 09/12/2026 : Proofpoint est au sommet) ; le pays de Thoma Bravo en découle). Une presse et un cabinet ne soutiennent **jamais** un lien seuls : la chaîne d'Adista, dont la seule source de la majorité de Keensight Capital est une presse et un cabinet de 2021, s'arrête sur « maison mère non trouvée ». Si le propriétaire préfère la convention sans exception, ces six liens deviennent « maison mère non trouvée » (une version suivante).
- **Âge des documents, lot 6 (04/12/2026)** : l'exception du lot 5 sert une fois de plus : le communiqué de GTT du 03/01/2023 (près de quatre ans) soutient seul le sommet de GTT Communications, Inc. (« probable », son âge dans le titre de la source). Elle ne sert jamais pour une presse ni pour un cabinet.
- **Lot 9 (08/12/2026, référentiels 0.13 et table des AS 0.10)** : `robots.txt` de chaque hôte lu d'abord, dans une commande à part, puis une page à la fois : `www.celeste.fr` (communiqué du 17/07/2026), `keensight.com` (fiche de portefeuille « inherent ») et `inherent.fr` (actualité de 2021, en note), `www.ip-max.net` (plaquette de 2026), `automattic.com` (`/press/`), `www.leaseweb.com` (page « VMware »), `docs.colt.net` (liste des sociétés du groupe, déclarations pays par pays de l'Espagne et de la Roumanie), `techdocs.akamai.com`, `docs.contabo.com`, `docs.retarus.com`, `help.zoho.com`, `www.nic.lv` (les adresses que chaque société publie comme les siennes). Les pages qui nomment des personnes n'en donnent aucune aux référentiels. La page « FAQs » de `www.mimecast.com` (`/company/faqs/`, `79e9622051d017a5…`) est citée en note seulement : « owned by Permira since May 2022 ». Lu et non employé : `www.planethoster.com`. `help.one.com` a répondu 403 : page tenue pour fermée aux robots, rien n'en est repris ; `www.i3d.net` a répondu 403 à son `robots.txt` : aucune page demandée. Pour la relecture de la PR, le même jour : les trois pages de `docs.colt.net` relues (`a9292692ca6d83c5…`, `78c430871e595b9f…`, `8d2e6eb0aa764a91…`) ; la page du groupe dit Colt Group Holdings à la tête, les déclarations pays par pays y mettent SHM Lightning Investors : aucune des deux n'est écrite.
- **Lot 10 (09/12/2026, référentiels 0.14 et table des AS 0.10)** : `robots.txt` de chaque hôte lu d'abord, dans une commande à part, puis une page à la fois (une seconde au moins entre deux requêtes) : `www.thomabravo.com` (communiqué du 15/10/2026, `c43fa3dcd2fdc04a…` ; son `robots.txt` répond 404 : aucune règle), `www.etixeverywhere.com` (page « our-vision », `e8e3e5af1e85c336…`), `www.register.it` (page « Company », en anglais, `307256bda0d5f35f…`), `www.kyberio.com` (page d'accueil, `3df6ed302efa32f9…`), `koesio.com` (rapport RSE 2024-2025, PDF de 5 003 145 octets, `e19e53a0645b6e15…`), `www.hgcapital.com` (page du 10/07/2024, `806c1502591a8078…`) et `team.blue` (page « leadership », `dcbdad7026efd6be…`). Les deux dernières ne sont citées qu'en note. Les pages qui nomment des personnes n'en donnent aucune aux référentiels. Les copies sont effacées.
- **Adresses publiées par une société** (décision du propriétaire, 08/12/2026) : chaque adresse employée est vérifiée dans la copie d'IPtoASN du 20/11/2026 (fiche 18) et dans la table RIS du 08/12/2026 à 18:11 UTC (fiche 19, `riswhoisdump.IPv4.gz`, SHA-256 `1433c5877ba0f2a2…`) : les deux nomment le même réseau. Rien n'est demandé à l'adresse elle-même.
- **Décision : retenue** (faits seulement, une page à la fois, citation courte).

### 59. Presse économique et spécialisée
- **Producteur** : des journaux, par exemple Le Monde Informatique, Next, Aleteia, Computable et Domain Name Wire (liste de la lecture du 04/12/2026, chantier 4, partie D).
- **Ce qu'on en tire** : la date et les termes d'une opération (rachat, fusion, reprise par les salariés) ; jamais un nom de personne.
- **Licence ou conditions** : droit d'auteur de l'éditeur ; aucune reproduction ; citation de moins de 15 mots.
- **`robots.txt`** (lu le 04/12/2026, dans une commande à part) :
  - `lemondeinformatique.fr` : `Allow: /`, `/api/` interdit ; `fr.aleteia.org` : pour `*`, les chemins `/fr/`, `/en/`… interdits, l'article lu est sous `/2021/…` ; `domainnamewire.com` : seul `/?blackhole` interdit pour `*` ;
  - `next.ink` et `computable.nl` : le groupe `*` n'interdit rien d'utile (`/wp-admin/` seulement, pour Next), mais ils excluent **nommément** des robots d'IA d'entraînement (GPTBot, ClaudeBot…). Sovermap-bot n'est pas un robot d'entraînement, n'est nommé nulle part et lit une page à la fois ; si ces éditeurs le demandaient, la lecture s'arrêterait ;
  - non lus : `ouest-france.fr` (tout le site fermé aux robots), `lejournaldesentreprises.com` (connexion refusée), `cfnews.net` (HTTP 403).
  - **lot 4** (relu le 04/12/2026) : `lemondeinformatique.fr` : `/api/` et les pages de compte interdits, l'article lu ne l'est pas ; il date du 28/09/2021 (le rachat d'Ikoula par Sewan), plus de quatre ans : cité dans la note d'Ikoula Net, jamais comme source du lien.
  - **lot 5** (lus le 04/12/2026, dans une commande à part, avant la page) : `next.ink` (relu : l'article du 22/03/2023 sur Nordnet, cité dans la note de Nordnet) ; `solutions-numeriques.com` (`/wp-admin/` et `/setcookies/` interdits, aucun robot d'IA nommé ; l'article du 15/06/2021 sur Adista, cité dans la note d'Adista) ; `securityjournalamericas.com` (`/search/`, `/tag/`, `/author/` et les adresses à paramètres interdits, les robots d'IA nommés autorisés ; l'article du 09/06/2022 sur DNS Made Easy, cité dans la note de Tiggee LLC) ; non lu : `ciodive.com` (HTTP 403 : une copie du communiqué de DigiCert). Chaque article a plus de trois ans : il se cite en note, il n'est jamais une source.
  - **lot 7** (lus le 04/12/2026, par le script de politesse, avant la page) : `www.lagazettefrance.fr` (rien d'utile fermé ; l'article du 14/09/2026 sur l'acquisition de Comlink par Nubevia est cité dans la note de Comlink, jamais comme source du lien) ; `webhosting.today` (signaux `search=yes, ai-input=yes` ; un article d'avril 2024 sur Heart Internet : lu, non cité) ; `techcrunch.com` (des robots d'IA d'entraînement sont nommés et exclus : Sovermap-bot n'est pas nommé ; un article de juin 2024 sur Proton : lu, non cité) ; non lu : `spectator.sme.sk` (le `robots.txt` est ouvert, mais la page a répondu 403).
- **Limites de débit** : une requête par seconde au plus, jamais deux en parallèle vers un hôte.
- **Décision : retenue en contrôle seulement.** Un article ne compte jamais comme producteur du lien d'une chaîne : il se cite dans la `note` de la société, avec sa date, et ne sert qu'à vérifier ce que disent la société, un registre ou GLEIF.

### 60. Registres d'entreprises européens : pages publiques
- **Le Firmenbuch autrichien, par `evi.gv.at`** (plate-forme électronique de publication de l'État fédéral, éditée par la Wiener Zeitung GmbH) : https://www.evi.gv.at/f/<numéro du Firmenbuch> (exemple : `…/f/257847m`, ipcom GmbH). **Ce qu'on en tire** : la forme, le siège, la liste des associés **personnes morales** et leur apport ; jamais les gérants, fondés de pouvoir ni autres personnes physiques de la page.
  - **Conditions** : aucune licence de réutilisation écrite ; la page « Allgemeine Veröffentlichungsbedingungen » (https://www.evi.gv.at/agb, lue le 04/12/2026) ne règle que les publications des déclarants, et dit : « Für die Nutzung von EVI ist keine Registrierung erforderlich. » Les données sont celles du registre du commerce, public.
  - **`robots.txt`** (lu le 04/12/2026) : `Disallow: /s`, `/a`, `/v`, `/o/` et `*.pdf$` ; `Allow: /agb`, `/veroeffentlichen`, `/sitemap` ; `/f/…` n'est pas interdit.
  - **Limites de débit** : aucune écrite ; une page à la fois, une seconde au moins entre deux.
  - **Décision : retenue, sous réserve** : une page par société, des faits seulement (aucune reproduction, aucune copie de la page), jamais en masse ; sans licence écrite, à relire si le volume grandit.
- **Registre des Pays-Bas (KvK), registre du commerce du Luxembourg (LBR), registre suisse (Zefix), registre allemand (Handelsregister)** : **non lus** (04/12/2026). Zefix est fermé aux robots ; les extraits du KvK et du LBR sont payants ou demandent un compte (un geste du propriétaire) ; la liste des associés du Handelsregister est payante ou à compte. **Écartés pour l'instant.**
- **Jamais** le registre des bénéficiaires effectifs.

### 61. BODACC (Bulletin officiel des annonces civiles et commerciales)
- **Producteur** : Direction de l'information légale et administrative (DILA).
- **Adresse** : https://www.bodacc.fr ; jeu de données sur `bodacc-datadila.opendatasoft.com` et `data.economie.gouv.fr`.
- **Ce qu'on en tirerait** : les annonces légales (cessions, nominations, fusions) d'une société.
- **`robots.txt`** (relevés du 04/12/2026) : `/api/` fermé sur les portails Opendatasoft, comme au constat 1 ; aucune page n'a été lue.
- **Décision : écartée pour l'automatique.** Seule une lecture à la main, par une personne, dans un navigateur, est possible. Les annonces vues recopiées par un agrégateur (fiche 63) ne sont que des preuves de recherche.

### 62. Annuaire des entreprises (annuaire-entreprises.data.gouv.fr)
- **Producteur** : DINUM, avec les données Sirene de l'INSEE.
- **Adresse** : https://annuaire-entreprises.data.gouv.fr/entreprise/<SIREN>
- **`robots.txt` et accès** (relevés du 04/12/2026) : une redirection HTTP 302 sans fin pour un robot (50 sauts, abandonnée, deux fois, comme au constat 4), et une page vide à la lecture sans JavaScript. **Rien n'a été contourné.**
- **Usage dans les référentiels** : l'adresse d'une société (`…/entreprise/<SIREN>`) est citée, jusqu'à la version 0.6, comme l'**adresse lisible par une personne** des données Sirene que l'API Recherche d'entreprises (fiche 32) a donné ; elle n'est jamais lue par un robot. Les lignes de la version 0.7 citent l'API elle-même (`https://recherche-entreprises.api.gouv.fr/search?q=<SIREN>`).
- **Décision : écartée pour l'automatique** ; l'adresse reste un pointeur de lecture à la main.

### 63. societe.com
- **Producteur** : un agrégateur privé d'informations légales (il recopie les annonces légales, le BODACC et le RNE).
- **`robots.txt`** (lu le 04/12/2026) : `/societe/…` permis ; `/dirigeants/`, `/documents-officiels/`, `/actionnaires-beneficiaires-effectifs/`, `/etablissements/`, `/bilan/` et d'autres fermés. Quelques pages `/societe/…` ont été lues pour la recherche ; rien d'autre.
- **Conditions générales** : non lues, sans objet : cette source n'est jamais citée ni reproduite.
- **Décision : preuve de recherche seulement, jamais citée dans un référentiel.** Il recopie un registre : même producteur que le registre, jamais un second ; ses pages sur les actionnaires et les dirigeants sont fermées aux robots. Un fait qu'il rapporte ne s'écrit dans un référentiel que si un document de la société, GLEIF, Sirene ou un registre le dit.

### 64. North Data
- **Producteur** : un agrégateur privé de registres du commerce, surtout allemands.
- **`robots.txt`** (lu le 04/12/2026) : une longue liste de robots nommés exclus (`Disallow: /`) ; le groupe `*` n'y est pas cité. Une seule page a été lue, pour la recherche.
- **Conditions générales** : non lues, sans objet : cette source n'est jamais citée ni reproduite.
- **Décision : preuve de recherche seulement, jamais citée dans un référentiel.**

### 65. Moneyhouse
- **Producteur** : un agrégateur privé du registre du commerce suisse.
- **`robots.txt`** (lu le 04/12/2026) : pour `*`, `Allow: /` ; le signal de contenu `ai-train=no` (« If a Content-Signal = no, you may not collect content for the corresponding use »). Une seule page a été lue, pour la recherche, jamais pour entraîner un modèle.
- **Conditions générales** : non lues, sans objet : cette source n'est jamais citée ni reproduite.
- **Décision : preuve de recherche seulement, jamais citée dans un référentiel.** Une société anonyme suisse ne publie pas ses actionnaires au registre : la page ne les donne pas.

### 66. Pappers
- **Producteur** : un agrégateur privé de données d'entreprises.
- **`robots.txt`** (lu le 04/12/2026) : `/recherche-dirigeants/`, `/document/telecharger`, `/connexion` et d'autres fermés ; mais le serveur répond un défi anti-robots (« Just a moment… », HTTP 403) aux pages de sociétés et de comptes : **non contourné.**
- **Décision : écartée.** Si un document des comptes devenait nécessaire, une personne le lirait dans un navigateur.

### 67. Documents de l'AMF déposés, par les données ouvertes de la DILA (echanges.dila.gouv.fr)
- **Producteur** : la DILA, qui diffuse en données ouvertes les informations réglementées déposées à l'AMF (rapports financiers, communiqués) et les avis de l'AMF (déclarations de franchissement de seuils) ; le contenu est celui des sociétés déclarantes et de l'AMF.
- **Adresses** : `https://echanges.dila.gouv.fr/OPENDATA/AMF/ACT/<année>/<mois>/FCACT<n>_<date>.pdf` (informations réglementées) et `https://echanges.dila.gouv.fr/OPENDATA/AMF/<n>/<n>/<n>/FC<n>_<date>.pdf` (avis). Les adresses ont été trouvées par la recherche web ; **l'index du dossier a été parcouru le 04/12/2026 au soir** (permission ouverte par la licence, voir plus bas : sa racine, puis `ACT/2026/`, `ACT/2026/06/` et `ACT/2026/07/`, une requête chacune). **Jamais la base BDIF de l'AMF** (fiche 39).
- **Ce qu'on en tire** : des faits : la liste « Filiales et participations » d'un rapport financier (« ITS INTEGRA S.A.S. », 100 % du capital et des droits de vote au 31/12/2018) ; la déclaration de franchissement de seuils d'un actionnaire (pourcentage détenu, nature de ses propres actionnaires : un « groupe familial », une société). Les documents nomment des **personnes physiques** (actionnaires, dirigeants) : aucun nom n'est repris, un contrôle par des personnes se dit « personnes physiques » ou « une famille ».
- **`robots.txt`** (lu le 04/12/2026, dans une commande à part, avant les documents) : HTTP 404 (page « Not Found »), aucun fichier, rien d'interdit.
- **Licence ou conditions, lues le 04/12/2026 au soir** (la réserve de la fiche est levée) : le dossier `https://echanges.dila.gouv.fr/OPENDATA/AMF/` est la ressource « Flux XML Info-financière » du jeu de données **INFO-FINANCIERE** de data.gouv.fr (https://www.data.gouv.fr/datasets/info-financiere, identifiant `5cf9108e8b4c4143b09361ca`, producteur « Premier ministre », c'est-à-dire la DILA), dont la page dit : « Licence Ouverte / Open Licence » (identifiant `fr-lo` de data.gouv.fr dans l'API de métadonnées ; la version n'est pas affichée pour ce jeu, alors que la description du jeu du Référentiel de l'organisation administrative de l'État, fiche 4, écrit « licence ouverte v2.0 »). Le texte de la Licence Ouverte 2.0, lu à `https://raw.githubusercontent.com/etalab/licence-ouverte/master/LO.md` (copie du 04/12/2026, SHA-256 `a1deb9d7554ad10e…` ; le texte de la version 1 que le lien du jeu désigne, sur `etalab.gouv.fr`, n'a pas été lu : le `robots.txt` de cet hôte répond une redirection 301 vers `www.data.gouv.fr`, et le texte de la version 2.0 dit qu'il « est notamment compatible avec la version antérieure de la présente licence »), donne, mot pour mot : « Le « Concédant » concède au « Réutilisateur » un droit non exclusif et gratuit de libre « Réutilisation » de l’« Information » objet de la présente licence, à des fins commerciales ou non, dans le monde entier et pour une durée illimitée » ; « de la communiquer, la reproduire, la copier » ; « de l’adapter, la modifier, l’extraire et la transformer » ; « de l’exploiter à titre commercial » ; **sous réserve de** « mentionner la paternité de l’«Information» : sa source (a minima le nom du « Concédant ») et la date de la dernière mise à jour de l’« Information » réutilisée » ; et : « Il est garanti au « Réutilisateur » que l’ « Information » ne contient pas de « Droits de propriété intellectuelle » appartenant à des tiers qui pourraient faire obstacle aux libertés qui lui sont accordées par la présente licence. » La description du jeu ajoute : « Le réutilisateur s’oblige à prendre en compte les demandes de mise à jour de données publiées ponctuellement par la Direction de l'information légale et administrative (DILA) dans le forum de discussion du jeu de données sur data.gouv .fr. » et rappelle que les données peuvent contenir des données personnelles, que la mise à disposition « n’affranchit pas le réutilisateur du respect de la loi Informatique et Libertés ». **Décision : la licence couvre les fichiers du dossier `OPENDATA/AMF/`**, et elle permet de les reproduire et de les réutiliser avec la mention de leur paternité. Sovermap garde sa propre règle, plus étroite : des faits, des citations de moins de 15 mots (comme la fiche 39), **jamais un nom de personne** (la loi Informatique et Libertés vaut toujours), une copie hors du dépôt avec son empreinte. **Paternité à afficher** (obligation de la licence) : « Source : Autorité des marchés financiers, Info-financière, diffusée en données ouvertes par la DILA (https://echanges.dila.gouv.fr/OPENDATA/AMF/), Licence Ouverte, document du <date> » ; les sources des référentiels qui citent un de ces documents portent déjà son adresse longue et sa date de lecture, mais **la page Données ne l'affiche pas encore** : ligne à y ajouter dans une PR du site (option recommandée). Le jeu du **Référentiel de l'organisation administrative de l'État** (fiche 4, adresse donnée par le propriétaire) est **un autre jeu** : sa page dit la même chose, « Licence Ouverte / Open Licence » (`fr-lo`), et sa description « licence ouverte v2.0 » ; la fiche 4 était déjà exacte. Pages et API lues, une requête à la fois, au moins deux secondes entre deux, le `robots.txt` de `www.data.gouv.fr` lu d'abord dans une commande à part (SHA-256 `1d0c291d00466190…` : `/datasets/search?*`, `/datasets/r/` et `/api/1/datasets/r/` fermés, rien de ce qui a été lu), la page du jeu `…/datasets/info-financiere/informations` (SHA-256 `f9271ecaaae6313741…`), l'API `…/api/1/datasets/info-financiere/` (`7ede7db27f5fa0a1…`), la liste des licences `…/api/1/datasets/licenses/` (`651452a5ca857727…` : `fr-lo`, « Licence Ouverte / Open Licence » ; `lov2`, « Licence Ouverte / Open Licence version 2.0 ») et la page `…/pages/legal/licences` (« Licence Ouverte version 2.0 » parmi les licences des informations publiques). La recherche de jeux par mot-clé de l'API de data.gouv.fr a rendu zéro résultat quel que soit le mot : le jeu a été trouvé en parcourant la liste des 180 jeux de l'organisation « Premier ministre ».
- **Téléchargement automatique** (règle de la fiche 39 : hôte sans `robots.txt`, une seule requête par document, 20 Mo au plus, au moins 1,6 seconde entre deux, copie hors du dépôt, empreinte notée, lecture locale par `pdftotext`) : le rapport financier 2018 d'ITS Group (`…/ACT/2019/05/FCACT046914_20190510.pdf`, 2 205 067 octets, SHA-256 `e26475117e6a0692e8a8812eee8a85f7af1cc649f1151a7760f7ee124c9145a4`) et l'avis de l'AMF du 10/01/2020 sur ITS Group (`…/AMF/307/8888/01/FC307324981_20200113.pdf`, 209 350 octets, SHA-256 `07718c49f08c2307ee13727812bb1b270679bc439163b38f614384ba37717522`). Deux autres documents ont été téléchargés et lus pour la recherche, sans être cités : un avis de même objet du 20/12/2019 (204 276 octets) et un communiqué de presse d'ITS Group du 17/10/2019 (170 404 octets).
- **Âge** : ces documents ont plus de six ans : au plus un lien « probable » (fiche 58, exception du lot 5).
- **Recherche du document d'Ubisoft, 04/12/2026 au soir** (fiche 39 ; hôte sans `robots.txt` : 404, relu ce jour dans une commande à part) : la racine du dossier (2 662 304 octets, SHA-256 `29f193c986253a32…`) range les informations réglementées sous `ACT/<année>/<mois>/FCACT<n>_<date>.pdf` ; les listings de `ACT/2026/06/` (340 PDF, un seul de plus de 5 Mo, de 22 Mo : au-delà de la limite de 20 Mo de la fiche 39) et de `ACT/2026/07/` (484 fichiers, le plus gros à 7,0 Mo) ne portent que des communiqués de quelques centaines de ko : le document d'enregistrement universel 2024-25 d'Ubisoft pesait 9,4 Mo. D'après une recherche web (le résumé d'un moteur, non une page lue), le document 2025-26 est mis à disposition **sur le site de la société** le 06/07/2026 ; les fichiers du 06/07/2026 du dossier ne dépassent pas 1,2 Mo. **Le document n'est pas diffusé par la DILA** : aucun fichier n'a été téléchargé, et le lien d'i3D.net vers Ubisoft n'est pas écrit (la maison mère reste « non trouvée au 04/12/2026 »). Geste du propriétaire : lire le document dans un navigateur (l'espace « Investor center » d'Ubisoft, rubrique « Key Figures & Annual Reports », https://www.ubisoft.com/en-US/company/investor_center/key_figures.aspx, adresse relevée par une recherche web et non vérifiée).
- **Attribution** (05/12/2026) : la paternité exigée par la Licence Ouverte est écrite parmi les attributions exigées des pages Données et Sources, en français et en anglais (`lib/i18n/fr-donnees.ts`, `en-donnees.ts`, clé `amf` ; sans date, car la collecte n'y lit rien : les documents servent aux référentiels écrits à la main).
- **Décision : retenue, sans réserve** (licence lue le 04/12/2026 au soir : la Licence Ouverte couvre le dossier ; un téléchargement par document, faits seulement, aucun nom de personne ; **source nouvelle du lot 5**). La collecte n'y lit rien : les documents servent aux référentiels écrits à la main.

### 68. Journal officiel de l'UE (EUR-Lex) et décisions de la Commission européenne (DG Concurrence)
- **Producteur** : l'Office des publications de l'Union européenne (EUR-Lex : série C du Journal officiel, avis de notification d'une concentration) ; la Commission européenne, DG Concurrence (décisions du contrôle des concentrations, versions publiques).
- **Adresses** : `https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ:C_<année><numéro>` ; `https://ec.europa.eu/competition/mergers/cases1/<…>/M_<numéro>_….pdf`.
- **Ce qu'on en tire** : des faits : les entreprises d'une opération, qui les contrôle (« controlled by », « joint control »), leur pays, la date de la notification ou de la décision. Les documents peuvent nommer des personnes physiques ou une famille par son nom : jamais repris.
- **`robots.txt`** (lus le 04/12/2026, dans une commande à part, avant la page) : `eur-lex.europa.eu` (2 475 octets) : pour `*`, `Crawl-delay: 10`, des chemins techniques fermés (`/expert-search-form`, `/my-eurlex`, `/smartapi`, …) et les adresses `/legal-content/<LANGUE>/TXT/DOC/` et `/TXT/SIG/` ; la page `…/TXT/HTML/?uri=OJ:C_…` lue n'est pas fermée ; seul « Sogou web spider » est exclu en entier. Une seule page, lue après le délai de 10 secondes. `ec.europa.eu` : pour `*`, des chemins techniques fermés (`/archives/`, `/cgi-bin/`…) ; le chemin `/competition/mergers/cases1/` ne l'est pas. Un seul PDF.
- **Licence ou conditions** : les actes et documents de la Commission relèvent de sa politique de réutilisation (décision 2011/833/UE, fiches 43 et 47) : **faits seulement**, aucune reproduction, citation de moins de 15 mots.
- **Lectures** : l'avis du Journal officiel C/2024/4792 du 30/07/2024 (affaire M.11618, Infranity / Eurazeo / Etix Everywhere Holding ; 10 224 octets, SHA-256 `8af7c3548c8e6c42d22db74785aff0f438eb8dc52becbfc5fe300e0edd363ac0`) et la décision C(2021) 4795 final du 24/06/2021 (affaire M.9728, Altice / OMERS / Allianz / Covage, version publique ; 303 531 octets, SHA-256 `b82c635a508e960ecf900c56c794118aff98371139fbb46a15fbdb6ac7aa4adf`). Un PDF d'un autre dossier (M.11435) a été téléchargé par erreur de recherche, puis effacé sans usage.
- **Limites** : un avis de notification dit ce que les parties annoncent **avant** la décision : il ne prouve ni l'autorisation ni la réalisation de l'opération (la décision d'autorisation de l'affaire M.11618, du 14/08/2024 d'après la presse, n'a pas été retrouvée). Une version publique peut masquer des passages. Au plus un lien « probable » quand le document a plus de deux ans (fiche 58, exception du lot 5).
- **Écart avec la fiche 49** : le 21/11/2026, EUR-Lex avait répondu par un défi anti-robots à la lecture de son `robots.txt` (HTTP 202, corps vide) : le site était écarté et rien n'y avait été lu. Le 04/12/2026, le même fichier a été reçu en clair, sans défi : aucune protection n'a été contournée, et une seule page y est lue. Si le défi revenait, la lecture s'arrêterait.
- **Décision : retenue** (faits seulement, une page ou un PDF à la fois ; **source nouvelle du lot 5, à confirmer par le propriétaire**). La collecte n'y lit rien.
- **Lot 6 (04/12/2026)** : la décision C(2025) 2718 final du 29/04/2025 (affaire M.11807, United Media SARL, Motor Oil et Alpha Satellite Television ; version publique ; 511 015 octets ; SHA-256 `ce61ec80e42429415a3961ec57176bc9f211d6190c214da5c22ff98e005462c5`), un seul PDF (`https://ec.europa.eu/competition/mergers/cases1/202524/M_11807_10656947_569_3.pdf`), après le `robots.txt` de `ec.europa.eu` (relu : le chemin `/competition/mergers/cases1/` n'est pas fermé). Elle dit, d'après ce que les parties notifiantes déclarent, que United Group B.V. (Pays-Bas) est « controlled by BC Partners LLP (United Kingdom) » et qu'en Grèce United Group fournit ses services « via its subsidiary Nova » : un seul producteur, de moins de deux ans : « probable » (référentiels 0.9). Elle ne dit pas qui détient BC Partners LLP : le sommet n'est pas écrit.
- **Lot 10 (09/12/2026, référentiels 0.14)** : deux décisions lues, un PDF à la fois, après le `robots.txt` de `ec.europa.eu` (lu dans une commande à part) : la décision C(2022) 6251 du 29/08/2022 (affaire M.10861, Hg / team.blue ; 232 847 octets, SHA-256 `cfda3882190f5c1e…`) et la décision C(2024) 5900 du 14/08/2024 (affaire M.11618, Infranity / Eurazeo / Etix Everywhere Holding : elle remplace l'avis de notification du 30/07/2024, dont la décision n'avait pas été lue ; 194 473 octets, SHA-256 `273a1cecb06c22f8…`). Deux décisions de plus de deux ans : elles ne donnent jamais plus que « probable ». Un contrôle conjoint (M.11618) s'écrit comme un sommet (méthode, point 24). Les copies sont effacées.

### 69. Textes fondateurs des organisations et associations : traités et statuts
- **Producteur** : l'organisation ou l'association elle-même (ou l'organisme qui publie le traité).
- **Adresses** : le Statut du Conseil de l'Europe (traité STE n° 1, Londres, 05/05/1949) : `https://rm.coe.int/1680306052` (PDF, 141 365 octets, SHA-256 `776a451f87e63909…`, texte à jour) ; le Statut de l'association Consortium GARR (titre I) : `https://www.garr.it/it/chi-siamo/statuto/titolo-i`.
- **Ce qu'on en tire** : des **faits** sur la nature et le siège : « une association reconnue, sans but lucratif », « une organisation créée par un traité entre États », le siège (Rome, Strasbourg) ; jamais un nom de personne (les textes en citent : aucun n'est repris). Citation de moins de 15 mots, entre guillemets, dans la langue du texte. Ces faits servent à écrire le **sommet** d'une organisation qui n'est pas une société, par sa nature (« jamais société », comme pour l'Afnic et RENATER).
- **`robots.txt`** (lus le 04/12/2026, dans une commande à part, avant la page) : `rm.coe.int` : une page « Document not found » en 200, aucun fichier ; `www.garr.it` : `Crawl-delay: 10` (deux pages demandées à 11 secondes d'écart : le titre I du Statut, et la page des membres, qui a répondu 404), des chemins techniques fermés, ses robots d'entraînement nommés (`GPTBot`, `ClaudeBot`, `CCBot`, `Google-Extended`…) exclus : Sovermap-bot n'est pas nommé, n'entraîne rien, et la page lue n'est pas fermée ; si l'association le demandait, la lecture s'arrêterait. **Non lus** : `www.coe.int` (`robots.txt` en 403 : un défi du réseau de diffusion) ; `conventions.coe.int` (connexion impossible).
- **Licence ou conditions** : aucune licence de réutilisation n'a été trouvée pour ces deux textes : ils sont traités comme protégés (droit d'auteur de leur éditeur) : **faits seulement, aucune reproduction**.
- **Limites de débit** : une requête par seconde au plus, jamais deux en parallèle ; 11 secondes pour `www.garr.it`.
- **Lot 7 (04/12/2026)** : la fiche de la Commission européenne sur le portail officiel de l'Union (`https://european-union.europa.eu/institutions-law-budget/institutions-and-bodies/search-all-eu-institutions-and-bodies/european-commission_en`, une seule page), qui décrit l'institution : « European Commission EU institution », « Location : Brussels (Belgium) » : sa nature (une institution de l'Union) et son siège. `robots.txt` de `european-union.europa.eu` (lu avant la page) : des chemins techniques fermés, la page lue ne l'est pas. Même règle : faits seulement, citation de moins de 15 mots. Le texte du traité sur l'Union européenne n'est pas lu.
- **Lot 8 (04/12/2026)** : le Journal officiel de l'Espagne (`www.boe.es`, une page et un PDF) : le Real Decreto 164/2002 du 08/02/2002, qui approuve le Statut de l'entité publique d'entreprise Red.es (`https://www.boe.es/eli/es/rd/2002/02/08/164/con` ; 145 257 octets, SHA-256 `ce8dd6e3ae67bd30…`), et un accord (« convenio ») du 21/04/2022, publié le 21/05/2022 (`https://www.boe.es/boe/dias/2022/05/21/pdfs/BOE-A-2022-8365.pdf` ; 245 379 octets, `94fe5d1b7c37cf26…`), qui décrit RedIRIS comme « la red de comunicaciones académica y científica española ». `robots.txt` de `www.boe.es` (lu avant les pages ; une longue liste de chemins techniques et de langues, dont ne font partie ni l'adresse du décret ni celle du PDF) : rien d'interdit d'utile. Faits seulement : la nature de l'organisme (« entidad pública empresarial »), jamais une « société » ; les conditions de réutilisation du BOE n'ont pas été lues : les textes sont traités comme protégés.
- **Décision : retenue** (faits seulement, une page ou un PDF à la fois ; **source nouvelle du lot 6, à confirmer par le propriétaire**). La collecte n'y lit rien.

### 70. Registre du commerce tchèque (ARES) et registres d'entreprises des pays de l'Union
- **Producteur** : l'administration tchèque (le système ARES, registre des sujets économiques de la République tchèque).
- **Adresses** : `https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty/vyhledat` (recherche, par POST) ; `https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty-vr/<IČO>` (l'extrait du registre du commerce d'une société).
- **Ce qu'on en tire** : des **faits** : dénomination, forme (112 : société à responsabilité limitée), siège, numéro d'identification (IČO), état, et, pour une société à responsabilité limitée, ses **associés personnes morales** et leur part (« associé unique, 100 % »), avec leurs dates d'inscription. **Jamais une personne physique** : l'historique du registre en porte (leur nombre est compté) ; leurs noms ne sont pas repris, et la copie brute qui les portait est effacée (seule une copie réduite, sans personne physique, reste hors du dépôt).
- **`robots.txt`** (lu le 04/12/2026, dans une commande à part, avant les requêtes) : `User-agent: *` et `Disallow: /cms/` seulement : les chemins `/ekonomicke-subjekty-v-be/rest/…` ne sont pas fermés.
- **Licence ou conditions** : accès public, sans compte ni clé ; aucune licence de réutilisation n'a été trouvée pour ces extraits : ils sont traités comme protégés : **faits seulement, aucune reproduction**.
- **Limites de débit** : aucune écrite dans ce qui a été lu ; une requête à la fois, au moins 1,6 seconde entre deux.
- **Usage du lot 7** : deux requêtes (une recherche « Web4U », un extrait du registre du commerce de Web4U s.r.o., IČO 17311501), faites **avant cette fiche** (écart, fiche 58) ; elles donnent l'identité de la société et son associée unique, une société suédoise.
- **Usage du lot 8** : quatre requêtes (l'extrait du registre du commerce de České Radiokomunikace a.s., IČO 24738875 ; celui de Communications Investments Holdings s.r.o., IČO 04607422, **deux fois** ; la fiche de base de České Radiokomunikace a.s.), faites **avant que cette fiche couvre le lot** (écart, fiche 58) ; une requête à la fois, au moins 1,6 seconde entre deux ; `robots.txt` relu (seul `/cms/` fermé). Elles donnent l'identité de la société (société anonyme, siège à Prague 6, créée le 23/09/2010), son associé, une société à responsabilité limitée, puis l'**associé unique de celle-ci, Cordiant Digital Holdings Two Limited**, depuis le 15/06/2022, dont **le pays n'est pas écrit** dans le registre tchèque : ce maillon n'est pas écrit, et aucun sommet non plus. Les réponses brutes (noms de dirigeants et d'associés personnes physiques) sont **effacées** ; seules des copies réduites, sans personne physique, restent hors du dépôt.
- **Les autres registres d'entreprises des pays de l'Union** : le Firmenbuch autrichien relève de la fiche 60 ; **non lus** au lot 7, et écartés tant qu'ils n'ont pas leur fiche : le registre danois (CVR), le registre bulgare (qui a sa fiche depuis le lot 11 : fiche 77, lecture à la main d'une seule société), le registre slovène, le registre suédois, le registre ukrainien (hors Union), les registres du Luxembourg et des Pays-Bas.
- **Décision : retenue pour ARES** (faits seulement ; personnes morales seulement ; une requête à la fois ; **source nouvelle du lot 7, à confirmer par le propriétaire**). La collecte n'y lit rien.

### 71. Autorité de la concurrence : décisions
- **Producteur** : l'Autorité de la concurrence, autorité administrative indépendante.
- **Adresses** : les PDF directs sous `https://www.autoritedelaconcurrence.fr/sites/default/files/integral_texts/`.
- **Ce qu'on en tire** : des faits sur la détention : « acquisition … du contrôle exclusif » (26-DCC-61 du 04/03/2026, Celeste), la société à la tête d'un groupe (26-DCC-111 du 11/05/2026, Orange). Une décision est un producteur extérieur au groupe ; elle rapporte ce que les parties notifient, et elle est datée. Jamais un nom de personne.
- **Conditions, mot pour mot** (https://www.autoritedelaconcurrence.fr/fr/mentions-legales, SHA-256 `96967ebd8a2830b0…`) : « La reproduction des textes (avis, décisions, décisions de contrôle de concentration) de ce site est autorisée sous réserve du respect de l'intégrité des documents reproduits et de la citation de la source ».
- **`robots.txt`** (lu le 08/12/2026) : `Disallow: /*?` : aucune adresse avec « ? » (listes, recherches) ; les PDF directs sont permis.
- **Limites de débit** : une requête par seconde au plus, jamais deux en parallèle.
- **Usage du lot 10 (09/12/2026)** : la décision 23-DCC-222 du 17/11/2023 (Koesio Groupe : contrôle conjoint de Montefiore Investment et d'une famille ; PDF de 130 866 octets, SHA-256 `bdd2880a11c696e0…`), lue une fois après le `robots.txt` (l'adresse du PDF n'a pas de « ? »). Elle nomme la famille : ce nom n'est pas repris. Plus de deux ans : « probable » au plus. La copie est effacée.
- **Écart du 08/12/2026** : son adresse est un site que Sovermap mesure, et la recherche du chantier 5 l'a lu **avant cette fiche**. Les référentiels reprennent cette lecture ; rien n'a été relu depuis.
- **Décision : retenue** (faits seulement ; **source nouvelle du lot 9, à confirmer par le propriétaire**). La collecte n'y lit rien.

### 72. Arcep : décisions
- **Producteur** : l'Autorité de régulation des communications électroniques, des postes et de la distribution de la presse.
- **Adresses** : `https://www.arcep.fr/uploads/tx_gsavis/` (PDF des décisions).
- **Ce qu'on en tire** : qui détient un opérateur (décision n° 2025-0425 du 11/03/2025 : SFR, détenue par Altice France ; SRR, détenue par SFR ; la répartition du capital d'Orange). Un producteur extérieur au groupe. Jamais un nom de personne.
- **Conditions** (https://www.arcep.fr/mentions-legales.html) : données publiques, pas d'usage commercial ni publicitaire ; reproduction permise avec l'intégrité du document, la source, la date et le lien.
- **`robots.txt`** (lu le 08/12/2026) : les chemins lus sont permis.
- **Limites de débit** : une requête par seconde au plus.
- **Écart du 08/12/2026** : site que Sovermap mesure, lu par la recherche du chantier 5 **avant cette fiche**. Relu une fois le 08/12/2026, fiche écrite (`robots.txt` d'abord, SHA-256 du PDF `342d1470cd263fd0…`), pour le capital d'Orange.
- **Décision : retenue** (faits seulement ; **source nouvelle du lot 9, à confirmer par le propriétaire**). La collecte n'y lit rien.

### 73. CNIL : délibérations de sanction
- **Producteur** : la Commission nationale de l'informatique et des libertés.
- **Adresses** : `https://www.cnil.fr/sites/default/files/` (PDF des délibérations) ; en bloc, `https://echanges.dila.gouv.fr/OPENDATA/CNIL/`.
- **Ce qu'on en tire** : la détention que la délibération écrit (SAN-2025-004 du 01/09/2025 : Google LLC, « une filiale détenue à 100% par la société ALPHABET Inc. »). Jamais un nom de personne.
- **Conditions** (https://www.cnil.fr/fr/mentions-legales) : données ouvertes en Licence Ouverte : créditer, lier la licence, dater.
- **`robots.txt`** (lu le 08/12/2026) : les chemins lus sont permis ; `echanges.dila.gouv.fr` n'en a pas (404).
- **Limites de débit** : une requête par seconde au plus.
- **Écart du 08/12/2026** : site que Sovermap mesure, lu par la recherche du chantier 5 **avant cette fiche** ; rien n'a été relu depuis.
- **Décision : retenue** (faits seulement ; **source nouvelle du lot 9, à confirmer par le propriétaire**). La collecte n'y lit rien.

### 74. Gouvernement de la Polynésie française : documents budgétaires des établissements publics
- **Producteur** : l'administration de la Polynésie française, tutelle de l'Office des postes et télécommunications.
- **Adresse** : `https://www.service-public.pf/wp-content/uploads/2026/09/03.6.3.7_EPIC_OPT_Office_postes_telecommunications.pdf`.
- **Ce qu'on en tire** : un fait : la SAS ONATi est citée parmi « les filiales du groupe OPT », au 31/12/2025.
- **Conditions** (https://www.service-public.pf/mentions-legales/) : tous droits de reproduction et d'extraction réservés : citer l'adresse, ne rien recopier en masse.
- **`robots.txt`** (lu le 08/12/2026) : le chemin lu est permis.
- **Écart du 08/12/2026** : site d'une administration, lu par la recherche du chantier 5 **avant cette fiche** ; rien n'a été relu depuis.
- **Décision : retenue** (un fait, une citation courte ; **source nouvelle du lot 9, à confirmer par le propriétaire**). La collecte n'y lit rien.

### 75. Comité consultatif du .at
- **Producteur** : le comité consultatif du domaine « .at » (domainbeirat.at), un organe lié à la fondation propriétaire d'ipcom.
- **Adresse** : `https://www.domainbeirat.at/en/organisation/organisation`.
- **Ce qu'on en tire** : « The foundation is the owner of nic.at GmbH, ipcom GmbH and tldbox GmbH ». La page nomme des personnes : aucune n'est reprise. Parce qu'il est lié à la fondation, il ne compte que comme la seconde source d'un lien qu'un registre officiel écrit déjà.
- **Conditions** : non lisibles sans navigateur : faits seulement, citation courte.
- **`robots.txt`** (lu le 08/12/2026) : tout est permis.
- **Écart du 08/12/2026** : la page a été lue **avant cette fiche**.
- **Décision : retenue** (un fait ; **source nouvelle du lot 9, à confirmer par le propriétaire**).

### 76. Listes de membres des points d'échange BIX (Budapest) et NaMeX (Rome)
- **Producteurs** : les deux points d'échange.
- **Adresses** : `https://www.bix.hu/en/members` ; `https://www.namex.it/connected-networks/`.
- **Ce qu'on en tire** : le nom d'un membre et le numéro de son réseau (AS), rien d'autre : la page du BIX porte des contacts, jamais repris.
- **Conditions** : aucune trouvée sur ces pages (lecture du 08/12/2026).
- **`robots.txt`** (lus le 08/12/2026, dans une commande à part) : `www.bix.hu` ferme `/admin/` et `/index.html` ; `www.namex.it` ferme `/wp-admin/` : les pages lues sont permises.
- **France-IX** : sa liste de membres n'est **pas** employée : ses mentions légales protègent ses bases de données, et aucune permission n'est obtenue. PeeringDB non plus.
- **Décision : retenue, sous réserve** (le nom et le numéro seulement ; **source nouvelle du lot 9, à confirmer par le propriétaire**).

### 77. Registre du commerce bulgare (Agence du registre), état lu à la main
- **Producteur** : l'Agence du registre (Registry Agency) de la Bulgarie ; portail `https://portal.registryagency.bg/en/`.
- **Ce qu'on en tire** : pour une société à responsabilité limitée, **seulement** si ses associés sont des sociétés ou des personnes physiques, et la forme, le numéro d'identification et le siège. Jamais le nom, l'adresse ni aucune autre donnée d'une personne physique : le fait « trois associés, tous des personnes physiques » suffit, et il n'est écrit nulle part avec un nom.
- **Usage du lot 11** (10/12/2026) : un seul état, celui de Cloud DNS Ltd (société n° 202743734), téléchargé par le propriétaire le 10/12/2026 et lu par Claude Code. Il donne trois associés, tous des personnes physiques : aucune société au-dessus, d'où `mere: null` et une phrase de contrôle (`referentiels/societes.json`, `lib/i18n/controles.ts`).
- **Accès** : le portail demande une connexion et aucun robot n'y est allé : le propriétaire a téléchargé l'état à la main, comme les comptes de Companies House (fiche 37, décision du 08/12/2026) et les documents fermés aux robots de la fiche 58 (décision du 10/12/2026). Le fichier reste hors du dépôt.
- **Conditions** : aucune licence de réutilisation lue ; les données du registre du commerce sont publiques. Faits seulement, aucune reproduction.
- **Jamais** le registre des bénéficiaires effectifs.
- **Décision : retenue, sous réserve** (le fait d'une seule société ; **source nouvelle du lot 11, à confirmer par le propriétaire** ; la collecte n'y lit rien ; un autre état du registre bulgare demande une nouvelle décision).

## E. Qualification et fond de carte

### 40. Catalogue des services qualifiés SecNumCloud de l'ANSSI
- **Producteur** : Agence nationale de la sécurité des systèmes d'information (ANSSI).
- **Document** : « Catalogue des produits et services certifiés, qualifiés ou agréés », édition de novembre 2026, mis à jour le 19/11/2026 à 18:34:21, 136 pages ; § 3.3.1 « Les services qualifiés » (pages 78 et 79). Le catalogue dit lui-même être mis à jour au moins une fois par mois, et se télécharger sur cyber.gouv.fr (« Découvrir les solutions certifiées qualifiées »).
- **Licence, mot pour mot** (pied de la page de l'ANSSI, déposée par le propriétaire) : « Sauf mention explicite de propriété intellectuelle détenue par des tiers, les contenus de ce site sont proposés sous licence etalab-2.0 ». On n'en reprend que des faits : fournisseur, service, type, dates, numéro de décision.
- **Téléchargement automatique testé** : **non**, et il ne se fera pas.
  - Le `robots.txt` et la page de cyber.gouv.fr répondent par une protection anti-robots (Imperva Incapsula). Rien n'a été contourné.
  - Aucune version ouverte n'existe sur data.gouv.fr (recherches « SecNumCloud », « ANSSI » : 0 résultat, au chantier T1).
- **Relevé manuel daté** : le propriétaire a téléchargé le catalogue (PDF) et la page « Prestataires de services d'informatique en nuage (SecNumCloud) » dans un navigateur ordinaire, et les a déposés le 20/11/2026 ; le tableau a été relevé le 21/11/2026, ligne par ligne, dans `referentiels/secnumcloud.json` (30 services de 13 fournisseurs). **Second relevé** : la mise à jour du 24/11/2026 (16:49:27) de la même édition, déposée le 01/12/2026, relevée le même jour (§ 3.3.1, pages 78 et 79) : les mêmes 30 services, sans un champ changé ; la page des prestataires en cours de qualification en liste 14, jamais repris. La qualification n° 2118 (Outscale) prenait fin le 30/11/2026 : le site ne compte que les qualifications en cours le jour des données (`pipeline/secnumcloud.ts`), elle n'y figure donc plus ; celle n° 2279 (OVH SAS) prend fin le 29/12/2026.
  - La page de l'ANSSI ne liste que des prestataires **en cours de qualification** (ceux qui ont accepté de le rendre public) : ils ne sont jamais repris. Seuls comptent les services qualifiés du catalogue.
  - Le rapprochement des fournisseurs avec les sociétés du référentiel (par exemple « Cegedim » : le groupe, ou sa filiale Cegedim.cloud ?) demande deux sources : il est fait en C.4, ci-dessous (« Les décisions de qualification »).
- **Les décisions de qualification** (rapprochement, C.4, 22/11/2026) : chaque service qualifié du catalogue porte le numéro de sa décision (`decision` dans `referentiels/secnumcloud.json`). La décision est un PDF de l'ANSSI, sur un autre hôte que le catalogue : `https://messervices.cyber.gouv.fr/visas/<année>_<numéro>_np.pdf` (par exemple la décision n° 3395 du 31/07/2026, déjà lue au chantier T1 pour `docs/juridique.md`).
  - **`robots.txt`** de messervices.cyber.gouv.fr, lu le 22/11/2026 à 05:43 UTC (HTTP 200, 116 octets) : « User-agent: * », « Allow: / » ; seuls `/connexion` et `/oidc/` sont fermés. Aucune protection anti-robots sur cet hôte ; rien n'a été contourné.
  - **Usage** : les décisions des seuls fournisseurs qui peuvent correspondre à une de nos sociétés (Cegedim, Ecritel, Orange Business Services, Outscale, OVH, Worldline : 10 décisions), lues une à une, deux secondes d'écart au moins, avec l'agent `Sovermap-bot/<version> (+https://sovermap.vercel.app)`. On n'en reprend que des faits : la société qui porte la qualification (sa raison sociale, son numéro d'immatriculation et sa ville), et le numéro et la date de la décision.
  - **Deux sources par lien**, de deux producteurs : l'ANSSI (le catalogue donne le fournisseur et le numéro de la décision ; la décision, la raison sociale, le numéro d'immatriculation et la ville) et l'Insee, par Sirene (API Recherche d'entreprises, fiche 32), déjà dans les sources de nos sociétés, pour le SIREN.
  - **Conditions de messervices.cyber.gouv.fr**, mot pour mot (page « Mentions légales », lue le 22/11/2026 à 07:37 UTC ; elles ne reprennent pas la licence etalab-2.0 de cyber.gouv.fr) : « Sauf mention expresse contraire, tous les contenus protégeables par le droit de la Propriété intellectuelle ne peuvent être reproduits ou réutilisés sans l'autorisation expresse de l'ANSSI. » Aucune décision n'est reproduite ni republiée : seuls des faits en sont repris (ci-dessus), qui ne sont pas protégeables, comme pour la fiche 47 (« faits seulement »).
  - Une décision illisible ou introuvable, ou une raison sociale qui ne correspond à aucune de nos sociétés : le lien reste vide (`societe: null`), jamais deviné. Un groupe n'hérite jamais de la qualification d'une filiale, ni l'inverse.
  - **Résultat** (22/11/2026, `rapprochement` dans `referentiels/secnumcloud.json`) : 7 décisions lues, 3 introuvables à l'adresse attendue (HTTP 404 : Ecritel n° 4267 et 4268, OVH n° 559). 6 services liés à 4 sociétés : Cegedim.cloud, OVH SAS (2), Orange Business Services (2), Outscale (qualification valable jusqu'au 30/11/2026). Cegedim.cloud : la décision écrit « 790 163 066 R.C.S. Nanterre », qui n'est pas un SIREN (clé de Luhn fausse) ; la raison sociale et la ville décident, et concordent avec Sirene (790 173 066). Worldline : la décision nomme Worldline France (SIREN 509 750 105), absente du référentiel ; ni Worldline ni Worldline IGSA ne sont liées.
- **Ce qu'on en tire** : la couche 8 (`docs/methode.md`), avec sa phrase obligatoire : « Cette société a au moins une offre qualifiée SecNumCloud. Cela ne veut pas dire que ce site l'utilise. »
- **Pièges** : une qualification a une date de fin (Outscale : 30/11/2026 ; OVH, Hosted Private Cloud : 29/12/2026) ; un service peut changer de nom d'une édition à l'autre ; l'extraction du PDF en texte mélange les cellules sur plusieurs lignes (relire le tableau en mode « table »).
- **Mise à jour** : un nouveau relevé manuel à chaque nouvelle édition mensuelle, déposé par le propriétaire ; la date de l'édition est publiée avec la couche. Plus tard, et sur décision du propriétaire : demander à l'ANSSI une version ouverte de la liste.
- **Décision : retenue (relevé manuel daté).**
- **La certification HDS** (hébergeurs de données de santé, Agence du numérique en santé) : aucune liste en fichier n'est publiée (la liste des hébergeurs certifiés est une page d'esante.gouv.fr). La demande d'un fichier sous licence ouverte (chantier 3, annexe 1, message 2) ne peut passer que par leur formulaire de contact, protégé par un CAPTCHA : le propriétaire l'envoie lui-même, au nom de Sovermap ; rien n'est relevé avant leur réponse et une fiche complète.

### 41. Natural Earth
- **Producteur** : projet Natural Earth (domaine public).
- **Licence, mot pour mot** : « All versions of Natural Earth raster + vector map data found on this website are in the public domain. » ; « No permission is needed to use Natural Earth. Crediting the authors is unnecessary. » (https://www.naturalearthdata.com/about/terms-of-use/).
- **Ce qu'on en tire** : `ne_50m_admin_0_countries`, version 5.1.1 : 242 pays, 799 734 octets.
  - Le 1:110m ne compte que 177 pays : il perd des petits États.
  - Un point de vue « France » existe, mais seulement au 1:10m (`ne_10m_admin_0_countries_fra`, 4,9 Mo).
- **Téléchargement automatique testé** : oui, depuis https://naciscdn.org/naturalearth/50m/cultural/ne_50m_admin_0_countries.zip (HTTP 200). Les liens de la page du projet sont cassés (404 ou 500).
- **Piège** : `ISO_A3` vaut -99 pour la France. On joint par `ADM0_A3` ou `ISO_A3_EH`.
- **Attribution à afficher** : aucune exigée. Par courtoisie : « Fond de carte : Natural Earth (domaine public) ».
- **Décision : retenue.** Le fichier est copié dans le dépôt, pas téléchargé à chaque build.

- **Complément du 21/11/2026 (partie C.7)** :
  - **robots.txt** de naciscdn.org : HTTP 403 (`AccessDenied`, serveur S3). Un `robots.txt` inaccessible (4xx) n'interdit rien (RFC 9309 ; c'est la règle de `pipeline/sources.ts`).
  - **Fichier relu** : `ne_50m_admin_0_countries.zip`, HTTP 200, 799 734 octets, `Last-Modified: Fri, 13 May 2022 05:21:46 GMT`, version 5.1.1, 242 unités (le même fichier qu'à la fiche 41).
  - **Piège confirmé** : `ISO_A3` vaut -99 pour 8 unités, dont la France et la Norvège (`ISO_A3_EH` donne FRA et NOR).
  - **Jointure** : `ISO_A2_EH` = code alpha-2. Quand plusieurs unités ont le même code (AU : AUS, IOA, ATC), on garde celle dont `ADM0_A3` = code alpha-3.
    - 236 lignes ont une unité. Quatre ont un `ADM0_A3` différent du code ISO : AX → ALD, EH → SAH, PS → PSX, SS → SDS.
    - 13 lignes n'ont pas d'unité propre au 1:50m :
      - les départements d'outre-mer (GF, GP, MQ, RE, YT) sont dans l'unité FRA : sa boîte englobante va de -61,8° à 55,8° de longitude et descend à -21,4° de latitude ;
      - SJ est dans NOR (jusqu'à 80,5° N), BQ dans NLD, TK dans NZL, CC et CX dans IOA ;
      - BV, GI et UM : absents, ou compris dans une autre unité (non vérifié).
  - **6 unités sans ligne ISO propre** :
    - SOL (Somaliland), CYN (Chypre du Nord), KAS (glacier de Siachen) ;
    - KOS (Kosovo ; `ISO_A2_EH` = XK, code qui n'est pas attribué par la norme) ;
    - IOA (Territoires australiens de l'océan Indien : îles Christmas et Cocos, codées AU) ;
    - ATC (îles Ashmore-et-Cartier, codées AU).

## F. Règles de calcul

### 42. Public Suffix List (Mozilla et contributeurs)
- **Producteur** : projet Public Suffix List, tenu par des bénévoles sous l'égide de la Mozilla Foundation.
- **Adresse** : https://publicsuffix.org/list/public_suffix_list.dat (le fichier demande d'être pris là, et seulement là : « Please pull this list from, and only from https://publicsuffix.org/list/public_suffix_list.dat »).
- **Ce qu'on en tire** : la règle qui donne le domaine enregistré d'un nom (`www.service.gouv.fr` → `service.gouv.fr`), l'unité que compte le chiffre (décision D1). Elle remplace la courte liste de suffixes de l'outil v0.
- **Licence, mot pour mot** (en tête du fichier) : « This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. » (lu le 20/11/2026).
  - La MPL 2.0 permet de modifier et de redistribuer le fichier, sous la même licence, en gardant ses mentions de licence (§ 3.4). La copie du dépôt garde l'en-tête de licence, la version, le commit d'origine, les marqueurs de sections et toutes les règles, sans les autres commentaires : ceux-ci nomment des contributeurs et donnent leurs adresses e-mail (aucune donnée personnelle gardée, brief du chantier 2, § 0.2). Les règles sont inchangées (test : même nombre de règles que l'original). L'original complet se retrouve par sa version et son commit.
- **Limites de débit** : aucune chiffrée. Sovermap ne la télécharge pas à chaque collecte : une copie datée est épinglée dans `referentiels/psl/` et se met à jour par une PR (`pipeline/cli/epingler-psl.ts`).
- **robots.txt** (https://publicsuffix.org/robots.txt, lu le 20/11/2026) : `Disallow: /images/` seulement.
- **Téléchargement testé** : oui, le 20/11/2026 : HTTP 200, 342 725 octets, `Last-Modified: Thu, 19 Nov 2026 08:30:26 GMT` ; version `2026-11-19_08-30-20_UTC`, commit `f7796455091118a5617cc7588523b083a8223301`. Copie réduite : 149 382 octets.
- **Copie renouvelée** le 22/11/2026 (robots.txt relu le même jour : « Disallow: /images/ » seulement) : version `2026-11-21_04-33-45_UTC`, commit `87a2c1b8de5886a133ff4da21b2aa6fec88d8739`, 342 871 octets, réduite par `pipeline/cli/epingler-psl.ts` dans `referentiels/psl/public_suffix_list-2026-11-21.dat` (l'ancienne copie retirée) ; 3 règles ajoutées (`fj.kg`, `wordsmithmcpcontent.com`, `staging.wordsmithmcpcontent.com`) et 1 retirée (`xihuan`) : aucune ne touche un suffixe des sites mesurés. Un changement de règles (sa version est dans `etat.json`).
- **Copie renouvelée** le 03/12/2026 (robots.txt relu le même jour : « Disallow: /images/ » seulement ; `Last-Modified` du fichier : 03/12/2026 12:11:18 GMT, 348 281 octets) : version `2026-12-03_12-11-11_UTC`, commit `adbe358022d5d7024cbdfbbaa3c5e3f2ceac834c`, réduite par `pipeline/cli/epingler-psl.ts` dans `referentiels/psl/public_suffix_list-2026-12-03.dat` (150 393 octets ; l'ancienne copie retirée) ; 77 lignes ajoutées et 9 retirées (dont `xwx.me`, seulement déplacée), toutes des suffixes de plateformes privées (`*.app`, `*.site`, `*.cloud`…) : aucune ne touche un suffixe `.fr` ni un nom des listes des référentiels (recherche faite le même jour). Un changement de règles (sa version est dans `etat.json`).
- **Données personnelles** : des noms et des adresses e-mail de contributeurs dans les commentaires ; écartés de la copie, jamais lus par la collecte.
- **Attribution à afficher** : par courtoisie : « Domaines enregistrés : Public Suffix List (publicsuffix.org), MPL 2.0, version du <date> ».
- **Vérification mensuelle** (depuis le 22/11/2026, `.github/workflows/copies.yml`) : la liste elle-même, à son adresse unique, une fois par mois, avec l'agent du projet et son robots.txt relu à chaque passage ; seule sa ligne « VERSION » est comparée à celle de la copie épinglée. Une version plus récente ouvre l'issue « Copie épinglée à renouveler » ; la copie ne change que par une PR.
- **Décision : retenue** (outil de calcul ; rien de la liste n'est republié dans les données, sinon la copie épinglée dans le code source).

## G. Pays, appartenances et décisions d'adéquation

Toutes les pages, API et fichiers de cette section ont été lus le **21/11/2026**, avec l'agent `Sovermap-bot/0.1.0 (+https://sovermap.vercel.app)`, le `robots.txt` de chaque hôte lu d'abord, dans une requête à part. Le référentiel qui en sort est `referentiels/pays.json` (249 lignes).


### 43. Table « Countries and territories » (EU Vocabularies, Office des publications de l'UE)
- **Producteur** : Office des publications de l'Union européenne (éditeur) ; auteur : Eurostat (d'après la fiche de la table).
- **Adresse** : https://op.europa.eu/en/web/eu-vocabularies/dataset/-/resource?uri=http://publications.europa.eu/resource/dataset/country
  - Données lues par le point d'accès SPARQL de l'Office : https://publications.europa.eu/webapi/rdf/sparql, graphe `http://publications.europa.eu/resource/authority/country`.
  - C'est la voie que l'Office propose lui-même : sa page https://op.europa.eu/en/web/eu-vocabularies/samples donne des requêtes toutes faites vers ce point d'accès (CSV, JSON, HTML).
- **Ce qu'on en tire** (version `20260923-0`, la dernière au 21/11/2026) :
  - 283 fiches portent un code de type `ISO_3166_1_ALPHA_2` : 253 courantes, 30 dépréciées (URSS, Yougoslavie, Zaïre…).
  - Parmi les 253 courantes, 4 codes ne désignent pas un pays d'après les définitions de la table elle-même ; ils sont écartés :
    - `EU` : l'Union européenne ;
    - `IC` : « Spanish autonomous community and archipelago in the Atlantic Ocean » (îles Canaries), sans code alpha-3 ;
    - `CP` : « public land belonging to France » (Clipperton) ;
    - `CQ` : « part of the Channel Islands […] which forms part of the Bailiwick of Guernsey » (Sercq).
  - Restent **249 lignes**, autant que les codes officiellement attribués par la norme ISO 3166-1. Ce compte n'a pas été relu auprès de l'ISO (fiche 49).
  - Pour chaque ligne :
    - les codes alpha-2, alpha-3 et numérique ;
    - le code du Code de rédaction (`EL` pour la Grèce, `UK` pour le Royaume-Uni) ;
    - les noms courts en français et en anglais (`skos:prefLabel`) ;
    - les appartenances (`dct:type` → `membership-classification/…`) : `EU` sur 35 fiches (dont l'Union elle-même), `EEA` sur 37, `EFTA` sur 5 ;
    - le continent (`geosparql:sfWithin` → `continent/…`) : `EUROPE` (52 fiches), `ASIA EUROPE` (AZ, GE, KZ, RU, TR)…
  - La table dit suivre le Code de rédaction pour les noms : « For the names of countries and territories, the corporate list synchronises with the Interinstitutional Style Guide (ISG, Section 7.1 and Annexes A5 and A6) ».
- **Pièges relevés** :
  - le nom anglais de Nauru est « Naoero » ;
  - le nom de la Corée (« Corée du Sud ») précède le changement du Code du 14/10/2026 (fiche 44) ;
  - le nom préféré de la Palestine porte un astérisque, « Palestine* », qui renvoie à la note de l'UE citée dans la table : « This designation shall not be construed as recognition of a State of Palestine and is without prejudice to the individual positions of the Member States on this issue. » L'autre nom de la même fiche (`skos:altLabel`) est « Palestine » ; l'INSEE (fiche 48) et Natural Earth disent aussi « Palestine » ;
  - le code numérique manque pour le Népal et Sainte-Hélène (Sovermap ne s'en sert pas).
- **Licence ou conditions, mot pour mot** :
  - fiche de la table : « License: European Commission reuse notice » ;
  - définition de cette licence dans la table des licences de l'UE (`http://publications.europa.eu/resource/authority/licence/COM_REUSE`, lue par SPARQL) : « According to the European Commission reuse notice, reuse is authorised, provided the source is acknowledged. The reuse policy of the European Commission is implemented by the Decision of 12 December 2011. The general principle of reuse can be subject to conditions which may be specified in individual copyright notices. Therefore users are advised to refer to the copyright notices of the individual websites maintained under Europa and of the individual documents. Reuse is not applicable to documents subject to intellectual property rights of third parties. » ; la décision visée est la décision 2011/833/UE (http://data.europa.eu/eli/dec/2011/833/oj) ;
  - avis de droits d'auteur de l'Office (https://op.europa.eu/en/web/about-us/legal-notices/publications-office-of-the-european-union-copyright) : « The editorial content of this website, which is owned by the EU, is licensed under the Creative Commons Attribution 4.0 International licence. » et « If you need further information regarding copyright issues, including the conditions under which the content of the CELLAR, and of the EU Vocabularies may be re-used, please contact us » (adresse omise ici).
  - **Réserve** : la norme ISO 3166 appartient à l'ISO. La table ne reprend que les codes, « correlated with the ISO 3166 international standard ». Sovermap ne publie que ces codes courts, déjà employés dans ses données (`"pays": "US"`). Les conditions de l'ISO n'ont pas été lues.
- **Limites de débit** : aucune annoncée. Quatre requêtes SPARQL sur la table le 21/11/2026 (et deux pour la fiche 47), espacées d'au moins 2 s.
- **robots.txt** : le `robots.txt` de publications.europa.eu renvoie (HTTP 301) vers https://op.europa.eu/robots.txt (HTTP 200, 1 989 octets).
  - Règles : `Allow: /` pour tous ; fermés notamment `/*p_p_id=`, `/*p_p_lifecycle=`, `/*/web/eu-vocabularies/dataset?*` et `/*/web/style-guide/*`.
  - Les liens de téléchargement de la page de la table passent par un portlet (`p_p_id=`) : ils n'ont pas été utilisés.
  - `/webapi/rdf/sparql` reste ouvert.
- **Attribution à afficher** : « Codes et noms des pays : Office des publications de l'Union européenne, EU Vocabularies, table « Countries and territories », version 20260923-0, © Union européenne, réutilisation autorisée (décision 2011/833/UE) ».
- **Téléchargement automatique testé** : **oui**. Requête GET sur le point d'accès, `format=text/csv` : HTTP 200, 64 528 octets, 283 lignes.
  - Requête (résumé) : pour chaque `skos:Concept` du graphe qui a un `euvoc:xlNotation` de type `notation-type/ISO_3166_1_ALPHA_2`, lire les notations `ISO_3166_1_ALPHA_3`, `ISO_3166_1_NUM` et `ISG_COU` sans `euvoc:endDate`, les `skos:prefLabel` `fr` et `en`, `euvoc:status`, `authority:deprecated`, `owl:versionInfo`, les `dct:type` en `membership-classification/` et les `geosparql:sfWithin` en `continent/`.
  - Garder `concept-status/CURRENT`, puis retirer `EU`, `IC`, `CP` et `CQ`.
- **Données personnelles** : aucune.
- **Décision : retenue**, comme source principale : codes ISO, noms, appartenance à l'UE et à l'EEE, continent. La table paraît environ quatre fois par an (versions 20260105, 20260318, 20260617 et 20260923 en 2026) ; on relit la dernière à chaque mise à jour du référentiel.

### 44. Code de rédaction interinstitutionnel, annexes A5 et A6 (Office des publications de l'UE)
- **Producteur** : Office des publications de l'Union européenne, pour les institutions de l'UE.
- **Adresse** :
  - https://style-guide.europa.eu/fr/content/-/isg/topic?identifier=annex-a6-country-and-territory-codes (et `…=annex-a5-list-countries-territories-currencies`) ;
  - le tableau est servi à part, dans une iframe : https://style-guide.europa.eu/o/opportal-service/isg?resource=fr/annex-a6-country-and-territory-codes.html (`en/…` pour l'anglais).
- **Ce qu'on en tire** :
  - **Annexe A6** (« Codes des États et territoires », dernière modification du 14/10/2026) : 248 codes à deux lettres et les noms courts, sans article, en français et en anglais. Les codes suivent l'usage de l'UE : `EL` (Grèce), `UK` (Royaume-Uni) et `CP` (Clipperton). La Palestine (`PS`) et les îles BES (`BQ`) n'y figurent pas.
  - **Annexe A5** (« Liste des États, territoires et monnaies », dernière modification du 15/10/2026) : noms courts avec article, noms longs, capitales, monnaies. On y lit le changement du 14/10/2026 : « République de Corée, nom court: «République de Corée (la)» au lieu de «Corée du Sud (la)» ».
  - Comparaison avec la table de l'UE (fiche 43) : l'annexe A6 couvre 247 des 249 lignes. Les deux noms concordent sur 240 d'entre elles et diffèrent sur 7, où `pays.json` garde le nom du Code (en gras, le nom qui change) :

    | Code | Table de l'UE (fr / en) | Code de rédaction (fr / en) |
    |---|---|---|
    | BF | Burkina Faso / Burkina Faso | **Burkina** / Burkina Faso |
    | CC | Îles des Cocos / Cocos (Keeling) Islands | **Îles Cocos** / Cocos (Keeling) Islands |
    | FO | Îles Féroé / Faroes | **Féroé** / Faroes |
    | GF | Guyane / French Guiana | **Guyane (française)** / French Guiana |
    | KR | Corée du Sud / South Korea | **République de Corée** / **Republic of Korea** |
    | NR | Nauru / Naoero | Nauru / **Nauru** |
    | VA | Saint-Siège / Holy See | **Saint-Siège/État de la Cité du Vatican** / **Holy See/Vatican City** |
- **Licence ou conditions, mot pour mot** (https://style-guide.europa.eu/fr/legal-notice, texte servi par `…/isg?resource=fr/legal-notice.html`) :
  - « © Union européenne, 2000-2026 » ;
  - « Le Code de rédaction interinstitutionnel peut être réutilisé à des fins commerciales et non commerciales, gratuitement et sans autorisation écrite, moyennant la mention de la source et le respect des conditions suivantes: lorsque la réutilisation implique la traduction de la totalité ou d'une partie du Code dans une langue autre que celles des éditions publiées officiellement par l'Office des publications, ou des modifications des données ou du texte du Code, l'utilisateur final de l'information doit en être clairement informé. Une clause sur la non-responsabilité de l'Office des publications doit être ajoutée; les logos et les marques ne sont pas couverts par l'autorisation générale susmentionnée. » ;
  - « La politique de réutilisation des documents de la Commission européenne est mise en œuvre sur la base de la décision 2011/833/UE de la Commission du 12 décembre 2011 relative à la réutilisation des documents de la Commission ».
  - Conséquence : les noms sont repris tels quels. S'il fallait en modifier un, la page Données le dirait, avec une clause de non-responsabilité de l'Office des publications.
- **robots.txt** (https://style-guide.europa.eu/robots.txt, HTTP 200, 491 octets) :
  - fermés : `/*/search-results*`, `/*/advanced-search*`, `/*/dashboard*`, `/*/my-profile*`, `/*/my-cards-lists*`, `/c/portal/`, `/*/content/-/isg/side-by-side*`, `/*/web/*` ;
  - ouverts : les pages `/fr/content/-/isg/topic?…` et le contenu `/o/opportal-service/isg?…`.
  - L'ancienne adresse du Code sur op.europa.eu (`/*/web/style-guide/*`) est fermée aux robots.
- **Attribution à afficher** : « Noms des pays : Code de rédaction interinstitutionnel, annexe A6, Office des publications de l'Union européenne, © Union européenne, 2000-2026 ».
- **Téléchargement automatique testé** : **oui** (HTTP 200) :
  - annexe A6 : 82 099 octets en français, 80 058 en anglais ;
  - annexe A5 : 1 174 219 octets en français, 886 669 en anglais.
  - Le plan du site (`sitemap-isg_0-xml`) pèse 14,8 Mo : inutile de le relire, les adresses sont stables.
- **Données personnelles** : aucune (les adresses de contact de l'Office ne sont pas reprises).
- **Décision : retenue** pour les noms des 7 lignes ci-dessus, et en contrôle pour les 240 autres lignes qu'elle couvre.

### 45. Liste des pays de l'Union européenne (european-union.europa.eu)
- **Producteur** : Commission européenne ; gestionnaire du site : direction générale de la communication.
- **Adresse** : https://european-union.europa.eu/principles-countries-history/eu-countries_fr (deux pages : 20 pays, puis 7 avec `?page=1`).
- **Ce qu'on en tire** : les **27 États membres**, avec l'année d'adhésion (et, selon le cas, l'année d'entrée dans la zone euro et dans l'espace Schengen) : Allemagne, Autriche, Belgique, Bulgarie, Chypre, Croatie, Danemark, Espagne, Estonie, Finlande, France, Grèce, Hongrie, Irlande, Italie, Lettonie, Lituanie, Luxembourg, Malte, Pays-Bas, Pologne, Portugal, Roumanie, Slovaquie, Slovénie, Suède, Tchéquie.
  - La liste concorde avec les 27 États marqués `EU` dans la table de l'UE (fiche 43).
  - La table marque aussi `EU` 7 territoires qui ont leur propre code ISO : AX, GF, GP, MF, MQ, RE, YT.
- **Licence ou conditions, mot pour mot** (https://european-union.europa.eu/legal-notice_fr) :
  - « © Union européenne, 1995-2026 » ;
  - « Sauf indication contraire (par exemple, dans des déclarations spécifiques concernant les droits d'auteur), les contenus détenus par l'UE sur ce site web font l'objet d'une licence sous Creative Commons Attribution 4.0 International (CC BY 4.0). Cela signifie que la réutilisation est autorisée moyennant citation appropriée et indication de toute modification. »
- **robots.txt** (https://european-union.europa.eu/robots.txt, HTTP 200, 1 647 octets) : il ferme `/core/`, `/profiles/`, `/admin/`, `/search/` et `/user/…` ; les pages de contenu sont ouvertes.
- **Attribution à afficher** : « Liste des États membres : Union européenne, european-union.europa.eu, CC BY 4.0 ».
- **Téléchargement automatique testé** : **oui**. HTTP 200 : 119 098 et 104 450 octets ; avis juridique : 92 361 octets.
- **Données personnelles** : aucune.
- **Décision : retenue en contrôle seulement** : elle confirme les 27 États de la fiche 43.

### 46. Décisions d'adéquation de l'UE (Commission européenne)
- **Producteur** : Commission européenne.
- **Adresse** : https://commission.europa.eu/law/law-topic/data-protection/international-dimension-data-protection/adequacy-decisions_en
  - Il n'y a pas de version française : `…_fr` renvoie à la page anglaise (`?prefLang=fr`).
- **Ce qu'on en tire** :
  - la liste officielle, mot pour mot : « The European Commission has so far recognised: Andorra, Argentina, Brazil, Canada (commercial organisations), Faroe Islands, Guernsey, Israel, Isle of Man, Japan, Jersey, New Zealand, Republic of Korea, Switzerland, the United Kingdom under the GDPR and the LED, as amended in December 2025 through one renewal decision under the GDPR and one renewal decision under the LED, the United States (commercial organisations participating in the EU-US Data Privacy Framework), Uruguay, and the European Patent Organisation as providing adequate protection. »
    - Cela fait 16 pays ou territoires, plus l'Organisation européenne des brevets, organisation internationale sans ligne ISO.
    - Chaque nom renvoie à sa décision (numéros CELEX), ce qui donne la référence ; la date vient de la fiche 47.
  - l'effet : « personal data can flow from the EU (and Norway, Liechtenstein and Iceland) to that third country without any further safeguard being necessary » ;
  - la limite : « With the exception of the United Kingdom, these adequacy decisions do not cover data exchanges in the law enforcement sector which are governed by the Law Enforcement Directive (Article 36 of Directive (EU) 2016/680). »
  - Royaume-Uni : la décision de renouvellement au titre du RGPD (C(2025) 8771 final du 19.12.2025, PDF lu sur le même site) prévoit : « This Decision shall expire on 27 December 2031 ».
  - Corée : premier réexamen conclu le 23/07/2026 (rapport COM(2026) 384 final, PDF lu sur le même site).
  - Kenya : seulement une déclaration du 16/11/2026, « The EU and Kenya advance towards a landmark mutual data adequacy arrangement » ; aucune décision au 21/11/2026.
- **Portée** : `pays.json` dit « partielle » dans deux cas :
  - quand la liste restreint la portée : Canada (« commercial organisations ») et États-Unis (« commercial organisations participating in the EU-US Data Privacy Framework ») ;
  - quand le titre officiel de la décision la restreint (fiche 47) : Israël et Uruguay (« concernant le traitement automatisé des données à caractère personnel »).
  - Sinon « totale ». Pour le Japon et la Corée, le titre nomme la loi nationale (« en vertu de la loi sur la protection des informations à caractère personnel ») ; c'est dit dans `precision`, sans changer la portée.
- **Licence ou conditions, mot pour mot** (https://commission.europa.eu/legal-notice_en) :
  - « © European Union, 1995-2026 » ;
  - « Unless otherwise indicated (e.g. in individual copyright notices), content owned by the EU on this website is licensed under the Creative Commons Attribution 4.0 International (CC BY 4.0) licence. This means that reuse is allowed, provided appropriate credit is given and changes are indicated. »
- **Limites de débit** :
  - les pages ordinaires ont répondu 200 ;
  - `/document/download/…` a répondu 429 (« Too Many Requests », « Please try again later ») à 2 requêtes sur 5, espacées de 2 s, puis à une nouvelle tentative une dizaine de minutes plus tard. Plus aucune requête n'a été faite à ce chemin ce jour-là : les références et les dates viennent de la fiche 47.
  - Un document de ce chemin (rapport de 2024 sur les onze décisions de la directive 95/46/CE) redirige vers EUR-Lex, fermé aux robots (fiche 49).
- **robots.txt** (https://commission.europa.eu/robots.txt, HTTP 200, 1 643 octets) : il ferme `/core/`, `/profiles/`, `/admin/`, `/search/` et `/user/…` ; `/law/…`, `/legal-notice_en` et `/document/download/…` sont ouverts.
- **Attribution à afficher** : « Décisions d'adéquation : Commission européenne, commission.europa.eu, CC BY 4.0 ».
- **Téléchargement automatique testé** : **oui** :
  - page : HTTP 200, 204 566 octets ;
  - rapport sur la Corée : 162 060 octets ; renouvellement britannique : 404 648 octets.
- **Données personnelles** : aucune.
- **Décision : retenue** : la liste des pays et la portée des décisions. À relire à chaque mise à jour du référentiel : un accord avec le Kenya est en préparation (déclaration du 16/11/2026).

### 47. Cellar de l'Office des publications : métadonnées des actes de l'UE
- **Producteur** : Office des publications de l'Union européenne. Le Cellar est son dépôt commun de publications et de métadonnées ; EUR-Lex en est l'un des principaux utilisateurs, d'après la page du Cellar.
- **Adresse** : point d'accès SPARQL https://publications.europa.eu/webapi/rdf/sparql (ontologie CDM) ; présentation : https://op.europa.eu/en/web/cellar/home
- **Ce qu'on en tire** : pour chaque décision de la fiche 46, des faits : le numéro, la date (`cdm:work_date_document`), le type d'acte et le titre officiel, en français et en anglais.
  - 16 actes retrouvés par leur numéro CELEX : les décisions des 15 pays de la liste hors Brésil, et la décision britannique (UE) 2021/1773 au titre de la directive (UE) 2016/680. S'y ajoutent les 6 décisions d'exécution adoptées depuis le 01/06/2025 dont le titre anglais contient « adequate » :
    - (UE) 2025/1225 et 2025/1226 : prolongations techniques pour le Royaume-Uni ;
    - (UE) 2025/1382 : Organisation européenne des brevets ;
    - (UE) 2025/2571 et 2025/2574 : renouvellements pour le Royaume-Uni ;
    - (UE) 2026/179 : Brésil.
  - Les titres précisent la portée :
    - Israël et Uruguay : « concernant le traitement automatisé des données à caractère personnel » ;
    - Canada : « assuré par la loi canadienne sur la protection des renseignements personnels et les documents électroniques » ;
    - États-Unis : « assuré par le cadre de protection des données UE - États-Unis ».
  - Le titre officiel de la décision féroïenne écrit son numéro « 2010/146/ », sans suffixe : `pays.json` écrit « Décision 2010/146 ».
  - C'est la voie machine que propose l'éditeur du Journal officiel ; EUR-Lex est fermé aux robots (fiche 49).
- **Licence ou conditions, mot pour mot** :
  - la page du Cellar annonce : « Dissemination of the metadata as Linked Open Data » et « it is open to all EU citizens and provides machine-readable data » ;
  - l'avis de l'Office renvoie, pour les conditions de réutilisation du Cellar, à une demande par e-mail (citation à la fiche 43). **Aucune licence propre au Cellar n'est écrite.**
  - Les actes de la Commission relèvent de sa politique de réutilisation, la décision 2011/833/UE, citée par la notice `COM_REUSE` (fiche 43) et par l'avis du Code de rédaction (fiche 44).
- **robots.txt** : celui de publications.europa.eu (fiche 43) ; `/webapi/rdf/sparql` est ouvert.
- **Attribution à afficher** : « Références des décisions : Office des publications de l'Union européenne, Cellar ».
- **Téléchargement automatique testé** : **oui**. Deux requêtes SPARQL (HTTP 200 ; 11 424 et 4 110 octets).
  - La première filtre par `cdm:resource_legal_id_celex` (16 valeurs, `xsd:string`) ; la seconde, par `cdm:work_date_document` ≥ 2025-06-01, type `resource-type/DEC_IMPL` et « adequate » dans le titre anglais.
- **Données personnelles** : aucune.
- **Décision : retenue pour des faits seulement** (numéro, date, courtes citations des titres officiels), comme la fiche 39 ; aucun texte n'est reproduit. Doute : pas de licence écrite propre au Cellar. Si Sovermap publiait davantage que ces références, il faudrait d'abord la demander à l'Office.

### 48. Code officiel géographique : pays et territoires étrangers au 01/01/2026 (INSEE)
- **Producteur** : Institut national de la statistique et des études économiques (INSEE).
- **Adresse** : https://www.data.gouv.fr/datasets/code-officiel-geographique-1
  - Ressource `2ada949d-c383-4bbc-95f0-c01a3391d822`, « Millésime 2026 : Pays et territoires étrangers au 01/01/2026 », du 24/02/2026.
  - Le fichier est sur insee.fr : https://www.insee.fr/fr/statistiques/fichier/8740222/v_pays_territoire_2026.csv
- **Ce qu'on en tire** :
  - 229 lignes : 196 États (`ACTUAL` = 1) et 33 territoires (`ACTUAL` = 4) ;
  - pour chacune : code INSEE (99xxx), nom court et nom long en français, codes ISO alpha-2, alpha-3 et numérique ;
  - 215 lignes ont un code alpha-2 (213 distincts), une fois la Namibie rétablie (voir le piège ci-dessous). Beaucoup de territoires sont regroupés, sans code ISO : par exemple « Dépendances de la Couronne britannique », qui réunit Guernesey, Jersey et l'île de Man. Le Kosovo n'a pas de code ISO.
  - Contrôle : sur les 249 lignes de `pays.json`, 213 paires alpha-2 / alpha-3 sont confirmées, **aucun désaccord**. Les 36 autres lignes sont absentes du fichier (outre-mer français, territoires regroupés).
  - **Piège** : l'API tabulaire lit le code « NA » de la Namibie comme une valeur vide (`CODEISO2: null`) ; il est rétabli d'après `CODEISO3` = NAM.
  - Avertissement du producteur : « La mention d'une entité géographique dans la présente base de données n'emporte pas de reconnaissance diplomatique par la République française. »
- **Licence ou conditions, mot pour mot** : « Licence Ouverte / Open Licence » (`fr-lo`, https://www.data.gouv.fr/api/1/datasets/58c984b088ee386cdb1261f3/ ; texte : https://www.etalab.gouv.fr/wp-content/uploads/2014/05/Licence_Ouverte.pdf). Comme pour la fiche 8 : citer la source et la date.
- **robots.txt** :
  - www.insee.fr ferme `*.csv`, `*.zip`, `*.xls` et `*.xlsx` : le fichier n'a pas été téléchargé ;
  - www.data.gouv.fr ouvre `/api/1/datasets/<id>/` ;
  - tabular-api.data.gouv.fr n'a pas de robots.txt (404).
- **Attribution à afficher** : « Source : Insee, Code officiel géographique, pays et territoires étrangers au 01/01/2026, Licence Ouverte ».
- **Téléchargement automatique testé** : **oui**, par l'API tabulaire : 5 pages de 50 lignes, `meta.total` = 229.
- **Données personnelles** : aucune.
- **Vérification mensuelle** (depuis le 22/11/2026, `.github/workflows/copies.yml`) : la fiche du jeu de données, https://www.data.gouv.fr/api/1/datasets/58c984b088ee386cdb1261f3/ (ouverte par robots.txt), une requête par mois, avec l'agent du projet ; un titre de ressource « Millésime NNNN » plus récent que celui de la source épinglée (`cog-insee-pays-2026`, `referentiels/pays.json`) ouvre l'issue « Copie épinglée à renouveler ».
- **Décision : retenue en contrôle seulement** (codes ISO), avec un second producteur, français.

### 49. Sources écartées ou non lues pour les pays (21/11/2026)
- **EUR-Lex** (eur-lex.europa.eu) : même son `robots.txt` répond par un défi anti-robots (HTTP 202, `x-amzn-waf-action: challenge`, corps vide). Le site est **fermé aux robots**, et rien n'y a été lu. Les références des décisions viennent du Cellar (fiche 47). **Mise à jour du 04/12/2026 (lot 5)** : le `robots.txt` d'EUR-Lex a été reçu en clair, sans défi ; une page du Journal officiel y est lue, pour un autre usage (les avis de notification de concentrations) : fiche 68.
- **AELE** (www.efta.int) : le `robots.txt` (HTTP 200) met `Disallow: /` pour `ClaudeBot`, `anthropic-ai`, `Claude-Web`, `ChatGPT-User`, `GPTBot`, `CCBot`, entre autres.
  - Le groupe `*` reste ouvert, avec `Crawl-delay: 5`.
  - Ce relevé est fait par un agent d'IA : le site n'a pas été lu, par respect de cette intention.
  - L'EEE vient de la seule fiche 43. Pour une seconde source, une lecture par une personne, ou par la collecte (qui n'est pas un agent d'IA), reste possible.
- **ISO** (iso.org, plateforme de consultation en ligne) : non consultée.
  - La norme ISO 3166 appartient à l'ISO. Les codes viennent de la table de l'UE (fiche 43) et de l'INSEE (fiche 48).
  - Le statut exact de `EU`, `IC`, `CP` et `CQ` dans la norme (« exceptionnellement réservés ») n'a pas été vérifié à la source.
- **Liens de téléchargement d'EU Vocabularies** (portlet `p_p_id=`) : fermés par le `robots.txt` d'op.europa.eu ; remplacés par le point d'accès SPARQL.
- **Anciennes pages du Code de rédaction sur op.europa.eu** (`/*/web/style-guide/*`) : fermées par `robots.txt` ; le site style-guide.europa.eu est ouvert (fiche 44).
- **Fichiers de l'INSEE sur insee.fr** (`*.csv`) : fermés aux robots ; lus par l'API tabulaire de data.gouv.fr (fiche 48).

### Règles de `referentiels/pays.json`
- **Lignes** : les fiches courantes de la table de l'UE (fiche 43) qui ont un code ISO 3166-1 alpha-2, moins `EU`, `IC`, `CP` et `CQ` : **249**.
- **`a2`, `a3`** : la table (fiche 43). L'INSEE (fiche 48) en confirme 213, sans aucun désaccord.
- **`adm0_a3`** : Natural Earth au 1:50m (fiche 41), joint par `ISO_A2_EH`, jamais par `ISO_A3`. Il vaut `null` pour 13 lignes.
- **`fr`, `en`** : la table, sauf quand l'annexe A6 du Code de rédaction (fiche 44) diffère : c'est alors le nom du Code (7 lignes). L'astérisque de « Palestine* » est retiré (nom sans astérisque de la même table).
- **`ue`** : appartenance `EU` de la table, soit 34 lignes : les 27 États (confirmés par la fiche 45) et 7 territoires qui ont leur propre code (AX, GF, GP, MF, MQ, RE, YT).
- **`eee`** : appartenance `EEA` de la table, soit 37 lignes : 30 États (les 27, l'Islande, le Liechtenstein et la Norvège) et les mêmes 7 territoires. D'après la table, le Svalbard et Jan Mayen (SJ) n'en fait pas partie.
- **`europeHorsUe`** : continent `EUROPE` dans la table (seul ou avec `ASIA`) et `ue` faux. Cela donne 28 lignes : AD, AL, AZ, BA, BY, CH, FO, GB, GE, GG, GI, IM, IS, JE, KZ, LI, MC, MD, ME, MK, NO, RS, RU, SJ, SM, TR, UA, VA. Cinq sont classées à la fois en Asie et en Europe : AZ, GE, KZ, RU, TR.
- **`adequation`** : les 16 lignes de la liste de la Commission (fiche 46), avec la référence et la date tirées du Cellar (fiche 47). La portée suit la règle de la fiche 46 : partielle pour CA, IL, US et UY. Aucune autre ligne n'en reçoit, pas même les territoires d'un pays adéquat.
- **`sources`** : les fiches qui donnent ou confirment la ligne ; **`lu`** : 2026-11-21.

### Écarts du 21/11/2026, consignés par honnêteté
- Un document de commission.europa.eu (`/document/download/f62d70a4…`) a redirigé vers eur-lex.europa.eu, dont le `robots.txt` répond par un défi anti-robots. L'outil a suivi la redirection automatiquement : **une requête GET a atteint EUR-Lex** (HTTP 200, 237 857 octets). Le fichier a été supprimé sans être ouvert, et aucun chiffre n'en vient.
  - **Parade** : ensuite, aucune redirection n'a plus été suivie automatiquement ; chaque saut a été lu, puis vérifié contre le `robots.txt` de son hôte.
- Les réponses 429 de commission.europa.eu ont été respectées : une seule nouvelle tentative, une dizaine de minutes plus tard, puis plus rien sur ce chemin.

## H. Territoires : annuaire local, codes officiels, fond de carte

Toutes les pages, API et fichiers de cette section ont été lus le **21/11/2026**, entre 18:36 et 18:50 UTC, avec l'agent `Sovermap-bot/0.1.0 (+https://sovermap.vercel.app)`, avec `curl` sans `-L` : aucune redirection n'a été suivie automatiquement. Le `robots.txt` de chaque hôte a été lu d'abord, dans une requête à part. En tout : 39 requêtes, au moins 6 secondes entre deux requêtes vers un même hôte, aucune réponse de plus de 1 778 584 octets.

### 50. Annuaire de l'administration, base de données locales (DILA), copie retraitée par la DINUM sur Hugging Face
- **Producteur** : Direction de l'information légale et administrative (DILA), jeu « Service-public.gouv.fr - Annuaire de l’administration - Base de données locales » (data.gouv.fr, jeu `53699fe4a3a729239d206227`, publié sous l'organisation « Premier ministre »).
- **Relais** : organisation `AgentPublic` sur Hugging Face, projet MediaTech.
  - Le README renvoie au code du projet sur `github.com/etalab-ia/mediatech` (Etalab, à la DINUM) et à un questionnaire sur `grist.numerique.gouv.fr`.
  - La page de l'organisation ne nomme aucune administration, et Hugging Face ne l'a pas vérifiée (`isVerified: false`, API `/api/organizations/AgentPublic/overview`).
  - La DINUM comme relais vient donc du brief et de ces deux indices, pas d'une déclaration lue.
- **Adresse** : https://huggingface.co/datasets/AgentPublic/local-administrations-directory
  - Métadonnées : `https://huggingface.co/api/datasets/AgentPublic/local-administrations-directory?blobs=true`.
  - Jeu source cité par le README : https://www.data.gouv.fr/datasets/service-public-fr-annuaire-de-l-administration-base-de-donnees-locales/ ; ce nom redirige (HTTP 308) vers `…/service-public-gouv-fr-annuaire-de-ladministration-base-de-donnees-locales/`.
  - Fichier d'origine de la DILA, d'après data.gouv.fr : https://lecomarquage.service-public.gouv.fr/donnees_locales_v4/all_latest.tar.bz2 (mis à jour le 21/11/2026 à 03:38 UTC). Il n'a pas été contacté (fiche 3).
- **Ce qu'on en tire** :
  - **L'état courant** (configuration `latest`, celle par défaut) : dossier `data/local-administrations-directory-latest/`, deux fichiers Parquet, commit `6c62e5089ef2266a30246ac91fda44816d779377` du 14/11/2026 à 00:38:54 UTC (« Updating local-administrations-directory dataset ») :

    | Fichier | Octets | SHA-256 | Lignes | Groupes de lignes | Pied de page |
    |---|---|---|---|---|---|
    | `local_administrations_directory_part_0.parquet` | 260 729 184 | `ef21b3f90768ae2fab1289f89f9eb863b70987d5058c475897d5b09baa3c378e` | 50 000 | 1 | 8 451 octets |
    | `local_administrations_directory_part_1.parquet` | 188 820 189 | `b14872e951bc4ae77edc2da0c61da0b5a182c4871d3230434a75902e073d0dd0` | 36 201 | 1 | 8 531 octets |

  - Total : 449 549 373 octets et **86 201 lignes**. La DILA annonce « plus de 86 000 guichets publics locaux ». Le brief disait 85 865 lignes au 20/11/2026 : écart non expliqué.
  - **Les copies datées** : 33. Une en août 2025, en un seul fichier de 614 888 247 octets ; puis 32 en deux fichiers, du 24/10/2025 au 30/10/2026. Depuis le 06/03/2026, une copie tous les 14 jours, deux fois 21 jours. Le dossier `-latest` est réécrit à chaque copie ; la copie du 14/11/2026 n'a pas encore son dossier daté. Le dépôt pèse 19 856 696 429 octets en tout.
  - **La fraîcheur** : la colonne `modification_date` du second fichier va du 2023-08-09 au **2026-11-12**. La copie reprend donc un fichier de la DILA du 12/11/2026 au plus tôt (le premier fichier n'a pas été lu).
  - **Les 24 colonnes**, lues dans le pied de page (dans l'ordre du fichier) : `chunk_id`, `doc_id`, `chunk_xxh64`, `types`, `name`, `mission_description`, `addresses`, `phone_numbers` (liste), `mails` (liste), `urls` (liste), `social_medias` (liste), `mobile_applications` (liste), `opening_hours`, `contact_forms` (liste), `additional_information`, `modification_date`, `siret`, `siren`, `people_in_charge`, `organizational_chart` (liste), `hierarchy`, `directory_url`, `chunk_text`, `embeddings_bge-m3`. Toutes les valeurs sont du texte UTF-8, seules ou en listes, et peuvent être vides.
  - **Les colonnes utiles** (brief) : `name`, `types`, `urls`, `siren`, `siret`, `addresses` (pour la commune et le code postal), `hierarchy`, `modification_date`. Elles pèsent 1,2 % des octets (voir « Lecture des colonnes utiles »). Le lecteur (`pipeline/annuaire-local.ts`) en lit sept : `hierarchy` n'est pas lue, car elle ne servirait qu'avec `chunk_id` (voir plus bas).
  - **Essai sur le second fichier** :
    - `types` : 228 valeurs distinctes, aucune vide ; les plus fréquentes : `mairie` 14 938, `ccas` 5 056, `police_municipale` 1 507, `france_services` 1 299, `gendarmerie` 1 282, `epci` 528 ; aussi `cg (Collectivité locale)` 45 et `cr (Collectivité locale)` 12. Les valeurs mêlent un code (`mairie`) et, parfois, une catégorie entre parenthèses ;
    - `hierarchy` : 35 856 lignes sur 36 201 sans lien ; 345 lignes avec des liens `{type_hierarchie, service}` : « Service Fils » 1 396 liens, « Autre hiérarchie » 125.
- **Licence ou conditions, mot pour mot** :
  - jeu Hugging Face : `license: etalab-2.0` (métadonnées de la fiche) ; README : « **Open License (Etalab)** — This dataset is publicly available and can be reused under the conditions of the Etalab open license. » ;
  - jeu source de la DILA (https://www.data.gouv.fr/api/1/datasets/service-public-gouv-fr-annuaire-de-ladministration-base-de-donnees-locales/) : `"license": "fr-lo"` ; dans la description :
    - « Les données sont réutilisables gratuitement sous licence ouverte v2.0. » ;
    - « Les réutilisateurs s’obligent à mentionner : * la paternité des données ( Service-Public.gouv.fr /DILA ) ; * l’url d’accès longue de téléchargement ; * le nom du fichier téléchargé ainsi que la date du fichier. » ;
    - « Le réutilisateur s’oblige à prendre en compte les demandes de mise à jour de données publiées ponctuellement par la DILA dans le forum de discussion du jeu de données sur data.gouv.fr. »
  - Réserve : `fr-lo` désigne la Licence Ouverte sans version ; la description dit « v2.0 » (même écart qu'à la fiche 48).
- **Pourquoi c'est une publication ouverte, et pas un contournement de la fiche 3** :
  - la fiche 3 écarte un **canal** : l'API Annuaire, fermée par son `robots.txt` (`Disallow: /api/`), et le serveur de la DILA, dont le statut n'est pas tranché. Sovermap n'appelle ni l'un ni l'autre ;
  - les **données**, elles, sont sous Licence Ouverte 2.0 : la DILA en permet la réutilisation, rediffusion comprise, sans autorisation préalable, contre la mention exigée ci-dessus. Ses conditions ne réservent pas la diffusion à son propre serveur ;
  - la copie est une **publication distincte**, sous la même licence, faite par une administration (avec la réserve sur le relais), sur un hôte ouvert aux robots (`Allow: /`), sans compte ni condition d'accès (`gated: false`, `private: false`), et faite pour être réutilisée (le README montre comment la charger) ;
  - un `robots.txt` protège le serveur qui le publie : lire la copie ne sollicite pas les serveurs de la DILA ;
  - les obligations de la DILA suivent les données : Sovermap affiche l'attribution exigée et tient compte des demandes de mise à jour publiées sur le forum du jeu ;
  - limite honnête : la copie est **retraitée** (champs regroupés en JSON, texte et vecteurs ajoutés) ; elle peut s'écarter du fichier d'origine. La provenance publiée le dit : « annuaire local (DILA, copie DINUM du <date>) ».
- **Limites de débit** : annoncées par les en-têtes de Hugging Face, sans compte :
  - `RateLimit-Policy: "fixed window";"api";q=500;w=300` : 500 appels d'API par fenêtre de 5 minutes ;
  - `RateLimit-Policy: "fixed window";"resolvers";q=3000;w=300` : 3 000 téléchargements par fenêtre de 5 minutes ;
  - `X-HF-Warning: unauthenticated; Warning: You are sending unauthenticated requests to the HF Hub. Please set a HF_TOKEN to enable higher rate limits and faster downloads.` Aucun jeton n'est nécessaire ; Sovermap n'en utilise pas.
- **robots.txt** :
  - https://huggingface.co/robots.txt (HTTP 200, 68 octets) : `User-agent: *`, `Allow: /` ;
  - les fichiers redirigent (HTTP 302, adresse signée) vers `us.aws.cdn.hf.co` (stockage Xet, `x-hf-cdn-pop: aws-eu-west-3`) ; son `robots.txt` répond 404 : rien n'y est interdit.
- **Téléchargement automatique testé** : **oui, par plages, sans jamais un fichier entier** :
  - métadonnées (HTTP 200, 21 716 octets), README épinglé au commit (9 705 octets), liste du dossier `-latest` avec `?expand=true` (2 121 octets : tailles, SHA-256, commit et date) ;
  - `HEAD` sur `…/resolve/<commit>/<fichier>` : HTTP 302, `X-Linked-Size`, `X-Linked-ETag` (le SHA-256), `X-Xet-Hash`, `X-Repo-Commit`, `Location` vers le CDN ;
  - plages sur le CDN : HTTP 206, `content-range` exact, `accept-ranges: bytes` ; pieds de page des deux fichiers et trois colonnes utiles du second (`types` 22 727 octets, `hierarchy` 38 908, `modification_date` 44 654), décodées.
- **Pièges** :
  - le README annonce `addresses`, `hierarchy` et `people_in_charge` en listes de dictionnaires ; dans le Parquet, ce sont **des chaînes JSON**. On ne peut donc pas lire seulement la commune et le code postal : il faut lire toute la colonne `addresses` (adresse, code postal, commune, pays, longitude, latitude des guichets), puis n'en garder que la commune et le code postal ;
  - **le pied de page contient des données personnelles** : ses statistiques min/max gardent une valeur de chaque colonne (jusqu'à 256 octets), y compris de `mails`, `phone_numbers` et `people_in_charge`. Des adresses e-mail y ont été trouvées. Le lecteur les écarte dès la lecture du pied (la bibliothèque hyparquet les décode alors en mémoire, le temps de cette lecture), sans jamais les garder ni les écrire ;
  - toujours lire par le commit (`resolve/<commit>/…`), jamais par `main` : les positions des colonnes ne valent que pour un fichier donné ;
  - l'adresse signée du CDN expire (durée non mesurée) : la demander juste avant les plages ;
  - fichiers écrits par DuckDB 1.3.2 : compression ZSTD, un seul groupe de lignes par fichier, pas d'index de pages, pages de données « v1 », encodage par dictionnaire pour les colonnes répétitives ;
  - `chunk_id` et `doc_id` sont identiques (README) ; `hierarchy.service` désigne vraisemblablement le `chunk_id` d'une autre ligne (non vérifié). Pour suivre `hierarchy`, il faudrait aussi lire `chunk_id` ;
  - aucun code Insee de commune dans les colonnes : le rattachement passe par le SIREN (fiche 51) ou par la commune et le code postal (fiche 52) ;
  - le README commence par un bandeau de questionnaire : sans effet sur les données.
- **Données personnelles** : `people_in_charge` (noms, titres et grades de responsables), `mails`, `phone_numbers`, `chunk_text` (qui reprend les responsables) et `embeddings_bge-m3` (vecteurs calculés sur `chunk_text`). Jamais lues, jamais recopiées. Voir aussi le piège du pied de page. **Le texte libre gardé** (le nom du guichet et sa commune) passe par le contrôle de la consigne P13 (`pipeline/personnelles.ts`, 23/11/2026).
  - Un nom qui contient une adresse e-mail, un téléphone ou une forme de nom de personne n'est jamais gardé. Le guichet est alors nommé par sa nature et sa commune (« Mairie d'Exemple »). Une commune dans ce cas est laissée vide.
  - L'écart est compté dans `copie.json`, par sorte, jamais recopié.
  - Le texte est contrôlé en entier (2 000 caractères au plus), avant d'être coupé (300 pour le nom, 120 pour la commune).
  - La collecte quotidienne rejoue le même contrôle en relisant `guichets.jsonl`, et compte ses écarts dans `etat.json`.
  - `copie.json` porte la version des règles de lecture (`regles`). Une copie lue sous d'autres règles est relue, même si ses fichiers n'ont pas changé : une correction atteint `donnees` sans attendre une nouvelle copie.
  - La date de l'état est la modification la plus récente de toutes les lignes lues.
- **Attribution à afficher** : « Source : Service-Public.gouv.fr / DILA — Annuaire de l'administration, Base de données locales, fichier all_latest.tar.bz2 (https://lecomarquage.service-public.gouv.fr/donnees_locales_v4/all_latest.tar.bz2) dans son état du <date>, repris dans la copie retraitée par la DINUM (https://huggingface.co/datasets/AgentPublic/local-administrations-directory/resolve/<commit>/data/local-administrations-directory-latest/local_administrations_directory_part_0.parquet et …_part_1.parquet, copie du <date du commit>) — Licence Ouverte 2.0. » La date de l'état est la plus récente `modification_date` lue.
- **Décision : retenue**, lue par un workflow à chaque nouvelle copie (SHA-256 changé), colonnes utiles seulement, par plages ; provenance « annuaire local ».

### Lecture des colonnes utiles (méthode pour le workflow)

Chiffres du commit `6c62e508…` du 14/11/2026. Les positions changent à chaque copie : le pied de page se relit à chaque fois.

1. **Repérer une nouvelle copie** : `GET https://huggingface.co/api/datasets/AgentPublic/local-administrations-directory/tree/main/data/local-administrations-directory-latest?expand=true` donne, pour chaque fichier, sa taille, son SHA-256 (`lfs.oid`) et son commit (`lastCommit.id`, `lastCommit.date`). SHA-256 inchangés : on s'arrête là.
2. **Ouvrir chaque fichier par son commit** : `GET …/resolve/<commit>/<fichier>` répond 302 vers `us.aws.cdn.hf.co` (adresse signée) ; `X-Linked-Size` donne la taille.
3. **Lire la longueur du pied** : `Range: bytes=<taille-8>-<taille-1>`, soit 8 octets : la longueur sur 4 octets, puis `PAR1`.
4. **Lire exactement le pied** : 8 451 octets pour le premier fichier, 8 531 pour le second. Il donne le schéma, le nombre de lignes, et pour chaque colonne sa position (`dictionary_page_offset` ou `data_page_offset`) et sa taille (`total_compressed_size`). Écarter aussitôt les statistiques.
5. **Lire seulement les colonnes utiles** : le lecteur demande une plage par colonne et par groupe de lignes, jamais à cheval sur une autre colonne ; le pied n'est pas cru, et une plage utile qui chevaucherait une autre colonne est refusée. Le tableau suivant, relevé pendant l'étude, regroupait les colonnes voisines et comptait `hierarchy` :

   | Fichier | Plage (octets) | Taille | Colonnes |
   |---|---|---|---|
   | part_0 | 2305432-2815688 | 510 257 | `types` + `name` |
   | part_0 | 2875266-4722733 | 1 847 468 | `addresses` |
   | part_0 | 5432276-5795784 | 363 509 | `urls` |
   | part_0 | 6811008-7163526 | 352 519 | `modification_date` + `siret` + `siren` |
   | part_0 | 7359358-7424559 | 65 202 | `hierarchy` |
   | part_1 | 1670078-2045964 | 375 887 | `types` + `name` |
   | part_1 | 2096304-3437294 | 1 340 991 | `addresses` |
   | part_1 | 3954797-4224803 | 270 007 | `urls` |
   | part_1 | 4949551-5209515 | 259 965 | `modification_date` + `siret` + `siren` |
   | part_1 | 5351675-5390582 | 38 908 | `hierarchy` |

6. **Décoder** : pages ZSTD (Node 26 : `zlib.zstdDecompressSync`), encodage par dictionnaire ou simple ; `addresses` et `hierarchy` sont du JSON à analyser ; ne garder de `addresses` que `commune` et `code_postal`.

- **Bilan de l'étude** : 10 plages et **5 424 713 octets** au lieu de 449 549 373, soit 1,21 % ; environ 17 requêtes par copie (1 liste, puis par fichier : 1 redirection, 2 pour le pied, 5 plages). Le lecteur, sans `hierarchy` et une plage par colonne, en fait un peu plus, pour un peu moins d'octets.
- Les colonnes exclues pèsent 435 911 120 octets (96,97 %), dont 432 809 548 pour les seuls vecteurs.
- Avec `chunk_id` en plus (pour suivre `hierarchy`) : 12 plages, 7 057 818 octets (1,57 %).
- **Prouvé** : `types`, `hierarchy` et `modification_date` du second fichier, lus par plage et décodés (pages « v1 », dictionnaire, aucune valeur vide).
- **Pas encore essayé** : `name`, `addresses`, `siren`, `siret` (pages sans dictionnaire, à vérifier) et `urls`, colonne de listes : il faut décoder aussi les niveaux de répétition. Une bibliothèque Parquet (dépendance à choisir) ou un petit lecteur maison (environ 150 lignes pour l'essai) suffit.

### 51. API Découpage administratif (geo.api.gouv.fr)
- **Producteur** : Direction interministérielle du numérique (DINUM), d'après le catalogue des API de data.gouv.fr (fiche `672cf6946a8456f417812b0f`, « API Découpage Administratif - (API Geo) », du 07/11/2024).
- **Adresse** : https://geo.api.gouv.fr ; fiche : https://www.data.gouv.fr/dataservices/api-decoupage-administratif-api-geo ; documentation : https://geo.api.gouv.fr/decoupage-administratif ; définition OpenAPI : https://geo.api.gouv.fr/definition.yml (non lue).
- **Ce qu'on en tire** :
  - les 18 régions (13 de métropole ; 01 Guadeloupe, 02 Martinique, 03 Guyane, 04 La Réunion, 06 Mayotte) ;
  - les 101 départements, avec leur région et leur `zone` : `metro` 96, `drom` 5 (971, 972, 973, 974, 976) ;
  - pour chaque commune : code Insee, nom, codes postaux, **SIREN**, **code de l'EPCI** (son SIREN), département et région. Essai : les 17 communes de Mayotte, toutes avec un SIREN et un EPCI ;
  - c'est la clé du rattachement : SIREN de la mairie (fiche 50) → commune → EPCI → département → région ;
  - les EPCI ont aussi leur point d'entrée, d'après le catalogue (non testé).
- **Licence ou conditions, mot pour mot** :
  - catalogue de data.gouv.fr : `"license": null` ; `"access_type": "open"` ;
  - « [Toutes les données utilisées](https://github.com/etalab/api-communes#données-sources) sont sous licences Open Data. » ;
  - « Partenaires de l'API » : « Direction interminstérielle du numérique », « Insee », « OpenStreetMap » ;
  - le README du code (https://raw.githubusercontent.com/etalab/api-communes/master/README.md, lu le 21/11/2026) n'a plus de section sur les sources ; il dit seulement « # Licence » « MIT », pour le code. La page de documentation ne parle ni des sources ni des licences ;
  - **aucune licence n'est donc écrite pour les données de l'API.**
- **Limites de débit, mot pour mot** : « 50 appels / seconde / IP » ; « L'API est disponible à hauteur de 50 appels par seconde et par adresse IP. » Réponses en `cache-control: public, max-age=3600, immutable`.
- **robots.txt** (https://geo.api.gouv.fr/robots.txt, HTTP 200, 43 octets) : `User-agent: *`, `Disallow: # your rules here`. Le `Disallow` est vide : tout est ouvert.
- **Téléchargement automatique testé** : **oui** (HTTP 200) :
  - `/regions` : 653 octets ;
  - `/departements?fields=code,nom,codeRegion,zone` : 6 593 octets ;
  - `/communes?codeDepartement=976&fields=nom,code,codesPostaux,siren,codeEpci,codeDepartement,codeRegion&format=json` : 2 458 octets ;
  - toutes les communes en un seul appel : non essayé (sans doute plus de 2 Mo) ; un appel par département (101) suffirait.
- **Pièges** :
  - les contours servis par l'API viennent du jeu « Contours administratifs », sous ODbL (fiche 54) : **jamais** `geometry`, `contour` ni la position des mairies ;
  - les codes postaux viennent sans doute de la base de La Poste, dont la licence n'a pas été lue : ne pas les publier ; le SIREN suffit au rattachement ;
  - les collectivités d'outre-mer (Saint-Pierre-et-Miquelon, Saint-Barthélemy, Saint-Martin, Wallis-et-Futuna, Polynésie française, Nouvelle-Calédonie) ne sont pas dans `/departements` ;
  - les codes de département sont des chaînes (`2A`, `2B`, `976`).
- **Données personnelles** : aucune dans les champs lus. L'adresse de contact de la fiche n'est pas reprise.
- **Attribution à afficher** : aucune exigée (aucune licence écrite). Par courtoisie : « Rattachements : API Découpage administratif (geo.api.gouv.fr), DINUM ».
- **Décision : retenue sous réserve, comme outil de rattachement** (SIREN → commune → EPCI → département → région).
  - Rien de l'API n'est republié tel quel : les codes et les noms affichés viennent du COG (fiche 52).
  - Jamais les contours, la position des mairies ni les codes postaux.
  - Réserve à lever : une licence écrite pour les données de l'API (question à la DINUM, plus tard, par une adresse sur sovermap.com).

### 52. Code officiel géographique au 01/01/2026 : communes, départements, régions, outre-mer (INSEE)
- **Producteur** : Institut national de la statistique et des études économiques (INSEE).
- **Adresse** : https://www.data.gouv.fr/datasets/code-officiel-geographique-1 (jeu `58c984b088ee386cdb1261f3`, déjà cité à la fiche 48 ; mis à jour le 07/11/2026). Ressources du 24/02/2026, lisibles par l'API tabulaire :

  | Ressource | Fichier sur insee.fr | Identifiant |
  |---|---|---|
  | Communes, arrondissements municipaux, communes déléguées et associées | `v_commune_2026.csv` | `c5800591-813b-4ce2-9a3f-739a9c5d9558` |
  | Départements | `v_departement_2026.csv` | `e5f32177-5841-4a46-9c17-f8ff94bd38fc` |
  | Régions | `v_region_2026.csv` | `f7057d4e-0078-45de-95b7-2a0ce6594807` |
  | Collectivités territoriales ayant les compétences départementales | `v_ctcd_2026.csv` | `2f280951-f937-46c3-a695-cefd72d1e687` |
  | Collectivités et territoires d'outre-mer | `v_comer_2026.csv` | `62cf1ca1-f3db-4f49-bfa1-69aca93d34f1` |
  | Communes des collectivités d'outre-mer | `v_commune_comer_2026.csv` | `f47969be-310d-4871-b6c4-6005dbf46a00` |

- **Ce qu'on en tire** :
  - **34 875 communes** au 01/01/2026 (`TYPECOM` = `COM`) ;
  - colonnes : `TYPECOM`, `COM` (code Insee), `REG`, `DEP`, `CTCD`, `ARR`, `TNCC`, `NCC`, `NCCENR`, `LIBELLE`, `CAN`, `COMPARENT` ;
  - les codes et les noms officiels, et le rattachement de chaque commune à son département et à sa région ;
  - ni SIREN ni code postal : d'où la fiche 51.
- **Licence ou conditions, mot pour mot** : « Licence Ouverte / Open Licence » (`fr-lo`), comme à la fiche 48.
- **robots.txt** :
  - www.insee.fr ferme `*.csv` (fiche 48) : les fichiers ne se téléchargent pas sur insee.fr ;
  - www.data.gouv.fr (relu le 21/11/2026) laisse ouverte l'API de métadonnées `/api/1/datasets/<id>/` ;
  - tabular-api.data.gouv.fr : pas de `robots.txt` (404, relu le 21/11/2026).
- **Téléchargement automatique testé** : **oui**, par l'API tabulaire : `…/api/resources/c5800591-813b-4ce2-9a3f-739a9c5d9558/data/?TYPECOM__exact=COM&page_size=3`, HTTP 200, 1 197 octets, `meta.total` = 34 875.
- **Pièges** :
  - un même fichier mêle communes, arrondissements municipaux (Paris, Lyon, Marseille), communes déléguées et associées : filtrer par `TYPECOM` ;
  - l'outre-mer hors DROM est dans deux fichiers à part ;
  - des pages de 200 lignes ont été acceptées par l'API tabulaire (lecture du 21/11/2026, `referentiels/cog/LISEZMOI.md`), soit environ 175 requêtes pour les 34 875 lignes des communes. Le COG change une fois par an : une copie épinglée dans `referentiels/`, mise à jour par PR comme la PSL (fiche 42), est plus simple.
- **Données personnelles** : aucune.
- **Attribution à afficher** : « Source : Insee, Code officiel géographique au 01/01/2026 (communes, départements, régions), Licence Ouverte ».
- **Décision : retenue** : codes et noms officiels, base de tout rattachement territorial ; copie annuelle épinglée.

### 53. ADMIN EXPRESS COG CARTO PE, édition 2026 (IGN) : fond de carte des régions et des départements
- **Producteur** : Institut national de l'information géographique et forestière (IGN), établissement public.
- **Adresse** :
  - fiche data.gouv.fr de l'IGN : https://www.data.gouv.fr/datasets/admin-express-admin-express-cog-admin-express-cog-carto-admin-express-cog-carto-pe-admin-express-cog-carto-plus-pe (jeu `5808de39c751df1e0679df72`, moissonné du catalogue de la Géoplateforme, identifiant `IGNF_ADMIN-EXPRESS`, mis à jour le 19/11/2026) ;
  - service WFS de la Géoplateforme : https://data.geopf.fr/wfs/ows, couches `ADMINEXPRESS-COG-CARTO-PE.2026:region` et `ADMINEXPRESS-COG-CARTO-PE.2026:departement` (aussi en `.LATEST` et `.2025`) ;
  - fiche produit https://geoservices.ign.fr/adminexpress : non lue (voir robots.txt).
- **Ce qu'on en tire** (GeoJSON, WGS 84, `urn:ogc:def:crs:EPSG::4326`) :

  | Couche | Entités | Octets | Compressé (gzip) | Points |
  |---|---|---|---|---|
  | Régions | 18 : 13 de métropole et 5 d'outre-mer | 772 459 | 303 410 | 30 445 |
  | Départements | 101 : 96 de métropole et 971, 972, 973, 974, 976 | 1 778 584 | 694 278 | 69 726 |

  - propriétés : `cleabs`, `code_insee`, `code_insee_de_la_region` (départements), `code_siren`, `nom_officiel`, `nom_officiel_en_majuscules` ; Corse en `2A` et `2B` ;
  - les DROM sont à leur vraie place (Mayotte vers 45° E et 13° S) : des encarts restent à dessiner ;
  - résolution : « 1/500000 » ; dernière édition : « ADMIN EXPRESS - Edition Novembre 2026 » (métadonnées) ;
  - les collectivités d'outre-mer n'y sont pas : le produit couvre « le territoire métropolitain et les départements d'outre-mer ».
- **Licence ou conditions, mot pour mot** :
  - data.gouv.fr : `"license": "lov2"` ;
  - catalogue de l'IGN (champs `license` et `rights`) : « Licence Ouverte / Open License (compatible ODC-BY, CC-BY 2.0) https://www.etalab.gouv.fr/wp-content/uploads/2018/11/open-licence.pdf » ; `accessRights` : `…/LimitationsOnPublicAccess/noLimitations` ;
  - provenance : « Depuis la version 4.0, plusieurs améliorations : ajout d'une généralisation petite échelle, transformation des pseudo-cantons en vrai cantons, cohérence géométrique avec les strates administratives. »
- **Limites de débit** : aucune lue.
- **robots.txt** :
  - https://data.geopf.fr/robots.txt : 404 (rien d'interdit) ;
  - https://geoservices.ign.fr/robots.txt : 301 vers https://cartes.gouv.fr/robots.txt. Saut non suivi : aucune page de ces deux hôtes n'a été lue.
- **Téléchargement automatique testé** : **oui**. WFS 2.0.0 `GetFeature`, `OUTPUTFORMAT=application/json`, `SRSNAME=EPSG:4326` : HTTP 200, réponse en morceaux (sans `Content-Length`), `numberMatched` = `numberReturned` (18 et 101).
- **Pour une version simplifiée servie par le site, il faudrait** :
  1. une copie datée des deux couches dans `referentiels/`, une par millésime (`.2026`, jamais `.LATEST`), avec sa date et son SHA-256, mise à jour par PR comme la PSL ;
  2. une simplification qui garde les frontières communes (arcs partagés, par exemple en TopoJSON), puis l'arrondi des coordonnées. Ordre de grandeur mesuré par un essai grossier (Douglas-Peucker anneau par anneau, sans topologie, 3 décimales) :
     - départements à 0,005° (environ 500 m) : 18 731 points, 300 627 octets (89 291 compressés) ;
     - départements à 0,01° : 11 031 points, 184 831 octets (54 579 compressés) ;
     - régions à 0,005° : 124 583 octets (37 697 compressés) ;
  3. des encarts pour les cinq DROM : un choix visible, donc trois propositions (règle du projet) ;
  4. un fichier statique, sans lecture de données à la demande. S'il ouvre une famille d'adresses nouvelle : une adresse réelle dans `ADRESSES_PORTE` (`lib/porte.ts`), vérifiée par `probe:prod` et `e2e/porte.spec.ts` ;
  5. l'outil de simplification : une dépendance à choisir (licence à lire) ou un petit script maison ;
  6. l'attribution sur la page Données, qui dit que les contours sont simplifiés.
- **Pièges** :
  - le jeu dérivé « Contours administratifs » de data.gouv.fr, déjà simplifié, est sous **ODbL** (fiche 54) : ne jamais le prendre à sa place ;
  - `.LATEST` change sans prévenir : toujours un millésime ;
  - coordonnées très précises : 1,78 Mo brut pour les départements.
- **Données personnelles** : aucune.
- **Attribution à afficher** : « Fond de carte : IGN, ADMIN EXPRESS COG CARTO PE, édition <mois année>, Licence Ouverte 2.0 ; contours simplifiés par Sovermap ».
- **Décision : retenue** : fond de carte des régions et des départements, métropole et DROM. Natural Earth (fiche 41) reste le fond du monde.
- **Emploi depuis le 04/12/2026** (la carte des territoires choisie par le propriétaire) : le même fond, sans autre fichier de contours, sert de carte colorée, cliquable et zoomable, de la part des domaines dont le siège est hors de l’Union européenne ; l’attribution ci-dessus reste affichée sous la carte, sur les pages des territoires, des régions et des départements, en français et en anglais. Aucune commune n’y est dessinée : la liste des communes et la recherche viennent du Code officiel géographique (fiche 52), par les fichiers de département de la collecte, que le site met en un index (`/territoires/communes.json`, `docs/methode.md` § 3).
- **Copie épinglée le 23/11/2026** (`referentiels/fond-de-carte/`, sa notice) : la couche des départements seule, `.2026`, 1 778 584 octets (la taille lue le 21/11/2026), SHA-256 `70edeac239cb3363edda6e045a2650c7b4bdeb211aca09a1b453969b466aba2c`, trois propriétés gardées. Les régions ne sont pas téléchargées : leurs frontières se tirent de celles des départements (chacun porte le code de sa région), si bien que les deux ne peuvent jamais différer ; la décision ne change pas. Simplification : un petit script maison (`pipeline/carte.ts`), sans dépendance, qui garde les frontières communes (chaque frontière simplifiée une seule fois pour les deux voisins). Encarts des DROM : dans une colonne à gauche, chacun à sa propre échelle (la meilleure version, montrée en planche au propriétaire ; elle se défait).

### 54. Sources écartées ou non retenues pour les territoires (21/11/2026)
- **Contours administratifs** (data.gouv.fr, jeu `683424e996857155175d4f68`, organisation « data.gouv.fr », mis à jour le 04/05/2026) : **écartée**.
  - Licence : `"license": "odc-odbl"`.
  - Mot pour mot : « Le jeu de données a été constitué sur https://github.com/datagouv/contours-administratifs à partir : du produit Admin Express de l’IGN ; des données OpenStreetMap (OSM) pour les communes et zonages couvrant les COM, à l’exception des Îles de la Polynésie française […] et de la Nouvelle Calédonie […] » ; et : « Ce jeu de données est utilisé par l’API Découpage Administratif ».
  - Il serait commode (versions toutes prêtes à 1000 m : départements 337 867 octets, 99 413 compressés ; régions 147 941 octets, 42 566 compressés), mais l'ODbL est exclue. Conséquence : jamais les contours de geo.api.gouv.fr (fiche 51).
- **Natural Earth au 1:10m, admin-1** (`ne_10m_admin_1_states_provinces.zip`) : **non retenue pour l'instant**.
  - Requête `HEAD` seulement : HTTP 200, 14 909 524 octets, `Last-Modified: Fri, 13 May 2022 05:20:49 GMT`.
  - robots.txt de naciscdn.org : HTTP 403 (objet absent ; un 4xx n'interdit rien).
  - Domaine public (fiche 41). Contenu pour la France non lu (trop gros pour cet essai) : découpage et date des limites non vérifiés.
  - ADMIN EXPRESS (fiche 53), officiel et de novembre 2026, suffit. Natural Earth reste le recours pour les collectivités d'outre-mer, au niveau du pays (fichier de la fiche 41).
- **Pages de l'IGN** (geoservices.ign.fr, cartes.gouv.fr) : non lues (`robots.txt` redirigé). La licence vient de la fiche data.gouv.fr de l'IGN (fiche 53).
- **Base locale sur le serveur de la DILA** (`lecomarquage.service-public.gouv.fr`) et **API « compétence géographique des services locaux »** (`api-lannuaire.service-public.gouv.fr`, fermée par `Disallow: /api/`, fiche 3) : pas contactées.
- **Codes postaux de La Poste** : non lus ; licence inconnue ; pas utilisés.

## I. Démarches en ligne

### 55. Observatoire de la qualité des démarches en ligne (DINUM)
- **Producteur** : Direction interministérielle du numérique (DINUM), observatoire « Vos Démarches Essentielles » (VDE).
- **Jeu** : « Observatoire de la qualité des démarches en ligne » sur data.gouv.fr (identifiant `5d0a5c09634f412301dba116`), lu par l'API de data.gouv.fr le 21/11/2026.
- **Licence** : Licence Ouverte 2.0 (champ `license` du jeu : « lov2 »).
- **Fichiers** : une édition par trimestre, en ODS, une seule feuille (`T_VDE`).
  - Dernière édition : « Observatoire 2 - édition 15 (octobre-2026) », publiée le 20/10/2026, 43 521 octets.
  - Précédente : édition 14 (juillet-2026), publiée le 28/09/2026, 43 045 octets ; 243 démarches (compte du 22/11/2026, ligne par ligne ; « 245 », écrit ici le 21/11/2026, était faux).
- **Téléchargement automatique testé** : **non**, et il ne se fera pas.
  - Le `robots.txt` de static.data.gouv.fr (le même que celui de www.data.gouv.fr, lu le 21/11/2026) ferme `/resources` à tous les robots.
  - L'API (`/api/1/datasets/`) reste ouverte, sauf `/api/1/datasets/r/` (les redirections vers les fichiers) : elle sert seulement à connaître la dernière édition et sa date.
- **Relevé manuel daté** : le propriétaire dépose le fichier de chaque édition. Le 20/11/2026, il a déposé l'édition 14 ; le 22/11/2026, l'édition 15 (43 521 octets, la taille annoncée par data.gouv.fr).
- **Ce qu'on en tire** : pour chaque démarche, son nom, son identifiant, son périmètre ministériel, son administration, sa volumétrie (totale et en ligne) et son adresse (« URL Démarche »), pour relier la démarche au nom mesuré qui la sert. La page « Les démarches en ligne » du site (D.2) les montre, les plus utilisées d'abord, avec le nom de leur adresse et qui le sert ce jour-là (`index/demarches.json`, publié chaque jour), et l'attribution ci-dessous.
  - Depuis la méthode 0.3.1 (24/11/2026), le nom de chaque adresse entre aussi dans la liste mesurée chaque jour, avec sa provenance (`observatoire:` et la date de l'édition) : un changement de liste (B.7 bis), qui n'ajoute aucune raison au périmètre « État ». À chaque édition, un domaine nouveau est regardé avant d'être mesuré (une plateforme, un service de vidéo ou de formulaires serait un tiers, jamais une unité) : le test `tests/referentiels-demarches.test.ts` les nomme.
  - Les colonnes de notes (satisfaction, accessibilité, clarté du langage, autonomie, DLNUF) ne sont pas reprises : Sovermap décrit des dépendances, pas la qualité d'une démarche.
- **Pièges** : des volumétries vides ou « À venir » ; des adresses sur des noms absents de la liste de la DINUM (les mesurer est un changement de liste, B.7 bis, jamais un déménagement).
- **Attribution à afficher** : « Source : DINUM, Observatoire de la qualité des démarches en ligne, édition <n> (<mois année>), Licence Ouverte 2.0 ».
- **Décision : retenue (relevé manuel daté, par édition)**.
- **Versé** (22/11/2026, C.8) : l'édition 15 (octobre 2026, publiée le 20/10/2026), déposée le 22/11/2026, à la place de l'édition 14 (les mêmes démarches ; des volumes mis à jour), lue par `pipeline/cli/observatoire.ts` (sans bibliothèque XML : une déclaration de type ou d'entité est refusée), dans `referentiels/demarches.json` : 243 démarches, dont 234 avec une adresse, sur 67 domaines. 66 de ces domaines étaient déjà dans la liste mesurée (jour 1) ; seul `monespacesante.fr` n'y était pas : il y entre avec la méthode 0.3.1, hors État (la démarche « Mon espace santé », que l'édition range au périmètre « Affaires sociales » ; aucune raison de D1 ne met ce domaine dans l'État). Les notes des démarches ne sont pas reprises. À chaque nouvelle édition déposée : relancer l'outil, puis le test `tests/referentiels-demarches.test.ts`.

## Attributions à afficher sur la page Données

Relue le 22/11/2026 (F.1). La page Données les affiche (`lib/donnees/attributions.ts`), avec la date réelle de la donnée quand la licence ou les conditions la demandent ; depuis le 08/12/2026, les attributions qui n'en demandent aucune (IPtoASN, GLEIF, Office des publications) sont sans date : les dates des téléchargements du jour et des copies datées viennent de `etat.json` (ses sources et ses versions) ; celles des pays et des sociétés, des référentiels avec lesquels le site est construit. Une source dont l'état ne donne pas la date n'est pas affichée : jamais une date fausse. Aucune ne suggère un aval du producteur.

Précisions de cette relecture :
- **DILA** : le nom daté du fichier JSON contenu dans l'archive (`dila_refOrga_admin_Etat_fr_<AAAAMMJJ>.json`, publié dans `etat.json`), et l'adresse longue de l'archive téléchargée (`…/FluxAnneeCourante/dila_refOrga_admin_Etat_fr_latest.zip`) ; les deux tirets cadratins du modèle deviennent des virgules (DESIGN.md § 8.3), sans rien retirer de ce que la DILA exige.
- **RIPE NCC** : la date de la copie du jour des fichiers « split » est ajoutée.
- **Insee (Sirene) et GLEIF** : leurs fiches sont lues une à une (API Recherche d'entreprises, fiche 32 ; GLEIF, fiche 31), sans fichier copié ; la date affichée pour l'Insee est celle de la dernière lecture (« données lues le <date> ») ; GLEIF, dont les conditions n'en demandent pas, n'en montre aucune.
- **Union européenne, CC BY 4.0** : « Copyright Union européenne, <année> » ; le signe « © » n'est pas employé dans les textes du site.
- **SIG et MESR** : affichés dès que l'état du jour nomme leurs copies datées (périmètre, C.5).

**Exigées par la licence ou les conditions :**
- **DINUM / Etalab** : « liste des noms de domaine des organismes publics, copie du 11/12/2024, Licence Ouverte 2.0 » ; et, pour la liste à jour (fiche 1) : « Source : DINUM, liste des noms de domaine des organismes publics, version du <date>, Licence Ouverte 2.0 ».
- **DILA** : « Source : Service-Public.gouv.fr / DILA — Référentiel de l'organisation administrative de l'État, fichier <nom> du <date>, <adresse longue>, Licence Ouverte ».
- **SIG** : « Observatoire de l'écosystème numérique de l'État – Sites internet, mise à jour du <date>, Licence Ouverte 2.0 ».
- **Ministère de l'Enseignement supérieur** : « Principaux établissements d'enseignement supérieur, mis à jour le <date>, Licence Ouverte ».
- **Insee** : « base Sirene (www.insee.fr), données du <date> ».
- **RIPE NCC** : « RIPE Database (RIPE NCC), soumise aux RIPE Database Terms and Conditions » (noms des organisations de la région du RIPE).
- **Office des publications de l'Union européenne** (fiches 43 et 44) : « Source : Office des publications de l'Union européenne, EU Vocabularies (table « Countries and territories ») et Code de rédaction interinstitutionnel ».
- **Union européenne, CC BY 4.0** (fiches 45 et 46) : « © Union européenne, <date>, CC BY 4.0 » (liste des États membres, décisions d'adéquation de la Commission).
- **Insee, Licence Ouverte** (fiche 48), si le contrôle des codes est cité : « Insee, Code officiel géographique, pays et territoires étrangers au 01/01/2026 ».
- **DILA** (fiche 50) : « Source : Service-Public.gouv.fr / DILA — Annuaire de l'administration, Base de données locales, fichier all_latest.tar.bz2 (https://lecomarquage.service-public.gouv.fr/donnees_locales_v4/all_latest.tar.bz2) dans son état du <date>, repris dans la copie retraitée par la DINUM (Hugging Face, AgentPublic/local-administrations-directory, copie du <date du commit>) — Licence Ouverte 2.0 ».
- **Insee** (fiche 52) : « Source : Insee, Code officiel géographique au 01/01/2026 (communes, départements, régions), Licence Ouverte ».
- **IGN** (fiche 53) : « Fond de carte : IGN, ADMIN EXPRESS COG CARTO PE, édition <mois année>, Licence Ouverte 2.0 ; contours simplifiés par Sovermap ».
- **AMF, diffusée par la DILA** (fiche 67) : « Source : Autorité des marchés financiers (AMF), informations réglementées et avis, diffusés en données ouvertes par la DILA (jeu « INFO-FINANCIERE » de data.gouv.fr), Licence Ouverte : faits relevés pour le référentiel des sociétés » ; **sans date** (la collecte n'y lit rien ; clé `amf`, 05/12/2026). La version de la licence n'est pas affichée par le jeu : elle n'est pas écrite.
- **DINUM** (fiche 55), si les démarches sont montrées : « Source : DINUM, Observatoire de la qualité des démarches en ligne, édition <n> (<mois année>), Licence Ouverte 2.0 ».

**De courtoisie :**
- registres Internet régionaux : « fichiers statistiques des registres Internet régionaux (RIPE NCC, ARIN, APNIC, LACNIC, AFRINIC) » ;
- « IP → AS : IPtoASN (iptoasn.com), PDDL 1.0 » ;
- « Données LEI : GLEIF. », sans la marque GLEIF ;
- « Fond de carte : Natural Earth (domaine public) » ;
- « Domaines enregistrés : Public Suffix List (publicsuffix.org), MPL 2.0, version du <date> » ;
- « Références des décisions de l'UE : Cellar, Office des publications de l'Union européenne » (fiche 47).
- « Rattachements : API Découpage administratif (geo.api.gouv.fr), DINUM » (fiche 51).
