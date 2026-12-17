// The addresses of pages that were merged into another (chantier 5, F): a permanent redirect (301) from each, in both
// languages, to the section of the page that took its place. Only behind an open door: a closed door answers the
// waiting page's 404 at every address, so no redirect may tell that a page ever existed (lib/porte.ts). next.config.ts
// imports this module: no "@/" alias here.
import { adresseAller, adresseComparer } from "./comparer-adresse";
import { chemin, LANGUES, type Langue } from "./i18n/langue";
import { sitePublic } from "./site";

type Env = Readonly<Record<string, string | undefined>>;
type Condition = { type: "query"; key: string; value?: string };
export type Redirection = {
  source: string;
  destination: string;
  statusCode: 301 | 307;
  has?: Condition[];
  missing?: Condition[];
};

/** The glossary is a section of the questions, the credits a section of the sources (French addresses). */
export const ANCIENNES_ADRESSES: readonly { de: string; vers: string }[] = [
  { de: "/glossaire", vers: "/questions-frequentes#glossaire" },
  { de: "/credits", vers: "/sources#credits" },
];

/** A ministry's address as a query holds it, captured under a name for the destination (lib/comparer-adresse.ts). */
const MINISTERE = (nom: string) => ({ type: "query" as const, key: nom, value: `(?<${nom}>[a-z0-9-]{1,100})` });

/**
 * « Comparer deux ministères » had its pair in a query (« ?a=…&b=… »); each pair now has its own page, prepared at build
 * (chantier 8, D.2). The old address with both ministries goes to the answer that puts the pair in the order of its page
 * (app/…/comparer/aller); with one ministry only, to the same answer, which sends it to the page of that one, with no query
 * left on the address (a carried query would be one more entry of the CDN). A 307, not a 308: the day's list decides whether
 * the page exists (trap 94). Any other value of the query (not an address of a ministry) is left to the form, which ignores it.
 */
function redirectionsComparer(langue: Langue): Redirection[] {
  const source = chemin(langue, "/ministeres/comparer");
  return [
    {
      source,
      has: [MINISTERE("a"), MINISTERE("b")],
      destination: `${adresseAller(langue)}?a=:a&b=:b`,
      statusCode: 307,
    },
    {
      source,
      has: [MINISTERE("a")],
      missing: [{ type: "query", key: "b" }],
      destination: `${adresseAller(langue)}?a=:a`,
      statusCode: 307,
    },
  ];
}

/** Every redirect of next.config.ts's redirects(): none behind a closed door. */
export function redirections(env: Env = process.env): Redirection[] {
  if (!sitePublic(env)) return [];
  return LANGUES.flatMap((langue) => [
    ...ANCIENNES_ADRESSES.map((a) => ({
      source: chemin(langue, a.de),
      destination: chemin(langue, a.vers),
      statusCode: 301 as const,
    })),
    ...redirectionsComparer(langue),
  ]);
}
