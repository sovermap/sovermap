// The links of a page to a Radiographie, in each language (plan K). The English Radiographies exist for the « État »
// perimeter only: beyond it, an English page leads to the French one, said by its language (hreflang), never to a 404.
// Pure: the pages and the tests share it.
import { chemin, type Langue } from "@/lib/i18n/langue";

export type Lien = { href: string; hrefLang?: Langue };

/** The link to a domain's Radiographie from a page in `langue`, knowing the day's « État » domains. */
export function lienRadiographie(langue: Langue, domaine: string, etat: ReadonlySet<string>): Lien {
  const francais = `/radiographie/${domaine}`;
  if (langue === "fr") return { href: francais };
  return etat.has(domaine) ? { href: chemin("en", francais) } : { href: francais, hrefLang: "fr" };
}
