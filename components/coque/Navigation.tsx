import type { ReactNode } from "react";
import { BarreDeFamilles } from "./BarreDeFamilles";
import { MenuTelephone } from "./MenuTelephone";
import { RechercheEntete } from "./RechercheEntete";
import { Lien } from "@/components/texte/Lien";
import type { Langue } from "@/lib/i18n/langue";
import { COQUE } from "@/lib/i18n/navigateur-coque";
import { type Famille, famillesDeMenu, type LienDeMenu, placeDansLeMenu } from "@/lib/navigation";

/**
 * A list of links, one under the other. A menu is a list (RGAA 4.1.2, criterion 9.3): the roles are said, should a
 * browser drop the list's meaning with its markers. A link is marked when it leads to the page being read (« page ») or to
 * the one it belongs to (« true »: a ministry's page marks « Ministères »).
 */
function Liens({
  liens,
  adresse,
  nomme,
}: {
  liens: readonly LienDeMenu[];
  adresse: string | undefined;
  nomme?: string;
}) {
  const { page } = placeDansLeMenu(adresse);
  return (
    <ul className="famille-liens" role="list" aria-labelledby={nomme}>
      {liens.map((l) => (
        <li key={l.vers} role="listitem">
          <Lien href={l.vers} aria-current={l.page !== page ? undefined : l.page === adresse ? "page" : "true"}>
            {l.texte}
          </Lien>
        </li>
      ))}
    </ul>
  );
}

/**
 * The menu of the site (DESIGN.md § 9; the computer's bar and the phone's full screen, one art direction). A computer:
 * the three families, Explorer, Comprendre, Données, each a native disclosure that opens its pages under its name (no
 * script; opening one closes the others; Escape closes it), then the search (a key that opens the site's own search
 * under the bar) and « FR · EN ». A phone: a lens and « Menu », which open one full screen with the search first and
 * the three families under it (MenuTelephone.tsx). Only one of the two is ever shown, so only one navigation is ever
 * read.
 */
export function Navigation({
  langue,
  adresse,
  bascule,
}: {
  langue: Langue;
  /** The French address of the page being read; none on a page that found nothing. */
  adresse: string | undefined;
  bascule: ReactNode;
}) {
  const t = COQUE[langue].coque.navigation;
  const familles = famillesDeMenu(langue);
  /** The family of the page being read: said to who listens in both menus, underlined in the bar. */
  const lue = (cle: Famille) => (cle === placeDansLeMenu(adresse).famille ? "true" : undefined);
  const langues =
    bascule === undefined ? null : (
      <li className="langues" role="listitem">
        {bascule}
      </li>
    );
  return (
    <>
      <BarreDeFamilles libelle={t.libelle}>
        <ul className="familles" role="list">
          {familles.map((f) => (
            <li key={f.cle} role="listitem" className="famille">
              <details name="famille">
                <summary aria-current={lue(f.cle)}>{f.nom}</summary>
                <Liens liens={f.liens} adresse={adresse} />
              </details>
            </li>
          ))}
          <li className="entete-outil" role="listitem">
            <RechercheEntete langue={langue} libelle={t.rechercher} />
          </li>
          {langues}
        </ul>
      </BarreDeFamilles>
      <MenuTelephone
        titre={t.menu}
        fermer={t.fermer}
        rechercher={t.rechercher}
        libelle={t.libelle}
        langue={langue}
        langues={bascule === undefined ? null : <div className="langues">{bascule}</div>}
        familles={
          <ul className="familles" role="list">
            {familles.map((f) => (
              <li key={f.cle} role="listitem" className="famille">
                <p className="famille-nom" id={`famille-nom-${f.cle}`} aria-current={lue(f.cle)}>
                  {f.nom}
                </p>
                <Liens liens={f.liens} adresse={adresse} nomme={`famille-nom-${f.cle}`} />
              </li>
            ))}
          </ul>
        }
      />
    </>
  );
}
