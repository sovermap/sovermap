// Which page a link's intent (the pointer over it, the focus on it, a finger starting to touch it) loads ahead: a page
// prepared at build, served whole by the CDN, so that the click shows it at once. Never a record page (a domain, a
// company, a territory: tens of thousands, each a transfer for a click that may not come), never a view computed on
// demand (lib/cache.ts, A_LA_DEMANDE: its render would cost the quota too), never a file, never the page already shown,
// never another site. Pure.
const A_LA_DEMANDE =
  /^(?:\/en)?\/(?:(?:radiographie|communes|groupements|societes|regions|departements|vues|preparees)\/|ministeres\/comparer\/aller$)/;
const FICHIER = /\.(?:xml|json|txt|csv|parquet|png|svg|pdf|zip)$/i;

/** An address of the site that is a file, not a page. */
export const estUnFichier = (chemin: string): boolean => FICHIER.test(chemin);

export function aPrecharger(adresse: string, courante: string): string | null {
  let cible: URL;
  let ici: URL;
  try {
    ici = new URL(courante);
    cible = new URL(adresse, ici);
  } catch {
    return null;
  }
  if (cible.origin !== ici.origin || cible.search !== "" || cible.pathname === ici.pathname) return null;
  if (A_LA_DEMANDE.test(cible.pathname) || estUnFichier(cible.pathname)) return null;
  return cible.pathname;
}
