// /en/journal/[date], in English: the page itself is components/pages/JourDuJournal.tsx, which receives its language.
import { metadonneesJour, PageJour } from "@/components/pages/JourDuJournal";
import type { PropsRouteA } from "@/components/pages/proprietes";

export function generateMetadata(props: PropsRouteA<"date">) {
  return metadonneesJour("en", props);
}

export default function Page(props: PropsRouteA<"date">) {
  return <PageJour langue="en" {...props} />;
}
