import type { CSSProperties, ReactNode } from "react";

export type Paire = {
  cle: string;
  nom: ReactNode;
  valeur: ReactNode;
  /** The accent: this line counts what is outside the European Union, and there is some. */
  horsUE?: boolean;
};

/** From this many lines the list takes the two halves of the column on a computer. */
const LONGUE = 8;

/**
 * Names and their values, drawn one way on every page (DESIGN.md §3, « .paires » in app/globals.css): the name on the left,
 * its value at the right edge, a hairline under both.
 */
export function Paires({ lignes }: { lignes: readonly Paire[] }) {
  const longue = lignes.length >= LONGUE;
  return (
    <dl
      className={longue ? "paires paires-longues" : "paires"}
      style={longue ? ({ "--rangs": Math.ceil(lignes.length / 2) } as CSSProperties) : undefined}
    >
      {lignes.map(({ cle, nom, valeur, horsUE }) => (
        <div key={cle} className={horsUE === true ? "hors-ue" : undefined}>
          <dt>{nom}</dt>
          <dd>{valeur}</dd>
        </div>
      ))}
    </dl>
  );
}
