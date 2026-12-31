// The companies' referential (referentiels/societes.json), version by version: each new
// confirmation is a version, and its chains are checked here with the real file.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { natureDe } from "@/lib/donnees/nature";
import { controleSimple } from "@/lib/i18n/controles";
import { detecterCdn } from "@/pipeline/cdn";
import type { ReferentielCdn } from "@/pipeline/cdn";
import { motifsPersonnels } from "@/pipeline/personnelles";
import {
  chaineDepuisAs,
  chaineDepuisSociete,
  maillonsDe,
  MERE_INCONNUE,
  niveauSources,
  siegeRetenu,
  validerReferentiels,
} from "@/pipeline/societes";
import type { LigneAs, ReferentielAs, ReferentielSocietes, Societe } from "@/pipeline/societes";

const societes = JSON.parse(readFileSync("referentiels/societes.json", "utf8")) as ReferentielSocietes;
const tableAs = JSON.parse(readFileSync("referentiels/as-societes.json", "utf8")) as ReferentielAs;
const cdn = JSON.parse(readFileSync("referentiels/cdn.json", "utf8")) as ReferentielCdn;
// What a version wrote and that left the tables on 23/12/2026 (versions 0.23 and 0.15), each with its reason. The lists of
// the versions below are read without them (`restent`), so that every count and every order of the file follows from them.
const SORTIES = {
  societes: [
    // Eurofiber France's own decisions name Eurofiber Nederland B.V. as its sole owner; this one only presides it.
    "eurofiber-holding-bv",
    // Closed at Sirene since 03/12/2026: OzInvest presides Owentis in its place.
    "ozitem-developpement",
    // The accounts of two companies of the group, British and Slovak, name team.blue Equityco S.à r.l. as its head.
    "team-blue-topco",
    // Its only network (AS7215) left with it.
    "ntirety-inc",
    // Bought by IBM in 2023: its only network (AS62597) is linked to IBM.
    "nsone-inc",
  ],
  // Its registry gives another holder, and no public document says who runs it now.
  reseaux: ["7215"],
};
const restent = (liste: string[]): string[] =>
  liste.filter((x) => !SORTIES.societes.includes(x) && !SORTIES.reseaux.includes(x));
// The companies written by version 0.8, in the order of the file, after the 116 of the
// first versions (114 since the exits).
const nouvellesV0_8 = [
  "its-integra",
  "its-group",
  "its-participations",
  "linkt",
  "altitude",
  "cisco-systems-inc",
  "adista",
  "key-systems",
  "team-internet-group-plc",
  "tiggee-llc",
  "fasthosts-internet-limited",
  "afnic",
  "nordnet",
  "register",
  "combell-nv",
  "etix-everywhere-ouest",
  "etix-everywhere-france",
  "etix-everywhere-holding-france",
  "sdv6tm",
  "mimecast-services-limited",
  "proofpoint-inc",
  "vercara-llc",
  "digicert-inc",
  "scalair",
  "koesio-networks",
  "koesio-groupe",
];
// The 18 AS of the AS table 0.6, by ascending number as written in the file: 97 lines before them.
const asV0_8 = [
  "1307",
  "2486",
  "8362",
  "8723",
  "8839",
  "12008",
  "15418",
  "16347",
  "16552",
  "30238",
  "39588",
  "39729",
  "44407",
  "52129",
  "196763",
  "197033",
  "197816",
  "206002",
];
// The companies written by version 0.9, in the order of the file: 142 before them.
const nouvellesV0_9 = [
  "the-constant-company-llc",
  "i3d-net-bv",
  "fbw-networks",
  "nova-telecommunications-media",
  "united-group-bv",
  "bc-partners-llp",
  "consortium-garr",
  "cogent-communications-llc",
  "gtt-communications-inc",
  "makedonski-telekom-ad-skopje",
  "stonebridge-communications-ad-skopje",
  "magyar-telekom-plc",
  "deutsche-telekom-ag",
  "noris-network-ag",
  "namecheap-inc",
  "afribone-mali-sa",
  "gva-cote-d-ivoire-sas",
  "luminess",
  "icodia",
  "groupe-lws",
  "tele2-sverige-ab",
  "tele2-ab",
  "automattic-inc",
  "conseil-de-l-europe",
  "nazwa-pl-sp-z-o-o",
  "oderland-webbhotell-ab",
];
// The 29 AS of the AS table 0.7, by ascending number as written in the file: 115 lines before them.
const asV0_9 = [
  "137",
  "174",
  "789",
  "1241",
  "1257",
  "1303",
  "1942",
  "2088",
  "2199",
  "2471",
  "2635",
  "3257",
  "6821",
  "8399",
  "12337",
  "12566",
  "12844",
  "13223",
  "15967",
  "20473",
  "22612",
  "36864",
  "36924",
  "43249",
  "44136",
  "44297",
  "49434",
  "49544",
  "210403",
];
/** The parents not found of version 0.9, each with what was tried and the day of the search. */
const sansMereV0_9 = [
  "afribone-mali-sa",
  "automattic-inc",
  "bc-partners-llp",
  "fbw-networks",
  "gva-cote-d-ivoire-sas",
  "i3d-net-bv",
  "icodia",
  "namecheap-inc",
  "nazwa-pl-sp-z-o-o",
  "oderland-webbhotell-ab",
];

// The companies written by version 0.10, in the order of the file: 168 before them.
const nouvellesV0_10 = [
  "ordipat-sas",
  "agarik-sas",
  "heart-internet-limited",
  "ims-networks-sas",
  "wiit-ag",
  "wiit-spa",
  "wiit-fin-srl",
  "alpilink-cloud-sas",
  "itinsell-cloud-sas",
  "claranet-sas",
  "hangzhou-alibaba-advertising",
  "oxeva",
  "web4u-sro",
  "meralm-bidco-ab",
  "on-line-ltd",
  "commission-europeenne",
  "webtasy-doo",
  "dhh-spa",
  "host-europe-gmbh",
  "godaddy-inc",
  "inrs",
  "team-blue-denmark",
  "datacampus-sas",
  "imt-atlantique",
  "leaseweb-netherlands-bv",
  "ocom-bv",
  "proton-ag",
  "proton-foundation",
  "beget-llc",
  "comlink-sas",
  "hosteur-sas",
  "nubevia",
  "evolem-plateforme-ii",
  "sas-lyon-539797936",
  "cloud-dns-ltd",
  "cnaf",
  "orange-tunisie",
  "gulfsat-madagascar",
  "woodynet-inc",
];
// The 31 AS of the AS table 0.8, by ascending number as written in the file: 144 lines before them.
const asV0_10 = [
  "42",
  "16101",
  "16128",
  "20738",
  "20900",
  "21342",
  "24961",
  "28768",
  "34235",
  "34948",
  "37963",
  "39104",
  "39790",
  "42655",
  "42848",
  "43128",
  "44273",
  "47300",
  "48854",
  "50446",
  "50897",
  "60781",
  "62371",
  "198610",
  "202933",
  "203391",
  "204818",
  "204835",
  "209136",
  "328126",
  "328411",
];
/** The parents not found of version 0.10, each with what was tried and the day of the search. */
const sansMereV0_10 = [
  "alpilink-cloud-sas",
  "beget-llc",
  "claranet-sas",
  "cloud-dns-ltd",
  "datacampus-sas",
  "dhh-spa",
  "godaddy-inc",
  "gulfsat-madagascar",
  "hangzhou-alibaba-advertising",
  "heart-internet-limited",
  "ims-networks-sas",
  "itinsell-cloud-sas",
  "meralm-bidco-ab",
  "ocom-bv",
  "on-line-ltd",
  "orange-tunisie",
  "ordipat-sas",
  "oxeva",
  "team-blue-denmark",
  "woodynet-inc",
];
// The company added by version 0.12 (04/12/2026): the parent of Cogent Communications, LLC, read at the SEC.
const apresV0_11 = ["cogent-communications-holdings"];
// Version 0.13 (AS table 0.10, 08/12/2026, method 0.5): the companies written after the 260, in the order of the
// file, the AS lines appended after the 221, and the companies whose parent, not found on 04/12/2026, is now written.
const nouvellesV0_13 = [
  "overkill-alpha-sro",
  "dif-value-add-iv",
  "star-investissement",
  "inherent",
  "colt-group-holdings-limited",
  "websupport-sro",
  "g-core-labs-sa",
  "retarus-gmbh",
  "zoho-corporation-bv",
  "contabo-gmbh",
  "mimecast-uk-limited",
  "mimecast-holding-company-limited",
];
const asV0_13 = ["48328", "51013", "51167", "51955", "63949", "199524", "205111"];
// Version 0.11 of the AS table (11/12/2026): the networks of France with no company in the table, by ascending number.
const asV0_17 = [
  "3259",
  "12322",
  "12409",
  "13193",
  "20986",
  "29075",
  "29608",
  "31178",
  "31221",
  "33835",
  "34572",
  "34809",
  "34863",
  "39405",
  "39605",
  "39931",
  "41405",
  "41765",
  "42970",
  "43142",
  "43858",
  "44108",
  "44141",
  "44842",
  "44902",
  "47608",
  "47818",
  "47833",
  "47835",
  "48594",
  "48813",
  "49328",
  "50818",
  "51269",
  "56403",
  "60331",
  "60491",
  "61136",
  "61236",
  "197492",
  "197551",
  "197883",
  "197922",
  "198330",
  "198978",
  "199383",
  "199758",
  "199917",
  "200245",
  "200339",
  "200435",
  "200906",
  "201699",
  "201868",
  "202236",
  "202757",
  "203500",
  "204516",
  "205010",
  "206856",
  "206874",
  "207430",
  "213394",
];
const resolusV0_13 = [
  "adista",
  "automattic-inc",
  "cogent-communications-holdings",
  "fortinet-inc",
  "godaddy-inc",
  "lumen-technologies-inc",
  "mimecast-services-limited",
  "ocom-bv",
];
// Searched again on 08/12/2026, the parent still not found (IP-Max: « independent » says nothing of the capital).
const relancesV0_13 = ["ip-max"];
// The earlier entries whose sources version 0.13 completed or replaced: they carry sources read on 08/12/2026 too.
const retouchesV0_13 = [
  ...resolusV0_13,
  "celeste",
  "colt-technology-services-group-limited",
  "datacamp-limited",
  "google-llc",
  "ipcom",
  "orange",
  "sfr",
  "srr-scs",
];
// Version 0.14 (09/12/2026, method 0.5): the six choices of the project on the parents found. One company is
// written (the head of team.blue); « thoma-bravo », which nothing points to any more, leaves the table.
const nouvellesV0_14 = restent(["team-blue-topco"]);
// The companies whose parent, not found on 04/12/2026, is now written, or a top written in its place.
const resolusV0_14 = [
  "combell-nv",
  "etix-everywhere-holding-france",
  "n-able-inc",
  "koesio-groupe",
  "radware-ltd",
  "kyberio-gmbh",
];
// A company whose statement was rewritten on 09/12/2026 (Proofpoint: a top instead of a link to Thoma Bravo).
const retouchesV0_14 = [...resolusV0_14, "proofpoint-inc", ...nouvellesV0_14];
const luSousV0_14 = (cle: string, jour: string): boolean => jour === "2026-12-09" && retouchesV0_14.includes(cle);
// The entries whose sources were read after the 04/12/2026: version 0.13 (08/12/2026) or version 0.14 (09/12/2026).
const luSousV0_13 = (cle: string, jour: string): boolean =>
  (jour === "2026-12-08" && retouchesV0_13.includes(cle)) ||
  luSousV0_14(cle, jour) ||
  luSousV0_15(cle, jour) ||
  luSousV0_16(cle, jour) ||
  luSousV0_17(cle, jour) ||
  luSousV0_18(cle, jour) ||
  luSousV0_19(cle, jour) ||
  luSousV0_20(cle, jour) ||
  luSousV0_21(cle, jour) ||
  luSousV0_22(cle, jour) ||
  luSousV0_23(cle, jour) ||
  luSousV0_24(cle, jour);
// The parents of the stop lists written after the versions that listed them as not found.
// Version 0.15 (10/12/2026, method 0.5): three documents set down by hand. The two companies above
// Claranet Group Limited (Jersey) are written, at the end of the file; two parents, not found on 04/12/2026, are written.
const nouvellesV0_15 = ["claranet-holdings-limited", "claranet-international-limited"];
const resolusV0_15 = ["claranet-sas", "dhh-spa", "cloud-dns-ltd"];
// The entries whose sources were read on 10/12/2026 (version 0.15), besides those of 04/12/2026.
const luSousV0_15 = (cle: string, jour: string): boolean =>
  jour === "2026-12-10" && [...resolusV0_15, ...nouvellesV0_15, "claranet-group-limited"].includes(cle);
// Version 0.16 (11/12/2026, method 0.5): two researches. Three companies are
// written, at the end of the file; seven entries get a top or a parent where they had none.
const nouvellesV0_16 = ["zayo-group-holdings", "nvl", "auric"];
const resolusV0_16 = ["inherent", "ozinvest", "zayo-infrastructure-france-sa", "idline-sas", "ordipat-sas", "sdv6tm"];
// The entries whose sources were read on 11/12/2026 (version 0.16), besides those of 04/12/2026.
const luSousV0_16 = (cle: string, jour: string): boolean =>
  jour === "2026-12-11" && [...resolusV0_16, ...nouvellesV0_16].includes(cle);
// Version 0.17 (11/12/2026, method 0.5.1): the companies of the networks of France, written at the end of the file.
const nouvellesV0_17 = [
  "ielo-liazo-services",
  "syndicat-mixte-somme-numerique",
  "celeonet",
  "iguane-solutions",
  "xefi-grand-lyon",
  "heliaq",
  "nlighten-france",
  "vinc",
  "altinea",
  "muona",
  "alsatis-services",
  "titan-datacenters-france",
  "serinya-telecom",
  "covage-infra",
  "webaxys",
  "keyyo",
  "sitec-corse",
  "wistee",
  "plt-connectic",
  "franche-comte-net",
  "ovea",
  "b2-network",
  "alkante",
  "ipgarde",
  "ataraxie",
  "adeli",
  "enix",
  "kyxar",
  "oci-cloud",
  "agora-calyce",
  "cmrp",
  "devclic",
  "privianet",
  "free-sas",
  "clever-cloud",
  "abeille-sarl",
  "hexanet",
  "neo-center-est",
  "nexylan",
  "prosoluce",
  "easyteam",
  "trustteam-sas",
  "techcrea-solutions",
  "mipih",
  "level-sys",
  "weaccess-group",
  "sanef",
  "syndicat-mixte-manche-numerique",
  "mediactive",
  "planet-bourgogne",
  "mezcalito",
  "lanetcie",
  "caplaser",
  "heliantis",
  "gigalis-gip",
  "mct-sas",
  "ameos",
  "entreprise-decima",
  "ecommerce-informatique-services",
  "docaposte-bpo",
  "cdiscount",
  "hexatom",
];
// The networks of version 0.12 of the AS table (12/12/2026), in the order of the file, and the companies they add (0.18).
const asV0_18 = [
  "6724",
  "9371",
  "12574",
  "19574",
  "20857",
  "27647",
  "30148",
  "32475",
  "40034",
  "46606",
  "47846",
  "49126",
  "51468",
  "53831",
  "55933",
  "58182",
  "58397",
  "131392",
  "131965",
  "133618",
  "135097",
  "139880",
  "201595",
  "206834",
  "209626",
  "328853",
];
const nouvellesV0_18 = [
  "team-internet-ag",
  "signet-bv",
  "mono-solutions-aps",
  "one-com-as",
  "sedo-gmbh",
  "strato-gmbh",
  "hosting-de-gmbh",
  "enflow-bv",
  "ihs-kurumsal-teknoloji-hizmetleri",
  "weebly-inc",
  "cloudie-limited",
  "trellian-pty-limited",
  "wix-com-ltd",
  "squarespace-inc",
  "owgels-international-limited",
  "unified-layer",
  "confluence-networks-inc",
  "corporation-service-company",
  "sakura-internet-inc",
  "sucuri",
  "internap-holding-llc",
  "luogelang-france-limited",
  "xserver-inc",
  "oxahost",
  "gmo-z-com-runsystem",
  "pt-infinys-system-indonesia",
  "loopia-aktiebolag",
];
// The entries whose sources were read on 11/12/2026 (version 0.17).
const luSousV0_17 = (cle: string, jour: string): boolean => jour === "2026-12-11" && nouvellesV0_17.includes(cle);
// The entries whose sources were read on 12/12/2026 (version 0.18): its new companies, the two it resolves, and the ones it reread.
const luSousV0_18 = (cle: string, jour: string): boolean =>
  jour === "2026-12-12" && [...nouvellesV0_18, ...resolusV0_18, ...relusV0_18].includes(cle);
// The two companies of version 0.18 whose parent (or whose top) was found: no longer « maison mère non trouvée ».
const resolusV0_18 = ["active-24-sro", "retarus-gmbh"];
// The companies of version 0.18 that were only reread: a note, no link, no new date of search.
const relusV0_18 = [
  "i3d-net-bv",
  "ip-max",
  "team-blue-denmark",
  "paratus-telecommunications-limited",
  "heart-internet-limited",
  "team-blue-carrier-limited",
];
// Version 0.19 (14/12/2026): the companies it adds, at the end of the file; those whose parent or top
// it found; those it searched again without finding (a new day of search); and those it only rewrote.
const nouvellesV0_19 = [
  "cnova",
  "casino",
  "france-retail-holdings",
  "la-poste",
  "caisse-des-depots",
  "abertis-infraestructuras",
  "mundys",
  "edizione",
  "groupe-isa",
  "block-inc",
  "gmo-internet",
  "gmo-internet-group",
];
const resolusV0_19 = [
  "hexanet",
  "mipih",
  "sanef",
  "docaposte-bpo",
  "cdiscount",
  "weebly-inc",
  "squarespace-inc",
  "gmo-z-com-runsystem",
];
const recherchesV0_19 = [
  "tiggee-llc",
  "i3d-net-bv",
  "xefi-grand-lyon",
  "clever-cloud",
  "xserver-inc",
  "namecheap-inc",
  "gmo-internet-group",
];
const luSousV0_19 = (cle: string, jour: string): boolean =>
  jour === "2026-12-14" &&
  [...nouvellesV0_19, ...resolusV0_19, ...recherchesV0_19, "digicert-inc", "zayo-group-holdings", "keyyo"].includes(
    cle,
  );
// Version 0.20 (AS table 0.13, 14/12/2026): the companies it adds, at the end of the file; the three
// whose parent it found; and the networks it links, at the end of the AS table, by ascending number.
const nouvellesV0_20 = restent([
  "chevrillon-compagnie",
  "groupe-alsatis",
  "groupe-itp",
  "gplexpert",
  "worldstream-bv",
  "watch-bidco",
  "nsone-inc",
  "ibm",
  "rackspace-technology-global",
  "rackspace-technology",
  "alphalink",
  "amedia-solutions",
  "delta-hightech-ltd",
  "promatec",
  "forcepoint-uk-limited",
  "tucows-com-co",
  "tucows-inc",
  "nganalytics",
  "dstny-be-nv",
  "nucdn-llc",
  "unimedia-services",
  "cyllene-its",
  "idom-technologies",
  "adsn",
  "grand-besancon-metropole",
]);
const resolusV0_20 = ["heliaq", "alsatis-services"];
const asV0_20 = [
  "7684",
  "8368",
  "8860",
  "8891",
  "9370",
  "12826",
  "15348",
  "19994",
  "21499",
  "23393",
  "24600",
  "25540",
  "27357",
  "32491",
  "35676",
  "41637",
  "44444",
  "48809",
  "48823",
  "49137",
  "49981",
  "51110",
  "57633",
  "62597",
  "197133",
  "197495",
  "197653",
  "199636",
  "200780",
  "201939",
  "202089",
  "203386",
  "204426",
  "204897",
  "206782",
  "206851",
  "210770",
  "212317",
  "213230",
];
const luSousV0_20 = (cle: string, jour: string): boolean =>
  jour === "2026-12-14" && [...nouvellesV0_20, ...resolusV0_20].includes(cle);
// Version 0.21 (15/12/2026): the French business register (INPI). The companies it adds, at the end
// of the file; those whose parent or top it found; those whose link it wrote again on a better source; and those it
// searched again without finding (a new day of search, on which their note now opens).
const nouvellesV0_21 = ["altissimum", "fortytwo", "jb-concept"];
const resolusV0_21 = ["sewan", "datacampus-sas", "fbw-networks", "alpilink-cloud-sas"];
const retouchesV0_21 = ["ikoula-net", "aquitem", "heliaq"];
const recherchesV0_21 = [
  "serinya-telecom",
  "icodia",
  "ontolia",
  "ims-networks-sas",
  "fiducial-informatique",
  "blue-sas",
];
const luSousV0_21 = (cle: string, jour: string): boolean =>
  jour === "2026-12-15" && [...nouvellesV0_21, ...resolusV0_21, ...retouchesV0_21].includes(cle);
// Version 0.22 (19/12/2026, method 0.6): the corrections of truth read on 18/12/2026. The company it adds, at
// the end of the file (Infomaniak SA, above Infomaniak Group SA); the entries whose sources it wrote again.
const nouvellesV0_22 = ["infomaniak-sa"];
const retouchesV0_22 = ["celeste", "owentis", "ozinvest", "infomaniak-group", "o2switch", "cegedim-cloud"];
const luSousV0_22 = (cle: string, jour: string): boolean =>
  jour === "2026-12-18" && [...nouvellesV0_22, ...retouchesV0_22].includes(cle);
// Version 0.23 (AS table 0.15, 23/12/2026, method 0.7): a second producer for the identities, the parents and the
// networks that had only one. The companies it adds, at the end of the file.
const nouvellesV0_23 = [
  "ladn",
  "ielo-liazo-infrastructure",
  "ielo-liazo-group",
  "sas-chaponost-938110962",
  "sarl-tressin-931422588",
  "societe-civile-tressin-927791624",
  "proxima",
  "sas-valence-850607300",
  "ath",
  "eurofiber-nederland-bv",
  "vinci",
  "canal-plus-sa",
  "shm-lightning-investors-llc",
  "corilis-digital-infrastructure-limited",
  "team-blue-equityco-sarl",
  "bcpl-holdings-limited",
  "panther-commercial-holdings-lp",
  "holding-galaxity",
  "telco-developpement",
  "dupleix-holding",
  "constellation-820764454",
  "cyllene",
  "cyllenco",
  "sarl-lyon-429954514",
  "sas-carcassonne-982903163",
  "data-sup",
  "netscout-systems-inc",
  "xserver-networks",
  "bunnyway",
];
// The companies whose parent, not found until then, is now written, or a top in its place.
const resolusV0_23 = [
  "eyona",
  "alwaysdata",
  "scalair",
  "bc-partners-llp",
  "heart-internet-limited",
  "neuronnexion-scop",
  "canal-plus-telecom-sas",
  "communications-investments-holdings-sro",
  "team-blue-carrier-limited",
  "apx-integration-sas",
  "oracle-corporation",
  "colt-group-holdings-limited",
  "websupport-sro",
  "ielo-liazo-services",
  "celeonet",
  "xefi-grand-lyon",
  "altinea",
  "sitec-corse",
  "ataraxie",
  "enix",
  "neo-center-est",
  "easyteam",
  "mezcalito",
  "gigalis-gip",
  "mono-solutions-aps",
  "sedo-gmbh",
  "strato-gmbh",
  "wix-com-ltd",
  "sakura-internet-inc",
  "sucuri",
  "gmo-internet-group",
  "groupe-alsatis",
  "groupe-itp",
  "alphalink",
  "amedia-solutions",
  "forcepoint-uk-limited",
  "nganalytics",
  "cyllene-its",
];
// The companies whose parent was already written, and that this version takes to another one.
const deplacesV0_23 = ["eurofiber-france", "nameshield", "sas-valence-914993795", "linkt", "combell-nv", "inherent"];
// The companies searched again without finding: a new day of search, on which their note now opens.
const recherchesV0_23 = [
  "evolix",
  "planethoster",
  "cloudflare-london-llc",
  "gva-cote-d-ivoire-sas",
  "itinsell-cloud-sas",
  "oxeva",
  "team-blue-denmark",
  "handy-networks-llc",
  "artefact-sarl",
  "auric",
  "iguane-solutions",
  "nlighten-france",
  "vinc",
  "muona",
  "titan-datacenters-france",
  "webaxys",
  "ovea",
  "alkante",
  "oci-cloud",
  "clever-cloud",
  "trustteam-sas",
  "techcrea-solutions",
  "weaccess-group",
  "mediactive",
  "heliantis",
  "ecommerce-informatique-services",
  "trellian-pty-limited",
  "promatec",
  "unimedia-services",
  "idom-technologies",
];
// The companies that this version adds, and whose own parent it did not find.
const nouvellesSansMereV0_23 = [
  "societe-civile-tressin-927791624",
  "holding-galaxity",
  "telco-developpement",
  "constellation-820764454",
  "cyllenco",
  "sarl-lyon-429954514",
  "sas-carcassonne-982903163",
  "data-sup",
  "bunnyway",
];
// The companies already in the table that carry a source read on 23/12/2026, in the order of the file.
const retouchesV0_23 = [
  "akamai-technologies-inc",
  "incapsula-inc",
  "imperva-inc",
  "claranet-limited",
  "claranet-group-limited",
  "f5-inc",
  "mae",
  "ovh-sas",
  "celeste",
  "orange-business-services",
  "orange",
  "eurofiber-france",
  "cegedim-cloud",
  "france-travail",
  "antemeta",
  "nfrance-conseil",
  "hcl",
  "acoss",
  "nameshield",
  "gandi",
  "outscale",
  "dassault-systemes",
  "groupe-industriel-marcel-dassault",
  "iliad",
  "iliad-holding",
  "maya",
  "hetzner-online",
  "alter-way",
  "smile",
  "actimage-consulting",
  "aqua-ray",
  "bouygues-telecom",
  "bouygues",
  "ecritel",
  "free-pro",
  "hostinger-operations",
  "hostinger-uab",
  "eyona",
  "alwaysdata",
  "alphabet-inc",
  "planethoster",
  "clever-age",
  "clever-aircraft",
  "bbqasf",
  "colt-technology-services-group-limited",
  "digitalocean-llc",
  "digitalocean-holdings-inc",
  "equinix-emea-acquisition-enterprises-bv",
  "equinix-inc",
  "xneelo-pty-ltd",
  "axess-online",
  "sas-valence-914993795",
  "neurones",
  "host-developpement",
  "strikwerda-investments-bv",
  "total-webhosting-solutions-bv",
  "oditop",
  "odilink",
  "ontolia",
  "ozinvest",
  "its-group",
  "its-participations",
  "linkt",
  "altitude",
  "cisco-systems-inc",
  "adista",
  "tiggee-llc",
  "etix-everywhere-france",
  "etix-everywhere-holding-france",
  "vercara-llc",
  "digicert-inc",
  "scalair",
  "united-group-bv",
  "bc-partners-llp",
  "cogent-communications-llc",
  "gtt-communications-inc",
  "magyar-telekom-plc",
  "namecheap-inc",
  "heart-internet-limited",
  "dhh-spa",
  "team-blue-denmark",
  "beget-llc",
  "hosteur-sas",
  "evolem-plateforme-ii",
  "sas-lyon-539797936",
  "orange-tunisie",
  "telia-company-ab",
  "swisscom-ag",
  "ntt-docomo-business-inc",
  "ntt-corp",
  "orange-romania-sa",
  "neuronnexion-scop",
  "onati-sas",
  "4ig-comco-holding-zrt",
  "4ig-telecom-holding-zrt",
  "4ig-plc",
  "n-able-technologies-inc",
  "n-able-inc",
  "canal-plus-telecom-sas",
  "communications-investments-holdings-sro",
  "team-blue-carrier-limited",
  "apx-integration-sas",
  "oracle-corporation",
  "cogent-communications-holdings",
  "overkill-alpha-sro",
  "dif-value-add-iv",
  "star-investissement",
  "inherent",
  "colt-group-holdings-limited",
  "websupport-sro",
  "g-core-labs-sa",
  "zoho-corporation-bv",
  "contabo-gmbh",
  "mimecast-uk-limited",
  "mimecast-holding-company-limited",
  "ielo-liazo-services",
  "celeonet",
  "iguane-solutions",
  "xefi-grand-lyon",
  "nlighten-france",
  "vinc",
  "altinea",
  "muona",
  "alsatis-services",
  "titan-datacenters-france",
  "serinya-telecom",
  "covage-infra",
  "webaxys",
  "keyyo",
  "sitec-corse",
  "wistee",
  "plt-connectic",
  "franche-comte-net",
  "ovea",
  "b2-network",
  "alkante",
  "ipgarde",
  "ataraxie",
  "adeli",
  "enix",
  "kyxar",
  "oci-cloud",
  "agora-calyce",
  "cmrp",
  "devclic",
  "privianet",
  "free-sas",
  "clever-cloud",
  "abeille-sarl",
  "hexanet",
  "neo-center-est",
  "nexylan",
  "prosoluce",
  "easyteam",
  "trustteam-sas",
  "techcrea-solutions",
  "level-sys",
  "weaccess-group",
  "sanef",
  "mediactive",
  "planet-bourgogne",
  "mezcalito",
  "lanetcie",
  "caplaser",
  "heliantis",
  "gigalis-gip",
  "mct-sas",
  "ameos",
  "entreprise-decima",
  "ecommerce-informatique-services",
  "docaposte-bpo",
  "cdiscount",
  "hexatom",
  "team-internet-ag",
  "mono-solutions-aps",
  "sedo-gmbh",
  "strato-gmbh",
  "hosting-de-gmbh",
  "trellian-pty-limited",
  "wix-com-ltd",
  "corporation-service-company",
  "sakura-internet-inc",
  "sucuri",
  "internap-holding-llc",
  "xserver-inc",
  "oxahost",
  "gmo-z-com-runsystem",
  "loopia-aktiebolag",
  "cnova",
  "casino",
  "france-retail-holdings",
  "la-poste",
  "caisse-des-depots",
  "abertis-infraestructuras",
  "mundys",
  "edizione",
  "groupe-isa",
  "block-inc",
  "gmo-internet",
  "gmo-internet-group",
  "groupe-alsatis",
  "groupe-itp",
  "alphalink",
  "amedia-solutions",
  "forcepoint-uk-limited",
  "nganalytics",
  "dstny-be-nv",
  "cyllene-its",
  "altissimum",
  "fortytwo",
];
const luSousV0_23 = (cle: string, jour: string): boolean =>
  jour === "2026-12-23" && [...nouvellesV0_23, ...retouchesV0_23].includes(cle);
// The networks that carry a source read on 23/12/2026, by ascending number.
const asRelusV0_23 = [
  "174",
  "3257",
  "3259",
  "3303",
  "4713",
  "7684",
  "8953",
  "9050",
  "9370",
  "9371",
  "9471",
  "12008",
  "15967",
  "16552",
  "16633",
  "19551",
  "19574",
  "19905",
  "20738",
  "22612",
  "25234",
  "29550",
  "30148",
  "32475",
  "34809",
  "34863",
  "37153",
  "44141",
  "44444",
  "44902",
  "48809",
  "48854",
  "50954",
  "51269",
  "53589",
  "62597",
  "131965",
  "133618",
  "198330",
  "198610",
  "203500",
  "204818",
];
// Version 0.24 (AS table 0.16, 24/12/2026, method 0.7): the parents that the documents filed at the INPI name, and
// the companies of the networks that had none. The companies whose parent is now written.
const resolusV0_24 = [
  "adista",
  "agora-calyce",
  "data-sup",
  "holding-galaxity",
  "ipgarde",
  "mediactive",
  "oci-cloud",
  "star-investissement",
];
// The filings read at the INPI on 25/12/2026: the companies whose parent, or whose place at the top, is now written.
const resolusInpi = [
  "evolix",
  "artefact-sarl",
  "wistee",
  "plt-connectic",
  "b2-network",
  "kyxar",
  "cmrp",
  "privianet",
  "lanetcie",
  "caplaser",
  "mct-sas",
  "ameos",
  "entreprise-decima",
  "ecommerce-informatique-services",
  "hexatom",
  "promatec",
  "telco-developpement",
  "sarl-lyon-429954514",
  "fordhill",
  "zoreole-group",
  "wan-again",
  "k-net",
  "teicee",
  "netensia",
  "planet-service",
  "pexys",
  "aerlink",
  "ppi-group",
];
// Those searched again that day without finding the top of their chain.
const recherchesInpi = [
  "blue-sas",
  "serinya-telecom",
  "franche-comte-net",
  "adeli",
  "devclic",
  "abeille-sarl",
  "prosoluce",
  "level-sys",
  "planet-bourgogne",
  "sas-carcassonne-982903163",
  "oc3-network",
  "reunicable",
  "sigma-informatique",
  "aznet",
  "moji",
  "trinaps",
  "ciril-group",
  "agora-vita",
  "constellation-820764454",
];
// The companies that this version adds, in the order of the table.
const nouvellesV0_24 = [
  "uneexy",
  "fordhill",
  "e-nergys-holding",
  "socomec-holding",
  "groupe-oci",
  "oci-sas",
  "kaori-finance",
  "quasar-bidco",
  "zoreole-group",
  "ogo-security",
  "bleu",
  "spm-telecom",
  "computacenter-france",
  "euro-information",
  "wan-again",
  "oc3-network",
  "klee",
  "outremer-telecom",
  "k-net",
  "nomotech",
  "axione",
  "dauphin-telecom",
  "departement-des-bouches-du-rhone",
  "sowilo-network",
  "teicee",
  "unitel-france",
  "heliaq-solutions",
  "virtua-systems",
  "netensia",
  "reunicable",
  "federation-agirc-arrco",
  "c-chartres-innovations-numeriques",
  "syntis",
  "sigma-informatique",
  "pertineo",
  "l-ile-aux-surfers",
  "equation",
  "shpv-france",
  "izarlink",
  "ird",
  "aznet",
  "orange-wallis-et-futuna",
  "moji",
  "rubix-datacenter",
  "alsatis",
  "kardol",
  "ville-de-paris",
  "regie-du-reseau-cable-du-haut-sundgau",
  "index-education",
  "blue-networks-technologies",
  "trinaps",
  "grenode",
  "sib-gip",
  "digdeo",
  "offratel",
  "crypteo-telecom",
  "voip-telecom",
  "collectivite-territoriale-de-martinique",
  "neptune-internet-services",
  "oelis",
  "kalanda",
  "planet-service",
  "reseau-concept",
  "serverd",
  "root-lille",
  "destiny-france-entreprises",
  "ciril-group",
  "activium-information-design",
  "departement-de-la-manche",
  "geniusweer",
  "criann-gip",
  "be-ys-cloud-france",
  "brevo",
  "ap-hm",
  "pexys",
  "agora-vita",
  "commune-d-echirolles",
  "tims-systemes",
  "neyrial-centre-france",
  "pro-btp",
  "skera",
  "com-network",
  "assemblee-nationale",
  "association-viviers-fibre",
  "aerlink",
  "coaxis-asp",
  "value-it",
  "tenexa-cloud",
  "cc-du-pays-de-bitche",
  "ppi-group",
  "netsyst",
  "virtua-networks",
  "mixtrio",
  "onf",
  "sitpi",
  "webconex",
  "grenoble-alpes-metropole",
  "gcs-e-sante-bretagne",
  "oxiwi",
  "pc-a-la-carte",
  "webu",
  "ip-star",
  "netinvent",
  "opt-nouvelle-caledonie",
  "whg-hosting-services-ltd",
  "iomart-cloud-services",
  "enix-limited",
  "sub-6-limited",
  "privatebyte-ltd",
  "web-wiz-ltd",
  "safenames-ltd",
  "20i-limited",
  "computerline-gmbh",
  "nforce-entertainment-bv",
  "datacenter-luxembourg-sa",
  "public-cloud-ltd",
  "atom86-bv",
  "infrastructure-switzerland-colo-sarl",
  "cherry-servers-uab",
  "p4-sp-zoo",
  "kaminot-limited",
  "cj2-hosting-bv",
  "arelion-sweden-ab",
  "monaco-telecom",
  "icdsoft-ltd",
  "visual-online-sa",
  "retelit-digital-services-spa",
  "internetx-gmbh",
  "northc-deutschland-gmbh",
  "sinal-as",
  "gransy-sro",
  "soltia-consulting-sl",
  "hidora-sa",
  "hostkey-bv",
  "zap-hosting-gmbh",
  "mvps-ltd",
  "petit-press-as",
  "websas-hu-kft",
  "cern",
  "hostroyale-technologies",
  "limestone-networks-inc",
  "canl",
  "hp-inc",
  "ntt-america-inc",
  "meta-platforms-inc",
  "godaddy-com-llc",
  "newfold-digital-inc",
  "liquid-web-llc",
  "arosscloud-inc",
  "network-data-center-host-inc",
  "gorillaservers-inc",
  "leaseweb-singapore-pte-ltd",
  "leaseweb-canada-inc",
  "el-server-srl",
  "hosting-holding-germany-bidco-gmbh",
  "iomart-group-plc",
  "njj-holding",
  "post-luxembourg",
  "retelit-spa",
  "norlys-amba",
  "it-investissement",
  "ssf1",
  "ssf",
  "sarl-saint-laurent-blangy-347984080",
  "pexys-group",
  "eywa",
  "anthea-developpement",
  "kwaoo",
  "bdev-groupe-numains",
  "netensia-investissements",
  "hanah",
];
// The networks that this version adds, in the order of the text.
const asV0_24 = (
  "513 777 1299 2165 2376 2439 2914 3301 3695 5436 6758 8068 8255 8565 8739 8921 " +
  "9008 12850 15456 15598 16125 16189 17480 18200 20776 20860 21217 24611 24904 26496 29873 30801 " +
  "31167 31242 32244 32613 32934 33322 33392 34000 34659 35009 35101 35334 35344 35540 35661 35665 " +
  "37002 39162 39180 39271 39506 39509 39542 39583 39642 39704 39886 41044 41090 41652 41913 42687 " +
  "43350 44850 44976 45879 46475 47160 47543 47600 48072 48254 49152 49566 50547 50583 50620 50903 " +
  "51083 52039 52126 52148 52270 53850 56089 56798 57043 57468 57752 59253 60046 60592 60595 60718 " +
  "60819 61047 61168 61984 62000 62119 197036 197161 197383 198281 198575 198831 199653 199677 200083 200102 " +
  "200185 200325 200484 201659 201841 201942 201961 202448 202569 202628 202834 203020 203058 203315 203352 203984 " +
  "204046 204238 204658 204800 205787 206059 206525 206865 206944 206979 206996 208574 209027 209097 209341 210664 " +
  "210666 211073 211127 211448 212140 212208 212298 212321 212547 213533 214232 215435 216302 219469 400619"
).split(" ");
// Version 0.26 (31/12/2026): the two companies above One.com A/S.
const nouvellesV0_26 = ["redhalo-midco-uk-limited", "redhalo-jersey-topco-limited"];
// The companies searched again without finding.
const recherchesV0_24 = ["trustteam-sas"];
/** What version 0.24 read for a company that was already in the table. */
const luSousV0_24 = (cle: string, jour: string): boolean =>
  (jour === "2026-12-24" && [...resolusV0_24, ...nouvellesV0_24].includes(cle)) ||
  (jour === "2026-12-25" && resolusInpi.includes(cle));
/** The day of the last search of a parent not found on 04/12/2026: the versions 0.21, 0.23 and 0.24 searched some of them again. */
const jourDeRecherche = (cle: string, jourDuLot = "2026-12-04"): string =>
  recherchesInpi.includes(cle)
    ? "2026-12-25"
    : recherchesV0_24.includes(cle)
      ? "2026-12-24"
      : recherchesV0_23.includes(cle)
        ? "2026-12-23"
        : recherchesV0_21.includes(cle)
          ? "2026-12-15"
          : jourDuLot;
/** The opening of the note of a parent not found, at the day of its last search. */
const ouvertureDe = (cle: string, jourDuLot?: string): RegExp =>
  new RegExp(
    `^Maison mère non trouvée au ${jourDeRecherche(cle, jourDuLot).split("-").reverse().join("/")}\\. Essayé :`,
  );
const resolusApres = [
  ...resolusV0_13,
  ...resolusV0_14,
  ...resolusV0_15,
  ...resolusV0_16,
  ...resolusV0_18,
  ...resolusV0_19,
  ...resolusV0_20,
  ...resolusV0_21,
  ...resolusV0_23,
  ...resolusV0_24,
  ...resolusInpi,
];
// The companies written by version 0.11, in the order of the file: 207 before them.
const nouvellesV0_11 = restent([
  "red-es",
  "telia-finland-oyj",
  "telia-company-ab",
  "swisscom-schweiz-ag",
  "swisscom-ag",
  "level-3-parent-llc",
  "lumen-technologies-inc",
  "ntt-docomo-business-inc",
  "ntt-corp",
  "lumii",
  "ntirety-inc",
  "cybercon-inc",
  "vnpt",
  "zayo-infrastructure-france-sa",
  "orange-romania-sa",
  "neuronnexion-scop",
  "alienor-net-sarl",
  "aquitem",
  "fiducial-informatique",
  "onati-sas",
  "opt-polynesie-francaise",
  "iron-mountain-data-center",
  "one-hungary-ltd",
  "4ig-comco-holding-zrt",
  "4ig-telecom-holding-zrt",
  "4ig-plc",
  "plus-hosting-grupa-doo",
  "seeweb-srl",
  "n-able-technologies-inc",
  "n-able-inc",
  "canal-plus-telecom-sas",
  "lion-resources-inc",
  "kyberio-gmbh",
  "active-24-sro",
  "ceske-radiokomunikace-as",
  "communications-investments-holdings-sro",
  "team-blue-carrier-limited",
  "apx-integration-sas",
  "handy-networks-llc",
  "aruba-spa",
  "oracle-corporation",
  "paratus-telecommunications-limited",
  "srr-scs",
  "idline-sas",
  "ibm-cloud",
  "pt-graha-multimedia-nusantara",
  "fortinet-inc",
  "dinahosting-sl",
  "glesys-sweden-ab",
  "blue-sas",
  "artefact-sarl",
]);
// The 46 AS of the AS table 0.9, by ascending number as written in the file: 175 lines before them.
const asV0_11 = restent([
  "766",
  "1759",
  "2187",
  "2263",
  "2450",
  "3303",
  "3356",
  "4713",
  "5538",
  "7215",
  "7393",
  "7643",
  "8218",
  "8953",
  "9036",
  "9050",
  "9180",
  "9471",
  "12025",
  "12301",
  "12417",
  "12637",
  "16633",
  "19905",
  "21351",
  "22808",
  "24679",
  "25234",
  "25248",
  "29550",
  "29605",
  "30475",
  "31034",
  "31898",
  "33763",
  "34306",
  "34762",
  "34949",
  "36351",
  "38505",
  "40934",
  "42427",
  "42612",
  "42708",
  "42845",
  "42929",
]);
/** The parents not found of version 0.11, each with what was tried and the day of the search. */
const sansMereV0_11 = restent([
  "active-24-sro",
  "apx-integration-sas",
  "artefact-sarl",
  "aruba-spa",
  "blue-sas",
  "canal-plus-telecom-sas",
  "communications-investments-holdings-sro",
  "cybercon-inc",
  "dinahosting-sl",
  "fiducial-informatique",
  "fortinet-inc",
  "glesys-sweden-ab",
  "handy-networks-llc",
  "ibm-cloud",
  "idline-sas",
  "iron-mountain-data-center",
  "kyberio-gmbh",
  "lion-resources-inc",
  "lumen-technologies-inc",
  "n-able-inc",
  "neuronnexion-scop",
  "ntirety-inc",
  "oracle-corporation",
  "paratus-telecommunications-limited",
  "pt-graha-multimedia-nusantara",
  "team-blue-carrier-limited",
  "zayo-infrastructure-france-sa",
]);
/** The tops that version 0.11 writes: a nature or a control in « controle », never a name. */
const sommetsV0_11 = [
  "red-es",
  "telia-company-ab",
  "swisscom-ag",
  "ntt-corp",
  "lumii",
  "vnpt",
  "opt-polynesie-francaise",
  "4ig-plc",
];
/** The hosts that the registry says were read without being cited, or refused (cards 39, 58). */
const hotesNonCitesV0_11 = [
  "1111systems.com",
  "www.axians.com",
  "www.telia.fi",
  "www.plus.hr",
  "vanban.chinhphu.vn",
  "reports.investors.vodafone.com",
  "www.ntt.com",
  "www.neuronnexion.fr",
  "annuaire-entreprises.data.gouv.fr",
  "api-avis-situation-sirene.insee.fr",
  "vnpt.vn",
];

// The order of the file: the first companies (99, and the 17 of the first part of 0.7), then one block a version.
const lotsDesSocietes = (): string[][] => [
  nouvellesV0_8,
  nouvellesV0_9,
  nouvellesV0_10,
  nouvellesV0_11,
  apresV0_11,
  nouvellesV0_13,
  nouvellesV0_14,
  nouvellesV0_15,
  nouvellesV0_16,
  nouvellesV0_17,
  nouvellesV0_18,
  nouvellesV0_19,
  nouvellesV0_20,
  nouvellesV0_21,
  nouvellesV0_22,
  nouvellesV0_23,
  nouvellesV0_24,
  nouvellesV0_26,
];
/** The same for the AS table: 97 lines, then one block a version. */
const lotsDesReseaux = (): string[][] => [
  asV0_8,
  asV0_9,
  asV0_10,
  asV0_11,
  asV0_13,
  asV0_17,
  asV0_18,
  asV0_20,
  asV0_24,
];
/** Where the block of a version starts in the file, counted from the versions before it. */
const debutDe = (lot: string[]): number => {
  const [premiers, lots] = lotsDesSocietes().includes(lot)
    ? [99 + nouvelles.length, lotsDesSocietes()]
    : [97, lotsDesReseaux()];
  if (!lots.includes(lot)) throw new Error("a list that is no block of the file");
  return premiers + lots.slice(0, lots.indexOf(lot)).flat().length;
};
/** What a file writes at the place of a version. */
const aLaPlaceDe = (lot: string[], fichier: (string | undefined)[]): (string | undefined)[] =>
  fichier.slice(debutDe(lot), debutDe(lot) + lot.length);
const nombreDeSocietes = (): number => debutDe(nouvellesV0_26) + nouvellesV0_26.length;
const nombreDeReseaux = (): number => debutDe(asV0_24) + asV0_24.length;

describe("the companies' referential", () => {
  it("is version 0.26, with the AS table in version 0.18, and the tables stay valid", () => {
    expect(societes.version).toBe("0.26");
    expect(tableAs.version).toBe("0.18");
    expect(validerReferentiels(cdn, tableAs, societes)).toEqual([]);
  });

  it("takes the tops of Thales, Worldline and Bouygues from their own annual documents: « probable », GLEIF's exception is their own declaration", () => {
    for (const cle of ["thales", "worldline", "bouygues", "bouygues-telecom"]) {
      const chaine = chaineDepuisSociete(cle, societes);
      expect(chaine.niveau, cle).toBe("probable");
    }
    expect(chaineDepuisSociete("bouygues-telecom", societes).mere?.cle).toBe("bouygues");
    // Who controls a top is said by its nature, never by a person's name.
    expect(societes.societes["thales"]?.controle).toContain("de concert par TSA, que l'État détient en entier");
    expect(societes.societes["bouygues"]?.controle).toContain("personnes physiques");
    // Worldline has no free note of its own: its note says why its top is « probable », once.
    expect(
      societes.societes["worldline"]?.note?.startsWith("Le sommet est « probable » : la déclaration du groupe"),
    ).toBe(true);
    expect(societes.societes["worldline"]?.note?.split("(fiche 31)")).toHaveLength(2);
  });

  it("confirms F5's French company by Sirene and the SEC's exhibit, never its link by two statements of F5 itself (0.6)", () => {
    const chaine = chaineDepuisSociete("f5-networks-sarl", societes);
    expect(chaine.mere?.cle).toBe("f5-inc");
    expect(chaine.niveauSociete).toBe("confirmé");
    // Its tax report and its 10-K are both F5's own: one producer in substance.
    expect(chaine.niveau).toBe("probable");
    // The exact host, never a part of the address (CodeQL: incomplete URL substring sanitization).
    const hotes = (societes.societes["f5-networks-sarl"]?.sources_mere ?? []).map((x) => new URL(x.url).hostname);
    expect(hotes).not.toContain("www.sec.gov");
    expect(hotes.length).toBeGreaterThan(0);
  });

  it("confirms Google LLC's seat (GLEIF and Alphabet's exhibit), so that its names are « hors UE » confirmed; its chain stays probable (0.6)", () => {
    const chaine = chaineDepuisSociete("google-llc", societes);
    expect(chaine.niveauSociete).toBe("confirmé");
    expect(chaine.niveau).toBe("probable");
    expect(chaine.categorie).toBe("hors d'Europe");
  });

  it("gives Incapsula's own seat a second producer, its tax account in Texas: « confirmé », whatever Thales's top", () => {
    expect(producteurs("incapsula-inc", "sources")).toEqual(["iptoasn", "elle-meme"]);
    expect(chaineDepuisSociete("incapsula-inc", societes).niveauSociete).toBe("confirmé");
    expect(chaineDepuisSociete("thales", societes).niveau).toBe("probable");
  });

  it("names Akamai International B.V.'s parent on one source only: « probable », outside Europe (0.6)", () => {
    const chaine = chaineDepuisSociete("akamai-international-bv", societes);
    expect(chaine.mere?.cle).toBe("akamai-technologies-inc");
    expect(chaine.niveau).toBe("probable");
    expect(chaine.categorie).toBe("hors d'Europe");
  });

  it("cites each document read by hand at a page of its producer, read on 01/12/2026, and names no person", () => {
    const lus = Object.values(societes.societes)
      .flatMap((s) => [...s.sources, ...s.sources_mere])
      .filter((x) => x.lu_le === "2026-12-01");
    expect(new Set(lus.map((x) => new URL(x.url).hostname))).toEqual(
      new Set(["www.thalesgroup.com", "investors.worldline.com", "www.bouygues.com", "www.sec.gov"]),
    );
    expect(JSON.stringify(lus)).not.toMatch(/famille|fondateur|président/i);
    // Anywhere in the referential, control is said by its nature (« personnes physiques », « une famille »): never a
    // title or a role that would introduce a person's name.
    const textes = JSON.stringify(societes);
    expect(textes).not.toMatch(/président|directeur général|\bPDG\b|héritier/i);
    expect(textes).not.toMatch(/\bM\.\s|\bMme\s|\bMM\.\s/);
  });

  it("takes Outscale's chain up to its top, GIMD, by Dassault Systèmes' 2025 registration document: « probable », GLEIF being the group's own declaration", () => {
    const chaine = chaineDepuisSociete("outscale", societes);
    expect(chaine.mere?.cle).toBe("groupe-industriel-marcel-dassault");
    expect(chaine.niveau).toBe("probable");
    expect(maillonsDe("outscale", societes).map((m) => m.cle)).toEqual([
      "dassault-systemes",
      "groupe-industriel-marcel-dassault",
    ]);
    // The intermediate holding company is no link of the chain, and no longer an entry of the referential.
    expect(societes.societes["dassault-systemes-international"]).toBeUndefined();
  });

  it("names no person: the top of a chain says « personnes physiques », never a name", () => {
    expect(societes.societes["groupe-industriel-marcel-dassault"]?.controle).toContain("personnes physiques");
    expect(JSON.stringify(societes.societes["groupe-industriel-marcel-dassault"])).not.toMatch(/famille/i);
  });
});

// Version 0.7 (04/12/2026): the end of the « non déterminé », its first part.
const nouvelles = restent([
  "strikwerda-investments-bv",
  "your-world-finco-i-bv",
  "your-world-finco-ii-bv",
  "total-webhosting-solutions-bv",
  "internet-privatstiftung-austria",
  "ipcom",
  "antin-elephant-bidco-bv",
  "eurofiber-holding-bv",
  "imagina-international",
  "oditop",
  "odilink",
  "ontolia",
  "ozinvest",
  "ozitem-developpement",
  "owentis",
  "ip-max",
  "mk-netzdienste",
]);
const cles = (cle: string) => maillonsDe(cle, societes).map((m) => m.cle);

describe("the companies' referential, version 0.7", () => {
  it("adds 17 companies in its first part, two of them gone on 23/12/2026, read on 04/12/2026 or later, with their sources and no person's name", () => {
    expect(nouvelles).toHaveLength(17 - 2);
    expect(Object.keys(societes.societes)).toHaveLength(nombreDeSocietes());
    for (const cle of nouvelles) {
      const s = societes.societes[cle];
      expect(s, cle).toBeDefined();
      expect(
        [...(s?.sources ?? []), ...(s?.sources_mere ?? [])].every(
          (x) => x.lu_le === "2026-12-04" || luSousV0_13(cle, x.lu_le),
        ),
        cle,
      ).toBe(true);
      expect(s?.sources.length, cle).toBeGreaterThan(0);
      // A top says how it is controlled, never by a name; a chain stopped on an unknown parent says what was tried.
      if (s?.mere === null) expect(s.controle, cle).toBeDefined();
      if (s?.mere === MERE_INCONNUE)
        expect(s.note, cle).toMatch(
          relancesV0_13.includes(cle)
            ? /maison mère non trouvée au 08\/12\/2026/i
            : recherchesV0_21.includes(cle)
              ? /maison mère non trouvée au 15\/12\/2026/i
              : /maison mère non trouvée au 04\/12\/2026/i,
        );
    }
    const textes = JSON.stringify(nouvelles.map((cle) => societes.societes[cle]));
    expect(textes).not.toMatch(/président|directeur général|\bPDG\b|héritier|famille/i);
    expect(textes).not.toMatch(/societe\.com|northdata|moneyhouse|peeringdb|pappers/i);
  });

  it("takes Nameshield to LADN, at the top of its chain: owned by the employees of the group, a French company, « probable » (the group and its endowment fund)", () => {
    const nameshield = societes.societes["nameshield"];
    expect(nameshield?.mere).toBe("ladn");
    expect(societes.societes["ladn"]?.mere).toBeNull();
    expect(societes.societes["ladn"]?.controle).toContain("salariés");
    expect(nameshield?.lei).toBe("96950004X64I13JQDH86");
    const chaine = chaineDepuisSociete("nameshield", societes);
    expect(chaine.mere).toMatchObject({ cle: "ladn", pays: "FR" });
    expect(chaine.categorie).toBe("France");
    expect(chaine.niveau).toBe("probable");
  });

  it("takes Gandi and O2switch to Strikwerda Investments B.V. (Netherlands) by Total Webhosting Solutions, « probable »", () => {
    for (const cle of ["gandi", "o2switch"]) {
      expect(cles(cle), cle).toEqual([
        "total-webhosting-solutions-bv",
        "your-world-finco-ii-bv",
        "your-world-finco-i-bv",
        "strikwerda-investments-bv",
      ]);
      const chaine = chaineDepuisSociete(cle, societes);
      expect(chaine.mere?.cle, cle).toBe("strikwerda-investments-bv");
      expect(chaine.mere?.pays, cle).toBe("NL");
      expect(chaine.mere?.controle, cle).toContain("personnes physiques");
      expect(chaine.categorie, cle).toBe("UE hors France");
      // The direct parent of the French company is written nowhere: the link to the group has one producer.
      expect(chaine.niveau, cle).toBe("probable");
      expect(niveauSources(societes.societes[cle]?.sources_mere ?? []), cle).toBe("probable");
    }
    // The top has the group's own page; GLEIF's exception is its own declaration: « probable », like the links.
    expect(chaineDepuisSociete("strikwerda-investments-bv", societes).niveau).toBe("probable");
    expect(chaineDepuisSociete("total-webhosting-solutions-bv", societes).niveau).toBe("probable");
  });

  it("takes ipcom GmbH (Austria) to a private foundation at the top, in Austria", () => {
    expect(cles("ipcom")).toEqual(["internet-privatstiftung-austria"]);
    const chaine = chaineDepuisSociete("ipcom", societes);
    expect(chaine.societe).toMatchObject({ cle: "ipcom", pays: "AT" });
    expect(chaine.mere).toMatchObject({ cle: "internet-privatstiftung-austria", pays: "AT" });
    expect(chaine.mere?.controle).toContain("Privatstiftung");
    // 0.13: the advisory board of « .at » says it too, beside the Firmenbuch: the link is « confirmé » (method 0.5).
    expect(chaine.niveau).toBe("confirmé");
    expect(chaineDepuisSociete("internet-privatstiftung-austria", societes).niveau).toBe("confirmé");
  });

  it("takes Eurofiber France to Antin Elephant Bidco B.V., controlled by funds, all in the European Union", () => {
    expect(cles("eurofiber-france")).toEqual(["eurofiber-nederland-bv", "antin-elephant-bidco-bv"]);
    const chaine = chaineDepuisSociete("eurofiber-france", societes);
    expect(chaine.mere).toMatchObject({ cle: "antin-elephant-bidco-bv", pays: "NL" });
    expect(chaine.mere?.controle).toContain("fonds");
    expect(chaine.categorie).toBe("UE hors France");
    expect(chaine.niveau).toBe("probable");
    expect(societes.societes["eurofiber-nederland-bv"]?.pays).toBe("NL");
  });

  it("takes Actimage Consulting to Imagina International (Luxembourg), at the top, controlled by natural persons", () => {
    expect(cles("actimage-consulting")).toEqual(["imagina-international"]);
    const chaine = chaineDepuisSociete("actimage-consulting", societes);
    expect(chaine.mere).toMatchObject({ cle: "imagina-international", pays: "LU", controle: "personnes physiques" });
    expect(chaine.categorie).toBe("UE hors France");
    expect(chaine.niveau).toBe("probable");
  });

  it("takes Odigo to Oditop, controlled by funds managed by Seven2: all in France", () => {
    expect(cles("odigo")).toEqual(["odilink", "oditop"]);
    const chaine = chaineDepuisSociete("odigo", societes);
    expect(chaine.mere).toMatchObject({ cle: "oditop", pays: "FR" });
    expect(chaine.mere?.controle).toContain("Seven2");
    expect(chaine.categorie).toBe("France");
    expect(chaine.niveau).toBe("probable");
  });

  it("makes DRI a top of its own chain, owned by its employees, under the identity of Digital Rural Informatique", () => {
    const dri = societes.societes["dri"];
    expect(dri?.mere).toBeNull();
    expect(dri?.controle).toBe("salariés (personnes physiques)");
    expect(dri?.nom).toBe("Digital Rural Informatique (DRI)");
    expect(dri?.note).toContain("439537705");
    expect(chaineDepuisSociete("dri", societes).categorie).toBe("France");
  });

  it("stops the chains of NFrance Conseil and Owentis on a parent not found, with what was tried", () => {
    expect(cles("nfrance-conseil")).toEqual(["ontolia"]);
    expect(societes.societes["ontolia"]?.mere).toBe(MERE_INCONNUE);
    expect(chaineDepuisSociete("nfrance-conseil", societes).mere).toBeNull();
    expect(cles("owentis")).toEqual(["ozinvest"]);
    // Version 0.16: OzInvest is written at the top, « probable » (see below).
    expect(societes.societes["ozinvest"]?.mere).toBeNull();
    expect(chaineDepuisSociete("owentis", societes).mere).toMatchObject({ cle: "ozinvest", pays: "FR" });
    // IP-Max SA (0.13): « opérateur indépendant » says nothing of the capital: no top, searched again on 08/12/2026.
    const ipMax = societes.societes["ip-max"] as (Societe & { mere_cherchee_le?: string }) | undefined;
    expect(ipMax).toMatchObject({ pays: "CH", mere: MERE_INCONNUE, mere_cherchee_le: "2026-12-08", sources_mere: [] });
    expect(ipMax?.controle).toBeUndefined();
    expect(ipMax?.note).toContain("ne dit rien du capital");
    expect(chaineDepuisSociete("ip-max", societes).societe?.pays).toBe("CH");
  });

  it("makes MK Netzdienste GmbH a German top controlled by natural persons, the name of the RIPE staying in the AS table", () => {
    const chaine = chaineDepuisSociete("mk-netzdienste", societes);
    expect(chaine.mere).toMatchObject({ cle: "mk-netzdienste", pays: "DE", controle: "personnes physiques" });
    expect(chaine.niveau).toBe("probable");
    expect(tableAs.as["25394"]?.titulaire_registre).toBe(
      "MK Netzdienste Verwaltungs GmbH trading as MK Netzdienste GmbH & Co. KG",
    );
  });

  it("never lets a presidency read at Sirene make a link « confirmé » by itself (rule of 0.7)", () => {
    // Two links still rest on it; three now rest on the decisions of the sole shareholder, filed at the INPI (0.23).
    const hoteDuLien = {
      "eurofiber-france": "data.inpi.fr",
      "actimage-consulting": "data.inpi.fr",
      odigo: "recherche-entreprises.api.gouv.fr",
      odilink: "data.inpi.fr",
      owentis: "recherche-entreprises.api.gouv.fr",
    };
    for (const [cle, hote] of Object.entries(hoteDuLien)) {
      const liens = societes.societes[cle]?.sources_mere ?? [];
      expect(
        liens.map((x) => new URL(x.url).hostname),
        cle,
      ).toEqual([hote]);
      expect(niveauSources(liens), cle).toBe("probable");
    }
    // The sixth, Ozitem Développement, left the table (SORTIES).
    expect(societes.societes["ozitem-developpement"]).toBeUndefined();
  });
});

// Version 0.7, its second part (04/12/2026): ten French companies, the three AS lines untouched but Eyona's note.
type AvecRecherche = Societe & { mere_cherchee_le?: string };
const recherchee = (cle: string) => (societes.societes[cle] as AvecRecherche | undefined)?.mere_cherchee_le;
const hotes = (cle: string, champ: "sources" | "sources_mere") =>
  (societes.societes[cle]?.[champ] ?? []).map((x) => new URL(x.url).hostname);
/** The producers written on the sources (method 0.7), in the order of the file. */
const producteurs = (cle: string, champ: "sources" | "sources_mere") =>
  (societes.societes[cle]?.[champ] ?? []).map((x) => x.producteur);
const nouvellesV0_7 = [
  "neurones",
  "host-developpement",
  "sewan",
  "clever-age",
  "clever-aircraft",
  "bbqasf",
  "sas-valence-914993795",
];

describe("the companies' referential, version 0.7, its second part", () => {
  it("adds seven companies read on 04/12/2026 or later and names no person, a family and a presidency being said by their nature", () => {
    for (const cle of nouvellesV0_7) {
      const s = societes.societes[cle];
      expect(s, cle).toBeDefined();
      expect(s?.pays, cle).toBe("FR");
      expect(
        [...(s?.sources ?? []), ...(s?.sources_mere ?? [])].every(
          (x) => x.lu_le === "2026-12-04" || luSousV0_21(cle, x.lu_le) || luSousV0_23(cle, x.lu_le),
        ),
        cle,
      ).toBe(true);
      if (s?.mere === null) expect(s.controle, cle).toBeDefined();
    }
    const textes = JSON.stringify(societes.societes);
    expect(textes).not.toMatch(/président|directeur général|\bPDG\b|héritier/i);
    // The company of Valence that presides Axess Groupe is designated by its SIREN: its name could reprise a first name.
    expect(societes.societes["sas-valence-914993795"]?.nom).toBe("SAS de Valence (SIREN 914993795)");
    expect(societes.societes["axess-groupe"]?.note).toContain("elle se désigne par son SIREN");
    expect(societes.societes["host-developpement"]?.controle).toBe(
      "une famille (personnes physiques), qui la détient à 100 %",
    );
    expect(societes.societes["host-developpement"]?.sources_mere.map((x) => x.titre).join(" ")).toContain("non repris");
  });

  it("takes Cloud Temple to Host Développement, held by a family, by Neurones: the link to Neurones « probable », the chain « probable »", () => {
    expect(cles("cloud-temple")).toEqual(["neurones", "host-developpement"]);
    const chaine = chaineDepuisSociete("cloud-temple", societes);
    expect(chaine.mere).toMatchObject({ cle: "host-developpement", pays: "FR" });
    expect(chaine.mere?.controle).toContain("famille");
    expect(chaine.categorie).toBe("France");
    // Neurones's own registration document: one producer. GLEIF on the accounts of the group is its own declaration
    // (the rule of the versions 0.10 and 0.11): the relation stays in the note.
    expect(hotes("cloud-temple", "sources_mere")).toEqual(["www.neurones.net"]);
    expect(niveauSources(societes.societes["cloud-temple"]?.sources_mere ?? [])).toBe("probable");
    expect(societes.societes["cloud-temple"]?.note).toContain("« FULLY_CORROBORATED »");
    expect(societes.societes["cloud-temple"]?.note).toContain("n'est pas un second producteur du lien");
    expect(societes.societes["cloud-temple"]?.lei).toBe("969500ZF67WCYAIVXV54");
    // GLEIF cites Neurones's document for the link to Host Développement: one producer in substance, so « probable ».
    expect(hotes("neurones", "sources_mere")).toEqual(["www.neurones.net"]);
    expect(chaine.niveau).toBe("probable");
    // The top itself has one producer in substance: Neurones's document, and Host Développement's own declaration to GLEIF.
    expect(chaineDepuisSociete("host-developpement", societes).niveau).toBe("probable");
  });

  it("takes Alfa-Safety to BBQASF (natural persons) by Clever Age and Clever Aircraft, « probable »: the SAS under its Sirene name", () => {
    expect(cles("alfa-safety")).toEqual(["clever-age", "clever-aircraft", "bbqasf"]);
    const chaine = chaineDepuisSociete("alfa-safety", societes);
    expect(chaine.mere).toMatchObject({ cle: "bbqasf", pays: "FR", controle: "personnes physiques" });
    expect(chaine.categorie).toBe("France");
    expect(chaine.niveau).toBe("probable");
    expect(societes.societes["alfa-safety"]?.nom).toBe("Alfa-Safety SAS");
    expect(societes.societes["alfa-safety"]?.sources.map((x) => x.url)).toContain(
      "https://recherche-entreprises.api.gouv.fr/search?q=405100587",
    );
    expect(societes.societes["alfa-safety"]?.note).toContain("ALFA.SAFETY.");
    expect(hotes("alfa-safety", "sources_mere")).toEqual(["www.alfa-safety.fr"]);
  });

  it("takes Axess Online to a SAS of Valence at the top, by Axess Groupe and another SAS of Valence, « probable »", () => {
    expect(cles("axess-online")).toEqual(["axess-groupe", "sas-valence-914993795", "sas-valence-850607300"]);
    const chaine = chaineDepuisSociete("axess-online", societes);
    expect(chaine.mere).toMatchObject({ cle: "sas-valence-850607300", pays: "FR" });
    expect(chaine.mere?.controle).toContain("personnes physiques");
    expect(chaine.categorie).toBe("France");
    expect(chaine.niveau).toBe("probable");
    // Its LEI has lapsed (noted on 08/12/2026): a lapsed LEI is not written.
    expect(societes.societes["sas-valence-914993795"]?.lei).toBeUndefined();
  });

  it("makes Octopuce and Boscop tops of their own chain, in France", () => {
    const octopuce = chaineDepuisSociete("octopuce", societes);
    expect(octopuce.mere).toMatchObject({ cle: "octopuce", pays: "FR", controle: "personnes physiques" });
    expect(octopuce.categorie).toBe("France");
    expect(octopuce.niveau).toBe("probable");
    expect(societes.societes["octopuce"]?.lei).toBe("969500AESU8W36TYI473");
    expect(societes.societes["octopuce"]?.sources.map((x) => x.url)).toContain(
      "https://recherche-entreprises.api.gouv.fr/search?q=480189067",
    );
    const boscop = chaineDepuisSociete("boscop", societes);
    expect(boscop.mere?.cle).toBe("boscop");
    expect(boscop.mere?.controle).toContain("salariés");
    expect(boscop.categorie).toBe("France");
    // Only the company itself says that its employees hold all the capital.
    expect(boscop.niveau).toBe("probable");
    expect(hotes("boscop", "sources_mere")).toEqual(["boscop.fr"]);
  });

  it("stops Ikoula Net's chain above Sewan, at Altissimum, whose parent was not found, and keeps the link « probable »", () => {
    // Version 0.21 (15/12/2026) read Sewan's parent at the INPI: the chain goes one link further, and still stops.
    expect(cles("ikoula-net")).toEqual(["sewan", "altissimum"]);
    const chaine = chaineDepuisSociete("ikoula-net", societes);
    expect(chaine.mere).toBeNull();
    expect(chaine.categorie).toBe("non déterminé");
    expect(chaine.niveauSociete).toBe("confirmé");
    expect(societes.societes["sewan"]).toMatchObject({ pays: "FR", mere: "altissimum" });
    expect(societes.societes["altissimum"]).toMatchObject({ pays: "FR", mere: MERE_INCONNUE });
    expect(societes.societes["altissimum"]?.note).toMatch(/maison mère non trouvée au 15\/12\/2026/i);
    // The company and its group are one producer (fiche 58), the press a control only (fiche 59).
    expect(hotes("ikoula-net", "sources_mere")).toEqual(["data.inpi.fr"]);
    expect(niveauSources(societes.societes["ikoula-net"]?.sources_mere ?? [])).toBe("probable");
  });

  it("gives Alwaysdata, Evolix, Eyona and Over-Link their certain identity: three tops held by natural persons, one parent not found", () => {
    const sirene = { alwaysdata: "492893490", evolix: "451952295", eyona: "790645865", "over-link": "443569330" };
    for (const [cle, siren] of Object.entries(sirene)) {
      const s = societes.societes[cle];
      expect(
        s?.sources.map((x) => x.url),
        cle,
      ).toContain(`https://recherche-entreprises.api.gouv.fr/search?q=${siren}`);
      // Sirene and the company's own legal notice: two producers for the identity.
      expect(chaineDepuisSociete(cle, societes).niveauSociete, cle).toBe("confirmé");
    }
    for (const cle of ["over-link"]) {
      expect(societes.societes[cle]?.mere, cle).toBe(MERE_INCONNUE);
      expect(societes.societes[cle]?.note, cle).toMatch(ouvertureDe(cle));
      expect(chaineDepuisSociete(cle, societes).mere, cle).toBeNull();
    }
    // What Alwaysdata, Eyona and Evolix filed at the INPI says who holds all the capital (0.23, 0.24): tops, never a name.
    const controles = {
      alwaysdata: "personnes physiques (quatre associés)",
      eyona: "une personne physique, seule actionnaire (en 2021)",
      evolix: "personnes physiques (deux associés)",
    };
    for (const [cle, controle] of Object.entries(controles)) {
      expect(societes.societes[cle], cle).toMatchObject({ mere: null, controle });
      expect(hotes(cle, "sources_mere"), cle).toEqual(["data.inpi.fr"]);
      expect(chaineDepuisSociete(cle, societes), cle).toMatchObject({ mere: { cle }, niveau: "probable" });
    }
    // The candidate that the note of 22/11/2026 had set aside is the right company of Eyona.
    expect(societes.societes["eyona"]?.note).toContain("L'identité est établie par ses mentions légales");
    const ligne = tableAs.as["50954"] as (LigneAs & { note?: string }) | undefined;
    expect(ligne?.sources.map((x) => x.url)).toContain("https://recherche-entreprises.api.gouv.fr/search?q=790645865");
    expect(ligne?.note).not.toContain("sans rapport apparent");
  });

  it("dates every parent not found: « mere_cherchee_le » is the day of the search, on those only", () => {
    const inconnues = Object.entries(societes.societes)
      .filter(([, s]) => s.mere === MERE_INCONNUE && /maison mère non trouvée au 04\/12\/2026/i.test(s.note ?? ""))
      .map(([cle]) => cle)
      .sort();
    // The eight of version 0.7, the eight of version 0.8 (adista, combell-nv, etix-everywhere-holding-france,
    // koesio-groupe, mimecast-services-limited, scalair, sdv6tm, tiggee-llc) and the eleven of version 0.9; the
    // versions from 0.13 to 0.23 then wrote the parent of some of them, or searched some again (another day of search).
    expect(inconnues).toEqual(
      [
        "adista",
        "alwaysdata",
        "combell-nv",
        "etix-everywhere-holding-france",
        "evolix",
        "eyona",
        "ip-max",
        "koesio-groupe",
        "mimecast-services-limited",
        "ontolia",
        "over-link",
        "ozinvest",
        "scalair",
        "sdv6tm",
        "sewan",
        "tiggee-llc",
        // Cogent Communications Holdings, Inc.: the link of Cogent Communications, LLC is written, its top is not.
        "cogent-communications-holdings",
        ...sansMereV0_9,
        ...sansMereV0_10,
        ...sansMereV0_11,
      ]
        .filter((cle) => !resolusApres.includes(cle) && !relancesV0_13.includes(cle))
        .filter((cle) => !recherchesV0_19.includes(cle) && !recherchesV0_21.includes(cle))
        .filter((cle) => !recherchesV0_23.includes(cle))
        .sort(),
    );
    for (const cle of inconnues) expect(recherchee(cle), cle).toBe("2026-12-04");
    // Where the parent is known (NFrance Conseil, Owentis, Ikoula Net), the unknown link is the one above, dated there.
    for (const [cle, s] of Object.entries(societes.societes)) {
      const date = (s as AvecRecherche).mere_cherchee_le;
      if (date !== undefined) {
        expect(date, cle).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(s.mere, cle).toBe(MERE_INCONNUE);
      }
    }
  });

  it("never counts a presidency read at Sirene as a producer of a link of the second part of 0.7", () => {
    for (const cle of ["alfa-safety", "clever-age", "clever-aircraft", "axess-groupe", "ikoula-net", "neurones"]) {
      expect(hotes(cle, "sources_mere"), cle).not.toContain("recherche-entreprises.api.gouv.fr");
      expect(niveauSources(societes.societes[cle]?.sources_mere ?? []), cle).toBe("probable");
    }
  });

  it("changes no other company: the 17 of the first part of 0.7 keep their chain", () => {
    expect(cles("gandi")).toEqual([
      "total-webhosting-solutions-bv",
      "your-world-finco-ii-bv",
      "your-world-finco-i-bv",
      "strikwerda-investments-bv",
    ]);
    expect(cles("owentis")).toEqual(["ozinvest"]);
    expect(cles("nfrance-conseil")).toEqual(["ontolia"]);
    expect(Object.keys(societes.societes)).toHaveLength(nombreDeSocietes());
  });
});

describe("the AS table, version 0.5", () => {
  it("links AS209453 to Gandi, with the same holder as AS29169 and AS203476", () => {
    const ligne = chaineDepuisAs(209453, tableAs, societes);
    expect(ligne.societe?.cle).toBe("gandi");
    expect(ligne.niveauAs).toBe("confirmé");
    expect(tableAs.as["209453"]?.titulaire_registre).toBe("GANDI SAS");
    for (const n of ["29169", "203476", "209453"]) expect(tableAs.as[n]?.societe, n).toBe("gandi");
    // The chain of AS209453 now reaches its top, in the Netherlands.
    expect(ligne.mere?.cle).toBe("strikwerda-investments-bv");
  });

  it("links AS1921 and AS207021 together to ipcom GmbH (RcodeZero), AS39444 to Owentis, AS25091 to IP-Max, AS6738 to DRI", () => {
    for (const n of [1921, 207021]) {
      const ligne = chaineDepuisAs(n, tableAs, societes);
      expect(ligne.societe?.cle, String(n)).toBe("ipcom");
      expect(ligne.mere?.cle, String(n)).toBe("internet-privatstiftung-austria");
      expect(ligne.niveauAs, String(n)).toBe("confirmé");
    }
    expect(tableAs.as["39444"]).toMatchObject({ societe: "owentis", titulaire_registre: "OWENTIS SAS" });
    expect(tableAs.as["25091"]).toMatchObject({ societe: "ip-max", titulaire_registre: "IP-Max SA" });
    expect(tableAs.as["25394"]?.societe).toBe("mk-netzdienste");
    expect(tableAs.as["6738"]).toMatchObject({ societe: "dri", titulaire_registre: "DRI SAS" });
    expect(chaineDepuisAs(6738, tableAs, societes).niveauAs).toBe("confirmé");
    // Each line has two producers, and the six new ones were read on 04/12/2026.
    for (const n of ["209453", "1921", "207021", "39444", "25091", "25394"])
      expect(
        tableAs.as[n]?.sources.every((x) => x.lu_le === "2026-12-04"),
        n,
      ).toBe(true);
  });
});

// Version 0.8 / 0.6 (04/12/2026): eighteen AS of the State with no company linked.
/** The free note of an AS line (an optional field of the table, as the lines of 0.5 already have). */
const noteAs = (n: string): string => (tableAs.as[n] as (LigneAs & { note?: string }) | undefined)?.note ?? "";
const dateDe = (cle: string): string[] =>
  [...(societes.societes[cle]?.sources ?? []), ...(societes.societes[cle]?.sources_mere ?? [])]
    .map((x) => x.lu_le)
    .filter((jour) => !luSousV0_13(cle, jour));
const texteDe = (cle: string): string => JSON.stringify(societes.societes[cle]);
/** The sentence of the notes that version 0.23 wrote again: a network names who runs it, not who edits the service on it. */
const PAS_LE_SERVICE = "Le titulaire exploite le réseau ; il n'édite pas forcément le service qui s'y trouve.";
/** The sources of a line of the AS table, without those that version 0.23 read on 23/12/2026, the three of 26/12/2026 and the one of 31/12/2026. */
const sansV0_23 = (n: string) =>
  (tableAs.as[n]?.sources ?? []).filter(
    (x) =>
      !(x.lu_le === "2026-12-23" && asRelusV0_23.includes(n)) &&
      !(x.lu_le === "2026-12-26" && ["20857", "206834", "62597"].includes(n)) &&
      !(x.lu_le === "2026-12-31" && n === "47583"),
  );
/** The numbers of four companies in the Hungarian register, that their GLEIF records carry: « 01- » reads like a telephone. */
const NUMEROS_HONGROIS = ["01-10-041928", "01-10-142446", "01-10-042190", "01-10-044993"];
const sansNumerosHongrois = (texte: string): string =>
  NUMEROS_HONGROIS.reduce((t, numero) => t.replaceAll(numero, "(numéro)"), texte);
/** The tops that version 0.8 writes: a nature in « controle », never a name. */
const sommetsV0_8 = [
  "its-participations",
  "altitude",
  "cisco-systems-inc",
  "team-internet-group-plc",
  "afnic",
  "digicert-inc",
];
/** The parents not found of version 0.8, each with what was tried and the day of the search. */
const sansMereV0_8 = [
  "adista",
  "combell-nv",
  "etix-everywhere-holding-france",
  "koesio-groupe",
  "mimecast-services-limited",
  "scalair",
  "sdv6tm",
  "tiggee-llc",
];
/** The links that rest on a document of more than two years (an exception to the age convention of the card 58). */
const liensAnciens = ["its-integra", "its-participations", "altitude", "nordnet"];

describe("the companies' referential, version 0.8", () => {
  it("adds 26 companies after the 114 that remain of the 116, in the order of the file, read on 04/12/2026 or later, with their sources", () => {
    expect(nouvellesV0_8).toHaveLength(26);
    expect(debutDe(nouvellesV0_8)).toBe(114);
    expect(aLaPlaceDe(nouvellesV0_8, Object.keys(societes.societes))).toEqual(nouvellesV0_8);
    expect(Object.keys(societes.societes)).toHaveLength(nombreDeSocietes());
    for (const cle of nouvellesV0_8) {
      const s = societes.societes[cle];
      expect(s?.sources.length, cle).toBeGreaterThan(0);
      expect(new Set(dateDe(cle)), cle).toEqual(new Set(["2026-12-04"]));
    }
  });

  it("names no person, no role, no address, and reads none of the pages that the card 58 and 59 do not allow", () => {
    // The addresses are not texts: a date in a file name (2023.01.04) looks like a telephone number.
    const textes = JSON.stringify(
      nouvellesV0_8.map((cle) => societes.societes[cle]),
      (cle, v) => (cle === "url" ? undefined : v),
    );
    expect(textes).not.toMatch(/président|directeur général|\bPDG\b|héritier|fondateur/i);
    expect(textes).not.toMatch(/\bM\.\s|\bMme\s|\bMM\.\s|Monsieur|Madame/);
    expect(motifsPersonnels(textes)).toEqual([]);
    expect(textes).not.toMatch(/societe\.com|northdata|moneyhouse|peeringdb|pappers|wikipedia|wikidata/i);
    // Refused or closed to robots, never read: DigiCert (anti-robot barrier), DNS Made Easy, IDIA, CIO Dive, the legal
    // notices of Linkt (robots.txt), the pages of the British register of persons with significant control (card 37).
    const hotes = nouvellesV0_8.flatMap((cle) => [
      ...(societes.societes[cle]?.sources ?? []),
      ...(societes.societes[cle]?.sources_mere ?? []),
    ]);
    const adresses = hotes.map((x) => x.url);
    const noms = hotes.map((x) => new URL(x.url).hostname);
    for (const refuse of ["www.digicert.com", "digicert.com", "dnsmadeeasy.com", "www.ca-idia.com", "www.ciodive.com"])
      expect(noms, refuse).not.toContain(refuse);
    // Since 08/12/2026 (card 37): Mimecast's accounts, downloaded by hand, cited at the address of
    // the company's filings; still never the register of persons with significant control.
    expect(
      adresses.filter((a) => new URL(a).hostname === "find-and-update.company-information.service.gov.uk"),
    ).toEqual(["https://find-and-update.company-information.service.gov.uk/company/04901524/filing-history"]);
    expect(adresses.some((a) => /linkt\.fr\/mentions-legales/.test(a))).toBe(false);
    // A press or a law firm is a control, cited in a note, never a source (cards 58 and 59).
    for (const presse of [
      "next.ink",
      "www.solutions-numeriques.com",
      "securityjournalamericas.com",
      "www.goodwinlaw.com",
      "www.lemondeinformatique.fr",
    ])
      expect(noms, presse).not.toContain(presse);
  });

  it("writes a top only with its nature, a family or natural persons being said by their nature", () => {
    for (const cle of sommetsV0_8) {
      const s = societes.societes[cle];
      expect(s?.mere, cle).toBeNull();
      expect(s?.controle, cle).toBeDefined();
      expect(s?.sources_mere.length, cle).toBeGreaterThan(0);
    }
    expect(societes.societes["its-participations"]?.controle).toContain("personnes physiques");
    expect(societes.societes["altitude"]?.controle).toContain("une famille (personnes physiques)");
    expect(societes.societes["cisco-systems-inc"]?.controle).toContain("selon GLEIF");
    expect(societes.societes["digicert-inc"]?.controle).toContain("selon GLEIF");
  });

  it("stops each chain without a source for its top on « maison mère non trouvée », at the day of its last search, with what was tried", () => {
    for (const cle of sansMereV0_8.filter((c) => !resolusApres.includes(c) && !recherchesV0_19.includes(c))) {
      const s = societes.societes[cle] as AvecRecherche | undefined;
      expect(s?.mere, cle).toBe(MERE_INCONNUE);
      expect(s?.mere_cherchee_le, cle).toBe(jourDeRecherche(cle));
      expect(s?.sources_mere, cle).toEqual([]);
      expect(s?.note, cle).toMatch(/^Maison mère non trouvée au 04\/12\/2026\. Essayé :/);
      expect(chaineDepuisSociete(cle, societes).mere, cle).toBeNull();
    }
    // Nothing else of this version carries a date of search.
    for (const cle of nouvellesV0_8.filter((c) => !sansMereV0_8.includes(c)))
      expect(recherchee(cle), cle).toBeUndefined();
  });

  it("never lets a document of more than two years confirm: such a link has one producer and says its age", () => {
    for (const cle of liensAnciens) {
      const s = societes.societes[cle];
      const liens = s?.sources_mere ?? [];
      expect(liens.length, cle).toBe(1);
      expect(niveauSources(liens), cle).toBe("probable");
      expect(liens[0]?.titre, cle).toMatch(/plus de (cinq|six|sept|quatre) ans/);
      expect(s?.note, cle).toMatch(
        /un document ancien, seul de son espèce, ne donne que ce niveau : fiche 58|plus de six ans/,
      );
    }
    // The accounts of 2025 stand beside the notice of 2020 for ITS Group (0.24): the same producer, and still « probable ».
    const its = societes.societes["its-group"]?.sources_mere ?? [];
    expect(its.map((s) => [s.producteur, /plus de six ans/.test(s.titre)])).toEqual([
      ["elle-meme", false],
      ["elle-meme", true],
    ]);
    expect(niveauSources(its)).toBe("probable");
  });

  it("counts INPI as the company itself: a link with a filing there has no other producer beside it (fiche 35)", () => {
    const inpi = (u: string) => new URL(u).hostname === "data.inpi.fr";
    const melanges: string[] = [];
    for (const [cle, s] of Object.entries(societes.societes)) {
      const liens = s.sources_mere ?? [];
      if (!liens.some((l) => inpi(l.url))) continue;
      expect(
        liens.filter((l) => l.producteur !== "elle-meme").map((l) => l.url),
        cle,
      ).toEqual([]);
      if (liens.some((l) => !inpi(l.url))) melanges.push(cle);
    }
    // Beside a filing, eight links also cite another declaration of the company or of its group: the same producer.
    expect(melanges.sort()).toEqual([
      "apx-integration-sas",
      "bbqasf",
      "canal-plus-telecom-sas",
      "clever-age",
      "evolem-plateforme-ii",
      "its-group",
      "ladn",
      "ozinvest",
    ]);
  });

  it("confirms no link with a producer that repeats the company: Key-Systems to Team Internet, like Register to Combell, is « probable »", () => {
    // Register's own page alone: GLEIF's relation is the company's own declaration (« ENTITY_SUPPLIED_ONLY »), kept in the note.
    expect(hotes("register", "sources_mere")).toEqual(["www.register.it"]);
    expect(societes.societes["register"]?.note).toContain("ENTITY_SUPPLIED_ONLY");
    // Key-Systems' own page alone: GLEIF corroborates the relation on the accounts of the group, its own declaration.
    expect(hotes("key-systems", "sources_mere")).toEqual(["www.key-systems.net"]);
    expect(niveauSources(societes.societes["key-systems"]?.sources_mere ?? [])).toBe("probable");
    expect(societes.societes["key-systems"]?.note).toContain("« FULLY_CORROBORATED »");
    expect(societes.societes["key-systems"]?.note).toContain("n'est pas un second producteur du lien");
    // But a presidency read at Sirene gives « probable » alone, and a group's page with its company counts once.
    for (const cle of ["register", "etix-everywhere-ouest", "koesio-networks", "linkt", "etix-everywhere-france"]) {
      expect(niveauSources(societes.societes[cle]?.sources_mere ?? []), cle).toBe("probable");
    }
    expect(hotes("etix-everywhere-ouest", "sources_mere")).toEqual(["recherche-entreprises.api.gouv.fr"]);
    for (const cle of ["koesio-networks", "linkt"])
      expect(hotes(cle, "sources_mere"), cle).not.toContain("recherche-entreprises.api.gouv.fr");
  });

  it("takes ITS Integra to ITS Participations by ITS Group, in France, « probable »", () => {
    expect(cles("its-integra")).toEqual(["its-group", "its-participations"]);
    const chaine = chaineDepuisSociete("its-integra", societes);
    expect(chaine.mere).toMatchObject({ cle: "its-participations", pays: "FR" });
    expect(chaine.categorie).toBe("France");
    expect(chaine.niveau).toBe("probable");
    expect(chaine.niveauSociete).toBe("confirmé");
  });

  it("takes Linkt to Altitude (a family) by ATH, and Nordnet to Orange, in France, « probable »", () => {
    expect(cles("linkt")).toEqual(["ath", "altitude"]);
    expect(chaineDepuisSociete("linkt", societes).mere).toMatchObject({ cle: "altitude", pays: "FR" });
    expect(chaineDepuisSociete("linkt", societes).niveau).toBe("probable");
    expect(societes.societes["linkt"]?.lei).toBe("9695008I3ADR8JBNIF94");
    const nordnet = chaineDepuisSociete("nordnet", societes);
    expect(nordnet.mere).toMatchObject({ cle: "orange", pays: "FR" });
    expect(nordnet.niveau).toBe("probable");
    // Orange itself is untouched.
    expect(societes.societes["orange"]?.mere).toBeNull();
  });

  it("takes Key-Systems to Team Internet Group plc (United Kingdom): the link and the top « probable »", () => {
    const chaine = chaineDepuisSociete("key-systems", societes);
    expect(chaine.mere).toMatchObject({ cle: "team-internet-group-plc", pays: "GB" });
    expect(chaine.categorie).toBe("Europe hors UE");
    expect(chaine.niveau).toBe("probable");
    expect(niveauSources(societes.societes["team-internet-group-plc"]?.sources_mere ?? [])).toBe("probable");
    expect(societes.societes["key-systems"]?.pays).toBe("DE");
    // The intermediate holding named by GLEIF is a note, not a link.
    expect(societes.societes["key-systems"]?.note).toContain("CentralNic Germany GmbH");
    expect(societes.societes["centralnic-germany-gmbh"]).toBeUndefined();
  });

  it("links AS15418 to its holder Fasthosts Internet Limited, not to ionos-se, with the same ultimate parent", () => {
    expect(tableAs.as["15418"]).toMatchObject({
      societe: "fasthosts-internet-limited",
      titulaire_registre: "Fasthosts Internet Limited",
    });
    expect(tableAs.as["8560"]?.societe).toBe("ionos-se");
    const chaine = chaineDepuisAs(15418, tableAs, societes);
    expect(chaine.mere).toMatchObject({ cle: "united-internet", pays: "DE" });
    expect(chaine.niveauAs).toBe("confirmé");
    expect(chaine.niveau).toBe("probable");
    // The same top as IONOS SE; Fasthosts is in the United Kingdom, farther than Germany.
    expect(chaineDepuisSociete("ionos-se", societes).mere?.cle).toBe("united-internet");
    expect(siegeRetenu("GB", "DE")).toEqual({ pays: "GB", categorie: "Europe hors UE" });
    expect(noteAs("15418")).toContain("ionos-se");
    // The page of the British register of persons with significant control is no source of this company (card 37): since
    // 08/12/2026 its corporate entry is said in the note, as the company's own declaration.
    const fasthosts = societes.societes["fasthosts-internet-limited"];
    expect(JSON.stringify([fasthosts?.sources, fasthosts?.sources_mere, tableAs.as["15418"]])).not.toMatch(
      /persons-with-significant-control/,
    );
    expect(fasthosts?.note).toContain("pas un second producteur");
  });

  it("takes Cisco, Vercara and DigiCert outside Europe, with GLEIF alone for the tops: « probable »", () => {
    for (const [cle, asn] of [
      ["cisco-systems-inc", 30238],
      ["vercara-llc", 12008],
    ] as const) {
      const chaine = chaineDepuisAs(asn, tableAs, societes);
      expect(chaine.societe?.cle).toBe(cle);
      expect(chaine.categorie).toBe("hors d'Europe");
      expect(chaine.niveau).toBe("probable");
    }
    expect(chaineDepuisSociete("vercara-llc", societes).mere).toMatchObject({ cle: "digicert-inc", pays: "US" });
    // Vercara's LEI is lapsed (23/01/2026), DigiCert's valid: only a valid LEI is written.
    expect(societes.societes["vercara-llc"]?.lei).toBeUndefined();
    expect(societes.societes["digicert-inc"]?.lei).toBe("984500C4BDA7A9584A97");
    expect(societes.societes["cisco-systems-inc"]?.lei).toBe("549300LKFJ962MZ46593");
    expect(hotes("digicert-inc", "sources")).toEqual(["api.gleif.org", "data.colorado.gov"]);
    expect(hotes("digicert-inc", "sources_mere")).toEqual(["api.gleif.org"]);
  });

  it("leaves Tiggee LLC without a link to DigiCert: too weak for a published fact, and without effect on the category", () => {
    const tiggee = societes.societes["tiggee-llc"];
    expect(tiggee).toMatchObject({ pays: "US", mere: MERE_INCONNUE });
    expect(Object.keys(societes.societes).some((cle) => /^digicert-inc$/.test(cle))).toBe(true);
    expect(tiggee?.note).toContain("trop fragile pour un fait publié");
    // A company outside Europe stays « hors d'Europe » whatever its parent (siegeRetenu). Since 0.23 its identity has
    // three producers: IPtoASN, the RIPE and the company itself, in its tax account in Texas.
    expect(siegeRetenu("US", null)).toEqual({ pays: null, categorie: "hors d'Europe" });
    expect(chaineDepuisAs(16552, tableAs, societes).niveauSociete).toBe("confirmé");
    expect(hotes("tiggee-llc", "sources")).toEqual(["iptoasn.com", "rdap.db.ripe.net", "data.texas.gov"]);
  });

  it("writes Proofpoint at the top on Thoma Bravo's own words, and no Thoma Bravo, Permira or Mimecast Limited link (0.14)", () => {
    // Mimecast Services was without a parent until version 0.13, which read it in the company's accounts.
    expect(societes.societes["mimecast-services-limited"]).toMatchObject({ pays: "GB", mere: "mimecast-uk-limited" });
    expect(Object.keys(societes.societes).filter((cle) => /permira|mimecast-limited/.test(cle))).toEqual([]);
    // Thoma Bravo manages funds: a management company does not consolidate (method 0.5, point 24), so it is no link.
    expect(societes.societes["thoma-bravo"]).toBeUndefined();
    expect(societes.societes["proofpoint-inc"]).toMatchObject({
      mere: null,
      controle: "fonds gérés par Thoma Bravo (États-Unis) depuis 2021, selon Thoma Bravo",
    });
    expect(cles("proofpoint-inc")).toEqual([]);
    expect([...new Set(hotes("proofpoint-inc", "sources_mere"))]).toEqual(["www.thomabravo.com"]);
    expect(chaineDepuisSociete("proofpoint-inc", societes)).toMatchObject({
      mere: { cle: "proofpoint-inc", pays: "US" },
      niveau: "probable",
    });
    expect(societes.societes["proofpoint-inc"]?.note).toContain("NON_CONSOLIDATING");
    expect(chaineDepuisAs(52129, tableAs, societes).niveauSociete).toBe("confirmé");
  });

  it("writes the Afnic as an association, never as a « société »", () => {
    const afnic = societes.societes["afnic"];
    expect(afnic?.nom).toBe("Afnic (association)");
    expect(afnic?.nom).not.toMatch(/société/i);
    expect(afnic?.controle).toContain("association à but non lucratif");
    expect(afnic?.controle).not.toMatch(/société/i);
    expect(afnic?.note).toContain("jamais une « société »");
    expect(afnic?.mere).toBeNull();
    const chaine = chaineDepuisAs(2486, tableAs, societes);
    expect(chaine.mere).toMatchObject({ cle: "afnic", pays: "FR" });
    expect(chaine.categorie).toBe("France");
    expect(tableAs.as["2486"]?.titulaire_registre).toBe(
      "AFNIC (Association Francaise pour le Nommage Internet en Cooperation)",
    );
  });

  it("takes Register to Combell NV (Belgium), then to team.blue Equityco (Luxembourg), the head that the group's accounts name: « probable »", () => {
    expect(cles("register")).toEqual(["combell-nv", "team-blue-equityco-sarl"]);
    expect(societes.societes["combell-nv"]).toMatchObject({ pays: "BE", mere: "team-blue-equityco-sarl" });
    expect(societes.societes["combell-nv"]?.lei).toBe("549300MR8PRHY5W1FI97");
    expect(chaineDepuisSociete("register", societes).mere).toMatchObject({
      cle: "team-blue-equityco-sarl",
      pays: "LU",
    });
    expect(chaineDepuisSociete("register", societes).niveau).toBe("probable");
    // Register's page says team.blue EquityCo, with no country; the accounts of two other companies of the group name the
    // same head, in Luxembourg (0.23). Until then the table wrote the Topco of the Commission's decision of 2022.
    expect(hotes("combell-nv", "sources_mere")).toEqual(["www.register.it"]);
    expect(societes.societes["combell-nv"]?.note).toContain("team.blue EquityCo");
    expect(societes.societes["combell-nv"]?.note).toContain(
      "Les comptes de deux autres sociétés du groupe (Royaume-Uni et Slovaquie) nomment la même tête.",
    );
    expect(Object.keys(societes.societes).filter((cle) => /team-?blue(?!-denmark|-carrier-limited)/.test(cle))).toEqual(
      ["team-blue-equityco-sarl"],
    );
    // The head: sole control of Hg, which manages funds, according to a decision of the Commission of more than two years.
    const tete = societes.societes["team-blue-equityco-sarl"];
    expect(tete).toMatchObject({ pays: "LU", mere: null });
    expect(tete?.controle).toBe(
      "des fonds gérés par Hg (Royaume-Uni), d'après une décision de la Commission européenne de 2022",
    );
    expect(hotes("team-blue-equityco-sarl", "sources_mere")).toEqual([
      "find-and-update.company-information.service.gov.uk",
      "www.registeruz.sk",
    ]);
    expect(tete?.note).toContain("La décision de la Commission européenne du 29/08/2022 (affaire M.10861,");
    expect(Object.keys(societes.societes).filter((cle) => /^hg|hgcapital/.test(cle))).toEqual([]);
  });

  it("puts Etix Everywhere Ouest at the top on its holding: the joint control of two funds, from the Commission (0.14), is a top", () => {
    expect(cles("etix-everywhere-ouest")).toEqual(["etix-everywhere-france", "etix-everywhere-holding-france"]);
    const holding = societes.societes["etix-everywhere-holding-france"];
    expect(holding?.mere).toBeNull();
    expect(holding?.controle).toContain("contrôle conjoint de deux fonds");
    expect(holding?.controle).toContain("selon la Commission européenne");
    expect(hotes("etix-everywhere-holding-france", "sources_mere")).toEqual(["ec.europa.eu"]);
    expect(holding?.sources_mere[0]?.titre).toMatch(/plus de deux ans/);
    expect(holding?.note).toContain("rapprochement par le nom");
    expect(chaineDepuisSociete("etix-everywhere-ouest", societes)).toMatchObject({
      mere: { cle: "etix-everywhere-holding-france", pays: "FR" },
      niveau: "probable",
    });
    expect(Object.keys(societes.societes).filter((cle) => /infranity|eurazeo|generali|gdcg/.test(cle))).toEqual([]);
  });

  it("puts Koesio Networks at the top on Koesio Groupe, by the decision of the Autorité de la concurrence (0.14), and no investor as a link", () => {
    expect(cles("koesio-networks")).toEqual(["koesio-groupe"]);
    const groupe = societes.societes["koesio-groupe"];
    expect(groupe?.mere).toBeNull();
    expect(groupe?.controle).toContain("contrôle conjoint de Montefiore Investment et d'une famille");
    expect(hotes("koesio-groupe", "sources_mere")).toEqual(["www.autoritedelaconcurrence.fr"]);
    expect(groupe?.sources_mere[0]?.titre).toMatch(/plus de deux ans/);
    expect(chaineDepuisSociete("koesio-networks", societes)).toMatchObject({
      mere: { cle: "koesio-groupe", pays: "FR" },
      niveau: "probable",
    });
    expect(societes.societes["koesio-groupe"]?.lei).toBe("969500BUKELK08ZD7P30");
    expect(Object.keys(societes.societes).filter((cle) => /montefiore|idia/.test(cle))).toEqual([]);
  });

  it("keeps Adista, SDV6TM and Scalair at their certain identity, each with its parent, and names no company by a person", () => {
    for (const [cle, siren] of [
      ["adista", "323159715"],
      ["sdv6tm", "340571728"],
      ["scalair", "447506809"],
    ] as const) {
      expect(
        societes.societes[cle]?.sources.map((x) => x.url),
        cle,
      ).toContain(`https://recherche-entreprises.api.gouv.fr/search?q=${siren}`);
      expect(chaineDepuisSociete(cle, societes).niveauSociete, cle).toBe("confirmé");
    }
    // A company whose name could be a person's is designated by its SIREN alone.
    expect(texteDe("auric")).toContain("SIREN 850441494");
    expect(texteDe("scalair")).toContain("SIREN 931422588");
    expect(texteDe("scalair")).not.toContain(["TOS", "CORPORATION"].join(""));
    expect(texteDe("sdv6tm")).not.toContain(["JCK", "CI"].join(""));
    expect(texteDe("etix-everywhere-holding-france")).not.toContain(["LB", "LT"].join(""));
    // Adista's chain (0.13): to INHERENT by the presidency read at Sirene, then by its accounts, which list Adista among its
    // subsidiaries (0.24); no press, no law firm. Above it, the parent was not found in 0.13; version 0.16 wrote
    // inherent at the top; its own accounts name PROXIMA above it (0.23), and the investor's release and card now stand
    // there.
    expect(cles("adista")).toEqual(["inherent", "proxima"]);
    expect(chaineDepuisSociete("adista", societes)).toMatchObject({ mere: { cle: "proxima" }, categorie: "France" });
    expect(societes.societes["inherent"]).toMatchObject({ mere: "proxima" });
    expect(societes.societes["proxima"]).toMatchObject({ mere: null });
    expect(societes.societes["adista"]?.note).toContain("Keensight Capital");
    expect(hotes("adista", "sources_mere")).toEqual(["data.inpi.fr"]);
    expect(hotes("inherent", "sources_mere")).toEqual(["data.inpi.fr"]);
    expect(hotes("proxima", "sources_mere")).toEqual(["keensight.com", "keensight.com"]);
    // The note quotes inherent's page: the address of the page goes with the quotation.
    expect(societes.societes["inherent"]?.note).toContain(
      "https://inherent.fr/foire-aux-questions/adista-devient-inherent/",
    );
  });

  it("changes no company of the earlier versions", () => {
    expect(cles("gandi")).toEqual([
      "total-webhosting-solutions-bv",
      "your-world-finco-ii-bv",
      "your-world-finco-i-bv",
      "strikwerda-investments-bv",
    ]);
    expect(cles("ikoula-net")).toEqual(["sewan", "altissimum"]);
    expect(societes.societes["united-internet"]?.mere).toBeNull();
    expect(societes.societes["ionos-se"]?.mere).toBe("united-internet");
    expect(societes.societes["renater"]?.sources_mere.map((x) => x.lu_le)).toEqual(["2026-11-19", "2026-11-21"]);
  });
});

describe("the AS table, version 0.6", () => {
  const brut = readFileSync("referentiels/as-societes.json", "utf8");

  it("adds 18 lines after the 97, by ascending number, each linked to a company that exists", () => {
    expect(asV0_8).toHaveLength(18);
    expect(debutDe(asV0_8)).toBe(97);
    expect(Object.keys(tableAs.as)).toHaveLength(nombreDeReseaux());
    const dansLOrdreDuFichier = [...brut.matchAll(/^ {4}"(\d+)": \{/gm)].map((m) => m[1]);
    expect(dansLOrdreDuFichier).toHaveLength(nombreDeReseaux());
    expect(aLaPlaceDe(asV0_8, dansLOrdreDuFichier)).toEqual(asV0_8);
    for (const n of asV0_8) expect(societes.societes[tableAs.as[n]?.societe ?? ""], n).toBeDefined();
    expect(validerReferentiels(cdn, tableAs, societes)).toEqual([]);
  });

  it("links each AS to the company that runs the network, with the exact name of the registry", () => {
    const attendu: Record<string, [string, string]> = {
      "8723": ["its-integra", "ITS INTEGRA SAS"],
      "44407": ["linkt", "Linkt SAS"],
      "30238": ["cisco-systems-inc", "Cisco Systems Ironport Division"],
      "1307": ["renater", "Renater"],
      "16347": ["adista", "ADISTA SAS"],
      "196763": ["key-systems", "Key-Systems GmbH"],
      "16552": ["tiggee-llc", "Tiggee LLC"],
      "15418": ["fasthosts-internet-limited", "Fasthosts Internet Limited"],
      "2486": ["afnic", "AFNIC (Association Francaise pour le Nommage Internet en Cooperation)"],
      "8362": ["nordnet", "NordNet SA"],
      "39729": ["register", "REGISTER S.P.A."],
      "197816": ["etix-everywhere-ouest", "Etix Everywhere Ouest SAS"],
      "8839": ["sdv6tm", "SDV6TM SAS"],
      "39588": ["mimecast-services-limited", "Mimecast Services Limited"],
      "52129": ["proofpoint-inc", "Proofpoint, Inc."],
      "12008": ["vercara-llc", "Vercara, LLC"],
      "206002": ["scalair", "Scalair SAS"],
      "197033": ["koesio-networks", "KOESIO Networks SAS"],
    };
    // The numeric keys of an object come out sorted: the order of the file is checked by the test above.
    expect(Object.keys(attendu).sort()).toEqual([...asV0_8].sort());
    for (const [n, [cle, titulaire]] of Object.entries(attendu))
      expect(tableAs.as[n], n).toMatchObject({ societe: cle, titulaire_registre: titulaire });
    // The AS1307 goes to the entry that was already there: nothing new for Renater.
    expect(nouvellesV0_8).not.toContain("renater");
    expect(chaineDepuisAs(1307, tableAs, societes)).toMatchObject({ niveau: "confirmé", niveauAs: "confirmé" });
  });

  it("dates its sources on 04/12/2026 (Renater's Sirene reading, of 19/11/2026, kept as it was; those of version 0.23 aside) and names no person", () => {
    for (const n of asV0_8) {
      expect(sansV0_23(n).length, n).toBeGreaterThan(0);
      for (const s of sansV0_23(n)) {
        expect(s.lu_le, n).toBe(n === "1307" && s.url.includes("annuaire-entreprises") ? "2026-11-19" : "2026-12-04");
      }
    }
    const textes = JSON.stringify(asV0_8.map((n) => tableAs.as[n]));
    expect(textes).not.toMatch(/président|directeur général|\bPDG\b|Monsieur|Madame/i);
    expect(motifsPersonnels(textes)).toEqual([]);
  });

  it("cites the RIPE's RDAP for its AS and IPtoASN, not ARIN, for the three AS of ARIN", () => {
    for (const n of ["30238", "16552", "12008"]) {
      const [premiere] = tableAs.as[n]?.sources ?? [];
      expect(premiere?.url, n).toBe("https://iptoasn.com/data/ip2asn-combined.tsv.gz");
      expect(premiere?.titre, n).toContain(`AS${n} «`);
    }
    for (const n of asV0_8.filter((x) => !["30238", "16552", "12008"].includes(x))) {
      const [premiere] = tableAs.as[n]?.sources ?? [];
      expect(premiere?.url, n).toBe(`https://rdap.db.ripe.net/autnum/${n}`);
    }
    // One producer only for the AS30238: the line says « probable ». The two others have the company's own word too, in its
    // tax account in Texas: « confirmé » (0.15; the lapsed GLEIF record of AS12008 is no longer cited).
    expect(chaineDepuisAs(30238, tableAs, societes).niveauAs).toBe("probable");
    expect(chaineDepuisAs(16552, tableAs, societes).niveauAs).toBe("confirmé");
    expect(chaineDepuisAs(12008, tableAs, societes).niveauAs).toBe("confirmé");
  });

  it("says, for the AS whose hosts are another publisher's service, that the AS names who runs the network", () => {
    for (const n of ["44407", "16347", "196763", "8362", "39729", "197816", "12008", "197033"])
      expect(noteAs(n), n).toMatch(/[Hh]ôtes? vus? dans les données/);
  });

  it("changes no earlier line: the six lines of the version 0.5 and Renater's AS keep their company", () => {
    for (const [n, cle] of [
      ["209453", "gandi"],
      ["1921", "ipcom"],
      ["207021", "ipcom"],
      ["39444", "owentis"],
      ["25091", "ip-max"],
      ["25394", "mk-netzdienste"],
      ["1712", "renater"],
      ["8560", "ionos-se"],
    ] as const)
      expect(tableAs.as[n]?.societe, n).toBe(cle);
  });

  it("cites only hosts that the registry of sources names", () => {
    const registre = readFileSync("docs/sources.md", "utf8");
    const hotes = new Set<string>();
    const noter = (sources: readonly { url: string; lu_le: string }[]) => {
      for (const x of sources) if (x.lu_le >= "2026-12-04") hotes.add(new URL(x.url).hostname.replace(/^www\./, ""));
    };
    for (const s of Object.values(societes.societes)) {
      noter(s.sources);
      noter(s.sources_mere);
    }
    for (const ligne of Object.values(tableAs.as)) noter(ligne.sources);
    const absents = [...hotes].filter(
      (h) => !registre.includes(h) && !registre.includes(h.split(".").slice(-2).join(".")),
    );
    expect(absents).toEqual([]);
  });

  it("never cites the own database of ARIN, AFRINIC, APNIC or LACNIC in a published line (fiche 23: control only), IPtoASN instead", () => {
    // The addresses cited as sources (a note may say that ARIN redirected a request to the RIPE: that is not a source).
    const adresses: string[] = [];
    JSON.stringify([societes, tableAs], (cle, v) => {
      if (cle === "url" && typeof v === "string") adresses.push(v);
      return v;
    });
    expect(adresses.length).toBeGreaterThan(100);
    expect(adresses.filter((a) => /rdap\.(arin|afrinic|apnic|lacnic)\.net/.test(a))).toEqual([]);
    for (const n of ["30238", "16552", "12008"])
      expect(tableAs.as[n]?.sources[0]?.url, n).toBe("https://iptoasn.com/data/ip2asn-combined.tsv.gz");
  });

  it("names in no note a host or a page that the registry says was read without being cited, or not read", () => {
    // The notes say what was tried, but a fact of a broadcaster of regulated news, of a group's news page or of a page
    // set aside never enters a note: the check reads the notes, not only the addresses of the sources.
    // (The note of Eurofiber France says that the site is not cited: it names no fact of it, and stays.)
    const nonCites = [
      "investegate",
      "united.group",
      "cea.fr",
      "webhosting.today",
      "techcrunch",
      "spectator.sme.sk",
      "press.team.blue",
      "missgroup",
      "insee.fr",
      "besthosting",
      "blueline",
      "atos.ai",
      "emarketstorage",
      "axians.com",
      "www.telia.fi",
      "www.plus.hr",
      "chinhphu.vn",
      "reports.investors.vodafone.com",
      "www.ntt.com",
      "neuronnexion.fr",
    ];
    const textes: [string, string][] = [
      ...Object.entries(societes.societes).map(([cle, s]): [string, string] => [
        cle,
        `${s.note ?? ""} ${s.controle ?? ""}`,
      ]),
      ...Object.keys(tableAs.as).map((n): [string, string] => [`AS${n}`, noteAs(n)]),
    ];
    for (const [cle, texte] of textes)
      for (const hote of nonCites) expect(texte, `${cle} : ${hote}`).not.toContain(hote);
  });

  it("quotes fewer than 15 words from another producer in one piece (fiches 58 and 59), in the notes and the titles of the versions 0.7 to 0.9", () => {
    const longues: string[] = [];
    const verifier = (cle: string, texte: string) => {
      for (const m of texte.matchAll(/« ([^»]+) »/g)) {
        const mots = (m[1] ?? "").trim().split(/\s+/).length;
        if (mots >= 15) longues.push(`${cle} (${mots} mots) : ${(m[1] ?? "").slice(0, 60)}`);
      }
    };
    for (const [cle, s] of Object.entries(societes.societes)) {
      verifier(cle, s.note ?? "");
      verifier(cle, s.controle ?? "");
      for (const x of [...s.sources, ...s.sources_mere]) verifier(cle, x.titre);
    }
    // The lines of the AS table too: their notes and the titles of their sources.
    for (const [n, ligne] of Object.entries(tableAs.as)) {
      verifier(`AS${n}`, noteAs(n));
      for (const x of ligne.sources) verifier(`AS${n}`, x.titre);
    }
    expect(longues).toEqual([]);
  });
});

// Version 0.9 / 0.7 (04/12/2026): twenty-nine AS of the State with no company linked.
/** The tops that version 0.9 writes: a nature in « controle », never a name. */
const sommetsV0_9 = [
  "the-constant-company-llc",
  "gtt-communications-inc",
  "consortium-garr",
  "deutsche-telekom-ag",
  "noris-network-ag",
  "luminess",
  "groupe-lws",
  "tele2-ab",
  "conseil-de-l-europe",
];
const sourcesDe = (cle: string) => [
  ...(societes.societes[cle]?.sources ?? []),
  ...(societes.societes[cle]?.sources_mere ?? []),
];
/** The check digit of a SIREN (Luhn): Sirene wrote one number of version 0.9 with a wrong one. */
const sirenValide = (siren: string): boolean =>
  [...siren].reverse().reduce((somme, c, i) => {
    const chiffre = Number(c) * (i % 2 === 1 ? 2 : 1);
    return somme + (chiffre > 9 ? chiffre - 9 : chiffre);
  }, 0) %
    10 ===
  0;

describe("the companies' referential, version 0.9", () => {
  it("adds 26 companies after the 140 that remain of the 142, in the order of the file, read on 04/12/2026 or later, with their sources", () => {
    expect(nouvellesV0_9).toHaveLength(26);
    expect(debutDe(nouvellesV0_9)).toBe(140);
    expect(aLaPlaceDe(nouvellesV0_9, Object.keys(societes.societes))).toEqual(nouvellesV0_9);
    expect(Object.keys(societes.societes)).toHaveLength(nombreDeSocietes());
    for (const cle of nouvellesV0_9) {
      expect(societes.societes[cle]?.sources.length, cle).toBeGreaterThan(0);
      expect(new Set(dateDe(cle)), cle).toEqual(new Set(["2026-12-04"]));
    }
  });

  it("names no person, no role, no address, and reads none of the pages that the cards do not allow", () => {
    const textes = JSON.stringify(
      nouvellesV0_9.map((cle) => societes.societes[cle]),
      (cle, v) => (cle === "url" ? undefined : v),
    );
    expect(textes).not.toMatch(/président|directeur général|\bPDG\b|héritier|fondateur/i);
    expect(textes).not.toMatch(/\bM\.\s|\bMme\s|\bMM\.\s|Monsieur|Madame/);
    // Magyar Telekom's record (GLEIF) carries its number in the Hungarian register of companies.
    expect(textes).toContain(NUMEROS_HONGROIS[0]);
    expect(motifsPersonnels(sansNumerosHongrois(textes))).toEqual([]);
    expect(textes).not.toMatch(/societe\.com|northdata|moneyhouse|peeringdb|pappers|wikipedia|wikidata|linkedin/i);
    // Closed to robots or refused, never read: Vultr's site, the Council of Europe's site, Namecheap's page, Ubisoft's
    // static host (a 403 in place of a robots.txt), and the databases that the registries allow for control only.
    const noms = nouvellesV0_9.flatMap((cle) => sourcesDe(cle).map((x) => new URL(x.url).hostname));
    for (const refuse of [
      "www.vultr.com",
      "vultr.com",
      "www.coe.int",
      "namecheap.com",
      "staticctf.ubisoft.com",
      "www.cea.fr",
      "rdap.arin.net",
      "rdap.afrinic.net",
      "icodia.com",
      "icodia.fr",
    ])
      expect(noms, refuse).not.toContain(refuse);
    // The SEC is read only under /Archives/edgar/data/, one exact address at a time, never /cgi-bin (card 36; Cogent).
    const adressesSec = nouvellesV0_9
      .flatMap((cle) => sourcesDe(cle).map((x) => new URL(x.url)))
      .filter((u) => u.hostname === "www.sec.gov");
    expect(adressesSec.length).toBeGreaterThan(0);
    for (const u of adressesSec) expect(u.pathname.startsWith("/Archives/edgar/data/"), u.href).toBe(true);
    // A press, an aggregator or a broadcaster of regulated news is a control, never a source (cards 58, 59, 63 to 66).
    for (const presse of ["www.investegate.co.uk", "next.ink", "united.group", "www.solutions-numeriques.com"])
      expect(noms, presse).not.toContain(presse);
    // The registry of the sources says of this host: one page answered 403, no other page tried, no new try.
    expect(noms, "www.namecheap.com").not.toContain("www.namecheap.com");
  });

  it("writes a top only with its nature: natural persons, a family, funds, an association, an international organisation", () => {
    for (const cle of sommetsV0_9) {
      const s = societes.societes[cle];
      expect(s?.mere, cle).toBeNull();
      expect(s?.controle, cle).toBeDefined();
      expect(s?.sources_mere.length, cle).toBeGreaterThan(0);
    }
    expect(societes.societes["the-constant-company-llc"]?.controle).toBe("personnes physiques");
    expect(societes.societes["groupe-lws"]?.controle).toBe("personnes physiques");
    expect(societes.societes["luminess"]?.controle).toContain("une famille (personnes physiques)");
    expect(societes.societes["gtt-communications-inc"]?.controle).toContain("fonds d'investissement");
    expect(societes.societes["deutsche-telekom-ag"]?.controle).toContain("aucun actionnaire n'a la majorité");
    // The four tops that rest on the company's own declaration or distribution of capital, not on a sentence that says
    // « no company controls it »: « probable », never « confirmé » (rule 1 of methode § 9.14).
    for (const cle of ["deutsche-telekom-ag", "tele2-ab", "noris-network-ag", "gtt-communications-inc"])
      expect(societes.societes[cle]?.note, cle).toMatch(/[Ss]ommet « probable »/);
    for (const cle of ["deutsche-telekom-ag", "tele2-ab"]) {
      expect(societes.societes[cle]?.controle, cle).toContain("capital dispersé");
      expect(societes.societes[cle]?.note, cle).toContain("jamais « confirmé »");
    }
    expect(societes.societes["deutsche-telekom-ag"]?.note).toContain("flottant 71,41 %, Bund 14,22 %, KfW 14,37 %");
    expect(societes.societes["tele2-ab"]?.note).toContain("19,8 % du capital et 27,0 % des droits de vote");
    // noris network: the company's own declaration, said to be one and not a distribution of capital.
    expect(societes.societes["noris-network-ag"]?.note).toContain("déclaration de la société elle-même");
    expect(societes.societes["noris-network-ag"]?.note).toContain("ce n'est pas une répartition du capital");
    // Luminess: a family inferred from the company's own declaration « entreprise familiale », nothing more.
    expect(societes.societes["luminess"]?.controle).toContain("seule déclaration « entreprise familiale »");
    expect(JSON.stringify(societes.societes["luminess"])).not.toMatch(/souveraine/i);
    // An association and an international organisation are never a « société » (the Afnic's precedent).
    for (const cle of ["consortium-garr", "conseil-de-l-europe"]) {
      const s = societes.societes[cle];
      expect(s?.nom, cle).not.toMatch(/société/i);
      expect(s?.controle, cle).not.toMatch(/société/i);
      expect(s?.note, cle).toContain("jamais une « société »");
    }
    expect(societes.societes["consortium-garr"]?.nom).toBe("Consortium GARR (association)");
    expect(societes.societes["consortium-garr"]?.controle).toContain("association reconnue");
    expect(societes.societes["conseil-de-l-europe"]?.nom).toBe("Conseil de l'Europe (organisation internationale)");
    // The country of the seat, said to be a choice.
    expect(societes.societes["conseil-de-l-europe"]).toMatchObject({ pays: "FR" });
    expect(societes.societes["conseil-de-l-europe"]?.note).toContain(
      "faute d'un autre usage : une organisation internationale n'est pas française",
    );
  });

  it("stops each chain without a source for its top on « maison mère non trouvée », at the day of its last search, with what was tried", () => {
    for (const cle of sansMereV0_9.filter((c) => !resolusApres.includes(c) && !recherchesV0_19.includes(c))) {
      const s = societes.societes[cle] as AvecRecherche | undefined;
      expect(s?.mere, cle).toBe(MERE_INCONNUE);
      expect(s?.mere_cherchee_le, cle).toBe(jourDeRecherche(cle));
      expect(s?.sources_mere, cle).toEqual([]);
      expect(s?.note, cle).toMatch(ouvertureDe(cle));
      expect(chaineDepuisSociete(cle, societes).mere, cle).toBeNull();
    }
    // Nothing else of this version carries a date of search.
    for (const cle of nouvellesV0_9.filter((c) => !sansMereV0_9.includes(c)))
      expect(recherchee(cle), cle).toBeUndefined();
  });

  it("gives every link of this version one producer only: « probable », the group and its own documents counting once", () => {
    for (const cle of nouvellesV0_9) {
      const liens = societes.societes[cle]?.sources_mere ?? [];
      expect(new Set(liens.map((x) => new URL(x.url).hostname)).size, cle).toBeLessThanOrEqual(1);
      if (liens.length > 0) expect(niveauSources(liens), cle).toBe("probable");
    }
    // The producers behind the links, by company.
    expect(hotes("tele2-sverige-ab", "sources_mere")).toEqual(["www.tele2.com"]);
    expect(hotes("makedonski-telekom-ad-skopje", "sources_mere")).toEqual(["www.telekom.mk"]);
    expect(hotes("magyar-telekom-plc", "sources_mere")).toEqual(["www.telekom.hu"]);
    expect(hotes("nova-telecommunications-media", "sources_mere")).toEqual(["ec.europa.eu"]);
    // A relation of GLEIF is the entity's own declaration here: it never counts as a second producer (card 31, version 0.9).
    expect(societes.societes["tele2-sverige-ab"]?.note).toContain("n'est pas comptée comme second producteur");
  });

  it("takes Makedonski Telekom to Deutsche Telekom AG by Stonebridge and Magyar Telekom: « probable », in Germany", () => {
    expect(cles("makedonski-telekom-ad-skopje")).toEqual([
      "stonebridge-communications-ad-skopje",
      "magyar-telekom-plc",
      "deutsche-telekom-ag",
    ]);
    const chaine = chaineDepuisAs(6821, tableAs, societes);
    expect(chaine.mere).toMatchObject({ cle: "deutsche-telekom-ag", pays: "DE" });
    expect(chaine.categorie).toBe("UE hors France");
    expect(chaine.niveau).toBe("probable");
    expect(chaine.niveauAs).toBe("confirmé");
    expect(chaine.niveauSociete).toBe("confirmé");
    // The State of North Macedonia holds 34.81 %: a minority holder named in a note, not a link.
    expect(societes.societes["makedonski-telekom-ad-skopje"]?.note).toContain("34,81 %");
    expect(societes.societes["deutsche-telekom-ag"]?.lei).toBe("549300V9QSIG4WX4GJ96");
  });

  it("takes Tele2 Sverige AB to Tele2 AB, a listed company with no majority holder, in Sweden", () => {
    const chaine = chaineDepuisAs(1257, tableAs, societes);
    expect(chaine.mere).toMatchObject({ cle: "tele2-ab", pays: "SE" });
    expect(chaine.categorie).toBe("UE hors France");
    expect(chaine.niveau).toBe("probable");
    expect(societes.societes["tele2-ab"]?.controle).toContain("27,0 % des droits de vote");
    expect(societes.societes["tele2-ab"]?.note).toContain("peut monter");
    // The quotation is in the board's report, « Shareholders », page 20: not in a « note 23 » of the accounts.
    const titre = societes.societes["tele2-ab"]?.sources_mere[0]?.titre ?? "";
    expect(titre).toContain("section « Shareholders », page 20");
    expect(titre).not.toMatch(/note 23/);
  });

  it("writes the chain of the European Commission for Nova, to BC Partners LLP, then the top that it declares to the British register", () => {
    expect(cles("nova-telecommunications-media")).toEqual([
      "united-group-bv",
      "bc-partners-llp",
      "bcpl-holdings-limited",
    ]);
    expect(societes.societes["united-group-bv"]).toMatchObject({ pays: "NL", mere: "bc-partners-llp" });
    expect(societes.societes["bc-partners-llp"]).toMatchObject({ pays: "GB", mere: "bcpl-holdings-limited" });
    // The decision says who controls United Group, not who controls BC Partners LLP: that link and the top rest on the
    // declarations of the two companies (0.23), one producer.
    const chaine = chaineDepuisAs(1241, tableAs, societes);
    expect(chaine.mere).toMatchObject({ cle: "bcpl-holdings-limited", pays: "GB" });
    expect(chaine.niveau).toBe("probable");
    expect(chaine.niveauAs).toBe("confirmé");
    expect(societes.societes["bc-partners-llp"]?.note).toContain(
      "un seul producteur, la déclaration de la société au registre britannique",
    );
    // GLEIF's « NATURAL_PERSONS » for Nova does not agree with the Commission (a record eleven months more recent than
    // the decision): said with both dates, not taken.
    const nova = societes.societes["nova-telecommunications-media"];
    expect(nova?.note).toContain("NATURAL_PERSONS");
    expect(nova?.note).toContain("ne concorde pas avec la décision de la Commission du 29/04/2025");
    expect(nova?.note).toContain("fiche du 20/03/2026");
    expect(nova?.note).toContain("plus récente de onze mois");
    expect(nova?.note).toContain("les deux peuvent être vraies à leur date");
    expect(nova?.note).not.toMatch(/contredit/);
    // The date of the report is read in the document (the assurance statement), not in the name of its file.
    expect(nova?.sources[2]?.titre).toContain("04/12/2025");
    expect(nova?.sources[2]?.titre).not.toContain("23/12/2025");
    expect(nova?.controle).toBeUndefined();
    expect(JSON.stringify(nova?.sources_mere)).not.toContain("gleif");
    expect(nova?.note).toContain("n'est pas compté comme second producteur du lien");
  });

  it("takes Cogent Communications, LLC to Cogent Communications Holdings, Inc. by the exhibit 21.1 and the 10-K read under /Archives/: « probable »; the top by the proxy statement (0.13)", () => {
    const cogent = societes.societes["cogent-communications-llc"] as AvecRecherche | undefined;
    expect(cogent).toMatchObject({ pays: "US", mere: "cogent-communications-holdings" });
    expect(cogent?.mere_cherchee_le).toBeUndefined();
    // Two addresses of the same filing, on the same host: the group's own declaration, one producer.
    expect(cogent?.sources_mere.map((x) => x.url)).toEqual([
      "https://www.sec.gov/Archives/edgar/data/1158324/000110465926017968/ccoi-20251231xex21d1.htm",
      "https://www.sec.gov/Archives/edgar/data/1158324/000110465926017968/ccoi-20251231x10k.htm",
    ]);
    expect(niveauSources(cogent?.sources_mere ?? [])).toBe("probable");
    expect(cogent?.sources_mere[0]?.titre).toContain("« COGENT COMMUNICATIONS, LLC Delaware »");
    expect(cogent?.sources_mere[1]?.titre).toContain("is wholly owned by Group");
    // The intermediate holding company named by the 10-K is a word of the note, not a link of the chain.
    expect(cogent?.note).toContain("Cogent Communications Group, LLC");
    expect(cogent?.note).toContain("n'est pas un maillon de la chaîne");
    expect(Object.keys(societes.societes).filter((cle) => /cogent/.test(cle))).toEqual([
      "cogent-communications-llc",
      "cogent-communications-holdings",
    ]);
    const holdings = societes.societes["cogent-communications-holdings"] as AvecRecherche | undefined;
    // 0.13: the proxy statement is read (no majority holder): the top is written, on the group's word, « probable ».
    expect(holdings).toMatchObject({ pays: "US", mere: null });
    expect(holdings?.mere_cherchee_le).toBeUndefined();
    expect(holdings?.lei).toBeUndefined();
    expect(holdings?.controle).toContain("aucun actionnaire n'a la majorité");
    expect(hotes("cogent-communications-holdings", "sources_mere")).toEqual(["www.sec.gov"]);
    expect(cles("cogent-communications-llc")).toEqual(["cogent-communications-holdings"]);
    expect(chaineDepuisSociete("cogent-communications-llc", societes)).toMatchObject({
      mere: { cle: "cogent-communications-holdings", pays: "US" },
      niveau: "probable",
    });
    // AS174: beside IPtoASN, the company writes the number itself, and Colorado's register its seat (0.23 and 0.15).
    expect(chaineDepuisAs(174, tableAs, societes).mere?.cle).toBe("cogent-communications-holdings");
    expect(tableAs.as["174"]?.sources.map((x) => x.producteur)).toEqual(["iptoasn", "elle-meme"]);
    expect(producteurs("cogent-communications-llc", "sources")).toEqual(["iptoasn", "colorado"]);
    expect(chaineDepuisAs(174, tableAs, societes)).toMatchObject({ niveauAs: "confirmé", niveauSociete: "confirmé" });
    // The category does not depend on it: a company outside Europe stays « hors d'Europe » (§ 5).
    expect(siegeRetenu("US", null)).toEqual({ pays: null, categorie: "hors d'Europe" });
    // Only addresses under /Archives/edgar/data/ of the SEC, never /cgi-bin.
    expect(hotes("cogent-communications-holdings", "sources")).toEqual(["www.sec.gov"]);
    for (const x of [...(cogent?.sources_mere ?? []), ...(holdings?.sources ?? []).slice(0, 1)])
      expect(new URL(x.url).pathname.startsWith("/Archives/edgar/data/1158324/"), x.url).toBe(true);
    expect(JSON.stringify([cogent, holdings])).not.toMatch(/cgi-bin\/browse|cgi-bin\/viewer/);
  });

  it("takes GTT Communications to funds at the top, on a communiqué of nearly four years that says its age", () => {
    const gtt = societes.societes["gtt-communications-inc"];
    expect(gtt?.lei).toBeUndefined();
    expect(gtt?.sources_mere).toHaveLength(1);
    expect(gtt?.sources_mere[0]?.titre).toMatch(/près de quatre ans/);
    expect(gtt?.note).toContain("un document ancien, seul de son espèce, ne donne que ce niveau : fiche 58");
    // What the communiqué says, nothing more: funds hold a majority together, no share given, no parent company named.
    expect(gtt?.note).not.toContain("aucune société seule");
    expect(gtt?.note).toContain("la part de chacun n'est pas donnée");
    expect(gtt?.note).toContain("un seul détenteur peut dépasser 50 %");
    expect(gtt?.note).toContain("Lone Star");
    expect(gtt?.controle).toContain("la part de chacun n'est pas donnée");
    // The holder of the RIPE has an address in Germany; the company writes the number itself: « confirmé » for the line.
    expect(tableAs.as["3257"]?.sources.map((x) => x.producteur)).toEqual(["ripe", "elle-meme"]);
    expect(chaineDepuisAs(3257, tableAs, societes)).toMatchObject({ niveauAs: "confirmé", niveau: "probable" });
    expect(noteAs("3257")).toContain("Neu-Isenburg");
  });

  it("writes i3D.net with its identity and no link to Ubisoft: the document of a host whose robots.txt answers 403 is not retained", () => {
    const i3d = societes.societes["i3d-net-bv"] as AvecRecherche | undefined;
    expect(i3d).toMatchObject({ pays: "NL", mere: MERE_INCONNUE });
    expect(Object.keys(societes.societes).filter((cle) => /ubisoft/.test(cle))).toEqual([]);
    expect(hotes("i3d-net-bv", "sources")).toEqual(["rdap.db.ripe.net", "www.i3d.net"]);
    expect(texteDe("i3d-net-bv")).toContain("n'est pas retenu et rien n'en est cité");
    expect(texteDe("i3d-net-bv")).toContain("403");
    // Not one address of this version reaches Ubisoft.
    expect(nouvellesV0_9.flatMap((cle) => sourcesDe(cle).map((x) => x.url)).filter((u) => /ubisoft/.test(u))).toEqual(
      [],
    );
    expect(chaineDepuisAs(49544, tableAs, societes).niveauAs).toBe("confirmé");
  });

  it("leaves the CEA out: a free description in the RIPE is no holder; the AS777 waited until the RIPE named one", () => {
    expect(tableAs.as["777"]).toMatchObject({ societe: "renater", titulaire_registre: "RENATER" });
    expect(Object.keys(societes.societes).filter((cle) => /^cea$|commissariat|energie-atomique/.test(cle))).toEqual([]);
  });

  it("stops GVA Côte d'Ivoire and Oderland on their identity: no shareholder named by the one, a weak link to co-owners not written for the other", () => {
    const gva = societes.societes["gva-cote-d-ivoire-sas"];
    expect(gva).toMatchObject({ pays: "CI", mere: MERE_INCONNUE });
    expect(hotes("gva-cote-d-ivoire-sas", "sources")).toEqual(["iptoasn.com"]);
    expect(gva?.note).toContain("le site de la société, qui ne nomme aucun actionnaire");
    expect(gva?.note).toContain("un document de plus de deux ans ne compte pas");
    // The group and the broadcaster of regulated news that the registry says « lu sans être cité » are not named.
    expect(gva?.note).not.toMatch(/Canal|through GVA|Investegate/i);
    expect(
      Object.keys(societes.societes).filter(
        (cle) => /canal/.test(cle) && !nouvellesV0_11.includes(cle) && !nouvellesV0_23.includes(cle),
      ),
    ).toEqual([]);
    const oderland = societes.societes["oderland-webbhotell-ab"];
    expect(oderland).toMatchObject({ pays: "SE", mere: MERE_INCONNUE });
    expect(oderland?.note).toContain("delägare");
    expect(oderland?.note).toContain("qui n'est pas écrit");
    expect(chaineDepuisAs(44136, tableAs, societes)).toMatchObject({ niveauAs: "confirmé", niveauSociete: "confirmé" });
    expect(chaineDepuisAs(36924, tableAs, societes)).toMatchObject({ niveauAs: "probable", niveauSociete: "probable" });
  });

  it("holds the Namecheap and the Afribone on what the registries and their own pages say, the parent not found", () => {
    // Since 0.23 and 0.15, Namecheap's own word, in its tax account in Texas, is a second producer of its network and seat.
    expect(tableAs.as["22612"]?.sources.map((x) => x.producteur)).toEqual(["iptoasn", "elle-meme"]);
    expect(chaineDepuisAs(22612, tableAs, societes)).toMatchObject({ niveauAs: "confirmé", niveauSociete: "confirmé" });
    // Version 0.19: an investor's page and a project notified in Morocco are said in the note and not counted.
    expect(societes.societes["namecheap-inc"]).toMatchObject({ mere: MERE_INCONNUE, sources_mere: [] });
    expect(texteDe("namecheap-inc")).toContain("un projet, non une réalisation, cité ici, non compté");
    expect(chaineDepuisAs(36864, tableAs, societes)).toMatchObject({ niveauAs: "confirmé", niveauSociete: "confirmé" });
    expect(societes.societes["afribone-mali-sa"]).toMatchObject({ pays: "ML", mere: MERE_INCONNUE });
  });

  it("designates by their SIREN the companies whose name could be a person's, and writes the valid number", () => {
    const fbw = texteDe("fbw-networks");
    expect(fbw).toContain("933222911");
    expect(fbw).toContain("883890238");
    expect(sirenValide("933222911")).toBe(true);
    // Sirene wrote the presidency of FBW Networks under a number that is not valid: said, not taken.
    expect(sirenValide("933222991")).toBe(false);
    expect(fbw).toContain("n'est pas valide");
    expect(fbw).not.toContain(["RKW", "INVESTCO"].join(" "));
    expect(fbw).not.toContain(["QUANTUM", "PULSE"].join(" "));
    expect(sirenValide("894524735")).toBe(true);
    for (const [cle, siren] of [
      ["fbw-networks", "894524735"],
      ["icodia", "432478634"],
      ["luminess", "582131264"],
      ["groupe-lws", "450453881"],
    ] as const) {
      expect(
        societes.societes[cle]?.sources.map((x) => x.url),
        cle,
      ).toContain(`https://recherche-entreprises.api.gouv.fr/search?q=${siren}`);
      expect(sirenValide(siren), cle).toBe(true);
      expect(chaineDepuisSociete(cle, societes).niveauSociete, cle).toBe("confirmé");
    }
  });

  it("writes a LEI only when it is valid: GTT, nazwa.pl and Luminess have a lapsed one, which is not written", () => {
    for (const cle of ["gtt-communications-inc", "nazwa-pl-sp-z-o-o", "luminess", "fbw-networks", "namecheap-inc"])
      expect(societes.societes[cle]?.lei, cle).toBeUndefined();
    expect(societes.societes["the-constant-company-llc"]?.lei).toBe("9845008867D8BCF4DB53");
    expect(societes.societes["nova-telecommunications-media"]?.lei).toBe("98450090FLFADF77EF33");
    expect(societes.societes["tele2-ab"]?.lei).toBe("213800EKD193RVI9HL76");
    expect(societes.societes["tele2-sverige-ab"]?.lei).toBe("213800PP7RCOOKTCKJ34");
    expect(societes.societes["groupe-lws"]?.lei).toBe("969500U9G5PUTJ76R728");
    expect(societes.societes["noris-network-ag"]?.lei).toBe("529900Y3G54LSA2QV461");
    expect(societes.societes["automattic-inc"]?.lei).toBe("254900SC9UVUIZP1CH08");
  });

  it("changes no company of the earlier versions", () => {
    expect(cles("gandi")).toEqual([
      "total-webhosting-solutions-bv",
      "your-world-finco-ii-bv",
      "your-world-finco-i-bv",
      "strikwerda-investments-bv",
    ]);
    expect(cles("ikoula-net")).toEqual(["sewan", "altissimum"]);
    expect(societes.societes["sewan"]?.mere).toBe("altissimum");
    expect(cles("sfr")).toEqual(["altice-france", "next-alt"]);
    expect(cles("bouygues-telecom")).toEqual(["bouygues"]);
    expect(societes.societes["renater"]?.sources_mere.map((x) => x.lu_le)).toEqual(["2026-11-19", "2026-11-21"]);
    expect(aLaPlaceDe(nouvellesV0_8, Object.keys(societes.societes))).toEqual(nouvellesV0_8);
  });
});

describe("the AS table, version 0.7", () => {
  const brut = readFileSync("referentiels/as-societes.json", "utf8");

  it("adds 29 lines after the 115, by ascending number, each linked to a company that exists", () => {
    expect(Object.keys(tableAs.as)).toHaveLength(nombreDeReseaux());
    const dansLOrdreDuFichier = [...brut.matchAll(/^ {4}"(\d+)": \{/gm)].map((m) => m[1]);
    expect(aLaPlaceDe(asV0_9, dansLOrdreDuFichier)).toEqual(asV0_9);
    for (const n of asV0_9) expect(societes.societes[tableAs.as[n]?.societe ?? ""], n).toBeDefined();
    expect(validerReferentiels(cdn, tableAs, societes)).toEqual([]);
  });

  it("links each AS to the company that runs the network, with the exact name of the registry", () => {
    const attendu: Record<string, [string, string]> = {
      "137": ["consortium-garr", "Consortium GARR"],
      "174": ["cogent-communications-llc", "Cogent Communications, LLC"],
      "789": ["renater", "Renater"],
      "1241": ["nova-telecommunications-media", "Nova Telecommunications & Media Single Member S.A"],
      "1257": ["tele2-sverige-ab", "Tele2 Sverige AB"],
      "1303": ["renater", "Renater"],
      "1942": ["renater", "Renater"],
      "2088": ["renater", "Renater"],
      "2199": ["renater", "Renater"],
      "2471": ["renater", "Renater"],
      "2635": ["automattic-inc", "Automattic, Inc"],
      "3257": ["gtt-communications-inc", "GTT Communications Inc."],
      "6821": ["makedonski-telekom-ad-skopje", "Makedonski Telekom AD-Skopje"],
      "8399": ["sewan", "SEWAN SAS"],
      "12337": ["noris-network-ag", "noris network AG"],
      "12566": ["sfr", "Societe Francaise Du Radiotelephone - SFR SA"],
      "12844": ["bouygues-telecom", "Bouygues Telecom SA"],
      "13223": ["conseil-de-l-europe", "Council Of Europe"],
      "15967": ["nazwa-pl-sp-z-o-o", "Nazwa.pl Sp.z.o.o."],
      "20473": ["the-constant-company-llc", "The Constant Company, LLC"],
      "22612": ["namecheap-inc", "Namecheap, Inc."],
      "36864": ["afribone-mali-sa", "AFRIBONE MALI SA"],
      "36924": ["gva-cote-d-ivoire-sas", "GVA Cote d'Ivoire SAS"],
      "43249": ["luminess", "LUMINESS SAS"],
      "44136": ["oderland-webbhotell-ab", "Oderland Webbhotell AB"],
      "44297": ["icodia", "ICODIA SAS"],
      "49434": ["fbw-networks", "FBW NETWORKS SAS"],
      "49544": ["i3d-net-bv", "i3D.net B.V"],
      "210403": ["groupe-lws", "Groupe LWS SARL"],
    };
    // The numeric keys of an object come out sorted: the order of the file is checked by the test above.
    expect(Object.keys(attendu).sort()).toEqual([...asV0_9].sort());
    for (const [n, [cle, titulaire]] of Object.entries(attendu))
      expect(tableAs.as[n], n).toMatchObject({ societe: cle, titulaire_registre: titulaire });
    // The eight AS of companies that were already in the referential: nothing new for them, the keys exist.
    const dejaLa = ["789", "1303", "1942", "2088", "2199", "2471", "8399", "12566", "12844"];
    for (const n of dejaLa) expect(nouvellesV0_9, n).not.toContain(tableAs.as[n]?.societe);
    expect(chaineDepuisAs(1942, tableAs, societes)).toMatchObject({ niveau: "confirmé", niveauAs: "confirmé" });
    // Bouygues Telecom's link to Bouygues is « probable » since 0.12 (GLEIF is the group's own declaration).
    expect(chaineDepuisAs(12844, tableAs, societes)).toMatchObject({ niveau: "probable", niveauAs: "confirmé" });
    // AS8399 has no top: Sewan's parent is not found (the search of 0.7 stands).
    expect(chaineDepuisAs(8399, tableAs, societes).mere).toBeNull();
  });

  it("dates its sources on 04/12/2026 (the Sirene readings of 19 and 22/11/2026 for the companies already known, as they were; those of version 0.23 aside) and names no person", () => {
    for (const n of asV0_9) {
      expect(sansV0_23(n).length, n).toBeGreaterThan(0);
      for (const s of sansV0_23(n)) {
        const ancienne = s.url.includes("annuaire-entreprises");
        expect(s.lu_le, n).toMatch(ancienne ? /^2026-11-(19|22)$/ : /^2026-12-04$/);
      }
    }
    const textes = JSON.stringify(asV0_9.map((n) => tableAs.as[n]));
    expect(textes).not.toMatch(/président|directeur général|\bPDG\b|Monsieur|Madame/i);
    expect(motifsPersonnels(textes)).toEqual([]);
  });

  it("cites the RIPE's RDAP for the AS of the RIPE and IPtoASN, not ARIN nor AFRINIC, for the six others", () => {
    const horsRipe = ["20473", "174", "22612", "2635", "36864", "36924"];
    for (const n of horsRipe) {
      const [premiere] = tableAs.as[n]?.sources ?? [];
      expect(premiere?.url, n).toBe("https://iptoasn.com/data/ip2asn-combined.tsv.gz");
      expect(premiere?.titre, n).toContain(`IPtoASN (fiche 18, copie du 20/11/2026) : AS${n} «`);
    }
    for (const n of asV0_9.filter((x) => !horsRipe.includes(x))) {
      const [premiere] = tableAs.as[n]?.sources ?? [];
      expect(premiere?.url, n).toBe(`https://rdap.db.ripe.net/autnum/${n}`);
    }
    const adresses = asV0_9.flatMap((n) => (tableAs.as[n]?.sources ?? []).map((s) => s.url));
    expect(adresses.filter((a) => /rdap\.(arin|afrinic|apnic|lacnic)\.net/.test(a))).toEqual([]);
  });

  it("keeps the levels honest: one producer for GVA's AS, held on IPtoASN alone, two otherwise (174, 3257 and 22612 since 0.15)", () => {
    for (const n of [36924]) expect(chaineDepuisAs(n, tableAs, societes).niveauAs, String(n)).toBe("probable");
    for (const n of [
      20473, 2635, 36864, 1241, 137, 6821, 12337, 43249, 44136, 44297, 49434, 49544, 210403, 1257, 13223, 15967, 174,
      3257, 22612,
    ])
      expect(chaineDepuisAs(n, tableAs, societes).niveauAs, String(n)).toBe("confirmé");
  });

  it("says, for each AS, that the AS names who runs the network and lists the hosts seen", () => {
    for (const n of asV0_9) expect(noteAs(n), n).toMatch(/[Hh]ôtes? vus? dans les données/);
    for (const n of ["20473", "49544", "12337", "2635"])
      expect(noteAs(n), n).toMatch(/pas qui édite le service|ne dit pas|n'est pas celui|ne sont? pas/);
    for (const n of ["174", "3257"]) expect(noteAs(n), n).toContain(PAS_LE_SERVICE);
  });

  it("changes no earlier line of the table", () => {
    for (const [n, cle] of [
      ["209453", "gandi"],
      ["1921", "ipcom"],
      ["1307", "renater"],
      ["8560", "ionos-se"],
      ["15557", "sfr"],
      ["5410", "bouygues-telecom"],
      ["15418", "fasthosts-internet-limited"],
      ["30238", "cisco-systems-inc"],
    ] as const)
      expect(tableAs.as[n]?.societe, n).toBe(cle);
  });

  it("is described, with its card, in the registry of the sources before being used", () => {
    const registre = readFileSync("docs/sources.md", "utf8");
    expect(registre).toContain("### 69. Textes fondateurs des organisations et associations");
    expect(registre).toContain("Décision du 04/12/2026 (référentiels 0.9 ; remplace la lecture manuelle");
    // The deviations are said as they were: a feed under /cgi-bin read although the robots.txt closes it, the page of the
    // CEA treated as closed, the 404 of the second page of the GARR.
    expect(registre).toContain("`/cgi-bin/browse-edgar`");
    expect(registre).toContain("jamais `/cgi-bin`");
    expect(registre).toContain("cinq requêtes vers");
    expect(registre).toContain("**traitée comme fermée**");
    expect(registre).toContain("dont une a répondu 404");
    // The hosts read and refused are said.
    for (const hote of ["staticctf.ubisoft.com", "www.vultr.com", "www.coe.int", "www.namecheap.com", "garr.it"])
      expect(registre, hote).toContain(hote);
  });
});

// Version 0.10 / 0.8 (04/12/2026): thirty-one AS of the State with no company linked.
/** The tops that version 0.10 writes: a nature in « controle », never a name. */
const sommetsV0_10 = [
  "wiit-fin-srl",
  "commission-europeenne",
  "inrs",
  "imt-atlantique",
  "proton-foundation",
  "sas-lyon-539797936",
  "cnaf",
];
/** The hosts that the registry says were read without being cited, refused, or cited in a note only (cards 58, 59, 69). */
const hotesNonCitesV0_10 = [
  "www.ordipat.eu",
  "www.datacampus.fr",
  "www.emarketstorage.it",
  "www.agarik.com",
  "www.alpilink.com",
  "www.dhh.group",
  "spectator.sme.sk",
  "startupticker.ch",
  "webhosting.today",
  "techcrunch.com",
  "press.team.blue",
  "www.alpilink.fr",
  "besthosting.ua",
  "www.blueline.mg",
  "www.missgroup.com",
  "www.insee.fr",
  "www.imap.com",
  "www.perwyn.com",
  "your.online",
  "www.lagazettefrance.fr",
  "evolem.com",
  "www.pch.net",
  "www.simply.com",
  "www.alibabacloud.com",
];

describe("the companies' referential, version 0.10", () => {
  it("adds 39 companies after the 166 that remain of the 168, in the order of the file, read on 04/12/2026 or later, with their sources", () => {
    expect(nouvellesV0_10).toHaveLength(39);
    expect(debutDe(nouvellesV0_10)).toBe(166);
    expect(aLaPlaceDe(nouvellesV0_10, Object.keys(societes.societes))).toEqual(nouvellesV0_10);
    expect(Object.keys(societes.societes)).toHaveLength(nombreDeSocietes());
    for (const cle of nouvellesV0_10) {
      expect(societes.societes[cle]?.sources.length, cle).toBeGreaterThan(0);
      expect(new Set(dateDe(cle)), cle).toEqual(new Set(["2026-12-04"]));
    }
  });

  it("names no person, no role, no address, cites no aggregator, and cites a page set aside, refused or cited in a note only as no source", () => {
    const textes = JSON.stringify(
      nouvellesV0_10.map((cle) => societes.societes[cle]),
      (cle, v) => (cle === "url" ? undefined : v),
    );
    expect(textes).not.toMatch(/président|directeur général|\bPDG\b|héritier|fondateur/i);
    expect(textes).not.toMatch(/\bM\.\s|\bMme\s|\bMM\.\s|Monsieur|Madame/);
    expect(motifsPersonnels(textes)).toEqual([]);
    expect(textes).not.toMatch(
      /societe\.com|northdata|moneyhouse|peeringdb|pappers|wikipedia|wikidata|linkedin|opencorporates/i,
    );
    const noms = nouvellesV0_10
      .filter((cle) => !resolusV0_15.includes(cle))
      .flatMap((cle) => sourcesDe(cle).map((x) => new URL(x.url).hostname));
    for (const hote of hotesNonCitesV0_10) expect(noms, hote).not.toContain(hote);
    // The registries of the RIR that allow control only: no address of theirs, in a company or in a line.
    expect(noms.filter((h) => /rdap\.(arin|afrinic|apnic|lacnic)\.net/.test(h))).toEqual([]);
    // Never a path of /cgi-bin of the SEC (the deviation of 0.9): only the /Archives/ files.
    const adresses = nouvellesV0_10.flatMap((cle) => sourcesDe(cle).map((x) => x.url));
    expect(adresses.filter((u) => /cgi-bin/.test(u))).toEqual([]);
    for (const u of adresses.filter((x) => /sec\.gov/.test(x))) expect(u).toContain("/Archives/edgar/data/");
  });

  it("names a person's SAS only by its SIREN, and writes no person's name from the raw copies", () => {
    expect(societes.societes["sas-lyon-539797936"]?.nom).toBe("SAS de Lyon (SIREN 539797936)");
    // No list of names of third parties lives in this repository: the guard is structural. A SAS that a person's
    // name could cover is written « SAS de <ville> (SIREN <9 chiffres>) », never by a denomination.
    for (const cle of ["sas-lyon-539797936", "sas-valence-914993795"])
      expect(societes.societes[cle]?.nom, cle).toMatch(/^SAS de [\p{L} -]+ \(SIREN \d{9}\)$/u);
  });

  it("writes the bodies with their nature, never a « société »: association, public establishment, school, institution, foundation", () => {
    for (const cle of sommetsV0_10) {
      const s = societes.societes[cle];
      expect(s?.mere, cle).toBeNull();
      expect(s?.controle, cle).toBeDefined();
      expect(s?.sources_mere.length, cle).toBeGreaterThan(0);
    }
    for (const cle of ["inrs", "cnaf", "imt-atlantique", "commission-europeenne", "proton-foundation"]) {
      const s = societes.societes[cle];
      expect(s?.nom, cle).not.toMatch(/société/i);
      expect(s?.controle, cle).not.toMatch(/société/i);
      expect(s?.note, cle).toContain("jamais une « société »");
    }
    expect(societes.societes["inrs"]?.nom).toBe("INRS (association)");
    expect(societes.societes["inrs"]?.controle).toContain("association loi 1901");
    expect(societes.societes["cnaf"]?.controle).toBe("établissement public national à caractère administratif");
    expect(societes.societes["imt-atlantique"]?.nom).toContain("école de l'Institut Mines-Télécom");
    expect(societes.societes["imt-atlantique"]?.controle).toContain(
      "établissement public à caractère scientifique, culturel et professionnel",
    );
    expect(societes.societes["proton-foundation"]?.nom).toBe("Proton Foundation (fondation)");
    // The Commission: the country of its seat, said to be a choice.
    expect(societes.societes["commission-europeenne"]).toMatchObject({ pays: "BE" });
    expect(societes.societes["commission-europeenne"]?.nom).toContain("institution de l'Union européenne");
    expect(societes.societes["commission-europeenne"]?.note).toContain(
      "faute d'un autre usage : une institution de l'Union n'est pas belge",
    );
    // Packet Clearing House: an intergovernmental organisation by its own words, named in a note, with no entry.
    expect(Object.keys(societes.societes).filter((cle) => /pch|packet/.test(cle))).toEqual([]);
    expect(societes.societes["woodynet-inc"]?.note).toContain("jamais une « société »");
    expect(societes.societes["woodynet-inc"]?.note).toContain("l'organisation n'a pas d'entrée");
    expect(chaineDepuisAs(42, tableAs, societes).societe?.cle).toBe("woodynet-inc");
  });

  it("stops each chain without a source for its top on « maison mère non trouvée », at the day of its last search, with what was tried", () => {
    for (const cle of sansMereV0_10.filter((c) => !resolusApres.includes(c))) {
      const s = societes.societes[cle] as AvecRecherche | undefined;
      expect(s?.mere, cle).toBe(MERE_INCONNUE);
      expect(s?.mere_cherchee_le, cle).toBe(jourDeRecherche(cle));
      expect(s?.sources_mere, cle).toEqual([]);
      expect(s?.note, cle).toMatch(ouvertureDe(cle));
      expect(chaineDepuisSociete(cle, societes).mere, cle).toBeNull();
    }
    for (const cle of nouvellesV0_10.filter((c) => !sansMereV0_10.includes(c)))
      expect(recherchee(cle), cle).toBeUndefined();
  });

  it("gives every link one producer, « probable »: a GLEIF relation corroborated on the accounts of the group is not a second one", () => {
    for (const cle of nouvellesV0_10) {
      const liens = societes.societes[cle]?.sources_mere ?? [];
      if (liens.length === 0) continue;
      expect(new Set(liens.map((x) => x.producteur)).size, cle).toBe(1);
      // Evolem Plateforme II: its relation to GLEIF and its own accounts, filed at the INPI, are the company twice (0.23).
      expect(new Set(liens.map((x) => new URL(x.url).hostname)).size, cle).toBe(cle === "evolem-plateforme-ii" ? 2 : 1);
      expect(niveauSources(liens), cle).toBe("probable");
    }
    // The two links that GLEIF corroborates on filed accounts keep the relation in the note, not among the sources.
    for (const [cle, hote] of [
      ["wiit-ag", "www.wiit.cloud"],
      ["leaseweb-netherlands-bv", "www.leaseweb.com"],
    ] as const) {
      expect(hotes(cle, "sources_mere"), cle).toEqual([hote]);
      expect(societes.societes[cle]?.note, cle).toContain("« FULLY_CORROBORATED »");
      expect(societes.societes[cle]?.note, cle).toContain("n'est pas un second producteur du lien");
      expect(societes.societes[cle]?.note, cle).toMatch(/^Lien « probable »/);
    }
    // A relation of GLEIF that is the entity's own declaration never counts: Webtasy, NUVEM, Evolem Plateforme II, WIIT S.p.A.
    expect(hotes("webtasy-doo", "sources_mere")).toEqual(["www.webtasy.com"]);
    expect(societes.societes["webtasy-doo"]?.note).toContain("« PARTIALLY_CORROBORATED »");
    expect(hotes("nubevia", "sources_mere")).toEqual(["api.gleif.org"]);
    expect(societes.societes["nubevia"]?.note).toContain("« ENTITY_SUPPLIED_ONLY »");
    expect(hotes("wiit-spa", "sources_mere")).toEqual(["www.wiit.cloud"]);
    expect(societes.societes["wiit-spa"]?.note).toContain("n'est pas comptée comme second producteur");
  });

  it("takes Agarik to Atos, « probable », and leaves Atos untouched", () => {
    const chaine = chaineDepuisAs(16128, tableAs, societes);
    expect(chaine.mere).toMatchObject({ cle: "atos-group", pays: "FR" });
    expect(chaine.niveau).toBe("probable");
    expect(hotes("agarik-sas", "sources_mere")).toEqual(["www.atosgroup.com"]);
    expect(societes.societes["agarik-sas"]?.lei).toBeUndefined();
    expect(societes.societes["agarik-sas"]?.note).toContain("LEI échu");
    expect(societes.societes["atos-group"]?.mere).toBeNull();
    expect(societes.societes["atos-group"]?.sources_mere).toHaveLength(1);
  });

  it("takes Heart Internet to Your.Online's operating company, by its own accounts of 2025: « probable » (0.23)", () => {
    const heart = societes.societes["heart-internet-limited"] as AvecRecherche | undefined;
    expect(heart).toMatchObject({ pays: "GB", mere: "total-webhosting-solutions-bv" });
    expect(heart?.mere_cherchee_le).toBeUndefined();
    expect(
      Object.keys(societes.societes).filter(
        (cle) => /your-?online|your-world/.test(cle) && nouvellesV0_10.includes(cle),
      ),
    ).toEqual([]);
    expect(heart?.note).toContain("15319281");
    expect(heart?.note).toContain(
      "disent que Total Webhosting Solutions B.V. (Zwolle, Pays-Bas) établit les comptes du groupe",
    );
    expect(heart?.note).toContain("l'autre société du même nom (n° 04866768) a changé de nom");
    expect(hotes("heart-internet-limited", "sources_mere")).toEqual([
      "find-and-update.company-information.service.gov.uk",
    ]);
    expect(producteurs("heart-internet-limited", "sources")).toEqual(["ripe", "companies-house"]);
    expect(cles("heart-internet-limited")).toEqual([
      "total-webhosting-solutions-bv",
      "your-world-finco-ii-bv",
      "your-world-finco-i-bv",
      "strikwerda-investments-bv",
    ]);
    expect(chaineDepuisAs(20738, tableAs, societes)).toMatchObject({ niveauAs: "confirmé", niveau: "probable" });
  });

  it("writes Orange Tunisie without a link to Orange: 49 %, no control, no false French top", () => {
    const tn = societes.societes["orange-tunisie"] as AvecRecherche | undefined;
    expect(tn).toMatchObject({ pays: "TN", mere: MERE_INCONNUE, mere_cherchee_le: "2026-12-04" });
    expect(tn?.note).toContain("49%");
    expect(tn?.note).toContain("Investec");
    expect(tn?.note).toContain("faux sommet français");
    expect(tn?.note).toContain("À lire à la main");
    expect(tableAs.as["328126"]?.societe).toBe("orange-tunisie");
    expect(chaineDepuisAs(328126, tableAs, societes).mere).toBeNull();
    // Nothing of this version reaches Orange SA: no address of its document, no change of its entry. The only one is the legal
    // information of Orange Tunisie itself, the second producer of its own seat (0.23).
    expect(nouvellesV0_10.flatMap((cle) => sourcesDe(cle).map((x) => x.url)).filter((u) => /orange/.test(u))).toEqual([
      "https://www.orange.tn/informations-legales",
    ]);
    expect(tn?.sources_mere).toEqual([]);
    expect(societes.societes["orange"]?.mere).toBeNull();
  });

  it("takes Host Europe to GoDaddy Inc. on the exhibit 21.1, « probable », and writes the top by the proxy statement (0.13)", () => {
    expect(cles("host-europe-gmbh")).toEqual(["godaddy-inc"]);
    expect(hotes("host-europe-gmbh", "sources_mere")).toEqual(["www.sec.gov"]);
    expect(societes.societes["host-europe-gmbh"]?.lei).toBeUndefined();
    const godaddy = societes.societes["godaddy-inc"] as AvecRecherche | undefined;
    expect(godaddy).toMatchObject({ pays: "US", mere: null, lei: "549300J8H1TB0I2CB447" });
    expect(godaddy?.note).toContain("capital dispersé");
    expect(chaineDepuisAs(44273, tableAs, societes)).toMatchObject({ niveauAs: "confirmé", niveau: "probable" });
  });

  it("takes WIIT AG to WIIT Fin: each link « probable », the top a natural person said by the company, « probable », unnamed", () => {
    expect(cles("wiit-ag")).toEqual(["wiit-spa", "wiit-fin-srl"]);
    const chaine = chaineDepuisAs(24961, tableAs, societes);
    expect(chaine.mere).toMatchObject({ cle: "wiit-fin-srl", pays: "IT" });
    expect(chaine.niveau).toBe("probable");
    expect(chaine.niveauAs).toBe("confirmé");
    expect(societes.societes["wiit-fin-srl"]?.controle).toContain("une personne physique");
    expect(societes.societes["wiit-spa"]?.note).toContain("son nom n'est pas repris");
    expect(societes.societes["wiit-ag"]?.lei).toBe("391200MMRWHVGMSE8F83");
  });

  it("takes LeaseWeb Netherlands to Ocom B.V., at the top by the group's own words (0.13), « probable »", () => {
    expect(cles("leaseweb-netherlands-bv")).toEqual(["ocom-bv"]);
    expect(societes.societes["ocom-bv"]).toMatchObject({
      pays: "NL",
      mere: null,
      lei: "7245008JDW8BBC44B853",
    });
    expect(chaineDepuisAs(60781, tableAs, societes)).toMatchObject({
      niveauAs: "confirmé",
      niveauSociete: "confirmé",
      mere: { cle: "ocom-bv", pays: "NL" },
      niveau: "probable",
    });
  });

  it("takes Proton AG to the Proton Foundation: a foundation at the top, « probable », the press counting for nothing", () => {
    const chaine = chaineDepuisAs(62371, tableAs, societes);
    expect(chaine.mere).toMatchObject({ cle: "proton-foundation", pays: "CH" });
    expect(chaine.categorie).toBe("Europe hors UE");
    expect(chaine.niveau).toBe("probable");
    expect(hotes("proton-ag", "sources_mere")).toEqual(["proton.me"]);
    expect(societes.societes["proton-ag"]?.note).toContain("ne compte jamais comme producteur");
  });

  it("takes Comlink and Hosteur to Nubevia, Evolem Plateforme II and a SAS of Lyon, a family at the top: « probable »", () => {
    for (const [cle, asn] of [
      ["comlink-sas", 202933],
      ["hosteur-sas", 204818],
    ] as const) {
      expect(cles(cle), cle).toEqual(["nubevia", "evolem-plateforme-ii", "sas-lyon-539797936"]);
      const chaine = chaineDepuisAs(asn, tableAs, societes);
      expect(chaine.mere).toMatchObject({ cle: "sas-lyon-539797936", pays: "FR" });
      expect(chaine.niveau, cle).toBe("probable");
    }
    expect(societes.societes["sas-lyon-539797936"]?.controle).toContain("une famille (personnes physiques)");
    // A presidency read at Sirene gives « probable » alone (rule of 0.7), and a press article is never a producer.
    expect(hotes("comlink-sas", "sources_mere")).toEqual(["recherche-entreprises.api.gouv.fr"]);
    expect(societes.societes["comlink-sas"]?.note).toContain("un article ne compte jamais comme producteur");
    // Hosteur: its own site gives the number that Sirene names Nubevia Provence today, the same company renamed (0.23).
    expect(producteurs("hosteur-sas", "sources")).toEqual(["ripe", "insee"]);
    expect(chaineDepuisAs(204818, tableAs, societes)).toMatchObject({
      niveauAs: "confirmé",
      niveauSociete: "confirmé",
    });
    expect(societes.societes["hosteur-sas"]?.note).toContain("c'est la même société, renommée");
  });

  it("takes Web4U to Meralm Bidco AB on the Czech register, « probable », and writes no link to Perwyn", () => {
    expect(cles("web4u-sro")).toEqual(["meralm-bidco-ab"]);
    expect(hotes("web4u-sro", "sources_mere")).toEqual(["ares.gov.cz"]);
    const meralm = societes.societes["meralm-bidco-ab"] as AvecRecherche | undefined;
    expect(meralm).toMatchObject({ pays: "SE", mere: MERE_INCONNUE, mere_cherchee_le: "2026-12-04" });
    expect(meralm?.lei).toBeUndefined();
    expect(meralm?.note).toContain("le lien vers Perwyn n'est pas écrit");
    expect(Object.keys(societes.societes).filter((cle) => /perwyn|miss-group|^miss/.test(cle))).toEqual([]);
    expect(chaineDepuisAs(39790, tableAs, societes)).toMatchObject({
      niveauAs: "confirmé",
      niveauSociete: "confirmé",
      mere: null,
    });
  });

  it("takes Webtasy to DHH S.p.A., « probable », and writes no top for Oxeva: the timeline does not say that no company is above", () => {
    expect(cles("webtasy-doo")).toEqual(["dhh-spa"]);
    // Version 0.15: the communiqué of 10/04/2026, read by hand, lists the holders above 5 %: a top, « probable ».
    expect(societes.societes["dhh-spa"]).toMatchObject({
      pays: "IT",
      mere: null,
      lei: "8156007A808A360DF320",
    });
    const oxeva = societes.societes["oxeva"] as AvecRecherche | undefined;
    // Searched again on 23/12/2026 (0.23): its accounts of 2024, filed at the INPI, do not say it either.
    expect(oxeva).toMatchObject({ pays: "FR", mere: MERE_INCONNUE, mere_cherchee_le: "2026-12-23" });
    expect(oxeva?.controle).toBeUndefined();
    expect(oxeva?.sources_mere).toEqual([]);
    expect(oxeva?.note).toMatch(/^Maison mère non trouvée au 23\/12\/2026\. Essayé :/);
    expect(oxeva?.note).toContain("près de quatre ans");
    expect(oxeva?.note).toContain(
      "cela ne dit ni qui détient la société aujourd'hui ni qu'aucune société n'est au-dessus",
    );
    expect(oxeva?.note).toContain("une présidence n'est pas une détention");
    expect(oxeva?.note).toContain("attachement à La Poste est périmé et n'est pas écrit");
    // Docaposte BPO (version 0.17) is a network of France with a company of its own: no link to La Poste is written for Oxeva.
    // La Poste is an entry since version 0.19, above Docaposte BPO only: Oxeva stays without a parent.
    expect(oxeva).toMatchObject({ mere: MERE_INCONNUE });
    expect(Object.keys(societes.societes).filter((cle) => /poste/.test(cle))).toEqual(["docaposte-bpo", "la-poste"]);
    expect(chaineDepuisAs(39104, tableAs, societes)).toMatchObject({ niveauAs: "confirmé", mere: null });
  });

  it("writes Claranet SAS, Hangzhou Alibaba Advertising, team.blue Denmark and OrdiPat on their identity, without the weak links", () => {
    // Version 0.15: the accounts of Claranet Group Limited, read by hand, list Claranet SAS among their subsidiaries.
    expect(cles("claranet-sas")).toEqual([
      "claranet-group-limited",
      "claranet-holdings-limited",
      "claranet-international-limited",
    ]);
    expect(societes.societes["claranet-sas"]?.note).toContain("Lecture du 10/12/2026");
    expect(societes.societes["claranet-sas"]?.lei).toBe("969500VV80DM5ZLBG717");
    const alibaba = societes.societes["hangzhou-alibaba-advertising"];
    expect(alibaba).toMatchObject({ pays: "CN", mere: MERE_INCONNUE });
    expect(alibaba?.note).toContain("Le lien vers le groupe Alibaba n'est pas écrit");
    expect(Object.keys(societes.societes).filter((cle) => /^alibaba/.test(cle))).toEqual([]);
    expect(hotes("hangzhou-alibaba-advertising", "sources")).toEqual(["iptoasn.com"]);
    expect(societes.societes["team-blue-denmark"]).toMatchObject({ mere: MERE_INCONNUE, sources_mere: [] });
    expect(societes.societes["team-blue-denmark"]?.note).toContain(
      "aucun document lu ne nomme la société du groupe qui la détient",
    );
    // The head of team.blue is the only other team.blue of the table (0.14, under the name of the accounts since 0.23).
    expect(Object.keys(societes.societes).filter((cle) => /team-?blue(?!-denmark|-carrier-limited)/.test(cle))).toEqual(
      ["team-blue-equityco-sarl"],
    );
    // Its own page names it, at the address of the registry: two producers (0.23 and 0.15).
    expect(producteurs("team-blue-denmark", "sources")).toEqual(["ripe", "elle-meme"]);
    expect(chaineDepuisAs(48854, tableAs, societes)).toMatchObject({ niveauAs: "confirmé", niveauSociete: "confirmé" });
  });

  it("writes a valid SIREN, and a LEI only when it is valid (Agarik, Host Europe and Meralm Bidco AB have a lapsed one)", () => {
    for (const siren of [
      "316607779",
      "433082476",
      "814030854",
      "401362116",
      "913164141",
      "419632286",
      "481681724",
      "775671456",
      "799902051",
      "807654439",
      "940422876",
      "180035065",
      "180092025",
      "405381088",
      "539797936",
      "907842058",
      "445005812",
    ])
      expect(sirenValide(siren), siren).toBe(true);
    for (const cle of ["agarik-sas", "host-europe-gmbh", "meralm-bidco-ab", "nubevia"])
      expect(societes.societes[cle]?.lei, cle).toBeUndefined();
    for (const [cle, lei] of [
      ["claranet-sas", "969500VV80DM5ZLBG717"],
      ["webtasy-doo", "315700BQW1IPYOVL6Y15"],
      ["leaseweb-netherlands-bv", "72450035HURHH68XLR23"],
      ["proton-ag", "506700YLQ614KA7PB723"],
      ["wiit-spa", "815600AB2BDB42BC0E81"],
      ["wiit-fin-srl", "8156000A7193DAD66E57"],
      ["evolem-plateforme-ii", "969500H5RO3UA7F28V84"],
      ["sas-lyon-539797936", "969500R0OUKECVNP0E11"],
    ] as const)
      expect(societes.societes[cle]?.lei, cle).toBe(lei);
  });

  it("changes no company of the earlier versions", () => {
    expect(aLaPlaceDe(nouvellesV0_8, Object.keys(societes.societes))).toEqual(nouvellesV0_8);
    expect(aLaPlaceDe(nouvellesV0_9, Object.keys(societes.societes))).toEqual(nouvellesV0_9);
    expect(cles("gandi")).toEqual([
      "total-webhosting-solutions-bv",
      "your-world-finco-ii-bv",
      "your-world-finco-i-bv",
      "strikwerda-investments-bv",
    ]);
    expect(cles("ikoula-net")).toEqual(["sewan", "altissimum"]);
    expect(cles("akamai-international-bv")).toEqual(["akamai-technologies-inc"]);
    // Version 0.15: the accounts name its parent (Jersey); it is no longer a top.
    expect(societes.societes["claranet-group-limited"]?.mere).toBe("claranet-holdings-limited");
  });
});

describe("the AS table, version 0.8", () => {
  const brut = readFileSync("referentiels/as-societes.json", "utf8");

  it("adds 31 lines after the 144, by ascending number, each linked to a company that exists", () => {
    expect(Object.keys(tableAs.as)).toHaveLength(nombreDeReseaux());
    const dansLOrdreDuFichier = [...brut.matchAll(/^ {4}"(\d+)": \{/gm)].map((m) => m[1]);
    expect(aLaPlaceDe(asV0_10, dansLOrdreDuFichier)).toEqual(asV0_10);
    for (const n of asV0_10) expect(societes.societes[tableAs.as[n]?.societe ?? ""], n).toBeDefined();
    expect(validerReferentiels(cdn, tableAs, societes)).toEqual([]);
  });

  it("links each AS to the company that runs the network, with the exact name of the registry", () => {
    const attendu: Record<string, [string, string]> = {
      "42": ["woodynet-inc", "WoodyNet, Inc."],
      "16101": ["ordipat-sas", "Ordipat SAS"],
      "16128": ["agarik-sas", "AGARIK SAS"],
      "20738": ["heart-internet-limited", "Heart Internet limited"],
      "20900": ["ims-networks-sas", "IMS Networks SAS"],
      "21342": ["akamai-international-bv", "Akamai International B.V."],
      "24961": ["wiit-ag", "WIIT AG"],
      "28768": ["alpilink-cloud-sas", "Alpilink Cloud S.A.S."],
      "34235": ["itinsell-cloud-sas", "ITINSELL CLOUD SAS"],
      "34948": ["claranet-sas", "Claranet SAS"],
      "37963": ["hangzhou-alibaba-advertising", "Hangzhou Alibaba Advertising Co.,Ltd."],
      "39104": ["oxeva", "Oxeva SAS"],
      "39790": ["web4u-sro", "Web4U s.r.o."],
      "42655": ["on-line-ltd", "ON-LINE Ltd"],
      "42848": ["commission-europeenne", "European Commission"],
      "43128": ["webtasy-doo", "Webtasy, d.o.o."],
      "44273": ["host-europe-gmbh", "Host Europe GmbH"],
      "47300": ["inrs", "Institut National Recherche Securite"],
      "48854": ["team-blue-denmark", "team.blue Denmark A/S"],
      "50446": ["datacampus-sas", "Datacampus SAS"],
      "50897": ["imt-atlantique", "Institut Mines Telecom (IMT) Atlantique - Bretagne - Pays de la Loire"],
      "60781": ["leaseweb-netherlands-bv", "LeaseWeb Netherlands B.V."],
      "62371": ["proton-ag", "Proton AG"],
      "198610": ["beget-llc", "Beget LLC"],
      "202933": ["comlink-sas", "Comlink SAS"],
      "203391": ["cloud-dns-ltd", "Cloud DNS Ltd"],
      "204818": ["hosteur-sas", "Hosteur SAS"],
      "204835": ["cnaf", "Caisse Nationale des Allocations Familiales (CNAF)"],
      "209136": ["imt-atlantique", "Institut Mines Telecom (IMT) Atlantique - Bretagne - Pays de la Loire"],
      "328126": ["orange-tunisie", "Orange Tunisie"],
      "328411": ["gulfsat-madagascar", "Gulfsat Madagascar"],
    };
    expect(Object.keys(attendu).sort()).toEqual([...asV0_10].sort());
    for (const [n, [cle, titulaire]] of Object.entries(attendu))
      expect(tableAs.as[n], n).toMatchObject({ societe: cle, titulaire_registre: titulaire });
    // The AS21342 goes to the entry that was already there; the AS20940 of the same company keeps its line.
    expect(nouvellesV0_10).not.toContain("akamai-international-bv");
    expect(tableAs.as["20940"]?.societe).toBe("akamai-international-bv");
    expect(tableAs.as["21342"]?.sources).toHaveLength(1);
    // The two AS of IMT Atlantique have the same holder, one company.
    expect(tableAs.as["50897"]?.societe).toBe(tableAs.as["209136"]?.societe);
  });

  it("dates its sources on 04/12/2026 (those of version 0.23 aside) and names no person", () => {
    for (const n of asV0_10) {
      expect(sansV0_23(n).length, n).toBeGreaterThan(0);
      for (const s of sansV0_23(n)) expect(s.lu_le, n).toBe("2026-12-04");
    }
    const textes = JSON.stringify(asV0_10.map((n) => tableAs.as[n]));
    expect(textes).not.toMatch(/président|directeur général|\bPDG\b|Monsieur|Madame/i);
    expect(motifsPersonnels(textes)).toEqual([]);
  });

  it("cites the RIPE's RDAP (one call per AS) for the AS of the RIPE and IPtoASN, no RDAP at all, for the four others", () => {
    const horsRipe = ["42", "37963", "328126", "328411"];
    for (const n of horsRipe) {
      const [premiere] = tableAs.as[n]?.sources ?? [];
      expect(premiere?.url, n).toBe("https://iptoasn.com/data/ip2asn-combined.tsv.gz");
      expect(premiere?.titre, n).toContain(`IPtoASN (fiche 18, copie du 20/11/2026) : AS${n} «`);
      expect(tableAs.as[n]?.sources, n).toHaveLength(1);
    }
    for (const n of asV0_10.filter((x) => !horsRipe.includes(x))) {
      const [premiere] = tableAs.as[n]?.sources ?? [];
      expect(premiere?.url, n).toBe(`https://rdap.db.ripe.net/autnum/${n}`);
    }
    const adresses = asV0_10.flatMap((n) => (tableAs.as[n]?.sources ?? []).map((s) => s.url));
    expect(adresses.filter((a) => /rdap\.(arin|afrinic|apnic|lacnic)\.net|\/entity\//.test(a))).toEqual([]);
    // The societies cite the same autnum object, never an « organisation » call that was not made.
    const societesAdresses = nouvellesV0_10.flatMap((cle) => sourcesDe(cle).map((x) => x.url));
    expect(societesAdresses.filter((a) => /rdap\.db\.ripe\.net\/entity\//.test(a))).toEqual([]);
  });

  it("keeps the levels honest: one producer for the AS held on the RIPE or IPtoASN alone, two otherwise (20738, 48854 and 204818 since 0.15)", () => {
    for (const n of [42, 21342, 37963, 42655, 328126, 328411])
      expect(chaineDepuisAs(n, tableAs, societes).niveauAs, String(n)).toBe("probable");
    for (const n of [
      16101, 16128, 20900, 24961, 28768, 34235, 34948, 39104, 39790, 42848, 43128, 44273, 47300, 50446, 50897, 209136,
      60781, 62371, 198610, 202933, 203391, 204835, 20738, 48854, 204818,
    ])
      expect(chaineDepuisAs(n, tableAs, societes).niveauAs, String(n)).toBe("confirmé");
  });

  it("says, for each AS, which hosts or which range were seen, and that the AS names who runs the network", () => {
    for (const n of asV0_10) expect(noteAs(n), n).toMatch(/[Hh]ôtes? vus? dans les données|Plage vue dans les données/);
    for (const n of ["16101", "20900", "37963", "60781", "198610"])
      expect(noteAs(n), n).toMatch(
        /pas qui édite le service|n'est pas nécessairement l'exploitant|coïncident par le nom/,
      );
    // Which of the two companies of the same name holds the AS20738 is said, by its number (0.15).
    expect(tableAs.as["20738"]?.sources[0]?.titre).toContain("AS20738 HI-EMEA-DC-LD5");
    expect(noteAs("20738")).toContain("C'est la société n° 15319281 ; l'autre société qui portait ce nom en a changé.");
    // The AS names of an old or another brand are said, not taken for the holder.
    expect(noteAs("21342")).toContain("Cambridge");
    expect(noteAs("37963")).toContain("Alibaba Cloud China(asn37963)");
  });

  it("changes no earlier line of the table", () => {
    for (const [n, cle] of [
      ["209453", "gandi"],
      ["1307", "renater"],
      ["8560", "ionos-se"],
      ["20940", "akamai-international-bv"],
      ["13335", "cloudflare-inc"],
      ["174", "cogent-communications-llc"],
      ["6821", "makedonski-telekom-ad-skopje"],
      ["15418", "fasthosts-internet-limited"],
    ] as const)
      expect(tableAs.as[n]?.societe, n).toBe(cle);
  });

  it("is described in the registry of the sources before being used: the card 70 for ARES, and the deviations said as they were", () => {
    const registre = readFileSync("docs/sources.md", "utf8");
    expect(registre).toContain(
      "### 70. Registre du commerce tchèque (ARES) et registres d'entreprises des pays de l'Union",
    );
    expect(registre).toContain("**Écarts, référentiels 0.10**");
    expect(registre).toContain("**Lecture, référentiels 0.10**");
    expect(registre).toContain("deux requêtes faites **avant** sa fiche");
    expect(registre).toContain("hors du script de politesse");
    expect(registre).toContain("`Crawl-delay: 120`");
    expect(registre).toContain("que la SEC demande (comme pour les référentiels 0.9)");
    for (const hote of hotesNonCitesV0_10.concat(["ares.gov.cz", "www.heartinternet.uk", "european-union.europa.eu"]))
      expect(registre, hote).toContain(hote);
  });
});

// Version 0.11 / 0.9 (04/12/2026): forty-six AS of the State with no company linked.
describe("the companies' referential, version 0.11", () => {
  it("adds 51 companies after the 205 that remain of the 207, one of them gone since, in the order of the file, read on 04/12/2026 or later, with their sources", () => {
    expect(nouvellesV0_11).toHaveLength(51 - 1);
    expect(debutDe(nouvellesV0_11)).toBe(205);
    expect(aLaPlaceDe(nouvellesV0_11, Object.keys(societes.societes))).toEqual(nouvellesV0_11);
    expect(aLaPlaceDe(apresV0_11, Object.keys(societes.societes))).toEqual(apresV0_11);
    expect(aLaPlaceDe(nouvellesV0_13, Object.keys(societes.societes))).toEqual(nouvellesV0_13);
    expect(Object.keys(societes.societes).slice(debutDe(nouvellesV0_13) + nouvellesV0_13.length)).toEqual([
      ...nouvellesV0_14,
      ...nouvellesV0_15,
      ...nouvellesV0_16,
      ...nouvellesV0_17,
      ...nouvellesV0_18,
      ...nouvellesV0_19,
      ...nouvellesV0_20,
      ...nouvellesV0_21,
      ...nouvellesV0_22,
      ...nouvellesV0_23,
      ...nouvellesV0_24,
      ...nouvellesV0_26,
    ]);
    expect(Object.keys(societes.societes)).toHaveLength(nombreDeSocietes());
    for (const cle of nouvellesV0_11) {
      expect(societes.societes[cle]?.sources.length, cle).toBeGreaterThan(0);
      // Its accounts of 2025, read on 15/12/2026, stand since 0.23 for a press release of 2022.
      const jours = cle === "fiducial-informatique" ? ["2026-12-04", "2026-12-15"] : ["2026-12-04"];
      // N-able's annex of 2023 gave way to its annual report 2025 (version 0.23).
      expect(new Set(dateDe(cle)), cle).toEqual(new Set(cle === "n-able-inc" ? [] : jours));
    }
  });

  it("names no person, no role, no address, cites no aggregator, and cites a page set aside, refused or cited in a note only as no source", () => {
    const textes = JSON.stringify(
      nouvellesV0_11.map((cle) => societes.societes[cle]),
      (cle, v) => (cle === "url" ? undefined : v),
    );
    expect(textes).not.toMatch(/\bM\.\s|\bMme\s|\bMM\.\s|Monsieur|Madame/);
    // The records of the three 4iG companies (GLEIF) carry their numbers in the Hungarian register of companies.
    for (const numero of NUMEROS_HONGROIS.slice(1)) expect(textes, numero).toContain(numero);
    expect(motifsPersonnels(sansNumerosHongrois(textes))).toEqual([]);
    expect(textes).not.toMatch(
      /societe\.com|northdata|moneyhouse|peeringdb|pappers|wikipedia|wikidata|linkedin|opencorporates/i,
    );
    const noms = nouvellesV0_11.flatMap((cle) => sourcesDe(cle).map((x) => new URL(x.url).hostname));
    for (const hote of hotesNonCitesV0_11) expect(noms, hote).not.toContain(hote);
    // The lines of the table too, not only the companies (the rule of the versions 0.10 and 0.11).
    const nomsAs = asV0_11.flatMap((n) => (tableAs.as[n]?.sources ?? []).map((x) => new URL(x.url).hostname));
    for (const hote of hotesNonCitesV0_11) expect(nomsAs, hote).not.toContain(hote);
    // The registries of the RIR that allow control only: no address of theirs, in a company or in a line.
    expect(noms.filter((h) => /rdap\.(arin|afrinic|apnic|lacnic)\.net/.test(h))).toEqual([]);
    // Never a path of /cgi-bin of the SEC (the deviation of 0.9): only the /Archives/ files (two exhibits, and since
    // 0.13 the proxy statements of Lumen and Fortinet, and since 0.14 the one of N-able).
    const adresses = nouvellesV0_11.flatMap((cle) => sourcesDe(cle).map((x) => x.url));
    expect(adresses.filter((u) => /cgi-bin/.test(u))).toEqual([]);
    const sec = adresses.filter((x) => /sec\.gov/.test(x));
    for (const u of sec) expect(u).toContain("/Archives/edgar/data/");
    // Five in version 0.11, the annex of Zayo (0.16) and the annual report 2025 of N-able (0.23).
    expect([...new Set(sec)].length).toBe(7);
    // No title or role that would introduce a person's name.
    expect(textes).not.toMatch(/président|directeur général|\bPDG\b|héritier|fondateur/i);
  });

  it("names no person in any control or note of the whole referentials, and the tops written as natural persons name nobody", () => {
    // The new test of version 0.11: a « controle » or a note that names a person, an address or a number of a person fails.
    for (const [cle, s] of Object.entries(societes.societes)) {
      expect(motifsPersonnels(`${s.nom} ${s.controle ?? ""} ${s.note ?? ""}`), cle).toEqual([]);
    }
    for (const n of Object.keys(tableAs.as)) expect(motifsPersonnels(noteAs(n)), `AS${n}`).toEqual([]);
    // The 4iG top is a natural person (52.7 %), the company's own words, and the name stays out of every file.
    const ig4 = societes.societes["4ig-plc"];
    expect(ig4?.mere).toBeNull();
    expect(ig4?.controle).toContain("une personne physique");
    expect(ig4?.controle).toContain("52,7 %");
    expect(ig4?.controle).toContain("la personne n'est pas nommée");
    // No list of names of third parties lives in this repository: the guard is structural. The text of this top has
    // no capital letter at all, so no proper name can hide in it, and the note says that the person is not named.
    expect(ig4?.controle).not.toMatch(/\p{Lu}/u);
    expect(ig4?.note).toContain("la personne n'est pas nommée");
  });

  it("writes the bodies with their nature, never a « société »: public enterprise, institute, state enterprise, public establishment", () => {
    for (const cle of sommetsV0_11) {
      const s = societes.societes[cle];
      expect(s?.mere, cle).toBeNull();
      expect(s?.controle, cle).toBeDefined();
      expect(s?.sources_mere.length, cle).toBeGreaterThan(0);
    }
    for (const cle of ["red-es", "lumii", "vnpt", "opt-polynesie-francaise"]) {
      const s = societes.societes[cle];
      expect(s?.nom, cle).not.toMatch(/société/i);
      expect(s?.controle, cle).not.toMatch(/société/i);
      expect(s?.note, cle).toMatch(/jamais une (simple )?« société »/);
    }
    expect(societes.societes["red-es"]).toMatchObject({ pays: "ES" });
    expect(societes.societes["red-es"]?.nom).toContain("entité publique d'entreprise");
    expect(societes.societes["red-es"]?.controle).toContain("entidad pública empresarial");
    expect(societes.societes["lumii"]?.controle).toContain("institut scientifique de l'Université de Lettonie");
    expect(societes.societes["vnpt"]?.nom).toContain("entreprise d'État");
    expect(societes.societes["vnpt"]?.note).toContain("« probable »");
    expect(societes.societes["opt-polynesie-francaise"]?.controle).toContain(
      "établissement public à caractère industriel et commercial",
    );
    // Red.es and the Spanish official journal say the nature: two producers; the attachment to a ministry has one.
    expect(new Set(hotes("red-es", "sources")).size).toBe(3);
    expect(hotes("red-es", "sources_mere")).toEqual(["www.red.es"]);
    expect(societes.societes["red-es"]?.note).toContain("le ministère a changé");
  });

  it("writes a State that holds a majority as a control, and a State that holds a minority as no control at all", () => {
    // Majority: the Swiss Confederation, 50.95 %: the top, written as a control, one producer, « probable ».
    const swisscom = societes.societes["swisscom-ag"];
    expect(swisscom).toMatchObject({ pays: "CH", mere: null });
    expect(swisscom?.controle).toBe(
      "Confédération suisse (État), majoritaire : 50,95 % du capital au 31/12/2025, d'après le rapport annuel de Swisscom",
    );
    expect(swisscom?.controle).not.toMatch(/société/i);
    expect(hotes("swisscom-ag", "sources_mere")).toEqual(["report.swisscom.ch"]);
    expect(swisscom?.note).toContain("Au sommet, « probable » : un seul producteur");
    expect(chaineDepuisAs(3303, tableAs, societes)).toMatchObject({
      niveauAs: "confirmé",
      niveau: "probable",
      mere: { cle: "swisscom-ag", pays: "CH" },
    });
    // Minority: Sweden (41.06 %), Japan (35.83 %), Hungary (37.9 % of the telecoms holding), Romania (20 %): never a control.
    const telia = societes.societes["telia-company-ab"];
    expect(telia?.mere).toBeNull();
    // « sans actionnaire majoritaire », never « capital dispersé »: the State is the first shareholder, its share said.
    expect(telia?.controle).toContain("sans actionnaire majoritaire");
    expect(telia?.controle).not.toContain("dispersé");
    expect(telia?.controle).toContain("premier actionnaire");
    expect(telia?.controle).toContain("41,06 %");
    expect(telia?.note).toMatch(/^Sommet « probable »\./);
    expect(telia?.note).not.toContain("dispersé");
    expect(telia?.note).toContain("participation minoritaire d'un État n'est pas un contrôle");
    expect(niveauSources(telia?.sources_mere ?? [])).toBe("probable");
    const ntt = societes.societes["ntt-corp"];
    expect(ntt?.mere).toBeNull();
    expect(ntt?.controle).toContain("sans actionnaire majoritaire");
    expect(ntt?.controle).not.toContain("dispersé");
    expect(ntt?.controle).toContain("premier actionnaire");
    expect(ntt?.controle).toContain("35,83 %");
    expect(ntt?.controle).toContain("influence considérable");
    expect(ntt?.note).toMatch(/^Sommet « probable »\./);
    expect(ntt?.note).not.toContain("dispersé");
    // The sentence of the report on the influence of the State, fewer than 15 words, found on the raw text.
    expect(ntt?.sources_mere[0]?.titre).toContain(
      "« the largest shareholder, has the power to exert considerable influence »",
    );
    expect(societes.societes["4ig-telecom-holding-zrt"]?.note).toContain("37,9 %");
    expect(societes.societes["4ig-telecom-holding-zrt"]?.note).toContain("n'est jamais un contrôle");
    expect(societes.societes["orange-romania-sa"]?.note).toContain("20 %");
    expect(societes.societes["orange-romania-sa"]?.note).toContain("n'est jamais un contrôle");
    // No State is a company of the referential for a minority, and the Romanian one does not become a top.
    expect(
      Object.keys(societes.societes).filter((cle) =>
        /^(etat|republique|gouvernement|confederation|corvinus)/.test(cle),
      ),
    ).toEqual([]);
    expect(chaineDepuisAs(8953, tableAs, societes).mere).toMatchObject({ cle: "orange", pays: "FR" });
    expect(societes.societes["orange"]?.mere).toBeNull();
  });

  it("stops each chain without a source for its top on « maison mère non trouvée », at the day of its last search, with what was tried", () => {
    for (const cle of sansMereV0_11.filter((c) => !resolusApres.includes(c))) {
      const s = societes.societes[cle] as AvecRecherche | undefined;
      expect(s?.mere, cle).toBe(MERE_INCONNUE);
      expect(s?.mere_cherchee_le, cle).toBe(jourDeRecherche(cle));
      expect(s?.sources_mere, cle).toEqual([]);
      expect(s?.note, cle).toMatch(ouvertureDe(cle));
      expect(chaineDepuisSociete(cle, societes).mere, cle).toBeNull();
    }
    for (const cle of nouvellesV0_11.filter((c) => !sansMereV0_11.includes(c)))
      expect(recherchee(cle), cle).toBeUndefined();
    expect(sansMereV0_11).toHaveLength(27 - 1);
  });

  it("writes none of the weak links: a management, a host name, a declaration alone, a group without a holder, a name", () => {
    // SRR (a management at Sirene), Lion Resources (a host name).
    for (const cle of ["lion-resources-inc", "iron-mountain-data-center", "ibm-cloud", "blue-sas"])
      expect((societes.societes[cle] as AvecRecherche | undefined)?.mere, cle).toBe(MERE_INCONNUE);
    // Three links stopped then on a declaration alone, an agreement not carried out or a name: a document now writes each
    // of them (0.23), the group's report, the decisions of the sole shareholder, the company's own accounts.
    const ecritsDepuis = {
      "canal-plus-telecom-sas": ["canal-plus-sa", ["data.inpi.fr", "www.canalplusgroup.com"]],
      "apx-integration-sas": ["vinci", ["www.vinci.com", "data.inpi.fr"]],
      "team-blue-carrier-limited": ["team-blue-equityco-sarl", ["find-and-update.company-information.service.gov.uk"]],
    } as const;
    for (const [cle, [mere, documents]] of Object.entries(ecritsDepuis)) {
      expect(societes.societes[cle]?.mere, cle).toBe(mere);
      expect(hotes(cle, "sources_mere"), cle).toEqual(documents);
      expect(chaineDepuisSociete(cle, societes).niveau, cle).toBe("probable");
    }
    // Ntirety left the table with its network (SORTIES).
    expect(societes.societes["ntirety-inc"]).toBeUndefined();
    expect(
      Object.keys(societes.societes).filter(
        (cle) =>
          /sfr|publicis|bollore|canal-plus-antilles|vinci|zayo-group|loopia|international-business|iron-mountain-inc|adrenaline|lucent|cordiant|verizon/.test(
            cle,
          ) && nouvellesV0_11.includes(cle),
      ),
    ).toEqual([]);
    expect(societes.societes["sfr"]?.mere).toBe("altice-france");
    // 0.13: the decision of the Arcep and the accounts of the group say the holding: « confirmé ». The management read at
    // Sirene, which never confirms (rule of the 0.7), left the sources for the note.
    const srr = societes.societes["srr-scs"] as AvecRecherche | undefined;
    expect(srr).toMatchObject({ pays: "FR", mere: "sfr" });
    expect(srr?.mere_cherchee_le).toBeUndefined();
    expect(hotes("srr-scs", "sources_mere")).toEqual(["www.arcep.fr", "static.s-sfr.fr"]);
    expect(niveauSources(srr?.sources_mere ?? [])).toBe("confirmé");
    expect(srr?.note).toContain("une gérance n'étant pas une détention");
    expect(cles("srr-scs")[0]).toBe("sfr");
    expect(chaineDepuisAs(34306, tableAs, societes)).toMatchObject({ niveauAs: "confirmé", niveau: "probable" });
    // IBM Cloud and Iron Mountain: the link rests on the name alone, it is not written; no 11:11 Systems entry (Ntirety).
    expect(societes.societes["iron-mountain-data-center"]?.note).toContain(
      "Le lien vers le groupe Iron Mountain ne repose que sur le nom : il n'est pas écrit",
    );
    expect(Object.keys(societes.societes).filter((cle) => /^11-11|1111/.test(cle))).toEqual([]);
    expect(societes.societes["lion-resources-inc"]?.note).toContain("le lien vers ce groupe n'est pas écrit");
    // The ultimate parent that Canal + Telecom declares to GLEIF, higher than the group's own report says, is not taken.
    expect(societes.societes["canal-plus-telecom-sas"]?.note).toContain("Bolloré SE, à 31 %, n'en a pas le contrôle");
    expect(societes.societes["canal-plus-telecom-sas"]?.note).toContain("cette déclaration n'est pas reprise");
    expect(societes.societes["apx-integration-sas"]?.note).toContain(
      "seul un communiqué de 2015 annonçait ce rachat, et le lien n'était pas écrit",
    );
    expect(societes.societes["blue-sas"]?.note).toContain("ne concordent pas");
    // Zayo: the group's annual report of 2019 and the decision of the Commission write its link and its top (0.16).
    expect(societes.societes["active-24-sro"]?.note).toContain("une marque n'est pas la société qui la porte");
    expect(societes.societes["ibm-cloud"]?.note).toContain("n'est pas lu comme une raison sociale");
    expect(societes.societes["communications-investments-holdings-sro"]?.note).toContain(
      "Cette société intermédiaire du même groupe n'est pas un maillon à part.",
    );
    // IBM Cloud: the holder name of IPtoASN, no document says that it is held by IBM.
    expect(tableAs.as["36351"]).toMatchObject({ societe: "ibm-cloud", titulaire_registre: "IBM Cloud" });
    expect(societes.societes["ibm-cloud"]?.nom).toBe("IBM Cloud");
  });

  it("states the title of the page of Proton, the maintainer of the AS204835 and the identity of České Radiokomunikace as they are", () => {
    for (const cle of ["proton-ag", "proton-foundation"]) {
      expect(
        sourcesDe(cle).some((x) => /Who owns Proton Mail/.test(x.titre)),
        cle,
      ).toBe(true);
      expect(
        sourcesDe(cle).some((x) => /Qui possède Proton/.test(x.titre)),
        cle,
      ).toBe(false);
    }
    expect(noteAs("204835")).toContain("« mnt-fr-imsnetworks-1 »");
    expect(noteAs("204835")).toContain("n'établit pas qui exploite le réseau");
    expect(noteAs("204835")).not.toContain("d'après ce mainteneur");
    const cra = societes.societes["ceske-radiokomunikace-as"]?.note ?? "";
    expect(cra).toContain("deux producteurs au plus");
    expect(cra).not.toContain("trois producteurs");
  });

  it("takes each chain to its top with its level: Telia, NTT, 4iG, Swisscom, ONATi, Orange Romania, the Czech radio network", () => {
    expect(cles("telia-finland-oyj")).toEqual(["telia-company-ab"]);
    expect(chaineDepuisAs(1759, tableAs, societes)).toMatchObject({
      niveauAs: "confirmé",
      niveauSociete: "confirmé",
      niveau: "probable",
      mere: { cle: "telia-company-ab", pays: "SE" },
    });
    expect(cles("ntt-docomo-business-inc")).toEqual(["ntt-corp"]);
    expect(chaineDepuisAs(4713, tableAs, societes)).toMatchObject({
      niveauAs: "confirmé",
      niveau: "probable",
      mere: { cle: "ntt-corp", pays: "JP" },
    });
    expect(societes.societes["ntt-docomo-business-inc"]?.note).toContain("n'est pas écrite");
    expect(cles("one-hungary-ltd")).toEqual(["4ig-comco-holding-zrt", "4ig-telecom-holding-zrt", "4ig-plc"]);
    expect(chaineDepuisAs(12301, tableAs, societes)).toMatchObject({
      niveauAs: "confirmé",
      niveau: "probable",
      mere: { cle: "4ig-plc", pays: "HU" },
    });
    expect(cles("swisscom-schweiz-ag")).toEqual(["swisscom-ag"]);
    expect(chaineDepuisAs(3303, tableAs, societes).categorie).toBe("Europe hors UE");
    expect(cles("onati-sas")).toEqual(["opt-polynesie-francaise"]);
    expect(chaineDepuisAs(9471, tableAs, societes)).toMatchObject({
      niveauAs: "confirmé",
      niveau: "probable",
      mere: { cle: "opt-polynesie-francaise", pays: "FR" },
    });
    expect(cles("orange-romania-sa")).toEqual(["orange"]);
    expect(tableAs.as["8953"]?.societe).toBe("orange-romania-sa");
    expect(tableAs.as["9050"]?.societe).toBe("orange-romania-sa");
    // The annual report of the fund, now Corilis, writes the chain above the Czech register and its top (0.23).
    expect(cles("ceske-radiokomunikace-as")).toEqual([
      "communications-investments-holdings-sro",
      "corilis-digital-infrastructure-limited",
    ]);
    expect(hotes("ceske-radiokomunikace-as", "sources_mere")).toEqual(["ares.gov.cz"]);
    expect(chaineDepuisAs(25248, tableAs, societes)).toMatchObject({
      niveauAs: "confirmé",
      niveauSociete: "confirmé",
      niveau: "probable",
      mere: { cle: "corilis-digital-infrastructure-limited", pays: "GG" },
    });
    expect(societes.societes["ceske-radiokomunikace-as"]?.note).toContain("n'est pas comptée comme second producteur");
    expect(cles("level-3-parent-llc")).toEqual(["lumen-technologies-inc"]);
    expect(hotes("level-3-parent-llc", "sources_mere")).toEqual(["www.sec.gov"]);
    expect(cles("n-able-technologies-inc")).toEqual(["n-able-inc"]);
    expect(sourcesDe("n-able-technologies-inc")[1]?.titre).toContain("près de trois ans");
    expect(cles("ntirety-inc")).toEqual([]);
    expect(cles("alienor-net-sarl")).toEqual(["aquitem", "fiducial-informatique"]);
    expect(sourcesDe("alienor-net-sarl").some((x) => /plus de quatre ans/.test(x.titre))).toBe(true);
    // Version 0.21: Aquitem's link no longer rests on the old release, but on its parent's accounts of 30/09/2025.
    expect(societes.societes["aquitem"]?.sources_mere[0]?.titre).toContain("comptes clos le 30/09/2025");
    // A presidency read at Sirene is in the note and never a source of the link.
    expect(hotes("aquitem", "sources_mere")).toEqual(["data.inpi.fr"]);
    expect(societes.societes["alienor-net-sarl"]?.note).toContain("une présidence n'est pas une détention");
    expect(societes.societes["aquitem"]?.note).toContain("sans prouver la détention");
  });

  it("takes Seeweb and Plus Hosting to DHH S.p.A., both « probable »: GLEIF on the accounts of the group is not a second producer", () => {
    expect(cles("seeweb-srl")).toEqual(["dhh-spa"]);
    expect(cles("plus-hosting-grupa-doo")).toEqual(["dhh-spa"]);
    expect(niveauSources(societes.societes["seeweb-srl"]?.sources_mere ?? [])).toBe("probable");
    expect(niveauSources(societes.societes["plus-hosting-grupa-doo"]?.sources_mere ?? [])).toBe("probable");
    // Seeweb: its own page; GLEIF (« FULLY_CORROBORATED ») is in the note. Plus Hosting: GLEIF alone, one producer.
    expect(hotes("seeweb-srl", "sources_mere")).toEqual(["www.seeweb.it"]);
    expect(hotes("plus-hosting-grupa-doo", "sources_mere")).toEqual(["api.gleif.org"]);
    for (const cle of ["seeweb-srl", "plus-hosting-grupa-doo"]) {
      expect(societes.societes[cle]?.note, cle).toContain("« FULLY_CORROBORATED »");
      expect(societes.societes[cle]?.note, cle).toContain("n'est pas un second producteur");
      expect(societes.societes[cle]?.note, cle).toMatch(/^Lien « probable »/);
    }
    // The other links of this version have one producer each: « probable » (SRR is « confirmé » since 0.13).
    // Two of them have two documents, on two hosts, of the same producer (0.23).
    const deuxDocuments = ["canal-plus-telecom-sas", "apx-integration-sas"];
    for (const cle of nouvellesV0_11.filter((c) => c !== "srr-scs")) {
      const liens = societes.societes[cle]?.sources_mere ?? [];
      if (liens.length === 0) continue;
      expect(new Set(liens.map((x) => x.producteur)).size, cle).toBe(1);
      expect(new Set(liens.map((x) => new URL(x.url).hostname)).size, cle).toBe(deuxDocuments.includes(cle) ? 2 : 1);
      expect(niveauSources(liens), cle).toBe("probable");
    }
    // Version 0.15: DHH itself is a top, « probable » (its communiqué of 10/04/2026).
    expect(chaineDepuisAs(12637, tableAs, societes)).toMatchObject({
      niveauAs: "confirmé",
      mere: { cle: "dhh-spa", pays: "IT" },
    });
  });

  it("writes ONATi with the country of France and the nature of its parent, and the Latvian institute and Red.es by their words", () => {
    expect(societes.societes["onati-sas"]).toMatchObject({ pays: "FR", mere: "opt-polynesie-francaise" });
    expect(societes.societes["onati-sas"]?.note).toContain("un établissement public d'outre-mer.");
    expect(societes.societes["onati-sas"]?.note).toContain("collectivité d'outre-mer de la République française");
    // No precedent for a collectivity outside the Union: the search is said, and « FR » is said to be a choice.
    for (const cle of ["onati-sas", "opt-polynesie-francaise"]) {
      expect(societes.societes[cle]?.note, cle).toContain(
        "Aucun précédent dans les référentiels pour une collectivité d'outre-mer hors de l'Union",
      );
      expect(societes.societes[cle]?.note, cle).toContain("c'est le choix de cette table");
    }
    expect(societes.societes["canal-plus-telecom-sas"]?.pays).toBe("FR");
    expect(societes.societes["srr-scs"]?.pays).toBe("FR");
    expect(societes.societes["opt-polynesie-francaise"]).toMatchObject({ pays: "FR", mere: null });
    expect(societes.societes["opt-polynesie-francaise"]?.sources_mere[0]?.titre).toContain("près de trois ans");
    expect(tableAs.as["9471"]).toMatchObject({ societe: "onati-sas", titulaire_registre: "ONATI" });
    expect(tableAs.as["9471"]?.sources[0]?.url).toBe("https://iptoasn.com/data/ip2asn-combined.tsv.gz");
    expect(societes.societes["lumii"]?.sources[1]?.titre).toContain("Cert.lv, SigmaNet");
    expect(societes.societes["red-es"]?.sources[2]?.url).toBe("https://www.boe.es/eli/es/rd/2002/02/08/164/con");
  });

  it("writes a valid SIREN, and a LEI only when it is valid", () => {
    for (const siren of [
      "413567132",
      "409462173",
      "423856343",
      "342493822",
      "317288389",
      "351555792",
      "393551007",
      "411678972",
      "483400628",
      "444110936",
      "399140193",
      "445136674",
      "102335361",
      "343059564",
      "388543126",
      "882210040",
    ])
      expect(sirenValide(siren), siren).toBe(true);
    for (const [cle, lei] of [
      ["zayo-infrastructure-france-sa", "6488OD9K7260RS0NU826"],
      ["one-hungary-ltd", "213800AFHNAGNQ8LAZ61"],
      ["plus-hosting-grupa-doo", "74780000Q0ZHIH8HTU40"],
      ["seeweb-srl", "8156006FAE497E75B181"],
      ["canal-plus-telecom-sas", "549300VEPON2LO0AKS81"],
      ["kyberio-gmbh", "391200KJQK4OCBAU6K78"],
      ["ceske-radiokomunikace-as", "31570010000000045200"],
      ["communications-investments-holdings-sro", "315700IN8PD2O9WEAD25"],
      ["aruba-spa", "81560069E326FF3BE121"],
      ["oracle-corporation", "1Z4GXXU7ZHVWFCD8TV52"],
      ["fortinet-inc", "549300O0QJWDBAS0QX03"],
      ["dinahosting-sl", "9598008X7ADZ8YGNFL08"],
      ["blue-sas", "969500R4XI7TZACPRO07"],
      ["lumen-technologies-inc", "8M3THTGWLTYZVE6BBY25"],
    ] as const)
      expect(societes.societes[cle]?.lei, cle).toBe(lei);
    // A company that GLEIF does not know (or only with a lapsed LEI) has none: N-able, IBM Cloud, Glesys, the others.
    for (const cle of [
      "n-able-inc",
      "n-able-technologies-inc",
      "ibm-cloud",
      "glesys-sweden-ab",
      "iron-mountain-data-center",
      "telia-company-ab",
      "swisscom-ag",
    ])
      expect(societes.societes[cle]?.lei, cle).toBeUndefined();
  });

  it("changes no company of the earlier versions, and reuses the keys that were there", () => {
    expect(aLaPlaceDe(nouvellesV0_8, Object.keys(societes.societes))).toEqual(nouvellesV0_8);
    expect(aLaPlaceDe(nouvellesV0_9, Object.keys(societes.societes))).toEqual(nouvellesV0_9);
    expect(aLaPlaceDe(nouvellesV0_10, Object.keys(societes.societes))).toEqual(nouvellesV0_10);
    for (const cle of ["renater", "vercara-llc", "combell-nv", "mimecast-services-limited", "dhh-spa", "orange"])
      expect(nouvellesV0_11).not.toContain(cle);
    // Written by version 0.14, then by version 0.23 under the name of the accounts: the head of team.blue.
    expect(societes.societes["combell-nv"]?.mere).toBe("team-blue-equityco-sarl");
    // Written by version 0.13.
    expect(societes.societes["mimecast-services-limited"]?.mere).toBe("mimecast-uk-limited");
    expect(societes.societes["vercara-llc"]?.mere).toBe("digicert-inc");
    // Written by version 0.15: DHH, a top on its communiqué of 10/04/2026.
    expect(societes.societes["dhh-spa"]?.mere).toBeNull();
    expect(societes.societes["renater"]?.mere).toBeNull();
    expect(cles("gandi")).toEqual([
      "total-webhosting-solutions-bv",
      "your-world-finco-ii-bv",
      "your-world-finco-i-bv",
      "strikwerda-investments-bv",
    ]);
  });
});

describe("the AS table, version 0.9", () => {
  const brut = readFileSync("referentiels/as-societes.json", "utf8");

  it("adds 46 lines after the 175, one of them gone since, by ascending number, each linked to a company that exists", () => {
    expect(Object.keys(tableAs.as)).toHaveLength(nombreDeReseaux());
    const dansLOrdreDuFichier = [...brut.matchAll(/^ {4}"(\d+)": \{/gm)].map((m) => m[1]);
    expect(dansLOrdreDuFichier).toHaveLength(nombreDeReseaux());
    expect(aLaPlaceDe(asV0_11, dansLOrdreDuFichier)).toEqual(asV0_11);
    expect(aLaPlaceDe(asV0_13, dansLOrdreDuFichier)).toEqual(asV0_13);
    expect(aLaPlaceDe(asV0_17, dansLOrdreDuFichier)).toEqual(asV0_17);
    expect(aLaPlaceDe(asV0_18, dansLOrdreDuFichier)).toEqual(asV0_18);
    expect(aLaPlaceDe(asV0_20, dansLOrdreDuFichier)).toEqual(asV0_20);
    for (const n of asV0_11) expect(societes.societes[tableAs.as[n]?.societe ?? ""], n).toBeDefined();
    expect(validerReferentiels(cdn, tableAs, societes)).toEqual([]);
  });

  it("links each AS to the company that runs the network, with the exact name of the registry", () => {
    const attendu: Record<string, [string, string]> = {
      "766": ["red-es", "Entidad Publica Empresarial Red.es"],
      "1759": ["telia-finland-oyj", "Telia Finland Oyj"],
      "2187": ["renater", "Renater"],
      "2263": ["renater", "Renater"],
      "2450": ["renater", "Renater"],
      "3303": ["swisscom-schweiz-ag", "Swisscom (Schweiz) AG"],
      "3356": ["level-3-parent-llc", "Level 3 Parent, LLC"],
      "4713": ["ntt-docomo-business-inc", "NTT DOCOMO BUSINESS,Inc."],
      "5538": ["lumii", "Institute of Mathematics and Computer Science of University of Latvia"],
      "7393": ["cybercon-inc", "CYBERCON, INC."],
      "7643": ["vnpt", "Vietnam Posts and Telecommunications (VNPT)"],
      "8218": ["zayo-infrastructure-france-sa", "Zayo Infrastructure France SA"],
      "8953": ["orange-romania-sa", "Orange Romania S.A."],
      "9036": ["neuronnexion-scop", "Neuronnexion SCOP"],
      "9050": ["orange-romania-sa", "Orange Romania S.A."],
      "9180": ["alienor-net-sarl", "Alienor.net SARL"],
      "9471": ["onati-sas", "ONATI"],
      "12025": ["iron-mountain-data-center", "Iron Mountain Data Center"],
      "12301": ["one-hungary-ltd", "One Hungary Ltd."],
      "12417": ["plus-hosting-grupa-doo", "Plus Hosting Grupa d.o.o."],
      "12637": ["seeweb-srl", "SEEWEB s.r.l."],
      "16633": ["n-able-technologies-inc", "N-able Technologies, Inc."],
      "19905": ["netscout-systems-inc", "Arbor Cloud"],
      "21351": ["canal-plus-telecom-sas", "Canal + Telecom SAS"],
      "22808": ["lion-resources-inc", "LION RESOURCES, INC."],
      "24679": ["kyberio-gmbh", "kyberio GmbH"],
      "25234": ["active-24-sro", "ACTIVE 24, s.r.o."],
      "25248": ["ceske-radiokomunikace-as", "RADIOKOMUNIKACE a.s."],
      "29550": ["team-blue-carrier-limited", "Team Blue Carrier Limited"],
      "29605": ["apx-integration-sas", "APX Integration SASU"],
      "30475": ["handy-networks-llc", "Handy Networks, LLC"],
      "31034": ["aruba-spa", "Aruba S.p.A."],
      "31898": ["oracle-corporation", "Oracle Corporation"],
      "33763": ["paratus-telecommunications-limited", "Paratus Telecommunications Limited"],
      "34306": ["srr-scs", "SOCIETE REUNIONNAISE DU RADIOTELEPHONE SCS"],
      "34762": ["combell-nv", "Combell NV"],
      "34949": ["idline-sas", "IDLINE SAS"],
      "36351": ["ibm-cloud", "IBM Cloud"],
      "38505": ["pt-graha-multimedia-nusantara", "PT Graha Multimedia Nusantara"],
      "40934": ["fortinet-inc", "Fortinet Inc."],
      "42427": ["mimecast-services-limited", "Mimecast Services Limited"],
      "42612": ["dinahosting-sl", "DinaHosting S.L."],
      "42708": ["glesys-sweden-ab", "Glesys Sweden AB"],
      "42845": ["blue-sas", "BLUE SAS"],
      "42929": ["artefact-sarl", "Artefact SARL"],
    };
    expect(Object.keys(attendu).sort()).toEqual([...asV0_11].sort());
    for (const [n, [cle, titulaire]] of Object.entries(attendu))
      expect(tableAs.as[n], n).toMatchObject({ societe: cle, titulaire_registre: titulaire });
    // The Sirene reading of Renater (19/11/2026) cites the address of the API that was read, not the page of the directory.
    for (const n of ["2187", "2263", "2450"]) {
      const sirene = tableAs.as[n]?.sources.find((s) => s.titre.startsWith("Sirene"));
      expect(sirene?.url, n).toBe("https://recherche-entreprises.api.gouv.fr/search?q=180089476");
      expect(
        tableAs.as[n]?.sources.some((s) => /annuaire-entreprises/.test(s.url)),
        n,
      ).toBe(false);
    }
    // The five AS that go to a company already there: the three of Renater, Combell and Mimecast keep their keys. The
    // AS19905, Vercara's until the sale of its service, goes to the buyer, as the buyer's report says (0.15).
    for (const n of ["2187", "2263", "2450"]) expect(tableAs.as[n]?.societe, n).toBe("renater");
    expect(tableAs.as["19905"]?.societe).toBe("netscout-systems-inc");
    expect(noteAs("19905")).toContain("L'ancien titulaire était Vercara, LLC, filiale de DigiCert");
    expect(tableAs.as["34762"]?.societe).toBe("combell-nv");
    expect(tableAs.as["42427"]?.societe).toBe("mimecast-services-limited");
    // Two AS of Orange Romania, one company.
    expect(tableAs.as["8953"]?.societe).toBe(tableAs.as["9050"]?.societe);
  });

  it("dates its sources on 04/12/2026 (the Sirene reading of Renater is the one of 19/11/2026, those of version 0.23 aside) and names no person", () => {
    for (const n of asV0_11) {
      expect(tableAs.as[n]?.sources.length, n).toBeGreaterThan(0);
      // Only the AS19905, whose holder changed, keeps no source of version 0.11.
      if (n !== "19905") expect(sansV0_23(n).length, n).toBeGreaterThan(0);
      for (const s of sansV0_23(n))
        expect(s.lu_le, n).toBe(s.url.endsWith("q=180089476") ? "2026-11-19" : "2026-12-04");
    }
    const textes = JSON.stringify(asV0_11.map((n) => tableAs.as[n]));
    expect(textes).not.toMatch(/président|directeur général|\bPDG\b|Monsieur|Madame/i);
    expect(motifsPersonnels(textes)).toEqual([]);
  });

  it("cites the RIPE's RDAP (one call per AS) for the AS of the RIPE and IPtoASN, no RDAP at all, for the fourteen others; the AS19905 rests on its new holder's report", () => {
    const horsRipe = [
      "3356",
      "4713",
      "7393",
      "7643",
      "9471",
      "12025",
      "16633",
      "22808",
      "30475",
      "31898",
      "33763",
      "36351",
      "38505",
      "40934",
    ];
    for (const n of horsRipe) {
      const [premiere] = tableAs.as[n]?.sources ?? [];
      expect(premiere?.url, n).toBe("https://iptoasn.com/data/ip2asn-combined.tsv.gz");
      expect(premiere?.titre, n).toContain(`IPtoASN (fiche 18, copie du 20/11/2026) : AS${n} «`);
    }
    expect(tableAs.as["19905"]?.sources.map((s) => s.url)).toEqual([
      "https://www.sec.gov/Archives/edgar/data/1078075/000107807526000157/ntct-20260930.htm",
    ]);
    const duRipe = asV0_11.filter((x) => !horsRipe.includes(x) && x !== "19905");
    for (const n of duRipe) {
      const [premiere] = tableAs.as[n]?.sources ?? [];
      expect(premiere?.url, n).toBe(`https://rdap.db.ripe.net/autnum/${n}`);
    }
    expect(duRipe).toHaveLength(30);
    const adresses = asV0_11.flatMap((n) => (tableAs.as[n]?.sources ?? []).map((s) => s.url));
    expect(adresses.filter((a) => /rdap\.(arin|afrinic|apnic|lacnic)\.net|\/entity\//.test(a))).toEqual([]);
    const societesAdresses = nouvellesV0_11.flatMap((cle) => sourcesDe(cle).map((x) => x.url));
    expect(societesAdresses.filter((a) => /rdap\.db\.ripe\.net\/entity\//.test(a))).toEqual([]);
  });

  it("keeps the levels honest: one producer for the AS held on the RIPE, IPtoASN or the company alone, two otherwise (ten of them since)", () => {
    for (const n of [3356, 7393, 7643, 12025, 19905, 22808, 30475, 33763, 36351, 38505, 42708])
      expect(chaineDepuisAs(n, tableAs, societes).niveauAs, String(n)).toBe("probable");
    for (const n of [
      1759, 2187, 2263, 2450, 5538, 8218, 9036, 9180, 9471, 12301, 12417, 12637, 21351, 24679, 25248, 29605, 31034,
      34306, 34762, 34949, 42427, 42612, 42845, 42929, 766, 3303, 4713, 8953, 9050, 16633, 25234, 29550, 31898, 40934,
    ])
      expect(chaineDepuisAs(n, tableAs, societes).niveauAs, String(n)).toBe("confirmé");
  });

  it("says, for each AS, which hosts or which range were seen, and the AS names the holder or the network, not the service", () => {
    for (const n of asV0_11)
      expect(noteAs(n), n).toMatch(/[Hh]ôtes? vus? dans les données|Plage vue dans les données|date d'enregistrement/);
    for (const n of ["3356", "7393", "7643", "12025", "30475", "33763", "36351", "38505"])
      expect(noteAs(n), n).toContain("pas qui édite le service");
    expect(noteAs("16633")).toContain(PAS_LE_SERVICE);
    expect(noteAs("42708")).toContain("« Glesys AB »");
    expect(noteAs("25248")).toContain("omet « České »");
    expect(noteAs("9180")).toContain("Le Bouscat");
    expect(noteAs("21351")).toContain("Guadeloupe");
  });

  it("changes no earlier line of the table", () => {
    for (const [n, cle] of [
      ["209453", "gandi"],
      ["1307", "renater"],
      ["12008", "vercara-llc"],
      ["8560", "ionos-se"],
      ["20940", "akamai-international-bv"],
      ["13335", "cloudflare-inc"],
      ["174", "cogent-communications-llc"],
      ["6821", "makedonski-telekom-ad-skopje"],
      ["42", "woodynet-inc"],
      ["328411", "gulfsat-madagascar"],
    ] as const)
      expect(tableAs.as[n]?.societe, n).toBe(cle);
    expect(Object.keys(tableAs.as)).toHaveLength(nombreDeReseaux());
  });

  it("is described in the registry of the sources before being used: the cards 39, 58, 69 and 70, and the deviations said as they were", () => {
    const registre = readFileSync("docs/sources.md", "utf8");
    expect(registre).toContain("**Lecture du 04/12/2026 (référentiels 0.11)**");
    expect(registre).toContain("**Écarts, référentiels 0.11**");
    expect(registre).toContain("**Lecture, référentiels 0.11**");
    expect(registre).toContain("**Pages non lues, référentiels 0.11**");
    expect(registre).toContain("**Les liens qui ne s'écrivent pas, référentiels 0.11**");
    expect(registre).toContain("**Les États actionnaires**");
    expect(registre).toContain("sans relire le `robots.txt` du chemin final");
    expect(registre).toContain("quatre requêtes faites **avant** que la fiche 70 couvre cette lecture");
    expect(registre).toContain("`Crawl-delay: 10` pour `*`");
    expect(registre).toContain("QualifiedBot");
    expect(registre).toContain("lecture corrigée ici");
    expect(registre).toContain("comme pour les référentiels 0.9 et 0.10");
    expect(registre).toContain("**Usage, référentiels 0.11**");
    // The rules of the versions 0.10 and 0.11.
    expect(registre).toContain("**Règle du 04/12/2026 (relecture des référentiels 0.10 et 0.11)**");
    expect(registre).toContain("**Seul un producteur sans lien avec la société**");
    expect(registre).toContain(
      "tout nouveau fichier de `sec.gov` se lit avec l'adresse `contact@sovermap.com` dans l'agent utilisateur",
    );
    expect(registre).toContain("**changement d'hôte**");
    expect(registre).toContain("sans actionnaire majoritaire");
    expect(registre).toContain("SRR vers SFR est donc écrit « probable »");
    for (const hote of hotesNonCitesV0_11.concat([
      "report.swisscom.ch",
      "www.teliacompany.com",
      "group.ntt",
      "groupe.opt.pf",
      "bet.hu",
      "www.boe.es",
      "1111systems.com",
      "www.red.es",
      "www.lu.lv",
      "www.sfr.re",
    ]))
      expect(registre, hote).toContain(hote);
  });
});

// Version 0.12 (04/12/2026): the project's decision, the 33 links of 0.7 and 0.8 that counted GLEIF as a second producer are aligned.
// A relation or an exception of GLEIF is the entity's own declaration, or the accounts of its group: never a second producer.
const alignesGleif = [
  // Twelve links, each to its parent.
  "imperva-inc",
  "ovh-sas",
  "sfr",
  "orange-business-services",
  "cegedim-cloud",
  "cegedim",
  "outscale",
  "dassault-systemes",
  "iliad-holding",
  "bouygues-telecom",
  "ionos-se",
  "google-llc",
  // Twenty tops.
  "cloudflare-inc",
  "thales",
  "f5-inc",
  "ovh-groupe",
  "orange",
  "fcb",
  "worldline",
  "nameshield",
  "next-alt",
  "groupe-industriel-marcel-dassault",
  "amazon-com-inc",
  "maya",
  "bouygues",
  "microsoft-corporation",
  "united-internet",
  "host-developpement",
  "strikwerda-investments-bv",
  "antin-elephant-bidco-bv",
  "oditop",
];
const estGleif = (x: { url: string }) => /(^|\.)gleif\.org$/.test(new URL(x.url).hostname);
const hotesDuLien = (s: Societe) => new Set(s.sources_mere.map((x) => new URL(x.url).hostname.replace(/^www\./, "")));

describe("the companies' referential, version 0.12: GLEIF is never the second producer of a link", () => {
  it("has no link that counts a source of GLEIF together with another producer; Radware, once the exception, is a top since 0.14", () => {
    const avecUnAutre = Object.entries(societes.societes).filter(
      ([, s]) => s.sources_mere.some(estGleif) && hotesDuLien(s).size >= 2,
    );
    // Some links add to the declaration made to GLEIF a filing at the INPI (0.23), or a page of the company (0.24): the
    // company speaks twice, one producer.
    expect(Object.fromEntries(avecUnAutre.map(([cle, s]) => [cle, [...hotesDuLien(s)].sort()]))).toEqual({
      "clever-age": ["api.gleif.org", "data.inpi.fr"],
      bbqasf: ["api.gleif.org", "data.inpi.fr"],
      "evolem-plateforme-ii": ["api.gleif.org", "data.inpi.fr"],
      "monaco-telecom": ["api.gleif.org", "monaco-telecom.mc"],
      "retelit-digital-services-spa": ["api.gleif.org", "retelit.it"],
      "sinal-as": ["api.gleif.org", "sinal.dk"],
    });
    for (const [cle, s] of avecUnAutre) {
      expect(niveauSources(s.sources_mere), cle).toBe("probable");
    }
    const fautives = Object.entries(societes.societes)
      .filter(([, s]) => s.sources_mere.some(estGleif) && new Set(s.sources_mere.map((x) => x.producteur)).size >= 2)
      .map(([cle]) => cle);
    expect(fautives).toEqual([]);
    // Radware (0.14): the annual report of 2025 says that nobody owns or controls it, and wins over the exception
    // « NO_LEI » of GLEIF, both being the company's own declarations: a top, « probable », on one producer.
    const radware = societes.societes["radware-ltd"];
    expect(radware?.mere).toBeNull();
    expect(radware?.note).toContain("NO_LEI");
    expect(radware?.note).not.toContain("se contredisent");
    expect(radware?.sources_mere.some(estGleif)).toBe(false);
    expect(hotesDuLien(radware as Societe)).toEqual(new Set(["sec.gov"]));
    expect(chaineDepuisSociete("radware-ltd", societes)).toMatchObject({
      mere: { cle: "radware-ltd", pays: "IL" },
      niveau: "probable",
    });
  });

  it("aligns thirty-one links and tops: one producer, « probable », GLEIF kept in the note with its status", () => {
    expect(alignesGleif).toHaveLength(31);
    expect(new Set(alignesGleif).size).toBe(31);
    // 0.13: an authority's decision, outside the group, now confirms three of them; GLEIF still counts for nothing.
    const confirmesDepuis = ["sfr", "google-llc", "orange"];
    // 0.23: the documents of two entries say the same thing twice, on two hosts, for one producer.
    const deuxHotes = ["nameshield", "strikwerda-investments-bv"];
    for (const cle of alignesGleif) {
      const s = societes.societes[cle];
      expect(s, cle).toBeDefined();
      if (s === undefined) continue;
      expect(s.sources_mere.some(estGleif), cle).toBe(false);
      const confirme = confirmesDepuis.includes(cle);
      // Orange has two sources outside the group: the Autorité and the Arcep.
      expect(hotesDuLien(s).size, cle).toBe(cle === "orange" ? 3 : confirme || deuxHotes.includes(cle) ? 2 : 1);
      expect(new Set(s.sources_mere.map((x) => x.producteur)).size, cle).toBe(cle === "orange" ? 3 : confirme ? 2 : 1);
      expect(niveauSources(s.sources_mere), cle).toBe(confirme ? "confirmé" : "probable");
      if (confirme) expect(s.note, cle).toMatch(/Depuis le 08\/12\/2026, (le lien|lien|le sommet) (est )?« confirmé »/);
      const note = s.note ?? "";
      // Nameshield left its top for a link to LADN (0.23): its note was written again, and tells what it was before.
      if (cle === "nameshield") {
        expect(s.mere, cle).toBe("ladn");
        expect(note, cle).toMatch(/^Lien « probable » : un seul producteur, le groupe et son fonds de dotation\./);
        expect(note, cle).toContain("Jusqu'au 23/12/2026, Nameshield était écrite au sommet de sa chaîne");
        expect(s.sources.length, cle).toBeGreaterThan(0);
        continue;
      }
      expect(note, cle).toMatch(
        /Le (lien|sommet) est « probable » : la déclaration du groupe compte pour un seul producteur \(fiche 31\)\.|GLEIF n'est pas compté pour le (lien|sommet) : il redit la déclaration du groupe \(fiche 31\)\./,
      );
      expect(note, cle).toContain("GLEIF, lu le ");
      expect(note, cle).toMatch(/n'est pas un second producteur du (lien|sommet)/);
      // The status of the relation is said (a link), or the exception itself (a top, or the parent of its companies).
      if (confirme) expect(note, cle).not.toMatch(/(lien|sommet) est « probable »/);
      if (s.mere === null) {
        if (!confirme) expect(note, cle).toContain("Le sommet est « probable »");
        expect(note, cle).toMatch(/exception|parent ultime/);
      } else {
        if (!confirme) expect(note, cle).toContain("Le lien est « probable »");
        expect(note, cle).toMatch(/« (FULLY_CORROBORATED|ENTITY_SUPPLIED_ONLY|PARTIALLY_CORROBORATED) »/);
      }
      // The seat and the identity keep their own sources (GLEIF may stay there: a register of identity).
      expect(s.sources.length, cle).toBeGreaterThan(0);
    }
  });

  it("moves the second source of Antin Elephant Bidco B.V. (a law firm) and of Oditop (its shareholder) to the note, with its address", () => {
    const antin = societes.societes["antin-elephant-bidco-bv"];
    expect([...hotesDuLien(antin as Societe)]).toEqual(["antin-ip.com"]);
    expect(antin?.note).toContain("cliffordchance.com");
    expect(antin?.note).toContain("un conseil n'est ni un registre de détention");
    const oditop = societes.societes["oditop"];
    expect([...hotesDuLien(oditop as Societe)]).toEqual(["odigo.com"]);
    expect(oditop?.note).toContain("seven2.eu");
    expect(oditop?.note).toContain("un seul groupe");
  });

  it("lowers the published level of the chains that rested on them, and only the level", () => {
    // The chain of Outscale up to GIMD, of Cloud Temple up to its family, of Bouygues Telecom: same companies, « probable ».
    expect(chaineDepuisSociete("outscale", societes)).toMatchObject({
      mere: { cle: "groupe-industriel-marcel-dassault", pays: "FR" },
      niveau: "probable",
      niveauSociete: "confirmé",
    });
    expect(chaineDepuisSociete("ovh-sas", societes)).toMatchObject({ mere: { cle: "ovh-groupe" }, niveau: "probable" });
    expect(chaineDepuisSociete("google-llc", societes)).toMatchObject({
      mere: { cle: "alphabet-inc" },
      niveau: "probable",
    });
    // The identity and the seat keep their two producers (Sirene or a register, GLEIF, the company's own page).
    expect(chaineDepuisSociete("ovh-sas", societes).niveauSociete).toBe("confirmé");
  });

  it("is said by the method, the plan and the registry: the 33 become 0, the project's decision of 04/12/2026", () => {
    const methode = readFileSync("docs/methode.md", "utf8");
    expect(methode).toContain("17. **Les référentiels 0.12**");
    // The points follow one another, each after the whole block of the one before (the sub-lines of the point 16 first).
    const rang = (debut: string) => methode.indexOf(debut);
    expect(rang("16. **Les référentiels 0.11 et 0.9**")).toBeLessThan(
      rang("    **Règles** : (1) une présidence ou une gérance"),
    );
    expect(rang("    **Règles** : (1) une présidence ou une gérance")).toBeLessThan(
      rang("17. **Les référentiels 0.12**"),
    );
    expect(rang("17. **Les référentiels 0.12**")).toBeLessThan(rang("18. **Cogent, la version 0.12 encore**"));
    expect(rang("18. **Cogent, la version 0.12 encore**")).toBeLessThan(rang("## 10. Ce que la méthode ne dit pas"));
    expect(methode).toContain("**Le lien d'AS174 vers Holdings est écrit, « probable »**");
    expect(methode).toContain("Holdings s'écrit « maison mère non trouvée au 04/12/2026 »");
    expect(readFileSync("docs/sources.md", "utf8")).toContain("**Lecture de Cogent, tour suivant**");
    expect(readFileSync("docs/sources.md", "utf8")).toContain(
      "`Sovermap-bot/0.1.0 (+https://sovermap.com/methode; contact@sovermap.com)`",
    );
    expect(readFileSync("docs/sources.md", "utf8")).toContain(
      "**l'écart du flux `/cgi-bin/browse-edgar` des référentiels 0.9 reste dit**",
    );
    expect(methode).toContain("**jamais un second producteur**");
    expect(methode).toContain("Le nombre de liens qui comptent GLEIF comme second producteur passe de 33 à 0.");
    // Method 0.5 (08/12/2026): one source from outside the group, the second may be the company.
    expect(methode).toContain("dont au moins une ne vient pas du groupe");
    expect(methode).toContain("22. **La méthode 0.5**");
    expect(methode).toContain("GLEIF et le rapport annuel du groupe sont un seul producteur");
    expect(methode).not.toContain("est donc confirmé par un rapport annuel ou un registre");
    expect(methode).not.toContain("GLEIF et un registre officiel, ou un rapport annuel, doivent concorder");
    expect(methode).not.toContain("veut la règle partout");
    const registre = readFileSync("docs/sources.md", "utf8");
    expect(registre).toContain("**Aligné le 04/12/2026 par décision du projet**");
    expect(registre).toContain("elle n'est jamais elle-même le second producteur d'un lien");
    expect(registre).not.toContain("veut la règle partout");
  });

  it("lifts the reserve of the card 67 on the licence read at data.gouv.fr, and leaves Ubisoft's document to be read by hand", () => {
    const registre = readFileSync("docs/sources.md", "utf8");
    const fiche67 = registre.slice(registre.indexOf("### 67. "), registre.indexOf("### 68. "));
    expect(fiche67).toContain(
      "**Licence ou conditions, lues le 04/12/2026 au soir** (la réserve de la fiche est levée)",
    );
    expect(fiche67).toContain("**INFO-FINANCIERE**");
    expect(fiche67).toContain("« Licence Ouverte / Open Licence » (identifiant `fr-lo`");
    expect(fiche67).toContain("**Décision : la licence couvre les fichiers du dossier `OPENDATA/AMF/`**");
    expect(fiche67).toContain("**Décision : retenue, sans réserve**");
    expect(fiche67).toContain(
      "mentionner la paternité de l’«Information» : sa source (a minima le nom du « Concédant »)",
    );
    expect(fiche67).toContain("**la page Données ne l'affiche pas encore**");
    expect(fiche67).toContain("**Le document n'est pas diffusé par la DILA**");
    expect(fiche67).toContain("**jamais un nom de personne**");
    expect(fiche67).not.toContain("retenue sous réserve de la lecture de la licence");
    expect(fiche67).not.toContain("aucun index du dossier n'a été parcouru");
    // The row of the table says it too.
    expect(registre).toContain(
      "| Licence Ouverte (jeu « INFO-FINANCIERE » de data.gouv.fr, lue le 04/12/2026) : paternité à mentionner |",
    );
    // Ubisoft: no link written, the search said in the note of i3D.net.
    const i3d = societes.societes["i3d-net-bv"] as AvecRecherche | undefined;
    expect(i3d).toMatchObject({ mere: MERE_INCONNUE, sources_mere: [] });
    expect(i3d?.note).toContain("n'y est pas (aucun fichier de plus de 1,2 Mo");
    expect(Object.keys(societes.societes).filter((cle) => /ubisoft/.test(cle))).toEqual([]);
    expect(JSON.stringify(societes.societes)).not.toContain("echanges.dila.gouv.fr/OPENDATA/AMF/ACT/2026");
    const methode = readFileSync("docs/methode.md", "utf8");
    expect(methode).toContain("19. **La licence du dossier de l'AMF et Ubisoft**");
  });

  it("decides RouteViews on the registry first: its conditions are read, kept for control only, nothing downloaded or cited", () => {
    const registre = readFileSync("docs/sources.md", "utf8");
    const fiche26 = registre.slice(registre.indexOf("### 26. "), registre.indexOf("### 27. "));
    expect(fiche26).toContain(
      "**Décision du 04/12/2026 (conditions lues) : retenue en contrôle seulement, accès automatique fermé**",
    );
    expect(fiche26).toContain("« Commercial Terms of Use for RouteViews BGP Data Services »");
    expect(fiche26).toContain(
      "« Use of the data created and owned by RouteViews (“RouteViews Data”) is licensed under a Creative Commons Attribution 4.0 International License ( CC BY 4.0 ). »",
    );
    expect(fiche26).toContain(
      "« Include the RouteViews logo on the product, website, published customer reports, etc. »",
    );
    expect(fiche26).toContain("**ni signature, ni compte, ni paiement**");
    expect(fiche26).toContain("**Décision : retenue en contrôle seulement.**");
    expect(fiche26).toContain("**Rien n'est téléchargé, aucun code ni aucune donnée ne change**");
    expect(fiche26).toContain("`Disallow: /`");
    expect(registre).toContain("RouteViews : **contrôle seulement** (04/12/2026)");
    // No source of the referentials, no line of the AS table cites RouteViews: nothing was read.
    expect(JSON.stringify([societes, tableAs])).not.toMatch(/routeviews/i);
  });
});

describe("the companies' referential, version 0.13 (method 0.5)", () => {
  it("names the new companies with a source, and dates the parents not found on 08/12/2026", () => {
    for (const cle of nouvellesV0_13) expect(societes.societes[cle]?.sources.length, cle).toBeGreaterThan(0);
    for (const cle of ["g-core-labs-sa", "zoho-corporation-bv", "contabo-gmbh", "ip-max"]) {
      const s = societes.societes[cle] as AvecRecherche | undefined;
      expect(s, cle).toMatchObject({ mere: MERE_INCONNUE, mere_cherchee_le: "2026-12-08", sources_mere: [] });
      expect(s?.note, cle).toMatch(/^Maison mère non trouvée au 08\/12\/2026( :|\. Essayé :)/);
    }
    // The two others were found since, in the accounts that the companies file (0.23).
    for (const [cle, mere] of [
      ["websupport-sro", "team-blue-equityco-sarl"],
      ["colt-group-holdings-limited", "shm-lightning-investors-llc"],
    ] as const) {
      const s = societes.societes[cle] as AvecRecherche | undefined;
      expect(s?.mere, cle).toBe(mere);
      expect(s?.mere_cherchee_le, cle).toBeUndefined();
      expect(s?.note, cle).toMatch(/^Lien « probable » : un seul producteur, (la société|le groupe)\. Ses comptes 202/);
    }
    expect(validerReferentiels(cdn, tableAs, societes)).toEqual([]);
  });

  it("takes Celeste from the top of its chain to a fund of the Netherlands, by Star Investissement", () => {
    // Quasar BidCo is the sole shareholder of Star Investissement since July 2026 (0.24).
    expect(cles("celeste")).toEqual(["star-investissement", "quasar-bidco", "dif-value-add-iv"]);
    expect(societes.societes["celeste"]?.controle).toBeUndefined();
    // The company's release names neither Star Investissement nor the fund: the Autorité's decision stands alone.
    expect(niveauSources(societes.societes["star-investissement"]?.sources_mere ?? [])).toBe("probable");
    expect(societes.societes["star-investissement"]?.note).toContain("celeste.fr/cvc-dif-actionnaire-majoritaire");
    expect(chaineDepuisSociete("celeste", societes)).toMatchObject({
      mere: { cle: "dif-value-add-iv", pays: "NL" },
      categorie: "UE hors France",
      niveau: "probable",
    });
  });

  it("confirms a link or a top only with two sources, one of them outside the group", () => {
    for (const cle of ["orange", "sfr", "srr-scs", "google-llc", "ipcom"])
      expect(niveauSources(societes.societes[cle]?.sources_mere ?? []), cle).toBe("confirmé");
    // ONATi stays « probable »: the group's own report is more than two years old, and never confirms (card 58).
    expect(niveauSources(societes.societes["onati-sas"]?.sources_mere ?? [])).toBe("probable");
  });

  it("writes DataCamp, Mimecast up to Jersey, in Europe outside the EU, and COLT up to the United States (0.23)", () => {
    expect(cles("datacamp-limited")).toEqual(["overkill-alpha-sro"]);
    expect(chaineDepuisSociete("datacamp-limited", societes).niveau).toBe("probable");
    // COLT: the group's documents disagree on its head; its accounts of 2025, audited and recent, win over the page (0.23).
    expect(cles("colt-technology-services-group-limited")).toEqual([
      "colt-group-holdings-limited",
      "shm-lightning-investors-llc",
    ]);
    expect(chaineDepuisSociete("colt-technology-services-group-limited", societes)).toMatchObject({
      mere: { cle: "shm-lightning-investors-llc", pays: "US" },
      categorie: "hors d'Europe",
      niveau: "probable",
    });
    expect(societes.societes["colt-group-holdings-limited"]?.note).toContain(
      "dit au contraire que Colt Group Holdings Limited est au sommet : les comptes certifiés et récents l'emportent",
    );
    expect(societes.societes["shm-lightning-investors-llc"]).toMatchObject({ pays: "US", mere: null });
    expect(cles("mimecast-services-limited")).toEqual(["mimecast-uk-limited", "mimecast-holding-company-limited"]);
    expect(chaineDepuisSociete("mimecast-services-limited", societes)).toMatchObject({
      categorie: "Europe hors UE",
      niveau: "probable",
    });
    expect(siegeRetenu("GB", "JE")).toEqual({ pays: "JE", categorie: "Europe hors UE" });
    const sommet = societes.societes["mimecast-holding-company-limited"];
    expect(sommet).toMatchObject({ pays: "JE", mere: null });
    // The company's own page is quoted in the note, never counted as a second producer.
    expect(sommet?.note).toContain("https://www.mimecast.com/company/faqs/");
    expect(sommet?.sources_mere.map((x) => new URL(x.url).hostname)).toEqual([
      "find-and-update.company-information.service.gov.uk",
    ]);
  });

  it("links seven more networks by the registry and a second source, never France-IX", () => {
    const dernieres = Object.keys(tableAs.as).filter((n) => asV0_13.includes(n));
    expect(dernieres).toEqual(asV0_13);
    for (const n of asV0_13) {
      const ligne = tableAs.as[n];
      expect(societes.societes[ligne?.societe ?? ""], n).toBeDefined();
      expect(niveauSources(ligne?.sources ?? []), n).toBe("confirmé");
      expect(JSON.stringify(ligne), n).not.toMatch(/franceix|france-ix|peeringdb/i);
    }
  });

  it("cites the British register of control only by its entries of a legal person, and names no person", () => {
    // Card 37 of the registry, decision of 23/12/2026: an entry of a company, or the statement that there is none, is the
    // declaration of the company itself; an entry of an individual is never a source.
    const registreDeControle = Object.entries(societes.societes).filter(([, s]) =>
      JSON.stringify([s.sources, s.sources_mere]).includes("persons-with-significant-control"),
    );
    // Every company whose entry is cited, with the only company that the entry names.
    const declarees: Record<string, RegExp> = {
      "bc-partners-llp": /BCPL Holdings Limited/,
      "bcpl-holdings-limited": /BCPL Holdings Limited/,
      "whg-hosting-services-ltd": /Hosting Holding Germany Bidco GmbH/,
      "hosting-holding-germany-bidco-gmbh": /Hosting Holding Germany Bidco GmbH/,
      "iomart-cloud-services": /Iomart Group Plc/,
      "sub-6-limited": /Enix Limited/,
    };
    expect(registreDeControle.map(([cle]) => cle).sort()).toEqual(Object.keys(declarees).sort());
    for (const [cle, s] of registreDeControle)
      for (const x of [...s.sources, ...s.sources_mere].filter((y) =>
        y.url.includes("persons-with-significant-control"),
      )) {
        expect(x.producteur, cle).toBe("elle-meme");
        expect(x.titre, cle).toMatch(declarees[cle] ?? /^$/);
        expect(x.titre, cle).not.toMatch(/personnes? physiques?/);
      }
    const textes = JSON.stringify(
      nouvellesV0_13.map((cle) => societes.societes[cle]),
      (cle, v) => (cle === "url" ? undefined : v),
    );
    expect(textes).not.toMatch(/président|directeur général|\bPDG\b|héritier|fondateur/i);
    expect(textes).not.toMatch(/\bM\.\s|\bMme\s|\bMM\.\s|Monsieur|Madame/);
    expect(motifsPersonnels(textes)).toEqual([]);
  });

  it("is described in the registry of the sources: the cards 71 to 76 and the readings of version 0.13", () => {
    const registre = readFileSync("docs/sources.md", "utf8");
    for (const fiche of ["71. Autorité", "72. Arcep", "73. CNIL", "74. Gouvernement", "75. Comité", "76. Listes"])
      expect(registre).toContain(`### ${fiche}`);
    expect(registre).toContain("**Lecture du 08/12/2026 (référentiels 0.13 et table des AS 0.10)**");
    expect(registre).toContain("**Adresses publiées par une société**");
    expect(registre).toContain("**Ce que vaut une entrée de ce registre**");
  });
});

describe("the companies' referential, version 0.14 (the six choices of the project on the parents)", () => {
  /** The tops written by version 0.14: a statement, never a name, and one producer each: « probable ». */
  const sommets: readonly [string, string, string][] = [
    ["etix-everywhere-holding-france", "FR", "ec.europa.eu"],
    ["n-able-inc", "US", "sec.gov"],
    ["koesio-groupe", "FR", "autoritedelaconcurrence.fr"],
    ["proofpoint-inc", "US", "thomabravo.com"],
    ["radware-ltd", "IL", "sec.gov"],
    ["kyberio-gmbh", "DE", "kyberio.com"],
  ];

  it("writes the seven tops with their statement, one producer each, « probable »: six as read on 09/12/2026, team.blue as read since", () => {
    for (const [cle, pays, hote] of sommets) {
      const s = societes.societes[cle];
      expect(s, cle).toMatchObject({ pays, mere: null });
      expect(s?.controle, cle).toBeDefined();
      expect(hotesDuLien(s as Societe), cle).toEqual(new Set([hote]));
      expect(
        s?.sources_mere.every((x) => x.lu_le === "2026-12-09" || x.lu_le === "2026-12-04"),
        cle,
      ).toBe(true);
      expect(niveauSources(s?.sources_mere ?? []), cle).toBe("probable");
      expect(chaineDepuisSociete(cle, societes).niveau, cle).toBe("probable");
      // The phrase of the pages exists in both languages (tests/controles.test.ts checks its form).
      expect(controleSimple(cle, "fr"), cle).not.toBeNull();
      expect(controleSimple(cle, "en"), cle).not.toBeNull();
    }
    // The seventh, team.blue: its head has the name of the accounts of two of its companies since 0.23, « Equityco », and
    // no longer the one of the decision of 2022, « Topco » (SORTIES).
    const teamBlue = societes.societes["team-blue-equityco-sarl"];
    expect(teamBlue).toMatchObject({ pays: "LU", mere: null });
    expect(teamBlue?.controle).toBe(
      "des fonds gérés par Hg (Royaume-Uni), d'après une décision de la Commission européenne de 2022",
    );
    expect(hotesDuLien(teamBlue as Societe)).toEqual(
      new Set(["find-and-update.company-information.service.gov.uk", "registeruz.sk"]),
    );
    expect(teamBlue?.sources_mere.map((x) => x.lu_le)).toEqual(["2026-12-23", "2026-12-23"]);
    expect(niveauSources(teamBlue?.sources_mere ?? [])).toBe("probable");
    expect(chaineDepuisSociete("team-blue-equityco-sarl", societes).niveau).toBe("probable");
    expect(controleSimple("team-blue-equityco-sarl", "fr")).not.toBeNull();
    expect(controleSimple("team-blue-equityco-sarl", "en")).not.toBeNull();
    expect(validerReferentiels(cdn, tableAs, societes)).toEqual([]);
  });

  it("says « selon elle » or « selon la Commission » in the phrases of the pages, never a name of a person", () => {
    for (const cle of [...sommets.map(([c]) => c), "team-blue-equityco-sarl"]) {
      const fr = controleSimple(cle, "fr") ?? "";
      expect(fr, cle).toMatch(/selon|dirigée|Contrôlée par des fonds/);
      expect(motifsPersonnels(`${fr} ${controleSimple(cle, "en") ?? ""}`), cle).toEqual([]);
    }
    expect(controleSimple("proofpoint-inc", "fr")).toContain("Thoma Bravo");
    expect(controleSimple("team-blue-equityco-sarl", "fr")).toContain("Hg, selon la Commission");
    expect(controleSimple("radware-ltd", "fr")).toContain("selon elle");
    expect(controleSimple("kyberio-gmbh", "fr")).toContain("selon elle");
  });

  it("writes a joint control as a top, and the managers of the funds as no link", () => {
    for (const cle of ["etix-everywhere-holding-france", "n-able-inc", "koesio-groupe"])
      expect(societes.societes[cle]?.controle, cle).toMatch(/contrôle (conjoint|commun)/);
    // Nothing is written for the funds, the management firms or the investors that the statements name.
    expect(
      Object.keys(societes.societes).filter((cle) =>
        /infranity|eurazeo|generali|silver-lake|montefiore|thoma-bravo|^hg|hgcapital|sofina|cpp/.test(cle),
      ),
    ).toEqual([]);
    expect(societes.societes["n-able-inc"]?.controle).toContain("59,2 %");
    expect(societes.societes["koesio-groupe"]?.note).toContain("il n'est pas repris");
  });

  it("keeps the documents of more than two years at « probable », and says their age", () => {
    for (const cle of ["etix-everywhere-holding-france", "koesio-groupe"])
      expect(societes.societes[cle]?.sources_mere[0]?.titre, cle).toMatch(/plus de deux ans/);
    // team.blue no longer rests on the decision of 2022, only named in its note, but on accounts of 2024 and 2025 (0.23).
    const teamBlue = societes.societes["team-blue-equityco-sarl"];
    expect(teamBlue?.sources_mere[0]?.titre).toContain("(exercice 2025, page 18)");
    expect(teamBlue?.sources_mere[1]?.titre).toContain("comptes 2024 (page 1)");
    expect(teamBlue?.note).toContain("La décision de la Commission européenne du 29/08/2022 (affaire M.10861,");
  });

  it("leaves noris network at its top, and writes Neuronnexion at the top by its own words, a cooperative of its employees (0.23)", () => {
    expect(societes.societes["noris-network-ag"]).toMatchObject({ mere: null });
    // The legal notices of the company say its form; the public service's page on the cooperatives is in the note only.
    const neuronnexion = societes.societes["neuronnexion-scop"] as AvecRecherche | undefined;
    expect(neuronnexion).toMatchObject({
      mere: null,
      controle: "ses salariés (société coopérative de production)",
    });
    expect(neuronnexion?.mere_cherchee_le).toBeUndefined();
    expect(hotes("neuronnexion-scop", "sources_mere")).toEqual(["www.neuronnexion.coop"]);
    expect(neuronnexion?.sources_mere[0]?.titre).toContain("SARL-SCOP à capital variable");
    expect(niveauSources(neuronnexion?.sources_mere ?? [])).toBe("probable");
    expect(neuronnexion?.note).toContain("https://entreprendre.service-public.gouv.fr/vosdroits/F31328");
  });

  it("writes the note of each top with the other reading, and no person", () => {
    expect(societes.societes["radware-ltd"]?.note).toContain("NO_LEI");
    expect(societes.societes["combell-nv"]?.note).toContain("team.blue EquityCo");
    expect(societes.societes["proofpoint-inc"]?.note).toContain("NON_CONSOLIDATING");
    const textes = JSON.stringify(
      [...nouvellesV0_14, ...resolusV0_14, "proofpoint-inc"].map((cle) => societes.societes[cle]),
      (cle, v) => (cle === "url" ? undefined : v),
    );
    expect(textes).not.toMatch(/président|directeur général|\bPDG\b|héritier|fondateur/i);
    expect(textes).not.toMatch(/\bM\.\s|\bMme\s|\bMM\.\s|Monsieur|Madame/);
    expect(motifsPersonnels(textes)).toEqual([]);
  });

  it("is described in the registry of the sources and in the method (point 24)", () => {
    const registre = readFileSync("docs/sources.md", "utf8");
    expect(registre.match(/\*\*Lecture du 09\/12\/2026 \(référentiels 0\.14/g)?.length).toBeGreaterThanOrEqual(3);
    expect(registre).toContain("**Usage, référentiels 0.14 (09/12/2026)**");
    const methode = readFileSync("docs/methode.md", "utf8");
    expect(methode).toContain("24. **Les référentiels 0.14**");
    expect(methode).toContain("**un contrôle conjoint est un sommet**");
    expect(methode).toContain("**une société de gestion ne consolide pas**");
  });
});

describe("the companies' referential, version 0.15 (three documents set down by hand)", () => {
  it("links Claranet SAS to Claranet Group Limited, and the group to its parents, the ultimate one in Jersey, « probable »", () => {
    expect(societes.societes["claranet-sas"]).toMatchObject({ pays: "FR", mere: "claranet-group-limited" });
    expect(societes.societes["claranet-group-limited"]).toMatchObject({
      pays: "GB",
      mere: "claranet-holdings-limited",
    });
    expect(societes.societes["claranet-holdings-limited"]).toMatchObject({
      pays: "JE",
      mere: "claranet-international-limited",
    });
    const haut = societes.societes["claranet-international-limited"];
    expect(haut).toMatchObject({ pays: "JE", mere: null });
    expect(haut?.controle).toBeDefined();
    // One producer for each link (the accounts of the group, read by hand): « probable » all along the chain.
    for (const cle of [
      "claranet-sas",
      "claranet-group-limited",
      "claranet-holdings-limited",
      "claranet-international-limited",
    ]) {
      const s = societes.societes[cle] as Societe;
      expect(hotesDuLien(s), cle).toEqual(new Set(["find-and-update.company-information.service.gov.uk"]));
      expect(niveauSources(s.sources_mere), cle).toBe("probable");
    }
    expect(chaineDepuisSociete("claranet-sas", societes)).toMatchObject({
      mere: { cle: "claranet-international-limited", pays: "JE" },
      niveau: "probable",
    });
  });

  it("writes DHH at the top on its communiqué of 10/04/2026, and names no person", () => {
    const dhh = societes.societes["dhh-spa"];
    expect(dhh).toMatchObject({ pays: "IT", mere: null });
    expect(hotesDuLien(dhh as Societe)).toEqual(new Set(["emarketstorage.it"]));
    expect(niveauSources(dhh?.sources_mere ?? [])).toBe("probable");
    expect(chaineDepuisSociete("dhh-spa", societes)).toMatchObject({
      mere: { cle: "dhh-spa", pays: "IT" },
      niveau: "probable",
    });
  });

  it("writes Cloud DNS at the top on the Bulgarian register of 10/12/2026, and names no person", () => {
    const cloud = societes.societes["cloud-dns-ltd"];
    expect(cloud).toMatchObject({ pays: "BG", mere: null });
    expect(hotesDuLien(cloud as Societe)).toContain("portal.registryagency.bg");
    expect(niveauSources(cloud?.sources_mere ?? [])).toBe("probable");
    expect(chaineDepuisSociete("cloud-dns-ltd", societes)).toMatchObject({
      mere: { cle: "cloud-dns-ltd", pays: "BG" },
      niveau: "probable",
    });
    // Datacampus: its legal notices say no shareholder, and nothing is written on them; the parent was found by the
    // version 0.21, at the INPI only.
    expect(societes.societes["datacampus-sas"]?.mere).toBe("fortytwo");
    expect(new Set(hotes("datacampus-sas", "sources_mere"))).toEqual(new Set(["data.inpi.fr"]));
    expect(societes.societes["datacampus-sas"]?.note).toContain("ne nomment pas ses actionnaires");
  });

  it("has the register of sources first: a record for the Bulgarian register, and the decision on documents closed to robots", () => {
    const registre = readFileSync("docs/sources.md", "utf8");
    expect(registre).toContain("### 77. Registre du commerce bulgare (Agence du registre)");
    expect(registre).toMatch(/\| 77 \| Registre du commerce bulgare/);
    // The record of the Czech and European registers no longer says the Bulgarian one is set aside.
    expect(registre).not.toMatch(
      /écartés tant qu'ils n'ont pas leur fiche : le registre danois \(CVR\), le registre bulgare,/,
    );
    // The sheet 58 carries the decision of 10/12/2026 for a document that a robots.txt closes to robots.
    expect(registre).toContain("**Décision du 10/12/2026 (référentiels 0.15)");
    // Who did what is the same everywhere: downloaded by hand, read by hand, never by a robot.
    expect(registre).toContain("téléchargés à la main et posés dans `entrees`");
    expect(readFileSync("docs/methode.md", "utf8")).toContain("téléchargés à la main et lus un à un");
  });

  it("has a short sentence in both languages for the three tops, and no name of a person anywhere in this version", () => {
    for (const cle of ["claranet-international-limited", "dhh-spa", "cloud-dns-ltd"]) {
      expect(controleSimple(cle, "fr"), cle).toMatch(/selon/);
      expect(controleSimple(cle, "en"), cle).not.toBeNull();
    }
    const textes = JSON.stringify(
      [...resolusV0_15, ...nouvellesV0_15, "claranet-group-limited"].map((cle) => societes.societes[cle]),
      (cle, v) => (cle === "url" ? undefined : v),
    );
    expect(motifsPersonnels(textes)).toEqual([]);
    // The accounts speak of a family: the page says « une famille » and nothing more.
    expect(textes).toContain("une famille");
  });

  it("says its control with no internal reference (« § 6.3.2 », « note 1 »): the document's name is enough", () => {
    // The place of a fact in a company's own document stays in the sources of the record, never in the sentence that
    // the page reads (rule « Écrire comme un humain »).
    const renvoi = /§|\bnotes?\s+\d|\bpages?\s+\d|\bpp?\.\s*\d|\bannexes?\s+\d|\bchapitres?\s+\d|\bsections?\s+\d/i;
    const avec = Object.entries(societes.societes).flatMap(([cle, s]) =>
      typeof s.controle === "string" && renvoi.test(s.controle) ? [cle] : [],
    );
    expect(avec).toEqual([]);
  });

  it("is described in the registry of the sources and in the method (point 25)", () => {
    expect(readFileSync("docs/sources.md", "utf8")).toContain("**Lecture du 10/12/2026 (référentiels 0.15)**");
    const methode = readFileSync("docs/methode.md", "utf8");
    expect(methode).toContain("25. **Les référentiels 0.15**");
  });
});

describe("the companies' referential, version 0.16 (two researches)", () => {
  // PROXIMA, which consolidates the accounts of inherent, is written above it since 0.23, with inherent's former control.
  const sommets = ["proxima", "ozinvest", "nvl", "ordipat-sas", "zayo-group-holdings"];

  it("writes PROXIMA above inherent, OzInvest, NVL, OrdiPat and Zayo Group Holdings at the top, « probable », one producer each", () => {
    expect(cles("inherent")).toEqual(["proxima"]);
    expect(societes.societes["inherent"]?.controle).toBeUndefined();
    for (const cle of sommets) {
      const s = societes.societes[cle] as Societe;
      expect(s.mere, cle).toBeNull();
      expect(s.controle, cle).toBeDefined();
      // OzInvest: a release of its fund and its own accounts, filed at the INPI, are the group twice (0.23).
      expect(hotesDuLien(s).size, cle).toBe(cle === "ozinvest" ? 2 : 1);
      expect(new Set(s.sources_mere.map((x) => x.producteur)).size, cle).toBe(1);
      expect(niveauSources(s.sources_mere), cle).toBe("probable");
      expect((s as AvecRecherche).mere_cherchee_le, cle).toBeUndefined();
    }
    expect(chaineDepuisSociete("adista", societes)).toMatchObject({
      mere: { cle: "proxima", pays: "FR" },
      niveau: "probable",
    });
    expect(chaineDepuisSociete("owentis", societes)).toMatchObject({
      mere: { cle: "ozinvest", pays: "FR" },
      niveau: "probable",
    });
    expect(chaineDepuisSociete("idline-sas", societes)).toMatchObject({
      mere: { cle: "nvl", pays: "FR" },
      niveau: "probable",
    });
    expect(chaineDepuisSociete("ordipat-sas", societes)).toMatchObject({
      mere: { cle: "ordipat-sas", pays: "FR" },
      niveau: "probable",
    });
  });

  it("takes Zayo Infrastructure France to Zayo Group Holdings (United States): « hors d'Europe », « probable »", () => {
    expect(societes.societes["zayo-infrastructure-france-sa"]).toMatchObject({
      pays: "FR",
      mere: "zayo-group-holdings",
    });
    expect(societes.societes["zayo-group-holdings"]).toMatchObject({ pays: "US", mere: null });
    // The decision of the Commission (2019) is the only producer of the top; the annex of the group, of the link.
    expect(hotesDuLien(societes.societes["zayo-group-holdings"] as Societe)).toEqual(new Set(["ec.europa.eu"]));
    expect(hotesDuLien(societes.societes["zayo-infrastructure-france-sa"] as Societe)).toEqual(new Set(["sec.gov"]));
    expect(chaineDepuisSociete("zayo-infrastructure-france-sa", societes)).toMatchObject({
      mere: { cle: "zayo-group-holdings", pays: "US" },
      categorie: "hors d'Europe",
      niveau: "probable",
    });
  });

  it("takes SDV6TM to Auric on the company's own page, and stops there: the parent of Auric is not found", () => {
    expect(societes.societes["sdv6tm"]).toMatchObject({ mere: "auric" });
    const auric = societes.societes["auric"] as AvecRecherche | undefined;
    // Searched again on 23/12/2026 (0.23): the deed of its creation, at the INPI, does not say it in what can be read.
    expect(auric).toMatchObject({ pays: "FR", mere: MERE_INCONNUE, mere_cherchee_le: "2026-12-23", sources_mere: [] });
    expect(auric?.note).toMatch(/^Maison mère non trouvée au 23\/12\/2026\. Essayé :/);
    expect(niveauSources(societes.societes["sdv6tm"]?.sources_mere ?? [])).toBe("probable");
    expect(chaineDepuisSociete("sdv6tm", societes).mere).toBeNull();
  });

  it("dates every source it adds on 11/12/2026, and of the four leads it set aside, one is still without a link", () => {
    for (const cle of [...sommets, "idline-sas", "sdv6tm", "auric", "zayo-infrastructure-france-sa"]) {
      const s = societes.societes[cle] as Societe;
      // The accounts of OzInvest, read on 23/12/2026, are the only later reading.
      const jours = cle === "ozinvest" ? ["2026-12-11", "2026-12-23"] : s.sources_mere.map(() => "2026-12-11");
      expect(
        s.sources_mere.map((x) => x.lu_le),
        cle,
      ).toEqual(jours);
    }
    // The press alone (BLUE) stays as it was; a deal of 2015 (APX), a group announcement (Canal + Telecom) and the
    // cooperative have been settled since by the documents of the companies themselves (0.23).
    for (const [cle, mere] of [
      ["blue-sas", MERE_INCONNUE],
      ["apx-integration-sas", "vinci"],
      ["canal-plus-telecom-sas", "canal-plus-sa"],
      ["neuronnexion-scop", null],
    ] as const) {
      expect((societes.societes[cle] as AvecRecherche | undefined)?.mere, cle).toBe(mere);
    }
  });

  it("has a short sentence in both languages for the five tops, and no name of a person anywhere in this version", () => {
    for (const cle of sommets) {
      expect(controleSimple(cle, "fr"), cle).not.toBeNull();
      expect(controleSimple(cle, "en"), cle).not.toBeNull();
    }
    const textes = JSON.stringify(
      [...sommets, "idline-sas", "sdv6tm", "auric", "zayo-infrastructure-france-sa"].map(
        (cle) => societes.societes[cle],
      ),
      (cle, v) => (cle === "url" ? undefined : v),
    );
    expect(motifsPersonnels(textes)).toEqual([]);
  });

  it("is described in the registry of the sources and in the method (point 26)", () => {
    expect(readFileSync("docs/sources.md", "utf8")).toContain("**Lecture du 11/12/2026 (référentiels 0.16)**");
    expect(readFileSync("docs/methode.md", "utf8")).toContain("26. **Les référentiels 0.16**");
  });
});

describe("the companies' referential, version 0.17 (the networks of France linked to their company)", () => {
  const notes = (cle: string) => (tableAs.as[cle] as { note?: string } | undefined)?.note ?? "";
  const url = (cle: string) => (tableAs.as[cle]?.sources ?? []).map((x) => x.url);

  it("links the 63 networks to a company, all « confirmé » by the RIPE and Sirene: 54 from the start, 9 since the method 0.7", () => {
    expect(asV0_17).toHaveLength(63);
    const confirmes = asV0_17.filter((cle) => notes(cle).startsWith("Lien « confirmé »"));
    const confirmesDepuis = asV0_17.filter((cle) =>
      notes(cle).startsWith("Deux producteurs : le registre des réseaux"),
    );
    expect(confirmes).toHaveLength(54);
    expect(confirmesDepuis).toEqual(["3259", "34809", "34863", "44141", "44902", "47818", "51269", "198330", "203500"]);
    for (const cle of [...confirmes, ...confirmesDepuis]) {
      expect(
        url(cle).some((u) => u.startsWith("https://rdap.db.ripe.net/")),
        cle,
      ).toBe(true);
      expect(
        url(cle).some((u) => u.startsWith("https://recherche-entreprises.api.gouv.fr/")),
        cle,
      ).toBe(true);
    }
    for (const cle of asV0_17) {
      expect(url(cle), cle).toHaveLength(2);
      expect(url(cle)[0], cle).toMatch(/^https:\/\/rdap\.db\.ripe\.net\//);
      expect(chaineDepuisAs(Number(cle), tableAs, societes).niveauAs, cle).toBe("confirmé");
    }
  });

  it("finds a parent company for four of the 62 new companies only, each at one producer", () => {
    const liees = nouvellesV0_17.filter((cle) => {
      const mere = (societes.societes[cle] as AvecRecherche | undefined)?.mere;
      return typeof mere === "string" && mere !== MERE_INCONNUE && !resolusApres.includes(cle);
    });
    expect(Object.fromEntries(liees.map((cle) => [cle, (societes.societes[cle] as { mere: string }).mere]))).toEqual({
      "covage-infra": "altitude",
      keyyo: "bouygues-telecom",
      "free-sas": "iliad",
      nexylan: "total-webhosting-solutions-bv",
    });
    for (const cle of liees) {
      expect(niveauSources(societes.societes[cle]?.sources_mere ?? []), cle).toBe("probable");
      for (const x of societes.societes[cle]?.sources_mere ?? []) expect(x.lu_le, cle).toBe("2026-12-11");
    }
    // Without the five version 0.19 resolved, the two it searched again, the two version 0.20 resolved, the ten version 0.23
    // resolved, the seventeen version 0.24 resolved (their own tests below) and Muona (0.25).
    const sansMere = nouvellesV0_17.filter(
      (cle) =>
        (societes.societes[cle] as AvecRecherche | undefined)?.mere === MERE_INCONNUE && !recherchesV0_19.includes(cle),
    );
    const resolusDepuis = [...resolusV0_23, ...resolusV0_24, ...resolusInpi, "muona"].filter(
      (cle) => nouvellesV0_17.includes(cle) && !recherchesV0_19.includes(cle),
    );
    expect(resolusDepuis).toHaveLength(10 + 4 + 13 + 1);
    expect(sansMere).toHaveLength(47 - 28);
    for (const cle of sansMere) {
      expect((societes.societes[cle] as AvecRecherche).mere_cherchee_le, cle).toBe(jourDeRecherche(cle, "2026-12-11"));
      expect(societes.societes[cle]?.note, cle).toMatch(ouvertureDe(cle, "2026-12-11"));
    }
  });

  it("writes the two joint associations of local authorities at the top as local public bodies", () => {
    for (const cle of ["syndicat-mixte-somme-numerique", "syndicat-mixte-manche-numerique"]) {
      expect(societes.societes[cle], cle).toMatchObject({
        mere: null,
        controle: "Syndicat mixte, organisme public local",
      });
    }
  });

  it("never calls a public body a company in the notes of its network, and names no person", () => {
    for (const cle of ["44842", "47608", "200245"]) expect(notes(cle), cle).not.toMatch(/société active/);
    const textes = JSON.stringify(
      [...asV0_17.map((cle) => tableAs.as[cle]), ...nouvellesV0_17.map((cle) => societes.societes[cle])],
      (cle, v) => (cle === "url" ? undefined : v),
    );
    expect(motifsPersonnels(textes)).toEqual([]);
    expect(textes).not.toMatch(/\b(?:M\.|Mme|Monsieur|Madame)\s/);
  });

  it("is described in the registry of the sources and in the method (point 27)", () => {
    expect(readFileSync("docs/sources.md", "utf8")).toContain(
      "**Lecture du 11/12/2026 (référentiels 0.17 pour les sociétés et 0.11 pour les AS)**",
    );
    expect(readFileSync("docs/methode.md", "utf8")).toContain("27. **Les référentiels 0.17 et 0.11**");
  });
});

describe("the referentials 0.18 and 0.12 (foreign networks, 12/12/2026)", () => {
  const ligne = (n: number) => tableAs.as[String(n)] as (LigneAs & { note?: string }) | undefined;

  it("adds 26 foreign networks at the end of the AS table, each linked to a company that exists, read on 12/12/2026 or by version 0.23", () => {
    expect(asV0_18).toHaveLength(26);
    expect(nouvellesV0_18).toHaveLength(27);
    for (const n of asV0_18) {
      const l = ligne(Number(n));
      expect(l, n).toBeDefined();
      expect(societes.societes[l?.societe ?? ""], n).toBeDefined();
      expect(l?.sources.length, n).toBeGreaterThan(0);
      expect(
        sansV0_23(n).every((x) => x.lu_le === "2026-12-12"),
        n,
      ).toBe(true);
      // Only the AS131965, whose holder changed, has nothing left of the first reading.
      expect(sansV0_23(n), n).toHaveLength(
        n === "131965" ? 0 : [6724, 51468, 53831, 58182].includes(Number(n)) ? 2 : 1,
      );
      expect(l?.note, n).toMatch(/^Lien (« (confirmé|probable) »|probable :)|^Deux producteurs :/);
    }
  });

  it("writes « confirmé » only where GLEIF, a State's register or the company says the same as the registry, « probable » for the registry alone", () => {
    const confirmes = asV0_18.filter((n) => ligne(Number(n))?.note?.startsWith("Lien « confirmé »"));
    expect(confirmes.map(Number)).toEqual([6724, 51468, 53831, 58182]);
    // A second producer that is not GLEIF, read on 23/12/2026 (0.15), and which one.
    const confirmesDepuis = asV0_18.filter((n) => ligne(Number(n))?.note?.startsWith("Deux producteurs :"));
    expect(
      Object.fromEntries(confirmesDepuis.map((n) => [n, ligne(Number(n))?.sources.map((x) => x.producteur)])),
    ).toEqual({
      "9371": ["iptoasn", "elle-meme"],
      "19574": ["iptoasn", "colorado"],
      "30148": ["iptoasn", "elle-meme"],
      "32475": ["iptoasn", "colorado"],
      "133618": ["iptoasn", "asic"],
      // Read on 26/12/2026 (0.17).
      "20857": ["ripe", "elle-meme"],
      "206834": ["ripe", "elle-meme"],
    });
    for (const n of confirmes) {
      const l = ligne(Number(n));
      expect(
        l?.sources.some((x) => new URL(x.url).hostname === "api.gleif.org"),
        n,
      ).toBe(true);
      expect(chaineDepuisAs(Number(n), tableAs, societes).niveauAs, n).toBe("confirmé");
    }
    for (const n of asV0_18.filter((c) => !confirmes.includes(c))) {
      expect(
        ligne(Number(n))?.sources.some((x) => new URL(x.url).hostname === "api.gleif.org"),
        n,
      ).toBe(false);
      expect(chaineDepuisAs(Number(n), tableAs, societes).niveauAs, n).toBe(
        confirmesDepuis.includes(n) ? "confirmé" : "probable",
      );
    }
  });

  it("links Team Internet AG on two producers, ACTIVE 24 and retarus on one source each, « probable », and writes no other parent", () => {
    expect(societes.societes["team-internet-ag"]).toMatchObject({ pays: "DE", mere: "team-internet-group-plc" });
    expect(societes.societes["team-internet-ag"]?.lei).toBeUndefined();
    expect(ligne(206834)?.note).toMatch(/^Deux producteurs :/);
    expect(hotes("team-internet-ag", "sources_mere")).toEqual(["teaminternet.com"]);
    expect(niveauSources(societes.societes["team-internet-ag"]?.sources_mere ?? [])).toBe("probable");
    expect(societes.societes["active-24-sro"]).toMatchObject({ mere: "loopia-aktiebolag" });
    expect(societes.societes["active-24-sro"]?.note).toMatch(/^Lien « probable »/);
    expect(societes.societes["active-24-sro"]?.note).not.toMatch(/^Maison mère non trouvée/);
    expect(hotes("active-24-sro", "sources_mere")).toEqual(["ares.gov.cz"]);
    expect(societes.societes["loopia-aktiebolag"]).toMatchObject({ pays: "SE", mere: MERE_INCONNUE });
    expect(societes.societes["loopia-aktiebolag"]?.note).toContain("Le lien vers team.blue n'est pas écrit");
    expect(societes.societes["retarus-gmbh"]).toMatchObject({ mere: null });
    expect(societes.societes["retarus-gmbh"]?.sources_mere).toHaveLength(1);
    expect(hotes("retarus-gmbh", "sources_mere")).toEqual(["www.retarus.com"]);
    // The others of the new companies stay without a link, dated on the day of the search, but those version 0.19 resolved
    // or searched again, those version 0.23 resolved and One.com A/S (0.26; their own tests below).
    const resolusDepuis = resolusV0_23.filter((cle) => nouvellesV0_18.includes(cle));
    expect([...resolusDepuis].sort()).toEqual([
      "mono-solutions-aps",
      "sakura-internet-inc",
      "sedo-gmbh",
      "strato-gmbh",
      "sucuri",
      "wix-com-ltd",
    ]);
    const sansMere = nouvellesV0_18.filter(
      (cle) =>
        ![
          "team-internet-ag",
          "loopia-aktiebolag",
          "one-com-as",
          ...resolusV0_19,
          ...recherchesV0_19,
          ...resolusDepuis,
        ].includes(cle),
    );
    expect(sansMere).toHaveLength(21 - 7);
    for (const cle of sansMere) {
      expect(societes.societes[cle], cle).toMatchObject({
        mere: MERE_INCONNUE,
        mere_cherchee_le: jourDeRecherche(cle, "2026-12-12"),
        sources_mere: [],
      });
    }
  });

  it("leaves unlinked what the pages only suggest: a brand, a group membership, an independent company, a group's head", () => {
    for (const cle of [
      "signet-bv",
      "ip-max",
      "team-blue-denmark",
      "paratus-telecommunications-limited",
      "i3d-net-bv",
    ]) {
      expect((societes.societes[cle] as AvecRecherche | undefined)?.mere, cle).toBe(MERE_INCONNUE);
    }
    // Two of them are linked since 0.23: the accounts that each files at Companies House name the group's company.
    for (const [cle, mere] of [
      ["heart-internet-limited", "total-webhosting-solutions-bv"],
      ["team-blue-carrier-limited", "team-blue-equityco-sarl"],
    ] as const) {
      expect(societes.societes[cle]?.mere, cle).toBe(mere);
      expect(
        societes.societes[cle]?.sources_mere.map((x) => x.url),
        cle,
      ).toEqual([
        expect.stringMatching(/^https:\/\/find-and-update\.company-information\.service\.gov\.uk\/.*\/filing-history$/),
      ]);
      expect(niveauSources(societes.societes[cle]?.sources_mere ?? []), cle).toBe("probable");
    }
    expect(societes.societes["signet-bv"]?.note).toContain("une marque n'est pas la société qui la porte");
    // team.blue Denmark: the brand's company is the same one, under another name; its holder is still not named (0.23).
    expect(societes.societes["team-blue-denmark"]?.note).toContain("c'est un autre nom de la même société");
    expect(societes.societes["team-blue-denmark"]?.note).toContain(
      "aucun document lu ne nomme la société du groupe qui la détient",
    );
    expect(societes.societes["ip-max"]?.note).toContain("aucun actionnaire n'est nommé");
    expect(societes.societes["paratus-telecommunications-limited"]?.note).toContain("le lien n'est pas écrit");
    // The companies between them and the head are named in the note, never written as links of their own.
    expect(societes.societes["team-blue-carrier-limited"]?.note).toContain(
      "Les sociétés intermédiaires du même groupe ne sont pas des maillons à part",
    );
    expect(societes.societes["i3d-net-bv"]?.note).toContain("aucune page de cet hôte n'est relue");
    expect(
      Object.keys(societes.societes).filter((cle) => /ubisoft|team-blue-internet-services|your-online-uk/.test(cle)),
    ).toEqual([]);
  });

  it("cites no page of a closed host and no control page, and names no person", () => {
    // Only what this version read on 12/12/2026: the pages of i3D.net read on 04/12/2026, when its robots.txt was readable, stay.
    const adresses: string[] = [];
    JSON.stringify([societes, tableAs], (_cle, v) => {
      if (v && typeof v === "object" && "url" in v && "lu_le" in v && v.lu_le === "2026-12-12")
        adresses.push(String(v.url));
      return v;
    });
    expect(adresses.length).toBeGreaterThan(50);
    expect(
      adresses.filter((a) => /ubisoft|i3d\.net\/|persons-with-significant-control|news\.cision\.com/.test(a)),
    ).toEqual([]);
    const textes = JSON.stringify(
      [
        ...asV0_18.map((n) => ligne(Number(n))),
        ...[...nouvellesV0_18, ...relusV0_18].map((cle) => societes.societes[cle]),
      ],
      (cle, v) => (cle === "url" ? undefined : v),
    );
    expect(motifsPersonnels(textes)).toEqual([]);
    expect(textes).not.toMatch(/\b(?:M\.|Mme|Monsieur|Madame)\s/);
  });

  it("is described in the registry of the sources and in the method (point 28)", () => {
    expect(readFileSync("docs/sources.md", "utf8")).toContain(
      "**Lecture du 12/12/2026 (référentiels 0.18 pour les sociétés et 0.12 pour les AS)**",
    );
    expect(readFileSync("docs/methode.md", "utf8")).toContain("28. **Les référentiels 0.18 et 0.12**");
  });
});

// Version 0.19 (14/12/2026): the parents found on their own documents, each at one producer but
// one; nothing is written without a page read.
describe("the referential 0.19", () => {
  const meres = {
    cdiscount: "cnova",
    cnova: "casino",
    casino: "france-retail-holdings",
    "docaposte-bpo": "la-poste",
    "la-poste": "caisse-des-depots",
    sanef: "abertis-infraestructuras",
    "abertis-infraestructuras": "mundys",
    mundys: "edizione",
    hexanet: "groupe-isa",
    "weebly-inc": "block-inc",
    "gmo-z-com-runsystem": "gmo-internet",
    "gmo-internet": "gmo-internet-group",
  };

  it("writes each new link on its own document and keeps it « probable » with a single producer", () => {
    for (const [cle, mere] of Object.entries(meres)) {
      expect(societes.societes[cle], cle).toMatchObject({ mere });
      const sources = societes.societes[cle]?.sources_mere ?? [];
      expect(sources.length, cle).toBeGreaterThan(0);
      expect(niveauSources(sources), cle).toBe("probable");
    }
    // GMO Internet Group: its one source of the day, the record of a lapsed LEI, left; the others were read later (0.23).
    for (const cle of nouvellesV0_19) {
      const fiche = societes.societes[cle];
      const jours = [...(fiche?.sources ?? []), ...(fiche?.sources_mere ?? [])].map((x) => x.lu_le);
      expect(jours, cle).toContain(cle === "gmo-internet-group" ? "2026-12-23" : "2026-12-14");
    }
  });

  it("writes a public body and a public interest group at the top by their nature, never as a company", () => {
    expect(societes.societes["caisse-des-depots"]?.controle).toContain("établissement public");
    expect(societes.societes["mipih"]).toMatchObject({ mere: null, controle: "groupement d'intérêt public" });
    expect(chaineDepuisSociete("docaposte-bpo", societes).mere?.cle).toBe("caisse-des-depots");
  });

  it("dates on the day of the search the parents it looked for and did not find", () => {
    // Two of the seven have been found since (0.23): the parent of XEFI Grand Lyon, and GMO Internet Group, a top.
    const trouves = recherchesV0_19.filter((cle) => resolusV0_23.includes(cle));
    expect(trouves).toEqual(["xefi-grand-lyon", "gmo-internet-group"]);
    expect(societes.societes["xefi-grand-lyon"]?.mere).toBe("holding-galaxity");
    expect(societes.societes["gmo-internet-group"]?.mere).toBeNull();
    for (const cle of recherchesV0_19.filter((c) => !trouves.includes(c))) {
      const s = societes.societes[cle] as AvecRecherche | undefined;
      expect(s?.mere, cle).toBe(MERE_INCONNUE);
      expect(s?.mere_cherchee_le, cle).toBe(jourDeRecherche(cle, "2026-12-14"));
      expect(s?.note, cle).toMatch(
        cle === "clever-cloud"
          ? /^Maison mère non trouvée au 23\/12\/2026\./
          : /^Maison mère non trouvée au 14\/12\/2026\./,
      );
    }
  });
});

// Version 0.20 (14/12/2026): the networks the AS table did not have, and parents found on the pages
// of an authority, of the groups and of their filings; nothing is written that a document read does not say.
describe("the referentials 0.20 and 0.13", () => {
  const ligne = (n: string) => tableAs.as[n] as (LigneAs & { note?: string }) | undefined;

  it("adds 25 companies, one of them gone since, and 39 networks, by ascending number, each linked to a company that exists", () => {
    expect(nouvellesV0_20).toHaveLength(25 - 1);
    expect(asV0_20).toHaveLength(39);
    expect(asV0_20).toEqual([...asV0_20].sort((a, b) => Number(a) - Number(b)));
    for (const n of asV0_20) {
      const l = ligne(n);
      const societe = societes.societes[l?.societe ?? ""];
      expect(societe, n).toBeDefined();
      // The holder is read on 14/12/2026; only the AS62597, whose holder changed, has nothing left of that day.
      expect(l?.sources[0]?.lu_le, n).toBe(n === "62597" ? "2026-12-26" : "2026-12-14");
      // Every other source is of that day or of version 0.23, or is a source of the company itself, cited with its own day.
      for (const x of sansV0_23(n).filter((y) => y.lu_le !== "2026-12-14"))
        expect(
          societe?.sources.some((y) => y.url === x.url && y.lu_le === x.lu_le),
          `${n} ${x.url}`,
        ).toBe(true);
    }
  });

  it("writes « confirmé » for a network only with two producers, « probable » with one", () => {
    for (const n of asV0_20) {
      const confirme = /^(Lien « confirmé »|Deux producteurs)/.test(ligne(n)?.note ?? "");
      if (!confirme) expect(ligne(n)?.note, n).toMatch(/^Lien « probable »/);
      expect(new Set(ligne(n)?.sources.map((x) => x.producteur)).size >= 2, n).toBe(confirme);
      expect(chaineDepuisAs(Number(n), tableAs, societes).niveauAs, n).toBe(confirme ? "confirmé" : "probable");
    }
  });

  it("writes each new link « probable » on one producer", () => {
    const meres = {
      "alsatis-services": "groupe-alsatis",
      gplexpert: "groupe-itp",
      heliaq: "chevrillon-compagnie",
      "worldstream-bv": "watch-bidco",
      "rackspace-technology-global": "rackspace-technology",
      "tucows-com-co": "tucows-inc",
    };
    for (const [cle, mere] of Object.entries(meres)) {
      expect(societes.societes[cle], cle).toMatchObject({ mere });
      // Heliaq's link was made « confirmé » by version 0.21, checked below.
      if (cle === "heliaq") continue;
      expect(niveauSources(societes.societes[cle]?.sources_mere ?? []), cle).toBe("probable");
      expect(societes.societes[cle]?.note, cle).toMatch(/^Lien « probable »/);
    }
    // NSONE left the table with its network, which IBM says is its own now (SORTIES): IBM holds the AS62597 directly.
    expect(societes.societes["nsone-inc"]).toBeUndefined();
    expect(ligne("62597")).toMatchObject({ societe: "ibm", titulaire_registre: "IBM" });
    // The registry names IBM too since the copy of 26/12/2026: two producers.
    expect(niveauSources(ligne("62597")?.sources ?? [])).toBe("confirmé");
    // The authority names « Koesio Corporate IT », never Heliaq: the bridge is the minutes read by version 0.21, an
    // identity source of Heliaq.
    expect(hotes("heliaq", "sources_mere")).toEqual(["www.groupechevrillon.com", "www.autoritedelaconcurrence.fr"]);
    expect(hotes("heliaq", "sources")).toContain("data.inpi.fr");
    expect(niveauSources(societes.societes["heliaq"]?.sources_mere ?? [])).toBe("confirmé");
    expect(societes.societes["heliaq"]?.note).toMatch(/^Lien « confirmé »/);
    expect(recherchee("heliaq")).toBeUndefined();
  });

  it("writes each top « probable », with its nature, a public community and an association never as a company", () => {
    const sommets = nouvellesV0_20.filter((cle) => societes.societes[cle]?.mere === null);
    // Groupe Alsatis, Amedia Solutions (0.23) and Promatec (0.24) were found at the top by their own filings, at the INPI.
    expect(sommets).toEqual([
      "chevrillon-compagnie",
      "groupe-alsatis",
      "ibm",
      "rackspace-technology",
      "amedia-solutions",
      "promatec",
      "tucows-inc",
      "adsn",
      "grand-besancon-metropole",
    ]);
    for (const cle of sommets) {
      expect(societes.societes[cle]?.controle, cle).toBeDefined();
      expect(niveauSources(societes.societes[cle]?.sources_mere ?? []), cle).toBe("probable");
    }
    for (const cle of ["adsn", "grand-besancon-metropole"])
      expect(societes.societes[cle]?.controle, cle).not.toMatch(/société/);
    // GLEIF names Worldstream's direct parent: no top is written above it.
    expect(hotes("worldstream-bv", "sources_mere")).toEqual(["api.gleif.org"]);
  });

  it("dates the parents it did not find, and writes none that the pages only suggest", () => {
    for (const cle of nouvellesV0_20.filter((c) => societes.societes[c]?.mere === MERE_INCONNUE)) {
      expect(recherchee(cle), cle).toBe(jourDeRecherche(cle, "2026-12-14"));
      const jour = jourDeRecherche(cle, "2026-12-14").split("-").reverse().join("/");
      // Idom Technologies: the first links are read, not the top, and the note says so at once.
      const suite = cle === "idom-technologies" ? " : le sommet manque, pas les premiers maillons." : ".";
      expect(societes.societes[cle]?.note?.startsWith(`Maison mère non trouvée au ${jour}${suite}`), cle).toBe(true);
    }
    expect((societes.societes["team-blue-denmark"] as AvecRecherche | undefined)?.mere).toBe(MERE_INCONNUE);
    // IELO-LIAZO Services: the group's own management report writes the link since (0.23).
    expect(cles("ielo-liazo-services")).toEqual(["ielo-liazo-infrastructure", "ielo-liazo-group"]);
    expect(hotes("ielo-liazo-services", "sources_mere")).toEqual(["data.inpi.fr"]);
  });

  it("names no person", () => {
    const textes = JSON.stringify(
      [...asV0_20.map((n) => ligne(n)), ...[...nouvellesV0_20, ...resolusV0_20].map((cle) => societes.societes[cle])],
      (cle, v) => (cle === "url" ? undefined : v),
    );
    expect(motifsPersonnels(textes)).toEqual([]);
    expect(textes).not.toMatch(/\b(?:M\.|Mme|Monsieur|Madame)\s/);
  });

  it("is described in the registry of the sources and in the method (point 30)", () => {
    expect(readFileSync("docs/sources.md", "utf8")).toContain(
      "**Lecture du 14/12/2026 (référentiels 0.20 pour les sociétés et 0.13 pour les AS)**",
    );
    expect(readFileSync("docs/methode.md", "utf8")).toContain("30. **Les référentiels 0.20 et 0.13**");
  });
});

// Version 0.21 (14/12/2026): three links at one producer get a second one; the RIPE, which IPtoASN
// relays, never counts as a second producer.
describe("the referentials 0.21 and 0.14", () => {
  it("makes Infomaniak's network and the two joint authorities « confirmé » on a producer of their own", () => {
    const liens = tableAs.as["29222"]?.sources ?? [];
    expect(liens.map((x) => new URL(x.url).hostname)).toEqual(["iptoasn.com", "prefixes.infomaniak.com"]);
    expect(niveauSources(liens)).toBe("confirmé");
    for (const cle of ["syndicat-mixte-somme-numerique", "syndicat-mixte-manche-numerique"]) {
      expect(hotes(cle, "sources"), cle).toEqual(["recherche-entreprises.api.gouv.fr", "tabular-api.data.gouv.fr"]);
      expect(hotes(cle, "sources_mere"), cle).toEqual([
        "recherche-entreprises.api.gouv.fr",
        "tabular-api.data.gouv.fr",
      ]);
      // Only four columns are asked for: the presidents' names are never received.
      for (const x of societes.societes[cle]?.sources ?? [])
        if (x.url.includes("tabular-api")) expect(new URL(x.url).searchParams.get("columns")).not.toMatch(/Président/);
    }
    for (const ligne of Object.values(tableAs.as)) {
      // Exact host names, as a set (not a search inside an address).
      const h = new Set(ligne.sources.map((x) => new URL(x.url).hostname));
      expect(h.has("iptoasn.com") && h.has("rdap.db.ripe.net") && ligne.sources.length === 2).toBe(false);
    }
  });

  it("is described in the registry of the sources and in the method (point 31)", () => {
    expect(readFileSync("docs/sources.md", "utf8")).toContain(
      "**Lecture du 14/12/2026 (référentiels 0.21 pour les sociétés et 0.14 pour les AS)**",
    );
    expect(readFileSync("docs/methode.md", "utf8")).toContain("31. **Les référentiels 0.21 et 0.14**");
  });
});

// Version 0.21 (15/12/2026): the French business register (INPI), where the company's own filings
// count for the company; a shareholder that no document names is not written.
describe("the companies' referential, version 0.21 (INPI)", () => {
  const fiche = (cle: string) => societes.societes[cle] as AvecRecherche | undefined;

  it("adds three companies, then the one of version 0.22, at the end of the file, in that order", () => {
    expect(aLaPlaceDe(nouvellesV0_21, Object.keys(societes.societes))).toEqual(nouvellesV0_21);
  });

  it("writes each new or changed link at its level: « confirmé » for Heliaq only, « probable » elsewhere", () => {
    const liens = [
      ["sewan", "altissimum", "probable", ["data.inpi.fr", "data.inpi.fr"]],
      ["ikoula-net", "sewan", "probable", ["data.inpi.fr"]],
      ["datacampus-sas", "fortytwo", "probable", ["data.inpi.fr", "data.inpi.fr"]],
      ["alpilink-cloud-sas", "jb-concept", "probable", ["data.inpi.fr"]],
      ["aquitem", "fiducial-informatique", "probable", ["data.inpi.fr"]],
      ["heliaq", "chevrillon-compagnie", "confirmé", ["www.groupechevrillon.com", "www.autoritedelaconcurrence.fr"]],
    ] as const;
    for (const [cle, mere, niveau, producteurs] of liens) {
      const s = fiche(cle);
      expect(s?.mere, cle).toBe(mere);
      expect(s?.mere_cherchee_le, cle).toBeUndefined();
      expect(hotes(cle, "sources_mere"), cle).toEqual(producteurs);
      expect(niveauSources(s?.sources_mere ?? []), cle).toBe(niveau);
      expect(s?.note, cle).toContain(`« ${niveau} »`);
      // Heliaq's two documents of the link were read the day before; every other link was read on 15/12/2026.
      for (const x of s?.sources_mere ?? []) expect(x.lu_le, cle).toBe(cle === "heliaq" ? "2026-12-14" : "2026-12-15");
    }
    // Heliaq's link is « confirmé »; its chain keeps the level of its top.
    expect(chaineDepuisSociete("heliaq", societes).niveau).toBe("probable");
  });

  it("writes FBW Networks and FortyTwo at the top, « probable », their control said with no person's name", () => {
    const controles = {
      "fbw-networks": "détenue à parts égales par deux sociétés, Rackway Holding et Quantum Pulse",
      fortytwo: "une personne physique, d'après ses statuts du 02/03/2026",
    };
    for (const [cle, controle] of Object.entries(controles)) {
      const s = fiche(cle);
      expect(s, cle).toMatchObject({ pays: "FR", mere: null, controle });
      expect(s?.mere_cherchee_le, cle).toBeUndefined();
      expect(hotes(cle, "sources_mere"), cle).toEqual(["data.inpi.fr"]);
      expect(niveauSources(s?.sources_mere ?? []), cle).toBe("probable");
      expect(chaineDepuisSociete(cle, societes)).toMatchObject({
        mere: { cle },
        categorie: "France",
        niveau: "probable",
      });
    }
  });

  it("stops Altissimum and JB Concept, called Alpilink since, on « maison mère non trouvée au 15/12/2026 »", () => {
    for (const cle of ["altissimum", "jb-concept"]) {
      const s = fiche(cle);
      expect(s, cle).toMatchObject({
        pays: "FR",
        mere: MERE_INCONNUE,
        mere_cherchee_le: "2026-12-15",
        sources_mere: [],
      });
      expect(s?.note, cle).toMatch(/^Maison mère non trouvée au 15\/12\/2026\./);
      expect(s?.note, cle).toContain("Essayé :");
      // Sirene gives Altissimum a second producer for its identity (0.23), and Alpilink too under its name of today (0.26).
      expect(hotes(cle, "sources"), cle).toEqual(
        ["recherche-entreprises.api.gouv.fr", cle === "altissimum" ? "data.inpi.fr" : "www.alpilink.fr"].sort(),
      );
      expect(chaineDepuisSociete(cle, societes).mere, cle).toBeNull();
    }
  });

  it("dates on 15/12/2026 the six parents it searched again and did not find, saying what it read", () => {
    for (const cle of recherchesV0_21) {
      const s = fiche(cle);
      expect(s, cle).toMatchObject({ mere: MERE_INCONNUE, mere_cherchee_le: jourDeRecherche(cle), sources_mere: [] });
      expect(s?.note, cle).toMatch(ouvertureDe(cle));
      expect(s?.note, cle).toContain("Lu au registre national des entreprises le 15/12/2026 :");
    }
  });

  it("writes no link for BLUE: a declaration alone proves none", () => {
    expect(fiche("blue-sas")?.note).toContain("Aucun lien n'est écrit.");
    expect(fiche("blue-sas")?.note).toContain("ENTITY_SUPPLIED_ONLY");
    expect(societes.societes["adrenaline-holding"]).toBeUndefined();
  });

  it("leaves the chains of Ikoula Net and Sewan « non déterminé », and makes Datacampus « France », « probable »", () => {
    for (const cle of ["ikoula-net", "sewan"])
      expect(chaineDepuisSociete(cle, societes).categorie, cle).toBe("non déterminé");
    expect(chaineDepuisSociete("datacampus-sas", societes)).toMatchObject({
      mere: { cle: "fortytwo", pays: "FR" },
      categorie: "France",
      niveau: "probable",
    });
  });

  it("names no person", () => {
    const textes = JSON.stringify(
      [...nouvellesV0_21, ...resolusV0_21, ...retouchesV0_21, ...recherchesV0_21].map((cle) => fiche(cle)),
      (cle, v) => (cle === "url" ? undefined : v),
    );
    expect(motifsPersonnels(textes)).toEqual([]);
    expect(textes).not.toMatch(/\b(?:M\.|Mme|Monsieur|Madame)\s/);
  });

  it("is described in the registry of the sources, in the record of the register (fiche 35)", () => {
    const registre = readFileSync("docs/sources.md", "utf8");
    const fiche35 = registre.slice(registre.indexOf("### 35."), registre.indexOf("### 36."));
    expect(fiche35).toContain("Lu le 15/12/2026 (référentiels 0.21)");
  });
});

// Version 0.22 (19/12/2026): corrections of truth read on 18/12/2026, on the texts themselves. No proof rule is
// loosened: no level of a link goes up. Since the method 0.7 (0.23), Sirene and a GLEIF record checked against it are one
// producer, the INSEE: the identities below rest on another one, and all of them are « confirmé ».
describe("the companies' referential, version 0.22 (corrections of truth)", () => {
  const fiche = (cle: string) => societes.societes[cle] as AvecRecherche | undefined;

  it("cites for Celeste the record of GLEIF of its own SIREN, not the one of a company of the same name", () => {
    const gleif = (fiche("celeste")?.sources ?? []).filter(estGleif);
    expect(gleif.map((x) => x.url)).toEqual(["https://search.gleif.org/#/record/969500EX46I9VBOTKD32"]);
    expect(gleif[0]?.titre).toContain("439905837");
    expect(JSON.stringify(societes.societes)).not.toContain("969500B8A5L23VV18M38");
    expect(fiche("celeste")?.note).toContain("NATURAL_PERSONS");
    expect(fiche("celeste")?.note).toContain("909974123");
    // The link and the tops stay as they were: « probable » on one producer each, no field added.
    expect(fiche("celeste")?.mere).toBe("star-investissement");
    expect(niveauSources(fiche("celeste")?.sources_mere ?? [])).toBe("probable");
    expect(fiche("star-investissement")?.mere).toBe("quasar-bidco");
    expect(fiche("quasar-bidco")?.sources_mere[0]?.titre).toContain("Quasar TopCo");
    expect(fiche("dif-value-add-iv")?.note).toContain("DIF Management");
  });

  it("never counts two addresses of one publisher as two producers, nor a copy of a group's report", () => {
    // The code counts host names (a producer is a host without « www. »): two names that serve one text of one group would make
    // a false « confirmed ». Each family below is one publisher: at most one of its hosts in the sources of one entry.
    const familles = [
      ["assets.orange.com", "orange.com"],
      ["investor.3ds.com", "3ds.com", "live.euronext.com"],
      ["cegedim.fr", "cegedim.com"],
      ["investors.worldline.com", "worldline.com"],
    ];
    const producteur = (url: string) => new URL(url).hostname.replace(/^www\./, "");
    const fautes: string[] = [];
    for (const [cle, s] of Object.entries(societes.societes)) {
      for (const champ of ["sources", "sources_mere"] as const) {
        const hotes = (s[champ] ?? []).map((x) => producteur(x.url));
        for (const famille of familles) {
          const trouves = new Set(hotes.filter((h) => famille.includes(h)));
          if (trouves.size > 1) fautes.push(`${cle}.${champ} : ${[...trouves].join(" + ")}`);
        }
        // The copy of a group's report on the register of the European filings is the same producer as the group.
        if (hotes.some((h) => h === "filings.xbrl.org")) fautes.push(`${cle}.${champ} : filings.xbrl.org`);
      }
    }
    expect(fautes).toEqual([]);
  });

  it("gives Casino, La Poste, the Caisse des dépôts and Groupe ISA the record of GLEIF, which counts with Sirene for one producer, and a second one", () => {
    const seconds = {
      casino: ["www.plesio.fr", "elle-meme"],
      "la-poste": ["rdap.db.ripe.net", "ripe"],
      "caisse-des-depots": ["www.data.gouv.fr", "dila"],
      "groupe-isa": ["data.inpi.fr", "elle-meme"],
    } as const;
    for (const [cle, [hote, producteur]] of Object.entries(seconds)) {
      const lei = (societes.societes[cle] as { lei?: string } | undefined)?.lei;
      expect(lei, `${cle} : un LEI écrit`).toMatch(/^[0-9A-Z]{20}$/);
      expect(hotes(cle, "sources"), `${cle} : trois documents d'identité`).toEqual([
        "recherche-entreprises.api.gouv.fr",
        "search.gleif.org",
        hote,
      ]);
      expect(producteurs(cle, "sources"), `${cle} : deux producteurs d'identité`).toEqual([
        "insee",
        "insee",
        producteur,
      ]);
      expect(niveauSources(fiche(cle)?.sources ?? []), cle).toBe("confirmé");
      const gleif = (fiche(cle)?.sources ?? []).filter(estGleif);
      expect(
        gleif.map((x) => x.url),
        `${cle} : la fiche de son propre LEI`,
      ).toEqual([`https://search.gleif.org/#/record/${lei}`]);
      // The same SIREN in both records: the registry's search and the record's own title.
      const sirene = (fiche(cle)?.sources ?? [])[0]?.url.split("q=")[1];
      expect(gleif[0]?.titre, `${cle} : le même SIREN`).toContain(`SIREN ${sirene}`);
    }
    // Their links are not touched: the identity is the only thing a second record settles.
    expect(fiche("casino")?.mere).toBe("france-retail-holdings");
    expect(hotes("groupe-isa", "sources_mere")).toEqual(["api.gleif.org"]);
  });

  it("does not count the GLEIF record of a lapsed LEI as a producer of the identity of ITS Group and ITS Participations", () => {
    for (const cle of ["its-group", "its-participations"]) {
      expect((fiche(cle)?.sources ?? []).some(estGleif), cle).toBe(false);
      // The second producer is the company itself, by its legal notices or its filing at the INPI (0.23).
      expect(producteurs(cle, "sources"), cle).toEqual(["insee", "elle-meme"]);
      expect(niveauSources(fiche(cle)?.sources ?? []), cle).toBe("confirmé");
      expect(fiche(cle)?.note, cle).toContain("LEI échu");
    }
    // No link and no chain level moves: the chain of ITS Integra stays on one producer per link.
    expect(chaineDepuisSociete("its-integra", societes)).toMatchObject({
      mere: { cle: "its-participations" },
      niveau: "probable",
    });
  });

  it("links Owentis to OzInvest by the presidency read at Sirene, Ozitem Développement being ceased since 03/12/2026", () => {
    const owentis = fiche("owentis");
    expect(owentis?.mere).toBe("ozinvest");
    expect(hotes("owentis", "sources_mere")).toEqual(["recherche-entreprises.api.gouv.fr"]);
    expect(owentis?.sources_mere[0]?.titre).toContain("OZINVEST");
    expect(owentis?.sources_mere[0]?.lu_le).toBe("2026-12-18");
    expect(niveauSources(owentis?.sources_mere ?? [])).toBe("probable");
    expect(cles("owentis")).toEqual(["ozinvest"]);
    expect(chaineDepuisSociete("owentis", societes)).toMatchObject({
      mere: { cle: "ozinvest", pays: "FR" },
      niveau: "probable",
    });
    // Nobody has Ozitem Développement as a parent any more, and its entry left the table (0.23, SORTIES): the note of
    // Owentis keeps what it was, with the day it ceased.
    const meres = Object.entries(societes.societes).filter(([, s]) => s.mere === "ozitem-developpement");
    expect(meres.map(([cle]) => cle)).toEqual([]);
    expect(fiche("ozitem-developpement")).toBeUndefined();
    expect(owentis?.note).toContain("Ozitem Développement (SIREN 838455541)");
    expect(owentis?.note).toContain("cette société est cessée à Sirene depuis le 03/12/2026");
  });

  it("keeps OzInvest at the top on one producer: its expired LEI is never written, and GLEIF is never in its link", () => {
    const ozinvest = fiche("ozinvest");
    expect(ozinvest?.mere).toBeNull();
    expect(hotes("ozinvest", "sources_mere")).toEqual(["www.anderapartners.com", "data.inpi.fr"]);
    expect(producteurs("ozinvest", "sources_mere")).toEqual(["elle-meme", "elle-meme"]);
    expect(ozinvest?.sources_mere.some(estGleif)).toBe(false);
    expect(ozinvest?.sources.some(estGleif)).toBe(false);
    expect(ozinvest?.note).not.toContain("969500DEEXGBJ739U354");
    expect(ozinvest?.note).toContain("échu");
    expect(niveauSources(ozinvest?.sources_mere ?? [])).toBe("probable");
  });

  it("writes Infomaniak SA above Infomaniak Group SA, at the top, with the foundation that keeps the majority of the votes", () => {
    expect(cles("infomaniak-network")).toEqual(["infomaniak-group", "infomaniak-sa"]);
    expect(fiche("infomaniak-group")?.mere).toBe("infomaniak-sa");
    expect(fiche("infomaniak-group")?.controle).toBeUndefined();
    const sa = fiche("infomaniak-sa");
    expect(sa).toMatchObject({ nom: "Infomaniak SA", pays: "CH", mere: null });
    expect(sa?.controle).toContain("Fondation Infomaniak");
    expect(controleSimple("infomaniak-sa", "fr")).toContain("fondation Infomaniak");
    expect(controleSimple("infomaniak-sa", "en")).toContain("Infomaniak Foundation");
    expect(controleSimple("infomaniak-group", "fr")).toBeNull();
    // The identity has two hosts (GLEIF and the group); the link and the top have one: the chain stays « probable ».
    expect(hotes("infomaniak-sa", "sources")).toEqual(["search.gleif.org", "www.infomaniak.com"]);
    expect(hotes("infomaniak-sa", "sources_mere")).toEqual(["www.infomaniak.com"]);
    expect(hotes("infomaniak-group", "sources_mere")).toEqual(["www.infomaniak.com"]);
    expect(chaineDepuisSociete("infomaniak-group", societes)).toMatchObject({
      mere: { cle: "infomaniak-sa", pays: "CH" },
      niveau: "probable",
    });
    // The network of the AS29222 stays « confirmé » for its own seat, and the chain « probable ».
    expect(chaineDepuisAs(29222, tableAs, societes)).toMatchObject({
      niveauAs: "confirmé",
      niveauSociete: "confirmé",
      niveau: "probable",
      mere: { cle: "infomaniak-sa", pays: "CH" },
    });
    // The company comes after the three of version 0.21, and before those of version 0.23.
    expect(aLaPlaceDe(nouvellesV0_22, Object.keys(societes.societes))).toEqual(["infomaniak-sa"]);
  });

  it("gives O2switch a second producer for its identity (its own terms, then the RIPE), its link staying on one", () => {
    const o2 = fiche("o2switch");
    // Its terms date from 2019: since 0.23, the RIPE is the recent second producer.
    expect(hotes("o2switch", "sources")).toEqual([
      "annuaire-entreprises.data.gouv.fr",
      "www.o2switch.fr",
      "rdap.db.ripe.net",
    ]);
    expect(niveauSources(o2?.sources ?? [])).toBe("confirmé");
    expect(hotes("o2switch", "sources_mere")).toEqual(["your.online"]);
    expect(niveauSources(o2?.sources_mere ?? [])).toBe("probable");
    // Never another host of the same family in a list.
    expect(JSON.stringify(o2)).not.toMatch(/clients\.o2switch\.fr|blog\.o2switch\.fr/);
    const chaine = chaineDepuisSociete("o2switch", societes);
    expect(chaine.niveauSociete).toBe("confirmé");
    expect(chaine.niveau).toBe("probable");
    expect(chaine.mere).toMatchObject({ cle: "strikwerda-investments-bv", pays: "NL" });
  });

  it("adds the annual document of Cegedim to the link of Cegedim.cloud without a second producer", () => {
    const liens = fiche("cegedim-cloud")?.sources_mere ?? [];
    expect(liens).toHaveLength(2);
    expect(new Set(liens.map((x) => new URL(x.url).hostname))).toEqual(new Set(["www.cegedim.fr"]));
    expect(niveauSources(liens)).toBe("probable");
    expect(liens.some((x) => x.url.includes("CEGEDIM_URD_2025_ASSEMBLAGE_FR_202604171735.pdf"))).toBe(true);
  });

  it("keeps out of the lists of sources the hosts that are only cited in a note: a financier, a stock exchange, a sister company, a fund", () => {
    for (const cle of ["ecritel", "ecritel-group", "aqua-ray", "nameshield", "smile", "oditop", "odilink", "odigo"]) {
      const liens = [...(fiche(cle)?.sources ?? []), ...(fiche(cle)?.sources_mere ?? [])].map(
        (x) => new URL(x.url).hostname,
      );
      for (const interdit of [
        "siparex.com",
        "six-group.com",
        "namebay.com",
        "esperancia.org",
        "aquaray.com",
        "afnic.fr",
      ]) {
        // Namebay, once in the note of Nameshield only, says who holds it: a source of the link to LADN since 0.23.
        if (cle === "nameshield" && interdit === "namebay.com")
          expect(hotes(cle, "sources_mere"), cle).toEqual(["www.journal-officiel.gouv.fr", "www.namebay.com"]);
        else expect(liens.join(" "), cle).not.toContain(interdit);
      }
    }
    expect(hotes("aqua-ray", "sources_mere")).toEqual(["search.gleif.org"]);
    expect(niveauSources(fiche("aqua-ray")?.sources_mere ?? [])).toBe("probable");
    expect(fiche("aqua-ray")?.note).toContain("Faveod");
    expect(fiche("ecritel")?.note).toContain("Siparex");
    expect(fiche("nameshield")?.note).toContain("LADN");
  });

  it("states the permuted names of iliad Holding and Maya of 01/07/2025, the share of 99,68 % and the 2019 decision on Smile", () => {
    expect(fiche("iliad")?.note).toContain("99,68 %");
    expect(fiche("iliad-holding")?.note).toContain("01/07/2025");
    expect(fiche("iliad-holding")?.note).toContain("HOLDCO II");
    expect(fiche("maya")?.note).toContain("811282789");
    expect(fiche("smile")?.note).toContain("19-DCC-161");
    // Smile's own declaration stays as it was: the decision of 2019 contradicts it in part, it is not a source.
    expect(fiche("smile")?.controle).toBe("personnes physiques, selon GLEIF");
    expect(fiche("thales")?.note).toContain("24-DCC-52");
    expect(fiche("alter-way")?.note).toContain("Smile Corp.");
    expect(fiche("incapsula-inc")?.note).toContain("Delaware");
  });

  it("names no person, and quotes at most fourteen words between « »", () => {
    const cles20 = [
      "celeste",
      "star-investissement",
      "dif-value-add-iv",
      "smile",
      "iliad",
      "iliad-holding",
      "maya",
      "scaleway",
      "thales",
      "incapsula-inc",
      "alter-way",
      "owentis",
      "ozinvest",
      "infomaniak-group",
      "infomaniak-sa",
      "aqua-ray",
      "o2switch",
      "odigo",
      "odilink",
      "oditop",
      "its-integra",
      "its-group",
      "ecritel",
      "ecritel-group",
      "nameshield",
      "cegedim-cloud",
    ];
    const textes = JSON.stringify(
      cles20.map((cle) => fiche(cle)),
      (cle, v) => (cle === "url" ? undefined : v),
    );
    expect(motifsPersonnels(textes)).toEqual([]);
    expect(textes).not.toMatch(/\b(?:M\.|Mme|Monsieur|Madame)\s/);
    for (const cle of cles20) {
      for (const citation of (fiche(cle)?.note ?? "").matchAll(/« ([^»]+) »/g))
        expect((citation[1] ?? "").split(/\s+/).length, `${cle} : ${citation[1]}`).toBeLessThan(15);
    }
  });

  it("keeps the version 0.22 in the method (point 32) and in the registry of the sources (fiches 93 and 94)", () => {
    expect(societes.version).toBe("0.26");
    const brut = JSON.parse(readFileSync("referentiels/societes.json", "utf8")) as { date: string; statut: string };
    expect(brut.date).toBe("2026-12-31");
    // The status says what the table is; the history of its versions is in the method.
    for (const { statut } of [brut, JSON.parse(readFileSync("referentiels/as-societes.json", "utf8")) as typeof brut]) {
      expect(statut).toContain("docs/methode.md, § 9");
      expect(statut).not.toMatch(/\blot \d|\bversion 0\./i);
    }
    expect(readFileSync("docs/methode.md", "utf8")).toContain("32. **Les référentiels 0.22**");
    const registre = readFileSync("docs/sources.md", "utf8");
    expect(registre).toContain("### 93. Siparex (siparex.com)");
    expect(registre).toContain("### 94. SIX Group (six-group.com)");
    expect(registre).toContain("**Lecture du 19/12/2026 (référentiels 0.22 pour les sociétés)**");
    // The hosts that this version reads and cites in a note have a line of the registry.
    for (const hote of ["www.namebay.com", "esperancia.org", "www.aquaray.com", "www.ecritel.fr", "www.cegedim.fr"])
      expect(registre, hote).toContain(hote);
  });
});

// Version 0.23 of the companies, 0.15 of the networks and 0.3 of the relays (23/12/2026, method 0.7): a written
// producer for every source, a second one where there was one, and nothing that rises without it.
describe("the referentials 0.23, 0.15 and 0.3", () => {
  const seul = (sources: Societe["sources"]) => new Set(sources.map((x) => x.producteur)).size < 2;

  it("is kept in the method (point 33) and in the registry of the sources", () => {
    expect(readFileSync("docs/methode.md", "utf8")).toContain("33. **Les référentiels 0.23, 0.15 et 0.3**");
    expect(readFileSync("docs/sources.md", "utf8")).toContain("**Lecture du 23/12/2026 (référentiels 0.23");
    expect(validerReferentiels(cdn, tableAs, societes)).toEqual([]);
  });

  it("adds 29 companies after those of version 0.22, in that order, each with a source read on 23/12/2026; the parent of five is not found, that of four was found since", () => {
    expect(nouvellesV0_23).toHaveLength(29);
    expect(aLaPlaceDe(nouvellesV0_23, Object.keys(societes.societes))).toEqual(nouvellesV0_23);
    for (const cle of nouvellesV0_23)
      expect(
        societes.societes[cle]?.sources.map((x) => x.lu_le),
        cle,
      ).toContain("2026-12-23");
    const sansMere = nouvellesV0_23.filter((cle) => societes.societes[cle]?.mere === MERE_INCONNUE);
    expect([...sansMere].sort()).toEqual(nouvellesSansMereV0_23.filter((cle) => !resolusApres.includes(cle)).sort());
    expect(sansMere).toHaveLength(5);
    for (const cle of sansMere) {
      expect(recherchee(cle), cle).toBe(jourDeRecherche(cle, "2026-12-23"));
      expect(societes.societes[cle]?.note, cle).toMatch(ouvertureDe(cle, "2026-12-23"));
    }
  });

  it("removes five companies and the AS7215, that nothing cites any more", () => {
    expect(SORTIES.societes).toHaveLength(5);
    expect(SORTIES.reseaux).toEqual(["7215"]);
    const contenu = JSON.stringify([societes.societes, tableAs.as, cdn.fournisseurs]);
    for (const cle of SORTIES.societes) {
      expect(societes.societes[cle], cle).toBeUndefined();
      expect(contenu, cle).not.toContain(`"${cle}"`);
    }
    expect(tableAs.as["7215"]).toBeUndefined();
    expect(contenu).not.toContain("AS7215");
    expect(cdn.fournisseurs.flatMap((f) => f.as.map((a) => a.numero))).not.toContain(7215);
  });

  it("changes 44 links, 38 parents found and 6 replaced, each on a source of the day", () => {
    const liens: Record<string, string | null> = {
      "eurofiber-france": "eurofiber-nederland-bv",
      nameshield: "ladn",
      eyona: null,
      alwaysdata: null,
      "sas-valence-914993795": "sas-valence-850607300",
      linkt: "ath",
      "combell-nv": "team-blue-equityco-sarl",
      scalair: "sarl-tressin-931422588",
      "bc-partners-llp": "bcpl-holdings-limited",
      "heart-internet-limited": "total-webhosting-solutions-bv",
      "neuronnexion-scop": null,
      "canal-plus-telecom-sas": "canal-plus-sa",
      "communications-investments-holdings-sro": "corilis-digital-infrastructure-limited",
      "team-blue-carrier-limited": "team-blue-equityco-sarl",
      "apx-integration-sas": "vinci",
      "oracle-corporation": null,
      inherent: "proxima",
      "colt-group-holdings-limited": "shm-lightning-investors-llc",
      "websupport-sro": "team-blue-equityco-sarl",
      "ielo-liazo-services": "ielo-liazo-infrastructure",
      celeonet: "sas-chaponost-938110962",
      "xefi-grand-lyon": "holding-galaxity",
      altinea: null,
      "sitec-corse": null,
      ataraxie: "sas-carcassonne-982903163",
      enix: null,
      "neo-center-est": "data-sup",
      easyteam: "constellation-820764454",
      mezcalito: null,
      "gigalis-gip": null,
      "mono-solutions-aps": null,
      "sedo-gmbh": "united-internet",
      "strato-gmbh": "united-internet",
      "wix-com-ltd": null,
      "sakura-internet-inc": null,
      sucuri: "godaddy-inc",
      "gmo-internet-group": null,
      "groupe-alsatis": null,
      "groupe-itp": "sarl-lyon-429954514",
      alphalink: "telco-developpement",
      "amedia-solutions": null,
      "forcepoint-uk-limited": "panther-commercial-holdings-lp",
      nganalytics: "dupleix-holding",
      "cyllene-its": "cyllene",
    };
    expect(Object.keys(liens)).toHaveLength(44);
    expect(Object.keys(liens).sort()).toEqual([...resolusV0_23, ...deplacesV0_23].sort());
    for (const [cle, mere] of Object.entries(liens)) {
      const s = societes.societes[cle] as AvecRecherche | undefined;
      expect(s, cle).toBeDefined();
      expect(s?.mere, cle).toBe(mere);
      expect(s?.mere_cherchee_le, cle).toBeUndefined();
      // Combell: the page of Register, read on 09/12/2026, already named the head that the table now writes.
      expect(
        s?.sources_mere.map((x) => x.lu_le),
        cle,
      ).toContain(cle === "combell-nv" ? "2026-12-09" : "2026-12-23");
      // A top says its control, a link its parent.
      if (mere === null) expect(s?.controle, cle).toBeDefined();
      else expect(societes.societes[mere], cle).toBeDefined();
    }
  });

  it("rests four links on the record of a lapsed LEI, for want of another document, and their notes say so", () => {
    const perimee = (x: { titre: string }) => /non renouvelée|échue|échu|non renouvelé/.test(x.titre);
    const liens = Object.entries(societes.societes).filter(([, s]) => s.sources_mere.some(perimee));
    expect(liens.map(([cle]) => cle).sort()).toEqual([
      "axess-groupe",
      "axess-online",
      "hostinger-operations",
      "vercara-llc",
    ]);
    for (const [cle, s] of liens) {
      expect(s.sources_mere.map(estGleif), cle).toEqual([true]);
      expect(niveauSources(s.sources_mere), cle).toBe("probable");
      expect(s.note, cle).toContain("Elle reste la seule source du lien");
    }
    // Nowhere else, for a company: seventeen identities lost that record on 23/12/2026.
    expect(Object.entries(societes.societes).filter(([, s]) => s.sources.some(perimee))).toEqual([]);
    for (const cle of [
      "f5-inc",
      "actimage-consulting",
      "hostinger-operations",
      "colt-technology-services-group-limited",
      "equinix-emea-acquisition-enterprises-bv",
      "axess-online",
      "sas-valence-914993795",
      "adista",
      "etix-everywhere-holding-france",
      "vercara-llc",
      "gtt-communications-inc",
      "axess-groupe",
      "nazwa-pl-sp-z-o-o",
      "meralm-bidco-ab",
      "host-europe-gmbh",
      "cnova",
      "gmo-internet-group",
    ]) {
      expect(societes.societes[cle]?.sources.length, cle).toBeGreaterThan(0);
      expect(societes.societes[cle]?.sources.some(estGleif), cle).toBe(false);
      expect(societes.societes[cle]?.lei, cle).toBeUndefined();
    }
  });

  it("counts the record of a lapsed LEI for no network either", () => {
    // The status of the table says it of its version 0.15: « les fiches LEI échues sont retirées ».
    const perimes = Object.entries(tableAs.as).filter(([, l]) =>
      l.sources.some((x) => estGleif(x) && /non renouvelé|échu/.test(x.titre)),
    );
    expect(perimes.map(([n]) => n)).toEqual([]);
  });

  it("links each of the ten relays to the company that its documents name, by two producers for nine of them", () => {
    expect(Object.fromEntries(cdn.fournisseurs.map((f) => [f.id, f.societe]))).toEqual({
      cloudflare: "cloudflare-inc",
      fastly: "fastly-inc",
      akamai: "akamai-international-bv",
      imperva: "imperva-inc",
      radware: "radware-ltd",
      f5: "f5-inc",
      "orange-cdn": "orange",
      bunny: "bunnyway",
      gcore: "g-core-labs-sa",
      ogo: "ogo-security",
    });
    for (const f of cdn.fournisseurs) {
      expect(societes.societes[f.societe], f.id).toBeDefined();
      expect(niveauSources(f.sources_societe ?? []), f.id).toBe(f.id === "ogo" ? "probable" : "confirmé");
    }
  });

  it("never goes back: at most 57 identities and 45 networks with one producer, and parents not found for 90 companies of before version 0.24 and 106 of that version", () => {
    const identites = Object.keys(societes.societes).filter((cle) => seul(societes.societes[cle]?.sources ?? []));
    const reseaux = Object.keys(tableAs.as).filter((n) => seul(tableAs.as[n]?.sources ?? []));
    const sansMere = Object.entries(societes.societes).filter(
      ([cle, s]) => s.mere === MERE_INCONNUE && !nouvellesV0_24.includes(cle),
    );
    const sansMereV0_24 = nouvellesV0_24.filter((cle) => societes.societes[cle]?.mere === MERE_INCONNUE);
    // 48, nine holding companies that no recent document names beside Sirene, and one American host.
    expect(identites.length).toBeLessThanOrEqual(57);
    expect(reseaux.length).toBeLessThanOrEqual(45);
    expect(sansMere.length).toBeLessThanOrEqual(90);
    expect(sansMereV0_24.length).toBeLessThanOrEqual(106);
    // Which ones, exactly: one that finds its second producer leaves its list, none enters it unseen.
    expect(identites).toEqual([
      "infomaniak-group",
      "cloudflare-london-llc",
      "your-world-finco-i-bv",
      "your-world-finco-ii-bv",
      "antin-elephant-bidco-bv",
      "gtt-communications-inc",
      "stonebridge-communications-ad-skopje",
      "gva-cote-d-ivoire-sas",
      "hangzhou-alibaba-advertising",
      "meralm-bidco-ab",
      "on-line-ltd",
      "proton-foundation",
      "gulfsat-madagascar",
      "woodynet-inc",
      "cybercon-inc",
      "opt-polynesie-francaise",
      "iron-mountain-data-center",
      "n-able-inc",
      "lion-resources-inc",
      "handy-networks-llc",
      "paratus-telecommunications-limited",
      "ibm-cloud",
      "pt-graha-multimedia-nusantara",
      "glesys-sweden-ab",
      "cogent-communications-holdings",
      "claranet-holdings-limited",
      "claranet-international-limited",
      "zayo-group-holdings",
      "enflow-bv",
      "ihs-kurumsal-teknoloji-hizmetleri",
      "weebly-inc",
      "cloudie-limited",
      "owgels-international-limited",
      "unified-layer",
      "confluence-networks-inc",
      "luogelang-france-limited",
      "pt-infinys-system-indonesia",
      "cnova",
      "watch-bidco",
      "delta-hightech-ltd",
      "nucdn-llc",
      "ladn",
      "shm-lightning-investors-llc",
      "team-blue-equityco-sarl",
      "panther-commercial-holdings-lp",
      "constellation-820764454",
      "kaori-finance",
      "network-data-center-host-inc",
      "it-investissement",
      "ssf1",
      "ssf",
      "eywa",
      "anthea-developpement",
      "kwaoo",
      "netensia-investissements",
      "hanah",
      "redhalo-jersey-topco-limited",
    ]);
    expect(reseaux.map(Number)).toEqual([
      42, 3356, 7393, 7643, 8368, 8426, 8860, 12025, 12574, 15830, 19905, 20940, 21342, 21499, 22808, 23393, 27647,
      30238, 30475, 33322, 33763, 36351, 36924, 37963, 38505, 40034, 41637, 42655, 42708, 46606, 47846, 48823, 49126,
      55933, 58397, 131392, 131965, 135097, 139880, 201595, 209242, 209626, 328126, 328411, 328853,
    ]);
  });
});

// Version 0.24 of the companies, 0.16 of the networks and 0.4 of the relays (24/12/2026, method 0.7).
describe("the referentials 0.24, 0.16 and 0.4", () => {
  it("writes eight parents read in the documents that the companies filed at the INPI, each at one producer", () => {
    const chaines: Record<string, string[]> = {
      adista: ["inherent", "proxima"],
      "agora-calyce": ["e-nergys-holding", "socomec-holding"],
      "data-sup": ["trustteam-sas"],
      "holding-galaxity": ["uneexy", "fordhill"],
      ipgarde: ["kaori-finance"],
      mediactive: ["zoreole-group"],
      "oci-cloud": ["groupe-oci", "oci-sas"],
      "star-investissement": ["quasar-bidco", "dif-value-add-iv"],
    };
    expect(Object.keys(chaines).sort()).toEqual([...resolusV0_24].sort());
    for (const [cle, attendue] of Object.entries(chaines)) {
      const s = societes.societes[cle] as AvecRecherche | undefined;
      expect(cles(cle), cle).toEqual(attendue);
      expect(s?.mere_cherchee_le, cle).toBeUndefined();
      expect(
        s?.sources_mere.map((x) => new URL(x.url).hostname),
        cle,
      ).toEqual(["data.inpi.fr"]);
      expect(niveauSources(s?.sources_mere ?? []), cle).toBe("probable");
    }
    // A document of 2018 says its age.
    expect(societes.societes["ipgarde"]?.sources_mere[0]?.titre).toContain("document de huit ans");
  });

  it("sees OGO Security in front of a site by the alias that its documentation gives, on whatever network it is", () => {
    const vu = detecterCdn(["p1-ogo-euw2.shield.ogosecurity.com"], [], [16276], cdn);
    expect(vu).toMatchObject({ niveau: "confirmé" });
    expect(cdn.fournisseurs.find((f) => f.id === "ogo")).toMatchObject({ as: [], listes_plages: [] });
    expect(societes.societes["ogo-security"]).toMatchObject({ pays: "FR", mere: MERE_INCONNUE });
  });

  it("adds 159 networks and 171 companies, each company with a network or above one that has a network", () => {
    // The lists say all that comes after version 0.23: nothing enters the tables unseen.
    const lignes = readFileSync("referentiels/as-societes.json", "utf8").matchAll(/^ {4}"(\d+)": \{/gm);
    expect(asV0_24).toEqual([...lignes].map((m) => m[1]).slice(355));
    const societesDuFichier = Object.keys(societes.societes);
    expect(nouvellesV0_24).toEqual(
      societesDuFichier.slice(societesDuFichier.indexOf("bunnyway") + 1, -nouvellesV0_26.length),
    );
    expect(asV0_24).toHaveLength(159);
    expect(nouvellesV0_24).toHaveLength(171);
    const utiles = new Set(
      asV0_24.flatMap((n) => {
        const cle = tableAs.as[n]?.societe ?? "";
        return [cle, ...cles(cle)];
      }),
    );
    const deParents = [...resolusV0_24, ...resolusInpi].flatMap((cle) => cles(cle));
    expect(nouvellesV0_24.filter((cle) => !utiles.has(cle) && !deParents.includes(cle))).toEqual(["ogo-security"]);
  });

  it("links the foreign networks to the company of their holder, and to a parent only when a document names it", () => {
    const chaines: Record<string, string[]> = {
      "204800": ["hosting-holding-germany-bidco-gmbh"],
      "200083": ["enix-limited"],
      "31242": ["iliad-holding", "maya"],
      "6758": ["njj-holding"],
      "9008": ["post-luxembourg"],
      "39642": ["norlys-amba"],
      "2914": ["ntt-corp"],
      "26496": ["godaddy-inc"],
    };
    for (const [n, attendue] of Object.entries(chaines)) {
      const cle = tableAs.as[n]?.societe ?? "";
      expect(cles(cle), n).toEqual(attendue);
      expect(niveauSources(societes.societes[cle]?.sources_mere ?? []), n).toBe("probable");
    }
    // Two companies called Enix: the British one and the French one keep an entry each.
    expect(societes.societes["enix-limited"]?.pays).toBe("GB");
    expect(societes.societes["enix"]?.pays).toBe("FR");
    expect(natureDe(societes.societes["cern"]?.controle ?? null)).toBe("internationale");
    expect(natureDe(societes.societes["post-luxembourg"]?.controle ?? null)).toBe("etablissement");
    // At the British register, only the entry of a company is a source: none for these three, whose parent is not found.
    for (const cle of ["privatebyte-ltd", "web-wiz-ltd", "safenames-ltd"])
      expect(societes.societes[cle], cle).toMatchObject({ mere: MERE_INCONNUE, sources_mere: [] });
  });

  it("says in its title that a list of subsidiaries is not certified", () => {
    const listes = Object.values(societes.societes)
      .flatMap((s) => s.sources_mere)
      .filter((x) => /annexe 21/.test(x.titre));
    expect(listes).toHaveLength(11);
    for (const x of listes) expect(x.titre).toContain("cette liste n'est pas certifiée");
  });

  it("never puts a company at the top because its documents are silent, too old or contradicted", () => {
    // The parent of its group, by its accounts, which do not say who holds it; a deed of more than six years; a sole
    // shareholder whom no document names; a parent that the register of today contradicts.
    for (const cle of ["socomec-holding", "oci-sas", "kwaoo", "trustteam-sas", "constellation-820764454"])
      expect(societes.societes[cle], cle).toMatchObject({ mere: MERE_INCONNUE, sources_mere: [] });
  });

  it("writes what the filings read on 25/12/2026 say, each at one producer, and never a name of a person", () => {
    const liens: Record<string, string[]> = {
      hexatom: ["it-investissement"],
      "plt-connectic": ["ssf1", "ssf"],
      "entreprise-decima": ["sarl-saint-laurent-blangy-347984080"],
      pexys: ["pexys-group"],
      aerlink: ["eywa"],
      caplaser: ["anthea-developpement", "groupe-itp", "sarl-lyon-429954514"],
      "k-net": ["kwaoo"],
      "mct-sas": ["bdev-groupe-numains"],
      netensia: ["netensia-investissements"],
      lanetcie: ["hanah"],
    };
    for (const cle of resolusInpi) {
      expect(cles(cle), cle).toEqual(liens[cle] ?? []);
      expect(new Set(hotes(cle, "sources_mere")), cle).toEqual(new Set(["data.inpi.fr"]));
      expect(niveauSources(societes.societes[cle]?.sources_mere ?? []), cle).toBe("probable");
      if (cle === "k-net") expect(chaineDepuisSociete(cle, societes).niveau).toBe("non déterminé");
      else expect(chaineDepuisSociete(cle, societes), cle).toMatchObject({ categorie: "France", niveau: "probable" });
      // A top says how many hold it, and nothing that could name them.
      if (liens[cle] === undefined)
        expect(societes.societes[cle]?.controle, cle).toMatch(
          /^(?:personnes physiques \((?:deux|trois) associés|une personne physique, )/,
        );
    }
    // What was read without a name leaves the chain open.
    for (const cle of recherchesInpi) {
      expect(societes.societes[cle]?.mere, cle).toBe(MERE_INCONNUE);
      expect(societes.societes[cle]?.note, cle).toContain("l'INPI");
    }
    const textes = JSON.stringify(
      [...resolusInpi, ...recherchesInpi, ...nouvellesV0_24].map((cle) => societes.societes[cle]),
    );
    expect(textes).not.toMatch(/\b(?:M\.|Mme|Monsieur|Madame)\s/);
  });
});

// Version 0.26 of the companies and 0.18 of the networks (31/12/2026, method 0.7).
describe("the referentials 0.26 and 0.18", () => {
  it("takes One.com A/S to a head in Jersey, outside the EU, « probable »: its group alone says it", () => {
    expect(Object.keys(societes.societes).slice(-nouvellesV0_26.length)).toEqual(nouvellesV0_26);
    expect(cles("one-com-as")).toEqual(nouvellesV0_26);
    expect(chaineDepuisSociete("one-com-as", societes)).toMatchObject({
      mere: { cle: "redhalo-jersey-topco-limited", pays: "JE" },
      categorie: "Europe hors UE",
      niveau: "probable",
    });
    for (const cle of ["one-com-as", ...nouvellesV0_26])
      expect(
        societes.societes[cle]?.sources_mere.map((x) => x.producteur),
        cle,
      ).toEqual(["elle-meme"]);
    // A management company is no link, and a decision of more than two years is no second producer of the top.
    expect(societes.societes["redhalo-jersey-topco-limited"]).toMatchObject({ mere: null });
    expect(societes.societes["redhalo-jersey-topco-limited"]?.controle).toContain("des fonds gérés par Cinven");
  });

  it("proves the network of Hostinger twice, and leaves its parent « probable »", () => {
    expect(tableAs.as["47583"]?.sources.map((x) => x.producteur)).toEqual(["ripe", "elle-meme"]);
    expect(chaineDepuisSociete("hostinger-operations", societes).niveau).toBe("probable");
  });

  it("names the parent of Alpilink Cloud as it is called today, under the same key", () => {
    expect(societes.societes["jb-concept"]?.nom).toBe("Alpilink");
    expect(niveauSources(societes.societes["jb-concept"]?.sources ?? [])).toBe("confirmé");
    expect(chaineDepuisSociete("alpilink-cloud-sas", societes).mere).toBeNull();
  });

  it("writes no parent for Contabo GmbH: a shareholder proves no top, and a management company is no link", () => {
    const s = societes.societes["contabo-gmbh"];
    expect(s).toMatchObject({ mere: MERE_INCONNUE, sources_mere: [] });
    expect(s?.note).toContain("Cité ici, non compté.");
  });
});
