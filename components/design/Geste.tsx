"use client";

import { useEffect, useRef } from "react";

// The gesture of the site (DESIGN.md §7): the page answers the pointer. Four small responses, all of them carried by the
// compositor (a transform, an opacity) or by one variable on the one element touched:
//   - a soft light that follows the pointer over the page (the fixed element drawn below, moved by its transform);
//   - on the globe, the glow behind the sphere slides by 3 px at most against the pointer (--gx, --gy on the scene);
//   - under a plate, a key or a row, the light of the pointer (--lx, --ly, on that element only);
//   - a key leans toward the pointer (--ax, --ay), 3 px at most.
// Nothing runs at rest. Nothing is listened to without a fine pointer (a touch screen has none: the light stays where the
// style puts it) and nothing moves for a visitor who asked for less motion. The styles are the end of app/globals.css.
// The plate of the territories map is not one of them: its variables would be inherited by every shape of the map.
const CIBLES = ".bouton, .couche, .repartition, .liste-societes li, .liste-par-ministere li, .releve-table tbody tr, .radiographie-modes a";
const SCENE = ".atlas-globe .scene";

/** The pointer's light needs a mouse or a pen, and a visitor who did not ask for less motion. */
const accepte = () => !matchMedia("(prefers-reduced-motion: reduce)").matches && matchMedia("(hover: hover) and (pointer: fine)").matches;

export function Geste() {
  const lueur = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accepte()) return;
    let trame = 0;
    let x = 0;
    let y = 0;
    let cible: HTMLElement | null = null;
    let ancienne: HTMLElement | null = null;
    let scene: HTMLElement | null = null;

    const appliquer = () => {
      trame = 0;
      if (lueur.current) lueur.current.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      // The page may have changed since the last frame (a link followed): the scene is looked for again when it is gone.
      if (!scene || !scene.isConnected) scene = document.querySelector<HTMLElement>(SCENE);
      if (scene) {
        const r = scene.getBoundingClientRect();
        const gx = Math.max(-1, Math.min(1, (x - (r.left + r.width / 2)) / innerWidth));
        const gy = Math.max(-1, Math.min(1, (y - (r.top + r.height / 2)) / innerHeight));
        scene.style.setProperty("--gx", (gx * 2).toFixed(3));
        scene.style.setProperty("--gy", (gy * 2).toFixed(3));
      }
      if (ancienne && ancienne !== cible) {
        ancienne.style.removeProperty("--ax");
        ancienne.style.removeProperty("--ay");
      }
      if (cible) {
        const r = cible.getBoundingClientRect();
        cible.style.setProperty("--lx", `${Math.round(x - r.left)}px`);
        cible.style.setProperty("--ly", `${Math.round(y - r.top)}px`);
        if (cible.classList.contains("bouton") || cible.closest(".radiographie-modes")) {
          const dx = Math.max(-1, Math.min(1, (x - (r.left + r.width / 2)) / (r.width / 2)));
          const dy = Math.max(-1, Math.min(1, (y - (r.top + r.height / 2)) / (r.height / 2)));
          cible.style.setProperty("--ax", `${(dx * 3).toFixed(1)}px`);
          cible.style.setProperty("--ay", `${(dy * 2.5).toFixed(1)}px`);
        }
      }
      ancienne = cible;
    };

    const surMouvement = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      x = e.clientX;
      y = e.clientY;
      cible = e.target instanceof Element ? e.target.closest<HTMLElement>(CIBLES) : null;
      if (trame === 0) trame = requestAnimationFrame(appliquer);
    };

    // The pointer leaves the window, or the window loses the focus: no key stays leaned toward a pointer that is gone.
    const surSortie = () => {
      cible = null;
      if (trame === 0) trame = requestAnimationFrame(appliquer);
    };

    addEventListener("pointermove", surMouvement, { passive: true });
    addEventListener("pointerdown", surMouvement, { passive: true });
    addEventListener("blur", surSortie);
    document.documentElement.addEventListener("pointerleave", surSortie);
    return () => {
      removeEventListener("pointermove", surMouvement);
      removeEventListener("pointerdown", surMouvement);
      removeEventListener("blur", surSortie);
      document.documentElement.removeEventListener("pointerleave", surSortie);
      if (trame !== 0) cancelAnimationFrame(trame);
    };
  }, []);

  return <div ref={lueur} className="geste-lueur" aria-hidden="true" />;
}
