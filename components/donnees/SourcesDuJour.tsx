import type { DonneesOuvertes, SourceDatee } from "@/lib/donnees/ouvertes";
import { donneesOuvertes as anglais } from "@/lib/i18n/en-donnees";
import { formats } from "@/lib/i18n/format";
import { donneesOuvertes as francais } from "@/lib/i18n/fr-donnees";
import type { Langue } from "@/lib/i18n/langue";

/** The day's sources (F.1): each source by its name, with the date of its file and what that date means. */
export function SourcesDuJour({ donnees, langue }: { donnees: DonneesOuvertes; langue: Langue }) {
  const t = langue === "en" ? anglais : francais;
  const { date } = formats(langue);
  const noms: Readonly<Record<string, string>> = t.nomsDesSources;
  const ligne = (s: SourceDatee): string => {
    const jour = s.date === null ? t.sansDate : date(s.date);
    // IPtoASN is read by hand: a kept copy says nothing about a failed download.
    if (s.etat === "relevé manuel" || (s.id === "iptoasn" && s.etat !== "en échec")) return t.source.aLaMain(jour);
    switch (s.etat) {
      case "du jour":
        return t.source.duJour(jour);
      case "de la semaine":
        return t.source.deLaSemaine(jour);
      case "de la veille":
        return t.source.deLaVeille(jour);
      case "en échec":
        return t.source.enEchec;
      default:
        return t.source.autre(jour);
    }
  };
  return (
    <section className="texte-section" aria-labelledby="sources-du-jour">
      <h2 id="sources-du-jour">{t.sources}</h2>
      {donnees.methode === null ? null : <p>{t.methode(donnees.methode)}</p>}
      <p>{t.sourcesDates}</p>
      <ul>
        {donnees.sources.map((s) => (
          <li key={`${s.id}-${s.fiche}`}>
            {Object.hasOwn(noms, s.id) ? noms[s.id] : s.id}
            {langue === "en" ? ": " : "\u00a0: "}
            {ligne(s)}
          </li>
        ))}
      </ul>
    </section>
  );
}
