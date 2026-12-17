import Link from "next/link";
import type { ReactNode } from "react";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { autreLangue, chemin, type Langue, LANGUES } from "@/lib/i18n/langue";
import { liensDuPied } from "@/lib/navigation";
import { sitePublic } from "@/lib/site";
import { Drapeau } from "./Drapeau";
import { Fraicheur } from "./Fraicheur";
import { Logo } from "./Logo";
import { Navigation } from "./Navigation";

/**
 * A menu is a list (RGAA 4.1.2, criterion 9.3; MEGA C3, G.3): a list and items that take no box (« liste-liens »), so
 * the links stay the items of the row or of the column, as before; their roles are said, should a browser drop them.
 */
function ListeDeLiens({ liens }: { liens: readonly { vers: string; texte: string }[] }) {
  return (
    <ul className="liste-liens" role="list">
      {liens.map((l) => (
        <li key={l.vers} role="listitem">
          <Link href={l.vers} prefetch={false}>
            {l.texte}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * The language switch (plan K; DESIGN.md §9; chantier 8, E.1): each language is its flag and its code, « FR » and « EN »;
 * the page's language is marked (bold and underlined, `aria-current`), the other is a plain link (it has its own root
 * layout: the browser loads the whole page anyway) to the same page in that language, with its language (lang, hreflang).
 * The flag is for the eye only; the code is the visible label, and the language's name follows it for a screen reader
 * (« EN English »), so that the name always holds what is written (WCAG 2.5.3).
 */
function Bascule({ langue, vers }: { langue: Langue; vers: string }) {
  const d = dictionnaire(langue);
  return LANGUES.map((l) => {
    const contenu = (
      <>
        <Drapeau langue={l} />
        <span>{d.coque.langues[l].code}</span>
        <span className="cache"> {d.coque.langues[l].nom}</span>
      </>
    );
    return l === langue ? (
      <span key={l} className="langue" aria-current="true" lang={l}>
        {contenu}
      </span>
    ) : (
      <a key={l} className="langue" href={vers} hrefLang={l} lang={l}>
        {contenu}
      </a>
    );
  });
}

/**
 * The shell of every page (DESIGN.md §9): a skip link, the header with the wordmark, the content, the footer. The
 * navigation of the site (Explorer, Comprendre, Données, then « FR · EN ») joins the header behind an open door: until
 * the launch, production shows only the waiting page. The switch leads to the same page in the other language (`traduction`, its French address), or to the other language's home page when the
 * page has none (null); a 404 page has no switch (undefined).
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
          <Logo taille={26} />
          {d.site.name}
        </Link>
        {sitePublic() ? <Navigation langue={langue} bascule={bascule} /> : null}
      </header>
      <main id="contenu" className={large ? "contenu contenu-large" : "contenu"}>
        {fraicheur && sitePublic() ? <Fraicheur langue={langue} /> : null}
        {children}
      </main>
      <footer className="pied">
        <p className="pied-marque">
          <Logo taille={22} />
          {d.site.name}
        </p>
        {sitePublic() ? (
          <nav className="pied-liens" aria-label={d.footer.liens}>
            <ListeDeLiens liens={liensDuPied(langue)} />
          </nav>
        ) : null}
        <p>{d.footer.independent}</p>
      </footer>
    </div>
  );
}
