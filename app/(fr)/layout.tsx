import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Geste } from "@/components/design/Geste";
import { metadonneesDuSite, VIEWPORT } from "@/lib/referencement";
import { POLICES } from "../fonts";
import "../globals.css";

// The root layout of the French pages, at the site's own addresses (the English ones have theirs: app/(en)/en/).
export const metadata: Metadata = metadonneesDuSite("fr");

export const viewport: Viewport = VIEWPORT;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={POLICES}>
      <body>
        {children}
        <Geste />
      </body>
    </html>
  );
}
