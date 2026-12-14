// /en/pays/[slug], in English: the page itself is components/pages/Pays.tsx, which receives its language.
import { metadonneesPays, PagePays } from "@/components/pages/Pays";
import type { PropsRouteA } from "@/components/pages/proprietes";
import { parametresPays } from "@/lib/donnees/pre-rendu";

// Prepared at build, one page a country of the day's index (lib/donnees/pre-rendu.ts); any other address: « not found ».
export const dynamicParams = false;

export function generateStaticParams() {
  return parametresPays();
}

export function generateMetadata(props: PropsRouteA<"slug">) {
  return metadonneesPays("en", props);
}

export default function Page(props: PropsRouteA<"slug">) {
  return <PagePays langue="en" {...props} />;
}
