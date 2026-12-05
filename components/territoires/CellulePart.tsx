import type { Repartition } from "@/lib/donnees/territoires";
import { classeDe, pourcentEntier, SEUIL_PEU_DE_DOMAINES } from "@/lib/donnees/territoires-parts";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

/**
 * The cell « part outside the EU » of a territory's row: its class on the scale (a swatch, hatched when the territory has
 * too few domains) and its figure, « at least » (the floor of the share); the hatching says what the legend says.
 */
export function CellulePart({ r, langue }: { r: Repartition | undefined; langue: Langue }) {
  const d = dictionnaire(langue).carteTerritoires;
  if (r === undefined || r.total === 0) return <td className="nombre valeur">{d.carte.sansChiffre}</td>;
  const classe = classeDe(r);
  const f = formats(langue);
  return (
    <td
      className="nombre valeur cellule-part"
      title={classe === "peu" ? d.commun.peu(f.nombre(SEUIL_PEU_DE_DOMAINES)) : undefined}
    >
      <span className={`pastille part-${classe}`} aria-hidden="true" />
      {classe === "peu" ? d.carte.sansChiffre : f.pourcent(pourcentEntier(r) ?? 0, 0)}
    </td>
  );
}
