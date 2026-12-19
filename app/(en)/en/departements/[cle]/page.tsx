// /en/departements/[cle], in English: the page itself is components/pages/Departement.tsx, which receives its language.
import { metadonneesDepartement, PageDepartement } from "@/components/pages/Departement";
import type { PropsRouteStatique } from "@/components/pages/proprietes";
import { parametresDepartements } from "@/lib/donnees/pre-rendu";

// Prepared at build, one page for each département of the day's index (lib/donnees/pre-rendu.ts); any other address: « not found ».
export const dynamicParams = false;

export function generateStaticParams() {
  return parametresDepartements();
}

export function generateMetadata(props: PropsRouteStatique<"cle">) {
  return metadonneesDepartement("en", props);
}

export default function Page(props: PropsRouteStatique<"cle">) {
  return <PageDepartement langue="en" {...props} />;
}
