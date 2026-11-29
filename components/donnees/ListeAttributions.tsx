import { AvecDonneesFrancaises } from "@/components/texte/Francais";
import type { Attributions } from "@/lib/donnees/attributions";
import { donneesOuvertes as anglais } from "@/lib/i18n/en-donnees";
import { donneesOuvertes as francais } from "@/lib/i18n/fr-donnees";
import type { Langue } from "@/lib/i18n/langue";

/**
 * The sources' attributions (F.1; docs/sources.md): those the licences or the conditions require, then those given by
 * courtesy, each with the real date of its file. Two sections, titled like every section of the text pages. The values
 * of the data written in French (`francaises`: the démarches' edition's period, « octobre 2026 ») are said in French
 * on a page in another language (WCAG 3.1.2).
 */
export function ListeAttributions({
  attributions,
  langue,
  francaises = [],
}: {
  attributions: Attributions;
  langue: Langue;
  francaises?: readonly string[];
}) {
  const t = (langue === "en" ? anglais : francais).attributions;
  return (
    <>
      <section className="texte-section" aria-labelledby="attributions-exigees">
        <h2 id="attributions-exigees">{t.exigees}</h2>
        <p>{t.exigeesIntro}</p>
        <ul className="attributions">
          {attributions.exigees.map((l) => (
            <li key={l}>
              <AvecDonneesFrancaises langue={langue} texte={l} valeurs={francaises} />
            </li>
          ))}
        </ul>
      </section>
      <section className="texte-section" aria-labelledby="attributions-courtoisie">
        <h2 id="attributions-courtoisie">{t.courtoisie}</h2>
        <p>{t.courtoisieIntro}</p>
        <ul className="attributions">
          {attributions.courtoisie.map((l) => (
            <li key={l}>
              <AvecDonneesFrancaises langue={langue} texte={l} valeurs={francaises} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
