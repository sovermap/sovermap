"use client";

import { Lien } from "@/components/texte/Lien";
import { usePathname } from "next/navigation";

/**
 * A link of the menu, marked when it leads to the page being read (« page ») or to the family of pages it belongs to
 * (« true »: a ministry's page marks « Ministères »).
 */
export function LienMenu({ vers, texte }: { vers: string; texte: string }) {
  const chemin = usePathname();
  const marque = chemin === vers ? "page" : chemin.startsWith(`${vers}/`) ? "true" : undefined;
  return (
    <Lien href={vers} aria-current={marque}>
      {texte}
    </Lien>
  );
}
