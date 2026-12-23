"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { EnTete } from "@/components/entete/EnTete";
import type { EnTeteEcrit } from "@/lib/entete";
import { autreLangue, chemin, type Langue, LANGUES } from "@/lib/i18n/langue";
import { COQUE } from "@/lib/i18n/navigateur-coque";
import { liensDuPied } from "@/lib/navigation";
import { Drapeau } from "./Drapeau";
import { Logo } from "./Logo";
import { Navigation } from "./Navigation";
import { TitrePage } from "./TitrePage";

const NOM = "Sovermap";

/**
 * A menu is a list (RGAA 4.1.2, criterion 9.3): a list and items that take no box (« liste-liens »), so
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
 * The language switch (plan K; DESIGN.md §9): each language is its flag and its code, « FR » and « EN »;
 * the page's language is marked (bold and underlined, `aria-current`), the other is a plain link (it has its own root
 * layout: the browser loads the whole page anyway) to the same page in that language, with its language (lang, hreflang).
 * The flag is for the eye only; the code is the visible label, and the language's name follows it for a screen reader
 * (« EN English »), so that the name always holds what is written (WCAG 2.5.3).
 */
function Bascule({ langue, vers }: { langue: Langue; vers: string }) {
  const { langues } = COQUE[langue].coque;
  return LANGUES.map((l) => {
    const contenu = (
      <>
        <Drapeau langue={l} />
        <span>{langues[l].code}</span>
        <span className="cache"> {langues[l].nom}</span>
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

export type PropsCoqueVue = {
  children: ReactNode;
  langue: Langue;
  /** The door is open: the navigation and the footer's links are there. */
  ouvert: boolean;
  /** What the page says of itself in its <head>. */
  entete: EnTeteEcrit;
  /** The French address of what the language switch leads to, when it is not the page's canonical one. */
  traduction?: string;
  large?: boolean;
};

/**
 * Where the language switch leads: to the same page in the other language, to that language's home page when the page has
 * none; no switch on a page that found nothing (it has no address of its own).
 */
function versAutreLangue(langue: Langue, { adresse, seule }: EnTeteEcrit, traduction: string | undefined) {
  if (adresse === undefined) return undefined;
  return chemin(autreLangue(langue), traduction ?? (seule === true ? "/" : adresse));
}

/**
 * The shell of every page (DESIGN.md §9): its <head>, then a skip link, the header with the wordmark, the content, the
 * footer. It is the same on the 4,600 pages prepared at build: a component of the browser, so that its tags and its words
 * are in the site's code, once, and in the HTML of each page, but no longer in the copies that Next.js keeps of each page
 * for a click or a preload. components/coque/Coque.tsx gives it what the server alone knows.
 */
export function CoqueVue({ children, langue, ouvert, entete, traduction, large = false }: PropsCoqueVue) {
  const t = COQUE[langue];
  const vers = versAutreLangue(langue, entete, traduction);
  const bascule = vers === undefined ? undefined : <Bascule langue={langue} vers={vers} />;
  return (
    <div className="coque">
      <EnTete langue={langue} entete={entete} />
      <a className="evitement" href="#contenu">
        {t.coque.evitement}
      </a>
      <header className="entete">
        <Link className="logo" href={chemin(langue, "/")} aria-label={t.coque.logo} prefetch={false}>
          <Logo taille={26} />
          {NOM}
        </Link>
        {ouvert ? <Navigation langue={langue} bascule={bascule} /> : null}
      </header>
      <main id="contenu" className={large ? "contenu contenu-large" : "contenu"}>
        {children}
      </main>
      <footer className="pied">
        <p className="pied-marque">
          <Logo taille={22} />
          {NOM}
        </p>
        {ouvert ? (
          <nav className="pied-liens" aria-label={t.footer.liens}>
            <ListeDeLiens liens={liensDuPied(langue)} />
          </nav>
        ) : null}
        <p>{t.footer.independent}</p>
      </footer>
    </div>
  );
}

/**
 * The 404 page, whole. Next.js puts it in the copies of every page, as the answer ready should the page find nothing: drawn
 * by the browser's code, it is a few words there instead of a second header, menu and footer.
 */
export function PageIntrouvableVue({
  langue,
  ouvert,
  global = false,
}: {
  langue: Langue;
  ouvert: boolean;
  /** The page of an address that no route serves: the same words in English after the French ones. */
  global?: boolean;
}) {
  const t = COQUE[langue].notFound;
  const en = COQUE.en.notFound;
  return (
    <CoqueVue langue={langue} ouvert={ouvert} entete={{ titre: t.title }}>
      <p className="etiquette-capitales valeur">{t.code}</p>
      <TitrePage>{t.title}</TitrePage>
      <p className="chapo">{t.lead}</p>
      <p>
        <Link href={chemin(langue, "/")} prefetch={false}>
          {t.back}
        </Link>
      </p>
      {global ? (
        <div lang="en" className="releve">
          <p className="chapo">
            <strong>{en.title}.</strong> {en.lead}
          </p>
          <p>
            <a href={chemin("en", "/")} hrefLang="en">
              {en.back}
            </a>
          </p>
        </div>
      ) : null}
    </CoqueVue>
  );
}
