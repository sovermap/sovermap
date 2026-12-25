import { Case, Fiche, Nom } from "@/components/texte/Fiche";
import { ageEnJours, type CopieDatee, estUneCopie, type Qualite } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { donneesOuvertes as anglais } from "@/lib/i18n/en-donnees";
import { formats } from "@/lib/i18n/format";
import { donneesOuvertes as francais } from "@/lib/i18n/fr-donnees";
import type { Langue } from "@/lib/i18n/langue";

/** The day of the collection, the day it was published, and its days in a row: the note beside the page's first words. */
export function JoursDeCollecte({ q, langue }: { q: Qualite; langue: Langue }) {
  const t = dictionnaire(langue).qualite;
  const { dateDite, nombreDit } = formats(langue);
  const fin = q.collecte.fin;
  return (
    <>
      {fin === null ? `${t.nonPublie} ·` : t.entete(dateDite(q.date), dateDite(fin))}{" "}
      {t.jours(q.jours, nombreDit(q.jours))}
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
  /**
   * A row: the source, its date, then one thing only. The age of a copy says more than « the day before », which the age
   * could contradict; a failure is always said.
   */
  const ligne = (id: string, jour: string | null, etat: string | null, copie: boolean, echec = false) => {
    const age = copie && jour !== null ? ageEnJours(jour, maintenant) : null;
    const dits = [
      age === null || echec ? etat : null,
      age === null ? (copie && etat === null ? t.sources.copieEtat : null) : t.sources.age(age),
    ];
    return (
      <tr key={id} role="row">
        <Nom>{Object.hasOwn(noms, id) ? noms[id] : id}</Nom>
        <Case sorte="n">{jour === null ? "" : date(jour)}</Case>
        <Case sorte="d">{dits.filter((x) => x !== null).join(" · ")}</Case>
      </tr>
    );
  };
  return (
    <section className="releve" aria-labelledby="q-sources">
      <h2 id="q-sources">{t.sections.sources}</h2>
      <Fiche
        titre="q-sources"
        genre="l"
        colonnes="minmax(0,1fr) 10rem"
        entetes={[{ nom: t.sources.source }, { nom: t.sources.date, sorte: "n" }, { nom: t.sources.etat, sorte: "d" }]}
        place={langue === "en" ? "10rem" : "6.5rem"}
      >
        {q.sources.map((s) =>
          ligne(
            s.id,
            s.date,
            (Object.hasOwn(t.sources.etats, s.etat) ? t.sources.etats[s.etat] : undefined) ?? null,
            estUneCopie(s),
            s.etat === "en échec",
          ),
        )}
        {copies.map((c) => ligne(c.id, c.date, null, true))}
      </Fiche>
    </section>
  );
}
