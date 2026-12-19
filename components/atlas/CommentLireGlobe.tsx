"use client";

import { useEffect, useRef } from "react";

/**
 * « How to read this globe »: a native fold whose text opens as a bubble attached to its button, over the page, and moves
 * nothing (the button keeps its place and its size; the bubble leaves the flow). It closes with the button, with
 * Escape (the focus goes back to the button) and with a press anywhere outside. Without a script it is the same fold:
 * the page, the text and the button are in the server's HTML.
 */
export function CommentLireGlobe({ titre, texte }: { titre: string; texte: string }) {
  const pli = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const element = pli.current;
    if (element === null) return;
    const echap = (evenement: KeyboardEvent) => {
      if (evenement.key !== "Escape" || !element.open || evenement.defaultPrevented) return;
      // Escape belongs to what has the focus (the search box closes its own list): the note answers only when the focus is in
      // it or nowhere.
      const actif = document.activeElement;
      if (actif !== null && actif !== document.body && !element.contains(actif)) return;
      element.open = false;
      element.querySelector("summary")?.focus();
    };
    const dehors = (evenement: PointerEvent) => {
      if (element.open && evenement.target instanceof Node && !element.contains(evenement.target)) element.open = false;
    };
    document.addEventListener("keydown", echap);
    document.addEventListener("pointerdown", dehors);
    return () => {
      document.removeEventListener("keydown", echap);
      document.removeEventListener("pointerdown", dehors);
    };
  }, []);

  return (
    <details className="atlas-lire" ref={pli}>
      <summary>{titre}</summary>
      <p>{texte}</p>
    </details>
  );
}
