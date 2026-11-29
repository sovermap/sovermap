// The site's other addresses (MEGA C3, C.6): www, http and the project's default address each send to the same page
// of the origin, by permanent redirects (308), in two hops at most (http://www → https://www → the origin). Pure: the
// answers come from the caller (probe:prod, one polite request at a time).

/** The first answer to one address: its status and its Location, if any. */
export type Saut = { status: number; location: string | null };

/** Null when `depart` reaches `cible` in two hops at most, each a 308; otherwise what went wrong, in French. */
export async function ecartRedirection(
  depart: string,
  cible: string,
  lire: (adresse: string) => Promise<Saut>,
): Promise<string | null> {
  let adresse = depart;
  for (let saut = 1; saut <= 3; saut += 1) {
    const reponse = await lire(adresse);
    if (reponse.status !== 308 || reponse.location === null) {
      return `${depart} : le saut ${saut} répond ${reponse.status}, pas une redirection permanente (308)`;
    }
    adresse = new URL(reponse.location, adresse).href;
    if (adresse === cible) return saut <= 2 ? null : `${depart} : ${saut} sauts jusqu'à ${cible}, pour deux au plus`;
  }
  return `${depart} n'arrive pas à ${cible} en trois sauts`;
}
