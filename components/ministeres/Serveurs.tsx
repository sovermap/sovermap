import { Lien } from "@/components/texte/Lien";
import type { Groupe } from "@/lib/donnees/ministeres";
import { libelleLigne, rangsDesExploitants } from "@/lib/donnees/ministeres";
import type { Categorie } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { nomAffiche } from "@/lib/i18n/noms";

/** The class of a seat's swatch: never the only way to tell the seat, which is always written beside it. */
const TEINTE: Readonly<Record<Categorie, string>> = {
  France: "france",
  "UE hors France": "ue",
  "Europe hors UE": "europe",
  "hors d'Europe": "monde",
  "non déterminé": "inconnu",
};

/**
 * « Who serves its sites, and from where »: the operators from the one that serves the most sites to the one that serves
 * the fewest, each with its seat, its number of sites and its share. The page's first sentences say it in words; the
 * domains of each operator follow on the page, in the list that it already carries.
 */
export function Serveurs({
  total,
  groupes,
  titre,
  langue,
}: {
  /** How many sites the ministry has. */
  total: number;
  groupes: readonly Groupe[];
  /** The id of the title that names the table. */
  titre: string;
  langue: Langue;
}) {
  const d = dictionnaire(langue);
  const t = d.ministeres.serveurs;
  const f = formats(langue);
  const mots = {
    categories: d.radiographie.categories,
    raisons: d.radiographie.raisonsCourtes,
    neRepondPas: d.territoires.neRepondPas,
  };
  const { montres, reste } = rangsDesExploitants(groupes);
  const part = (n: number): string =>
    total === 0 ? "" : (100 * n) / total < 1 ? t.moinsDeUn : f.pourcent(Math.round((100 * n) / total), 0);

  return (
    <div className="serveurs">
      <table className="releve-table serveurs-table" aria-labelledby={titre}>
        <thead>
          <tr>
            <th scope="col">{t.colonnes.exploitant}</th>
            <th scope="col">{t.colonnes.siege}</th>
            <th scope="col" className="nombre">
              {t.colonnes.sites}
            </th>
            <th scope="col" className="nombre">
              {t.colonnes.part}
            </th>
          </tr>
        </thead>
        <tbody>
          {montres.map((r) => (
            <tr key={r.societe ?? "aucune"}>
              <th scope="row">
                {r.societe === null ? (
                  d.ministeres.sansSociete
                ) : (
                  <Lien href={chemin(langue, `/societes/${r.societe}`)}>{nomAffiche(r.nom ?? "", langue)}</Lien>
                )}
              </th>
              <td
                className={r.categorie === "hors d'Europe" || r.categorie === "Europe hors UE" ? "hors-ue" : undefined}
              >
                <i className={`serveurs-puce serveurs-${TEINTE[r.categorie]}`} aria-hidden="true" />
                {libelleLigne(r.categorie, mots)}
              </td>
              <td className="nombre valeur">{f.nombre(r.sites)}</td>
              <td className="nombre valeur">{part(r.sites)}</td>
            </tr>
          ))}
          {reste.exploitants === 0 ? null : (
            <tr>
              <th scope="row" className="serveurs-discret">
                {t.autres(reste.exploitants)}
              </th>
              <td />
              <td className="nombre valeur">{f.nombre(reste.sites)}</td>
              <td className="nombre valeur">{part(reste.sites)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
