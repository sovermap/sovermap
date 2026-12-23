// /en/vues/radiographie/[domaine], in English: the Expert view of a Radiographie, which the routing sends the address
// « /en/radiographie/<domaine>?mode=expert » to (lib/vues.ts). The page itself is components/pages/RadiographieVue.tsx.
import { PageRadiographieVue } from "@/components/pages/RadiographieVue";
import type { PropsRouteA } from "@/components/pages/proprietes";

export default function Page(props: PropsRouteA<"domaine">) {
  return <PageRadiographieVue langue="en" {...props} />;
}
