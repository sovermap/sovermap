import type { Fraicheur } from "@/lib/donnees/fraicheur";
import type { Qualite } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { donneesOuvertes as anglais } from "@/lib/i18n/en-donnees";
import { formats } from "@/lib/i18n/format";
import { donneesOuvertes as francais } from "@/lib/i18n/fr-donnees";
import type { Langue } from "@/lib/i18n/langue";

/** The day of the published collection and the day it was published, its days in a row, and, past 36 hours, that the data are late (in words). */
export function EnTete({ q, f, langue }: { q: Qualite; f: Fraicheur; langue: Langue }) {
  const d = dictionnaire(langue);
  const t = d.qualite;
  const { date } = formats(langue);
  const fin = q.collecte.fin;
  return (
    <>
      {f.enRetard ? (
        <p className="bulletin-retard">
          <strong>{d.fraicheur.enRetard}</strong> {d.fraicheur.retard}
        </p>
      ) : null}
      <p className="bulletin-tete">
        {fin === null ? t.nonPublie : t.entete(date(q.date), date(fin))} · {t.jours(q.jours)}
      </p>
    </>
  );
}

/** The sources of the day: their name in words (the one the open data page uses), their date and, in words, how fresh the file is. */
export function Sources({ q, langue }: { q: Qualite; langue: Langue }) {
  const t = dictionnaire(langue).qualite;
  const { date } = formats(langue);
  const noms: Readonly<Record<string, string>> = (langue === "en" ? anglais : francais).nomsDesSources;
  return (
    <section className="releve" aria-labelledby="q-sources">
      <h2 id="q-sources">{t.sections.sources}</h2>
      <table className="releve-table" aria-labelledby="q-sources">
        <thead>
          <tr>
            <th scope="col">{t.sources.source}</th>
            <th scope="col">{t.sources.date}</th>
            <th scope="col">{t.sources.etat}</th>
          </tr>
        </thead>
        <tbody>
          {q.sources.map((s) => (
            <tr key={s.id}>
              <td>{Object.hasOwn(noms, s.id) ? noms[s.id] : s.id}</td>
              <td className="valeur">{s.date === null ? "" : date(s.date)}</td>
              <td>{Object.hasOwn(t.sources.etats, s.etat) ? t.sources.etats[s.etat] : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
