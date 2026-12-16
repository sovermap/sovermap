import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Geste } from "@/components/design/Geste";
import { AttendreLaPage, AttendreLesPolices, FinDePage } from "@/components/design/PageEntiere";
import { Prechargement } from "@/components/design/Prechargement";
import { metadonneesDuSite, VIEWPORT } from "@/lib/referencement";
import { POLICES } from "../fonts";
import "../globals.css";

// The root layout of the French pages, at the site's own addresses (the English ones have theirs: app/(en)/en/).
export const metadata: Metadata = metadonneesDuSite("fr");

export const viewport: Viewport = VIEWPORT;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={POLICES}>
      <head>
        <AttendreLaPage />
      </head>
      <body>
        <AttendreLesPolices />
        {children}
        <FinDePage />
        <Geste />
        <Prechargement />
      </body>
    </html>
  );
}
