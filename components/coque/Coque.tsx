import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { autreLangue, chemin, type Langue, LANGUES } from "@/lib/i18n/langue";
import { pagesDeTexte } from "@/lib/i18n/pages-de-texte";
import { servedVersion, sitePublic } from "@/lib/site";
import { Fraicheur } from "./Fraicheur";

/** The navigation's pages, by their French addresses (DESIGN.md §9). */
const NAVIGATION = ["/", "/ministeres", "/societes", "/territoires", "/journal", "/methode", "/donnees"] as const;
const NOMS = {
  "/": "atlas",
  "/ministeres": "ministeres",
  "/societes": "societes",
  "/territoires": "territoires",
  "/journal": "journal",
  "/methode": "methode",
  "/donnees": "donnees",
} as const;

/**
 * A menu is a list (RGAA 4.1.2, criterion 9.3; MEGA C3, G.3): a list and items that take no box (« liste-liens »), so
 * the links stay the items of the row or of the column, as before; their roles are said, should a browser drop them.
 */
function ListeDeLiens({
  liens,
  bascule,
}: {
  liens: readonly { vers: string; texte: string }[];
  /** The language switch, the navigation's last item (« FR · EN »), which keeps its own box. */
  bascule?: ReactNode;
}) {
  return (
    <ul className="liste-liens" role="list">
      {liens.map((l) => (
        <li key={l.vers} role="listitem">
          <Link href={l.vers} prefetch={false}>
            {l.texte}
          </Link>
        </li>
      ))}
      {bascule === undefined ? null : (
        <li className="langues" role="listitem">
          {bascule}
        </li>
      )}
    </ul>
  );
}

/**
 * The language switch (plan K; DESIGN.md §9): « FR · EN », the page's language in text, the other a plain link (it has
 * its own root layout: the browser loads the whole page anyway) to the same page in that language, with its language
 * (lang, hreflang) and its name (title).
 */
function Bascule({ langue, vers }: { langue: Langue; vers: string }) {
  const d = dictionnaire(langue);
  return LANGUES.map((l, i) => (
    <Fragment key={l}>
      {i > 0 ? <span aria-hidden="true">·</span> : null}
      {l === langue ? (
        <span aria-current="true">{d.coque.langues[l].code}</span>
      ) : (
        <a href={vers} hrefLang={l} lang={l} title={d.coque.langues[l].nom}>
          {d.coque.langues[l].code}
        </a>
      )}
    </Fragment>
  ));
}

/**
 * The shell of every page (DESIGN.md §9): a skip link, the header with the wordmark, the content, the footer with the
 * served version. The navigation of the site (Atlas, Ministères, Sociétés, Territoires, Journal, Méthode, Données, then
 * « FR · EN ») joins the header behind an open door: until the launch, production shows only the waiting page. The
 * switch leads to the same page in the other language (`traduction`, its French address), or to the other language's
 * home page when the page has none (null); a 404 page has no switch (undefined).
 */
export function Coque({
  children,
  langue,
  traduction,
  large = false,
  fraicheur = true,
}: {
  children: ReactNode;
  langue: Langue;
  traduction?: string | null;
  large?: boolean;
  /** The date of the last collection (Fraicheur), on every page but the 404 page, which stays static and costs nothing. */
  fraicheur?: boolean;
}) {
  const d = dictionnaire(langue);
  const navigation = NAVIGATION.map((vers) => ({ vers: chemin(langue, vers), texte: d.coque.navigation[NOMS[vers]] }));
  const bascule =
    traduction === undefined ? undefined : (
      <Bascule langue={langue} vers={chemin(autreLangue(langue), traduction ?? "/")} />
    );
  return (
    <div className="coque">
      <a className="evitement" href="#contenu">
        {d.coque.evitement}
      </a>
      <header className="entete">
        <Link className="logo" href={chemin(langue, "/")} aria-label={d.coque.logo} prefetch={false}>
          {d.site.name}
        </Link>
        {sitePublic() ? (
          <>
            {/* A bar where it holds; on a phone, a compact menu (DESIGN.md § 9), without any script: a native
                disclosure. Only one of the two is ever shown, so only one navigation is ever read. */}
            <nav className="navigation navigation-barre" aria-label={d.coque.navigation.libelle}>
              <ListeDeLiens liens={navigation} bascule={bascule} />
            </nav>
            <details className="navigation-compacte">
              <summary>{d.coque.navigation.menu}</summary>
              <nav className="navigation" aria-label={d.coque.navigation.libelle}>
                <ListeDeLiens liens={navigation} bascule={bascule} />
              </nav>
            </details>
          </>
        ) : null}
      </header>
      <main id="contenu" className={large ? "contenu contenu-large" : "contenu"}>
        {fraicheur && sitePublic() ? <Fraicheur langue={langue} /> : null}
        {children}
      </main>
      <footer className="pied">
        {sitePublic() ? (
          <nav className="pied-liens" aria-label={d.footer.liens}>
            <ListeDeLiens liens={pagesDeTexte(langue).map((p) => ({ vers: p.chemin, texte: p.court }))} />
          </nav>
        ) : null}
        <p>
          {d.footer.version} <span className="valeur">{servedVersion()}</span>
        </p>
        <p>{d.footer.independent}</p>
        {sitePublic() ? (
          <p>
            {d.footer.ia}{" "}
            <Link href={chemin(langue, "/credits")} prefetch={false}>
              {d.textes.voirCredits}
            </Link>
          </p>
        ) : null}
      </footer>
    </div>
  );
}
