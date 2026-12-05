import { dictionnaire } from "@/lib/i18n/dictionnaire";
import type { Langue } from "@/lib/i18n/langue";

/**
 * How to read the territories' map, in words, under it (chantier 4): what the colour measures and why it is a minimum,
 * the hatching, the way in by keyboard (the shapes are not tab stops: the panel beside the map does the same) and by
 * phone. Rendered by the server: it reads without a script, like the legend.
 */
export function CommentLire({ langue, sansPart = false }: { langue: Langue; sansPart?: boolean }) {
  const t = dictionnaire(langue).carteLire;
  return (
    <div className="carte-lire">
      <h3>{t.titre}</h3>
      <ul>
        {sansPart ? null : (
          <>
            <li>{t.couleur}</li>
            <li>{t.chiffreTitre}</li>
            <li>{t.jamaisSeule}</li>
            <li>{t.hachures}</li>
          </>
        )}
        <li>{t.clavier}</li>
        <li>{t.telephone}</li>
      </ul>
    </div>
  );
}
