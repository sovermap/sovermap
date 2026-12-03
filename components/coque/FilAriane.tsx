import Link from "next/link";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { origineDuSite } from "@/lib/site";

export type Miette = { nom: string; chemin: string };

/**
 * The breadcrumb (D.7): visible, from the Atlas to the page, and its structured data (schema.org BreadcrumbList, with
 * absolute addresses from the configured origin). The data are JSON in a script that is never executed, its « < »
 * escaped as Next.js's documentation advises, so that no name can close the script.
 */
/** The breadcrumb's structured data, as the text of its script: JSON whose « < » can never close the script. */
export function jsonLdFilAriane(tout: readonly Miette[], origine: string): string {
  const donnees = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: tout.map((m, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: m.nom,
      item: `${origine}${m.chemin}`,
    })),
  };
  return JSON.stringify(donnees).replace(/</g, "\\u003c");
}

/** The breadcrumb of a page in `langue`: the Atlas of that language first, then the page's own crumbs, at their addresses. */
export function FilAriane({ langue, miettes }: { langue: Langue; miettes: readonly Miette[] }) {
  const d = dictionnaire(langue);
  const tout: Miette[] = [{ nom: d.coque.navigation.atlas, chemin: chemin(langue, "/") }, ...miettes];
  return (
    <nav className="fil-ariane" aria-label={d.coque.filAriane}>
      <ol>
        {tout.map((m, i) => (
          <li key={m.chemin}>
            {i === tout.length - 1 ? (
              <span aria-current="page">{m.nom}</span>
            ) : (
              <Link href={m.chemin} prefetch={false}>
                {m.nom}
              </Link>
            )}
          </li>
        ))}
      </ol>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdFilAriane(tout, origineDuSite()) }} />
    </nav>
  );
}
