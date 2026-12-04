import { LienDuSite } from "@/components/texte/LienDuSite";
import { Valeur } from "@/components/texte/Valeur";
import type { DomaineTerritoire } from "@/lib/donnees/territoires";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import type { Langue } from "@/lib/i18n/langue";
import { lienRadiographie } from "@/lib/liens";

/**
 * The sites of a territory (D.2): each domain, linked to its Radiographie, with the category of its retained seat, in
 * the order of their names; « aucun » when there is none that day. In English, a domain outside the « État » perimeter
 * leads to its French Radiographie (`etat`: the day's « État » domains; plan K).
 */
export function Domaines({
  domaines,
  titre,
  langue,
  etat,
}: {
  domaines: readonly DomaineTerritoire[];
  titre: string;
  langue: Langue;
  etat: ReadonlySet<string>;
}) {
  const d = dictionnaire(langue);
  const t = d.territoires;
  if (domaines.length === 0) return <p>{t.aucun}</p>;
  return (
    <table className="releve-table liste-releve" aria-labelledby={titre}>
      <thead>
        <tr>
          <th scope="col">{t.colonnes.domaine}</th>
          <th scope="col">{t.colonnes.categorie}</th>
        </tr>
      </thead>
      <tbody>
        {[...domaines]
          .sort((a, b) => (a.domaine < b.domaine ? -1 : a.domaine > b.domaine ? 1 : 0))
          .map((x) => (
            <tr key={x.domaine}>
              <th scope="row">
                <LienDuSite lien={lienRadiographie(langue, x.domaine, etat)}>
                  <Valeur texte={x.domaine} />
                </LienDuSite>
              </th>
              <td className={x.horsUE === true ? "hors-ue" : undefined}>
                {!x.repond
                  ? t.neRepondPas
                  : x.categorie === "non déterminé" && x.raison !== null
                    ? d.radiographie.raisonsCourtes[x.raison]
                    : d.radiographie.categories[x.categorie]}
              </td>
            </tr>
          ))}
      </tbody>
    </table>
  );
}
