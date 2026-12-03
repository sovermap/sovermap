// /journal, in French: the page itself is components/pages/Journal.tsx, which receives its language.
import { metadonneesJournal, PageJournal } from "@/components/pages/Journal";
import type { PropsRoute } from "@/components/pages/proprietes";

export const metadata = metadonneesJournal("fr");

export default function Page(props: PropsRoute) {
  return <PageJournal langue="fr" {...props} />;
}
