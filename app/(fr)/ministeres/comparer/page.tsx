// /ministeres/comparer, in French: the page itself is components/pages/Comparer.tsx, which receives its language. The form alone.
import { metadonneesComparer, PageComparer } from "@/components/pages/Comparer";

export const metadata = metadonneesComparer("fr");

export default function Page() {
  return <PageComparer langue="fr" />;
}
