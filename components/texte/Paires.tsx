import type { CSSProperties, ReactNode } from "react";

export type Paire = {
  cle: string;
  nom: ReactNode;
  valeur: ReactNode;
  /** The accent: this line counts what is outside the European Union, and there is some. */
  horsUE?: boolean;
};

/**
 * Names and their values, drawn one way on every page (DESIGN.md §5, « .paires » in app/globals.css): in a panel, the name
 * on the left and its value at the right; on a computer the lines fill two columns, one after the other.
 */
export function Paires({ lignes }: { lignes: readonly Paire[] }) {
  return (
    <dl className="paires" style={{ "--rangs": Math.ceil(lignes.length / 2) } as CSSProperties}>
      {lignes.map(({ cle, nom, valeur, horsUE }) => (
        <div key={cle} className={horsUE === true ? "hors-ue" : undefined}>
          <dt>{nom}</dt>
          <dd className={valeur === "0" ? "z" : undefined}>{valeur}</dd>
        </div>
      ))}
    </dl>
  );
}
