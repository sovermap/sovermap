import type { Langue } from "@/lib/i18n/langue";

/**
 * The language of the data's own French words (a company's control, a source's state, an edition's period, the
 * collection's warning…) on a page of `langue`: « fr » on a page in another language, so that it is said in French
 * (WCAG 3.1.2, language of parts); nothing on a French page, which stays as it is.
 */
export const langueDesDonnees = (langue: Langue): "fr" | undefined => (langue === "fr" ? undefined : "fr");

const echapper = (texte: string) => texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A text of the page's language that holds values of the data written in French (a line of the attributions and its
 * edition's period): on a page in another language, each value is marked in French where it appears.
 */
export function AvecDonneesFrancaises({
  langue,
  texte,
  valeurs,
}: {
  langue: Langue;
  texte: string;
  valeurs: readonly string[];
}) {
  const presentes = valeurs.filter((v) => v !== "" && texte.includes(v));
  if (langue === "fr" || presentes.length === 0) return <>{texte}</>;
  const morceaux = texte.split(new RegExp(`(${presentes.map(echapper).join("|")})`));
  return (
    <>
      {morceaux.map((m, i) =>
        i % 2 === 1 ? (
          <span key={i} lang="fr">
            {m}
          </span>
        ) : (
          m
        ),
      )}
    </>
  );
}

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
  if (langue === "fr" || morceaux.length !== 2) return <>{phrase(valeur)}</>;
  return (
    <>
      {morceaux[0]}
      <span lang="fr">{valeur}</span>
      {morceaux[1]}
    </>
  );
}
