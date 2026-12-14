// /en/journal/[date], in English: the page itself is components/pages/JourDuJournal.tsx, which receives its language.
import { metadonneesJour, PageJour } from "@/components/pages/JourDuJournal";
import type { PropsRouteA } from "@/components/pages/proprietes";
import { parametresJournal } from "@/lib/donnees/pre-rendu";

// Prepared at build, one page a day of the journal (lib/donnees/pre-rendu.ts); any other address: « not found ».
export const dynamicParams = false;

export function generateStaticParams() {
  return parametresJournal();
}

export function generateMetadata(props: PropsRouteA<"date">) {
  return metadonneesJour("en", props);
}

export default function Page(props: PropsRouteA<"date">) {
  return <PageJour langue="en" {...props} />;
}
