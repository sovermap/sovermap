import Link from "next/link";
import type { ComponentType } from "react";
import { FilAriane } from "@/components/coque/FilAriane";
import { Logo } from "@/components/coque/Logo";
import { Verifier } from "@/components/radiographie/Verifier";
import { Citer } from "@/components/texte/Citer";
import { Valeur } from "@/components/texte/Valeur";

/**
 * The components that stay components in the folded page (forme.ts), each named by a letter instead of being written out
 * tag by tag: a link of the site, the logo's drawing, a raw value cut at its allowed points, and the pieces that thousands
 * of pages repeat with a few words of their own (the breadcrumb, « Citer cette page », « Vérifiez vous-même »). Each is
 * pure, asks the server nothing, takes its words from a light dictionary (lib/i18n/navigateur-*.ts), and its attributes are
 * plain values. `valeurs`: the attributes given in order, without their names.
 */
export type Entree = { readonly composant: ComponentType<never>; readonly valeurs?: readonly string[] };

export const REGISTRE: Readonly<Record<string, Entree>> = {
  C: { composant: Citer as ComponentType<never>, valeurs: ["langue", "titre", "chemin", "date"] },
  F: { composant: FilAriane as ComponentType<never>, valeurs: ["langue", "miettes"] },
  L: { composant: Link as ComponentType<never> },
  M: { composant: Logo as ComponentType<never> },
  Q: { composant: Verifier as ComponentType<never>, valeurs: ["langue", "nomWeb", "domaine"] },
  V: { composant: Valeur as ComponentType<never>, valeurs: ["texte"] },
};
