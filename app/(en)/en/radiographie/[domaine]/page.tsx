// /en/radiographie/[domaine], in English: the page itself is components/pages/Radiographie.tsx, which receives its language.
import { metadonneesRadiographie, PageRadiographie } from "@/components/pages/Radiographie";
import type { PropsRouteStatique } from "@/components/pages/proprietes";
import { parametresRadiographies } from "@/lib/donnees/pre-rendu";

// Prepared at build, its simple view: one page for each registered domain of the day's index that belongs to the « État » perimeter (lib/donnees/pre-rendu.ts);
// any other address: « not found ». The Expert view (« ?mode=expert ») is the page of /en/vues/radiographie/[domaine].
export const dynamicParams = false;

export function generateStaticParams() {
  return parametresRadiographies("en");
}

export function generateMetadata(props: PropsRouteStatique<"domaine">) {
  return metadonneesRadiographie("en", props);
}

export default function Page(props: PropsRouteStatique<"domaine">) {
  return <PageRadiographie langue="en" {...props} />;
}
