import { SEUIL_PEU_DE_DOMAINES } from "@/lib/donnees/territoires-parts";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

/**
 * How to read the territories' map, beside the legend (chantier 8, F, rule 6): a fold that opens over the map, never pushing
 * what is under it (nothing moves when it opens). What the colour measures and how the share is counted, the hatching, and
 * the way in by keyboard (the shapes are not tab stops: the list beside the map does the same), by mouse and by phone.
 * Rendered by the server, a native <details>: it opens without a script.
 */
export function CommentLire({ langue, sansPart = false }: { langue: Langue; sansPart?: boolean }) {
  const d = dictionnaire(langue);
  const t = d.carteLire;
  return (
    <details className="carte-lire">
      <summary className="carte-lire-titre">{t.titre}</summary>
      <div className="carte-lire-corps">
        <ul>
          {sansPart ? null : (
            <>
              <li>{d.carteTerritoires.commun.definition}</li>
              <li>{t.couleur}</li>
              <li>{t.hachures(formats(langue).nombre(SEUIL_PEU_DE_DOMAINES))}</li>
            </>
          )}
          <li>{t.usage}</li>
        </ul>
      </div>
    </details>
  );
}
