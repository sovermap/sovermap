// The key pages of the site, read every day as a search engine reads them (scripts/controle/controle.mjs, « pages »):
// twenty addresses that an index must be able to hold. A page is closed when it does not answer 200, says « noindex », gives
// another canonical address, is left out of the sitemaps, or is refused to an engine by robots.txt. Closed two days in a
// row, the site is deployed again, once; still closed the day after, an issue says it. A check of Vercel's firewall in front
// of the page says nothing of the page: that day does not count. Pure: no network, no file, no clock. No dependency: Node
// runs this file as it is.
import { MOTEURS, lecteurDeRobots } from "../lib/robots-groupes.ts";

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

/** What a request brought back: the status (0 when nothing answered), two headers, the page. */
export type PageServie = { statut: number; mitigee: string | null; robots: string | null; texte: string };
/** What the site says of its addresses: its sitemaps and its robots.txt. */
export type Annonces = { origine: string; plans: readonly string[]; robots: string };

/** Vercel's firewall answered in place of the site: a check of the browser, or too many requests. */
const parLePareFeu = (p: PageServie): boolean => p.mitigee !== null || p.statut === 429;

const attribut = (balise: string | undefined, nom: string): string | null =>
  balise === undefined ? null : (new RegExp(`\\s${nom}="([^"]*)"`, "i").exec(balise)?.[1] ?? null);

/** What keeps a page out of an index, in French: nothing when it is open, null when today's answer says nothing of it. */
export function ecartsDeLaPage(adresse: string, page: PageServie, annonces: Annonces): string[] | null {
  if (parLePareFeu(page)) return null;
  if (page.statut === 0) return ["ne répond pas"];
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
 * said of keeps its count. The new deployment is forgotten once every page is open again.
 */
export function suiviDuJour(
  hier: Suivi | null,
  lues: ReadonlyMap<string, readonly string[] | null>,
  jour: string,
): Suivi {
  const ecoules = hier === null ? Infinity : (Date.parse(jour) - Date.parse(hier.jour)) / 86_400_000;
  const avant = hier !== null && ecoules >= 0 && ecoules <= 2 ? hier : null;
  const fermees: Record<string, number> = {};
  for (const [adresse, ecarts] of lues) {
    const n = avant?.fermees[adresse] ?? 0;
    if (ecarts === null) {
      if (n > 0) fermees[adresse] = n;
    } else if (ecarts.length > 0) fermees[adresse] = ecoules === 0 ? Math.max(n, 1) : n + 1;
  }
  return { jour, fermees, relance: Object.keys(fermees).length === 0 ? null : (avant?.relance ?? null) };
}

/** What the day asks for: nothing, a new deployment (the second day), or an issue (closed still, after it). */
export function gesteDuJour(suivi: Suivi): "rien" | "relancer" | "signaler" {
  if (!Object.values(suivi.fermees).some((n) => n >= 2)) return "rien";
  if (suivi.relance === null) return "relancer";
  return suivi.relance === suivi.jour ? "rien" : "signaler";
}
