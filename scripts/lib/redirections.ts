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
  const but = new URL(cible).href;
  let adresse = depart;
  for (let saut = 1; saut <= 3; saut += 1) {
    const reponse = await lire(adresse);
    if (reponse.status !== 308 || reponse.location === null) {
      return `${depart} : le saut ${saut} répond ${reponse.status}, pas une redirection permanente (308)`;
    }
    adresse = new URL(reponse.location, adresse).href;
    if (adresse === but) return saut <= 2 ? null : `${depart} : ${saut} sauts jusqu'à ${but}, pour deux au plus`;
    // The origin reached at another page: the path was lost on the way (the review of PR 10).
    if (new URL(adresse).origin === new URL(but).origin) {
      return `${depart} : renvoyée vers ${adresse}, le chemin perdu (attendu : ${but})`;
    }
  }
  return `${depart} n'arrive pas à ${but} en trois sauts`;
}

/**
 * An old address of a merged page (chantier 5, F): a permanent redirect (301) whose Location is the section that took
 * its place, on the same origin. Null when it is; otherwise what went wrong, in French.
 */
export function ecartPageFusionnee(depart: string, attendu: string, reponse: Saut, origine: string): string | null {
  if (reponse.status !== 301 || reponse.location === null) {
    return `${depart} répond ${reponse.status}, pas une redirection permanente (301) vers ${attendu}`;
  }
  const cible = new URL(reponse.location, origine);
  const trouve = `${cible.origin === new URL(origine).origin ? "" : cible.origin}${cible.pathname}${cible.hash}`;
  return trouve === attendu ? null : `${depart} est renvoyée vers ${trouve}, pas vers ${attendu}`;
}
