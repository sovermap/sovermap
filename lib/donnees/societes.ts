// The companies' pages (D.2, R9): the list of the companies that host or deliver the measured sites, and each company's
// page, from the day's indexes (index/exploitants.json, read by lib/donnees/radiographie.ts; index/exploitants/<key>.json,
// read here), checked at the border. Pure.
import type { Regles } from "@/lib/adresse-propre";
import type { Ministere } from "./ministeres";
import type { SocieteIndex } from "./radiographie";

/** A key of the referentials: what a company's address carries (/societes/<key>). */
export const estCleSociete = (cle: string): boolean => /^[a-z0-9-]{1,100}$/.test(cle);

/** index/exploitants/<key>.json, checked: the registered domains the company serves, or null. */
export function lireDomainesSociete(valeur: unknown, cle: string): string[] | null {
  if (typeof valeur !== "object" || valeur === null || Array.isArray(valeur)) return null;
  const o = valeur as Record<string, unknown>;
  if (o["exploitant"] !== cle || !Array.isArray(o["domaines"])) return null;
  return (o["domaines"] as unknown[])
    .filter((d): d is string => typeof d === "string" && d.length <= 253 && /^[a-z0-9_.-]+$/.test(d))
    .slice(0, 100_000);
}

/**
 * The keys of a company's address, in this order (G.9): the view of its list (the « État » perimeter's domains, or the
 * others; every domain has no key), then the page of the list past the first, written as a number.
 */
export const REGLES_SOCIETE: Regles = {
  perimetre: (valeur) => (valeur === "etat" || valeur === "autres" ? valeur : null),
  page: (valeur) => (/^[1-9]\d{0,5}$/.test(valeur) && valeur !== "1" ? valeur : null),
};

/** The views of a long list (F.5): every domain, the « État » perimeter's, or the others. */
export type FiltrePerimetre = "tout" | "etat" | "autres";

/** The view an address asks for (its values are those kept by REGLES_SOCIETE); every domain when it names none. */
export function filtreDe(valeurs: Readonly<Record<string, string>>): FiltrePerimetre {
  const valeur = valeurs["perimetre"];
  return valeur === "etat" || valeur === "autres" ? valeur : "tout";
}

/** A page of a company's list by its own French address: the first page of every domain has no query. */
export function adresseSociete(cle: string, page: number, filtre: FiltrePerimetre = "tout"): string {
  const requete = new URLSearchParams();
  if (filtre !== "tout") requete.append("perimetre", filtre);
  if (page !== 1) requete.append("page", String(page));
  return requete.size === 0 ? `/societes/${cle}` : `/societes/${cle}?${requete.toString()}`;
}

/** The domains of a list that belong to a view: the « État » ones are those of the day's set. */
export function filtrerPerimetre(
  domaines: readonly string[],
  etat: ReadonlySet<string>,
  filtre: FiltrePerimetre,
): string[] {
  if (filtre === "tout") return [...domaines];
  return domaines.filter((d) => etat.has(d) === (filtre === "etat"));
}

/**
 * Whether a list has views: some of its domains are of the « État » perimeter, and some are not. A view of a list that
 * has none would be empty (or the whole list again): its address leads to the list's own.
 */
export function aDesVues(total: number, nombreEtat: number): boolean {
  return nombreEtat > 0 && nombreEtat < total;
}

/** A ministry with how many of a list's domains the Référentiel links to it. */
export type MinistereCompte = { ministere: Ministere; nombre: number };

/**
 * The ministries to which the domains of a list are linked, with how many each, in alphabetical order like the list of
 * the ministries (French collation): a list, never a ranking, and none left out. The Référentiel links a domain to the
 * ministries of its offices: a domain may count under several, and some are linked to none (`sansRattachement`, out of
 * the `total` of distinct domains of the list).
 */
export function parMinistere(
  domaines: readonly string[],
  ministeres: readonly Ministere[],
): { ministeres: MinistereCompte[]; sansRattachement: number; total: number } {
  const voulus = new Set(domaines);
  const rattaches = new Set<string>();
  const comptes: MinistereCompte[] = [];
  for (const ministere of ministeres) {
    const siens = new Set(ministere.domaines.filter((d) => voulus.has(d)));
    if (siens.size === 0) continue;
    for (const d of siens) rattaches.add(d);
    comptes.push({ ministere, nombre: siens.size });
  }
  const ordre = new Intl.Collator("fr", { sensitivity: "base", numeric: true });
  comptes.sort((a, b) => ordre.compare(a.ministere.nom, b.ministere.nom));
  return { ministeres: comptes, sansRattachement: voulus.size - rattaches.size, total: voulus.size };
}

/** The companies in alphabetical order of their names (French collation): a list, never a ranking. */
export function societesTriees(index: ReadonlyMap<string, SocieteIndex>): [string, SocieteIndex][] {
  const ordre = new Intl.Collator("fr", { sensitivity: "base", numeric: true });
  return [...index].sort(([, a], [, b]) => ordre.compare(a.nom, b.nom));
}

/** One page of a long list (1-based), and the number of pages. */
export const PAR_PAGE = 200;
export function pageDe<T>(liste: readonly T[], page: number): { elements: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(liste.length / PAR_PAGE));
  const p = numeroDePage(liste.length, page);
  return { elements: liste.slice((p - 1) * PAR_PAGE, p * PAR_PAGE), page: p, pages };
}

/** The page shown for a request, out of a list of `total` elements: the first when the request is not one of its pages. */
export function numeroDePage(total: number, page: number): number {
  const pages = Math.max(1, Math.ceil(total / PAR_PAGE));
  return Number.isSafeInteger(page) && page >= 1 && page <= pages ? page : 1;
}
