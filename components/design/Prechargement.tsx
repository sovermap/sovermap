"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { aPrecharger } from "@/lib/prechargement";

// The pages prepared at build are loaded ahead at the intent of a link (lib/prechargement.ts): the links keep
// prefetch={false}, so a long list loads nothing while it scrolls. One listener per intent, on the whole document.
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
      router.prefetch(chemin);
    };
    // A mouse that moves over a link (never a page that scrolls under a still one), the keyboard's focus, and a finger
    // that stays on a link a moment: a finger that starts a scroll cancels it first.
    let attente = 0;
    const surSouris = (e: PointerEvent) => {
      if (e.pointerType === "mouse") charger(e.target);
    };
    const surFocus = (e: Event) => charger(e.target);
    const surDoigt = (e: Event) => {
      window.clearTimeout(attente);
      const cible = e.target;
      attente = window.setTimeout(() => charger(cible), 100);
    };
    const annuler = () => window.clearTimeout(attente);
    const options = { passive: true, capture: true };
    const ecoutes: readonly (readonly [string, (e: never) => void])[] = [
      ["pointermove", surSouris],
      ["focusin", surFocus],
      ["touchstart", surDoigt],
      ["touchmove", annuler],
      ["pointercancel", annuler],
    ];
    for (const [type, ecoute] of ecoutes) document.addEventListener(type, ecoute as EventListener, options);
    return () => {
      annuler();
      for (const [type, ecoute] of ecoutes) document.removeEventListener(type, ecoute as EventListener, options);
    };
  }, [router]);

  return null;
}
