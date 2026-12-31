// Who controls a company, in plain words. The referential keeps the whole statement, with its
// sources and figures (referentiels/societes.json, « controle »); the pages say it in one short sentence, and a
// company's own page keeps the statement one click away. Nothing is added to what the statement says. A company that
// gains a statement gains its sentence here (tests/controles.test.ts).
import { natureDe } from "@/lib/donnees/nature";
import type { Langue } from "./langue";

const PARTICULIERS = ["Contrôlée par des particuliers.", "Controlled by private individuals."] as const;
const SALARIES = ["Contrôlée par ses salariés.", "Controlled by its employees."] as const;
const UNE_PERSONNE = ["Contrôlée par une seule personne.", "Controlled by one individual."] as const;
const SANS_MERE = ["Sans maison mère.", "No parent company."] as const;
const COTEE = ["Société cotée en bourse.", "Listed company."] as const;
const NASDAQ = ["Société cotée en bourse (Nasdaq).", "Listed company (Nasdaq)."] as const;
const SANS_MAJORITAIRE = [
  "Société cotée, sans actionnaire majoritaire.",
  "Listed company with no majority shareholder.",
] as const;
const NATIONAL = ["Établissement public national.", "National public body."] as const;
const SYNDICAT_MIXTE = ["Organisme public local (syndicat mixte).", "Local public body (syndicat mixte)."] as const;
const INDEPENDANTE = [
  "Société indépendante, selon elle ; actionnaires non publiés.",
  "Independent company, by its own account; shareholders not published.",
] as const;

