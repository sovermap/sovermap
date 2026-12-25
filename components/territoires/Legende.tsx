import { SEUIL_PEU_DE_DOMAINES } from "@/lib/donnees/territoires-parts";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";
import { CARTE_TERRITOIRES } from "@/lib/i18n/navigateur-territoires";

/**
 * The legend of the colour scale, at the top of the map's frame:
 * what the colour measures in one line, the five classes as one scale with its bounds at their joints, and the hatched class
 * of a territory with too few domains to say. The colour is never alone: a screen reader hears every class in full, and
 * every territory has its figures (hover, list). The long definition of the share is in « How to read this map », beside it.
 */
export function Legende({ langue, sansPart = false }: { langue: Langue; sansPart?: boolean }) {
  const t = CARTE_TERRITOIRES[langue].commun;
  const { nombre } = formats(langue);
  // The index does not carry the shares yet: no colour is told, and the page says when it will be.
  if (sansPart) return <p className="releve-note legende-part">{t.partAbsente}</p>;
  return (
    <div className="legende-part">
      <p className="legende-mesure">{t.mesure}</p>
      <ul className="legende-classes" aria-label={t.legende}>
        {t.paliers.map((libelle, i) => (
          <li key={libelle}>
            <span className={`pastille part-${i}`} aria-hidden="true" />
            <span className="cache">{libelle}</span>
            <span className="legende-borne" aria-hidden="true">
              {t.bornes[i]}
            </span>
          </li>
        ))}
        <li>
          <span className="pastille part-peu" aria-hidden="true" />
          {t.peu(nombre(SEUIL_PEU_DE_DOMAINES))}
        </li>
      </ul>
    </div>
  );
}
