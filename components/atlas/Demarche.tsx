import Link from "next/link";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";

/**
 * The approach in three sentences (MEGA C8, H.2): what is measured, how, and why it matters, with a link to the stakes and
 * one to the method.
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
          <Link href={chemin(langue, "/pourquoi-ca-compte")} prefetch={false}>
            {t.lienEnjeux}
          </Link>
        </li>
        <li role="listitem">
          <Link href={chemin(langue, "/methode")} prefetch={false}>
            {t.lienMethode}
          </Link>
        </li>
      </ul>
    </div>
  );
}
