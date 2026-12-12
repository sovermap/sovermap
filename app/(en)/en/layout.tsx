import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Geste } from "@/components/design/Geste";
import { metadonneesDuSite, VIEWPORT } from "@/lib/referencement";
import { POLICES } from "../../fonts";
import "../../globals.css";

// The root layout of the English pages (plan K), at the French addresses after /en (spec.md, EX-26). Behind a closed
// door, every one of them answers the door's 404 (lib/porte.ts).
export const metadata: Metadata = metadonneesDuSite("en");

export const viewport: Viewport = VIEWPORT;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={POLICES}>
      <body>
        {children}
        <Geste />
      </body>
    </html>
  );
}
