import "server-only";

/**
 * The time at which a page is made (milliseconds since 1970), for the freshness of the data (plan § 6): the build for a
 * page prepared from the day's publication (chantier 7, B.1), the request for a page rendered on demand. The prepared
 * pages are made again after each publication, and once the data are late (.github/workflows/deploiement.yml).
 */
export async function maintenant(): Promise<number> {
  return Date.now();
}
