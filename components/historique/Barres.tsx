import type { CSSProperties } from "react";
import { type EffetDesPreuves, joursEntre, type Serie } from "@/lib/donnees/historique";
import { barresDe, effetsMontres, FENETRE_BARRES, graduationsDe, reperesDe } from "@/lib/donnees/historique-barres";
import { phraseDesPreuves } from "@/lib/donnees/phrases";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

/**
 * The history of the figure: a section of the Quality page.
 * One thin bar for each comparable day, a dot at its top, on one scale that starts at zero, with its graduations and its
 * dates; the figure of the last day written in full beside it, in the accent (« outside the EU »); one sentence says how far
 * the figure has moved; the reader aloud gets every value in a list. A day that is missing leaves its place empty. A day
 * when the proofs moved the figure carries a notch at the height of the day before, and its words beside the drawing. One
 * sentence says what the days have in common (the method is the one the published file gives). With a single comparable
 * day, the section shows its figure and says so, without a chart. Rendered by the server, no script, nothing stored in the
 * browser.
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
  const barres = barresDe(serie.jours, effets);
  const dernier = barres[barres.length - 1];
  const premierJour = serie.jours[0];
  const dernierJour = serie.jours[serie.jours.length - 1];
  if (dernier === undefined || premierJour === undefined || dernierJour === undefined) return null;
  const t = dictionnaire(langue).historique;
  const { dateDite, intervalleDit, nombreDit, pourcent } = formats(langue);
  const jourCourt = new Intl.DateTimeFormat(langue === "en" ? "en-GB" : "fr-FR", {
    day: langue === "en" ? "numeric" : "2-digit",
    month: langue === "en" ? "short" : "2-digit",
    timeZone: "UTC",
  });
  const montres = effetsMontres(serie.jours, effets);
  const recents = effets.filter(
    (e) => e.date <= dernierJour.date && joursEntre(e.date, dernierJour.date) < FENETRE_BARRES,
  );
  const haut = Math.max(...barres.map((b) => b.valeur));
  const bas = Math.min(...barres.map((b) => b.valeur));
  /** The sentence of the time, then the same day with the rules of today when the drawing shows other figures. */
  const dit = (e: EffetDesPreuves) => {
    const m = montres.get(e.date);
    const autres = m !== undefined && (m.avantMontre !== e.avant || m.apresMontre !== e.apres);
    return `${phraseDesPreuves(e, langue)}${
      autres ? ` ${t.avecLesRegles(pourcent(m.avantMontre, 1), pourcent(m.apresMontre, 1))}` : ""
    }`;
  };
  return (
    <section className="releve hist" aria-labelledby="q-historique">
      <h2 id="q-historique">{t.titre}</h2>
      <p>
        {serie.jours.length === 1
          ? t.compareUn(dernierJour.methode, serie.ecartes, serie.autres)
          : t.compare(dernierJour.methode, dateDite(premierJour.date), serie.ecartes, serie.autres)}
      </p>
      {recents.map((e) => (
        <p key={e.date}>{dit(e)}</p>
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
      <div className="hist-graphe">
        {barres.length === 1 ? null : (
          <div className="hist-jours" aria-hidden="true" style={{ "--n": dernier.place } as CSSProperties}>
            {graduationsDe(haut).map((v) => (
              <span key={v} className="hist-graduation" style={{ bottom: `${(v / haut) * 100}%` }}>
                <span>{pourcent(v, 0)}</span>
              </span>
            ))}
            {barres.map((b) => (
              <i
                key={b.date}
                className="hist-jour"
                style={{ "--i": b.place, height: `${b.hauteur}%` } as CSSProperties}
              />
            ))}
            {barres.map((b) =>
              b.cran === undefined ? null : (
                <i
                  key={b.date}
                  className="hist-cran"
                  style={{ "--i": b.place, bottom: `${b.cran.hauteur}%` } as CSSProperties}
                />
              ),
            )}
            {reperesDe(barres).map((r) => (
              <span
                key={r.date}
                className="hist-date"
                data-large={r.large ? "" : undefined}
                style={{ "--i": r.place } as CSSProperties}
              >
                {jourCourt.format(new Date(`${r.date}T00:00:00Z`))}
              </span>
            ))}
          </div>
        )}
        <div className="hist-dernier">
          <p className="hist-nombre">{pourcent(dernier.valeur, 1)}</p>
          <p>{t.barres.date(dateDite(dernier.date))}</p>
          {barres.map((b) =>
            b.cran === undefined ? null : (
              <p key={b.date} className="hist-preuves">
                {t.barres.preuves(b === dernier ? null : dateDite(b.date), b.cran.monte)}
              </p>
            ),
          )}
        </div>
      </div>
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
