import { Texte } from "@/components/texte/Texte";
import { nomPays, type SocieteIndex } from "@/lib/donnees/radiographie";
import { detentionDe } from "@/lib/i18n/controles";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import type { Langue } from "@/lib/i18n/langue";

/**
 * The second line of a company in a table, each value after its word: its parent (or that none was found), or what it is;
 * and its own seat, when it differs from the retained one or when none is retained. `deux`: its seat and its parent's.
 */
export function Detention({
  cle,
  s,
  deux = false,
  langue,
}: {
  cle: string;
  s: SocieteIndex;
  deux?: boolean;
  langue: Langue;
}) {
  const t = dictionnaire(langue).fiche;
  const detention = s.mere === null ? { sorte: "mere" as const, texte: t.mereNonTrouvee } : detentionDe(cle, s, langue);
  const propre = deux || s.paysRetenu !== s.pays;
  const paysMere = deux ? nomPays(s.paysMere, langue) : null;
  return (
    <>
      {detention === null ? null : (
        <p data-l={t[detention.sorte]}>
          <Texte texte={detention.texte === "" ? t.mereAucune : detention.texte} />
        </p>
      )}
      {propre ? <p data-l={t.siegePropre}>{nomPays(s.pays, langue) ?? s.pays}</p> : null}
      {paysMere === null ? null : <p data-l={t.siegeMere}>{paysMere}</p>}
    </>
  );
}
