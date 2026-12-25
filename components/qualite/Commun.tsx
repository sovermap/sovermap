import type { Fraicheur } from "@/lib/donnees/fraicheur";
import { ageEnJours, type CopieDatee, estUneCopie, type Qualite } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { donneesOuvertes as anglais } from "@/lib/i18n/en-donnees";
import { formats } from "@/lib/i18n/format";
import { donneesOuvertes as francais } from "@/lib/i18n/fr-donnees";
import type { Langue } from "@/lib/i18n/langue";

/** The day of the published collection and the day it was published, its days in a row, and, past 36 hours, that the data are late (in words). */
export function EnTete({ q, f, langue }: { q: Qualite; f: Fraicheur; langue: Langue }) {
  const d = dictionnaire(langue);
  const t = d.qualite;
  const { dateDite, nombreDit } = formats(langue);
  const fin = q.collecte.fin;
  return (
    <>
      {f.enRetard ? (
        <p className="bulletin-retard">
          <strong>{d.fraicheur.enRetard}</strong> {d.fraicheur.retard}
        </p>
      ) : null}
      <p className="releve-note">
        {fin === null ? `${t.nonPublie} ·` : t.entete(dateDite(q.date), dateDite(fin))}{" "}
        {t.jours(q.jours, nombreDit(q.jours))}
      </p>
    </>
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
  const noms: Readonly<Record<string, string>> = (langue === "en" ? anglais : francais).nomsDesSources;
  /** « copie d’hier, 23/12/2026 », « copie du 20/11/2026, il y a 29 jours », or the bare date when its age does not read. */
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
              <td>{Object.hasOwn(noms, s.id) ? noms[s.id] : s.id}</td>
              <td>{s.date === null ? "" : estUneCopie(s) ? datee(s.date) : date(s.date)}</td>
              <td>{Object.hasOwn(t.sources.etats, s.etat) ? t.sources.etats[s.etat] : ""}</td>
            </tr>
          ))}
          {copies.map((c) => (
            <tr key={c.id}>
              <td>{Object.hasOwn(noms, c.id) ? noms[c.id] : c.id}</td>
              <td>{datee(c.date)}</td>
              <td>{t.sources.copieEtat}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
