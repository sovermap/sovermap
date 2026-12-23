import { PageIntrouvable } from "@/components/coque/PageIntrouvable";

// A French page that finds nothing (notFound()) answers this page; an address that no route serves gets the global one
// (app/global-not-found.tsx), the same in French.
export default function NotFound() {
  return <PageIntrouvable langue="fr" />;
}
