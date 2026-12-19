// /communes/[cle], in French: the page itself is components/pages/Commune.tsx, which receives its language.
import { metadonneesCommune, PageCommune } from "@/components/pages/Commune";
import type { PropsRouteA } from "@/components/pages/proprietes";

export function generateMetadata(props: PropsRouteA<"cle">) {
  return metadonneesCommune("fr", props);
}

export default function Page(props: PropsRouteA<"cle">) {
  return <PageCommune langue="fr" {...props} />;
}
