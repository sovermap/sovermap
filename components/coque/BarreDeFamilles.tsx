"use client";

import { type ReactNode, useEffect, useRef } from "react";

/**
 * The bar of the three families, on a computer (chantier 8, menu, proposal A): the native disclosures keep doing the
 * opening without any script (opening one closes the others); the script adds what they do not do: Escape closes the
 * open one and gives the focus back to its name, and so does a click or a touch outside the bar.
 */
export function BarreDeFamilles({ libelle, children }: { libelle: string; children: ReactNode }) {
  const barre = useRef<HTMLElement>(null);
  useEffect(() => {
    const ouverts = () => [...(barre.current?.querySelectorAll<HTMLDetailsElement>("details[open]") ?? [])];
    const echap = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // The focus goes back to the name only if it was in the bar: an Escape pressed in the page leaves it where it is.
      const dedans = barre.current?.contains(document.activeElement) ?? false;
      for (const d of ouverts()) {
        d.open = false;
        if (dedans) d.querySelector("summary")?.focus();
      }
    };
    const ailleurs = (e: PointerEvent) => {
      if (barre.current?.contains(e.target as Node)) return;
      for (const d of ouverts()) d.open = false;
    };
    document.addEventListener("keydown", echap);
    document.addEventListener("pointerdown", ailleurs);
    return () => {
      document.removeEventListener("keydown", echap);
      document.removeEventListener("pointerdown", ailleurs);
    };
  }, []);
  return (
    <nav ref={barre} className="navigation navigation-barre" aria-label={libelle}>
      {children}
    </nav>
  );
}
