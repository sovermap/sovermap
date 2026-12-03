// /en/regions/[cle], in English: the page itself is components/pages/Region.tsx, which receives its language.
import { metadonneesRegion, PageRegion } from "@/components/pages/Region";
import type { PropsRouteA } from "@/components/pages/proprietes";

export function generateMetadata(props: PropsRouteA<"cle">) {
  return metadonneesRegion("en", props);
}

export default function Page(props: PropsRouteA<"cle">) {
  return <PageRegion langue="en" {...props} />;
}
