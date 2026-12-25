import { fraicheurDe } from "@/lib/donnees/fraicheur";
import { lecteur } from "@/lib/donnees/lecture";
import { maintenant } from "@/lib/donnees/maintenant";
import { qualiteDe } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

/**
 * On every page of the full site (D.2; plan § 6), in its head (TetePage.tsx), behind an open door only: the date of the last collection, and past
 * 36 hours the mention « données en retard », in words under a thick rule, never in red (DESIGN.md §1). Nothing when the
 * state cannot be read: the page says it in its own place. On a page prepared at build, it is computed
 * then: the pages are made again after each publication, and once the data are late (deploiement.yml).
 */
export async function Fraicheur({ langue }: { langue: Langue }) {
  const etat = await lecteur.etat();
  if (etat.statut !== "ok") return null;
  const t = dictionnaire(langue).fraicheur;
  const f = fraicheurDe(qualiteDe(etat.donnees), await maintenant());
  const { dateDite, heureDite } = formats(langue);
  const date = t.dateHeure(dateDite(f.derniereCollecte), heureDite(f.derniereCollecte));
  return (
    // What the deployment's workflow reads to know whether the pages served are the day's (deploiement.yml).
    <div
      className="fraicheur"
      data-collecte={f.derniereCollecte}
      data-donnees={process.env.SOVERMAP_REVISION || undefined}
    >
      <p>{t.derniereCollecte(date)}</p>
      {f.enRetard ? (
        <p className="fraicheur-retard">
          <strong>{t.enRetard}</strong>
          <span>{t.retard}</span>
        </p>
      ) : null}
    </div>
  );
}
