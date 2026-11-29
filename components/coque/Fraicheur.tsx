import { connection } from "next/server";
import { fraicheurDe } from "@/lib/donnees/fraicheur";
import { lecteur } from "@/lib/donnees/lecture";
import { maintenant } from "@/lib/donnees/maintenant";
import { qualiteDe } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

/**
 * On every page of the full site (D.2; plan § 6), behind an open door only: the date of the last collection, and past
 * 36 hours the mention « données en retard », in words under a thick rule, never in red (DESIGN.md §1). Nothing when the
 * state cannot be read: the page says it in its own place. Rendered at each request, never at build time: connection()
 * comes before any read (the review of PR 22), and the page that carries it is kept by the CDN (lib/cache.ts).
 */
export async function Fraicheur({ langue }: { langue: Langue }) {
  await connection();
  const etat = await lecteur.etat();
  if (etat.statut !== "ok") return null;
  const t = dictionnaire(langue).fraicheur;
  const f = fraicheurDe(qualiteDe(etat.donnees), await maintenant());
  const { date: jour, heureUtc } = formats(langue);
  const date = t.dateHeure(jour(f.derniereCollecte), heureUtc(f.derniereCollecte));
  return (
    <div className="fraicheur">
      <p>{t.derniereCollecte(date)}</p>
      {f.enRetard ? (
        <p className="fraicheur-retard">
          <strong>{t.enRetard}</strong>
          <span>{t.retard(String(Math.floor(f.ageHeures)))}</span>
        </p>
      ) : null}
    </div>
  );
}
