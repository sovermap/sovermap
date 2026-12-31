import type { CSSProperties, ReactNode } from "react";

export type EnTete = {
  nom: ReactNode;
  /**
   * n: a number; s: who serves, and from where; d: the second line of a name; t: keys. The first column, the name, has none.
   */
  sorte?: "n" | "s" | "d" | "t";
};

/** A word that the style writes beside a value: a string of CSS. */
const chaine = (mot: string): string => `"${mot.replace(/["\\]/g, "")}"`;

/**
 * The one drawing of every data table (DESIGN.md §5, « .fiche » in app/globals.css): a panel, its headings inside, a line
 * for each entry. The name comes first, then its number at the right, then who serves it and from where, then the rest in
 * grey. The cells are written in the order they are read; the grid of the row puts them in their columns.
 *
 * `genre` says how a row folds on a phone, where there is no room for its columns: « l », under the name, each value after
 * its word (`mots`, written once here by the style and read aloud with the value); « m », the numbers one after the other,
 * each before its word (`data-l`). Without it, the row keeps its columns.
 *
 * The roles are written out: a table drawn as a grid is no longer one for every browser.
 */
export function Fiche({
  titre,
  genre,
  colonnes,
  entetes,
  mots = [],
  entre,
  retrait,
  place,
  corps,
  pied,
  children,
}: {
  /** The id of the title that names the table. */
  titre: string;
  genre?: "l" | "m";
  /** The columns of a row, as the grid takes them. */
  colonnes: string;
  entetes: readonly EnTete[];
  /** The words of the lines of the « s » cell, on a phone. */
  mots?: readonly string[];
  /** On a computer: what stands between a word (`data-l`) and its value, in the second line of a name. */
  entre?: string;
  /** On a phone: the room of those words, and the one that a number takes on the first line of a name. */
  retrait?: string;
  place?: string;
  /** The id of the body, for the tools of a long table. */
  corps?: string;
  pied?: ReactNode;
  children: ReactNode;
}) {
  const style: Record<string, string> = { "--c": colonnes };
  if (mots[0] !== undefined) style["--a"] = chaine(mots[0]);
  if (mots[1] !== undefined) style["--b"] = chaine(mots[1]);
  if (entre !== undefined) style["--p"] = chaine(entre);
  if (retrait !== undefined) style["--marge-mots"] = retrait;
  if (place !== undefined) style["--n"] = place;
  return (
    <table
      role="table"
      className={genre === undefined ? "fiche" : `fiche plie fiche-${genre}`}
      aria-labelledby={titre}
      style={style as CSSProperties}
    >
      <thead role="rowgroup">
        <tr role="row">
          {entetes.map(({ nom, sorte }, i) => (
            <th key={i} role="columnheader" scope="col" className={sorte}>
              {nom}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" id={corps}>
        {children}
      </tbody>
      {pied === undefined ? null : <tfoot role="rowgroup">{pied}</tfoot>}
    </table>
  );
}

/** The name of a row: the heading of all that follows. */
export function Nom({ children, lang }: { children: ReactNode; lang?: string | undefined }) {
  return (
    <th role="rowheader" scope="row" lang={lang}>
      {children}
    </th>
  );
}

/** A cell; `mot`: the word that the style writes beside its number on a phone. */
export function Case({ sorte, mot, children }: { sorte: string; mot?: string; children: ReactNode }) {
  return (
    <td role="cell" className={sorte} data-l={mot}>
      {children}
    </td>
  );
}
