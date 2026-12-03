// /ministeres/comparer, in French: the page itself is components/pages/Comparer.tsx, which receives its language.
import { metadonneesComparer, PageComparer } from "@/components/pages/Comparer";
import type { PropsRoute } from "@/components/pages/proprietes";

export const metadata = metadonneesComparer("fr");

export default function Page(props: PropsRoute) {
  return <PageComparer langue="fr" {...props} />;
}
