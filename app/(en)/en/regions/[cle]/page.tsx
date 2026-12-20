// /en/regions/[cle], in English: the page itself is components/pages/Region.tsx, which receives its language.
import { metadonneesRegion, PageRegion } from "@/components/pages/Region";
import type { PropsRouteStatique } from "@/components/pages/proprietes";
import { parametresRegions } from "@/lib/donnees/pre-rendu";

// Prepared at build, one page for each région of the day's index (lib/donnees/pre-rendu.ts); any other address: « not found ».
export const dynamicParams = false;

export function generateStaticParams() {
  return parametresRegions();
}

export function generateMetadata(props: PropsRouteStatique<"cle">) {
  return metadonneesRegion("en", props);
}

export default function Page(props: PropsRouteStatique<"cle">) {
  return <PageRegion langue="en" {...props} />;
}
