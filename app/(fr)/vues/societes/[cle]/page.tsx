// /vues/societes/[cle], in French: a view of a company's list, or a page of it past the first, which the routing
// sends the addresses « /societes/<clé>?perimetre=… » and « …?page=… » to (lib/vues.ts). The page itself is
// components/pages/SocieteVue.tsx.
import { metadonneesSocieteVue, PageSocieteVue } from "@/components/pages/SocieteVue";
import type { PropsRouteA } from "@/components/pages/proprietes";

export function generateMetadata(props: PropsRouteA<"cle">) {
  return metadonneesSocieteVue("fr", props);
}

export default function Page(props: PropsRouteA<"cle">) {
  return <PageSocieteVue langue="fr" {...props} />;
}
