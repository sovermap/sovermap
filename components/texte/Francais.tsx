import { Texte } from "@/components/texte/Texte";
import type { Langue } from "@/lib/i18n/langue";

/**
 * The language of the data's own French words (a company's control, a source's state, the
 * collection's warning…) on a page of `langue`: « fr » on a page in another language, so that it is said in French
 * (WCAG 3.1.2, language of parts); nothing on a French page, which stays as it is.
 */
export const langueDesDonnees = (langue: Langue): "fr" | undefined => (langue === "fr" ? undefined : "fr");

/**
 * A sentence of the page's language around one value of the data written in French: on a page in another language,
 * the value alone is marked in French; on a French page, the sentence is as it always was.
 */
export function AvecValeurFrancaise({
  langue,
  phrase,
  valeur,
}: {
  langue: Langue;
  phrase: (valeur: string) => string;
  valeur: string;
}) {
  const repere = String.fromCharCode(0);
  const morceaux = phrase(repere).split(repere);
  if (langue === "fr" || morceaux.length !== 2) return <Texte texte={phrase(valeur)} />;
  return (
    <>
      {morceaux[0]}
      <span lang="fr">
        <Texte texte={valeur} />
      </span>
      {morceaux[1]}
    </>
  );
}
