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
    const surIntention = (e: Event) => {
      const lien = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!(lien instanceof HTMLAnchorElement) || lien.target === "_blank" || lien.hasAttribute("download")) return;
      const chemin = aPrecharger(lien.href, location.href);
      if (chemin === null || demandes.has(chemin)) return;
      demandes.add(chemin);
      router.prefetch(chemin);
    };
    const options = { passive: true, capture: true };
    for (const type of ["pointerover", "focusin", "touchstart"]) document.addEventListener(type, surIntention, options);
    return () => {
      for (const type of ["pointerover", "focusin", "touchstart"]) document.removeEventListener(type, surIntention, options);
    };
  }, [router]);

  return null;
}
