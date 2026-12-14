"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** A link of the menu, marked when it leads to the page being read (chantier 7, F.1). No prefetch at sight. */
export function LienMenu({ vers, texte }: { vers: string; texte: string }) {
  const chemin = usePathname();
  return (
    <Link href={vers} prefetch={false} aria-current={chemin === vers ? "page" : undefined}>
      {texte}
    </Link>
  );
}
