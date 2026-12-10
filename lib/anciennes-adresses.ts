// The addresses of pages that were merged into another (chantier 5, F): a permanent redirect (301) from each, in both
// languages, to the section of the page that took its place. Only behind an open door: a closed door answers the
// waiting page's 404 at every address, so no redirect may tell that a page ever existed (lib/porte.ts). next.config.ts
// imports this module: no "@/" alias here.
import { chemin, LANGUES } from "./i18n/langue";
import { sitePublic } from "./site";

type Env = Readonly<Record<string, string | undefined>>;
export type Redirection = { source: string; destination: string; statusCode: 301 };

/** The glossary is a section of the questions, the credits a section of the sources (French addresses). */
export const ANCIENNES_ADRESSES: readonly { de: string; vers: string }[] = [
  { de: "/glossaire", vers: "/questions-frequentes#glossaire" },
  { de: "/credits", vers: "/sources#credits" },
];

/** Every redirect of next.config.ts's redirects(): none behind a closed door. */
export function redirections(env: Env = process.env): Redirection[] {
  if (!sitePublic(env)) return [];
  return LANGUES.flatMap((langue) =>
    ANCIENNES_ADRESSES.map((a) => ({
      source: chemin(langue, a.de),
      destination: chemin(langue, a.vers),
      statusCode: 301 as const,
    })),
  );
}
