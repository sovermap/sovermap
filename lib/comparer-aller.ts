// « Comparer deux ministères » (chantier 8, D.2): the way from two ministries chosen without JavaScript, or from an old
// address with a query (« ?a=…&b=… »), to the page of their pair. The page itself is prepared at build; this is the one
// answer that is computed when asked, and it reads no data: it checks that each address is written as a ministry's (letters
// without accent, digits, « - »), puts the pair in the order of its page and sends there (a 307: the day's list decides
// whether that page exists, and a search engine reads a 308 as final; trap 94). Nothing the visitor wrote is sent back
// but those addresses, in a path of the site: no open redirect.
import { adresseComparer } from "@/lib/comparer-adresse";
import { estSlug } from "@/lib/donnees/ministere-lecture";
import type { Langue } from "@/lib/i18n/langue";
import { sitePublic } from "@/lib/site";

/** The CDN keeps the answer a day, for one query as for the next: the browser is told nothing of it. */
const UN_JOUR = "max-age=86400";

export function reponseAller(langue: Langue, adresse: string): Response {
  // Behind a closed door, nothing answers (lib/porte.ts).
  if (!sitePublic()) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  const requete = new URL(adresse).searchParams;
  const [a, b] = ["a", "b"].map((cle) => {
    const valeur = requete.get(cle);
    return valeur !== null && estSlug(valeur) ? valeur : undefined;
  });
  const destination =
    a !== undefined && b !== undefined && a !== b ? adresseComparer(langue, a, b) : adresseComparer(langue, a ?? b);
  return new Response(null, { status: 307, headers: { Location: destination, "Vercel-CDN-Cache-Control": UN_JOUR } });
}
