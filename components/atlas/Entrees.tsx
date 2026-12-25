import { Lien } from "@/components/texte/Lien";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";

/** The pages the home page leads to, by their French addresses (the countries are the table of this very page). */
const ADRESSES = {
  ministeres: "/ministeres",
  societes: "/societes",
  territoires: "/territoires",
  demarches: "/demarches",
  pays: "#atlas-tableau",
  donnees: "/donnees",
} as const;

export type EntreeCle = keyof typeof ADRESSES;

/**
 * The main ways in, a ruled list: each a name and its line. The names are the menu's own (« les mêmes mots pour les mêmes
 * choses »); the countries are the table below, on this page.
 */
export function Entrees({ langue, cles }: { langue: Langue; cles: readonly EntreeCle[] }) {
  const d = dictionnaire(langue);
  const t = d.accueil.entrees;
  const nom = (c: EntreeCle) => (c === "pays" ? t.nom.pays : d.coque.navigation[c]);
  return (
    <section className="releve" aria-labelledby="atlas-entrees">
      <h2 id="atlas-entrees">{t.titre}</h2>
      <ul className="entrees-liste" role="list">
        {cles.map((c) => (
          <li key={c} role="listitem">
            <Lien className="entree" href={c === "pays" ? ADRESSES[c] : chemin(langue, ADRESSES[c])}>
              <span className="entree-nom">{nom(c)}</span>
              <span className="entree-phrase">{t.phrase[c]}</span>
            </Lien>
          </li>
        ))}
      </ul>
    </section>
  );
}
