import type { ReactNode } from "react";
import { BarreDeFamilles } from "./BarreDeFamilles";
import { LienMenu } from "./LienMenu";
import { MenuTelephone } from "./MenuTelephone";
import { RechercheEntete } from "./RechercheEntete";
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
 * The menu of the site (chantier 5, F; DESIGN.md § 9; chantier 8, second round: the computer's bar and the phone's full
 * screen, one art direction). A computer: the three families, Explorer, Comprendre, Données, each a native disclosure
 * that opens its pages under its name (no script; opening one closes the others; Escape closes it), then the search
 * (a key that opens the site's own search under the bar) and « FR · EN ». A phone: a lens and « Menu », which open one
 * full screen with the search first and the three families under it (MenuTelephone.tsx). Only one of the two is ever
 * shown, so only one navigation is ever read.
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
      <BarreDeFamilles libelle={d.coque.navigation.libelle}>
        <ul className="familles" role="list">
          {familles.map((f) => (
            <li key={f.cle} role="listitem" className="famille">
              <details name="famille">
                <summary>{f.nom}</summary>
                <Liens liens={f.liens} />
              </details>
            </li>
          ))}
          <li className="entete-outil" role="listitem">
            <RechercheEntete langue={langue} libelle={d.coque.navigation.rechercher} />
          </li>
          {langues}
        </ul>
      </BarreDeFamilles>
      <MenuTelephone
        titre={d.coque.navigation.menu}
        fermer={d.coque.navigation.fermer}
        rechercher={d.coque.navigation.rechercher}
        libelle={d.coque.navigation.libelle}
        langue={langue}
        langues={bascule === undefined ? null : <div className="langues">{bascule}</div>}
        familles={
          <ul className="familles" role="list">
            {familles.map((f) => (
              <li key={f.cle} role="listitem" className="famille">
                <p className="famille-nom" id={`famille-nom-${f.cle}`}>
                  {f.nom}
                </p>
                <Liens liens={f.liens} nomme={`famille-nom-${f.cle}`} />
              </li>
            ))}
          </ul>
        }
      />
    </>
  );
}
