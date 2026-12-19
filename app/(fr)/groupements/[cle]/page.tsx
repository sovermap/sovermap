// /groupements/[cle], in French: the page itself is components/pages/Groupement.tsx, which receives its language.
import { metadonneesGroupement, PageGroupement } from "@/components/pages/Groupement";
import type { PropsRouteA } from "@/components/pages/proprietes";

export function generateMetadata(props: PropsRouteA<"cle">) {
  return metadonneesGroupement("fr", props);
}

export default function Page(props: PropsRouteA<"cle">) {
  return <PageGroupement langue="fr" {...props} />;
}
