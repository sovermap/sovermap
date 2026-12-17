"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * A link of the menu, marked when it leads to the page being read (« page ») or to the family of pages it belongs to
 * (« true »: a ministry's page marks « Ministères »; chantier 7, F.1, chantier 8). No prefetch at sight.
 */
export function LienMenu({ vers, texte }: { vers: string; texte: string }) {
  const chemin = usePathname();
  const marque = chemin === vers ? "page" : chemin.startsWith(`${vers}/`) ? "true" : undefined;
  return (
    <Link href={vers} prefetch={false} aria-current={marque}>
      {texte}
    </Link>
  );
}
