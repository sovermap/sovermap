// /en/groupements/[cle], in English: the page itself is components/pages/Groupement.tsx, which receives its language.
import { metadonneesGroupement, PageGroupement } from "@/components/pages/Groupement";
import type { PropsRouteStatique } from "@/components/pages/proprietes";
import { parametresGroupements } from "@/lib/donnees/pre-rendu";

// Prepared at build, one page for each group of communes of the day's index (lib/donnees/pre-rendu.ts); any other address: « not found ».
export const dynamicParams = false;

export function generateStaticParams() {
  return parametresGroupements();
}

export function generateMetadata(props: PropsRouteStatique<"cle">) {
  return metadonneesGroupement("en", props);
}

export default function Page(props: PropsRouteStatique<"cle">) {
  return <PageGroupement langue="en" {...props} />;
}
