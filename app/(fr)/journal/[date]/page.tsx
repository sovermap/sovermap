// /journal/[date], in French: the page itself is components/pages/JourDuJournal.tsx, which receives its language.
import { metadonneesJour, PageJour } from "@/components/pages/JourDuJournal";
import type { PropsRouteA } from "@/components/pages/proprietes";

export function generateMetadata(props: PropsRouteA<"date">) {
  return metadonneesJour("fr", props);
}

export default function Page(props: PropsRouteA<"date">) {
  return <PageJour langue="fr" {...props} />;
}
