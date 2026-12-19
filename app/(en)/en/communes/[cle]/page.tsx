// /en/communes/[cle], in English: the page itself is components/pages/Commune.tsx, which receives its language.
import { metadonneesCommune, PageCommune } from "@/components/pages/Commune";
import type { PropsRouteStatique } from "@/components/pages/proprietes";
import { parametresCommunes } from "@/lib/donnees/pre-rendu";

// Prepared at build, one page for each commune of the day's index (lib/donnees/pre-rendu.ts); any other address: « not found ».
export const dynamicParams = false;

export function generateStaticParams() {
  return parametresCommunes();
}

export function generateMetadata(props: PropsRouteStatique<"cle">) {
  return metadonneesCommune("en", props);
}

export default function Page(props: PropsRouteStatique<"cle">) {
  return <PageCommune langue="en" {...props} />;
}
