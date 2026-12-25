// The Radiographies offered to the search engines that no ministry and no institution leads to (the list of the online
// services names addresses, without a link): a page that no other leads to is hardly found, by a reader or by a robot. The
// map of the site links them. Always worked out from the day's data, never a list written by hand.
import { radiographieALIndex } from "@/lib/a-l-index";
import type { EnregistrementNom } from "@/pipeline/publication";
import type { DomaineIndex } from "./domaines";

/**
 * In alphabetical order. `cites`: the domains that these pages already lead to. A name in another alphabet, which the DNS
 * writes « xn--… », is left out: nobody could read it. Pure.
 */
export const radiographiesSansLien = (domaines: readonly DomaineIndex[], cites: ReadonlySet<string>): string[] =>
  domaines
    .filter((d) => radiographieALIndex("fr", d.domaine, d.etat) && !cites.has(d.domaine) && !d.domaine.includes("xn--"))
    .map((d) => d.domaine)
    .sort();

/** Those that answer that day: a site without an address has nothing to show. Pure. */
export const quiRepondent = (fiches: readonly { domaine: string; web: EnregistrementNom | null }[]): string[] =>
  fiches.flatMap(({ domaine, web }) => (web?.etat === "ok" ? [domaine] : []));
