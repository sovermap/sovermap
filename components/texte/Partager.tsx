"use client";

import { useSyncExternalStore } from "react";

const rienAEcouter = () => () => undefined;
const partageDisponible = () => typeof navigator.share === "function";
const jamaisSurLeServeur = () => false;

/**
 * « Partager » (the owner's point 13, § 10): the browser's own share sheet, with the page's title and address, when the
 * browser has one; otherwise nothing is shown. No third party, nothing written in the browser. Its word comes from the
 * page's dictionary (Citer), so that the browser loads none for it.
 */
export function Partager({ titre, adresse, libelle }: { titre: string; adresse: string; libelle: string }) {
  const possible = useSyncExternalStore(rienAEcouter, partageDisponible, jamaisSurLeServeur);
  if (!possible) return null;
  return (
    <button
      type="button"
      className="bouton"
      onClick={() => {
        // A cancelled share is not an error.
        navigator.share({ title: titre, url: adresse }).catch(() => undefined);
      }}
    >
      {libelle}
    </button>
  );
}
