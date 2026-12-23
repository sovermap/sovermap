import { Fleche } from "@/components/atlas/Fleche";
import { Lien } from "@/components/texte/Lien";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";

/**
 * The approach in three sentences: what is measured, how, and why it matters, then the two ways to read on,
 * the stakes and the method, as two keys side by side: each one is a link with its name and a drawn arrow.
 */
export function Demarche({ langue }: { langue: Langue }) {
  const t = dictionnaire(langue).accueil.demarche;
  return (
    <div className="demarche">
      <p>
        {t.mesure} {t.comment} {t.enjeu}
      </p>
      <ul className="demarche-liens" role="list">
        <li role="listitem">
          <Lien className="demarche-lien" href={chemin(langue, "/pourquoi-ca-compte")}>
            <span className="demarche-nom">{t.lienEnjeux}</span>
            <Fleche />
          </Lien>
        </li>
        <li role="listitem">
          <Lien className="demarche-lien" href={chemin(langue, "/methode")}>
            <span className="demarche-nom">{t.lienMethode}</span>
            <Fleche />
          </Lien>
        </li>
      </ul>
    </div>
  );
}
