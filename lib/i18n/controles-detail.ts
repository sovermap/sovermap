// The detailed statement of who controls a company, in English. The referential keeps it in French
// (referentiels/societes.json, « controle ») and the published data carry it as written; an English page says it in English,
// nothing added and nothing changed to a figure, a date or the name of a source. Each entry holds the French statement it
// translates: if the referential changes it, the English is no longer shown for it (the French is, marked as French) until it
// is translated again, and tests/controles-detail.test.ts fails until then.
/** [French as the referential writes it, English], by the company's key in the referential. */
const DETAIL: Readonly<Record<string, readonly [string, string]>> = {
  "fbw-networks": [
    "détenue à parts égales par deux sociétés, Rackway Holding et Quantum Pulse",
    "held in equal shares by two companies, Rackway Holding and Quantum Pulse",
  ],
  fortytwo: [
    "une personne physique, d'après ses statuts du 02/03/2026",
    "one individual, according to its articles of association of 2 March 2026",
  ],
  "cloudflare-inc": [
    "personnes physiques : les cofondateurs détiennent ensemble environ 52,8 % des droits de vote (10-K, exercice 2024)",
    "individuals: the co-founders together hold about 52.8% of the voting rights (10-K, fiscal year 2024)",
  ],
  thales: [
    "société cotée, société mère du groupe ; contrôlée de concert par TSA, que l'État détient en entier, et par Dassault Aviation ; les lignes « secteur public » (TSA et l'État en direct) et « Dassault Aviation » totalisent 53,19 % du capital et 66,26 % des droits de vote au 31/12/2025 (somme calculée ; document d'enregistrement universel 2025)",
    "listed company, parent company of the group; jointly controlled by TSA, which the French state wholly owns, and by Dassault Aviation; the “public sector” lines (TSA and the French state directly) and “Dassault Aviation” together total 53.19% of the capital and 66.26% of the voting rights at 31 December 2025 (calculated sum; 2025 universal registration document)",
  ],
  "radware-ltd": [
    "société cotée (Nasdaq) qu'aucune société, aucun État ni aucune personne ne détient ni ne contrôle, seul ou avec d'autres, d'après son rapport annuel 2025 ; premier actionnaire à 9,73 %",
    "listed company (Nasdaq) that no company, state or person holds or controls, alone or with others, according to its 2025 annual report; largest shareholder at 9.73%",
  ],
  dinum: [
    "administration centrale de l'État, rattachée au Premier ministre ; par décret du 26/11/2026, l'Autorité de référence de l'IA et du numérique de l'État lui succède le 01/01/2027",
    "central administration of the French state, attached to the Prime Minister; by a decree of 26 November 2026, the reference authority for the state's AI and digital services (Autorité de référence de l'IA et du numérique de l'État) succeeds it on 1 January 2027",
  ],
  mae: ["administration centrale de l'État", "central administration of the French state"],
  "ovh-groupe": [
    "société cotée, contrôlée par une famille (membres et sociétés de détention) : plus des trois quarts du capital et des droits de vote (81,33 % déclarés, avis de l'AMF 225C2113 du 12/12/2025)",
    "listed company, controlled by a family (members and holding companies): more than three quarters of the capital and of the voting rights (81.33% declared, AMF notice 225C2113 of 12 December 2025)",
  ],
  renater: ["groupement d'intérêt public, opérateur de l'État", "public consortium (GIP) working for the French state"],
  // Added on 11/12/2026.
  "ordipat-sas": [
    "Huit cabinets français de propriété industrielle en sont les associés, selon elle",
    "Eight French industrial property firms are its partners, by its own account",
  ],
  proxima: [
    "Des fonds gérés par Keensight Capital, société de gestion de Paris, actionnaires majoritaires depuis 2021",
    "Funds managed by Keensight Capital, a Paris management firm, majority shareholders since 2021",
  ],
  "zayo-group-holdings": [
    "Contrôle conjoint de fonds d'EQT (Luxembourg) et de Digital Colony (États-Unis), selon la décision de la Commission européenne de 2019",
    "Joint control by funds of EQT (Luxembourg) and Digital Colony (United States), according to the decision of the European Commission of 2019",
  ],
  nvl: ["Groupe français à capitaux privés, selon lui", "French group with private capital, by its own account"],
  "syndicat-mixte-somme-numerique": [
    "Syndicat mixte, organisme public local",
    "Joint association of public bodies, local public body",
  ],
  "syndicat-mixte-manche-numerique": [
    "Syndicat mixte, organisme public local",
    "Joint association of public bodies, local public body",
  ],
  orange: ["société cotée", "listed company"],
  fcb: [
    "personnes physiques (une famille), selon le document d'enregistrement universel 2025 de Cegedim",
    "individuals (a family), according to Cegedim’s 2025 universal registration document",
  ],
  worldline: [
    "société cotée ; au 30/06/2026, aucun actionnaire n'a la majorité : le premier du tableau de la société, Bpifrance, a 10,7 % des droits de vote, et aucun pacte ni action de concert n'est mentionné (rapport financier semestriel 2026)",
    "listed company; at 30 June 2026, no shareholder holds a majority: the first in the company’s own table, Bpifrance, has 10.7% of the voting rights, and no shareholders’ agreement or concerted action is mentioned (2026 half-year financial report)",
  ],
  "france-travail": ["établissement public de l'État", "public body of the French state"],
  antemeta: [
    "société indépendante, selon elle ; actionnaires non publiés",
    "independent company, by its own account; shareholders not published",
  ],
  dri: ["salariés (personnes physiques)", "employees (individuals)"],
  hcl: ["établissement public de santé", "public health institution"],
  acoss: ["établissement public national", "national public body"],
  "next-alt": [
    "une personne physique (comptes 2025 d'Altice France)",
    "one individual (Altice France’s 2025 accounts)",
  ],
  "groupe-industriel-marcel-dassault": [
    "société non cotée, contrôlée par des personnes physiques (document d'enregistrement universel 2025 de Dassault Systèmes) ; aucun parent qui la consolide, selon GLEIF",
    "unlisted company, controlled by individuals (Dassault Systèmes’ 2025 universal registration document); no parent that consolidates it, according to GLEIF",
  ],
  "amazon-com-inc": ["société cotée (Nasdaq, AMZN)", "listed company (Nasdaq, AMZN)"],
  maya: ["personnes physiques, selon GLEIF", "individuals, according to GLEIF"],
  "hetzner-online": [
    "société non cotée ; aucun parent qui la consolide, selon GLEIF",
    "unlisted company; no parent that consolidates it, according to GLEIF",
  ],
  smile: ["personnes physiques, selon GLEIF", "individuals, according to GLEIF"],
  "infomaniak-sa": [
    "fondation : la Fondation Infomaniak détient la majorité des droits de vote (par les actions A)",
    "foundation: the Infomaniak Foundation holds the majority of the voting rights (through the A shares)",
  ],
  "aqua-ray": ["personnes physiques, selon GLEIF", "individuals, according to GLEIF"],
  bouygues: [
    "société cotée ; aucun actionnaire ne la contrôle au sens de l'article L. 233-3 du code de commerce ; au 31/12/2025, SCDM, société contrôlée par des personnes physiques, a 29,3 % des droits de vote, et les cinq fonds d'épargne salariale, ensemble, 29,3 % aussi (document d'enregistrement universel 2025)",
    "listed company; no shareholder controls it within the meaning of Article L. 233-3 of the French Commercial Code; at 31 December 2025, SCDM, a company controlled by individuals, holds 29.3% of the voting rights, and the five employee savings funds together also hold 29.3% (2025 universal registration document)",
  ],
  "microsoft-corporation": ["société cotée (Nasdaq, MSFT)", "listed company (Nasdaq, MSFT)"],
  "united-internet": [
    "une personne physique, par des sociétés qu'elle contrôle : 54,37 % des droits de vote au 31/12/2025 (comptes consolidés 2025)",
    "one individual, through companies that person controls: 54.37% of the voting rights at 31 December 2025 (2025 consolidated accounts)",
  ],
  bbqasf: ["personnes physiques", "individuals"],
  "equinix-inc": ["aucun parent qui la consolide, selon GLEIF", "no parent that consolidates it, according to GLEIF"],
  cirso: ["organisme du régime général de la sécurité sociale", "body of the general social security scheme"],
  octopuce: ["personnes physiques", "individuals"],
  "atos-group": ["aucun parent qui la consolide, selon GLEIF", "no parent that consolidates it, according to GLEIF"],
  boscop: [
    "salariés (personnes physiques), société coopérative et participative",
    "employees (individuals), a cooperative and participatory company",
  ],
  cnam: ["établissement public national à caractère administratif", "national public body of an administrative nature"],
  ina: [
    "établissement public national à caractère industriel et commercial",
    "national public body of an industrial and commercial nature",
  ],
  "host-developpement": [
    "une famille (personnes physiques), qui la détient à 100 %",
    "a family (individuals), which owns 100% of it",
  ],
  senat: ["autorité constitutionnelle", "constitutional authority"],
  "strikwerda-investments-bv": [
    "family office néerlandais, contrôlé par des personnes physiques",
    "Dutch family office, controlled by individuals",
  ],
  "internet-privatstiftung-austria": [
    "fondation privée autrichienne (Privatstiftung) d'utilité publique : sans associés ni propriétaires, seulement des bénéficiaires",
    "Austrian private foundation (Privatstiftung) serving the public interest: no members or owners, only beneficiaries",
  ],
  "antin-elephant-bidco-bv": [
    "fonds d'infrastructure gérés par Antin (société de gestion de Paris), majoritaires, avec PGGM, minoritaire ; aucune société ne la consolide",
    "infrastructure funds managed by Antin (a management company in Paris), majority holders, with PGGM, a minority holder; no company consolidates it",
  ],
  "imagina-international": ["personnes physiques", "individuals"],
  oditop: [
    "Seven2, société de gestion de capital-investissement de Paris (ex-Apax Partners), actionnaire majoritaire depuis 2020",
    "Seven2, a private-equity management company in Paris (formerly Apax Partners), majority shareholder since 2020",
  ],
  "mk-netzdienste": ["personnes physiques", "individuals"],
  "its-participations": [
    "personnes physiques (un groupe familial, 48,48 % du capital, et une autre personne, 22,24 %), avec une participation minoritaire de BNP Paribas Développement (29,28 %), d'après l'avis de l'AMF du 10/01/2020",
    "individuals (a family group, 48.48% of the capital, and another person, 22.24%), with a minority stake held by BNP Paribas Développement (29.28%), according to the AMF notice of 10 January 2020",
  ],
  altitude: [
    "une famille (personnes physiques), majoritaire, d'après la Commission européenne (décision du 24/06/2021)",
    "a family (individuals), majority holder, according to the European Commission (decision of 24 June 2021)",
  ],
  "cisco-systems-inc": [
    "aucun parent qui la consolide, selon GLEIF",
    "no parent that consolidates it, according to GLEIF",
  ],
  "team-internet-group-plc": [
    "société cotée (AIM de Londres, d'après la page de Key-Systems) ; aucun parent qui la consolide, selon GLEIF",
    "listed company (AIM in London, according to the Key-Systems page); no parent that consolidates it, according to GLEIF",
  ],
  afnic: [
    "association à but non lucratif, régie par la loi du 1er juillet 1901",
    "non-profit association, governed by the law of 1 July 1901",
  ],
  "etix-everywhere-holding-france": [
    "contrôle conjoint de deux fonds, Infranity (contrôlé par un groupe d'assurance italien) et Eurazeo Transition Infrastructure Fund (contrôlé par Eurazeo, France), selon la Commission européenne (décision du 14/08/2024)",
    "joint control by two funds, Infranity (controlled by an Italian insurance group) and Eurazeo Transition Infrastructure Fund (controlled by Eurazeo, France), according to the European Commission (decision of 14 August 2024)",
  ],
  "proofpoint-inc": [
    "fonds gérés par Thoma Bravo (États-Unis) depuis 2021, selon Thoma Bravo",
    "funds managed by Thoma Bravo (United States) since 2021, according to Thoma Bravo",
  ],
  "digicert-inc": ["aucun parent qui la consolide, selon GLEIF", "no parent that consolidates it, according to GLEIF"],
  "koesio-groupe": [
    "contrôle conjoint de Montefiore Investment et d'une famille (personnes physiques), selon l'Autorité de la concurrence (décision du 17/11/2023) ; depuis 2023, des fonds minoritaires (25 % ensemble) et les salariés (6,14 %), d'après la société",
    "joint control by Montefiore Investment and a family (individuals), according to the Autorité de la concurrence (decision of 17 November 2023); since 2023, minority funds (25% together) and the employees (6.14%), according to the company",
  ],
  "the-constant-company-llc": ["personnes physiques", "individuals"],
  "consortium-garr": [
    "association reconnue de droit italien (articles 14 et suivants du code civil), sans but lucratif ; ses membres ne sont pas des actionnaires",
    "association recognised under Italian law (Articles 14 et seq. of the Civil Code), non-profit; its members are not shareholders",
  ],
  "gtt-communications-inc": [
    "fonds d'investissement : des fonds gérés par quatre sociétés de gestion détiennent ensemble la majorité des fonds propres (communiqué de GTT du 03/01/2023), sans société mère nommée ; la part de chacun n'est pas donnée",
    "investment funds: funds managed by four management companies together hold the majority of the equity (GTT press release of 3 January 2023), with no parent company named; each one’s share is not given",
  ],
  "deutsche-telekom-ag": [
    "société cotée, capital dispersé : aucun actionnaire n'a la majorité (au 30/09/2026, d'après la page d'actionnariat de la société : flottant 71,41 %, Bund 14,22 %, KfW 14,37 %) ; aucun parent qui la consolide, selon GLEIF",
    "listed company, widely held: no shareholder has a majority (at 30 September 2026, according to the company’s shareholder page: free float 71.41%, Bund 14.22%, KfW 14.37%); no parent that consolidates it, according to GLEIF",
  ],
  "noris-network-ag": [
    "société anonyme non cotée, gérée par ses propriétaires, d'après la déclaration de la société elle-même ; aucune société au-dessus n'est écrite",
    "unlisted public limited company, managed by its owners, according to the company’s own statement; no company above it is stated",
  ],
  luminess: [
    "une famille (personnes physiques), d'après la seule déclaration « entreprise familiale » de la société elle-même (rapport de responsabilité sociétale de mars 2026) ; la famille n'est pas nommée, aucune société au-dessus n'est écrite",
    "a family (individuals), according to the company’s own “family business” statement alone (March 2026 corporate social responsibility report); the family is not named, no company above it is stated",
  ],
  "retarus-gmbh": [
    "une famille (personnes physiques), d'après la seule déclaration « family-owned company » de la société elle-même (rapport ESG de mars 2026) ; la famille n'est pas nommée, aucune société au-dessus n'est écrite",
    "a family (individuals), according to the company’s own “family-owned company” statement alone (March 2026 ESG report); the family is not named, no company above it is stated",
  ],
  "groupe-lws": ["personnes physiques", "individuals"],
  "tele2-ab": [
    "société cotée, capital dispersé : son premier actionnaire détient 27,0 % des droits de vote au 31/12/2025, sans majorité, et aucun autre plus de 10 % des actions (rapport annuel de la société)",
    "listed company, widely held: its largest shareholder holds 27.0% of the voting rights at 31 December 2025, without a majority, and no other holds more than 10% of the shares (the company’s annual report)",
  ],
  "automattic-inc": [
    "société non cotée et indépendante, selon elle ; actionnaires et parts non publiés",
    "unlisted and independent company, by its own account; shareholders and stakes not published",
  ],
  "conseil-de-l-europe": [
    "organisation internationale intergouvernementale, créée par un traité entre États (Statut de 1949)",
    "intergovernmental international organisation, created by a treaty between States (1949 Statute)",
  ],
  "wiit-fin-srl": [
    "une personne physique, indirectement (déclaration de WIIT S.p.A. dans son rapport de gouvernement d'entreprise 2025) ; la personne n'est pas nommée",
    "one individual, indirectly (declaration by WIIT S.p.A. in its 2025 corporate governance report); the person is not named",
  ],
  "commission-europeenne": [
    "institution de l'Union européenne, d'après le portail officiel de l'Union",
    "institution of the European Union, according to the Union’s official portal",
  ],
  "dhh-spa": [
    "société cotée (Euronext Growth Milan) dont les actionnaires de plus de 5 % sont trois personnes physiques et un fonds géré par une société de gestion, d'après son communiqué du 10/04/2026",
    "listed company (Euronext Growth Milan) whose shareholders above 5% are three individuals and a fund managed by a management company, according to its press release of 10 April 2026",
  ],
  "godaddy-inc": [
    "société cotée, capital dispersé : aucun actionnaire n'a la majorité (procuration de 2026 : Vanguard 14,3 %, BlackRock 10,7 %)",
    "listed company, widely held: no shareholder has a majority (2026 proxy statement: Vanguard 14.3%, BlackRock 10.7%)",
  ],
  inrs: [
    "association loi 1901 déclarée au Journal officiel du 3 mai 1968 ; ses membres ne sont pas des actionnaires",
    "association under the law of 1901, declared in the Journal officiel of 3 May 1968; its members are not shareholders",
  ],
  "imt-atlantique": [
    "école de l'Institut Mines-Télécom (SIREN 180092025), établissement public à caractère scientifique, culturel et professionnel",
    "school of the Institut Mines-Télécom (SIREN 180092025), public body of a scientific, cultural and professional nature",
  ],
  "ocom-bv": ["personnes physiques néerlandaises, selon le groupe", "Dutch individuals, according to the group"],
  "proton-foundation": [
    "fondation suisse à but non lucratif (« a Swiss nonprofit », d'après Proton AG) ; aucun propriétaire n'est écrit",
    "Swiss non-profit foundation (“a Swiss nonprofit”, according to Proton AG); no owner is stated",
  ],
  "sas-lyon-539797936": [
    "une famille (personnes physiques), d'après la déclaration du groupe Nubevia (« holding familiale ») et celle de l'entité à GLEIF ; la famille n'est pas nommée",
    "a family (individuals), according to the Nubevia group’s statement (“holding familiale”) and the entity’s statement to GLEIF; the family is not named",
  ],
  "cloud-dns-ltd": [
    "société à responsabilité limitée dont les trois associés sont des personnes physiques de Bulgarie, d'après l'état du registre du commerce bulgare au 10/12/2026",
    "limited liability company whose three partners are individuals from Bulgaria, according to the Bulgarian commercial register as of 10 December 2026",
  ],
  cnaf: ["établissement public national à caractère administratif", "national public body of an administrative nature"],
  "red-es": [
    "entité publique d'entreprise (entidad pública empresarial), rattachée à un ministère de l'État espagnol, d'après sa politique de qualité du 28/10/2025",
    "public business entity (entidad pública empresarial), attached to a ministry of the Spanish state, according to its quality policy of 28 October 2025",
  ],
  "telia-company-ab": [
    "société cotée, sans actionnaire majoritaire : l'État suédois en est le premier actionnaire, avec 41,06 % du capital au 31/12/2025 (rapport annuel 2025 de la société)",
    "listed company, with no majority shareholder: the Swedish state is its largest shareholder, with 41.06% of the capital at 31 December 2025 (the company’s 2025 annual report)",
  ],
  "swisscom-ag": [
    "Confédération suisse (État), majoritaire : 50,95 % du capital au 31/12/2025, d'après le rapport annuel de Swisscom",
    "Swiss Confederation (the Swiss state), majority holder: 50.95% of the capital at 31 December 2025, according to Swisscom’s annual report",
  ],
  "lumen-technologies-inc": [
    "société cotée, capital dispersé : aucun actionnaire n'a la majorité (procuration de 2026 : trois actionnaires au-delà de 5 %, à 13,3 %, 10,6 % et 5,3 %)",
    "listed company, widely held: no shareholder has a majority (2026 proxy statement: three shareholders above 5%, at 13.3%, 10.6% and 5.3%)",
  ],
  "ntt-corp": [
    "société cotée, sans actionnaire majoritaire : l'État japonais, par le ministre des Finances, en est le premier actionnaire, avec 35,83 % des actions en circulation (hors actions propres) et des droits de vote, et le rapport dit qu'il peut y exercer une influence considérable (rapport de valeurs mobilières du 41e exercice, clos le 31/03/2026)",
    "listed company, with no majority shareholder: the Japanese state, through the Minister of Finance, is its largest shareholder, with 35.83% of the shares outstanding (excluding treasury shares) and of the voting rights, and the report says it can exercise considerable influence over it (securities report for the 41st fiscal year, ended 31 March 2026)",
  ],
  lumii: [
    "institut scientifique de l'Université de Lettonie, personne publique dérivée, d'après la page de l'Université",
    "scientific institute of the University of Latvia, a derived public person, according to the University’s page",
  ],
  vnpt: [
    "entreprise d'État (« State-Owned Enterprise », d'après la présentation du groupe de novembre 2025) : l'État vietnamien est au sommet, sa part n'est pas chiffrée",
    "State-owned enterprise (“State-Owned Enterprise”, according to the group’s November 2025 presentation): the Vietnamese state is at the top, its share is not quantified",
  ],
  "opt-polynesie-francaise": [
    "établissement public à caractère industriel et commercial (EPIC) de la Polynésie française, collectivité d'outre-mer de la République française ; entité tête du groupe d'après son rapport d'activité 2023",
    "public body of an industrial and commercial nature (EPIC) of French Polynesia, an overseas collectivity of the French Republic; head entity of the group according to its 2023 activity report",
  ],
  "4ig-plc": [
    "une personne physique, majoritaire : 52,7 % du capital, par ses sociétés d'investissement et ses fonds, d'après le rapport annuel consolidé 2025 de la société ; la personne n'est pas nommée",
    "one individual, majority holder: 52.7% of the capital, through that person’s investment companies and funds, according to the company’s 2025 consolidated annual report; the person is not named",
  ],
  "n-able-inc": [
    "contrôle commun de Silver Lake et de Thoma Bravo, deux sociétés de gestion, par leurs fonds : 32,6 % et 26,6 % du capital, 59,2 % des voix au 01/04/2026, d'après la société",
    "joint control by Silver Lake and Thoma Bravo, two management companies, through their funds: 32.6% and 26.6% of the capital, 59.2% of the votes at 1 April 2026, according to the company",
  ],
  "kyberio-gmbh": [
    "société dirigée par ses propriétaires (« inhabergeführt »), d'après sa propre page d'accueil ; aucune société au-dessus n'est écrite",
    "company run by its owners (“inhabergeführt”), according to its own home page; no company above it is stated",
  ],
  "fortinet-inc": [
    "société cotée, capital dispersé : aucun actionnaire n'a la majorité (procuration de 2026 : BlackRock 7,4 % ; administrateurs et dirigeants, ensemble, 17,6 %)",
    "listed company, widely held: no shareholder has a majority (2026 proxy statement: BlackRock 7.4%; directors and officers together, 17.6%)",
  ],
  "cogent-communications-holdings": [
    "société cotée, capital dispersé : aucun actionnaire n'a la majorité (procuration de 2026 : BlackRock 14,1 %, Vanguard 10,1 %, Turtle Creek Asset Management 8,1 %)",
    "listed company, widely held: no shareholder has a majority (2026 proxy statement: BlackRock 14.1%, Vanguard 10.1%, Turtle Creek Asset Management 8.1%)",
  ],
  "overkill-alpha-sro": [
    "une personne physique, unique associée, d'après les comptes de sa filiale britannique",
    "one individual, sole partner, according to the accounts of its British subsidiary",
  ],
  "dif-value-add-iv": [
    "fonds d'investissement (coopérative néerlandaise) qu'aucune société ne consolide, selon sa déclaration à GLEIF",
    "investment fund (Dutch cooperative) that no company consolidates, according to its declaration to GLEIF",
  ],
  "mimecast-holding-company-limited": [
    "société non cotée, détenue par Permira depuis mai 2022, d'après la page « FAQs » de la société",
    "unlisted company, owned by Permira since May 2022, according to the company’s “FAQs” page",
  ],
  "claranet-international-limited": [
    "société de Jersey, mère ultime du groupe Claranet selon les administrateurs de Claranet Group Limited ; elle est contrôlée par des entités constituées au profit d'une famille (comptes de l'exercice clos le 30/06/2025)",
    "company of Jersey, ultimate parent of the Claranet group according to the directors of Claranet Group Limited; it is controlled by entities set up for the benefit of a family (accounts for the year ended 30 June 2025)",
  ],
  // Added on 14/12/2026.
  "france-retail-holdings": [
    "holding luxembourgeoise ; au-dessus, des sociétés de détention contrôlées par une personne physique (document d'enregistrement universel 2024 de Casino)",
    "Luxembourg holding company; above it, holding companies controlled by an individual (Casino's 2024 universal registration document)",
  ],
  "caisse-des-depots": [
    "établissement public (personne morale de droit administratif, selon Sirene)",
    "public institution (a legal person under administrative law, according to Sirene)",
  ],
  edizione: ["personnes physiques, selon GLEIF", "individuals, according to GLEIF"],
  "groupe-isa": ["personnes physiques, selon GLEIF", "individuals, according to GLEIF"],
  mipih: ["groupement d'intérêt public", "public consortium (GIP)"],
  "block-inc": ["aucune société ne la consolide, selon GLEIF", "no company consolidates it, according to GLEIF"],
  "squarespace-inc": [
    "fonds conseillés par Permira (société de gestion) depuis 2024, selon Squarespace",
    "funds advised by Permira (a management company) since 2024, according to Squarespace",
  ],
  // Added on 14/12/2026.
  "chevrillon-compagnie": [
    "personnes physiques : deux familles détiennent l'essentiel du capital, selon le Groupe Chevrillon",
    "individuals: two families hold most of the capital, according to Groupe Chevrillon",
  ],
  ibm: [
    "cotée à New York ; aucune société ne la consolide, selon GLEIF",
    "listed in New York; no company consolidates it, according to GLEIF",
  ],
  "rackspace-technology": [
    "cotée au Nasdaq ; des fonds gérés par des sociétés liées à Apollo ont environ 52,0 % des droits de vote, selon sa circulaire de vote 2026",
    "listed on Nasdaq; funds managed by affiliates of Apollo hold about 52.0% of the voting rights, according to its 2026 proxy statement",
  ],
  "tucows-inc": [
    "société cotée, capital dispersé : aucun actionnaire n'a la majorité (circulaire de vote 2026 : le premier actionnaire a 19,0 % ; dirigeants et administrateurs, ensemble, 8,4 %)",
    "listed company, dispersed capital: no shareholder holds the majority (2026 proxy statement: the largest shareholder holds 19.0%; executives and directors together, 8.4%)",
  ],
  adsn: [
    "association déclarée (catégorie juridique 9220) ; ses membres ne sont pas des actionnaires",
    "registered association (legal category 9220); its members are not shareholders",
  ],
  "grand-besancon-metropole": [
    "communauté urbaine, établissement public de coopération intercommunale (catégorie juridique 7343)",
    "urban community, a public body for cooperation between municipalities (legal category 7343)",
  ],
  eyona: ["une personne physique, seule actionnaire (en 2021)", "one individual, sole shareholder (in 2021)"],
  alwaysdata: ["personnes physiques (quatre associés)", "individuals (four partners)"],
  ozinvest: [
    "personnes physiques, avec deux sociétés civiles (dix associés en septembre 2022)",
    "individuals, with two civil-law partnerships (ten partners in September 2022)",
  ],
  "neuronnexion-scop": ["ses salariés (société coopérative de production)", "its employees (a workers’ cooperative)"],
  "oracle-corporation": [
    "capital dispersé : le premier actionnaire, une personne physique, a environ 38 %, sans majorité (2026)",
    "widely held capital: the largest shareholder, an individual, has about 38%, without a majority (2026)",
  ],
  altinea: ["personnes physiques (quatre associés)", "individuals (four partners)"],
  "sitec-corse": [
    "Collectivité de Corse, actionnaire majoritaire (55,6 % en février 2024) ; société d'économie mixte",
    "the Collectivity of Corsica, majority shareholder (55.6% in February 2024); a semi-public company",
  ],
  enix: [
    "quatre personnes physiques, avec une société minoritaire ; aucune majorité",
    "four individuals, with a minority company; no majority",
  ],
  mezcalito: ["ses salariés (société coopérative de production)", "its employees (a workers’ cooperative)"],
  "gigalis-gip": ["groupement d'intérêt public", "public interest group"],
  "mono-solutions-aps": [
    "trois éditeurs européens à parts égales depuis le 09/01/2025 : FCR Media, 1881 Group et heise",
    "three European publishers in equal shares since 9 January 2025: FCR Media, 1881 Group and heise",
  ],
  "wix-com-ltd": [
    "capital dispersé : le premier actionnaire, un gestionnaire de fonds, a 10,9 % (31/01/2026)",
    "widely held capital: the largest shareholder, a fund manager, has 10.9% (31 January 2026)",
  ],
  "netscout-systems-inc": [
    "cotée à New York (Nasdaq) ; capital dispersé : le premier actionnaire, un gestionnaire de fonds, a 14,59 % (juillet 2026)",
    "listed in New York (Nasdaq); widely held capital: the largest shareholder, a fund manager, has 14.59% (July 2026)",
  ],
  "sakura-internet-inc": [
    "capital dispersé : le premier actionnaire, une société de négoce japonaise, a 14,79 % (30/09/2026)",
    "widely held capital: the largest shareholder, a Japanese trading house, has 14.79% (30 September 2026)",
  ],
  "gmo-internet-group": [
    "aucune majorité : le premier actionnaire, la société d'une personne physique, a 33,27 % (septembre 2026)",
    "no majority: the largest shareholder, the company of an individual, has 33.27% (September 2026)",
  ],
  "groupe-alsatis": [
    "sept personnes physiques et deux fonds gérés par Ardian France ; aucune majorité n'est écrite",
    "seven individuals and two funds managed by Ardian France; no majority is written",
  ],
  "amedia-solutions": [
    "une personne physique, à 88,88 %, avec trois fonds minoritaires",
    "one individual, at 88.88%, with three minority funds",
  ],
  ladn: [
    "de nombreux associés, d'abord les salariés du groupe Nameshield, avec un fonds de dotation minoritaire (10 %)",
    "many partners, first of all the employees of the Nameshield group, with a minority endowment fund (10%)",
  ],
  "ielo-liazo-group": [
    "huit personnes physiques et une société néerlandaise, IELO Fiber B.V. ; aucune majorité n'est écrite",
    "eight individuals and a Dutch company, IELO Fiber B.V.; no majority is written",
  ],
  "sas-chaponost-938110962": ["deux personnes physiques, à parts égales", "two individuals, in equal shares"],
  "sas-valence-850607300": ["personnes physiques", "individuals"],
  vinci: [
    "capital dispersé : le premier actionnaire, un gestionnaire de fonds, a 8,8 % (2025)",
    "widely held capital: the largest shareholder, a fund manager, has 8.8% (2025)",
  ],
  "canal-plus-sa": [
    "capital dispersé : Bolloré SE, premier actionnaire, a 31 % et n'en a pas le contrôle, d'après la société (2024)",
    "widely held capital: Bolloré SE, the largest shareholder, has 31% and does not control it, according to the company (2024)",
  ],
  "shm-lightning-investors-llc": [
    "non connu : la société n'a pas publié ses associés",
    "not known: the company has not published its members",
  ],
  "corilis-digital-infrastructure-limited": [
    "société d'investissement cotée à Londres, au capital dispersé",
    "investment company listed in London, with widely held capital",
  ],
  "redhalo-jersey-topco-limited": [
    "des fonds gérés par Cinven (Royaume-Uni), d'après les comptes 2025 d'une société du groupe",
    "funds managed by Cinven (United Kingdom), according to the 2025 accounts of a company of the group",
  ],
  "team-blue-equityco-sarl": [
    "des fonds gérés par Hg (Royaume-Uni), d'après une décision de la Commission européenne de 2022",
    "funds managed by Hg (United Kingdom), according to a decision of the European Commission of 2022",
  ],
  "bcpl-holdings-limited": [
    "aucune personne ni société à déclarer comme la contrôlant, d'après sa déclaration au registre britannique",
    "no person or company to declare as controlling it, according to its statement to the British register",
  ],
  "panther-commercial-holdings-lp": [
    "des fonds de Francisco Partners, établis aux îles Caïmans",
    "funds of Francisco Partners, established in the Cayman Islands",
  ],
  "dupleix-holding": [
    "deux sociétés à parts égales, K2H et OTT (50 % chacune)",
    "two companies in equal shares, K2H and OTT (50% each)",
  ],
  "departement-des-bouches-du-rhone": ["département (catégorie juridique 7220)", "department (legal category 7220)"],
  "federation-agirc-arrco": [
    "fédération d'institutions de retraite complémentaire (catégorie juridique 8130)",
    "federation of supplementary pension institutions (legal category 8130)",
  ],
  ird: ["établissement public national (catégorie juridique 7389)", "national public body (legal category 7389)"],
  "ville-de-paris": [
    "collectivité territoriale (catégorie juridique 7229)",
    "territorial authority (legal category 7229)",
  ],
  "regie-du-reseau-cable-du-haut-sundgau": [
    "régie d'une collectivité locale (catégorie juridique 4150)",
    "service run by a local authority (legal category 4150)",
  ],
  grenode: [
    "association déclarée (catégorie juridique 9220) ; ses membres ne sont pas des actionnaires",
    "registered association (legal category 9220); its members are not shareholders",
  ],
  "sib-gip": [
    "groupement d'intérêt public (catégorie juridique 7410)",
    "public consortium (GIP) (legal category 7410)",
  ],
  "collectivite-territoriale-de-martinique": [
    "collectivité territoriale (catégorie juridique 7229)",
    "territorial authority (legal category 7229)",
  ],
  "departement-de-la-manche": ["département (catégorie juridique 7220)", "department (legal category 7220)"],
  "criann-gip": [
    "groupement d'intérêt public (catégorie juridique 7410)",
    "public consortium (GIP) (legal category 7410)",
  ],
  "ap-hm": [
    "établissement public de santé (catégorie juridique 7364)",
    "public health institution (legal category 7364)",
  ],
  "commune-d-echirolles": ["commune (catégorie juridique 7210)", "commune (legal category 7210)"],
  "pro-btp": [
    "association déclarée (catégorie juridique 9220) ; ses membres ne sont pas des actionnaires",
    "registered association (legal category 9220); its members are not shareholders",
  ],
  "assemblee-nationale": [
    "autorité constitutionnelle (catégorie juridique 7111)",
    "constitutional body (legal category 7111)",
  ],
  "association-viviers-fibre": [
    "association déclarée (catégorie juridique 9220) ; ses membres ne sont pas des actionnaires",
    "registered association (legal category 9220); its members are not shareholders",
  ],
  "cc-du-pays-de-bitche": [
    "communauté de communes, établissement public de coopération intercommunale (catégorie juridique 7346)",
    "community of communes, a public body for cooperation between municipalities (legal category 7346)",
  ],
  onf: [
    "établissement public national à caractère industriel et commercial (catégorie juridique 4110)",
    "national public body of an industrial and commercial nature (legal category 4110)",
  ],
  sitpi: [
    "syndicat intercommunal, organisme public local (catégorie juridique 7345)",
    "joint body of communes, a local public body (legal category 7345)",
  ],
  "grenoble-alpes-metropole": [
    "métropole, établissement public de coopération intercommunale (catégorie juridique 7344)",
    "metropolitan authority, a public body for cooperation between municipalities (legal category 7344)",
  ],
  "gcs-e-sante-bretagne": [
    "groupement de coopération sanitaire (catégorie juridique 9900)",
    "consortium of health institutions (legal category 9900)",
  ],
  webu: ["ses salariés (société coopérative de production)", "its employees (a workers’ cooperative)"],
  "opt-nouvelle-caledonie": [
    "établissement public à caractère industriel et commercial (EPIC) de la Nouvelle-Calédonie, collectivité de la République française",
    "public body of an industrial and commercial nature (EPIC) of New Caledonia, a collectivity of the French Republic",
  ],
  cern: [
    "organisation internationale intergouvernementale : ses États membres ont une voix chacun au Conseil",
    "intergovernmental international organisation: its member states have one vote each in the Council",
  ],
  "hp-inc": ["aucun parent qui la consolide, selon GLEIF", "no parent that consolidates it, according to GLEIF"],
  "meta-platforms-inc": [
    "une personne physique, par la majorité des droits de vote (10-K, exercice 2025)",
    "one individual, through the majority of the voting rights (10-K, fiscal year 2025)",
  ],
  "njj-holding": [
    "une personne physique, dont elle est la société d'investissement, d'après Monaco Telecom",
    "one individual, whose investment company it is, according to Monaco Telecom",
  ],
  "post-luxembourg": [
    "établissement public luxembourgeois, créé par la loi du 10/08/1992",
    "public body of Luxembourg, set up by the law of 10 August 1992",
  ],
  "norlys-amba": ["ses adhérents (coopérative danoise)", "its members (a Danish cooperative)"],
  evolix: ["personnes physiques (deux associés)", "individuals (two shareholders)"],
  "artefact-sarl": ["personnes physiques (deux associés)", "individuals (two shareholders)"],
  wistee: ["personnes physiques (deux associés)", "individuals (two shareholders)"],
  "b2-network": ["personnes physiques (deux associés)", "individuals (two shareholders)"],
  kyxar: ["personnes physiques (trois associés)", "individuals (three shareholders)"],
  cmrp: ["personnes physiques (deux associés)", "individuals (two shareholders)"],
  privianet: ["personnes physiques (deux associés)", "individuals (two shareholders)"],
  ameos: ["personnes physiques (deux associés à parts égales)", "individuals (two shareholders with equal shares)"],
  "ecommerce-informatique-services": ["personnes physiques (deux associés)", "individuals (two shareholders)"],
  promatec: ["une personne physique, seule associée", "one individual, sole shareholder"],
  "telco-developpement": ["une personne physique, seule associée", "one individual, sole shareholder"],
  "sarl-lyon-429954514": ["personnes physiques (deux associés)", "individuals (two shareholders)"],
  fordhill: ["une personne physique, seule associée", "one individual, sole shareholder"],
  "zoreole-group": ["personnes physiques (deux associés)", "individuals (two shareholders)"],
  "wan-again": ["personnes physiques (trois associés)", "individuals (three shareholders)"],
  teicee: ["personnes physiques (trois associés)", "individuals (three shareholders)"],
  "planet-service": ["une personne physique, qui a la majorité", "one individual, who holds the majority"],
  "ppi-group": ["une personne physique, seule associée", "one individual, sole shareholder"],
  "it-investissement": ["personnes physiques (deux associés)", "individuals (two shareholders)"],
  ssf: ["personnes physiques (deux associés à parts égales)", "individuals (two shareholders with equal shares)"],
  "sarl-saint-laurent-blangy-347984080": [
    "plusieurs associés, dont trois sociétés à 26, 25 et 25 % : aucun n'a la majorité",
    "several shareholders, three of them companies with 26, 25 and 25%: none holds a majority",
  ],
  "pexys-group": ["personnes physiques (deux associés)", "individuals (two shareholders)"],
  eywa: ["une personne physique, seule associée", "one individual, sole shareholder"],
  "bdev-groupe-numains": ["une personne physique, qui a la majorité", "one individual, who holds the majority"],
  "netensia-investissements": [
    "personnes physiques (deux associés à parts égales)",
    "individuals (two shareholders with equal shares)",
  ],
  muona: [
    "société indépendante, selon elle ; deux associés",
    "independent company, by its own account; two shareholders",
  ],
  hanah: ["une personne physique, seule associée", "one individual, sole shareholder"],
};

/**
 * The statement in English, for the company whose statement is `francais`; null when it has no translation, or when the
 * statement was changed since it was translated.
 */
export function controleDetailEn(cle: string, francais: string): string | null {
  const paire = DETAIL[cle];
  return paire !== undefined && paire[0] === francais ? paire[1] : null;
}

/** The translations the module holds, for the test that checks them against the referential. */
export const TRADUCTIONS_DU_CONTROLE: Readonly<Record<string, readonly [string, string]>> = DETAIL;
