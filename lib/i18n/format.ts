// The formats of numbers, dates and times for the site (DESIGN.md § 6), in each language. In French: a narrow no-break
// space between thousands, before « % » and before a unit, so that a value is never cut in the middle; a decimal comma;
// dates as 21/11/2026 in a table and as 21 novembre 2026 in a sentence (the UTC day). In English (plan K): a comma between
// thousands and a decimal point (1,435; 7.0%), a no-break space before a unit, dates as 21 November 2026, never cut.
// Times in UTC.
import type { Langue } from "./langue";

/** The narrow no-break space (U+202F) and the no-break space (U+00A0). */
const FINE = String.fromCharCode(0x202f);
const INSECABLE = String.fromCharCode(0xa0);

/**
 * A number formatter of a locale and a count of decimals, made once: building an `Intl.NumberFormat` costs far more than
 * using it (the territories' map formats dozens of numbers at each choice: measured on a phone profile, 04/12/2026).
 */
const FORMATEURS = new Map<string, Intl.NumberFormat>();
function formateur(langue: string, decimales: number): Intl.NumberFormat {
  const cle = `${langue}/${decimales}`;
  let f = FORMATEURS.get(cle);
  if (f === undefined) {
    f = new Intl.NumberFormat(langue, { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
    FORMATEURS.set(cle, f);
  }
  return f;
}

/** 101827 → « 101 827 »; 0.054 with 3 decimals → « 0,054 ». */
export function nombre(n: number, decimales = 0): string {
  return formateur("fr-FR", decimales).format(n).replace(/\s/g, FINE);
}

/** 1.11 → « 1,11 % ». */
export const pourcent = (n: number, decimales = 2): string => `${nombre(n, decimales)}${FINE}%`;

/** 189 → « 189 min ». */
export const minutes = (n: number): string => `${nombre(n)}${FINE}min`;

const jour = (iso: string): Date | null => {
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00Z` : iso);
  return Number.isNaN(d.getTime()) ? null : d;
};
const deux = (n: number) => String(n).padStart(2, "0");

/** « 2026-11-21 », or an ISO time → « 21/11/2026 » (its UTC day); an unreadable value → « ». */
export function dateFr(iso: string): string {
  const d = jour(iso);
  return d === null ? "" : `${deux(d.getUTCDate())}/${deux(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

/** An ISO time → « 21:18 » (UTC); an unreadable value → « ». */
export function heureUtc(iso: string): string {
  const d = jour(iso);
  return d === null ? "" : `${deux(d.getUTCHours())}:${deux(d.getUTCMinutes())}`;
}

const MOIS_FR = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
] as const;

/** The day as a French sentence says it: « 21 novembre 2026 », « 1er janvier 2027 », never cut. */
export function dateFrDite(iso: string): string {
  const d = jour(iso);
  if (d === null) return "";
  const quantieme = d.getUTCDate();
  return `${quantieme === 1 ? "1er" : quantieme}${INSECABLE}${MOIS_FR[d.getUTCMonth()] ?? ""}${INSECABLE}${d.getUTCFullYear()}`;
}

/**
 * What two days have in common is said once: « du 11 au 23 décembre 2026 », « du 28 novembre au 23 décembre 2026 »,
 * « du 30 décembre 2026 au 2 janvier 2027 ». An unreadable day gives « ».
 */
function intervalle(debut: string, fin: string, dire: (iso: string) => string, [du, au]: readonly [string, string]) {
  const [a, b] = [jour(debut), jour(fin)];
  if (a === null || b === null) return "";
  const memeAnnee = a.getUTCFullYear() === b.getUTCFullYear();
  const mots = dire(debut).split(INSECABLE);
  const dits = !memeAnnee ? mots : a.getUTCMonth() === b.getUTCMonth() ? mots.slice(0, 1) : mots.slice(0, 2);
  return `${du}${INSECABLE}${dits.join(INSECABLE)} ${au}${INSECABLE}${dire(fin)}`;
}

/** An ISO time as a French sentence says it: « 11 h 04 » (UTC), never cut. */
export function heureFrDite(iso: string): string {
  const d = jour(iso);
  return d === null ? "" : `${d.getUTCHours()}${INSECABLE}h${INSECABLE}${deux(d.getUTCMinutes())}`;
}

const CHIFFRES_FR = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf"] as const;
const CHIFFRES_EN = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"] as const;

/** 101827 → « 101,827 »; 0.054 with 3 decimals → « 0.054 ». */
export function nombreEn(n: number, decimales = 0): string {
  return formateur("en-GB", decimales).format(n);
}

/** 7 with 1 decimal → « 7.0% ». */
export const pourcentEn = (n: number, decimales = 2): string => `${nombreEn(n, decimales)}%`;

/** 189 → « 189 min ». */
export const minutesEn = (n: number): string => `${nombreEn(n)}${INSECABLE}min`;

/**
 * The English months, written here: `Intl.DateTimeFormat("en-GB", …)` took some 15 ms to build, in a task of the page's
 * first seconds (it was a constant of this module, made at its load), for a day written in three words (measured in Edge
 * on the home, 05/12/2026). `tests/i18n-format.test.ts` proves the same words as Intl's for every day from 2020 to 2035.
 */
const MOIS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** « 2026-11-21 », or an ISO time → « 21 November 2026 » (its UTC day, never cut); an unreadable value → « ». */
export function dateEn(iso: string): string {
  const d = jour(iso);
  return d === null
    ? ""
    : `${d.getUTCDate()}${INSECABLE}${MOIS_EN[d.getUTCMonth()] ?? ""}${INSECABLE}${d.getUTCFullYear()}`;
}

/** The same with the month cut to three letters, for a column of a narrow table: « 14 Dec 2026 ». */
export function dateEnCourte(iso: string): string {
  const d = jour(iso);
  return d === null
    ? ""
    : `${d.getUTCDate()}${INSECABLE}${(MOIS_EN[d.getUTCMonth()] ?? "").slice(0, 3)}${INSECABLE}${d.getUTCFullYear()}`;
}

/** The formats of a language. */
export type Formats = {
  nombre: (n: number, decimales?: number) => string;
  pourcent: (n: number, decimales?: number) => string;
  minutes: (n: number) => string;
  date: (iso: string) => string;
  /** For a narrow column: the same day, in less room. */
  dateCourte: (iso: string) => string;
  /** In a sentence that holds no larger number: in words up to nine (« deux », « two »), else as `nombre` writes it. */
  nombreDit: (n: number) => string;
  /** In a sentence: the day in full words, and the hour (« 21 novembre 2026 », « 11 h 04 »; « 21 November 2026 », « 11:04 »). */
  dateDite: (iso: string) => string;
  heureDite: (iso: string) => string;
  /** From one day to another, in a sentence: « du 11 au 23 décembre 2026 », « from 11 to 23 December 2026 ». */
  intervalleDit: (debut: string, fin: string) => string;
};

const FORMATS: Readonly<Record<Langue, Formats>> = {
  fr: {
    nombre,
    nombreDit: (n) => CHIFFRES_FR[n] ?? nombre(n),
    pourcent,
    minutes,
    date: dateFr,
    dateCourte: dateFr,
    dateDite: dateFrDite,
    heureDite: heureFrDite,
    intervalleDit: (debut, fin) => intervalle(debut, fin, dateFrDite, ["du", "au"]),
  },
  en: {
    nombre: nombreEn,
    nombreDit: (n) => CHIFFRES_EN[n] ?? nombreEn(n),
    pourcent: pourcentEn,
    minutes: minutesEn,
    date: dateEn,
    dateCourte: dateEnCourte,
    dateDite: dateEn,
    heureDite: heureUtc,
    intervalleDit: (debut, fin) => intervalle(debut, fin, dateEn, ["from", "to"]),
  },
};

/** The formats of a language: the French ones above, or the English ones. */
export const formats = (langue: Langue): Formats => FORMATS[langue];

/**
 * A name shortened for a description (the engines show about 155 characters): cut at a space, « … » added, never in the
 * middle of a word; unchanged when it fits.
 */
export function abrege(texte: string, max: number): string {
  if (texte.length <= max) return texte;
  const coupe = texte.slice(0, max - 1);
  const espace = coupe.lastIndexOf(" ");
  return `${(espace > max / 2 ? coupe.slice(0, espace) : coupe).trimEnd()}…`;
}