/** [French, English], by the company's key in the referential. */
const PHRASES: Readonly<Record<string, readonly [string, string]>> = {
  "fbw-networks": ["Détenue à parts égales par deux sociétés.", "Owned in equal shares by two companies."],
  fortytwo: UNE_PERSONNE,
  "cloudflare-inc": ["Contrôlée par ses fondateurs.", "Controlled by its founders."],
  thales: [
    "Société cotée, contrôlée par l’État et Dassault Aviation.",
    "Listed company, controlled by the French state and Dassault Aviation.",
  ],
  dinum: [
    "Administration de l’État. L’autorité Ariane lui succède le 1er\u00a0janvier 2027.",
    "French government department. The Ariane authority succeeds it on 1\u00a0January 2027.",
  ],
  mae: ["Administration de l’État.", "French government department."],
  "ovh-groupe": ["Société cotée, contrôlée par une famille.", "Listed company, controlled by a family."],
  renater: ["Groupement d’intérêt public, opérateur de l’État.", "Public consortium working for the French state."],
  "syndicat-mixte-somme-numerique": SYNDICAT_MIXTE,
  "syndicat-mixte-manche-numerique": SYNDICAT_MIXTE,
  orange: COTEE,
  fcb: ["Contrôlée par une famille.", "Controlled by a family."],
  worldline: [
    "Société cotée : aucun actionnaire n’a la majorité des droits de vote.",
    "Listed company: no shareholder holds a majority of the voting rights.",
  ],
  "france-travail": ["Établissement public de l’État.", "Public body of the French state."],
  antemeta: INDEPENDANTE,
  muona: [
    "Société indépendante, selon elle ; deux associés.",
    "Independent company, by its own account; two shareholders.",
  ],
  dri: SALARIES,
  hcl: ["Établissement public de santé.", "Public health institution."],
  acoss: NATIONAL,
  "next-alt": UNE_PERSONNE,
  "groupe-industriel-marcel-dassault": [
    "Société non cotée, contrôlée par des particuliers.",
    "Unlisted company, controlled by private individuals.",
  ],
  "amazon-com-inc": NASDAQ,
  maya: PARTICULIERS,
  "hetzner-online": [
    "Société non cotée ; aucune maison mère déclarée.",
    "Unlisted company; no parent company declared.",
  ],
  smile: PARTICULIERS,
  "infomaniak-sa": ["Contrôlée par la fondation Infomaniak.", "Controlled by the Infomaniak Foundation."],
  "aqua-ray": PARTICULIERS,
  bouygues: ["Société cotée, sans actionnaire de contrôle.", "Listed company with no controlling shareholder."],
  "microsoft-corporation": NASDAQ,
  "united-internet": UNE_PERSONNE,
  bbqasf: PARTICULIERS,
  "equinix-inc": SANS_MERE,
  cirso: ["Organisme de la Sécurité sociale.", "Body of the French social security system."],
  octopuce: PARTICULIERS,
  "atos-group": SANS_MERE,
  boscop: ["Coopérative contrôlée par ses salariés.", "Cooperative controlled by its employees."],
  cnam: NATIONAL,
  ina: NATIONAL,
  "host-developpement": ["Détenue en entier par une famille.", "Wholly owned by a family."],
  senat: ["Institution prévue par la Constitution.", "Institution set up by the Constitution."],
  "strikwerda-investments-bv": ["Société d’investissement familiale.", "Family investment firm."],
  "internet-privatstiftung-austria": [
    "Fondation autrichienne d’utilité publique, sans propriétaire.",
    "Austrian public-benefit foundation with no owner.",
  ],
  "antin-elephant-bidco-bv": [
    "Détenue en majorité par des fonds gérés par Antin (Paris).",
    "Majority-owned by funds managed by Antin (Paris).",
  ],
  "imagina-international": PARTICULIERS,
  oditop: [
    "Détenue en majorité par la société de gestion Seven2 (Paris).",
    "Majority-owned by Seven2, a Paris private equity firm.",
  ],
  "mk-netzdienste": PARTICULIERS,
  "its-participations": [
    "Contrôlée par des particuliers ; BNP Paribas Développement est minoritaire.",
    "Controlled by private individuals; BNP Paribas Développement holds a minority.",
  ],
  altitude: ["Détenue en majorité par une famille.", "Majority-owned by a family."],
  "cisco-systems-inc": SANS_MERE,
  "team-internet-group-plc": ["Société cotée en bourse (Londres).", "Listed company (London)."],
  afnic: ["Association à but non lucratif.", "Non-profit association."],
  "digicert-inc": SANS_MERE,
  "the-constant-company-llc": PARTICULIERS,
  "consortium-garr": [
    "Association à but non lucratif, sans actionnaires.",
    "Non-profit association with no shareholders.",
  ],
  "gtt-communications-inc": [
    "Détenue en majorité par des fonds d’investissement.",
    "Majority-owned by investment funds.",
  ],
  "deutsche-telekom-ag": SANS_MAJORITAIRE,
  "noris-network-ag": [
    "Société non cotée, gérée par ses propriétaires, selon elle.",
    "Unlisted company run by its owners, by its own account.",
  ],
  luminess: ["Entreprise familiale, selon elle.", "Family business, by its own account."],
  "retarus-gmbh": ["Entreprise familiale, selon elle.", "Family business, by its own account."],
  "groupe-lws": PARTICULIERS,
  "tele2-ab": SANS_MAJORITAIRE,
  "conseil-de-l-europe": [
    "Organisation internationale créée par un traité entre États.",
    "International organisation set up by a treaty between states.",
  ],
  "wiit-fin-srl": ["Contrôlée indirectement par une seule personne.", "Indirectly controlled by one individual."],
  "commission-europeenne": ["Institution de l’Union européenne.", "Institution of the European Union."],
  inrs: ["Association à but non lucratif, sans actionnaires.", "Non-profit association with no shareholders."],
  "imt-atlantique": ["École publique de l’Institut Mines-Télécom.", "Public school of the Institut Mines-Télécom."],
  "proton-foundation": ["Fondation suisse à but non lucratif.", "Swiss non-profit foundation."],
  "sas-lyon-539797936": ["Entreprise familiale, selon son groupe.", "Family business, according to its group."],
  cnaf: NATIONAL,
  "red-es": ["Organisme public de l’État espagnol.", "Public body of the Spanish state."],
  "telia-company-ab": [
    "Société cotée ; l’État suédois est son premier actionnaire (41,06 %).",
    "Listed company; the Swedish state is its largest shareholder (41.06%).",
  ],
  "swisscom-ag": [
    "Contrôlée par la Confédération suisse (50,95 %).",
    "Controlled by the Swiss Confederation (50.95%).",
  ],
  "ntt-corp": [
    "Société cotée ; l’État japonais est son premier actionnaire (35,83 %).",
    "Listed company; the Japanese state is its largest shareholder (35.83%).",
  ],
  lumii: ["Institut de l’Université de Lettonie.", "Institute of the University of Latvia."],
  vnpt: ["Entreprise de l’État vietnamien.", "Vietnamese state-owned enterprise."],
  "opt-polynesie-francaise": ["Établissement public de la Polynésie française.", "Public body of French Polynesia."],
  "4ig-plc": ["Contrôlée par une seule personne (52,7 %).", "Controlled by one individual (52.7%)."],
  "overkill-alpha-sro": UNE_PERSONNE,
  "dif-value-add-iv": [
    "Fonds d’investissement : aucune société ne l’inclut dans ses comptes, selon lui.",
    "Investment fund; by its own account, no company includes it in its accounts.",
  ],
  "automattic-inc": [
    "Société non cotée et indépendante, selon elle.",
    "Unlisted, independent company, by its own account.",
  ],
  "ocom-bv": [
    "Contrôlée par des particuliers, selon le groupe.",
    "Controlled by private individuals, according to the group.",
  ],
  "cogent-communications-holdings": SANS_MAJORITAIRE,
  "lumen-technologies-inc": SANS_MAJORITAIRE,
  "godaddy-inc": SANS_MAJORITAIRE,
  "fortinet-inc": SANS_MAJORITAIRE,
  "mimecast-holding-company-limited": [
    "Société non cotée, détenue par Permira depuis 2022, selon Mimecast.",
    "Unlisted company, owned by Permira since 2022, according to Mimecast.",
  ],
  "etix-everywhere-holding-france": [
    "Contrôlée ensemble par deux fonds (Infranity et Eurazeo), selon la Commission européenne.",
    "Jointly controlled by two funds (Infranity and Eurazeo), per the European Commission.",
  ],
  "n-able-inc": [
    "Société cotée, contrôlée ensemble par deux sociétés de gestion, selon elle.",
    "Listed company, jointly controlled by two fund managers, by its own account.",
  ],
  "koesio-groupe": [
    "Contrôlée par Montefiore Investment et une famille, selon l’Autorité de la concurrence.",
    "Controlled by Montefiore Investment and a family, per the French competition authority.",
  ],
  "proofpoint-inc": [
    "Contrôlée par des fonds gérés par Thoma Bravo (États-Unis) depuis 2021, selon Thoma Bravo.",
    "Controlled by funds managed by Thoma Bravo (US) since 2021, according to Thoma Bravo.",
  ],
  "radware-ltd": [
    "Société cotée, sans actionnaire de contrôle, selon elle.",
    "Listed company with no controlling shareholder, by its own account.",
  ],
  "kyberio-gmbh": ["Dirigée par ses propriétaires, selon elle.", "Run by its owners, by its own account."],
  "claranet-international-limited": [
    "Contrôlée par des entités au profit d’une famille, selon les comptes du groupe.",
    "Controlled by entities set up for a family, per the group’s accounts.",
  ],
  "cloud-dns-ltd": [
    "Trois personnes physiques en sont les associées, selon le registre bulgare.",
    "Its three partners are individuals, per the Bulgarian register.",
  ],
  "dhh-spa": [
    "Société cotée ; trois personnes et un fonds détiennent plus de 5 %, selon elle.",
    "Listed company; three people and one fund hold over 5%, by its own account.",
  ],
  proxima: [
    "Détenue en majorité par des fonds gérés par Keensight Capital, selon ce dernier (2021).",
    "Majority-owned by funds managed by Keensight Capital, by the latter’s own account (2021).",
  ],
  ozinvest: [
    "Détenue par des particuliers et deux sociétés civiles.",
    "Owned by private individuals and two civil-law partnerships.",
  ],
  nvl: ["Groupe français à capitaux privés, selon lui.", "French group with private capital, by its own account."],
  "ordipat-sas": [
    "Huit cabinets français de propriété industrielle en sont les associés, selon elle.",
    "Eight French industrial-property firms are its partners, by its own account.",
  ],
  "zayo-group-holdings": [
    "Contrôlée ensemble par des fonds d’EQT et Digital Colony, selon la Commission européenne.",
    "Jointly controlled by funds of EQT and Digital Colony, per the European Commission.",
  ],
  // Added on 14/12/2026.
  "france-retail-holdings": [
    "Holding luxembourgeoise, contrôlée par une seule personne à travers d’autres sociétés.",
    "Luxembourg holding company, controlled by one individual through other companies.",
  ],
  "caisse-des-depots": ["Établissement public.", "Public body."],
  edizione: PARTICULIERS,
  "groupe-isa": PARTICULIERS,
  mipih: ["Groupement d’intérêt public.", "Public consortium (GIP)."],
  "block-inc": SANS_MERE,
  "squarespace-inc": [
    "Contrôlée par des fonds conseillés par Permira depuis 2024.",
    "Controlled by funds advised by Permira since 2024.",
  ],
  // Added on 14/12/2026.
  "chevrillon-compagnie": [
    "Détenue surtout par des familles, selon son groupe.",
    "Mostly owned by families, according to its group.",
  ],
  ibm: COTEE,
  "rackspace-technology": [
    "Société cotée, contrôlée par des fonds d’Apollo, selon elle.",
    "Listed company, controlled by Apollo funds, by its own account.",
  ],
  "tucows-inc": SANS_MAJORITAIRE,
  adsn: ["Association déclarée, sans actionnaires.", "Registered association with no shareholders."],
  "grand-besancon-metropole": [
    "Établissement public local (communauté urbaine).",
    "Local public body (an urban community).",
  ],
  eyona: UNE_PERSONNE,
  alwaysdata: PARTICULIERS,
  "neuronnexion-scop": SALARIES,
  "oracle-corporation": SANS_MAJORITAIRE,
  altinea: PARTICULIERS,
  "sitec-corse": [
    "Société d’économie mixte, contrôlée par la Collectivité de Corse.",
    "Semi-public company, controlled by the Collectivity of Corsica.",
  ],
  enix: [
    "Détenue par des particuliers, avec une société minoritaire.",
    "Owned by private individuals; one company holds a minority.",
  ],
  mezcalito: SALARIES,
  "gigalis-gip": ["Groupement d’intérêt public.", "Public consortium (GIP)."],
  "mono-solutions-aps": [
    "Détenue à parts égales par trois éditeurs européens.",
    "Owned in equal shares by three European publishers.",
  ],
  "wix-com-ltd": SANS_MAJORITAIRE,
  "netscout-systems-inc": SANS_MAJORITAIRE,
  "sakura-internet-inc": SANS_MAJORITAIRE,
  "gmo-internet-group": SANS_MAJORITAIRE,
  "groupe-alsatis": [
    "Détenue par des particuliers et deux fonds, sans majorité connue.",
    "Owned by private individuals and two funds, with no known majority.",
  ],
  "amedia-solutions": UNE_PERSONNE,
  ladn: ["Détenue d’abord par les salariés de son groupe.", "Owned mainly by the employees of its group."],
  "ielo-liazo-group": [
    "Détenue par des particuliers et une société, sans majorité connue.",
    "Owned by private individuals and one company, with no known majority.",
  ],
  "sas-chaponost-938110962": [
    "Détenue à parts égales par deux personnes.",
    "Owned in equal shares by two individuals.",
  ],
  "sas-valence-850607300": PARTICULIERS,
  vinci: SANS_MAJORITAIRE,
  "canal-plus-sa": [
    "Société cotée ; Bolloré SE, premier actionnaire, n’en a pas le contrôle, selon elle.",
    "Listed company; by its own account, not controlled by its largest shareholder, Bolloré SE.",
  ],
  "shm-lightning-investors-llc": ["Associés non publiés.", "Members not published."],
  "corilis-digital-infrastructure-limited": SANS_MAJORITAIRE,
  "redhalo-jersey-topco-limited": [
    "Contrôlée par des fonds gérés par Cinven, selon les comptes du groupe.",
    "Controlled by funds managed by Cinven, according to the group’s accounts.",
  ],
  "team-blue-equityco-sarl": [
    "Contrôlée par des fonds gérés par Hg, selon la Commission (décision de 2022).",
    "Controlled by funds managed by Hg, according to the Commission (2022 decision).",
  ],
  "bcpl-holdings-limited": [
    "Personne ne la contrôle, selon sa déclaration au registre britannique.",
    "No one controls it, by its own statement to the British register.",
  ],
  "panther-commercial-holdings-lp": [
    "Contrôlée par des fonds de Francisco Partners.",
    "Controlled by funds of Francisco Partners.",
  ],
  "dupleix-holding": ["Détenue à parts égales par deux sociétés.", "Owned in equal shares by two companies."],
  "departement-des-bouches-du-rhone": ["Département français.", "French local authority (a département)."],
  "federation-agirc-arrco": [
    "Organisme de retraite complémentaire, sans actionnaires.",
    "Supplementary pension body with no shareholders.",
  ],
  ird: ["Établissement public national.", "National public body."],
  "ville-de-paris": ["Collectivité territoriale.", "French territorial authority."],
  "regie-du-reseau-cable-du-haut-sundgau": [
    "Organisme public local (régie d’une collectivité).",
    "Local public body (run by a local authority).",
  ],
  grenode: ["Association déclarée, sans actionnaires.", "Registered association with no shareholders."],
  "sib-gip": ["Groupement d’intérêt public.", "Public consortium (GIP)."],
  "collectivite-territoriale-de-martinique": ["Collectivité territoriale.", "French territorial authority."],
  "departement-de-la-manche": ["Département français.", "French local authority (a département)."],
  "criann-gip": ["Groupement d’intérêt public.", "Public consortium (GIP)."],
  "ap-hm": ["Établissement public de santé.", "Public health institution."],
  "commune-d-echirolles": ["Commune française.", "French commune."],
  "pro-btp": ["Association déclarée, sans actionnaires.", "Registered association with no shareholders."],
  "assemblee-nationale": ["Autorité constitutionnelle.", "Constitutional body."],
  "association-viviers-fibre": [
    "Association déclarée, sans actionnaires.",
    "Registered association with no shareholders.",
  ],
  "cc-du-pays-de-bitche": [
    "Établissement public local (communauté de communes).",
    "Local public body (a community of communes).",
  ],
  onf: ["Établissement public national.", "National public body."],
  sitpi: ["Organisme public local (syndicat intercommunal).", "Local public body (a joint body of communes)."],
  "grenoble-alpes-metropole": [
    "Établissement public local (métropole).",
    "Local public body (a metropolitan authority).",
  ],
  "gcs-e-sante-bretagne": [
    "Groupement d’établissements de santé, sans actionnaires.",
    "Consortium of health institutions, with no shareholders.",
  ],
  webu: SALARIES,
  "opt-nouvelle-caledonie": ["Établissement public de la Nouvelle-Calédonie.", "Public body of New Caledonia."],
  cern: [
    "Organisation internationale, gouvernée par ses États membres.",
    "International organisation, governed by its member states.",
  ],
  "hp-inc": SANS_MERE,
  "meta-platforms-inc": ["Société cotée, contrôlée par son fondateur.", "Listed company, controlled by its founder."],
  "njj-holding": UNE_PERSONNE,
  "post-luxembourg": ["Établissement public luxembourgeois.", "Public body of Luxembourg."],
  "norlys-amba": ["Coopérative, détenue par ses adhérents.", "Cooperative, owned by its members."],
  evolix: PARTICULIERS,
  "artefact-sarl": PARTICULIERS,
  wistee: PARTICULIERS,
  "b2-network": PARTICULIERS,
  kyxar: PARTICULIERS,
  cmrp: PARTICULIERS,
  privianet: PARTICULIERS,
  ameos: PARTICULIERS,
  "ecommerce-informatique-services": PARTICULIERS,
  promatec: UNE_PERSONNE,
  "telco-developpement": UNE_PERSONNE,
  "sarl-lyon-429954514": PARTICULIERS,
  fordhill: UNE_PERSONNE,
  "zoreole-group": PARTICULIERS,
  "wan-again": PARTICULIERS,
  teicee: PARTICULIERS,
  "planet-service": UNE_PERSONNE,
  "ppi-group": UNE_PERSONNE,
  "it-investissement": PARTICULIERS,
  ssf: PARTICULIERS,
  "sarl-saint-laurent-blangy-347984080": [
    "Plusieurs associés, dont trois sociétés ; aucun n’a la majorité.",
    "Several shareholders, three of them companies; none holds a majority.",
  ],
  "pexys-group": PARTICULIERS,
  eywa: UNE_PERSONNE,
  "bdev-groupe-numains": UNE_PERSONNE,
  "netensia-investissements": PARTICULIERS,
  hanah: UNE_PERSONNE,
};

