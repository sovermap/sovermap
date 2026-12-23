import type { ReactNode } from "react";
import { Lien } from "@/components/texte/Lien";
import type { Lien as Vers } from "@/lib/liens";

/**
 * A link to a page of the site, from a text that may lead to the other language: such a link says that language
 * (hreflang), and the browser loads the whole page (lib/clic.ts), as the other language has its own root layout.
 */
export function LienDuSite({ lien, className, children }: { lien: Vers; className?: string; children: ReactNode }) {
  return (
    <Lien href={lien.href} hrefLang={lien.hrefLang} className={className}>
      {children}
    </Lien>
  );
}
