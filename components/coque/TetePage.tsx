import type { ReactNode } from "react";
import { Texte } from "@/components/texte/Texte";
import type { Langue } from "@/lib/i18n/langue";
import { FilAriane, type Miette } from "./FilAriane";
import { Fraicheur } from "./Fraicheur";

/**
 * The head of every page but the home: where one is and the day of the data, the title, its facts, then the text with its
 * note beside it, and what follows (the last change, the links). The code has the order of the eye; the two columns are
 * those of the layers and of the chain (app/globals.css). Nothing takes room when it has nothing to say.
 */
export function TetePage({
  langue,
  miettes,
  nature,
  modifiee,
  titre,
  marque,
  precision,
  cartouche,
  phrases = [],
  note,
  children,
}: {
  langue: Langue;
  miettes: readonly Miette[];
  /** What the page is about, in a word (« Commune »), at the end of the breadcrumb. */
  nature?: string | undefined;
  modifiee?: string | null;
  /** Its title, always a TitrePage. */
  titre: ReactNode;
  /** The words that go with the blue arc of the logo. */
  marque?: string | null;
  /** A line that belongs to the title: the translation of a name, the notice of a translated page. */
  precision?: ReactNode;
  cartouche?: ReactNode;
  phrases?: readonly string[];
  /** What the words of the text mean, in small type. */
  note?: ReactNode;
  children?: ReactNode;
}) {
  const texte = phrases.join(" ");
  const suite = children !== undefined && children !== null;
  return (
    <div className="tete">
      <div className="tete-ligne">
        <FilAriane
          langue={langue}
          miettes={miettes}
          {...(nature === undefined ? {} : { nature })}
          {...(modifiee === undefined ? {} : { modifiee })}
        />
        <Fraicheur langue={langue} />
      </div>
      {titre}
      {marque === undefined || marque === null ? null : <p className="marque-fil hors-ue">{marque}</p>}
      {precision}
      {cartouche}
      {texte === "" && note === undefined && !suite ? null : (
        <div className="tete-corps">
          {texte === "" ? null : (
            <p className="chapo">
              <Texte texte={texte} />
            </p>
          )}
          {note === undefined ? null : <p className="tete-note releve-note">{note}</p>}
          {suite ? <div className="tete-suite">{children}</div> : null}
        </div>
      )}
    </div>
  );
}
