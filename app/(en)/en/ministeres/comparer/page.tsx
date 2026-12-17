// /en/ministeres/comparer, in English: the page itself is components/pages/Comparer.tsx, which receives its language. The form alone.
import { metadonneesComparer, PageComparer } from "@/components/pages/Comparer";

export const metadata = metadonneesComparer("en");

export default function Page() {
  return <PageComparer langue="en" />;
}
