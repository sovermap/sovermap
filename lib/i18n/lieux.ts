// « In » a place, in each language: « en France », « aux États-Unis », « dans l’Aube »; « in France », « in the United
// States ». French says it with a preposition that depends on the name: the tables below give it for every country of the
// referential (referentiels/pays.json) and every région and département, by their codes; tests/lieux.test.ts holds them
// to the day's names. A place that the tables do not know gives null: the sentence is then written without it.
import pays from "@/referentiels/pays.json" with { type: "json" };
import type { Langue } from "./langue";

const table = (groupes: Readonly<Record<string, string>>): ReadonlyMap<string, string> =>
  new Map(Object.entries(groupes).flatMap(([avant, codes]) => codes.split(" ").map((code) => [code, avant] as const)));

/** The words before a country's French name. */
const AVANT_LE_PAYS = table({
  "en ":
    "AD AF AL AM AO AQ AR AT AU AZ BA BE BG BO BY CD CF CH CI CN CO CZ DE DO DZ EC EE EG ER ES ET FI FM FR GE GM GN GP " +
    "GQ GR GW HR HT HU ID IE IL IN IQ IR IS IT JM JO KP KR LT LV LY MD MK MN MQ MR MY NA NC NO NZ PF PG PL PS RO RS RU " +
    "SA SE SI SK SL SO SY SZ TH TN TR TZ UA UG UY UZ ZA ZM",
  "au ":
    "BD BF BI BJ BN BR BT BW BZ CA CG CL CM CR CV DK EH GA GB GH GL GT GY HN JP KE KG KH KW KZ LA LB LI LK LR LS LU MA " +
    "ME ML MM MW MX MZ NE NG NI NP PA PE PK PT PY QA RW SD SJ SN SR SS TD TG TJ TL TM VE VN VU YE ZW",
  "aux ": "AE AS AX BM BS CC CK FJ FK FO GS HM KM KY MH MP MV NL PH PN PW SB SC TC TO UM US VG VI WS",
  "à ": "AG AI AW BH BL BQ CU CW CY DJ GG GI GU HK JE KI KN LC MC MF MG MO MS MT MU NR NU OM PM PR RE SG SH SM ST SX TK TT TV TW VC WF YT",
});
/** The countries whose name itself changes inside a sentence. */
const LE_PAYS_ENTIER: ReadonlyMap<string, string> = new Map([
  ["BB", "à la Barbade"],
  ["BV", "à l’île Bouvet"],
  ["CX", "à l’île Christmas"],
  ["DM", "à la Dominique"],
  ["GD", "à la Grenade"],
  ["GF", "en Guyane"],
  ["IM", "à l’île de Man"],
  ["IO", "dans le Territoire britannique de l’océan Indien"],
  ["NF", "à l’île Norfolk"],
  ["SV", "au Salvador"],
  ["TF", "dans les Terres australes et antarctiques françaises"],
  ["VA", "au Vatican"],
]);
/** The countries whose English name takes « the » after « in ». */
const AVEC_THE: ReadonlySet<string> = new Set(
  "AE AX BS CC CD CF CK DO FK FO GB IM IO KM KR KY MH MP MV NL PH PN SB TC TF UM US VG VI".split(" "),
);

const NOMS: ReadonlyMap<string, { fr: string; en: string }> = new Map(
  pays.pays.map((p) => [p.a2, { fr: p.fr, en: p.en }]),
);

/** « en France », « in the United States »; null for a code that is no country's. */
export function dansLePays(code: string | null, langue: Langue): string | null {
  const nom = code === null ? undefined : NOMS.get(code);
  if (code === null || nom === undefined) return null;
  if (langue === "en") return `in ${AVEC_THE.has(code) ? "the " : ""}${nom.en}`;
  const avant = AVANT_LE_PAYS.get(code);
  return LE_PAYS_ENTIER.get(code) ?? (avant === undefined ? null : `${avant}${nom.fr}`);
}

/** The words before the name of a région, by its INSEE code. */
const AVANT_LA_REGION = table({
  "en ": "01 02 03 11 24 27 28 53 75 76 84 93 94",
  "dans le ": "44",
  "dans les ": "32 52",
  "à ": "04 06",
});
/** The words before the name of a département or of an overseas collectivity, by its INSEE code. */
const AVANT_LE_DEPARTEMENT = table({
  "en ":
    "07 09 16 17 19 21 24 28 2A 2B 31 33 35 37 38 41 43 44 47 48 49 52 53 54 57 70 71 73 74 76 77 82 85 87 93 971 972 973 " +
    "987 988",
  "dans l’": "01 02 03 10 11 12 27 34 36 60 61 89 91",
  "dans le ": "14 15 18 25 29 30 32 39 45 46 56 59 62 63 67 68 69 81 83 84 90 94 95",
  "dans la ": "23 26 42 50 51 55 58 72 80 86",
  "dans les ": "04 05 06 08 13 22 40 64 65 66 78 79 88 92",
  "à ": "75 974 975 976 977 978 986",
});

/** The code of a département of mainland France and Corsica, Paris apart. */
const DEPARTEMENT_DE_METROPOLE = /^(?!75$)(?:\d{2}|2[AB])$/;

/**
 * « en Bretagne », « dans l’Aube », « in the département of Aube » (« in Doubs » alone reads as a slip); null when the
 * code is not one of the tables'.
 */
export function dansLeTerritoire(
  genre: "region" | "departement",
  { code, nom }: { code: string; nom: string },
  langue: Langue,
): string | null {
  if (langue === "en")
    return `in ${genre === "region" || !DEPARTEMENT_DE_METROPOLE.test(code) ? "" : code === "90" ? "the " : "the département of "}${nom.replace(/^La Réunion$/, "Réunion")}`;
  const avant = (genre === "region" ? AVANT_LA_REGION : AVANT_LE_DEPARTEMENT).get(code);
  return avant === undefined ? null : `${avant}${nom}`;
}
