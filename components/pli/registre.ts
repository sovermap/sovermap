import Link from "next/link";
import type { ComponentType } from "react";
import { Logo } from "@/components/coque/Logo";
import { Valeur } from "@/components/texte/Valeur";

/**
 * The small components that stay components in the folded page (forme.ts), each named by a letter instead of being written
 * out tag by tag: a link of the site, the logo's drawing, a raw value cut at its allowed points. Each is pure, asks the
 * server nothing, and its attributes are plain values. `valeurs`: the attributes given in order, without their names.
 */
export type Entree = { readonly composant: ComponentType<never>; readonly valeurs?: readonly string[] };

export const REGISTRE: Readonly<Record<string, Entree>> = {
  L: { composant: Link as ComponentType<never> },
  M: { composant: Logo as ComponentType<never> },
  V: { composant: Valeur as ComponentType<never>, valeurs: ["texte"] },
};
