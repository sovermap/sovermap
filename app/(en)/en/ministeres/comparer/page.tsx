// /en/ministeres/comparer, in English: the page itself is components/pages/Comparer.tsx, which receives its language.
import { metadonneesComparer, PageComparer } from "@/components/pages/Comparer";
import type { PropsRoute } from "@/components/pages/proprietes";

export const metadata = metadonneesComparer("en");

export default function Page(props: PropsRoute) {
  return <PageComparer langue="en" {...props} />;
}
