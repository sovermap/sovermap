// /en/societes/[cle], in English: the page itself is components/pages/Societe.tsx, which receives its language.
import { metadonneesSociete, PageSociete } from "@/components/pages/Societe";
import type { PropsRouteStatique } from "@/components/pages/proprietes";
import { parametresSocietes } from "@/lib/donnees/pre-rendu";

// Prepared at build, the first page of each company's list (lib/donnees/pre-rendu.ts); any other address: « not found ».
// A view of the list and a page past the first are the page of /en/vues/societes/[cle].
export const dynamicParams = false;

export function generateStaticParams() {
  return parametresSocietes();
}

export function generateMetadata(props: PropsRouteStatique<"cle">) {
  return metadonneesSociete("en", props);
}

export default function Page(props: PropsRouteStatique<"cle">) {
  return <PageSociete langue="en" {...props} />;
}
