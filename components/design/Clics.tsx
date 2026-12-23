"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { adresseDuClic } from "@/lib/clic";

// The clicks on the site's links (components/texte/Lien.tsx), heard once for the whole document: a page of the site opens
// inside the app (lib/clic.ts says which), so that the menu, the fonts and the code stay in place. A click that a
// component has already answered is left alone. The links of the map are links of an SVG: their address is read as the
// page writes it.
export function Clics() {
  const router = useRouter();

  useEffect(() => {
    const cliquer = (e: MouseEvent) => {
      const lien = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (lien === null || e.defaultPrevented) return;
      const adresse = adresseDuClic({
        href: lien.getAttribute("href") ?? "",
        courante: location.href,
        cible: lien.getAttribute("target"),
        telecharge: lien.hasAttribute("download"),
        autrement: e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey,
      });
      if (adresse === null) return;
      e.preventDefault();
      router.push(adresse, { scroll: !lien.hasAttribute("data-sans-defiler") });
    };
    document.addEventListener("click", cliquer);
    return () => document.removeEventListener("click", cliquer);
  }, [router]);

  return null;
}
