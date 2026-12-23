// A country's page (D.2, R7): the companies whose ultimate parent has its seat there, and the domains they serve, from
// the day's indexes (index/pays.json, checked here; index/exploitants.json, read by radiographie.ts). Pure.
import type { Langue } from "@/lib/i18n/langue";
import pays from "@/referentiels/pays.json";
import type { IndexSocietes, SocieteIndex } from "./radiographie";

/** A country's address: its French name without accents, apostrophes or spaces (« etats-unis »), in both languages. */
export function slugPays(nom: string): string {
  return nom
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const PAR_SLUG = new Map(pays.pays.map((p) => [slugPays(p.fr), { code: p.a2, nom: p.fr, en: p.en }]));
/** Every country of the referential has its page, with or without a domain: the slugs prepared at build. */
export const SLUGS_PAYS: readonly string[] = [...PAR_SLUG.keys()];
const HORS_UE = new Set(pays.pays.filter((p) => !p.ue).map((p) => p.a2));
const PAR_CODE = new Map(pays.pays.map((p) => [p.a2, { slug: slugPays(p.fr), nom: p.fr }]));
const NOM_PAR_CODE = new Map(pays.pays.map((p) => [p.a2, { fr: p.fr, en: p.en }]));

/** The country an address names, with its name in a language (plan K), or null. */
export function paysDuSlug(slug: string, langue: Langue = "fr"): { code: string; nom: string } | null {
  const p = PAR_SLUG.get(slug);
  return p === undefined ? null : { code: p.code, nom: langue === "en" ? p.en : p.nom };
}
/** Is the country outside the European Union (the referential of countries)? */
export const paysHorsUE = (code: string): boolean => HORS_UE.has(code);
/**
 * Is a company, or the parent that owns it, headquartered outside the European Union? Its own headquarters is enough,
 * even when its parent was not found and no headquarters is retained for it.
 */
export function siegeHorsUE(s: Pick<SocieteIndex, "categorie" | "pays">): boolean {
  if (s.categorie === "non déterminé") return paysHorsUE(s.pays);
  return s.categorie === "Europe hors UE" || s.categorie === "hors d'Europe";
}
/** A country's address, from its ISO code, or null. */
export const slugDuCode = (code: string): string | null => PAR_CODE.get(code)?.slug ?? null;

/** index/pays.json, checked: for each country (ISO code), its domains, and those of the « État » perimeter. */
export function lireIndexPays(valeur: unknown): Map<string, { domaines: number; domainesEtat: number }> | null {
  if (typeof valeur !== "object" || valeur === null || Array.isArray(valeur)) return null;
  const index = new Map<string, { domaines: number; domainesEtat: number }>();
  const entier = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : null);
  for (const [code, brut] of Object.entries(valeur as Record<string, unknown>)) {
    if (!/^[A-Z]{2}$/.test(code) || typeof brut !== "object" || brut === null) continue;
    const o = brut as Record<string, unknown>;
    const domaines = entier(o["domaines"]);
    const domainesEtat = entier(o["domainesEtat"]);
    if (domaines !== null && domainesEtat !== null) index.set(code, { domaines, domainesEtat });
  }
  return index;
}

/** A country's name in a language, from its ISO code, or null. */
export function nomDuPays(code: string, langue: Langue): string | null {
  const p = NOM_PAR_CODE.get(code);
  return p === undefined ? null : langue === "en" ? p.en : p.fr;
}

/**
 * The companies tied to a country whose retained seat is elsewhere: those that have their own seat there
 * and those whose parent company has its seat there, the farther seat having been retained. They are not on the country's
 * list, which is of the retained seats, and they would otherwise be nowhere on its page. A company whose parent was not
 * found has no retained seat (its own country is never ranked): it is on no country's list and not on this one either.
 * In alphabetical order of names.
 */
export function societesLiees(code: string, societes: IndexSocietes): [string, SocieteIndex][] {
  const ordre = new Intl.Collator("fr", { sensitivity: "base", numeric: true });
  return [...societes]
    .filter(([, s]) => s.paysRetenu !== null && s.paysRetenu !== code && (s.pays === code || s.paysMere === code))
    .sort(([, a], [, b]) => ordre.compare(a.nom, b.nom));
}

/** The companies whose ultimate parent has its seat in a country, in alphabetical order of their names (French). */
export function societesDuPays(code: string, societes: IndexSocietes): [string, SocieteIndex][] {
  const ordre = new Intl.Collator("fr", { sensitivity: "base", numeric: true });
  return [...societes].filter(([, s]) => s.paysRetenu === code).sort(([, a], [, b]) => ordre.compare(a.nom, b.nom));
}