/** The French typography of the site: a non-breaking space before « % » and before « ; : ». */
const typographie = (t: string): string => t.replace(/ ([;:])/g, " $1").replace(/ %/g, " %");

/** The sentence of a company, or null when none is written: its whole statement is then the only thing to show. */
export function controleSimple(cle: string, langue: Langue): string | null {
  const phrase = Object.hasOwn(PHRASES, cle) ? PHRASES[cle] : undefined;
  if (phrase === undefined) return null;
  return langue === "en" ? phrase[1] : typographie(phrase[0]);
}

/** English sentences that start with a proper adjective keep their capital. */
const NOM_PROPRE = /^(?:Luxembourg|French|Swiss|Austrian|Vietnamese|European|Spanish|Latvian|Japanese|Swedish)\b/;

/**
 * The sentence for a company of the day's index. The published statement is the one of the head of its chain
 * (pipeline/societes.ts): for a subsidiary the sentence names that parent, so nothing is said of the subsidiary itself.
 */
export function phraseDeControle(
  cle: string,
  societe: { mere: string | null; maillons: readonly { cle: string; nom: string }[]; controle: string | null },
  langue: Langue,
): string | null {
  const tete = societe.mere ?? cle;
  const phrase = controleSimple(tete, langue);
  if (phrase === null || tete === cle) return phrase;
  const nom = societe.maillons.find((m) => m.cle === tete)?.nom;
  if (nom === undefined) return null;
  // « X, its parent: no parent company » would read oddly: the parent's name says it.
  // « Equinix, Inc. » already ends with its period.
  const point = nom.endsWith(".") ? "" : ".";
  if (PHRASES[tete] === SANS_MERE)
    return langue === "en" ? `Parent company: ${nom}${point}` : `Maison mère\u00a0: ${nom}${point}`;
  const suite = NOM_PROPRE.test(phrase) ? phrase : phrase.charAt(0).toLowerCase() + phrase.slice(1);
  // A public body or a foundation at the head of a group is not a « parent company »: the site writes its nature.
  if (natureDe(societe.controle) !== null)
    return langue === "en" ? `${nom}, which controls it: ${suite}` : `${nom}, qui la contrôle\u00a0: ${suite}`;
  return langue === "en" ? `${nom}, its parent company: ${suite}` : `${nom}, sa maison mère\u00a0: ${suite}`;
}

