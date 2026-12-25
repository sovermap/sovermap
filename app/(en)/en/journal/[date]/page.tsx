// /en/journal/[date], in English: the page itself is components/pages/JourDuJournal.tsx, which receives its language.
import { PageJour } from "@/components/pages/JourDuJournal";
import type { PropsRouteA } from "@/components/pages/proprietes";
import { parametresJournal } from "@/lib/donnees/pre-rendu";

// Prepared at build, one page a day, for the journal's last four months (lib/donnees/pre-rendu.ts). An older day is made
// at its first visit, then kept until the next deployment; a day the state does not publish: « not found » (the page).
export const dynamicParams = true;

export function generateStaticParams() {
  return parametresJournal();
}

export default function Page(props: PropsRouteA<"date">) {
  return <PageJour langue="en" {...props} />;
}
