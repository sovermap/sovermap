// The key pages of the site, read every day as a search engine reads them (scripts/controle/controle.mjs, « pages »):
// twenty addresses that an index must be able to hold. A page is closed when it does not answer 200, says « noindex », gives
// another canonical address, is left out of the sitemaps, or is refused to an engine by robots.txt or by the firewall.
// Closed two days in a row, the site is deployed again, once; still closed the day after, an issue says it. When Vercel
// asks the reader to prove it is a browser, or has paused the project, nothing is known of the page: that day does not
// count. Pure: no network, no file, no clock. No dependency: Node runs this file as it is.
import { MOTEURS, lecteurDeRobots } from "../lib/robots-groupes.ts";
import { pauseVercel } from "./regles.mjs";

export const PAGES_CLES = [
  "/",
  "/ministeres",
  "/societes",
  "/territoires",
  "/demarches",
  "/journal",
  "/donnees",
  "/qualite",
  "/methode",
  "/questions-frequentes",
  "/pourquoi-ca-compte",
  "/citer",
  "/societes/ovh-sas",
  "/pays/etats-unis",
  "/regions/53-bretagne",
  "/radiographie/impots.gouv.fr",
  "/en",
  "/en/ministeres",
  "/en/societes",
  "/en/methode",
] as const;

/** The two lists of addresses that robots.txt gives to the engines (lib/referencement.ts, PLANS). */
export const PLANS = ["/plans/pages.xml", "/plans/radiographies.xml"] as const;

/** What a request brought back: the status (0 when nothing answered), three headers, the page. */
export type PageServie = {
  statut: number;
  mitigee: string | null;
  erreur: string | null;
  robots: string | null;
  texte: string;
};
/** What the site says of its addresses: its sitemaps and its robots.txt. */
export type Annonces = { origine: string; plans: readonly string[]; robots: string };
/** The key pages of the day, each with what closes it: nothing when it is open, null when nothing is known of it. */
export type Lues = ReadonlyMap<string, readonly string[] | null>;

/** Whether Vercel answered in place of the site: a check of the browser, too many requests, the project paused (it has its own issue). */
export const sansReponse = (p: PageServie): boolean =>
  p.mitigee === "challenge" || p.statut === 429 || pauseVercel(p.statut, p.erreur);

/** A refusal of Vercel's firewall: a new deployment changes nothing to it. */
export const REFUSEE = "est refusée par le pare-feu";

const attribut = (balise: string | undefined, nom: string): string | null =>
  balise === undefined ? null : (new RegExp(`\\s${nom}="([^"]*)"`, "i").exec(balise)?.[1] ?? null);

/** What keeps a page out of an index, in French: nothing when it is open, null when today's answer says nothing of it. */
export function ecartsDeLaPage(adresse: string, page: PageServie, annonces: Annonces): string[] | null {
  if (sansReponse(page)) return null;
  if (page.statut === 0) return ["ne répond pas"];
  if (page.mitigee !== null) return [REFUSEE];
  if (page.statut !== 200) return [`répond ${page.statut}`];
  const ecarts: string[] = [];
  const absolue = `${annonces.origine}${adresse}`;
  const meta = attribut(/<meta\b[^>]*\sname="robots"[^>]*>/i.exec(page.texte)?.[0], "content");
  if ([page.robots, meta].some((dit) => /\b(?:noindex|none)\b/i.test(dit ?? ""))) ecarts.push("se dit hors des index");
  const canonique = attribut(/<link\b[^>]*\srel="canonical"[^>]*>/i.exec(page.texte)?.[0], "href");
  if (canonique !== absolue)
    ecarts.push(canonique === null ? "ne donne pas son adresse canonique" : "donne une autre adresse canonique");
  if (!annonces.plans.some((plan) => plan.includes(`<loc>${absolue}</loc>`)))
    ecarts.push("n'est dans aucun plan du site");
  const peutLire = lecteurDeRobots(annonces.robots);
  const refuses = MOTEURS.filter((moteur) => !peutLire(moteur, adresse));
  if (refuses.length > 0) ecarts.push(`est fermée par robots.txt à ${refuses.join(", ")}`);
  return ecarts;
}

/** What is kept from one day to the next: the pages closed, since how many days in a row, and the last new deployment. */
export type Suivi = { jour: string; fermees: Record<string, number>; relance: string | null };

const JOUR_ISO = /^\d{4}-\d{2}-\d{2}$/;
const estJour = (v: unknown): v is string => typeof v === "string" && JOUR_ISO.test(v);

/** The memory of the last check, or null: an unreadable one is no memory. */
export function lireSuivi(texte: string): Suivi | null {
  try {
    const lu = JSON.parse(texte) as Partial<Suivi> | null;
    if (lu === null || !estJour(lu.jour) || typeof lu.fermees !== "object" || lu.fermees === null) return null;
    const fermees = Object.entries(lu.fermees);
    if (!fermees.every(([, n]) => Number.isInteger(n) && n >= 1)) return null;
    return { jour: lu.jour, fermees: Object.fromEntries(fermees), relance: estJour(lu.relance) ? lu.relance : null };
  } catch {
    return null;
  }
}

/**
 * The memory after today's reading. A page found closed counts one day more than the last time, when that was at most two
 * days ago (one check may be missed); a second reading of the same day counts nothing more; a page that nothing could be
 * said of keeps its count. The new deployment is forgotten only once every key page has been seen open: one closure never
 * asks for a second one, however long nothing could be read in between.
 */
export function suiviDuJour(hier: Suivi | null, lues: Lues, jour: string): Suivi {
  const ecoules = hier === null ? Infinity : (Date.parse(jour) - Date.parse(hier.jour)) / 86_400_000;
  const comptes = hier !== null && ecoules >= 0 && ecoules <= 2 ? hier.fermees : {};
  const fermees: Record<string, number> = {};
  for (const [adresse, ecarts] of lues) {
    const n = comptes[adresse] ?? 0;
    if (ecarts === null) {
      if (n > 0) fermees[adresse] = n;
    } else if (ecarts.length > 0) fermees[adresse] = ecoules === 0 ? Math.max(n, 1) : n + 1;
  }
  const toutesOuvertes = [...lues.values()].every((ecarts) => ecarts?.length === 0);
  return { jour, fermees, relance: toutesOuvertes ? null : (hier?.relance ?? null) };
}

/**
 * What the day asks for, and for which pages: those seen closed today, for the second day in a row at least. A new
 * deployment, once, when it can change something; an issue when it did not, or could not.
 */
export function gesteDuJour(suivi: Suivi, lues: Lues): { geste: "rien" | "relancer" | "signaler"; pages: string[] } {
  const vues = [...lues].filter(([adresse, ecarts]) => (ecarts?.length ?? 0) > 0 && (suivi.fermees[adresse] ?? 0) >= 2);
  const pages = vues.map(([adresse]) => adresse);
  if (pages.length === 0 || suivi.relance === suivi.jour) return { geste: "rien", pages };
  const peutServir = vues.some(([, ecarts]) => !ecarts?.includes(REFUSEE));
  return { geste: suivi.relance === null && peutServir ? "relancer" : "signaler", pages };
}
