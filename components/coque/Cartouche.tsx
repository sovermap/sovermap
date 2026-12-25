import type { CSSProperties } from "react";
import { Texte } from "@/components/texte/Texte";
import { Valeur } from "@/components/texte/Valeur";
import type { Case } from "@/lib/donnees/ouvertures";

/** The titles' font draws the narrow space of a number (U+202F) as a hair: the no-break space parts its thousands. */
const espacee = (valeur: string): string => valeur.replaceAll("\u202f", "\u00a0");

/**
 * The facts of a page, one to three, between two engraved rules under its title (DESIGN.md §9): what each is about, then
 * its value. On a computer they stand side by side, the last one over the note of the text; on a phone, one under the
 * other. A list of names and values for who listens. Nothing at all without a fact.
 */
export function Cartouche({ cases }: { cases: readonly Case[] }) {
  if (cases.length === 0) return null;
  return (
    <dl className="cartouche" style={{ "--cases": cases.length } as CSSProperties}>
      {cases.map(({ mot, valeur, genre, precision, horsUE }) => (
        <div key={mot} className="case">
          <dt>{mot}</dt>
          <dd>
            <b className={horsUE === true ? `case-${genre} hors-ue` : `case-${genre}`}>
              {genre === "adresse" ? <Valeur texte={valeur} /> : <Texte texte={espacee(valeur)} />}
            </b>
            {precision === undefined ? null : (
              <>
                {" "}
                <span>{precision}</span>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
