import { AvecValeurFrancaise } from "@/components/texte/Francais";
import type { DonneesOuvertes } from "@/lib/donnees/ouvertes";
import { donneesOuvertes as anglais } from "@/lib/i18n/en-donnees";
import { formats } from "@/lib/i18n/format";
import { donneesOuvertes as francais } from "@/lib/i18n/fr-donnees";
import type { Langue } from "@/lib/i18n/langue";

/** The day's sources (F.1): each download with its card of the registry, the date of its file and its state. */
export function SourcesDuJour({ donnees, langue }: { donnees: DonneesOuvertes; langue: Langue }) {
  const t = langue === "en" ? anglais : francais;
  const { date } = formats(langue);
  return (
    <section className="texte-section" aria-labelledby="sources-du-jour">
      <h2 id="sources-du-jour">{t.sources}</h2>
      {donnees.methode === null ? null : <p>{t.methode(donnees.methode)}</p>}
      <ul>
        {donnees.sources.map((s) => (
          <li key={`${s.id}-${s.fiche}`}>
            {/* The source's state is the collection's own French word (« du jour »…): said so on an English page. */}
            <AvecValeurFrancaise
              langue={langue}
              phrase={(etat) => t.source(s.id, s.fiche, s.date === null ? t.sansDate : date(s.date), etat)}
              valeur={s.etat}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
