import type { Serie } from "@/lib/donnees/historique";
import { barresDe, HAUTEUR, LARGEUR } from "@/lib/donnees/historique-barres";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

/**
 * The history of the figure (owner's decision of 04/12/2026: nothing on the home page): a section of the Quality page.
 * One bar for each comparable day on one scale that starts at zero, without axis; the figure of the first and of the
 * last bar written large, in the accent (« outside the EU »); the reader aloud gets every value in a list. A day that is
 * missing has no bar and no mark, and nothing is hatched. One sentence says what the days have in common (the method is
 * the one the published file gives). With a single comparable day, the section shows its figure and says so. Rendered by
 * the server, no script, nothing stored in the browser.
 */
export function HistoriqueBarres({ serie, langue }: { serie: Serie; langue: Langue }) {
  const barres = barresDe(serie.jours);
  const premier = barres[0];
  const dernier = barres[barres.length - 1];
  const premierJour = serie.jours[0];
  const dernierJour = serie.jours[serie.jours.length - 1];
  if (premier === undefined || dernier === undefined || premierJour === undefined || dernierJour === undefined)
    return null;
  const t = dictionnaire(langue).historique;
  const { date, pourcent } = formats(langue);
  const bout = (b: { date: string; valeur: number }) => (
    <p className="hist-bloc">
      <span className="hist-nombre">{pourcent(b.valeur, 1)}</span>
      <span className="hist-date">{t.barres.date(date(b.date))}</span>
    </p>
  );
  return (
    <section className="releve hist-d" aria-labelledby="q-historique">
      <h2 id="q-historique">{t.titre}</h2>
      <p>
        {serie.jours.length === 1
          ? t.compareUn(dernierJour.methode, serie.ecartes, serie.autres)
          : t.compare(
              dernierJour.methode,
              date(premierJour.date),
              serie.ecartes,
              serie.autres,
              serie.rejoues !== undefined,
            )}
      </p>
      {serie.rejoues === undefined ? null : (
        <p>{t.recalcules(serie.rejoues.nombre, date(serie.rejoues.premier), date(serie.rejoues.dernier))}</p>
      )}
      <div className="hist-d-bouts">
        {bout(premier)}
        {dernier === premier ? null : bout(dernier)}
      </div>
      <svg
        className="hist-barres"
        viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        {barres.map((b) => (
          <rect key={b.date} x={b.x} y={HAUTEUR - b.hauteur} width={b.largeur} height={b.hauteur} />
        ))}
      </svg>
      <ul className="cache" aria-label={t.barres.valeurs}>
        {barres.map((b) => (
          <li key={b.date}>
            {(b.rejoue === true ? t.barres.jourRecalcule : t.barres.jour)(date(b.date), pourcent(b.valeur, 1))}
          </li>
        ))}
      </ul>
    </section>
  );
}
