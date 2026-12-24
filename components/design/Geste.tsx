"use client";

import { useEffect, useRef } from "react";

// The gesture of the site (DESIGN.md §7): a soft light follows a fine pointer over the page, the fixed element drawn
// below, moved by its transform; it shows from the pointer's first move only. Nothing else moves under the pointer. Nothing runs at rest. Nothing is
// listened to without a fine pointer (a touch screen has none, and shows no light: E.3), and nothing moves for a visitor
// who asked for less motion. The styles are the end of app/globals.css.

/** The pointer's light needs a mouse or a pen, and a visitor who did not ask for less motion. */
const accepte = () => !matchMedia("(prefers-reduced-motion: reduce)").matches && matchMedia("(hover: hover) and (pointer: fine)").matches;

export function Geste() {
  const lueur = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accepte()) return;
    let trame = 0;
    let x = 0;
    let y = 0;
    const appliquer = () => {
      trame = 0;
      if (!lueur.current) return;
      lueur.current.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      lueur.current.dataset["vue"] = "oui";
    };
    const surMouvement = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      x = e.clientX;
      y = e.clientY;
      if (trame === 0) trame = requestAnimationFrame(appliquer);
    };
    addEventListener("pointermove", surMouvement, { passive: true });
    addEventListener("pointerdown", surMouvement, { passive: true });
    return () => {
      removeEventListener("pointermove", surMouvement);
      removeEventListener("pointerdown", surMouvement);
      if (trame !== 0) cancelAnimationFrame(trame);
    };
  }, []);

  return <div ref={lueur} className="geste-lueur" aria-hidden="true" />;
}
