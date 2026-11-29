// /departements/[cle], in French: the page itself is components/pages/Departement.tsx, which receives its language.
import { metadonneesDepartement, PageDepartement } from "@/components/pages/Departement";
import type { PropsRouteA } from "@/components/pages/proprietes";

export function generateMetadata(props: PropsRouteA<"cle">) {
  return metadonneesDepartement("fr", props);
}

export default function Page(props: PropsRouteA<"cle">) {
  return <PageDepartement langue="fr" {...props} />;
}