/** What a table says of who holds a company, a word and its value: its parent, who controls it, or what it is itself. */
export type Detention = { sorte: "mere" | "controle" | "statut"; texte: string };

const sansPoint = (phrase: string): string => phrase.replace(/(?<!\bInc)\.$/u, "");
const enSuite = (phrase: string): string =>
  sansPoint(NOM_PROPRE.test(phrase) ? phrase : phrase.charAt(0).toLowerCase() + phrase.slice(1));

/**
 * The same facts as phraseDeControle, for the second line of a name in a table: null when nothing is written. `texte` is
 * empty when the company has no parent and nothing else is said of it.
 */
export function detentionDe(
  cle: string,
  societe: { mere: string | null; maillons: readonly { cle: string; nom: string }[]; controle: string | null },
  langue: Langue,
): Detention | null {
  const tete = societe.mere ?? cle;
  const phrase = controleSimple(tete, langue);
  const seule = PHRASES[tete] === SANS_MERE;
  const nature = natureDe(societe.controle);
  if (tete === cle) {
    // The head of its own chain with nothing more to say: no parent, as its thread says.
    if (phrase === null) return societe.mere === cle && nature === null ? { sorte: "mere", texte: "" } : null;
    return seule ? { sorte: "mere", texte: "" } : { sorte: "statut", texte: enSuite(phrase) };
  }
  const nom = societe.maillons.find((m) => m.cle === tete)?.nom;
  if (nom === undefined) return null;
  return {
    sorte: nature === null ? "mere" : "controle",
    texte: phrase === null || seule ? nom : `${nom}, ${enSuite(phrase)}`,
  };
}
