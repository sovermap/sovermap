// /societes/[cle], in French: the page itself is components/pages/Societe.tsx, which receives its language.
import { metadonneesSociete, PageSociete } from "@/components/pages/Societe";
import type { PropsRouteA } from "@/components/pages/proprietes";

export function generateMetadata(props: PropsRouteA<"cle">) {
  return metadonneesSociete("fr", props);
}

export default function Page(props: PropsRouteA<"cle">) {
  return <PageSociete langue="fr" {...props} />;
}
