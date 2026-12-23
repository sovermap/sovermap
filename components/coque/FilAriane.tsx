import { langueDesDonnees } from "@/components/texte/Francais";
import { Lien } from "@/components/texte/Lien";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { COQUE } from "@/lib/i18n/navigateur-coque";
import { ORIGINE } from "@/lib/site";

/** A crumb: its name and address; `francais` for a name of the data written in French (a ministry's official name). */
export type Miette = { nom: string; chemin: string; francais?: boolean };

/**
 * The breadcrumb's structured data (schema.org BreadcrumbList, with absolute addresses from the configured origin), as the
 * text of a script that is never executed: JSON whose « < » can never close the script. With the page's own node
 * (WebPage) and the day it last changed when the data know it: `modifiee`, never the day of the collection.
 */
export function jsonLdFilAriane(tout: readonly Miette[], origine: string, modifiee: string | null = null): string {
  const fil = {
    "@type": "BreadcrumbList",
    itemListElement: tout.map((m, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: m.nom,
      item: `${origine}${m.chemin}`,
    })),
  };
  const page = { "@type": "WebPage", url: `${origine}${tout.at(-1)?.chemin ?? "/"}`, dateModified: modifiee };
  const donnees = {
    "@context": "https://schema.org",
    ...(modifiee === null ? fil : { "@graph": [page, fil] }),
  };
  return JSON.stringify(donnees).replace(/</g, "\\u003c");
}

/**
 * The breadcrumb of a page in `langue` (D.7): the home page of that language first, then the page's own crumbs, at their
 * addresses, and its structured data. `modifiee` is the day the page last changed, when the data give it.
 */
export function FilAriane({
  langue,
  miettes,
  modifiee = null,
}: {
  langue: Langue;
  miettes: readonly Miette[];
  modifiee?: string | null;
}) {
  const t = COQUE[langue].coque;
  const tout: Miette[] = [{ nom: t.navigation.accueil, chemin: chemin(langue, "/") }, ...miettes];
  return (
    <nav className="fil-ariane" aria-label={t.filAriane}>
      <ol>
        {tout.map((m, i) => {
          // On a page in another language, a name of the data written in French is said so (WCAG 3.1.2).
          const parle = m.francais === true ? langueDesDonnees(langue) : undefined;
          return (
            <li key={m.chemin}>
              {i === tout.length - 1 ? (
                <span aria-current="page" lang={parle}>
                  {m.nom}
                </span>
              ) : (
                <Lien href={m.chemin} lang={parle}>
                  {m.nom}
                </Lien>
              )}
            </li>
          );
        })}
      </ol>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdFilAriane(tout, ORIGINE, modifiee) }}
      />
    </nav>
  );
}
