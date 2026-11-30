// The rules of the IndexNow submissions (brief of chantier 3, H.5), pure: no network, no file, no clock. The script
// scripts/indexnow/envoyer.mjs applies them; tests/indexnow.test.ts checks them. Plain JavaScript without any dependency:
// the workflow runs with no `npm ci`.

/** The shared endpoint of IndexNow: the engines that adopt it share every address they receive (indexnow.org). */
export const POINT_D_ENTREE = "https://api.indexnow.org/indexnow";

/** The site whose addresses are sent; no other host's address is ever sent. */
export const ORIGINE = "https://sovermap.com";

/** The protocol's limit for one submission. */
export const PAR_ENVOI = 10_000;

/** XML's five escapes, back to their characters (lib/referencement.ts writes them). */
const decoder = (s) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

/** Whether an address is a page of the site (https, the site's host, nothing before its path). */
const duSite = (adresse, origine) => adresse === origine || adresse.startsWith(`${origine}/`);

/** The sitemaps listed by a sitemap index, the site's only. */
export function plansDe(index, origine = ORIGINE) {
  return [...index.matchAll(/<sitemap>\s*<loc>([^<]+)<\/loc>/g)]
    .map((m) => decoder(m[1]))
    .filter((u) => duSite(u, origine));
}

/** The pages of a sitemap: their address and, when it is given, the day of their last confirmed change. */
export function pagesDe(plan, origine = ORIGINE) {
  return [...plan.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*(?:<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>)?/g)]
    .map((m) => ({ adresse: decoder(m[1]), jour: m[2] ?? null }))
    .filter((p) => duSite(p.adresse, origine));
}

/**
 * The addresses to send: every page (« tout », the opening), or those changed since a day (YYYY-MM-DD), that day
 * included. A page without its day of change is sent only with « tout ». Each address once, in the plan's order.
 */
export function aEnvoyer(pages, depuis, tout) {
  const choisies = pages.filter((p) => tout || (p.jour !== null && p.jour >= depuis)).map((p) => p.adresse);
  return [...new Set(choisies)];
}

/** The day before a day, as YYYY-MM-DD (the evening's run also sends what a late collection changed yesterday). */
export function veille(maintenant) {
  return new Date(maintenant.getTime() - 86_400_000).toISOString().slice(0, 10);
}

/** The addresses in submissions of the protocol's size. */
export function lots(adresses, taille = PAR_ENVOI) {
  const sortie = [];
  for (let i = 0; i < adresses.length; i += taille) sortie.push(adresses.slice(i, i + taille));
  return sortie;
}

/** One submission's body (the protocol's JSON). */
export function corps(adresses, cle, origine = ORIGINE) {
  return { host: new URL(origine).host, key: cle, keyLocation: `${origine}/${cle}.txt`, urlList: adresses };
}

/**
 * What a reply of IndexNow means for the run: sent, or a failure to see; « too many » stops the run, red, and what it
 * did not send goes again only by hand (scripts/indexnow/envoyer.mjs).
 */
export function issue(statut) {
  if (statut === 200 || statut === 202) return "envoyé";
  if (statut === 429) return "plus tard";
  return "échec";
}
