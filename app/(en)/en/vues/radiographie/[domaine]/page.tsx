// /en/vues/radiographie/[domaine], in English: the Expert view of a Radiographie, which the routing sends the address
// « /en/radiographie/<domaine>?mode=expert » to (lib/vues.ts). The page itself is components/pages/RadiographieVue.tsx.
import { metadonneesRadiographieVue, PageRadiographieVue } from "@/components/pages/RadiographieVue";
import type { PropsRouteA } from "@/components/pages/proprietes";

export function generateMetadata(props: PropsRouteA<"domaine">) {
  return metadonneesRadiographieVue("en", props);
}

export default function Page(props: PropsRouteA<"domaine">) {
  return <PageRadiographieVue langue="en" {...props} />;
}
