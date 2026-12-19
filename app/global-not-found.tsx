import type { Metadata, Viewport } from "next";
import { PageIntrouvable } from "@/components/coque/PageIntrouvable";
import { Geste } from "@/components/design/Geste";
import { AttendreLaPage, AttendreLesPolices, FinDePage } from "@/components/design/PageEntiere";
import { Prechargement } from "@/components/design/Prechargement";
import { fr } from "@/lib/i18n/fr";
import { metadonneesDuSite, VIEWPORT } from "@/lib/referencement";
import { POLICES } from "./fonts";
import "./globals.css";

// The site has two root layouts, one per language (app/(fr)/layout.tsx, app/(en)/en/layout.tsx): an address that no
// route serves gets this page, a whole document of its own (experimental.globalNotFound, next.config.ts; the embedded
// documentation, not-found.md). So does the target of the closed door (lib/porte.ts): it answers exactly as the 404 page
// always has, in French, static, with no sign of data. The layouts' metadata are its own, with its title, and no robots
// rule (`robots: null`): Next writes the one of a 404 page (`noindex`), and a second tag would contradict it.
export const metadata: Metadata = { ...metadonneesDuSite("fr"), robots: null, title: fr.meta.titre(fr.notFound.title) };

export const viewport: Viewport = VIEWPORT;

export default function GlobalNotFound() {
  return (
    <html lang="fr" className={POLICES}>
      <head>
        <AttendreLaPage />
      </head>
      <body>
        <AttendreLesPolices />
        <PageIntrouvable langue="fr" global />
        <FinDePage />
        <Geste />
        <Prechargement />
      </body>
    </html>
  );
}
