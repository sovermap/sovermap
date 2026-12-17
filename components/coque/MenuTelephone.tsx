"use client";

import { usePathname, useRouter } from "next/navigation";
import { type MouseEvent, type ReactNode, useEffect, useLayoutEffect, useRef } from "react";

/** The mark of the history entry added while the menu is open: the « back » gesture closes the menu. */
const MARQUE = "sovermapMenu";
const marquee = () => (window.history.state as Record<string, unknown> | null)?.[MARQUE] === true;
/** The widths where the compact menu is the one shown (app/globals.css). */
const ETROIT = "(max-width: 41.99rem)";

/**
 * The phone's menu (chantier 7, F.1): a native disclosure, which opens and closes without any script, its panel over the
 * whole screen with its own scroll, the page locked under it (globals.css). The script adds what a disclosure does not
 * do: the focus stays in the menu, Escape and « back » close it.
 */
export function MenuTelephone({ titre, children }: { titre: string; children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const routeur = useRouter();
  const chemin = usePathname();
  const cheminVu = useRef(chemin);
  /** True while a link of the menu is followed: the history is then the router's. */
  const quitte = useRef(false);

  // Should the header live on into the next page, its menu closes with the first paint of that page. Only on a change of
  // page: a menu opened before the script arrived stays open.
  useLayoutEffect(() => {
    if (cheminVu.current === chemin) return;
    cheminVu.current = chemin;
    if (menu.current) menu.current.open = false;
    quitte.current = false;
  }, [chemin]);

  useEffect(() => {
    const details = menu.current;
    if (!details) return;
    let isoles: HTMLElement[] = [];
    // Everything beside the menu, up to the page's body, takes neither the focus nor a touch while it is open.
    const isoler = (oui: boolean) => {
      for (const element of isoles) element.inert = false;
      isoles = [];
      if (!oui) return;
      for (let n: HTMLElement = details; n !== document.body && n.parentElement; n = n.parentElement)
        for (const voisin of n.parentElement.children)
          if (voisin !== n && voisin instanceof HTMLElement && !voisin.inert) {
            voisin.inert = true;
            isoles.push(voisin);
          }
    };
    // « back » arrives a moment after it is asked: the menu may be opened again, or closed once more, before it does.
    let retour = false;
    const marquer = () => window.history.pushState({ ...window.history.state, [MARQUE]: true }, "");
    const basculer = () => {
      isoler(details.open);
      if (quitte.current || retour) return;
      if (details.open && !marquee()) marquer();
      else if (!details.open && marquee()) {
        retour = true;
        window.history.back();
      }
    };
    const revenir = () => {
      quitte.current = false;
      if (retour) {
        // The « back » of a closing: a menu opened again meanwhile takes a new entry, and stays.
        retour = false;
        if (details.open && !marquee()) marquer();
        return;
      }
      if (details.open && !marquee()) details.open = false;
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !details.open) return;
      details.open = false;
      details.querySelector("summary")?.focus();
    };
    // A phone turned on its side shows the wide menu: the compact one must not stay open unseen, the page inert under it.
    const etroit = window.matchMedia(ETROIT);
    const elargi = () => {
      if (!etroit.matches && details.open) details.open = false;
    };
    // Back from another document with the page kept as it was (a language switch): the menu is closed.
    const rendue = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      quitte.current = false;
      details.open = false;
    };
    details.addEventListener("toggle", basculer);
    window.addEventListener("popstate", revenir);
    window.addEventListener("pageshow", rendue);
    etroit.addEventListener("change", elargi);
    document.addEventListener("keydown", touche);
    // Opened before the script arrived.
    if (details.open) basculer();
    // From here « back » and Escape close the menu: said on it, as the maps say they are ready.
    details.dataset["pret"] = "oui";
    return () => {
      delete details.dataset["pret"];
      details.removeEventListener("toggle", basculer);
      window.removeEventListener("popstate", revenir);
      window.removeEventListener("pageshow", rendue);
      etroit.removeEventListener("change", elargi);
      document.removeEventListener("keydown", touche);
      isoler(false);
    };
  }, []);

  // A page chosen in the menu takes the place of the entry the menu added: « back » then leads to the page before it. The
  // menu stays until that page is there: closed at once, it would show the old page again for a moment (E.2). The language
  // switch loads another document, in that same place; its link carries the view of the page (lib/etat-page.ts).
  const suivre = (e: MouseEvent) => {
    const lien = (e.target as Element).closest("a");
    if (!lien || !marquee()) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (lien.closest(".langues")) {
      quitte.current = true;
      window.location.replace(lien.href);
      return;
    }
    const vers = lien.getAttribute("href") ?? "/";
    // The page already read: nothing will arrive, the menu closes (and takes its history entry with it).
    if (vers === chemin) {
      if (menu.current) menu.current.open = false;
      return;
    }
    quitte.current = true;
    routeur.replace(vers);
  };

  return (
    <details ref={menu} className="navigation-compacte" onClickCapture={suivre}>
      <summary>{titre}</summary>
      {children}
    </details>
  );
}
