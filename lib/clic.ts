// What a click on a link of the site does: a page of the site in the same language opens inside the app, without loading
// the document again (components/design/Clics.tsx); everything else is left to the browser: another site, a file, a
// place in the page being read, the other language (it has its own root layout), a new tab or window, a download. Pure.
import { estUnFichier } from "./prechargement";

/** What the listener reads of the link and of the click. */
export type Clic = {
  /** The address as the page writes it, and the address of the page being read. */
  href: string;
  courante: string;
  cible?: string | null;
  telecharge?: boolean;
  /** A key held down or another button than the main one: the browser opens a tab, a window or a menu. */
  autrement?: boolean;
};

const enAnglais = (chemin: string) => chemin === "/en" || chemin.startsWith("/en/");

/** The address to open inside the app, or null: the browser follows the link itself. */
export function adresseDuClic({ href, courante, cible, telecharge = false, autrement = false }: Clic): string | null {
  if (autrement || telecharge || (cible !== null && cible !== undefined && cible !== "" && cible !== "_self"))
    return null;
  let vers: URL;
  let ici: URL;
  try {
    ici = new URL(courante);
    vers = new URL(href, ici);
  } catch {
    return null;
  }
  if (vers.origin !== ici.origin || estUnFichier(vers.pathname)) return null;
  if (enAnglais(vers.pathname) !== enAnglais(ici.pathname)) return null;
  if (vers.hash !== "" && vers.pathname === ici.pathname && vers.search === ici.search) return null;
  return `${vers.pathname}${vers.search}${vers.hash}`;
}
