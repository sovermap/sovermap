import Link from "next/link";
import type { ReactNode } from "react";
import type { Lien } from "@/lib/liens";

/**
 * A link to a page of the site: in the page's own language, a link of the app, never prefetched (plan § 11); to a page
 * in the other language, a plain link that says that language (hreflang): the other language has its own root layout,
 * so the browser loads the whole page anyway, and the app never asks for it first.
 */
export function LienDuSite({ lien, className, children }: { lien: Lien; className?: string; children: ReactNode }) {
  return lien.hrefLang === undefined ? (
    <Link href={lien.href} prefetch={false} className={className}>
      {children}
    </Link>
  ) : (
    <a href={lien.href} hrefLang={lien.hrefLang} className={className}>
      {children}
    </a>
  );
}
