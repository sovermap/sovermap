import Link from "next/link";
import type { ReactNode } from "react";
import { fr } from "@/lib/i18n/fr";
import { PAGES_DE_TEXTE } from "@/lib/i18n/fr-textes";
import { servedVersion, sitePublic } from "@/lib/site";
import { Fraicheur } from "./Fraicheur";

const NAVIGATION = [
  { href: "/", texte: fr.coque.navigation.atlas },
  { href: "/ministeres", texte: fr.coque.navigation.ministeres },
  { href: "/societes", texte: fr.coque.navigation.societes },
  { href: "/territoires", texte: fr.coque.navigation.territoires },
  { href: "/journal", texte: fr.coque.navigation.journal },
  { href: "/methode", texte: fr.coque.navigation.methode },
  { href: "/donnees", texte: fr.coque.navigation.donnees },
] as const;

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
 * The shell of every page (DESIGN.md §9): a skip link, the header with the wordmark, the content, the footer with the
 * served version. The navigation of the site (Atlas, Ministères, Sociétés, Territoires, Journal, Méthode, Données,
 * FR · EN) joins the header when its pages exist: until the launch, production shows only the waiting page.
 */
export function Coque({
  children,
  large = false,
  fraicheur = true,
}: {
  children: ReactNode;
  large?: boolean;
  /** The date of the last collection (Fraicheur), on every page but the 404 page, which stays static and costs nothing. */
  fraicheur?: boolean;
}) {
  return (
    <div className="coque">
      <a className="evitement" href="#contenu">
        {fr.coque.evitement}
      </a>
      <header className="entete">
        <Link className="logo" href="/" aria-label={fr.coque.logo} prefetch={false}>
          {fr.site.name}
        </Link>
        {sitePublic() ? (
          <>
            {/* A bar where it holds; on a phone, a compact menu (DESIGN.md § 9), without any script: a native
                disclosure. Only one of the two is ever shown, so only one navigation is ever read. */}
            <nav className="navigation navigation-barre" aria-label={fr.coque.navigation.libelle}>
              <ListeDeLiens liens={NAVIGATION.map((n) => ({ vers: n.href, texte: n.texte }))} />
            </nav>
            <details className="navigation-compacte">
              <summary>{fr.coque.navigation.menu}</summary>
              <nav className="navigation" aria-label={fr.coque.navigation.libelle}>
                <ListeDeLiens liens={NAVIGATION.map((n) => ({ vers: n.href, texte: n.texte }))} />
              </nav>
            </details>
          </>
        ) : null}
      </header>
      <main id="contenu" className={large ? "contenu contenu-large" : "contenu"}>
        {fraicheur && sitePublic() ? <Fraicheur /> : null}
        {children}
      </main>
      <footer className="pied">
        {sitePublic() ? (
          <nav className="pied-liens" aria-label={fr.footer.liens}>
            <ListeDeLiens liens={PAGES_DE_TEXTE.map((p) => ({ vers: p.chemin, texte: p.court }))} />
          </nav>
        ) : null}
        <p>
          {fr.footer.version} <span className="valeur">{servedVersion()}</span>
        </p>
        <p>{fr.footer.independent}</p>
        {sitePublic() ? (
          <p>
            {fr.footer.ia}{" "}
            <Link href="/credits" prefetch={false}>
              {fr.textes.voirCredits}
            </Link>
          </p>
        ) : null}
      </footer>
    </div>
  );
}
