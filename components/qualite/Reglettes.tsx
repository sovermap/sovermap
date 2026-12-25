import type { CSSProperties } from "react";
import type { Fraicheur } from "@/lib/donnees/fraicheur";
import type { Qualite } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import type { Langue } from "@/lib/i18n/langue";
import { gardeFous } from "./garde-fous";

/**
 * Each guard as a thread, from 0 to twice its limit: heavy up to its value, a dot there, and the limit across its middle.
 * The value, the limit and the verdict are written; the thread is a picture, hidden from screen readers. A value beyond
 * twice the limit stops at the end of the thread; a value not published has no dot.
 */
export function Reglettes({ q, f, langue }: { q: Qualite; f: Fraicheur; langue: Langue }) {
  const qualite = dictionnaire(langue).qualite;
  const g = qualite.gardeFous;
  return (
    <section className="releve" aria-labelledby="q-gardes">
      <h2 id="q-gardes">{qualite.sections.gardeFous}</h2>
      <ul className="reglettes">
        {gardeFous(q, f, langue).map((gf) => {
          const part = gf.valeur === null ? null : Math.round(Math.min(1, gf.valeur / (2 * gf.limite)) * 10000) / 100;
          return (
            <li key={gf.cle}>
              <p className="reglette-nom">{gf.libelle}</p>
              <p className="reglette-valeur">{gf.texte ?? qualite.nonPublie}</p>
              <div className="reglette-fil" aria-hidden="true">
                {part === null ? null : <i style={{ "--part": `${part}%` } as CSSProperties} />}
              </div>
              <p className="reglette-limite">
                <span aria-hidden="true">0</span>
                <span>{g.limite(gf.texteLimite)}</span>
              </p>
              {gf.tenu === null ? null : <p className="reglette-verdict">{gf.tenu ? g.tenu : g.depasse}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
