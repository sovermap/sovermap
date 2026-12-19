import { langueDesDonnees } from "@/components/texte/Francais";
import type { Fraicheur } from "@/lib/donnees/fraicheur";
import { ageEnJours, type CopieDatee, derniersJours, estUneCopie, type Qualite } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

/** The day of the published collection, its days in a row, and, past 36 hours, that the data are late (in words). */
export function EnTete({ q, f, langue }: { q: Qualite; f: Fraicheur; langue: Langue }) {
  const d = dictionnaire(langue);
  const t = d.qualite;
  const { date, heureUtc } = formats(langue);
  const fin = q.collecte.fin;
  return (
    <>
      {f.enRetard ? (
        <p className="bulletin-retard">
          <strong>{d.fraicheur.enRetard}</strong> {d.fraicheur.retard}
        </p>
      ) : null}
      <p className="bulletin-tete">
        {fin === null ? t.nonPublie : t.entete(date(fin), heureUtc(fin))} · {t.jours(q.jours)}
      </p>
    </>
  );
}

/** The last seven days (B.4): published, when it ended and how long it took; a day not published is marked as such. */
export function JoursRecents({ q, langue }: { q: Qualite; langue: Langue }) {
  const t = dictionnaire(langue).qualite;
  const { dateCourte, heureUtc, minutes } = formats(langue);
  const jours = derniersJours(q);
  // No history published yet (the state of a day before the first collection of the new code): no section, never a
  // « not published » for days the page knows nothing about.
  if (jours.length === 0) return null;
  return (
    <section className="releve" aria-labelledby="q-jours">
      <h2 id="q-jours">{t.sections.jours}</h2>
      <p>{t.jours7.intro}</p>
      <table className="releve-table" aria-labelledby="q-jours">
        <thead>
          <tr>
            <th scope="col">{t.jours7.jour}</th>
            <th scope="col">{t.jours7.etat}</th>
            <th scope="col">{t.jours7.fin}</th>
            <th scope="col">{t.jours7.duree}</th>
          </tr>
        </thead>
        <tbody>
          {jours.map(({ date: jour, jour: collecte }) => (
            <tr key={jour}>
              <th scope="row" className="valeur">
                {dateCourte(`${jour}T00:00:00Z`)}
              </th>
              <td>{collecte === null ? t.jours7.nonPublie : t.jours7.publiee}</td>
              <td className="valeur">{collecte === null ? "—" : t.heureUtc(heureUtc(collecte.fin))}</td>
              <td className="valeur">{collecte === null ? "—" : minutes(collecte.dureeMinutes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/**
 * The sources of the day: their name, their date and their state. A source kept as a dated copy (a weekly file,
 * yesterday's, a survey made by hand) and every copy the state carries apart (the lists, the files it is made from) say
 * their date with their age in words, in the cell of the date: the age is calculated with the time of the build
 * (`maintenant`), so that a state that stops being renewed keeps ageing, and no row changes size once the page is shown.
 */
export function Sources({
  q,
  copies,
  maintenant,
  langue,
}: {
  q: Qualite;
  copies: readonly CopieDatee[];
  maintenant: number;
  langue: Langue;
}) {
  const t = dictionnaire(langue).qualite;
  const { date } = formats(langue);
  /** « copie du 20/11/2026, il y a 29 jours », or the bare date when its age does not read. */
  const datee = (jour: string) => {
    const age = ageEnJours(jour, maintenant);
    return age === null ? date(jour) : t.sources.copie(date(jour), age);
  };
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
              <td>{s.id}</td>
              <td className="valeur">{s.date === null ? "" : estUneCopie(s) ? datee(s.date) : date(s.date)}</td>
              {/* The collection's own French word (« du jour »…): said so on an English page. */}
              <td lang={langueDesDonnees(langue)}>{s.etat}</td>
            </tr>
          ))}
          {copies.map((c) => (
            <tr key={c.id}>
              <td>{c.id}</td>
              <td className="valeur">{datee(c.date)}</td>
              <td>{t.sources.copieEtat}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
