"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { Langue } from "@/lib/i18n/langue";
import { chargerRecherche, type Recherche, rechercheChargee } from "./charger-recherche";
import { IconeRecherche } from "./Icones";

/**
 * The search of the header (chantier 8, menu, proposal A): a button that opens the site's own search in a panel under
 * the bar, the field focused. The panel is shown whole, once the search's code is there (it is fetched when the button
 * is hovered, focused or touched, so that it is nearly always there at the click): never an empty box that fills later.
 * Escape and a click elsewhere close it, the focus goes back to the button, and nothing else moves. Opening a menu
 * closes it, and opening it closes the menus.
 */
export function RechercheEntete({ langue, libelle }: { langue: Langue; libelle: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [Recherche, setRecherche] = useState<Recherche | null>(() => rechercheChargee() ?? null);
  const racine = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const id = useId();
  const chemin = usePathname();
  const cheminVu = useRef(chemin);

  // A result followed: the header lives on into the next page, the panel closes with the first paint of that page.
  useLayoutEffect(() => {
    if (cheminVu.current === chemin) return;
    cheminVu.current = chemin;
    setOuvert(false);
  }, [chemin]);

  const ouvrir = async () => {
    // The code of the search could not come: nothing opens, rather than an empty box.
    const composant = Recherche ?? (await chargerRecherche().catch(() => null));
    if (composant === null) return;
    setRecherche(() => composant);
    for (const menu of document.querySelectorAll<HTMLDetailsElement>(".navigation-barre details[open]"))
      menu.open = false;
    setOuvert(true);
  };

  useEffect(() => {
    if (!ouvert) return;
    racine.current?.querySelector("input")?.focus();
    const ailleurs = (e: PointerEvent) => {
      if (!racine.current?.contains(e.target as Node)) setOuvert(false);
    };
    const echap = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOuvert(false);
      bouton.current?.focus();
    };
    // A menu opened beside it takes its place.
    const menu = (e: Event) => {
      if (e.target instanceof HTMLDetailsElement && e.target.open && e.target.closest(".navigation-barre"))
        setOuvert(false);
    };
    document.addEventListener("pointerdown", ailleurs);
    document.addEventListener("keydown", echap);
    document.addEventListener("toggle", menu, true);
    return () => {
      document.removeEventListener("pointerdown", ailleurs);
      document.removeEventListener("keydown", echap);
      document.removeEventListener("toggle", menu, true);
    };
  }, [ouvert]);

  const precharger = () => void chargerRecherche().catch(() => undefined);
  return (
    <div ref={racine} className="entete-recherche">
      <button
        ref={bouton}
        type="button"
        className="touche-entete"
        aria-expanded={ouvert}
        aria-controls={id}
        onPointerEnter={precharger}
        onFocus={precharger}
        onTouchStart={precharger}
        onClick={() => (ouvert ? setOuvert(false) : void ouvrir())}
      >
        <IconeRecherche />
        <span className="touche-libelle">{libelle}</span>
      </button>
      {ouvert && Recherche !== null ? (
        <div id={id} className="entete-recherche-panneau">
          <Recherche langue={langue} />
        </div>
      ) : null}
    </div>
  );
}
