"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { preparerLaCarte } from "@/components/territoires/charger-carte";
import { aPrecharger } from "@/lib/prechargement";

// The pages prepared at build are loaded ahead at the intent of a link (lib/prechargement.ts): a mouse that comes over it,
// or the keyboard's focus. A long list loads nothing while it scrolls. A finger loads nothing ahead: between the moment it
// touches and the click there is no time for it, and the click would ask for the same page again (three requests for one).
// One listener per intent, on the whole document.
export function Prechargement() {
  const router = useRouter();

  useEffect(() => {
    const demandes = new Set<string>();
    const charger = (cible: EventTarget | null) => {
      const lien = cible instanceof Element ? cible.closest("a[href]") : null;
      if (!(lien instanceof HTMLAnchorElement) || lien.target === "_blank" || lien.hasAttribute("download")) return;
      const chemin = aPrecharger(lien.href, location.href);
      if (chemin === null || demandes.has(chemin)) return;
      demandes.add(chemin);
      preparerLaCarte(chemin);
      router.prefetch(chemin);
    };
    // A mouse that moves over a link, never a page that scrolls under a still one; the focus that the keyboard gives, never
    // the one that a click or a finger leaves on the link it follows.
    const surSouris = (e: PointerEvent) => {
      if (e.pointerType === "mouse") charger(e.target);
    };
    const surFocus = (e: FocusEvent) => {
      if (e.target instanceof Element && e.target.matches(":focus-visible")) charger(e.target);
    };
    const options = { passive: true, capture: true };
    document.addEventListener("pointermove", surSouris, options);
    document.addEventListener("focusin", surFocus, options);
    return () => {
      document.removeEventListener("pointermove", surSouris, options);
      document.removeEventListener("focusin", surFocus, options);
    };
  }, [router]);

  return null;
}
