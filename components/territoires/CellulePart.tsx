import { Case } from "@/components/texte/Fiche";
import type { Repartition } from "@/lib/donnees/territoires";
import { classeDe, pourcentDesSites, SEUIL_PEU_DE_DOMAINES } from "@/lib/donnees/territoires-parts";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

/**
 * The cell « part outside the EU » of a territory's row: its class on the scale (a swatch, hatched when the territory has
 * too few sites) and its share, to one decimal; the hatching says what the legend says.
 */
export function CellulePart({ r, langue }: { r: Repartition | undefined; langue: Langue }) {
  const d = dictionnaire(langue).carteTerritoires;
  if (r === undefined || r.total === 0) return <Case sorte="n z">{d.carte.sansChiffre}</Case>;
  const classe = classeDe(r);
  const f = formats(langue);
  return (
    <td role="cell" className="n" title={classe === "peu" ? d.commun.peu(f.nombre(SEUIL_PEU_DE_DOMAINES)) : undefined}>
      <span className={`pastille part-${classe}`} aria-hidden="true" />
      <span className="part-ecrite">
        {classe === "peu" ? d.carte.sansChiffre : f.pourcent(pourcentDesSites(r) ?? 0, 1)}
      </span>
    </td>
  );
}
