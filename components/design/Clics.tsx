"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { preparerLaCarte } from "@/components/territoires/charger-carte";
import { adresseDuClic } from "@/lib/clic";

// The clicks on the site's links (components/texte/Lien.tsx), heard once for the whole document: a page of the site opens
// inside the app (lib/clic.ts says which), so that the menu, the fonts and the code stay in place. A click that a
// component has already answered is left alone. The links of the map are links of an SVG: their address is read as the
// page writes it.
//
// A place in the page being read (a section, a note, « skip to the content ») is the browser's: it goes there and writes a
// history entry of its own, without the state by which the router knows its pages. On the way back to such an entry the
// router would do nothing: the address would change, and the next page stay under it. So the entry gets the state of
// the page it belongs to.
export function Clics() {
  const router = useRouter();

  useEffect(() => {
    let connue: { page: string; etat: unknown } | null = null;
    const relier = () => {
      const page = `${location.pathname}${location.search}`;
      if (history.state !== null) connue = { page, etat: history.state };
      else if (connue?.page === page) {
        try {
          history.replaceState(connue.etat, "");
        } catch {
          // The history may refuse: the place is reached all the same.
        }
      }
    };
    const cliquer = (e: MouseEvent) => {
      const lien = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (lien === null) return;
      relier();
      if (e.defaultPrevented) return;
      const adresse = adresseDuClic({
        href: lien.getAttribute("href") ?? "",
        courante: location.href,
        cible: lien.getAttribute("target"),
        telecharge: lien.hasAttribute("download"),
        autrement: e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey,
      });
      if (adresse === null) return;
      e.preventDefault();
      preparerLaCarte(adresse);
      router.push(adresse, { scroll: !lien.hasAttribute("data-sans-defiler") });
    };
    document.addEventListener("click", cliquer);
    window.addEventListener("hashchange", relier);
    return () => {
      document.removeEventListener("click", cliquer);
      window.removeEventListener("hashchange", relier);
    };
  }, [router]);

  return null;
}
