import type { Viewport } from "next";
import { PageIntrouvable } from "@/components/coque/PageIntrouvable";
import { Document } from "@/components/design/Document";
import { VIEWPORT } from "@/lib/referencement";
import { VERSION } from "@/lib/version";
import { POLICES } from "./fonts";
import "./globals.css";

// The site has two root layouts, one per language (app/(fr)/layout.tsx, app/(en)/en/layout.tsx): an address that no
// route serves gets this page, a whole document of its own (experimental.globalNotFound, next.config.ts; the embedded
// documentation, not-found.md). So does the target of the closed door (lib/porte.ts): it answers exactly as the 404 page
// always has, in French, static, with no sign of data. Its shell writes its title and no robots rule: Next.js writes the
// one of a 404 page (`noindex`), and a second tag would contradict it.
export const viewport: Viewport = VIEWPORT;

export default function GlobalNotFound() {
  return (
    <Document langue="fr" polices={POLICES} version={VERSION}>
      <PageIntrouvable langue="fr" global />
    </Document>
  );
}
