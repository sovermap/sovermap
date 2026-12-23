import type { Viewport } from "next";
import type { ReactNode } from "react";
import { Document } from "@/components/design/Document";
import { VIEWPORT } from "@/lib/referencement";
import { VERSION } from "@/lib/version";
import { POLICES } from "../fonts";
import "../globals.css";

// The root layout of the French pages, at the site's own addresses (the English ones have theirs: app/(en)/en/). It exports no
// metadata: the tags of the <head> are written by the document and by each page's shell (components/entete/EnTete.tsx).
export const viewport: Viewport = VIEWPORT;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <Document langue="fr" polices={POLICES} version={VERSION}>
      {children}
    </Document>
  );
}
