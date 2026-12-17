import Link from "next/link";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";

/**
 * The approach in three sentences (MEGA C8, H.2): what is measured, how, and why it matters, then the two ways to read on,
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
          <Link className="demarche-lien" href={chemin(langue, "/pourquoi-ca-compte")} prefetch={false}>
            <span className="demarche-nom">{t.lienEnjeux}</span>
            <span className="entree-fleche" aria-hidden="true" />
          </Link>
        </li>
        <li role="listitem">
          <Link className="demarche-lien" href={chemin(langue, "/methode")} prefetch={false}>
            <span className="demarche-nom">{t.lienMethode}</span>
            <span className="entree-fleche" aria-hidden="true" />
          </Link>
        </li>
      </ul>
    </div>
  );
}
