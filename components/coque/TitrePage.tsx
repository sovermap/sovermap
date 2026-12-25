import { Fragment, type ReactNode } from "react";
import { MarqueDeTitre } from "@/components/coque/Logo";
import { classeDeTitre, classeDuNom, morceauxDuNom } from "@/lib/titre";

/**
 * The title of a page: the only way the site writes one (a test refuses any other `<h1>`, tests/titre-page.test.ts), so
 * that a page written tomorrow has its landmark without asking. The same logo (components/coque/Logo.tsx, the tab icon's
 * drawing, 0.8 em of the title), at the same place (the height of the first line) and at the same distance (0.4 em) from
 * the text, on every page, in both languages, at every width of the screen. It is in the page's own HTML, with its size
 * in the markup: nothing moves when the page loads.
 *
 * Its colour is the text's; its arc takes the accent only when the page speaks of a thread outside the European Union
 * (`horsUE`, DESIGN.md §5), and the page says it in words next to it. The text sits in its own box, so that a second line
 * starts under the text, never under the logo. The title has two steps (`longue`, lib/titre.ts); on a phone, the logo of
 * the smaller one sits in the text (app/globals.css), so that the lines take the whole width.
 *
 * `balise="p"` is for one case: the Atlas's headline figure, which is the title the eye reads on the home page (its
 * `<h1>`, the question, is the small label above it).
 */
export function TitrePage({
  children,
  site,
  mesure,
  longue = false,
  horsUE = false,
  lang,
  balise = "h1",
  id,
  classe = "titre-page",
}: {
  children?: ReactNode;
  /** The name of a site, in place of a text: it breaks after a hyphen or a dot only (lib/titre.ts). */
  site?: string;
  /** A name of the data that the title is or holds: a long word of it sets the size on a phone (lib/titre.ts). */
  mesure?: string;
  /** The smaller step: the title is a question or an official name, on every page of that kind. */
  longue?: boolean;
  horsUE?: boolean;
  /** The language of a name of the data written in French on an English page (WCAG 3.1.2). */
  lang?: string | undefined;
  balise?: "h1" | "p";
  id?: string;
  /** The type of the title: the page title's, or the Atlas's headline figure's. */
  classe?: "titre-page" | "chiffre-titre";
}) {
  const Balise = balise;
  const mots = site !== undefined ? classeDuNom(site) : mesure !== undefined ? classeDeTitre(mesure) : "";
  const taille = `${longue ? " titre-long" : ""}${mots}`;
  return (
    <Balise id={id} lang={lang} data-titre-page="" className={`${classe} titre-marque${taille}`}>
      <MarqueDeTitre horsUE={horsUE} />
      <span>
        {site === undefined
          ? children
          : morceauxDuNom(site).map((morceau, i) => (
              <Fragment key={i}>
                {i > 0 ? <wbr /> : null}
                <span className="nb">{morceau}</span>
              </Fragment>
            ))}
      </span>
    </Balise>
  );
}
