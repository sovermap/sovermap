import type { Metadata } from "next";
import { PageIntrouvable } from "@/components/coque/PageIntrouvable";
import { fr } from "@/lib/i18n/fr";

// The layout's title template already adds « · Sovermap ». A French page that finds nothing (notFound()) answers this
// page; an address that no route serves gets the global one (app/global-not-found.tsx), the same in French.
export const metadata: Metadata = { title: fr.notFound.title };

export default function NotFound() {
  return <PageIntrouvable langue="fr" />;
}
