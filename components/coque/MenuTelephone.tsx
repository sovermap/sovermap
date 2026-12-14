"use client";

import { usePathname, useRouter } from "next/navigation";
import { type MouseEvent, type ReactNode, useEffect, useLayoutEffect, useRef } from "react";

/** The mark of the history entry added while the menu is open: the « back » gesture closes the menu. */
const MARQUE = "sovermapMenu";
const marquee = () => (window.history.state as Record<string, unknown> | null)?.[MARQUE] === true;

/**
 * The phone's menu (chantier 7, F.1): a native disclosure, which opens and closes without any script, its panel over the
 * whole screen with its own scroll, the page locked under it (globals.css). The script adds what a disclosure does not
 * do: the focus stays in the menu, Escape and « back » close it.
 */
export function MenuTelephone({ titre, children }: { titre: string; children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const routeur = useRouter();
  const chemin = usePathname();
  /** True while a link of the menu is followed: the history is then the router's. */
  const quitte = useRef(false);

  // Should the header live on into the next page, its menu closes with the first paint of that page.
  useLayoutEffect(() => {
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
    const basculer = () => {
      isoler(details.open);
      if (quitte.current) return;
      if (details.open && !marquee()) window.history.pushState({ ...window.history.state, [MARQUE]: true }, "");
      else if (!details.open && marquee()) window.history.back();
    };
    const revenir = () => {
      if (details.open && !marquee()) details.open = false;
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !details.open) return;
      details.open = false;
      details.querySelector("summary")?.focus();
    };
    details.addEventListener("toggle", basculer);
    window.addEventListener("popstate", revenir);
    document.addEventListener("keydown", touche);
    return () => {
      details.removeEventListener("toggle", basculer);
      window.removeEventListener("popstate", revenir);
      document.removeEventListener("keydown", touche);
      isoler(false);
    };
  }, []);

  // A page chosen in the menu takes the place of the entry the menu added: « back » then leads to the page before it. The
  // menu stays until that page is there: closed at once, it would show the old page again for a moment (E.2).
  // The language switch is left to its own handling (components/design/LienLangue).
  const suivre = (e: MouseEvent) => {
    const lien = (e.target as Element).closest("a");
    if (!lien || lien.closest(".langues") || !marquee()) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const vers = lien.getAttribute("href") ?? "/";
    quitte.current = true;
    routeur.replace(vers);
    // The page already read: nothing will arrive, the menu closes.
    if (vers === chemin && menu.current) menu.current.open = false;
  };

  return (
    <details ref={menu} className="navigation-compacte" onClickCapture={suivre}>
      <summary>{titre}</summary>
      {children}
    </details>
  );
}
