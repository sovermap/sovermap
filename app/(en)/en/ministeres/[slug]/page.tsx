// /en/ministeres/[slug], in English: the page itself is components/pages/Ministere.tsx, which receives its language.
import { metadonneesMinistere, PageMinistere } from "@/components/pages/Ministere";
import type { PropsRouteA } from "@/components/pages/proprietes";
import { parametresMinisteres } from "@/lib/donnees/pre-rendu";

// Prepared at build, one page a ministry of the day's list (lib/donnees/pre-rendu.ts); any other address: « not found ».
export const dynamicParams = false;

export function generateStaticParams() {
  return parametresMinisteres();
}

export function generateMetadata(props: PropsRouteA<"slug">) {
  return metadonneesMinistere("en", props);
}

export default function Page(props: PropsRouteA<"slug">) {
  return <PageMinistere langue="en" {...props} />;
}
