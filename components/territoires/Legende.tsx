import { SEUIL_PEU_DE_DOMAINES } from "@/lib/donnees/territoires-parts";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

/**
 * The legend of the colour scale (rule 0.4 of chantier 4, the map of the territories): what the colour measures in one
 * sentence, the five classes with their words, and the hatched class of a territory with too few domains to say. The
 * colour is never alone: every class has its words here, and every territory its figures (hover, list, table).
 */
export function Legende({ langue }: { langue: Langue }) {
  const t = dictionnaire(langue).carteTerritoires.commun;
  const { nombre } = formats(langue);
  return (
    <div className="legende-part">
      <p className="legende-mesure">{t.mesure}</p>
      <ul className="legende-classes" aria-label={t.legende}>
        {t.paliers.map((libelle, i) => (
          <li key={libelle}>
            <span className={`pastille part-${i}`} aria-hidden="true" />
            {libelle}
          </li>
        ))}
        <li>
          <span className="pastille part-peu" aria-hidden="true" />
          {t.peu(nombre(SEUIL_PEU_DE_DOMAINES))}
        </li>
      </ul>
      <p className="releve-note">{t.definition}</p>
    </div>
  );
}
