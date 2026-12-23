import type { Viewport } from "next";
import type { ReactNode } from "react";
import { Document } from "@/components/design/Document";
import { VIEWPORT } from "@/lib/referencement";
import { VERSION } from "@/lib/version";
import { POLICES } from "../../fonts";
import "../../globals.css";

// The root layout of the English pages (plan K), at the French addresses after /en (spec.md, EX-26). Behind a closed
// door, every one of them answers the door's 404 (lib/porte.ts). No metadata here either (see the French one).
export const viewport: Viewport = VIEWPORT;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <Document langue="en" polices={POLICES} version={VERSION}>
      {children}
    </Document>
  );
}
