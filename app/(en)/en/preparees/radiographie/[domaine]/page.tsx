// /en/preparees/radiographie/[domaine], in English: the Radiographie of the domains prepared at build, which the routing sends
// their public address to (lib/vues.ts, PREPAREES_EN_PARTIE). The page itself is components/pages/Radiographie.tsx.
import { metadonneesRadiographiePreparee, PageRadiographiePreparee } from "@/components/pages/Radiographie";
import type { PropsRouteStatique } from "@/components/pages/proprietes";
import { parametresRadiographies } from "@/lib/donnees/pre-rendu";

// Prepared at build, its simple view, for each domain of the day's index that the routing sends here (lib/donnees/pre-rendu.ts);
// any other address: « not found », with nothing computed. The Expert view (« ?mode=expert ») is the page of
// /vues/radiographie/[domaine].
export const dynamicParams = false;

export function generateStaticParams() {
  return parametresRadiographies("en");
}

export function generateMetadata(props: PropsRouteStatique<"domaine">) {
  return metadonneesRadiographiePreparee("en", props);
}

export default function Page(props: PropsRouteStatique<"domaine">) {
  return <PageRadiographiePreparee langue="en" {...props} />;
}
