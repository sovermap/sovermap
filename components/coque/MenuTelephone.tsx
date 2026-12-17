"use client";

import { usePathname, useRouter } from "next/navigation";
import { type MouseEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Langue } from "@/lib/i18n/langue";
import { chargerRecherche, type Recherche, rechercheChargee } from "./charger-recherche";
import { IconeFermer, IconeMenu, IconeRecherche } from "./Icones";

/** The mark of the history entry added while the menu is open: the « back » gesture closes the menu. */
const MARQUE = "sovermapMenu";
const marquee = () => (window.history.state as Record<string, unknown> | null)?.[MARQUE] === true;
/** The widths where the compact menu is the one shown (app/globals.css). */
const ETROIT = "(max-width: 51.99rem)";

/**
 * The phone's menu (chantier 7, F.1; chantier 8, second round): a lens and « Menu », which open one full screen under the
 * header: the search first, then the three families. The panel is a native disclosure, so it opens and closes without
 * any script, its panel with its own scroll and the page locked under it (globals.css). The script adds what a
 * disclosure does not do: the focus stays in the menu, Escape and « back » close it, and the lens opens it with the
 * field of the search focused. The search is a chunk of its own (charger-recherche.ts): it is fetched when a key is
 * aimed at, and the menu opens only when it is there, so that the field is never an empty box that fills later.
 */
export function MenuTelephone({
  titre,
  fermer,
  rechercher,
  libelle,
  langue,
  langues,
  familles,
}: {
  titre: string;
  fermer: string;
  rechercher: string;
  libelle: string;
  langue: Langue;
  /** The language switch of the panel (a phone's header has no room for it). */
  langues: ReactNode;
  /** The three families, drawn by the server. */
  familles: ReactNode;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const routeur = useRouter();
  const chemin = usePathname();
  const cheminVu = useRef(chemin);
  /** True while a link of the menu is followed: the history is then the router's. */
  const quitte = useRef(false);
  const [Recherche, setRecherche] = useState<Recherche | null>(() => rechercheChargee() ?? null);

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
    // Everything beside the menu, up to the page's body, takes neither the focus nor a touch while it is open; the lens
    // alone stays alive (it puts the focus in the field).
    const isoler = (oui: boolean) => {
      for (const element of isoles) element.inert = false;
      isoles = [];
      if (!oui) return;
      for (let n: HTMLElement = details; n !== document.body && n.parentElement; n = n.parentElement)
        for (const voisin of n.parentElement.children)
          if (voisin !== n && voisin instanceof HTMLElement && !voisin.inert && voisin.dataset["garde"] !== "oui") {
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

  /** The panel starts where the header ends: the header scrolls with the page, so that is not always its full height. */
  const placerSousEntete = () => {
    const details = menu.current;
    const bas = details?.closest("header")?.getBoundingClientRect().bottom;
    if (details && bas !== undefined) details.style.setProperty("--haut-entete", `${Math.max(0, Math.round(bas))}px`);
  };
  const champ = () => menu.current?.querySelector<HTMLInputElement>(".plein-recherche input");
  /** Opens the panel once the search is there; with `focus`, the field takes the focus (the keyboard of a phone rises). */
  const ouvrir = async (focus: boolean) => {
    const details = menu.current;
    if (!details) return;
    if (!details.open) {
      // The code of the search could not come: the menu opens all the same, without the field.
      const composant = Recherche ?? (await chargerRecherche().catch(() => null));
      if (composant !== null && Recherche === null) flushSync(() => setRecherche(() => composant));
      placerSousEntete();
      details.open = true;
    }
    if (focus) {
      champ()?.focus();
      requestAnimationFrame(() => champ()?.focus());
    }
  };
  const precharger = () => {
    if (Recherche === null)
      void chargerRecherche().then(
        (r) => setRecherche(() => r),
        () => undefined,
      );
  };
  // The key opens the disclosure by itself when the field is there; otherwise it waits for it, then opens.
  const surLaTouche = (e: MouseEvent) => {
    if (menu.current?.open !== true) placerSousEntete();
    if (menu.current?.open || Recherche !== null) return;
    e.preventDefault();
    void ouvrir(false);
  };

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
    <div className="outils-telephone">
      <button
        type="button"
        className="touche-entete touche-loupe"
        aria-label={rechercher}
        data-garde="oui"
        onPointerEnter={precharger}
        onFocus={precharger}
        onTouchStart={precharger}
        onClick={() => void ouvrir(true)}
      >
        <IconeRecherche />
      </button>
      <details ref={menu} className="navigation-compacte" onClickCapture={suivre}>
        <summary onClick={surLaTouche} onPointerEnter={precharger} onFocus={precharger} onTouchStart={precharger}>
          <span className="menu-ouvrir">
            <IconeMenu />
            {titre}
          </span>
          <span className="menu-fermer">
            <IconeFermer />
            {fermer}
          </span>
        </summary>
        <nav className="navigation plein" aria-label={libelle}>
          {langues}
          <div className="plein-recherche">
            {Recherche === null ? null : <Recherche key={chemin} langue={langue} />}
          </div>
          {familles}
        </nav>
      </details>
    </div>
  );
}
