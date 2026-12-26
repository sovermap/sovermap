import { Fragment, type ReactNode } from "react";
import { Morceaux, morceaux } from "@/components/texte/Valeur";
import { morceauxDuNom } from "@/lib/titre";

/**
 * What a sentence never cuts: a web address, an e-mail address, the name of a file or the name of a site, in which a browser would put the hyphen of a French
 * word (« educa-tion.gouv.fr »); a compound name (États-Unis, Royaume-Uni, Pays-Bas…); a date, a range or a number written
 * with a hyphen (« 2026-12-22 », « 2024-2025 », « C-703/22 », « SHA-256 »); a word with the small one that leans on it
 * (« sont-ils », « mesure-t-il », « ce jour-là », « celui-ci », « lui-même », « au-delà »); the last word of a company's
 * name and its legal form (« OVH SAS », « Services, Inc. »).
 */
const ENTIER =
  /(https?:\/\/[^\s,;)»]*[^\s,;)».]|[\w.-]+@(?:[a-z0-9-]+\.)+[a-z]{2,}|[A-Za-z0-9]+(?:_[A-Za-z0-9]+)+(?:\.[a-z0-9]+)*|(?<![\p{L}\d.-])\p{Lu}[\p{L}\d.&’-]*,? (?:SASU?|SARL|SA|SE|SNC|SCA|GIE|Inc\.|LLC|Ltd|GmbH|AG|KG|AB|ApS|PLC|plc|B\.V\.|N\.V\.|S\.A\.|S\.p\.A\.|S\.r\.l\.)(?![\p{L}\d-])|(?:[a-z0-9-]+\.)+[a-z]{2,}|(?<![\p{L}\d-])(?:\p{Lu}+|\d+)(?:-\d+)+(?:\/\d+)?|\p{Lu}[\p{L}’']*(?:-\p{Lu}[\p{L}’']*)+|[\p{L}’']+-(?:là|ci|ce|il|ils|elle|elles|on|nous|vous|moi|même|mêmes|delà|t-(?:il|ils|elle|elles|on))(?![\p{L}-]))/u;
/** The longest name of a site that a sentence keeps whole, in characters: beyond, it breaks after a hyphen or a dot. */
const NOM_ENTIER = 24;
/** A word and its note calls, « Unis [1] », « Unis[1] » or « Unis[1][2] »: the calls stay glued to their word. */
const APPEL = /(\S+?)((?:\s?\[\d+\])+)/;

/**
 * The pieces of what a sentence never cuts: an address breaks after its slashes and its dots, an e-mail address after its
 * « @ », the name of a file after its underscores, a very long name after a hyphen. Without these places a justified line of a
 * phone would end before a long name, with wide gaps between its words.
 */
const enMorceaux = (m: string): string[] =>
  m.includes("://")
    ? morceaux(m)
    : /[@_]/.test(m)
      ? m.split(/(?<=[@_])/)
      : m.includes(".") && !m.includes(" ") && m.length > NOM_ENTIER
        ? morceauxDuNom(m)
        : [m];

function noms(texte: string, cle: string): ReactNode[] {
  return texte.split(ENTIER).map((m, i) => (i % 2 === 1 ? <Morceaux key={`${cle}-${i}`} de={enMorceaux(m)} /> : m));
}

/** A sentence of the site: the names it holds stay whole. */
export function Texte({ texte }: { texte: string }) {
  // A separator « · » never starts a line: a non-breaking space glues it to the word before it.
  return <>{noms(texte.replaceAll(" · ", "\u00a0· "), "t")}</>;
}

/**
 * A paragraph with note calls: each « [n] » becomes a call glued to the word before it, linked to note n, with its own
 * anchor for the way back. `appels` counts the calls of the page, paragraph after paragraph (call it in order).
 */
export function texteAvecAppels(texte: string, appels: Map<string, number>): ReactNode {
  const sortie: ReactNode[] = [];
  let reste = texte;
  let i = 0;
  for (let m = APPEL.exec(reste); m; m = APPEL.exec(reste)) {
    const [entier, mot = "", suite = ""] = m;
    sortie.push(<Fragment key={`a-${i}`}>{noms(reste.slice(0, m.index), `a-${i}`)}</Fragment>);
    const renvois = [...suite.matchAll(/\[(\d+)\]/g)].map((r, j) => {
      const numero = r[1] ?? "";
      const n = (appels.get(numero) ?? 0) + 1;
      appels.set(numero, n);
      return (
        <a
          key={`r-${i}-${j}`}
          id={n === 1 ? `appel-${numero}` : `appel-${numero}-${n}`}
          className="renvoi"
          href={`#note-${numero}`}
        >
          [{numero}]
        </a>
      );
    });
    sortie.push(
      <span key={`b-${i}`} className="nb">
        {noms(mot, `b-${i}`)}
        {renvois}
      </span>,
    );
    reste = reste.slice(m.index + entier.length);
    i += 1;
  }
  sortie.push(<Fragment key="fin">{noms(reste, "fin")}</Fragment>);
  return <>{sortie}</>;
}
