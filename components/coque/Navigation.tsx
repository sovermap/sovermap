import type { ReactNode } from "react";
import { LienMenu } from "./LienMenu";
import { MenuTelephone } from "./MenuTelephone";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import type { Langue } from "@/lib/i18n/langue";
import { famillesDeMenu, type LienDeMenu } from "@/lib/navigation";

/**
 * A list of links, one under the other. A menu is a list (RGAA 4.1.2, criterion 9.3): the roles are said, should a
 * browser drop the list's meaning with its markers.
 */
function Liens({ liens, nomme }: { liens: readonly LienDeMenu[]; nomme?: string }) {
  return (
    <ul className="famille-liens" role="list" aria-labelledby={nomme}>
      {liens.map((l) => (
        <li key={l.vers} role="listitem">
          <LienMenu vers={l.vers} texte={l.texte} />
        </li>
      ))}
    </ul>
  );
}

/**
 * The menu of the site (chantier 5, F; DESIGN.md § 9): three families, Explorer, Comprendre, Données, then « FR · EN ».
 * On a computer, each family is a native disclosure that opens its pages in one column under its name (no script;
 * opening one closes the others); on a phone, a single « Menu » that opens the three families over the whole screen
 * (MenuTelephone.tsx), one under the other, all in the same column. Only one of the two is ever shown, so only one navigation is ever read.
 */
export function Navigation({ langue, bascule }: { langue: Langue; bascule: ReactNode }) {
  const d = dictionnaire(langue);
  const familles = famillesDeMenu(langue);
  const langues =
    bascule === undefined ? null : (
      <li className="langues" role="listitem">
        {bascule}
      </li>
    );
  return (
    <>
      <nav className="navigation navigation-barre" aria-label={d.coque.navigation.libelle}>
        <ul className="familles" role="list">
          {familles.map((f) => (
            <li key={f.cle} role="listitem" className="famille">
              <details name="famille">
                <summary>{f.nom}</summary>
                <Liens liens={f.liens} />
              </details>
            </li>
          ))}
          {langues}
        </ul>
      </nav>
      <MenuTelephone titre={d.coque.navigation.menu}>
        <nav className="navigation" aria-label={d.coque.navigation.libelle}>
          <ul className="familles" role="list">
            {/* On a phone the header has no room for it: the language switch is the first thing of the menu (E.1). */}
            {langues}
            {familles.map((f) => (
              <li key={f.cle} role="listitem" className="famille">
                <p className="famille-nom" id={`famille-nom-${f.cle}`}>
                  {f.nom}
                </p>
                <Liens liens={f.liens} nomme={`famille-nom-${f.cle}`} />
              </li>
            ))}
          </ul>
        </nav>
      </MenuTelephone>
    </>
  );
}
