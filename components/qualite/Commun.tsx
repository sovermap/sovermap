import { langueDesDonnees } from "@/components/texte/Francais";
import type { Fraicheur } from "@/lib/donnees/fraicheur";
import { type Qualite, trenteDerniersJours } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

/** The day of the published collection, its days in a row, and, past 36 hours, that the data are late (in words). */
export function EnTete({ q, f, langue }: { q: Qualite; f: Fraicheur; langue: Langue }) {
  const d = dictionnaire(langue);
  const t = d.qualite;
  const { date, heureUtc, nombre } = formats(langue);
  const fin = q.collecte.fin;
  return (
    <>
      {f.enRetard ? (
        <p className="bulletin-retard">
          <strong>{d.fraicheur.enRetard}</strong> {d.fraicheur.retard(nombre(Math.floor(f.ageHeures)))}
        </p>
      ) : null}
      <p className="bulletin-tete">
        {fin === null ? t.nonPublie : t.entete(date(fin), heureUtc(fin))} · {t.jours(q.jours)}
      </p>
    </>
  );
}

/** The last 30 days (B.4): published, when it ended and how long it took; a day not published is marked as such. */
export function Jours30({ q, langue }: { q: Qualite; langue: Langue }) {
  const t = dictionnaire(langue).qualite;
  const { date, heureUtc, minutes } = formats(langue);
  const jours = trenteDerniersJours(q);
  // No history published yet (the state of a day before the first collection of the new code): no section, never a
  // « not published » for days the page knows nothing about.
  if (jours.length === 0) return null;
  return (
    <section className="releve" aria-labelledby="q-jours30">
      <h2 id="q-jours30">{t.sections.jours30}</h2>
      <p>{t.jours30.intro}</p>
      <table className="releve-table" aria-labelledby="q-jours30">
        <thead>
          <tr>
            <th scope="col">{t.jours30.jour}</th>
            <th scope="col">{t.jours30.etat}</th>
            <th scope="col">{t.jours30.fin}</th>
            <th scope="col">{t.jours30.duree}</th>
          </tr>
        </thead>
        <tbody>
          {jours.map(({ date: jour, jour: collecte }) => (
            <tr key={jour}>
              <th scope="row" className="valeur">
                {date(`${jour}T00:00:00Z`)}
              </th>
              <td>{collecte === null ? t.jours30.nonPublie : t.jours30.publiee}</td>
              <td className="valeur">{collecte === null ? "—" : t.heureUtc(heureUtc(collecte.fin))}</td>
              <td className="valeur">{collecte === null ? "—" : minutes(collecte.dureeMinutes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** The sources of the day: their card in the registry, their date and their state. */
export function Sources({ q, langue }: { q: Qualite; langue: Langue }) {
  const t = dictionnaire(langue).qualite;
  const { date } = formats(langue);
  return (
    <section className="releve" aria-labelledby="q-sources">
      <h2 id="q-sources">{t.sections.sources}</h2>
      <table className="releve-table" aria-labelledby="q-sources">
        <thead>
          <tr>
            <th scope="col">{t.sources.fiche}</th>
            <th scope="col">{t.sources.source}</th>
            <th scope="col">{t.sources.date}</th>
            <th scope="col">{t.sources.etat}</th>
          </tr>
        </thead>
        <tbody>
          {q.sources.map((s) => (
            <tr key={s.id}>
              <td className="valeur">{s.fiche ?? ""}</td>
              <td>{s.id}</td>
              <td className="valeur">{s.date === null ? "" : date(s.date)}</td>
              {/* The collection's own French word (« du jour »…): said so on an English page. */}
              <td lang={langueDesDonnees(langue)}>{s.etat}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
