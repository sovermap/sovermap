import { type EffetDesPreuves, joursEntre, type Serie } from "@/lib/donnees/historique";
import { barresDe, FENETRE_BARRES, graduationsDe, HAUTEUR, LARGEUR, reperesDe } from "@/lib/donnees/historique-barres";
import { phraseDesPreuves } from "@/lib/donnees/phrases";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

/**
 * The history of the figure (nothing on the home page): a section of the Quality page.
 * One bar for each comparable day on one scale that starts at zero, with its graduations and its dates under it;
 * the figure of the first and of the last bar written large, in the accent (« outside the EU »); one
 * sentence says how far the figure has moved; the reader aloud gets every value in a list. A day that is missing has no
 * bar and no mark, and nothing is hatched. One sentence says what the days have in common (the method is the one the
 * published file gives). With a single comparable day, the section shows its figure and says so, without a chart. Each day
 * when the proofs moved the figure, among those that the chart can cover, is told by a sentence, before the one that says
 * which days were recomputed since. Rendered by the server, no script, nothing stored in the browser.
 */
export function HistoriqueBarres({
  serie,
  effets = [],
  langue,
}: {
  serie: Serie;
  effets?: readonly EffetDesPreuves[];
  langue: Langue;
}) {
  const barres = barresDe(serie.jours);
  const premier = barres[0];
  const dernier = barres[barres.length - 1];
  const premierJour = serie.jours[0];
  const dernierJour = serie.jours[serie.jours.length - 1];
  if (premier === undefined || dernier === undefined || premierJour === undefined || dernierJour === undefined)
    return null;
  const t = dictionnaire(langue).historique;
  const { dateDite, intervalleDit, nombreDit, pourcent } = formats(langue);
  const jourCourt = new Intl.DateTimeFormat(langue === "en" ? "en-GB" : "fr-FR", {
    day: langue === "en" ? "numeric" : "2-digit",
    month: langue === "en" ? "short" : "2-digit",
    timeZone: "UTC",
  });
  const recents = effets.filter(
    (e) => e.date <= dernierJour.date && joursEntre(e.date, dernierJour.date) < FENETRE_BARRES,
  );
  const haut = Math.max(...barres.map((b) => b.valeur));
  const bas = Math.min(...barres.map((b) => b.valeur));
  const bout = (b: { date: string; valeur: number }) => (
    <p className="hist-bloc">
      <span className="hist-nombre">{pourcent(b.valeur, 1)}</span>
      <span className="hist-date">{t.barres.date(dateDite(b.date))}</span>
    </p>
  );
  return (
    <section className="releve hist-d" aria-labelledby="q-historique">
      <h2 id="q-historique">{t.titre}</h2>
      <p>
        {serie.jours.length === 1
          ? t.compareUn(dernierJour.methode, serie.ecartes, serie.autres)
          : t.compare(dernierJour.methode, dateDite(premierJour.date), serie.ecartes, serie.autres)}
      </p>
      {recents.map((e) => (
        <p key={e.date}>{phraseDesPreuves(e, langue)}</p>
      ))}
      {serie.rejoues === undefined ? null : (
        <p>
          {serie.rejoues.nombre === 1
            ? t.recalcules(null, dateDite(serie.rejoues.premier))
            : t.recalcules(
                nombreDit(serie.rejoues.nombre),
                intervalleDit(serie.rejoues.premier, serie.rejoues.dernier),
              )}
        </p>
      )}
      {barres.length === 1 ? null : (
        <p>
          {pourcent(bas, 1) === pourcent(haut, 1)
            ? t.barres.stable(nombreDit(barres.length), pourcent(haut, 1))
            : t.barres.entre(nombreDit(barres.length), pourcent(bas, 1), pourcent(haut, 1))}
        </p>
      )}
      <div className="hist-d-bouts">
        {bout(premier)}
        {dernier === premier ? null : bout(dernier)}
      </div>
      {barres.length === 1 ? null : (
        <div className="hist-graphe" aria-hidden="true">
          <div className="hist-graduations">
            {graduationsDe(haut).map((v) => (
              <span key={v} style={{ bottom: `${(v / haut) * 100}%` }}>
                {pourcent(v, 0)}
              </span>
            ))}
          </div>
          <svg
            className="hist-barres"
            viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}
            preserveAspectRatio="none"
            focusable="false"
          >
            {graduationsDe(haut).map((v) => (
              <line
                key={v}
                x1="0"
                x2={LARGEUR}
                y1={HAUTEUR - (v / haut) * HAUTEUR}
                y2={HAUTEUR - (v / haut) * HAUTEUR}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {barres.map((b) => (
              <rect key={b.date} x={b.x} y={HAUTEUR - b.hauteur} width={b.largeur} height={b.hauteur} />
            ))}
          </svg>
          <div className="hist-jours">
            {reperesDe(barres).map((r) => (
              <span key={r.date} data-bord={r.bord} style={r.bord === "fin" ? undefined : { left: `${r.position}%` }}>
                {jourCourt.format(new Date(`${r.date}T00:00:00Z`))}
              </span>
            ))}
          </div>
        </div>
      )}
      <ul className="cache" aria-label={t.barres.valeurs}>
        {barres.map((b) => (
          <li key={b.date}>
            {(b.rejoue === true ? t.barres.jourRecalcule : t.barres.jour)(dateDite(b.date), pourcent(b.valeur, 1))}
          </li>
        ))}
      </ul>
    </section>
  );
}
