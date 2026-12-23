import { SEUIL_PEU_DE_DOMAINES } from "@/lib/donnees/territoires-parts";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";
import { CARTE_LIRE, CARTE_TERRITOIRES } from "@/lib/i18n/navigateur-territoires";

/**
 * How to read the territories' map, beside the legend: a fold that opens over the map, never pushing
 * what is under it (nothing moves when it opens). What the colour measures and how the share is counted, the hatching, and
 * the way in by keyboard (the shapes are not tab stops: the list beside the map does the same), by mouse and by phone.
 * A native <details>: it opens without a script.
 */
export function CommentLire({ langue, sansPart = false }: { langue: Langue; sansPart?: boolean }) {
  const t = CARTE_LIRE[langue];
  return (
    <details className="carte-lire">
      <summary className="carte-lire-titre">{t.titre}</summary>
      <div className="carte-lire-corps">
        <ul>
          {sansPart ? null : (
            <>
              <li>{CARTE_TERRITOIRES[langue].commun.definition}</li>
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
