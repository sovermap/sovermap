import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";
import { MORCEAUX } from "@/lib/i18n/navigateur-morceaux";
import { ORIGINE } from "@/lib/site";
import { Partager } from "./Partager";
import { Valeur } from "./Valeur";

/**
 * « Citer cette page »: the page's title, the date of the data it shows and its canonical address, as plain text of the
 * served HTML; then « Partager », the browser's own share sheet when it has one. Nothing is stored in the browser. In the
 * page's language (plan K): its words, its date, its address.
 */
export function Citer({
  titre,
  chemin,
  date,
  langue,
}: {
  titre: string;
  chemin: string;
  date: string;
  langue: Langue;
}) {
  const t = MORCEAUX[langue].citer;
  const adresse = `${ORIGINE}${chemin}`;
  return (
    <section className="releve citer" aria-labelledby="citer-titre">
      <h2 id="citer-titre">{t.titre}</h2>
      <p>
        {t.modele(titre, formats(langue).dateDite(date))}
        <span className="citer-adresse">
          <Valeur texte={adresse} />
        </span>
        {t.fin}
      </p>
      <Partager titre={titre} adresse={adresse} libelle={t.partager} />
    </section>
  );
}
