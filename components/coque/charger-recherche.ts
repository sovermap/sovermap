import type { ComponentType } from "react";
import type { Langue } from "@/lib/i18n/langue";

export type Recherche = ComponentType<{ langue: Langue }>;

let promesse: Promise<Recherche> | undefined;
let chargee: Recherche | undefined;

/**
 * The search itself (components/recherche/Recherche.tsx) is a chunk of its own: it is fetched when a key of the header is
 * aimed at (hover, focus, first touch), never with the page. One request for the whole visit, shared by every key that
 * needs it; a failed request is forgotten, so that the next key tries again.
 */
export function chargerRecherche(): Promise<Recherche> {
  promesse ??= import("@/components/recherche/Recherche")
    .then((m) => {
      chargee = m.Recherche;
      return m.Recherche;
    })
    .catch((erreur: unknown) => {
      promesse = undefined;
      throw erreur;
    });
  return promesse;
}

/** The search if it is already there: a key then opens at once, without waiting for anything. */
export const rechercheChargee = (): Recherche | undefined => chargee;
