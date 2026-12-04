"use client";

import { useId, useState } from "react";

/**
 * A field that narrows the domains shown on this page of a long list (F.5): each item that does not contain what is
 * typed is hidden, in the browser, nothing is sent anywhere. Without JavaScript the list is whole, as the server wrote
 * it. `liste` is the id of the list.
 */
export function FiltreListe({ liste, libelle, aide }: { liste: string; libelle: string; aide: string }) {
  const id = useId();
  const [texte, setTexte] = useState("");
  function filtrer(valeur: string) {
    setTexte(valeur);
    const recherche = valeur.trim().toLowerCase();
    const elements = document.getElementById(liste)?.children;
    if (elements === undefined) return;
    for (const element of Array.from(elements)) {
      (element as HTMLElement).hidden =
        recherche !== "" && !(element.textContent ?? "").toLowerCase().includes(recherche);
    }
  }
  return (
    <div className="filtre-liste">
      <label htmlFor={id}>{libelle}</label>
      <input
        id={id}
        type="search"
        value={texte}
        onChange={(e) => filtrer(e.target.value)}
        autoComplete="off"
        spellCheck={false}
        aria-describedby={`${id}-aide`}
      />
      <p id={`${id}-aide`} className="releve-note">
        {aide}
      </p>
    </div>
  );
}
